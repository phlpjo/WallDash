// Updates über GitHub-Releases (phlpjo/WallDash): Zip laden, entpacken, nach Programmende drüberkopieren, neu starten
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const extract = require('extract-zip');
const crypto = require('crypto');

const REPO = 'phlpjo/WallDash';
let app, log = () => {}, notify = () => {};
// Chromiums eigener Downloader (wie im Browser) – robuster als fetch-Streams bei großen Dateien
function chromeDownload(url, file, onProgress) {
  const { session } = require('electron');
  const ses = session.fromPartition('wd-update');
  return new Promise((resolve, reject) => {
    const onItem = (_e, item) => {
      ses.removeListener('will-download', onItem);
      item.setSavePath(file);
      item.on('updated', () => { const t = item.getTotalBytes(); if (t) onProgress(item.getReceivedBytes(), t); });
      item.once('done', (_e2, st) => (st === 'completed' ? resolve() : reject(new Error('Download ' + (st === 'interrupted' ? 'abgebrochen' : st)))));
    };
    ses.on('will-download', onItem);
    ses.downloadURL(url);
  });
}
function fileHash(file) {
  return new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('data', (c) => h.update(c)).on('end', () => res(h.digest('hex'))).on('error', rej); });
}
let state = { status: 'idle', current: '', latest: null, notes: '', progress: 0, error: '', checkedAt: 0, ready: null };

const cmp = (a, b) => {
  const pa = String(a).replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
};
const set = (p) => { Object.assign(state, p); notify({ ...state }); };
const dir = () => path.join(app.getPath('userData'), 'update');

function init(electronApp, logger, onState) {
  app = electronApp; if (logger) log = logger; if (onState) notify = onState;
  state.current = app.getVersion();
  try { fs.rmSync(path.join(dir(), 'neu'), { recursive: true, force: true }); } catch (_) {}
}

async function gh(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'WandDash', Accept: 'application/vnd.github+json' }, signal: ctl.signal });
    if (r.status === 404) throw new Error('Noch keine Version auf GitHub veröffentlicht');
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return r.json();
  } finally { clearTimeout(t); }
}

async function check() {
  set({ status: 'checking', error: '' });
  try {
    const rel = await gh(`https://api.github.com/repos/${REPO}/releases/latest`);
    const tag = rel.tag_name || rel.name || '';
    const asset = (rel.assets || []).find((a) => /win(-x64)?\.zip$/i.test(a.name));
    const newer = tag && cmp(tag, state.current) > 0;
    set({ status: newer ? (asset ? 'available' : 'noasset') : 'uptodate', latest: tag.replace(/^v/, ''), notes: (rel.body || '').slice(0, 600), asset: asset ? { url: asset.browser_download_url, size: asset.size, name: asset.name, digest: asset.digest || '' } : null, checkedAt: Date.now() });
    if (newer && !asset) set({ error: 'Release ohne Windows-Zip' });
    return { ...state };
  } catch (e) { set({ status: 'error', error: e.message, checkedAt: Date.now() }); return { ...state }; }
}

// nur ein Download gleichzeitig (Doppeltipp / Auto-Suche parallel → kaputte Zip „invalid code lengths set“)
let dlRun = null;
function download() {
  if (!dlRun) dlRun = downloadOnce().catch(async (e) => {
    // Entpacken fehlgeschlagen → einmal frisch laden
    if (/code length|invalid|unexpected end|zip|Prüfsumme/i.test(e.message)) { log('Update: neuer Versuch nach', e.message); return downloadOnce(); }
    throw e;
  }).finally(() => { dlRun = null; });
  return dlRun;
}
async function downloadOnce() {
  if (!state.asset) await check();
  if (!state.asset) throw new Error(state.error || 'Kein Update verfügbar');
  if (state.ready && state.ready.version === state.latest && fs.existsSync(state.ready.dir)) return { ...state };
  fs.mkdirSync(dir(), { recursive: true });
  const zip = path.join(dir(), state.asset.name);
  const part = zip + '.part';
  set({ status: 'downloading', progress: 0, error: '' });
  try {
    try { fs.unlinkSync(part); } catch (_) {}
    let lastPct = -1;
    const prog = (got, total) => { const p = total ? Math.floor((got / total) * 100) : 0; if (p !== lastPct) { lastPct = p; set({ progress: p }); } };
    if (process.versions.electron) await chromeDownload(state.asset.url, part, prog);
    else {
      const r = await fetch(state.asset.url, { headers: { 'User-Agent': 'WandDash' } });
      if (!r.ok) throw new Error('Download ' + r.status);
      const total = Number(r.headers.get('content-length')) || state.asset.size || 0; let got = 0;
      const src = Readable.fromWeb(r.body);
      src.on('data', (c) => { got += c.length; prog(got, total); });
      await pipeline(src, fs.createWriteStream(part));
    }
    const size = fs.statSync(part).size;
    if (state.asset.size && size !== state.asset.size) throw new Error(`Download unvollständig (${size} von ${state.asset.size} Byte)`);
    const want = (state.asset.digest || '').replace(/^sha256:/, '');
    const have = await fileHash(part);
    if (want && have !== want) { log('Update-Prüfsumme: erwartet', want, 'erhalten', have, 'Größe', size); throw new Error('Prüfsumme falsch – Download beschädigt'); }
    try { fs.unlinkSync(zip); } catch (_) {}
    fs.renameSync(part, zip);
    // entpacken – ohne Electrons asar-Sonderbehandlung, sonst wird app.asar als Ordner missverstanden
    set({ status: 'extracting' });
    const out = path.join(dir(), 'neu');
    const noAsar = process.noAsar; process.noAsar = true;
    try {
      fs.rmSync(out, { recursive: true, force: true });
      await extract(zip, { dir: out });
    } finally { process.noAsar = noAsar; }
    // Ordner mit der exe finden (Zip kann flach oder mit Unterordner sein; Name unabhängig von Groß-/Kleinschreibung)
    const exeName = path.basename(process.execPath).toLowerCase();
    const hasExe = (d) => { try { return fs.readdirSync(d).some((n) => n.toLowerCase() === exeName || n.toLowerCase() === 'wanddash.exe'); } catch (_) { return false; } };
    let root = out;
    if (!hasExe(root)) {
      const sub = fs.readdirSync(out).map((n) => path.join(out, n)).find(hasExe);
      if (!sub) { const seen = fs.readdirSync(out).slice(0, 6).join(', '); throw new Error(`Programmdatei nicht im Update gefunden (enthält: ${seen || 'nichts'})`); }
      root = sub;
    }
    try { fs.unlinkSync(zip); } catch (_) {}
    set({ status: 'ready', ready: { version: state.latest, dir: root } });
    log('Update', state.latest, 'bereit:', root);
    return { ...state };
  } catch (e) { set({ status: 'error', error: e.message }); throw e; }
}

// App beenden, Dateien ersetzen, neu starten
function install(quit) {
  if (!state.ready) throw new Error('Kein Update geladen');
  const appDir = path.dirname(process.execPath);
  try { fs.accessSync(appDir, fs.constants.W_OK); } catch (_) { throw new Error('Programmordner nicht beschreibbar: ' + appDir); }
  const exe = process.execPath;
  const q = (x) => "'" + String(x).replace(/'/g, "''") + "'";
  const args = process.argv.slice(1).filter((a) => a.startsWith('--'));
  const ps1 = path.join(dir(), 'update.ps1');
  const logf = path.join(dir(), 'update.log');
  // PowerShell, unsichtbar: auf Programmende warten (max. 15 s), notfalls hart beenden, Dateien kopieren, neu starten
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `Start-Transcript -Path ${q(logf)} -Force | Out-Null`,
    `$p = Get-Process -Id ${process.pid}`,
    'if ($p) { [void]$p.WaitForExit(15000) }',
    `Stop-Process -Id ${process.pid} -Force`,
    `Get-Process | Where-Object { $_.Path -eq ${q(exe)} } | Stop-Process -Force`,
    'Start-Sleep -Milliseconds 1500',
    `robocopy ${q(state.ready.dir)} ${q(appDir)} /E /R:10 /W:1 /NFL /NDL /NJH /NJS | Out-Null`,
    "Write-Output ('robocopy ' + $LASTEXITCODE)",
    `Remove-Item -LiteralPath ${q(path.join(dir(), 'neu'))} -Recurse -Force`,
    `Start-Process -FilePath ${q(exe)}${args.length ? ' -ArgumentList ' + args.map(q).join(',') : ''}`,
    'Stop-Transcript | Out-Null',
    ''
  ].join('\r\n');
  fs.writeFileSync(ps1, '﻿' + script, 'utf8'); // BOM, damit Windows PowerShell Umlaute im Pfad versteht
  log('Update wird installiert:', state.ready.version, '→', appDir);
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ps1], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(quit, 300);
}

module.exports = { init, check, download, install, state: () => ({ ...state }) };
