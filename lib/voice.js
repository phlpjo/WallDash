// Offline-Spracherkennung: deutsches Vosk-Modell (≈45 MB) einmalig laden, danach läuft alles ohne Internet.
// Das Modell wird lokal über den App-Server ausgeliefert: http://127.0.0.1:53700/voice/model.tar.gz
const fs = require('fs');
const path = require('path');

const MODEL_URL = 'https://github.com/phlpjo/WallDash/releases/download/voice-model-de/vosk-model-small-de.tar.gz';
const ZIP_URLS = [
  'https://github.com/SEPIA-Framework/sepia-stt-server/releases/download/v0.9.5/vosk-model-small-de-0.15.zip',
  'https://alphacephei.com/vosk/models/vosk-model-small-de-0.15.zip'
];
let app, stream, log = () => {}, notify = () => {};
let state = { status: 'none', progress: 0, error: '' };
let run = null;

const dir = () => path.join(app.getPath('userData'), 'voice');
const file = () => path.join(dir(), 'vosk-model-small-de.tar.gz');
const set = (p) => { Object.assign(state, p); notify({ ...state }); };

// Chromiums Downloader (wie der Updater): folgt Weiterleitungen, robust bei großen Dateien
function download(url, dest, onProgress) {
  const { session } = require('electron');
  const ses = session.fromPartition('wd-voice');
  return new Promise((resolve, reject) => {
    const onItem = (_e, item) => {
      ses.removeListener('will-download', onItem);
      item.setSavePath(dest);
      item.on('updated', () => { const t = item.getTotalBytes(); if (t) onProgress(Math.floor((item.getReceivedBytes() / t) * 100)); });
      item.once('done', (_e2, st) => (st === 'completed' ? resolve() : reject(new Error('Download ' + st))));
    };
    ses.on('will-download', onItem);
    ses.downloadURL(url);
  });
}
const isGz = (f) => { try { const b = Buffer.alloc(2); const fd = fs.openSync(f, 'r'); fs.readSync(fd, b, 0, 2, 0); fs.closeSync(fd); return b[0] === 0x1f && b[1] === 0x8b && fs.statSync(f).size > 30e6; } catch (_) { return false; } };

async function fetchModel() {
  fs.mkdirSync(dir(), { recursive: true });
  const part = file() + '.part';
  set({ status: 'downloading', progress: 0, error: '' });
  try {
    await download(MODEL_URL, part, (p) => set({ progress: p }));
    if (!isGz(part)) throw new Error('Modell-Datei ungültig');
  } catch (e) {
    // Ersatz: Original-Zip laden und selbst in das Format für die Erkennung umpacken
    log('Sprache: eigenes Modell-Paket nicht ladbar (' + e.message + '), nehme Original-Zip');
    const zip = path.join(dir(), 'model.zip'), out = path.join(dir(), 'zip');
    let ok = false;
    for (const u of ZIP_URLS) { try { set({ progress: 0 }); await download(u, zip, (p) => set({ progress: p })); ok = true; break; } catch (_) {} }
    if (!ok) throw new Error('Sprachmodell nicht ladbar – Internet?');
    set({ status: 'extracting' });
    const noAsar = process.noAsar; process.noAsar = true;
    try {
      fs.rmSync(out, { recursive: true, force: true });
      await require('extract-zip')(zip, { dir: out });
      const sub = fs.readdirSync(out).map((n) => path.join(out, n)).find((p) => fs.existsSync(path.join(p, 'am')));
      if (!sub) throw new Error('Modell unvollständig');
      await require('tar').c({ gzip: true, file: part, cwd: sub, portable: true }, fs.readdirSync(sub));
    } finally { process.noAsar = noAsar; }
    fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(zip, { force: true });
  }
  fs.renameSync(part, file());
  set({ status: 'ready', progress: 100 });
  log('Sprache: Modell bereit', Math.round(fs.statSync(file()).size / 1e6), 'MB');
}

function prepare() {
  if (fs.existsSync(file()) && isGz(file())) { set({ status: 'ready', progress: 100 }); return Promise.resolve({ ...state }); }
  if (!run) run = fetchModel().catch((e) => { set({ status: 'error', error: e.message }); }).finally(() => { run = null; });
  return Promise.resolve({ ...state });
}

function serve(req, res) {
  if (!/^\/voice\/model\.tar\.gz/.test(req.url) || !fs.existsSync(file())) { res.writeHead(404); return res.end(); }
  const remote = req.socket.remoteAddress || '';
  if (!/^(::ffff:)?127\.0\.0\.1$|^::1$/.test(remote)) { res.writeHead(403); return res.end(); } // nur fürs Tablet selbst
  res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Length': fs.statSync(file()).size, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'max-age=31536000' });
  fs.createReadStream(file()).pipe(res);
}

function init(o) {
  app = o.app; stream = o.stream; if (o.log) log = o.log; if (o.notify) notify = o.notify;
  if (fs.existsSync(file()) && isGz(file())) state = { status: 'ready', progress: 100, error: '' };
  stream.route('/voice', serve);
}
const modelUrl = () => `http://127.0.0.1:${stream.PORT}/voice/model.tar.gz`;

module.exports = { init, prepare, state: () => ({ ...state, url: modelUrl() }) };
