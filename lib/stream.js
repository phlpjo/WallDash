// YouTube / SoundCloud → Sonos
// Das Surface lädt den Ton (yt-dlp), legt ihn als Datei ab und liefert sie per HTTP an die Sonos-Lautsprecher.
// Normale Datei = Sonos kann spulen, Video im Browser kann stumm weiterlaufen und synchron bleiben.
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

const PORT = 53700;
const isWin = process.platform === 'win32';
let binDir = null, cacheDir = null, server = null, log = console.error;
let cookieProvider = async () => null; // liefert Pfad zu einer cookies.txt (Anmeldung aus dem WandDash-Browser)
function setCookieProvider(fn) { cookieProvider = fn; }
const hits = new Map(); // Dateiname -> Zeitpunkt der letzten Sonos-Abfrage

function init(dir, logger) {
  binDir = path.join(dir, 'bin'); cacheDir = path.join(dir, 'cache');
  log = logger || log;
  try { fs.mkdirSync(cacheDir, { recursive: true }); } catch (_) {}
}

const envTool = (n) => process.env['WANDDASH_' + n.toUpperCase().replace('-', '')];
const tool = (n) => envTool(n) || (isWin ? path.join(binDir, n + '.exe') : n);

async function download(url, dest, gunzip) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Download fehlgeschlagen (${r.status})`);
  let buf = Buffer.from(await r.arrayBuffer());
  if (gunzip) buf = zlib.gunzipSync(buf);
  fs.writeFileSync(dest + '.tmp', buf);
  fs.renameSync(dest + '.tmp', dest);
}

let ffPromise = null;
function ensureFfmpeg(onStatus = () => {}) {
  if (!isWin || envTool('ffmpeg') || fs.existsSync(tool('ffmpeg'))) return Promise.resolve();
  if (ffPromise) return ffPromise;
  ffPromise = (async () => {
    fs.mkdirSync(binDir, { recursive: true });
    onStatus('Lade ffmpeg (einmalig) …');
    await download('https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-win32-x64.gz', tool('ffmpeg'), true);
  })().catch((e) => { ffPromise = null; throw e; });
  return ffPromise;
}

// ---------- Live: Ton aus dem Browser als „Radiosender“ ----------
// Jede Quelle (Browserfenster) liefert Opus/WebM-Häppchen vom Browser-Encoder (eigener Thread → kein Kratzen).
// Pro Quelle dekodiert ein kleines ffmpeg zu PCM; nur die aktive Quelle geht in EIN MP3-ffmpeg → Sonos.
// Liefert gerade niemand etwas (Pause, Umschalten), füllt ein Taktgeber mit Stille auf → Sonos bleibt verbunden.
const PCM_PER_MS = 48 * 2 * 2;
const live = { ff: null, clients: new Set(), ring: [], ringBytes: 0, lastIn: 0, lastOut: 0, startedAt: 0, hits: 0, lastHitFrom: '',
  source: null, decoders: new Map(), clock: null, buf: [], bufBytes: 0, t0: 0, sent: 0, priming: true };
// Gleichmäßiger Takt: der MP3-Encoder bekommt exakt Echtzeit-PCM. Ankommende Häppchen landen in einem
// Puffer (Jitter-Ausgleich); läuft er leer, wird mit Stille aufgefüllt – nie zusätzlich eingeschoben.
const PRE_MS = 300, MAX_MS = 1200, KEEP_MS = 450;
function bufTake(n) {
  const out = Buffer.allocUnsafe(n); let o = 0;
  while (o < n && live.buf.length) {
    const c = live.buf[0], k = Math.min(c.length, n - o);
    c.copy(out, o, 0, k); o += k;
    if (k === c.length) live.buf.shift(); else live.buf[0] = c.subarray(k);
  }
  live.bufBytes -= o;
  return o === n ? out : out.subarray(0, o);
}
function bufClear() { live.buf = []; live.bufBytes = 0; live.priming = true; }
function pump() {
  if (!live.ff) return;
  const now = Date.now();
  let target = Math.floor((now - live.t0) * 48); // Frames à 4 Byte bei 48 kHz
  let need = target - live.sent;
  if (need > 48 * 1000) { live.t0 = now - 20; live.sent = Math.floor(20 * 48); need = live.sent; } // nach Hänger nicht nachholen
  if (need <= 0) return;
  const bytes = need * 4;
  // zu viel im Puffer (Quelle schneller / Stau) → auf KEEP_MS kürzen, damit die Verzögerung nicht wächst
  if (live.bufBytes > MAX_MS * PCM_PER_MS) bufTake(live.bufBytes - KEEP_MS * PCM_PER_MS);
  if (live.priming && live.bufBytes >= PRE_MS * PCM_PER_MS) live.priming = false;
  let chunk;
  if (live.priming) chunk = Buffer.alloc(bytes);
  else {
    const got = bufTake(bytes);
    if (got.length < bytes) { live.priming = true; chunk = Buffer.concat([got, Buffer.alloc(bytes - got.length)]); }
    else chunk = got;
  }
  live.sent += need;
  live.ff.stdin.write(chunk);
}
async function liveStart(onStatus) {
  await ensureFfmpeg(onStatus);
  startServer();
  if (live.ff) return;
  const ff = spawn(tool('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'pipe:0',
    '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', '-f', 'mp3', '-flush_packets', '1', 'pipe:1'], { windowsHide: true });
  Object.assign(live, { ff, ring: [], ringBytes: 0, startedAt: Date.now(), lastIn: 0, lastOut: 0, hits: 0, t0: Date.now(), sent: 0 });
  bufClear();
  ff.stdin.on('error', () => {});
  ff.stderr.on('data', (d) => log('ffmpeg live:', d.toString().trim()));
  ff.stdout.on('data', (d) => {
    live.lastOut = Date.now();
    live.ring.push(d); live.ringBytes += d.length;
    while (live.ringBytes > 24000 * 1.2 && live.ring.length > 1) live.ringBytes -= live.ring.shift().length;
    for (const c of live.clients) { try { c.write(d); } catch (_) {} }
  });
  ff.on('close', () => { if (live.ff === ff) { live.ff = null; clearInterval(live.clock); } });
  clearInterval(live.clock);
  live.clock = setInterval(pump, 20);
}
function decoderFor(id, fresh) {
  let d = live.decoders.get(id);
  if (d && !fresh) return d;
  if (d) { try { d.stdin.end(); d.kill(); } catch (_) {} }
  d = spawn(tool('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-fflags', 'nobuffer', '-f', 'webm', '-i', 'pipe:0', '-vn', '-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1'], { windowsHide: true });
  d.stdin.on('error', () => {});
  d.stderr.on('data', (x) => log('ffmpeg decode:', x.toString().trim()));
  d.rem = null;
  d.stdout.on('data', (pcm) => {
    // nur ganze Stereo-Frames (4 Byte) weitergeben – sonst verrutschen die Samples (Knarzen)
    if (d.rem) { pcm = Buffer.concat([d.rem, pcm]); d.rem = null; }
    const whole = pcm.length - (pcm.length % 4);
    if (whole < pcm.length) d.rem = Buffer.from(pcm.subarray(whole));
    if (!live.ff || live.source !== id || !whole) return; // nur die aktive Quelle ist zu hören
    live.lastIn = Date.now();
    live.buf.push(whole === pcm.length ? pcm : pcm.subarray(0, whole)); live.bufBytes += whole;
  });
  d.on('close', () => { if (live.decoders.get(id) === d) live.decoders.delete(id); });
  live.decoders.set(id, d);
  return d;
}
// neue Aufnahme in einem Fenster beginnt (neuer WebM-Kopf) → frischer Decoder
function liveBegin(id) { if (live.ff) decoderFor(id, true); }
function liveFeed(buf, from) {
  if (!live.ff) return;
  const d = live.decoders.get(from) || decoderFor(from, true);
  d.stdin.write(buf);
}
function liveSource(id) { if (live.source !== id) bufClear(); live.source = id; }
function liveStop() {
  clearInterval(live.clock);
  for (const d of live.decoders.values()) { try { d.stdin.end(); d.kill(); } catch (_) {} }
  live.decoders.clear();
  if (live.ff) { try { live.ff.stdin.end(); live.ff.kill(); } catch (_) {} live.ff = null; }
  for (const c of live.clients) { try { c.end(); } catch (_) {} }
  live.clients.clear(); live.source = null;
}
const liveStatus = () => ({ running: !!live.ff, lastIn: live.lastIn, lastOut: live.lastOut, clients: live.clients.size, since: live.startedAt, hits: live.hits, server: !!server && server.listening, source: live.source });
const liveUrl = (speakerIp) => `${localIpFor(speakerIp)}:${PORT}/live.mp3`;

let toolsPromise = null;
function ensureTools(onStatus = () => {}) {
  if (!isWin || envTool('yt-dlp')) return Promise.resolve();
  if (toolsPromise) return toolsPromise;
  toolsPromise = (async () => {
    fs.mkdirSync(binDir, { recursive: true });
    if (!fs.existsSync(tool('yt-dlp'))) { onStatus('Lade yt-dlp (einmalig) …'); await download('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe', tool('yt-dlp')); }
    if (!fs.existsSync(tool('ffmpeg'))) { onStatus('Lade ffmpeg (einmalig) …'); await download('https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-win32-x64.gz', tool('ffmpeg'), true); }
    // yt-dlp braucht für YouTube eine JavaScript-Laufzeit (Deno)
    if (!fs.existsSync(tool('deno'))) {
      try {
        onStatus('Lade Deno (einmalig) …');
        const zip = path.join(binDir, 'deno.zip');
        await download('https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip', zip);
        await run('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -Force -LiteralPath '${zip}' -DestinationPath '${binDir}'`]);
        try { fs.unlinkSync(zip); } catch (_) {}
      } catch (e) { log('Deno konnte nicht geladen werden:', e.message); }
    }
    const stamp = path.join(binDir, 'yt-dlp.updated');
    const age = fs.existsSync(stamp) ? Date.now() - fs.statSync(stamp).mtimeMs : Infinity;
    if (age > 3 * 86400000) execFile(tool('yt-dlp'), ['-U'], { windowsHide: true, timeout: 120000 }, (e, o) => { log('yt-dlp Update:', (o || e?.message || '').trim().split('\n').pop()); try { fs.writeFileSync(stamp, ''); } catch (_) {} });
  })().catch((e) => { toolsPromise = null; throw e; });
  return toolsPromise;
}

// eindeutiger Schlüssel pro Video/Track
function keyFor(url) {
  try {
    const u = new URL(url);
    const yt = u.searchParams.get('v') || (u.hostname.includes('youtu.be') ? u.pathname.slice(1) : null) || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : null);
    if (yt && /youtu/.test(u.hostname)) return 'yt_' + yt.replace(/[^\w-]/g, '');
    return 'sc_' + crypto.createHash('sha1').update(u.hostname + u.pathname).digest('hex').slice(0, 16);
  } catch (_) { return 'x_' + crypto.createHash('sha1').update(url).digest('hex').slice(0, 16); }
}
const PLAYABLE = ['.m4a', '.mp3'];
const mimeOf = (f) => (f.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4');

function cleanup() {
  try {
    for (const n of fs.readdirSync(cacheDir)) {
      const k = n.replace(/\.\w+$/, '');
      if (/\.(mp3|m4a|info)$/.test(n) && !jobs.has(k) && !fs.existsSync(path.join(cacheDir, k + '.json'))) { try { fs.unlinkSync(path.join(cacheDir, n)); } catch (_) {} }
    }
  } catch (_) {}
  try {
    const files = fs.readdirSync(cacheDir).map((n) => { const p = path.join(cacheDir, n); const s = fs.statSync(p); return { p, t: s.mtimeMs, size: s.size }; }).sort((a, b) => b.t - a.t);
    let total = 0;
    files.forEach((f, i) => { total += f.size; if (i > 80 || total > 1.5e9) { try { fs.unlinkSync(f.p); } catch (_) {} } });
  } catch (_) {}
}

function run(cmd, args, onLine) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let out = '', err = '';
    const feed = (d, isErr) => {
      const s = d.toString(); isErr ? (err += s) : (out += s);
      s.split(/\r?\n|\r/).forEach((l) => l.trim() && onLine && onLine(l.trim()));
    };
    p.stdout.on('data', (d) => feed(d, false));
    p.stderr.on('data', (d) => feed(d, true));
    p.on('error', (e) => reject(new Error(`${path.basename(cmd)} startet nicht: ${e.message}`)));
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error((err.trim().split('\n').pop() || `Fehlercode ${code}`).replace(/^ERROR:\s*/, '')))));
  });
}

// lädt den Ton herunter (oder nimmt ihn aus dem Zwischenspeicher)
async function cache(url, onStatus = () => {}) {
  try { return await cacheRaw(url, onStatus); }
  catch (e) {
    const m = e.message || '';
    if (/confirm you.?re not a bot|Sign in to confirm|cookies/i.test(m)) { const err = new Error('YouTube verlangt eine Anmeldung'); err.code = 'YT_LOGIN'; throw err; }
    if (/Private video|members-only|age/i.test(m)) throw new Error('Video ist privat oder altersbeschränkt – Anmeldung nötig');
    throw new Error(m.length > 160 ? m.slice(0, 160) + ' …' : m);
  }
}
// Läuft gerade ein Download? key -> { file, meta, done, failed, est, waiters }
const jobs = new Map();
const BYTES_PER_SEC = 24000; // MP3 192 kbit/s, konstante Bitrate → Größe ist vorab berechenbar
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cacheRaw(url, onStatus) {
  await ensureTools(onStatus);
  const key = keyFor(url);
  const metaFile = path.join(cacheDir, key + '.json');
  if (fs.existsSync(metaFile)) {
    try {
      const m = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      if (m.file && fs.existsSync(path.join(cacheDir, m.file))) { const now = new Date(); fs.utimesSync(path.join(cacheDir, m.file), now, now); return m; }
    } catch (_) {}
  }
  if (jobs.has(key)) return jobs.get(key).ready;
  return startJob(url, key, metaFile, onStatus);
}

// yt-dlp → ffmpeg → MP3-Datei, die schon während des Ladens an Sonos ausgeliefert wird
function startJob(url, key, metaFile, onStatus) {
  const file = path.join(cacheDir, key + '.mp3');
  const infoFile = path.join(cacheDir, key + '.info');
  try { fs.unlinkSync(file); } catch (_) {}
  try { fs.unlinkSync(infoFile); } catch (_) {}
  const job = { key, file, meta: null, done: false, failed: null, est: 0 };
  jobs.set(key, job);
  job.ready = (async () => {
    onStatus('Starte …');
    const extra = [];
    if (/youtu/.test(url)) {
      const ck = await cookieProvider().catch(() => null);
      if (ck) extra.push('--cookies', ck);
      const deno = tool('deno');
      if (!isWin || fs.existsSync(deno)) extra.push('--js-runtimes', 'deno' + (isWin ? ':' + deno : ''));
    }
    const yt = spawn(tool('yt-dlp'), [...extra,
      '-f', 'bestaudio/best', '--no-playlist', '--no-warnings', '--quiet', '--no-progress',
      '--print-to-file', 'before_dl:WDMETA\t%(title)s\t%(artist,uploader,channel)s\t%(thumbnail)s\t%(duration)s', infoFile,
      '-o', '-', url], { windowsHide: true });
    const ff = spawn(tool('ffmpeg'), ['-hide_banner', '-loglevel', 'error', '-y', '-i', 'pipe:0', '-vn', '-ac', '2', '-ar', '44100',
      '-c:a', 'libmp3lame', '-b:a', '192k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', '-f', 'mp3', file], { windowsHide: true });
    yt.stdout.pipe(ff.stdin);
    ff.stdin.on('error', () => {}); yt.stdout.on('error', () => {});
    let ytErr = '', ffErr = '';
    yt.stderr.on('data', (d) => { ytErr += d; });
    ff.stderr.on('data', (d) => { ffErr += d; });
    const ytDone = new Promise((r) => yt.on('close', r));
    yt.on('error', (e) => { ytErr += e.message; });
    ff.on('error', (e) => { ffErr += e.message; });
    ff.on('close', async (code) => {
      const ytCode = await ytDone;
      if (code === 0 && ytCode === 0 && job.meta) {
        job.done = true;
        const meta = { ...job.meta, size: fs.statSync(file).size };
        fs.writeFileSync(metaFile, JSON.stringify(meta));
        try { fs.unlinkSync(infoFile); } catch (_) {}
        cleanup();
      } else {
        job.failed = (ytErr.trim().split('\n').pop() || ffErr.trim().split('\n').pop() || 'Laden fehlgeschlagen').replace(/^ERROR:\s*/, '');
        log('Stream fehlgeschlagen:', job.failed);
      }
      setTimeout(() => jobs.delete(key), job.done ? 30000 : 0);
    });
    // warten, bis Infos da sind und ein paar Sekunden Ton vorliegen
    const t0 = Date.now();
    for (;;) {
      if (job.failed) throw new Error(job.failed);
      if (!job.meta && fs.existsSync(infoFile)) {
        const line = fs.readFileSync(infoFile, 'utf8').split('\n').find((l) => l.startsWith('WDMETA\t'));
        if (line) {
          const [, title, artist, art, duration] = line.split('\t');
          const dur = Number(duration) || 0;
          job.est = Math.ceil((dur || 3 * 3600) * BYTES_PER_SEC);
          job.meta = { key, url, file: path.basename(file), title: title === 'NA' ? 'Unbekannt' : title, artist: artist === 'NA' ? '' : artist, art: art === 'NA' ? '' : art, duration: dur, mime: 'audio/mpeg' };
        }
      }
      const have = fs.existsSync(file) ? fs.statSync(file).size : 0;
      if (job.meta && (have >= 6 * BYTES_PER_SEC || job.done)) return job.meta;
      if (Date.now() - t0 > 90000) throw new Error('Laden dauert zu lange');
      if (job.meta && !job.toldBuffer) { job.toldBuffer = true; onStatus('Puffere …'); }
      await sleep(250);
    }
  })();
  job.ready.catch(() => { if (!job.done) jobs.delete(key); });
  return job.ready;
}

function localIpFor(targetIp) {
  const ips = Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
  const pre = (targetIp || '').split('.').slice(0, 3).join('.');
  return ips.find((ip) => ip.startsWith(pre + '.')) || ips[0] || '127.0.0.1';
}

// HTTP-Server für die Lautsprecher, mit Range-Unterstützung (Spulen)
// weitere Seiten auf demselben Port (Firewall-Freigabe gilt schon), z. B. die Einkaufsliste fürs Handy
const routes = [];
function route(prefix, fn) { routes.push([prefix, fn]); startServer(); }
function startServer() {
  if (server) return;
  server = http.createServer(async (req, res) => {
    for (const [pre, fn] of routes) if (req.url === pre || req.url.startsWith(pre + '/') || req.url.startsWith(pre + '?')) { try { return await fn(req, res); } catch (e) { log('Route', pre, e.message); if (!res.headersSent) res.writeHead(500); return res.end(); } }
    if (req.url.startsWith('/live.mp3')) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-cache', 'icy-name': 'WandDash', Connection: 'close' });
      if (req.method === 'HEAD') return res.end();
      live.hits++; live.lastHitFrom = req.socket.remoteAddress;
      log('Sonos hört live zu:', req.socket.remoteAddress);
      for (const b of live.ring) res.write(b);
      live.clients.add(res);
      req.on('close', () => live.clients.delete(res));
      return;
    }
    const name = decodeURIComponent((req.url.match(/^\/f\/([\w.-]+)/) || [])[1] || '');
    const f = name && path.join(cacheDir, name);
    const job = jobs.get(name.replace(/\.\w+$/, ''));
    const growing = job && !job.done && !job.failed && job.meta;
    if (!f || (!growing && !fs.existsSync(f))) { res.writeHead(404); return res.end(); }
    if (!hits.has(name)) log('Sonos holt', name, 'von', req.socket.remoteAddress, growing ? '(während des Ladens)' : '');
    hits.set(name, Date.now());
    const type = mimeOf(f);
    const total = growing ? job.est : fs.statSync(f).size;
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    let start = 0, end = total - 1;
    if (m) {
      start = m[1] ? +m[1] : total - +m[2];
      end = m[1] && m[2] ? Math.min(+m[2], total - 1) : total - 1;
      if (start >= total || start < 0) { res.writeHead(416, { 'Content-Range': `bytes */${total}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': end - start + 1 });
    } else res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': total });
    if (req.method === 'HEAD') return res.end();
    if (!growing) return fs.createReadStream(f, { start, end }).pipe(res);
    // während des Ladens: lesen, was da ist, auf den Rest warten
    let closed = false; req.on('close', () => { closed = true; });
    let pos = start, idle = 0;
    const fd = fs.openSync(f, 'r');
    try {
      const buf = Buffer.alloc(64 * 1024);
      while (!closed && pos <= end) {
        const avail = fs.fstatSync(fd).size;
        if (avail > pos) {
          const n = fs.readSync(fd, buf, 0, Math.min(buf.length, avail - pos, end - pos + 1), pos);
          pos += n; idle = 0;
          if (!res.write(buf.subarray(0, n))) await new Promise((r) => res.once('drain', r));
        } else if (job.done || job.failed) break;          // Ende (Schätzung war etwas zu groß) oder Fehler
        else { if ((idle += 150) > 60000) break; await sleep(150); }
      }
    } catch (_) {} finally { try { fs.closeSync(fd); } catch (_) {} res.end(); }
  });
  server.on('error', (e) => { log('Datei-Server:', e.message); server = null; });
  server.listen(PORT, '0.0.0.0');
}

async function prepare(url, speakerIp, onStatus) {
  const meta = await cache(url, onStatus);
  startServer();
  return { ...meta, fileUrl: `http://${localIpFor(speakerIp)}:${PORT}/f/${encodeURIComponent(meta.file)}` };
}

// wurde die Datei inzwischen von Sonos abgerufen? (sonst blockiert vermutlich die Firewall)
const fetchedSince = (file, t) => (hits.get(file) || 0) >= t;

function lookup(uri) {
  const m = (uri || '').match(new RegExp(`:${PORT}/f/([\\w.%-]+)`));
  if (!m) return null;
  const key = decodeURIComponent(m[1]).replace(/\.\w+$/, '');
  try { return JSON.parse(fs.readFileSync(path.join(cacheDir, key + '.json'), 'utf8')); } catch (_) { return null; }
}

// Windows-Firewall: alte Sperrregeln für WandDash entfernen und Freigabe fürs Heimnetz anlegen
// (fragt einmal nach Administrator-Rechten)
function firewall(exePath) {
  if (!isWin) return Promise.resolve('nur unter Windows nötig');
  const exe = (exePath || process.execPath).replace(/'/g, "''");
  const ps1 = path.join(os.tmpdir(), 'wanddash-firewall.ps1');
  fs.writeFileSync(ps1, [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$exe = '${exe}'`,
    "Get-NetFirewallRule -DisplayName 'WandDash*' | Remove-NetFirewallRule",
    "Get-NetFirewallApplicationFilter | Where-Object { $_.Program -eq $exe } | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' } | Remove-NetFirewallRule",
    "New-NetFirewallRule -DisplayName 'WandDash' -Direction Inbound -Program $exe -Action Allow -Profile Any -RemoteAddress LocalSubnet | Out-Null",
    `New-NetFirewallRule -DisplayName 'WandDash Sonos (Port ${PORT})' -Direction Inbound -Protocol TCP -LocalPort ${PORT},53701 -Action Allow -Profile Any -RemoteAddress LocalSubnet | Out-Null`
  ].join('\r\n'), 'utf8');
  return run('powershell.exe', ['-NoProfile', '-Command', `Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File "${ps1}"'`]);
}

async function refFor(url, speakerIp, onStatus) { return prepare(url, speakerIp, onStatus); }

module.exports = { liveBegin, liveSource, liveStart, liveFeed, liveStop, liveStatus, liveUrl, setCookieProvider, refFor, init, prepare, lookup, fetchedSince, firewall, PORT, route };
