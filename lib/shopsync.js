// Einkaufsliste fürs Handy: installierbare Web-App, offline nutzbar, gleicht sich im WLAN automatisch ab.
// HTTPS (nötig für Installation + Offline) über das öffentliche Zertifikat von local-ip.sh:
//   https://192-168-178-20.local-ip.sh:53701/einkauf/  → zeigt auf die WLAN-Adresse des Tablets
// Fallback ohne Zertifikat: http://<ip>:53700/einkauf/ (dann nicht installierbar)
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const crypto = require('crypto');
const QRCode = require('qrcode');

const HTTPS_PORT = 53701;
let store, stream, log = () => {}, onChange = () => {}, dataDir = '';
let tls = null, httpsServer = null, certError = '', httpsError = '';
const clients = new Set();
const ASSET = (n) => fs.readFileSync(path.join(__dirname, 'shop', n));

const list = () => store.get('shopping') || [];
const MAIN = { id: 'main', name: 'Einkauf' };
const lists = () => { const l = store.get('shoppingLists'); return Array.isArray(l) && l.length ? l : [MAIN]; };
const inList = (i) => i.list || 'main';
const token = () => {
  let t = store.get('shopToken');
  if (!t) { t = crypto.randomBytes(6).toString('base64url'); store.set('shopToken', t); }
  return t;
};
function lanIp() {
  const all = [];
  for (const [name, arr] of Object.entries(os.networkInterfaces())) {
    for (const a of arr || []) if (a.family === 'IPv4' && !a.internal) all.push({ name, ip: a.address });
  }
  const score = (x) => (/^192\.168\./.test(x.ip) ? 3 : /^10\./.test(x.ip) ? 2 : /^172\.(1[6-9]|2\d|3[01])\./.test(x.ip) ? 1 : 0) - (/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(x.name) ? 5 : 0);
  return all.sort((a, b) => score(b) - score(a))[0]?.ip || '127.0.0.1';
}
const host = () => lanIp().replace(/\./g, '-') + '.local-ip.sh';
const httpsUrl = () => `https://${host()}:${HTTPS_PORT}/einkauf/?k=${token()}`;
const httpUrl = () => `http://${lanIp()}:${stream.PORT}/einkauf/?k=${token()}`;
const url = () => (httpsServer && httpsServer.listening ? httpsUrl() : httpUrl());

// ---------- Liste + Änderungen ----------
function payload() {
  const freq = store.get('shoppingFreq') || {};
  const open = new Set(list().filter((i) => !i.done).map((i) => i.text.toLowerCase()));
  const sugg = Object.entries(freq).filter(([t]) => !open.has(t.toLowerCase())).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  return JSON.stringify({ items: list(), lists: lists(), sugg });
}
function broadcast() {
  const d = `data: ${payload()}\n\n`;
  for (const c of clients) { try { c.write(d); } catch (_) { clients.delete(c); } }
}
// schon verarbeitete Änderungen merken (Handy schickt nach Funkloch evtl. doppelt)
const seenOps = new Set();
function applyOne(l, op, ls) {
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (op.op === 'add') {
    const text = String(op.text || '').trim().slice(0, 80); if (!text) return l;
    const lid = ls.some((x) => x.id === op.list) ? op.list : 'main';
    const same = (i) => inList(i) === lid && i.text.toLowerCase() === text.toLowerCase();
    if (l.some((i) => !i.done && same(i))) return l;
    const done = l.find((i) => i.done && same(i));
    const f = store.get('shoppingFreq') || {}; f[text] = (f[text] || 0) + 1; store.set('shoppingFreq', f);
    return done ? l.map((i) => (i === done ? { ...i, done: false } : i)) : [...l, { id: String(op.id || uid()).slice(0, 40), text, done: false, list: lid }];
  }
  if (op.op === 'listRemove') return l.filter((i) => inList(i) !== op.id);
  if (op.op === 'set') return l.map((i) => (i.id === op.id ? { ...i, done: !!op.done } : i));
  if (op.op === 'toggle') return l.map((i) => (i.id === op.id ? { ...i, done: !i.done } : i));
  if (op.op === 'remove') return l.filter((i) => i.id !== op.id);
  if (op.op === 'removeMany') { const ids = new Set(op.ids || []); return l.filter((i) => !ids.has(i.id)); }
  if (op.op === 'clear') return l.filter((i) => !(i.done && (!op.list || inList(i) === op.list)));
  return l;
}
// Listen (Tabs) selbst: anlegen, umbenennen, löschen (die letzte bleibt)
function applyLists(ls, op) {
  const name = String(op.name || '').trim().slice(0, 30);
  if (op.op === 'listAdd' && name && !ls.some((x) => x.id === op.id)) return [...ls, { id: String(op.id).slice(0, 40), name }];
  if (op.op === 'listRename' && name) return ls.map((x) => (x.id === op.id ? { ...x, name } : x));
  if (op.op === 'listRemove' && ls.length > 1) return ls.filter((x) => x.id !== op.id);
  return ls;
}
function apply(ops) {
  let l = list(), ls = lists(), n = 0;
  for (const op of [].concat(ops || [])) {
    if (!op || typeof op !== 'object') continue;
    if (op.opId) { if (seenOps.has(op.opId)) continue; seenOps.add(op.opId); if (seenOps.size > 2000) seenOps.delete(seenOps.values().next().value); }
    if (op.op === 'listRemove' && ls.length <= 1) continue; // letzte Liste nie löschen
    ls = applyLists(ls, op);
    l = applyOne(l, op, ls); n++;
  }
  if (!n) return { items: l, lists: ls };
  store.set('shopping', l); store.set('shoppingLists', ls);
  broadcast();
  onChange({ shopping: l, shoppingLists: ls, shoppingFreq: store.get('shoppingFreq') || {} });
  return { items: l, lists: ls };
}

// ---------- Web-Server ----------
function readBody(req) {
  return new Promise((res) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 200000) req.destroy(); }); req.on('end', () => res(b)); });
}
async function handle(req, res) {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const secure = !!req.socket.encrypted;
  // ohne Schlüssel erlaubt: App-Hülle (enthält keine Daten)
  if (p === '/einkauf/sw.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/einkauf/' }); return res.end(ASSET('sw.js')); }
  if (p === '/einkauf/icon-192.png' || p === '/einkauf/icon-512.png') { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=604800' }); return res.end(ASSET(p.slice(9))); }
  if (p === '/einkauf/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' });
    return res.end(JSON.stringify({ name: 'Einkauf', short_name: 'Einkauf', description: 'Gemeinsame Einkaufsliste – offline nutzbar, gleicht sich im WLAN mit dem Wand-Tablet ab.', id: '/einkauf/', start_url: '/einkauf/', scope: '/einkauf/', display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [{ src: '/einkauf/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: '/einkauf/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
  }
  if (p === '/einkauf') { res.writeHead(301, { Location: '/einkauf/' + u.search }); return res.end(); }
  const k = u.searchParams.get('k') || req.headers['x-wd-key'] || '';
  if (k !== token()) {
    if (p === '/einkauf/' && !k) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(String(ASSET('page.html'))); }
    res.writeHead(403, { 'Content-Type': 'application/json' }); return res.end('{"error":"key"}');
  }
  // alte http-Links aufs installierbare https umleiten
  if (p === '/einkauf/' && !secure && httpsServer && httpsServer.listening) { res.writeHead(302, { Location: httpsUrl() }); return res.end(); }
  if (p === '/einkauf/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`retry: 3000\ndata: ${payload()}\n\n`);
    clients.add(res);
    const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) {} }, 20000);
    req.on('close', () => { clearInterval(ka); clients.delete(res); });
    return;
  }
  if (p === '/einkauf/api') {
    if (req.method === 'POST') {
      try { const b = JSON.parse(await readBody(req)); apply(b.ops || b); } catch (_) {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(payload());
  }
  if (p === '/einkauf/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(String(ASSET('page.html'))); }
  res.writeHead(404); res.end();
}

// ---------- Zertifikat von local-ip.sh ----------
async function fetchText(u) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error(u + ' ' + r.status); return await r.text(); } finally { clearTimeout(t); }
}
function certFiles() { const d = path.join(dataDir, 'tls'); return { d, cert: path.join(d, 'local-ip.pem'), key: path.join(d, 'local-ip.key') }; }
function loadCert() {
  const f = certFiles();
  try {
    const cert = fs.readFileSync(f.cert, 'utf8'), key = fs.readFileSync(f.key, 'utf8');
    const until = new Date(new crypto.X509Certificate(cert).validTo).getTime();
    return { cert, key, until };
  } catch (_) { return null; }
}
async function refreshCert(force) {
  const cur = loadCert();
  if (!force && cur && cur.until - Date.now() > 20 * 86400000) return cur;
  try {
    const [cert, key] = await Promise.all([fetchText('https://local-ip.sh/server.pem'), fetchText('https://local-ip.sh/server.key')]);
    crypto.createPrivateKey(key); const until = new Date(new crypto.X509Certificate(cert).validTo).getTime();
    const f = certFiles(); fs.mkdirSync(f.d, { recursive: true }); fs.writeFileSync(f.cert, cert); fs.writeFileSync(f.key, key);
    log('Einkauf: Zertifikat erneuert, gültig bis', new Date(until).toISOString().slice(0, 10));
    return { cert, key, until };
  } catch (e) { certError = e.message; log('Einkauf: Zertifikat nicht ladbar:', e.message); return cur; }
}
async function startHttps() {
  const c = await refreshCert(false);
  if (!c) return;
  tls = c;
  if (httpsServer) { httpsServer.setSecureContext({ cert: c.cert, key: c.key }); return; }
  httpsServer = https.createServer({ cert: c.cert, key: c.key }, (req, res) => handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch (_) {} }));
  httpsServer.on('error', (e) => { httpsError = e.message; log('Einkauf https:', e.message); httpsServer = null; });
  httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => log('Einkaufsliste (App):', httpsUrl()));
}

function init(o) {
  store = o.store; stream = o.stream; dataDir = o.dataDir || os.tmpdir(); if (o.log) log = o.log; if (o.onChange) onChange = o.onChange;
  token();
  stream.route('/einkauf', handle);
  startHttps().catch(() => {});
  setInterval(() => startHttps().catch(() => {}), 24 * 3600000); // Zertifikat täglich prüfen
}
async function link() {
  let app = !!(httpsServer && httpsServer.listening);
  // App-Link nur anbieten, wenn der Name im Heimnetz auch auflöst (FritzBox-Rebind-Schutz)
  if (app) { try { const r = await Promise.race([require('dns').promises.lookup(host()), new Promise((_, j) => setTimeout(() => j(new Error('t')), 2000))]); app = r.address === lanIp(); } catch (_) { app = false; } }
  const u = app ? httpsUrl() : httpUrl(), plain = httpUrl();
  return { url: u, plain, app, qr: await QRCode.toDataURL(u, { margin: 1, width: 320 }), qrPlain: await QRCode.toDataURL(plain, { margin: 1, width: 320 }), devices: clients.size };
}
// Selbsttest: Name → Adresse (über den Router), Zertifikat, Server erreichbar
async function diag() {
  const dns = require('dns').promises;
  const ip = lanIp(), h = host(), out = { ip, host: h, certUntil: tls ? new Date(tls.until).toISOString().slice(0, 10) : '', certError, httpsError, httpsOn: !!(httpsServer && httpsServer.listening) };
  try { const r = await dns.lookup(h); out.dns = r.address; out.dnsOk = r.address === ip; } catch (e) { out.dns = ''; out.dnsErr = e.code || e.message; out.dnsOk = false; }
  const probe = (mod, opts) => new Promise((res) => {
    const rq = mod.get({ timeout: 4000, ...opts }, (r) => { r.resume(); res({ ok: r.statusCode < 500, code: r.statusCode }); });
    rq.on('timeout', () => { rq.destroy(); res({ ok: false, err: 'Zeitüberschreitung' }); });
    rq.on('error', (e) => res({ ok: false, err: e.code || e.message }));
  });
  out.http = await probe(require('http'), { host: ip, port: stream.PORT, path: '/einkauf/sw.js' });
  out.https = out.httpsOn ? await probe(https, { host: out.dnsOk ? h : ip, servername: h, port: HTTPS_PORT, path: '/einkauf/sw.js' }) : { ok: false, err: 'läuft nicht' };
  return out;
}
function resetToken() { store.set('shopToken', crypto.randomBytes(6).toString('base64url')); for (const c of clients) { try { c.end(); } catch (_) {} } clients.clear(); return link(); }

module.exports = { init, link, diag, resetToken, broadcast, apply, lists, HTTPS_PORT };
