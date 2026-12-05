// Einkaufsliste im WLAN: Handy-Seite unter http://<tablet>:53700/einkauf?k=<schlüssel>, live synchron (SSE)
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');

let store, stream, log = () => {}, onChange = () => {};
const clients = new Set();

const list = () => store.get('shopping') || [];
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
const url = () => `http://${lanIp()}:${stream.PORT}/einkauf?k=${token()}`;

function payload() {
  const freq = store.get('shoppingFreq') || {};
  const open = new Set(list().filter((i) => !i.done).map((i) => i.text.toLowerCase()));
  const sugg = Object.entries(freq).filter(([t]) => !open.has(t.toLowerCase())).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  return JSON.stringify({ items: list(), sugg });
}
function broadcast() {
  const d = `data: ${payload()}\n\n`;
  for (const c of clients) { try { c.write(d); } catch (_) { clients.delete(c); } }
}
function apply(op) {
  let l = list();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (op.op === 'add') {
    const text = String(op.text || '').trim().slice(0, 80); if (!text) return;
    if (l.some((i) => !i.done && i.text.toLowerCase() === text.toLowerCase())) return;
    const done = l.find((i) => i.done && i.text.toLowerCase() === text.toLowerCase());
    l = done ? l.map((i) => (i === done ? { ...i, done: false } : i)) : [...l, { id: uid(), text, done: false }];
    const f = store.get('shoppingFreq') || {}; f[text] = (f[text] || 0) + 1; store.set('shoppingFreq', f);
  } else if (op.op === 'toggle') l = l.map((i) => (i.id === op.id ? { ...i, done: !i.done } : i));
  else if (op.op === 'remove') l = l.filter((i) => i.id !== op.id);
  else if (op.op === 'clear') l = l.filter((i) => !i.done);
  else return;
  store.set('shopping', l);
  broadcast();
  onChange({ shopping: l, shoppingFreq: store.get('shoppingFreq') || {} });
}

function handle(req, res) {
  const u = new URL(req.url, 'http://x');
  const cookieOk = (req.headers.cookie || '').includes('wdk=' + token());
  if (u.searchParams.get('k') !== token() && !cookieOk) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Link abgelaufen – neuen QR-Code am Tablet scannen.'); }
  const p = u.pathname;
  if (p === '/einkauf/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`retry: 2000\ndata: ${payload()}\n\n`);
    clients.add(res);
    const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) {} }, 20000);
    req.on('close', () => { clearInterval(ka); clients.delete(res); });
    return;
  }
  if (p === '/einkauf/api') {
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 4000) req.destroy(); });
      req.on('end', () => { try { apply(JSON.parse(body)); } catch (_) {} res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(payload()); });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(payload());
  }
  if (p === '/einkauf/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
    return res.end(JSON.stringify({ name: 'Einkauf', short_name: 'Einkauf', start_url: `/einkauf?k=${token()}`, display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [{ src: `/einkauf/icon.svg?k=${token()}`, sizes: 'any', type: 'image/svg+xml' }] }));
  }
  if (p === '/einkauf/icon.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#000"/><g fill="none" stroke="#f2f2f2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 26h9l8 36h34l7-26H33"/><circle cx="42" cy="74" r="4"/><circle cx="68" cy="74" r="4"/></g></svg>');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': `wdk=${token()}; Path=/einkauf; Max-Age=31536000; SameSite=Lax` });
  res.end(PAGE.replace(/__K__/g, token()));
}

function init(o) {
  store = o.store; stream = o.stream; if (o.log) log = o.log; if (o.onChange) onChange = o.onChange;
  token();
  stream.route('/einkauf', handle);
  log('Einkaufsliste im WLAN:', url());
}
async function link() { const u = url(); return { url: u, qr: await QRCode.toDataURL(u, { margin: 1, width: 320, color: { dark: '#000000', light: '#ffffff' } }), devices: clients.size }; }
function resetToken() { store.set('shopToken', crypto.randomBytes(6).toString('base64url')); for (const c of clients) { try { c.end(); } catch (_) {} } clients.clear(); return link(); }

const PAGE = `<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="Einkauf">
<link rel="manifest" href="/einkauf/manifest.json?k=__K__"><link rel="apple-touch-icon" href="/einkauf/icon.svg?k=__K__">
<title>Einkauf</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:#000;color:#f2f2f2;font:17px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:calc(18px + env(safe-area-inset-top)) 16px calc(30px + env(safe-area-inset-bottom))}
h1{font-weight:300;font-size:30px;margin:4px 0 16px;display:flex;align-items:center;gap:10px}
.st{width:9px;height:9px;border-radius:50%;background:#555;margin-left:auto}.st.on{background:#7ddc8a}
form{display:flex;gap:8px;position:sticky;top:0;background:#000;padding:6px 0 10px;z-index:2}
input{flex:1;min-width:0;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:14px;padding:14px;font:inherit;outline:none}
button{font:inherit;color:inherit;border:0;cursor:pointer}
.add{background:#f2f2f2;color:#000;border-radius:14px;padding:0 18px;font-size:26px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 14px}.chip{background:rgba(255,255,255,.07);border-radius:20px;padding:8px 13px;font-size:15px;color:#ccc}
.it{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.06);border-radius:14px;padding:14px;margin-bottom:8px}
.bx{width:26px;height:26px;border-radius:8px;border:2px solid rgba(255,255,255,.4);flex:none;display:grid;place-items:center}
.done .bx{background:#f2f2f2;border-color:#f2f2f2;color:#000}.done .tx{color:#777;text-decoration:line-through}
.tx{flex:1;min-width:0;overflow-wrap:anywhere}.x{background:none;color:#777;font-size:22px;padding:0 4px}
.sec{color:#888;font-size:13px;letter-spacing:.1em;text-transform:uppercase;margin:18px 2px 8px;display:flex;justify-content:space-between;align-items:center}
.clr{background:none;color:#aaa;font-size:13px;letter-spacing:.06em;text-transform:uppercase}
.empty{color:#777;text-align:center;padding:40px 0}
</style></head><body>
<h1>Einkauf<span class="st" id="st"></span></h1>
<form id="f"><input id="in" placeholder="Was fehlt?" autocomplete="off" enterkeyhint="done"><button class="add" aria-label="Hinzufügen">+</button></form>
<div class="chips" id="sg"></div><div id="ls"></div>
<script>
const K='__K__';let S={items:[],sugg:[]};
const esc=(s)=>String(s).replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function draw(){
  const o=S.items.filter(i=>!i.done),d=S.items.filter(i=>i.done);
  const row=(i)=>'<div class="it '+(i.done?'done':'')+'" data-t="'+i.id+'"><span class="bx">'+(i.done?'✓':'')+'</span><span class="tx">'+esc(i.text)+'</span><button class="x" data-r="'+i.id+'" aria-label="Entfernen">×</button></div>';
  document.getElementById('ls').innerHTML=(o.length?o.map(row).join(''):'<div class="empty">Alles da 🎉</div>')+(d.length?'<div class="sec"><span>Erledigt</span><button class="clr" data-c>Löschen</button></div>'+d.map(row).join(''):'');
  document.getElementById('sg').innerHTML=S.sugg.map(t=>'<button class="chip" data-s="'+esc(t)+'">+ '+esc(t)+'</button>').join('');
}
async function op(o){
  // sofort anzeigen, Tablet bestätigt per Live-Verbindung
  if(o.op==='toggle')S.items=S.items.map(i=>i.id===o.id?{...i,done:!i.done}:i);
  if(o.op==='remove')S.items=S.items.filter(i=>i.id!==o.id);
  if(o.op==='clear')S.items=S.items.filter(i=>!i.done);
  if(o.op==='add'&&!S.items.some(i=>!i.done&&i.text.toLowerCase()===o.text.toLowerCase()))S.items=[...S.items,{id:'tmp',text:o.text,done:false}];
  draw();
  try{const r=await fetch('/einkauf/api?k='+K,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});S=await r.json();draw();}catch(e){setSt(false)}
}
document.getElementById('f').onsubmit=(e)=>{e.preventDefault();const i=document.getElementById('in');const t=i.value.trim();if(t){op({op:'add',text:t});i.value='';}};
document.body.addEventListener('click',(e)=>{
  const r=e.target.closest('[data-r]');if(r){op({op:'remove',id:r.dataset.r});return;}
  const c=e.target.closest('[data-c]');if(c){if(confirm('Erledigte löschen?'))op({op:'clear'});return;}
  const s=e.target.closest('[data-s]');if(s){op({op:'add',text:s.dataset.s});return;}
  const t=e.target.closest('[data-t]');if(t&&t.dataset.t!=='tmp')op({op:'toggle',id:t.dataset.t});
});
function setSt(on){document.getElementById('st').classList.toggle('on',on)}
let es;function live(){
  try{es&&es.close()}catch(_){}
  es=new EventSource('/einkauf/events?k='+K);
  es.onmessage=(m)=>{S=JSON.parse(m.data);draw();setSt(true)};
  es.onerror=()=>setSt(false);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)live()});
draw();live();
</script></body></html>`;

module.exports = { init, link, resetToken, broadcast };
