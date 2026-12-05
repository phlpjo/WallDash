// WLED: Suche per mDNS + JSON-API
const mdns = require('./mdns');
const mdnsq = require('./mdnsq');

const found = new Map(); // ip -> {ip, name}
const effects = new Map(); // ip -> [namen]
let bonjour = null;

function startDiscovery(onChange, log = console.error) {
  try {
    bonjour = mdns.get(log);
    const b = bonjour.find({ type: 'wled' });
    b.on('up', (s) => {
      const ip = (s.addresses || []).find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || s.referer?.address;
      if (!ip || found.has(ip)) return;
      found.set(ip, { ip, name: s.name });
      onChange && onChange();
    });
    setInterval(() => { try { b.update(); } catch (_) {} }, 60000);
    // zusätzlich direkt fragen (Windows belegt Port 5353 oft selbst)
    const direct = async () => {
      const r = await mdnsq.query('_wled._tcp').catch(() => []);
      let added = false;
      for (const d of r) if (!found.has(d.ip)) { found.set(d.ip, { ip: d.ip, name: d.name }); added = true; }
      if (added && onChange) onChange();
    };
    setTimeout(direct, 2000); setInterval(direct, 120000);
  } catch (e) { log('mDNS', e); }
}

function list(manual = []) {
  const all = new Map(found);
  for (const ip of manual) if (!all.has(ip)) all.set(ip, { ip, name: ip });
  return [...all.values()].sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
}

async function req(ip, path, body, timeout = 4000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(`http://${ip}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal
    });
    return await r.json();
  } finally { clearTimeout(t); }
}

// schlanke Abfrage: nur Zustand + Info, Effektliste einmalig
async function getState(ip) {
  const [st, info] = await Promise.all([req(ip, '/json/state'), req(ip, '/json/info')]);
  if (!effects.has(ip)) req(ip, '/json/eff', null, 6000).then((e) => effects.set(ip, e)).catch(() => {});
  const seg = (st.seg || [])[0] || {};
  return {
    ip,
    name: info?.name || ip,
    on: !!st.on,
    bri: st.bri,
    col: (seg.col && seg.col[0]) || [255, 160, 80, 0],
    cct: seg.cct ?? 127,
    fx: seg.fx ?? 0,
    sx: seg.sx ?? 128,
    ix: seg.ix ?? 128,
    effects: effects.get(ip) || [],
    online: true
  };
}

// patch: {on, bri, col:[r,g,b,w], cct, fx, sx, ix, transition}
async function setState(ip, p) {
  const body = {};
  if (p.on !== undefined) body.on = p.on;
  if (p.bri !== undefined) body.bri = Math.max(1, Math.min(255, Math.round(p.bri)));
  if (p.transition !== undefined) body.transition = Math.round(p.transition); // in 100 ms
  const seg = {};
  if (p.col) seg.col = [p.col.map((v) => Math.round(v))];
  if (p.cct !== undefined) seg.cct = Math.round(p.cct);
  if (p.fx !== undefined) seg.fx = p.fx;
  if (p.sx !== undefined) seg.sx = p.sx;
  if (p.ix !== undefined) seg.ix = p.ix;
  if (Object.keys(seg).length) body.seg = [seg];
  body.v = false;
  // ein Wiederholversuch, falls das WLAN kurz hakt
  try { return await req(ip, '/json/state', body); }
  catch (_) { return req(ip, '/json/state', body, 6000); }
}

function stop() { mdns.destroy(); }

module.exports = { startDiscovery, list, getState, setState, stop };
