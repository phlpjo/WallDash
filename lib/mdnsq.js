// Direkte mDNS-Abfrage von einem eigenen Port („legacy unicast“, RFC 6762 6.7):
// Geräte antworten direkt an uns – funktioniert auch, wenn Windows Port 5353 selbst belegt.
const dgram = require('dgram');
const os = require('os');
const packet = require('dns-packet');

function ifaces() {
  return Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
}

function query(service, waitMs = 2500) {
  const name = `${service}.local`;
  return new Promise((resolve) => {
    const out = new Map(); const socks = [];
    const msg = packet.encode({ type: 'query', id: Math.floor(Math.random() * 65535), questions: [{ type: 'PTR', name, class: 'IN' }] });
    const handle = (buf, rinfo) => {
      let p; try { p = packet.decode(buf); } catch (_) { return; }
      const all = [...(p.answers || []), ...(p.additionals || [])];
      for (const ptr of all.filter((r) => r.type === 'PTR' && r.name === name)) {
        const inst = ptr.data;
        const txt = all.find((r) => r.type === 'TXT' && r.name === inst);
        const kv = {};
        for (const b of (txt && txt.data) || []) { const sv = Buffer.isBuffer(b) ? b.toString() : String(b); const i = sv.indexOf('='); if (i > 0) kv[sv.slice(0, i)] = sv.slice(i + 1); }
        const srv = all.find((r) => r.type === 'SRV' && r.name === inst);
        const a = srv && all.find((r) => r.type === 'A' && r.name === srv.data.target);
        const ip = (a && a.data) || rinfo.address;
        out.set(ip, { ip, name: kv.fn || inst.replace('.' + name, ''), txt: kv, port: srv ? srv.data.port : null });
      }
    };
    // eine Abfrage pro Netzwerkkarte, damit auch bei mehreren Adaptern (VPN, Hyper-V) das richtige Netz gefragt wird
    for (const addr of ifaces()) {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      s.on('message', handle); s.on('error', () => {});
      s.bind(0, addr, () => {
        try { s.setMulticastInterface(addr); } catch (_) {}
        for (let i = 0; i < 3; i++) setTimeout(() => { try { s.send(msg, 5353, '224.0.0.251'); } catch (_) {} }, i * 400);
      });
      socks.push(s);
    }
    setTimeout(() => { socks.forEach((s) => { try { s.close(); } catch (_) {} }); resolve([...out.values()]); }, waitMs);
  });
}

module.exports = { query };
