// Ein gemeinsamer mDNS-Empfänger für WLED und Chromecast (zwei getrennte stören sich unter Windows)
const { Bonjour } = require('bonjour-service');
let inst = null;
function get(log = console.error) {
  if (!inst) inst = new Bonjour({}, (e) => log('mDNS-Fehler:', e && e.message ? e.message : e));
  return inst;
}
function destroy() { try { inst && inst.destroy(); } catch (_) {} inst = null; }
module.exports = { get, destroy };
