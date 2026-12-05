// Google Chromecast – Status, Lautstärke, Play/Pause, TV einschalten (über HDMI-CEC)
const { Client, DefaultMediaReceiver } = require('castv2-client');
const mdns = require('./mdns');
const mdnsq = require('./mdnsq');
const dgram = require('dgram');
const net = require('net');

const found = new Map(); // ip -> {ip, name}
const MEDIA_NS = 'urn:x-cast:com.google.cast.media';
let log = console.error;

let browser = null;
function startDiscovery(logger) {
  log = logger || log;
  try {
    browser = mdns.get(log).find({ type: 'googlecast' });
    browser.on('up', (s) => {
      const ip = (s.addresses || []).find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || s.referer?.address;
      if (ip) found.set(ip, { ip, name: s.txt?.fn || s.name });
    });
    setInterval(() => { try { browser.update(); } catch (_) {} }, 60000);
    setTimeout(() => search().catch(() => {}), 3000);
  } catch (e) { log('Chromecast-Suche', e); }
}
const portOpen = (ip, port, t = 1500) => new Promise((res) => {
  const c = net.connect({ host: ip, port }); const done = (v) => { clearTimeout(tm); c.destroy(); res(v); };
  const tm = setTimeout(() => done(false), t); c.on('connect', () => done(true)); c.on('error', () => done(false));
});
// Name eines Geräts abfragen (Chromecast-Webserver auf Port 8008)
async function nameOf(ip) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2000);
    const r = await fetch(`http://${ip}:8008/ssdp/device-desc.xml`, { signal: ctl.signal }); clearTimeout(t);
    const x = await r.text();
    return (x.match(/<friendlyName>([^<]+)<\/friendlyName>/) || [])[1] || null;
  } catch (_) { return null; }
}
// zweite Suchmethode: SSDP/DIAL (findet Chromecasts auch, wenn mDNS blockiert ist)
function ssdp(waitMs = 2500) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true }); const ips = new Set();
    const msg = Buffer.from('M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: urn:dial-multiscreen-org:service:dial:1\r\n\r\n');
    sock.on('message', (_m, r) => ips.add(r.address)); sock.on('error', () => {});
    sock.bind(() => { for (let i = 0; i < 3; i++) setTimeout(() => sock.send(msg, 1900, '239.255.255.250'), i * 300); });
    setTimeout(() => { try { sock.close(); } catch (_) {} resolve([...ips]); }, waitMs);
  });
}
async function search() {
  try { browser && browser.update(); } catch (_) {}
  const [direct, ips] = await Promise.all([mdnsq.query('_googlecast._tcp').catch(() => []), ssdp()]);
  for (const d of direct) found.set(d.ip, { ip: d.ip, name: d.name });
  log('Chromecast-Suche: mDNS direkt', direct.length, '· SSDP', ips.length, '· bekannt', found.size);
  for (const ip of ips) {
    if (found.has(ip) || !(await portOpen(ip, 8009))) continue;
    found.set(ip, { ip, name: (await nameOf(ip)) || 'Chromecast' });
  }
  return list();
}
// per IP eintragen (prüft, ob dort wirklich ein Chromecast antwortet)
async function probe(ip) {
  if (!(await portOpen(ip, 8009, 2500))) throw new Error('Unter dieser IP antwortet kein Chromecast');
  const d = { ip, name: (await nameOf(ip)) || 'Chromecast' };
  found.set(ip, d);
  return d;
}
const list = () => [...found.values()];

// eine Verbindung pro Befehl – robust gegen WLAN-Abbrüche
function withClient(ip, fn, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const c = new Client();
    let done = false;
    const finish = (err, val) => { if (done) return; done = true; clearTimeout(t); try { c.close(); } catch (_) {} err ? reject(err) : resolve(val); };
    const t = setTimeout(() => finish(new Error('Chromecast antwortet nicht')), timeout);
    c.on('error', (e) => finish(e));
    c.connect(ip, async () => {
      try { finish(null, await fn(c)); } catch (e) { finish(e); }
    });
  });
}
const p = (fn) => new Promise((res, rej) => fn((e, v) => (e ? rej(e) : res(v))));

async function status(ip) {
  return withClient(ip, async (c) => {
    const st = await p((cb) => c.getStatus(cb));
    const app = (st.applications || []).find((a) => !a.isIdleScreen) || null;
    const out = { volume: Math.round((st.volume?.level ?? 0) * 100), muted: !!st.volume?.muted, app: app ? app.displayName : null, text: app?.statusText || '', playing: null, title: '', image: '' };
    if (app && (app.namespaces || []).some((n) => n.name === MEDIA_NS)) {
      try {
        const player = await p((cb) => c.join(app, DefaultMediaReceiver, cb));
        const ms = await p((cb) => player.getStatus(cb));
        if (ms) {
          out.playing = ms.playerState;
          out.title = ms.media?.metadata?.title || '';
          out.sub = ms.media?.metadata?.subtitle || ms.media?.metadata?.artist || '';
          out.image = ms.media?.metadata?.images?.[0]?.url || '';
        }
      } catch (_) {}
    }
    return out;
  });
}

async function setVolume(ip, v) {
  return withClient(ip, (c) => p((cb) => c.setVolume({ level: Math.max(0, Math.min(100, v)) / 100 }, cb)));
}
async function mute(ip, m) {
  return withClient(ip, (c) => p((cb) => c.setVolume({ muted: !!m }, cb)));
}

async function media(ip, action) {
  return withClient(ip, async (c) => {
    const st = await p((cb) => c.getStatus(cb));
    const app = (st.applications || []).find((a) => !a.isIdleScreen);
    if (!app) throw new Error('Auf dem Chromecast läuft gerade nichts');
    if (action === 'quit') return stopRaw(c, app);
    const player = await p((cb) => c.join(app, DefaultMediaReceiver, cb));
    const fnName = { play: 'play', pause: 'pause', stop: 'stop' }[action];
    return p((cb) => player[fnName](cb));
  });
}
function stopRaw(c, app) {
  return new Promise((res) => { c.receiver.stop(app.sessionId, () => res()); });
}

// Startet kurz den Standard-Empfänger: der Chromecast weckt den Fernseher per HDMI-CEC und schaltet auf seinen Eingang
async function wakeTv(ip) {
  return withClient(ip, async (c) => {
    await p((cb) => c.launch(DefaultMediaReceiver, cb));
    return true;
  }, 12000);
}

module.exports = { search, probe, startDiscovery, list, status, setVolume, mute, media, wakeTv };
