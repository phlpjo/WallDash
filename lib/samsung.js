// Samsung Smart TV (Tizen, ab ca. 2016) – lokale Fernbedienung über WebSocket
const dgram = require('dgram');
const net = require('net');
const WebSocket = require('ws');

const APP_NAME = Buffer.from('WandDash').toString('base64');
let sock = null, ready = false, queue = [], cfg = { ip: null, token: null, mac: null, mode: null }, onToken = () => {}, log = console.error;

function init(c, tokenCb, logger) { cfg = { ...cfg, ...c }; onToken = tokenCb || onToken; log = logger || log; }
function configure(c) {
  const changed = c.ip !== undefined && c.ip !== cfg.ip;
  cfg = { ...cfg, ...c };
  if (changed) close();
}

function portOpen(ip, port, t = 1500) {
  return new Promise((res) => {
    const c = net.connect({ host: ip, port });
    const done = (v) => { clearTimeout(tm); c.destroy(); res(v); };
    const tm = setTimeout(() => done(false), t);
    c.on('connect', () => done(true)); c.on('error', () => done(false));
  });
}

// erkennt neue (Tizen, Port 8001) und ältere Samsung-TVs (2010–2013, Port 55000)
function discover(waitMs = 3000) {
  return new Promise((resolve) => {
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const ips = new Set();
    const STS = ['urn:samsung.com:device:RemoteControlReceiver:1', 'urn:samsung.com:device:MainTVServer2:1', 'urn:schemas-upnp-org:device:MediaRenderer:1'];
    s.on('message', (m, r) => { if (/samsung/i.test(m.toString())) ips.add(r.address); });
    s.on('error', () => {});
    s.bind(() => {
      STS.forEach((st, k) => {
        const msg = Buffer.from(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`);
        for (let i = 0; i < 2; i++) setTimeout(() => s.send(msg, 1900, '239.255.255.250'), k * 150 + i * 400);
      });
    });
    setTimeout(async () => {
      try { s.close(); } catch (_) {}
      const out = [];
      for (const ip of ips) {
        const i = await info(ip).catch(() => null);
        if (i) out.push({ ip, name: i.name, mac: i.mac, mode: 'tizen' });
        else if (await portOpen(ip, 55000)) out.push({ ip, name: 'Samsung TV', mac: null, mode: 'legacy' });
      }
      resolve(out);
    }, waitMs);
  });
}

// ---------- ältere Geräte: Fernbedienungs-Protokoll auf Port 55000 ----------
const lstr = (buf) => Buffer.concat([Buffer.from([buf.length & 0xff, 0]), buf]);
const lb64 = (x) => Buffer.from(Buffer.from(String(x)).toString('base64'));
function legacySend(keys, gap = 300) {
  return new Promise((resolve, reject) => {
    const c = net.connect({ host: cfg.ip, port: 55000 });
    const tm = setTimeout(() => { c.destroy(); reject(new Error('Fernseher antwortet nicht (aus?)')); }, 6000 + keys.length * gap);
    c.on('error', (e) => { clearTimeout(tm); reject(new Error('Fernseher nicht erreichbar – ist er an?')); });
    c.on('data', (d) => {
      const h = d.toString('hex');
      if (h.includes('64000000')) log('TV: Zugriff am Fernseher abgelehnt (Menü → Netzwerk → AllShare-Einstellungen → Fernbedienung erlauben)');
    });
    c.on('connect', async () => {
      const app = Buffer.from('iphone..iapp.samsung');
      const tvApp = Buffer.from('iphone.UE40C6500.iapp.samsung');
      const auth = Buffer.concat([Buffer.from([0x64, 0]), lstr(lb64(c.localAddress || '0.0.0.0')), lstr(lb64('wanddash-surface')), lstr(lb64('WandDash'))]);
      c.write(Buffer.concat([Buffer.from([0]), lstr(app), lstr(auth)]));
      await new Promise((r) => setTimeout(r, 400));
      for (const k of keys) {
        const msg = Buffer.concat([Buffer.from([0, 0, 0]), lstr(lb64(k))]);
        c.write(Buffer.concat([Buffer.from([0]), lstr(tvApp), lstr(msg)]));
        await new Promise((r) => setTimeout(r, gap));
      }
      setTimeout(() => { clearTimeout(tm); c.end(); resolve(true); }, 300);
    });
  });
}
const isLegacy = () => cfg.mode === 'legacy';

async function info(ip = cfg.ip) {
  if (!ip) throw new Error('Keine TV-IP');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
  try {
    const r = await fetch(`http://${ip}:8001/api/v2/`, { signal: ctl.signal });
    const j = await r.json();
    const mac = j.device?.wifiMac || null;
    if (mac && !cfg.mac) cfg.mac = mac;
    return { name: j.device?.name || j.name || 'Samsung TV', power: j.device?.PowerState || 'on', mac, model: j.device?.modelName };
  } finally { clearTimeout(t); }
}

async function power() {
  if (isLegacy()) return (await portOpen(cfg.ip, 55000)) ? 'on' : 'off';
  try { return (await info()).power; } catch (_) { return 'off'; }
}

function close() { try { sock && sock.close(); } catch (_) {} sock = null; ready = false; }

function connect() {
  if (sock || !cfg.ip) return;
  const tok = cfg.token ? `&token=${cfg.token}` : '';
  const url = `wss://${cfg.ip}:8002/api/v2/channels/samsung.remote.control?name=${APP_NAME}${tok}`;
  sock = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 4000 });
  sock.on('message', (d) => {
    let m; try { m = JSON.parse(d.toString()); } catch (_) { return; }
    if (m.event === 'ms.channel.connect') {
      ready = true;
      if (m.data?.token && m.data.token !== cfg.token) { cfg.token = m.data.token; onToken(cfg.token); }
      const q = queue; queue = []; q.forEach((x) => sock.send(x));
    } else if (m.event === 'ms.channel.unauthorized') {
      log('TV: Zugriff am Fernseher abgelehnt'); close();
    }
  });
  sock.on('close', () => { sock = null; ready = false; });
  sock.on('error', (e) => { log('TV-Verbindung:', e.message); sock = null; ready = false; });
}

function send(obj) {
  const s = JSON.stringify(obj);
  connect();
  if (ready && sock) sock.send(s);
  else { queue.push(s); setTimeout(() => { queue = queue.filter((x) => x !== s); }, 15000); }
}

const key = (k) => isLegacy() ? legacySend([k]) : send({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: k, Option: 'false', TypeOfRemote: 'SendRemoteKey' } });

async function keys(list, gap = 350) {
  if (isLegacy()) return legacySend(list, gap);
  for (const k of list) { key(k); await new Promise((r) => setTimeout(r, gap)); }
}

function launch(appId) {
  if (isLegacy()) throw new Error('Dieser Fernseher hat keine Apps');
  send({ method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId, action_type: 'DEEP_LINK' } } });
}

function wol(mac = cfg.mac) {
  if (!mac) throw new Error('MAC-Adresse des TV unbekannt');
  const hex = mac.replace(/[^0-9a-f]/gi, '');
  const pkt = Buffer.alloc(102, 0xff);
  for (let i = 1; i <= 16; i++) Buffer.from(hex, 'hex').copy(pkt, i * 6);
  const s = dgram.createSocket('udp4');
  s.bind(() => {
    s.setBroadcast(true);
    const targets = ['255.255.255.255'];
    if (cfg.ip) targets.push(cfg.ip.replace(/\.\d+$/, '.255'));
    let n = 0;
    for (const t of targets) for (let i = 0; i < 3; i++) s.send(pkt, 9, t, () => { if (++n === targets.length * 3) s.close(); });
  });
}

async function on() {
  if ((await power()) === 'on') return 'on';
  if (isLegacy()) return 'cast'; // ältere Geräte: Netzwerk ist im Standby aus → Einschalten über Chromecast (HDMI-CEC)
  try { wol(); } catch (e) { log(e.message); }
  key('KEY_POWER'); // für Geräte im Netzwerk-Standby
  return 'sent';
}
async function off() {
  if ((await power()) !== 'on') return;
  if (isLegacy()) return legacySend(['KEY_POWEROFF']);
  key('KEY_POWER');
}

async function detect(ip) {
  try { await info(ip); return 'tizen'; } catch (_) {}
  return (await portOpen(ip, 55000)) ? 'legacy' : null;
}

module.exports = { detect, init, configure, discover, info, power, key, keys, launch, on, off, close };
