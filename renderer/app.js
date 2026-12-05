/* WandDash – Oberfläche */
'use strict';

// ---------- Demo-Modus (nur wenn ohne Electron geöffnet, z. B. zum Ansehen im Browser) ----------
if (!window.api) {
  const demo = {
    store: { myLists: [{ id: 'm1', name: 'Kochen', items: [{ src: 'sp', title: 'Lofi Beats', sub: 'Chill', uri: 'spotify:track:x' }, { src: 'web', url: 'https://m.youtube.com/watch?v=a', title: 'Live Set', sub: 'YouTube' }, { src: 'lib', title: 'Years Passing', sub: 'Hokrz', uri: 'x' }] }, { id: 'm2', name: 'Party', items: [] }], tv: { ip: '192.168.178.60', name: 'Samsung TV', mode: 'legacy' }, cast: { ip: '192.168.178.70', name: 'Chromecast Wohnzimmer' } }, wled: [
      { ip: '192.168.178.41', name: 'Sofa', on: true, bri: 150, col: [255, 120, 40, 80], cct: 60, fx: 0, sx: 128, ix: 128, effects: ['Solid', 'Blink', 'Breathe', 'Wipe', 'Rainbow', 'Colorloop', 'Fire 2012', 'Candle', 'Aurora'], online: true },
      { ip: '192.168.178.42', name: 'Regal', on: true, bri: 90, col: [120, 40, 255, 0], cct: 127, fx: 0, sx: 128, ix: 128, effects: [], online: true },
      { ip: '192.168.178.43', name: 'Küche', on: false, bri: 200, col: [0, 0, 0, 255], cct: 200, fx: 0, sx: 128, ix: 128, effects: [], online: true }
    ],
    rooms: [{ uuid: 'A', name: 'Bad', ip: '1', coordinator: 'A' }, { uuid: 'B', name: 'Küche', ip: '2', coordinator: 'B' }, { uuid: 'C', name: 'Wohnzimmer', ip: '3', coordinator: 'C', tv: true }]
  };
  const st = { A: { state: 'STOPPED', title: '', artist: '', volume: 12 }, B: { state: 'PAUSED_PLAYBACK', title: 'Morgenradio', artist: 'WDR 2', volume: 20 }, C: { state: 'PLAYING', title: 'Years Passing', artist: 'Hokrz', album: '', art: '', volume: 28 } };
  window.api = {
    on() {},
    async call(ch, ...a) {
      switch (ch) {
        case 'store:get': return a[0] ? demo.store[a[0]] : demo.store;
        case 'store:set': demo.store[a[0]] = a[1]; return a[1];
        case 'wled:list': return demo.wled.map(({ ip, name }) => ({ ip, name }));
        case 'wled:get': return { ...demo.wled.find((w) => w.ip === a[0]) };
        case 'wled:set': { const w = demo.wled.find((x) => x.ip === a[0]); Object.assign(w, a[1]); return {}; }
        case 'sonos:rooms': return demo.rooms;
        case 'sonos:status': return { uuid: a[0], grouped: false, ...st[a[0]] };
        case 'sonos:favorites': return ['1LIVE', 'Beats Radio', 'Deep House Mix', 'SoundCloud Likes', 'Chillout', 'Morgen-Playlist', 'Kochen', 'Party'].map((t) => ({ title: t, uri: '', meta: '', art: '' }));
        case 'weather': return {
          current: { temperature_2m: 3.4, apparent_temperature: 0.2, weather_code: 3, is_day: 0, wind_speed_10m: 12 },
          daily: { time: ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'], weather_code: [3, 61, 2, 71, 0], temperature_2m_max: [5, 6, 4, 2, 3], temperature_2m_min: [1, 2, 0, -2, -3], precipitation_probability_max: [10, 80, 20, 60, 0] }
        };
        case 'cal:load': { const n = new Date(); const t = (d, h, m) => { const x = new Date(n); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return +x; }; return [{ title: 'Kundentermin Stolberg', start: t(0, 21, 0), end: t(0, 22, 0) }, { title: 'Müll: Gelbe Tonne', start: t(1, 0, 0), end: t(2, 0, 0), allDay: true }, { title: 'Probe Liebevolles Treiben', start: t(1, 19, 30), end: t(1, 22, 0) }]; }
        case 'bright:lux': return null;
        case 'sonos:browse': return { items: a[0] === 'A:ARTIST' ? ['Hokrz', 'Moderat', 'Bonobo', 'Fred again..', 'Ben Böhmer'].map((t, i) => ({ id: 'A:ARTIST/' + t, title: t, uri: 'x-rincon-playlist:X#A:ARTIST/' + t, container: true, cls: 'object.container.person.musicArtist' })) : [{ id: 'x/1', title: 'Years Passing', sub: 'Hokrz', uri: 'x-file-cifs://nas/music/a.flac', container: false, cls: 'object.item.audioItem.musicTrack' }], total: 5 };
        case 'nas:search': return { count: 5120, building: false, tracks: [{ id: 'x/1', title: 'Years Passing', artist: 'Hokrz', album: 'Years Passing', uri: 'x-file-cifs://nas/music/a.flac', cls: 'object.item.audioItem.musicTrack' }, { id: 'x/2', title: 'Nachtfahrt', artist: 'Hokrz', album: 'Years Passing', uri: 'x-file-cifs://nas/music/b.flac', cls: 'object.item.audioItem.musicTrack' }], folders: [{ id: 'S://nas/music/Hokrz', title: 'Hokrz', sub: '24 Titel · nas / music', container: true }] };
        case 'sonos:music': { const r = demo.rooms.find((x) => x.uuid === a[0]); const ref = demo.rooms.find((x) => x.uuid === a[2]); window.__calls = (window.__calls || []).concat([[ch, ...a]]); if (a[1]) r.coordinator = ref.coordinator; else r.coordinator = r.uuid; return { room: a[2] }; }
        case 'shop:op': {
          let items = S.st.shopping || [], lists = (S.st.shoppingLists && S.st.shoppingLists.length) ? S.st.shoppingLists : [{ id: 'main', name: 'Einkauf' }];
          for (const o of a[0]) {
            if (o.op === 'add') items = [...items, { id: o.id, text: o.text, done: false, list: o.list || 'main' }];
            if (o.op === 'set') items = items.map((i) => (i.id === o.id ? { ...i, done: o.done } : i));
            if (o.op === 'remove') items = items.filter((i) => i.id !== o.id);
            if (o.op === 'listAdd') lists = [...lists, { id: o.id, name: o.name }];
            if (o.op === 'listRename') lists = lists.map((l) => (l.id === o.id ? { ...l, name: o.name } : l));
            if (o.op === 'listRemove') { lists = lists.filter((l) => l.id !== o.id); items = items.filter((i) => (i.list || 'main') !== o.id); }
            if (o.op === 'clear') items = items.filter((i) => !(i.done && (i.list || 'main') === o.list));
          }
          return { items, lists, freq: S.st.shoppingFreq || {} };
        }
        case 'sonos:transport': window.__calls = (window.__calls || []).concat([[ch, ...a]]); return null;
        case 'sonos:tv': window.__calls = (window.__calls || []).concat([[ch, ...a]]); return { room: a[0] };
        case 'tv:power': return 'on';
        case 'cast:list': return [{ ip: '192.168.178.70', name: 'Chromecast Wohnzimmer' }];
        case 'cast:status': return { volume: 40, muted: false, app: 'YouTube', text: 'YouTube', playing: 'PLAYING', title: 'Lofi Beats', sub: '', image: '' };
        case 'app:version': return 'demo';
        case 'spotify:state': return { connected: true, me: { name: 'Phil' }, sonosReady: true, redirect: 'http://127.0.0.1:53683/callback' };
        case 'spotify:playlists': return ['Chill Mix', 'Deep Focus', 'Liebevolles Treiben', 'Daily Mix 1', 'Release Radar', 'Techno Bunker', 'Kochen', 'Sonntag'].map((t, i) => ({ kind: 'playlist', id: 'p' + i, uri: 'spotify:playlist:p' + i, title: t, sub: 'Phil', art: '', container: true }));
        case 'spotify:search': return { tracks: ['Years Passing', 'Nachtfahrt', 'Treiben'].map((t, i) => ({ kind: 'track', id: 't' + i, uri: 'spotify:track:t' + i, title: t, sub: 'Hokrz', art: '' })), playlists: ['Hokrz Mix', 'Deep Treiben'].map((t, i) => ({ kind: 'playlist', id: 'q' + i, uri: 'spotify:playlist:q' + i, title: t, sub: 'Spotify', art: '', container: true })), albums: [{ kind: 'album', id: 'a1', uri: 'spotify:album:a1', title: 'Years Passing', sub: 'Hokrz', art: '', container: true }] };
        case 'lyrics:get': return { synced: [{ t: 0, text: 'Die Jahre ziehen vorbei' }, { t: 4, text: 'wie Lichter in der Nacht' }, { t: 8, text: 'und wir tanzen weiter' }, { t: 12, text: 'bis der Morgen erwacht' }], plain: '' };
        case 'q:list': return { current: 2, items: ['Years Passing', 'Nachtfahrt', 'Morgengrauen', 'Lichter', 'Treiben'].map((t, i) => ({ n: i + 1, title: t, sub: 'Hokrz', art: '' })) };
        case 'sonos:current': return { src: 'raw', uri: 'x-file-cifs://nas/a.flac', title: 'Years Passing', sub: 'Hokrz' };
        case 'saver:dir': return 'C:\\Users\\Phil\\Pictures\\WandDash Bildschirmschoner';
        case 'saver:list': return (window.DEMO_IMGS || []).map((u, i) => ({ url: u, name: 'Bild ' + (i + 1) }));
        default: return null;
      }
    }
  };
}

const bridge = window.api;
const call = (ch, ...a) => bridge.call(ch, ...a);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Math.random().toString(36).slice(2, 9);

const S = {
  tab: 'home', st: {}, wled: [], wledSel: new Set(), wledSelInit: false,
  rooms: [], status: {}, favs: [], room: null, art: new Map(), nas: { q: '', res: null, all: false, busy: false },
  weather: null, events: [], idle: false, lastAct: Date.now(),
  dragging: false, syncedArt: null, browserOpen: false,
  alarmDone: null, sunrise: null, curBright: 70,
  src: 'fav', lib: { stack: [], items: [], total: 0, loading: false },
  tv: { power: 'unknown', found: null }, off: false, idleSince: 0, glow: null, glowArt: null
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Speicher ----------
async function loadStore() {
  for (let i = 0; i < 10; i++) {
    try {
      S.st = (await Promise.race([call('store:get'), new Promise((_, r) => setTimeout(() => r(new Error('Zeitlimit')), 3000))])) || {};
      break;
    } catch (e) { console.error('Speicher laden:', e.message); await new Promise((r) => setTimeout(r, 500)); }
  }
  if (!S.st.scenes) S.st.scenes = [{ id: 's1', name: 'Kino', data: null }, { id: 's2', name: 'Party', data: null }, { id: 's3', name: 'Gemütlich', data: null }, { id: 's4', name: 'Gute Nacht', data: null }];
  if (!S.st.quick) S.st.quick = [{ id: 'q1', name: 'Rezepte', type: 'url', target: 'https://www.chefkoch.de' }, { id: 'q2', name: 'YouTube', type: 'url', target: 'https://www.youtube.com' }];
}
function save(key, val) { S.st[key] = val; call('store:set', key, val).catch(() => {}); }

// ---------- Tageszitat ----------
const QUOTES_DEFAULT = [
  'Es ist nicht wenig Zeit, die wir haben, sondern viel Zeit, die wir nicht nutzen. — Seneca',
  'Auch eine Reise von tausend Meilen beginnt mit dem ersten Schritt. — Laozi',
  'Es ist nicht wichtig, wie langsam du gehst, solange du nicht stehen bleibst. — Konfuzius',
  'Es ist nicht genug zu wissen, man muss auch anwenden; es ist nicht genug zu wollen, man muss auch tun. — Goethe',
  'Wir sind, was wir wiederholt tun. Vortrefflichkeit ist daher keine Handlung, sondern eine Gewohnheit. — nach Aristoteles',
  'Glück ist, was passiert, wenn Vorbereitung auf Gelegenheit trifft. — nach Seneca',
  'Wer aufhört, besser zu werden, hat aufgehört, gut zu sein. — Philip Rosenthal',
  'Die beste Zeit, einen Baum zu pflanzen, war vor zwanzig Jahren. Die nächstbeste ist jetzt. — Sprichwort'
];
const quoteList = () => (Array.isArray(S.st.quotes) ? S.st.quotes : QUOTES_DEFAULT).map((q) => q.trim()).filter(Boolean);
// jeden Tag ein anderes; alle kommen einmal dran, bevor sich eins wiederholt (feste, gemischte Reihenfolge)
function dailyQuote() {
  const list = quoteList(); if (!list.length) return null;
  const now = new Date(), day = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000) + (S.st.quoteShift || 0);
  const n = list.length, round = Math.floor(day / n);
  let seed = (round * 2654435761 + n * 97) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const order = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const raw = list[order[((day % n) + n) % n]];
  const m = raw.match(/^(.*?)\s+[—–-]\s+([^—–-]{2,60})$/);
  return m ? { text: m[1].replace(/^["„“]|["“”]$/g, ''), by: m[2] } : { text: raw, by: '' };
}
const quoteHtml = (cls) => { const q = S.st.quoteOn === false ? null : dailyQuote(); return q ? `<div class="${cls}"><span class="qt">„${esc(q.text)}“</span>${q.by ? `<span class="qb">${esc(q.by)}</span>` : ''}</div>` : ''; };

// ---------- Hilfen ----------
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}
function throttle(fn, ms = 140) {
  let last = 0, t = null, args = null;
  return (...a) => {
    args = a; const now = Date.now();
    if (now - last >= ms) { last = now; fn(...args); }
    else { clearTimeout(t); t = setTimeout(() => { last = Date.now(); fn(...args); }, ms - (now - last)); }
  };
}
// Tippen / Gedrückthalten auf einem Element
function hold(el, ms, onHold, onTap) {
  let t = null, held = false, sx = 0, sy = 0;
  if (!el.querySelector('.hold-fill')) el.insertAdjacentHTML('beforeend', '<span class="hold-fill"></span>');
  el.style.setProperty('--hold', ms / 1000 + 's');
  const cancel = () => { clearTimeout(t); t = null; el.classList.remove('holding'); };
  el.addEventListener('pointerdown', (e) => {
    held = false; sx = e.clientX; sy = e.clientY;
    el.classList.add('holding');
    t = setTimeout(() => { held = true; el.classList.remove('holding'); navigator.vibrate?.(30); onHold(); }, ms);
  });
  el.addEventListener('pointermove', (e) => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) cancel(); });
  el.addEventListener('pointerup', () => { const was = !!t; cancel(); if (was && !held && onTap) onTap(); });
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
}
document.addEventListener('pointerdown', (e) => { if (e.target.matches('input[type=range]')) S.dragging = true; }, true);
document.addEventListener('pointerup', () => { S.dragging = false; }, true);

// Farbe
const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function hsv2rgb(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
function shownColor(w) {
  const [r, g, b, wh = 0] = w.col || [0, 0, 0, 0];
  if (r + g + b < 30 && wh > 0) {
    const k = (w.cct ?? 127) / 255;
    return hex([255 - 45 * k, 190 + 35 * k, 120 + 135 * k]);
  }
  return hex([r, g, b]);
}

// ---------- Tabs ----------
const TABS = [
  ['home', 'Start', 'home'], ['licht', 'Licht', 'bulb'], ['musik', 'Musik', 'music'], ['tv', 'TV', 'tv'], ['timer', 'Timer', 'timer'],
  ['einkauf', 'Einkauf', 'cart'], ['kalender', 'Kalender', 'cal'], ['wecker', 'Wecker', 'alarm'], ['mehr', 'Mehr', 'dots']
];
function buildTabs() {
  $('#tabs').innerHTML = TABS.map(([id, l, i]) => `<button data-t="${id}" class="${S.tab === id ? 'on' : ''}">${ICON(i, 28)}<span>${l}</span></button>`).join('');
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => go(b.dataset.t)));
}
function go(tab) {
  S.tab = tab;
  if (tab === 'tv') setTimeout(pollCast, 50);
  if (tab === 'mehr') call('yt:loggedIn').then((v) => { if (v !== S.ytIn) { S.ytIn = v; if (S.tab === 'mehr') render(); } }).catch(() => {});
  if (tab === 'mehr' || tab === 'musik') loadSpState().then(() => { if (S.tab === tab && !S.dragging) render(); });
  if (tab === 'mehr' && S.gcal?.connected && !(S.gcalCals || []).length) loadGcal().then(() => render(true));
  $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'p-' + tab));
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  render(true);
}
const RENDER = {};
function render(force) {
  if (S.dragging && !force) return;
  const page = $('#p-' + S.tab);
  const fn = RENDER[S.tab];
  if (!fn) return;
  const top = page.scrollTop;
  const inner = $$('[data-keepscroll]', page).map((e) => e.scrollTop);
  const focused = document.activeElement && page.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (focused && !force) return;
  try { fn(page); }
  catch (e) { console.error('Seite ' + S.tab + ':', e); page.innerHTML = `<div class="card muted">Fehler beim Anzeigen: ${esc(e.message)}</div>`; }
  page.scrollTop = top;
  $$('[data-keepscroll]', page).forEach((e, i) => { e.scrollTop = inner[i] || 0; });
}

// ---------- Uhr & Datum ----------
const fmtTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtDate = (d = new Date()) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
function tickClock() {
  $$('[data-clock]').forEach((e) => { e.textContent = fmtTime(); });
  $$('[data-date]').forEach((e) => { e.textContent = fmtDate(); });
}

// ---------- WLED ----------
async function pollWled() {
  if (S.dragging) return;
  try {
    const list = await call('wled:list');
    const names = S.st.wledNames || {};
    const res = await Promise.all(list.map(async (d) => {
      const old = S.wled.find((w) => w.ip === d.ip);
      try {
        const s = await call('wled:get', d.ip);
        return { ...s, effects: s.effects.length ? s.effects : (old?.effects || []), name: names[d.ip] || s.name, fails: 0 };
      } catch (_) {
        // erst nach 3 Fehlversuchen als offline zeigen – WLAN hakt gern mal kurz
        const fails = (old?.fails || 0) + 1;
        return { ...(old || { ip: d.ip, name: names[d.ip] || d.name, col: [0, 0, 0, 0], effects: [], on: false, bri: 128 }), fails, online: fails < 3 && !!old?.online };
      }
    }));
    const strip = (a) => JSON.stringify(a.map(({ effects, fails, ...r }) => r));
    const changed = strip(res) !== strip(S.wled);
    S.wled = res;
    if (!S.wledSelInit && res.length) { res.forEach((w) => S.wledSel.add(w.ip)); S.wledSelInit = true; }
    if (changed && ['home', 'licht'].includes(S.tab)) render();
  } catch (e) { console.error(e); }
}
const wledLocked = (ip) => (S.st.wledLock || []).includes(ip);
async function setWled(ips, patch) {
  ips = ips.filter((ip) => !wledLocked(ip)); // Schloss zu → keine Bedienung, auch nicht über „Alle“/Szenen
  for (const ip of ips) {
    const w = S.wled.find((x) => x.ip === ip);
    if (w) Object.assign(w, Object.fromEntries(Object.entries(patch).filter(([k]) => k !== 'transition')));
  }
  await Promise.all(ips.map((ip) => call('wled:set', ip, patch).catch(() => {})));
}
const onlineIps = () => S.wled.filter((w) => w.online).map((w) => w.ip);
const allIps = () => S.wled.map((w) => w.ip);
// „Alle“ dimmen/einstellen: nur Leisten, die schon an sind – aus bleibt aus (außer Ein/Aus-Knopf)
const onlyOn = (ips) => { const on = ips.filter((ip) => S.wled.find((w) => w.ip === ip)?.on); return on.length ? on : ips; };
const ctlIps = () => (S.wled.length > 1 && S.wled.every((w) => S.wledSel.has(w.ip)) ? onlyOn(selIps()) : selIps());
const selIps = () => S.wled.filter((w) => S.wledSel.has(w.ip) && !wledLocked(w.ip)).map((w) => w.ip);

// ---------- Sonos ----------
// Autoplay: kurz vor Ende des letzten Spotify-Titels ähnliche Musik anhängen
S.autoDone = {};
function autoCheck() {
  if (S.st.autoplay === false || LP.active) return;
  for (const r of S.rooms) {
    if (r.coordinator !== r.uuid) continue;
    const st = S.status[r.uuid];
    if (!st || st.state !== 'PLAYING' || !st.onQueue || !st.dur || sourceOf(st)?.kind !== 'sp' || modeOf(st).rp !== 'none') continue;
    if (st.dur - curPosRaw(st) > 45) continue;
    const sig = st.track + '|' + st.title;
    if (S.autoDone[r.uuid] === sig) continue;
    S.autoDone[r.uuid] = sig;
    call('auto:extend', r.uuid).then((n) => { if (n) toast(`Autoplay: ${n} ähnliche Titel angehängt`); }).catch((e) => console.error('Autoplay', e));
  }
}
async function pollRooms() {
  try {
    S.rooms = await call('sonos:rooms');
    if (!S.room || !S.rooms.find((r) => r.uuid === S.room)) S.room = S.rooms[0]?.uuid || null;
    if (!S.favs.length && S.rooms.length) S.favs = await call('sonos:favorites');
  } catch (e) { console.error(e); }
}
async function pollSonos() {
  if (!S.rooms.length) return;
  const res = await Promise.all(S.rooms.map((r) => call('sonos:status', r.uuid).catch(() => null)));
  let changed = false;
  for (const s of res) {
    if (!s) continue;
    if (!s.art) { const f = S.favs.find((x) => x.title === (S.st.lastFav || {})[s.uuid]); if (f?.art) s.art = f.art; }
    const old = S.status[s.uuid];
    if (!old || old.state !== s.state || old.title !== s.title || old.volume !== s.volume || old.art !== s.art || old.grouped !== s.grouped || old.uri !== s.uri || old.playMode !== s.playMode) changed = true;
    S.status[s.uuid] = s;
    if (s.art && !S.art.has(s.art)) {
      S.art.set(s.art, '');
      call('sonos:art', s.art).then((d) => { S.art.set(s.art, d); if (S.art.size > 200) S.art.delete(S.art.keys().next().value); render(); coverSync(); renderCover(); })
        .catch(() => { const k = s.art; setTimeout(() => { if (S.art.get(k) === '') S.art.delete(k); }, 15000); }); // später erneut versuchen
    }
  }
  autoCheck();
  if (S.idle) renderSbctl();
  if (changed) { if (['home', 'musik'].includes(S.tab)) render(); updateIdle(); coverSync(); if (S.idle) { saverTick(); renderCover(); updateSaverInfo(); } }
}
const roomName = (u) => S.rooms.find((r) => r.uuid === u)?.name || '';
// Live-Ton (YouTube/SoundCloud → Sonos): Sonos „spielt“ weiter, auch wenn das Video pausiert → dann zählt das Video
// TV-Ton zählt nicht als Musik: kein Einfluss auf Play/Pause, Schoner, Standby-Tasten
const isPlaying = (u) => { const s = S.status[u]; return s?.state === 'PLAYING' && !s.tv && !(s.live && S.livePaused); };
const liveSrcWv = () => (LP.active && LP.mode === 'web' ? LP.players[LP.cur] : S.link?.live ? S.link.wv : null);
function onWebPauseState(wv, playing) {
  if (playing) { if (wv === liveSrcWv() && S.livePaused) { S.livePaused = false; render(); renderSbctl(); } return; }
  // kurz warten: beim Titelwechsel pausiert das alte Video, bevor das neue startet
  setTimeout(async () => {
    const src = liveSrcWv(); if (!src || src !== wv) return;
    let st = null; try { st = await src.executeJavaScript('window.__wdState && window.__wdState()'); } catch (_) {}
    if (st && !st.p && !st.ended && !S.livePaused) { S.livePaused = true; render(); renderSbctl(); if (S.idle) saverTick(); }
  }, 900);
}
const isCoord = (u) => { const r = S.rooms.find((x) => x.uuid === u); return r && r.coordinator === r.uuid; };
// Weiter/Zurück, wenn YouTube/SoundCloud live an Sonos geht → im Browserfenster springen
function webSkip(wv, dir) {
  wv.executeJavaScript(`(() => {
    const sc = /soundcloud/.test(location.host), v = document.querySelector('video, audio');
    if ('${dir}' === 'next') {
      const b = document.querySelector(sc ? '.skipControl__next' : '.ytp-next-button, button[aria-label*="Nächstes"], button[aria-label*="Next"]');
      if (b) { b.click(); return true; }
      return false;
    }
    if (v && v.currentTime > 3) { v.currentTime = 0; return true; }
    const b = sc && document.querySelector('.skipControl__previous');
    if (b) { b.click(); return true; }
    history.back(); return true;
  })()`).then((ok) => { if (!ok) toast('Kein weiterer Titel'); }).catch(() => {});
}
async function sonos(ch, ...a) {
  if (ch === 'sonos:transport') { if (a[1] === 'pause') S.userPause = Date.now(); else if (a[1] === 'play') S.userPause = 0; }
  if (ch === 'sonos:transport' && lpTransport(a[1])) { if (a[1] === 'play') S.livePaused = false; setTimeout(pollSonos, 600); return; }
  if (ch === 'sonos:transport' && S.link?.live && S.link.wv && a[1] === 'play' && S.livePaused) {
    S.livePaused = false;
    S.link.wv.executeJavaScript(`(() => { const m = [...document.querySelectorAll('video,audio')].find((x) => x.paused && x.currentTime > 0) || document.querySelector('video,audio'); if (m) m.play(); else document.querySelector('.playControl:not(.playing)')?.click(); })()`).catch(() => {});
    if (S.status[a[0]]?.state !== 'PLAYING') call(ch, ...a).catch(() => {});
    setTimeout(pollSonos, 600); render(); return;
  }
  if (ch === 'sonos:transport' && S.link?.live && S.link.wv && ['next', 'prev'].includes(a[1])) { webSkip(S.link.wv, a[1]); setTimeout(pollSonos, 1500); return; }
  try { await call(ch, ...a); setTimeout(pollSonos, 400); }
  catch (e) {
    if (/UPnP 711|UPnP 701/.test(e.message) && ch === 'sonos:transport') toast(a[1] === 'prev' ? 'Kein vorheriger Titel' : 'Kein weiterer Titel in der Warteschlange');
    else toast('Sonos: ' + e.message);
  }
}
async function playFav(uuid, fav) {
  const last = { ...(S.st.lastFav || {}) };
  S.rooms.forEach((r) => { if (r.uuid === uuid || r.coordinator === uuid) last[r.uuid] = fav.title; });
  save('lastFav', last);
  toast(`${fav.title} → ${roomName(uuid)}`);
  leaveLive();
  await sonos('sonos:play', uuid, fav);
}

// Albumcover-Farben → WLED: so viele kräftige, unterschiedliche Farben wie Leisten an sind
function coverPalette(dataUrl, n = 1) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data;
      const B = 36, buckets = Array.from({ length: B }, (_, i) => ({ i, w: 0, r: 0, g: 0, b: 0 }));
      let total = 0;
      for (let i = 0; i < d.length; i += 4) {
        const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
        if (v < 0.18 || s < 0.25) continue;
        const w = s * s * v; total += w;
        const bk = buckets[Math.floor(h / (360 / B)) % B];
        bk.w += w; bk.r += d[i] * w; bk.g += d[i + 1] * w; bk.b += d[i + 2] * w;
      }
      if (total < 2) return res([]);
      const cand = buckets.filter((k) => k.w > total * 0.015).sort((a, b) => b.w - a.w)
        .map((k) => { const [h, s] = rgb2hsv(k.r / k.w, k.g / k.w, k.b / k.w); return { h, s }; });
      const dist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
      const picked = [];
      for (const minD of [55, 35, 18]) {
        for (const c of cand) {
          if (picked.length >= n) break;
          if (picked.every((p) => dist(p.h, c.h) >= minD)) picked.push(c);
        }
      }
      // zu wenige Farben im Cover → Varianten der vorhandenen (Ton leicht gedreht)
      for (let i = 0; picked.length < n && picked.length; i++) {
        const base = picked[i % picked.length];
        picked.push({ h: (base.h + (i % 2 ? -28 : 28) + 360) % 360, s: base.s });
      }
      res(picked.slice(0, n).map((c) => hsv2rgb(c.h, Math.max(c.s, 0.7), 1)));
    };
    img.onerror = () => res([]);
    img.src = dataUrl;
  });
}
async function dominantColor(dataUrl) { return (await coverPalette(dataUrl, 1))[0] || null; }
async function coverSync() {
  if (!S.st.coverSync || S.sunrise) return;
  const u = isPlaying(S.room) ? S.room : S.rooms.find((r) => isPlaying(r.uuid))?.uuid;
  const art = u && S.status[u]?.art;
  const data = art && S.art.get(art);
  if (!data || art === S.syncedArt) return;
  S.syncedArt = art;
  const ips = S.wled.filter((w) => w.online && w.on && !wledLocked(w.ip)).map((w) => w.ip);
  if (!ips.length) return;
  const cols = await coverPalette(data, ips.length);
  // sehr helle, dunkle oder farblose Cover → gemütliches Warmweiß
  if (!cols.length) { ips.forEach((ip) => setWled([ip], { col: [0, 0, 0, 255], cct: 30, fx: 0, transition: 40 })); return; }
  // jede Leiste ihre eigene Farbe, 4 s weicher Übergang
  ips.forEach((ip, i) => setWled([ip], { col: [...cols[i % cols.length], 0], fx: 0, transition: 40 }));
}

// ---------- Wetter ----------
const WX = (c, day = 1) => {
  if (c === 0) return [day ? 'sun' : 'moon', 'Klar'];
  if (c <= 2) return ['partly', c === 1 ? 'Überwiegend klar' : 'Teils bewölkt'];
  if (c === 3) return ['cloud', 'Bedeckt'];
  if (c === 45 || c === 48) return ['fog', 'Nebel'];
  if (c >= 51 && c <= 57) return ['rain', 'Nieselregen'];
  if (c >= 61 && c <= 67) return ['rain', 'Regen'];
  if (c >= 71 && c <= 77) return ['snow', 'Schnee'];
  if (c >= 80 && c <= 82) return ['rain', 'Schauer'];
  if (c === 85 || c === 86) return ['snow', 'Schneeschauer'];
  if (c >= 95) return ['storm', 'Gewitter'];
  return ['cloud', ''];
};
async function pollWeather() {
  const w = S.st.weather || { lat: 50.6897, lon: 6.4836 };
  try { S.weather = await call('weather', w.lat, w.lon); if (S.tab === 'home') render(); updateIdle(); } catch (e) { console.error(e); }
}
function weatherNow() {
  const c = S.weather?.current; if (!c) return null;
  const [ic, tx] = WX(c.weather_code, c.is_day);
  return { ic, tx, t: Math.round(c.temperature_2m), f: Math.round(c.apparent_temperature), wind: Math.round(c.wind_speed_10m) };
}

// ---------- Kalender ----------
const calConnected = () => (S.st.calendars || []).length > 0 || !!S.gcal?.connected;
async function pollCal() {
  if (!calConnected()) { S.events = []; return; }
  try { S.events = await call('cal:load', S.st.calendars || []); S.calErr = null; }
  catch (e) { S.calErr = e.message; console.error(e); }
  if (['home', 'kalender'].includes(S.tab)) render(); updateIdle();
}
async function loadGcal() {
  S.gcal = await call('gcal:state').catch(() => null);
  if (S.gcal?.connected) S.gcalCals = await call('gcal:calendars').catch((e) => { S.calErr = e.message; return []; });
}
const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return +x; };
function evTime(e) { return e.allDay ? 'ganztägig' : fmtTime(new Date(e.start)); }
function dayLabel(ts) {
  const t0 = dayStart(Date.now()), d = dayStart(ts);
  if (d === t0) return 'Heute';
  if (d === t0 + 86400000) return 'Morgen';
  return new Date(ts).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ---------- Szenen ----------
function captureScene() {
  const wled = {};
  for (const w of S.wled.filter((x) => x.online)) wled[w.ip] = { on: w.on, bri: w.bri, col: w.col, cct: w.cct, fx: w.fx, sx: w.sx, ix: w.ix };
  const son = {};
  for (const r of S.rooms) {
    const s = S.status[r.uuid]; if (!s) continue;
    son[r.uuid] = { vol: s.volume, playing: s.state === 'PLAYING', fav: (S.st.lastFav || {})[r.uuid] || null };
  }
  return { wled, sonos: son };
}
async function applyScene(sc) {
  if (!sc.data) { toast(`„${sc.name}“ ist leer – zum Speichern gedrückt halten`); return; }
  toast(sc.name);
  const jobs = [];
  for (const [ip, st] of Object.entries(sc.data.wled || {})) if (S.wled.find((w) => w.ip === ip && w.online)) jobs.push(setWled([ip], { ...st, transition: 15 }));
  for (const [u, st] of Object.entries(sc.data.sonos || {})) {
    if (!S.rooms.find((r) => r.uuid === u)) continue;
    jobs.push(call('sonos:volume', u, st.vol).catch(() => {}));
    if (!isCoord(u)) continue;
    if (st.playing && st.fav) {
      const f = S.favs.find((x) => x.title === st.fav);
      if (f && !(isPlaying(u) && (S.st.lastFav || {})[u] === st.fav)) jobs.push(playFav(u, f));
      else if (!isPlaying(u)) jobs.push(call('sonos:transport', u, 'play').catch(() => {}));
    } else if (!st.playing && isPlaying(u)) jobs.push(call('sonos:transport', u, 'pause').catch(() => {}));
  }
  await Promise.all(jobs);
  setTimeout(() => { pollWled(); pollSonos(); }, 600);
}
async function allOff() {
  toast('Alles aus');
  const jobs = [
    setWled(allIps(), { on: false, transition: 10 }).catch(() => {}),
    ...S.rooms.filter((r) => isCoord(r.uuid) && isPlaying(r.uuid)).map((r) => call('sonos:transport', r.uuid, 'pause').catch(() => {}))
  ];
  if (S.st.tv?.ip && S.tv.power === 'on') { jobs.push(call('tv:off').catch(() => {})); S.tv.power = 'standby'; }
  await Promise.all(jobs);
  render(true);
  setTimeout(() => { pollWled(); pollSonos(); }, 1200);
}

// ---------- Timer ----------
let audioCtx = null, beepLoop = null;
function beep() {
  try {
    audioCtx = audioCtx || new AudioContext();
    const t0 = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0, t0 + i * 0.28); g.gain.linearRampToValueAtTime(0.35, t0 + i * 0.28 + 0.02); g.gain.linearRampToValueAtTime(0, t0 + i * 0.28 + 0.2);
      o.connect(g).connect(audioCtx.destination); o.start(t0 + i * 0.28); o.stop(t0 + i * 0.28 + 0.22);
    }
  } catch (_) {}
}
function startTimer(sec, label) {
  const t = [...(S.st.timers || []), { id: uid(), label: label || fmtDur(sec), end: Date.now() + sec * 1000, total: sec * 1000 }];
  save('timers', t); toast(`Timer ${fmtDur(sec)} läuft`); render();
}
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h}:${pad(m)}:${pad(s)}`;
  return s && m < 10 ? `${m}:${pad(s)}` : (s ? `${m}:${pad(s)}` : `${m} min`);
}
const fmtLeft = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`; };
function tickTimers() {
  const now = Date.now();
  const ts = S.st.timers || [];
  const done = ts.filter((t) => t.end <= now);
  if (done.length) {
    save('timers', ts.filter((t) => t.end > now));
    done.forEach((t) => timerDone(t));
    render();
  }
  $$('[data-tleft]').forEach((e) => { const t = ts.find((x) => x.id === e.dataset.tleft); if (t) e.textContent = fmtLeft(t.end - now); });
  $$('[data-tbar]').forEach((e) => { const t = ts.find((x) => x.id === e.dataset.tbar); if (t) e.style.width = clamp(100 - ((t.end - now) / t.total) * 100, 0, 100) + '%'; });
}
async function flashLights() {
  if (S.st.timerFlash === false) return;
  const ips = onlineIps(); if (!ips.length) return;
  const before = ips.map((ip) => ({ ...S.wled.find((w) => w.ip === ip) }));
  await Promise.all(ips.map((ip) => call('wled:set', ip, { on: true, bri: 255, fx: 1, sx: 210, col: [255, 255, 255, 255] }).catch(() => {})));
  setTimeout(() => before.forEach((b) => call('wled:set', b.ip, { on: b.on, bri: b.bri, fx: b.fx, sx: b.sx, col: b.col, cct: b.cct }).catch(() => {})), 6000);
}
function timerDone(t) {
  wake();
  showAlert(`<div class="muted" style="font-size:24px">Timer abgelaufen</div><div class="big">${esc(t.label)}</div>`,
    [['OK', 'ok'], ['+ 1 min', 'plus']], (k) => { if (k === 'plus') startTimer(60, t.label + ' +1'); });
  beep(); clearInterval(beepLoop);
  let n = 0; beepLoop = setInterval(() => { if (++n > 60) clearInterval(beepLoop); beep(); }, 1500);
  flashLights();
}
function showAlert(html, buttons, onBtn) {
  const a = $('#alert');
  a.innerHTML = html + `<div class="row">${buttons.map(([l, k], i) => `<button class="btn ${i === 0 ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>`;
  a.classList.add('show');
  $$('button', a).forEach((b) => b.addEventListener('click', () => {
    clearInterval(beepLoop); a.classList.remove('show'); onBtn && onBtn(b.dataset.k);
  }));
}

// ---------- Wecker ----------
const DAYS = [['1', 'Mo'], ['2', 'Di'], ['3', 'Mi'], ['4', 'Do'], ['5', 'Fr'], ['6', 'Sa'], ['0', 'So']];
const alarmCfg = () => ({ enabled: false, days: {}, sunriseMin: 25, music: true, musicRoom: null, musicFav: null, musicVol: 18, ...(S.st.alarm || {}) });
function nextAlarm() {
  const a = alarmCfg(); if (!a.enabled) return null;
  const now = new Date();
  for (let i = 0; i < 8; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i);
    const tm = a.days[String(d.getDay())]; if (!tm) continue;
    const [h, m] = tm.split(':').map(Number); d.setHours(h, m, 0, 0);
    if (d > now) return d;
  }
  return null;
}
function checkAlarm() {
  const a = alarmCfg(); if (!a.enabled || S.sunrise) return;
  const now = new Date(); const key = now.toDateString();
  if (S.alarmDone === key) return;
  const tm = a.days[String(now.getDay())]; if (!tm) return;
  const [h, m] = tm.split(':').map(Number);
  const at = new Date(now); at.setHours(h, m, 0, 0);
  const startAt = +at - a.sunriseMin * 60000;
  if (+now >= startAt && +now < +at + 30 * 60000) { S.alarmDone = key; runSunrise(Math.max(+at - +now, 0), a); }
}
function lerp(a, b, t) { return a + (b - a) * t; }
function sunriseColor(p) {
  const stops = [[0, [255, 25, 0, 0], 0], [0.35, [255, 70, 0, 0], 0], [0.7, [255, 130, 30, 120], 40], [1, [255, 170, 80, 255], 140]];
  let i = 0; while (i < stops.length - 2 && p > stops[i + 1][0]) i++;
  const [p0, c0, k0] = stops[i], [p1, c1, k1] = stops[i + 1];
  const t = clamp((p - p0) / (p1 - p0), 0, 1);
  return { col: c0.map((v, j) => lerp(v, c1[j], t)), cct: lerp(k0, k1, t) };
}
function runSunrise(durMs, a) {
  const start = Date.now(), ips = onlineIps();
  let musicStarted = false, stopped = false;
  const step = async () => {
    if (stopped) return;
    const p = durMs ? clamp((Date.now() - start) / durMs, 0, 1) : 1;
    const { col, cct } = sunriseColor(p);
    await setWled(ips, { on: true, fx: 0, col, cct, bri: 2 + 253 * Math.pow(p, 1.7), transition: 50 });
    if (p >= 1 && !musicStarted) {
      musicStarted = true; clearInterval(iv);
      wake();
      showAlert(`<div class="muted" style="font-size:24px">${fmtDate()}</div><div class="big">Guten Morgen</div>`,
        [['Fertig', 'ok'], ['Musik aus', 'music'], ['Alles aus', 'all']],
        (k) => { if (k === 'music') S.rooms.filter((r) => isPlaying(r.uuid)).forEach((r) => call('sonos:transport', r.uuid, 'pause')); if (k === 'all') allOff(); });
      if (a.music && a.musicRoom && a.musicFav) {
        const fav = S.favs.find((f) => f.title === a.musicFav);
        if (fav) {
          await call('sonos:volume', a.musicRoom, 2).catch(() => {});
          await playFav(a.musicRoom, fav);
          let v = 2; const fade = setInterval(() => { v += 1; call('sonos:volume', a.musicRoom, Math.min(v, a.musicVol)).catch(() => {}); if (v >= a.musicVol || stopped) clearInterval(fade); }, 6000);
        }
      }
      S.sunrise = null;
    }
  };
  const iv = setInterval(step, 5000);
  S.sunrise = { stop: () => { stopped = true; clearInterval(iv); S.sunrise = null; } };
  step();
}

// ---------- Browser (Schnellaufrufe) ----------
// Browser: pro Seite (YouTube, SoundCloud, …) bleibt ein Fenster im Hintergrund offen
const webKey = (u) => { try { const h = new URL(u).hostname.replace(/^(www|m|music)\./, ''); return /youtu/.test(h) ? 'youtube' : /soundcloud/.test(h) ? 'soundcloud' : h; } catch (_) { return 'x'; } };
S.webviews = {}; // key -> webview
function rememberWeb(key, url) {
  if (!url || /accounts\.google|ServiceLogin|signin|login/i.test(url)) return;
  const m = { ...(S.st.lastWeb || {}) }; if (m[key] === url) return;
  m[key] = url; save('lastWeb', m);
}
function openQuick(q) {
  if (q.type === 'app') { call('open:external', q.target).catch((e) => toast(e.message)); return; }
  let url = q.target.trim(); if (!/^https?:/i.test(url)) url = 'https://' + url;
  const key = webKey(url);
  const isHome = (u) => { try { const x = new URL(u); return x.pathname.length <= 1 || /^\/(discover|feed)\/?$/.test(x.pathname); } catch (_) { return false; } };
  let wv = S.webviews[key];
  if (wv && !isHome(url)) wv.loadURL(url);          // gezielte Adresse (z. B. Amazon-Suche) → dorthin
  if (!wv) {
    // nach Neustart: zuletzt offene Seite statt Startseite
    const start = isHome(url) && (S.st.lastWeb || {})[key] ? S.st.lastWeb[key] : url;
    wv = document.createElement('webview');
    wv.setAttribute('useragent', navigator.userAgent.replace(/\s(Electron|WandDash|wanddash)\/[\d.]+/g, ''));
    wv.setAttribute('preload', new URL('wvpreload.js', location.href).href);
    wv.setAttribute('webpreferences', 'autoplayPolicy=no-user-gesture-required');
    wv.setAttribute('src', start); wv.setAttribute('allowpopups', '');
    wv.dataset.key = key;
    $('#bholder').appendChild(wv);
    S.webviews[key] = wv;
    const active = () => curWv() === wv;
    wv.addEventListener('page-title-updated', (e) => { if (active()) $('#btitle').textContent = e.title; if (S.link?.live && S.link.wv === wv) liveInfoUpdate(wv); });
    const nav = (e) => {
      if (e.isMainFrame === false) return;
      rememberWeb(key, e.url);
      if (!active()) return;
      const changed = e.url !== S.browserUrl; S.browserUrl = e.url;
      // verbunden + neues Video → Sonos folgt automatisch
      if (changed && S.link?.live && S.link.wv === wv) { S.link.url = e.url; setTimeout(() => liveInfoUpdate(wv), 1500); }
      else if (changed && S.link && S.link.wv === wv && S.link.url !== e.url && streamable(e.url)) sendToSonos();
      updateSonosBtn();
    };
    wv.addEventListener('did-navigate', nav); wv.addEventListener('did-navigate-in-page', nav);
    wv.addEventListener('console-message', (e) => { if (S.link && S.link.wv === wv) onVideoEvent(e.message); });
    wv.addEventListener('ipc-message', (e) => { if (e.channel === 'wd:playing') { onWebPauseState(wv, true); onWebPlaying(wv); } else if (e.channel === 'wd:paused') onWebPauseState(wv, false); });
    wv.addEventListener('dom-ready', () => { if (S.link && S.link.wv === wv) { wv.setAudioMuted(true); wv.executeJavaScript(SYNC_JS).catch(() => {}); } });
    S.browserUrl = start;
    // höchstens 3 Seiten offen halten (Speicher)
    const keys = Object.keys(S.webviews);
    if (keys.length > 3) { const old = keys.find((k) => k !== key && !(S.link && S.link.wv === S.webviews[k])); if (old) { S.webviews[old].remove(); delete S.webviews[old]; } }
  } else {
    try { S.browserUrl = wv.getURL() || url; } catch (_) { S.browserUrl = url; }
  }
  Object.values(S.webviews).forEach((w) => { w.style.display = w === wv ? '' : 'none'; });
  S.activeWeb = key;
  try { $('#btitle').textContent = wv.getTitle() || q.name; } catch (_) { $('#btitle').textContent = q.name; }
  clearInterval(S.scIv); S.scNow = null; S.scIv = setInterval(pollSoundCloud, 2000);
  $('#browser').classList.add('show'); S.browserOpen = true; updateSonosBtn();
}
// Erkennt Seiten mit einem einzelnen Video / Track
function streamable(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtube.com' || h === 'music.youtube.com') return (x.pathname === '/watch' && x.searchParams.get('v')) || x.pathname.startsWith('/shorts/');
    if (h === 'youtu.be') return x.pathname.length > 1;
    if (h === 'soundcloud.com') {
      const [a, b, c] = x.pathname.split('/').filter(Boolean);
      const skipA = ['discover', 'search', 'stream', 'feed', 'you', 'charts', 'upload', 'settings', 'notifications', 'messages', 'pages', 'people', 'terms-of-use', 'imprint', 'signin'];
      const skipB = ['sets', 'likes', 'tracks', 'albums', 'reposts', 'followers', 'following', 'popular-tracks', 'comments', 'spotlight'];
      return !!(a && b && !c && !skipA.includes(a) && !skipB.includes(b));
    }
  } catch (_) {}
  return false;
}
// ---------- Video im Browser ↔ Sonos (synchron) ----------
const SYNC_JS = `(() => { if (window.__wd) return 1; window.__wd = 1; window.__wdIgnore = 0;
  const hook = (v) => { if (v.__wdh) return; v.__wdh = 1;
    ['pause', 'play', 'seeked'].forEach((ev) => v.addEventListener(ev, () => { if (Date.now() < window.__wdIgnore) return; console.log('WDSYNC ' + ev + ' ' + v.currentTime); })); };
  const scan = () => document.querySelectorAll('video').forEach(hook);
  scan(); setInterval(scan, 2000); return 1; })()`;
const curWv = () => (S.activeWeb && S.webviews[S.activeWeb]) || null;
const vidState = (wv) => wv.executeJavaScript(`(() => { const v = document.querySelector('video'); return v ? { t: v.currentTime, p: !v.paused } : null; })()`).catch(() => null);
const vidSet = (wv, t) => wv.executeJavaScript(`(() => { const v = document.querySelector('video'); if (v) { window.__wdIgnore = Date.now() + 900; v.currentTime = ${Number(t) || 0}; } })()`).catch(() => {});

// Ziel für „Auf Sonos“: Video-/Track-Seite – oder bei SoundCloud der Titel, der unten im Player läuft
const streamTarget = () => (streamable(S.browserUrl || '') ? S.browserUrl : S.scNow || null);
async function pollSoundCloud() {
  const wv = curWv();
  if (!wv || !/soundcloud\.com/.test(S.browserUrl || '')) { if (S.scNow) { S.scNow = null; updateSonosBtn(); } return; }
  const r = await wv.executeJavaScript(`(() => { const a = document.querySelector('.playbackSoundBadge__titleLink'); return a ? { href: a.href.split('?')[0], title: a.getAttribute('title') || a.textContent.trim(), by: (document.querySelector('.playbackSoundBadge__lightLink') || {}).textContent || '' } : null; })()`).catch(() => null);
  const href = r && streamable(r.href) ? r.href : null;
  S.scTitle = r ? r.title : null; S.scBy = r ? r.by.trim() : '';
  if (href !== S.scNow) { S.scNow = href; updateSonosBtn(); }
}
function updateSonosBtn() {
  const b = $('#browser [data-b=sonos]'), r = $('#browser [data-b=room]');
  const can = S.browserOpen && S.rooms.length && (!!streamTarget() || /youtu|soundcloud/.test(S.browserUrl || ''));
  const mo = $('#browser [data-b=more]');
  mo.style.display = can ? '' : 'none'; mo.innerHTML = ICON('dots', 24);
  if (S.link) {
    b.style.display = ''; r.style.display = 'none';
    b.innerHTML = S.link.file ? `${ICON('vol', 18)} ${S.link.live ? 'Live · ' : ''}${esc(roomName(S.link.room))} · zurück aufs Tablet` : `${ICON('reload', 18)} verbinde ${esc(roomName(S.link.room))} …`;
    return;
  }
  b.style.display = r.style.display = can ? '' : 'none';
  b.innerHTML = `${ICON('play', 18)} Auf Sonos`;
  r.textContent = roomName(S.room) + ' ›';
}
// ---------- Live-Ton: Umschalten zwischen Quellen ----------
const pauseWv = (wv) => { try { wv.executeJavaScript('window.__wdPause && window.__wdPause()').catch(() => {}); } catch (_) {} };
const wvId = (wv) => { try { return wv.getWebContentsId(); } catch (_) { return null; } };
// Webview als Tonquelle für Sonos schalten – Sonos bleibt verbunden, nur die Zuleitung wechselt
async function liveTo(wv, room, info) {
  wv.setAudioMuted(true);
  wv.send('wdcap', 'start');
  await call('cap:start');
  await call('cap:source', wvId(wv));
  if (info) await call('cap:info', { ...info, pos: 0, dur: info.dur || 0, posAt: Date.now() }).catch(() => {});
  const st = await call('sonos:status', room).catch(() => null);
  if (!(st && st.live && ['PLAYING', 'TRANSITIONING'].includes(st.state))) { await sleep(500); await call('cap:play', room, info || {}); }
}
// alle anderen Quellen anhalten (Browser-Fenster, Listen-Player)
function pauseOthers(except) {
  for (const w of [...Object.values(S.webviews || {}), ...LP.players]) {
    if (w === except) continue;
    if (S.link?.wv === w && except && LP.players.includes(except)) { try { w.send('wdcap', 'stop'); } catch (_) {} }
    pauseWv(w);
  }
}
// eine Seite fängt an zu spielen
function onWebPlaying(wv) {
  if (LP.players.includes(wv)) return; // Listen-Player steuert sich selbst
  // Spiegel des Listen-Players: eigenes Abspielen ignorieren, solange es derselbe Titel ist
  if (S.mirror && S.mirror.wv === wv) {
    if ((wv.__url || '').split('&t=')[0].split('?t=')[0].includes((S.mirror.url.match(/[?&]v=([\w-]+)/) || [])[1] || S.mirror.url)) return;
    mirrorStop();
  }
  pauseOthers(wv);
  if (LP.active) {
    // Liste lief live auf Sonos → Sonos übernimmt nahtlos diesen Browser
    const room = LP.room;
    lpStop(false);
    S.room = room;
    S.link = null;
    setTimeout(() => { if (curWv() === wv) sendToSonos(); }, 100);
    return;
  }
  // war Sonos mit einem anderen Fenster verbunden → automatisch dieses übernehmen
  if (S.link?.live && S.link.wv !== wv) {
    try { S.link.wv.send('wdcap', 'stop'); S.link.wv.setAudioMuted(false); } catch (_) {}
    S.link.wv = wv; S.link.url = wv.__url || S.browserUrl;
    liveTo(wv, S.link.room).then(() => liveInfoUpdate(wv)).catch((e) => toast('Sonos: ' + e.message));
    updateSonosBtn();
  }
}
// YouTube/SoundCloud öffnen – läuft gerade etwas von dort, direkt an der richtigen Stelle
function openSite(site) {
  const home = site === 'soundcloud' ? 'https://soundcloud.com/discover' : 'https://www.youtube.com/';
  // Listen-Player spielt einen Titel dieser Seite → im Browser anzeigen (stumm, synchron zu Sonos)
  const it = LP.active && LP.mode === 'web' ? LP.items[LP.i] : null;
  if (it && siteOf(it.url) === site) return mirrorOpen(it, site);
  // Live aus dem Browser → das Fenster steht schon an der richtigen Stelle
  openQuick({ name: site === 'soundcloud' ? 'SoundCloud' : 'YouTube', type: 'url', target: home });
}
const siteOf = (u) => (/soundcloud\.com/.test(u || '') ? 'soundcloud' : /youtu/.test(u || '') ? 'youtube' : '');
// Spiegel: Browser zeigt den Titel des Listen-Players, stumm; Bild läuft ca. 2 s hinter dem Player (= synchron zum Sonos-Ton)
const SONOS_LAG = 2;
async function mirrorOpen(it, site) {
  const s = await lpState(LP.players[LP.cur]);
  const t = Math.max(0, Math.floor((s?.t || 0) - SONOS_LAG));
  let url = it.url;
  if (site === 'youtube') url += (url.includes('?') ? '&' : '?') + 't=' + t + 's';
  mirrorStop();
  openQuick({ name: it.title, type: 'url', target: url });
  const wv = curWv(); if (!wv) return;
  try { wv.setAudioMuted(true); } catch (_) {}
  S.mirror = { wv, url: it.url, item: it, site };
  if (site === 'soundcloud') { setTimeout(() => pauseWv(wv), 2500); return; } // kein Bild → nur Seite zeigen
  S.mirror.iv = setInterval(async () => {
    const M = S.mirror;
    if (!M || !LP.active || LP.items[LP.i] !== M.item || !S.browserOpen) return mirrorStop();
    const [a, b] = await Promise.all([lpState(LP.players[LP.cur]), vidState(M.wv)]);
    if (!a || !b) return;
    const target = a.t - SONOS_LAG;
    if (b.p !== a.p) M.wv.executeJavaScript(a.p ? "document.querySelector('video')?.play()" : "document.querySelector('video')?.pause()").catch(() => {});
    if (Math.abs(b.t - target) > 1.5) vidSet(M.wv, Math.max(0, target));
  }, 2000);
}
function mirrorStop() {
  if (!S.mirror) return;
  clearInterval(S.mirror.iv);
  try { S.mirror.wv.setAudioMuted(false); } catch (_) {}
  S.mirror = null;
}

// vor jeder normalen Sonos-Wiedergabe (Favorit, Spotify, NAS …): Live sauber beenden
function leaveLive() {
  if (LP.active) lpStop(false);
  if (S.link?.live) { const w = S.link.wv; stopSync(false); pauseWv(w); }
  for (const w of [...Object.values(S.webviews || {}), ...LP.players]) { try { w.send('wdcap', 'stop'); } catch (_) {} }
  call('cap:stop').catch(() => {});
}
// Position der Live-Quelle an WandDash melden (für Songtexte & Anzeige)
setInterval(async () => {
  const wv = LP.active && LP.mode === 'web' ? LP.players[LP.cur] : S.link?.live ? S.link.wv : null;
  if (!wv) return;
  const s = await wv.executeJavaScript('window.__wdState && window.__wdState()').catch(() => null);
  if (s) call('cap:info', { pos: s.t, dur: s.d, posAt: Date.now(), playing: s.p }).catch(() => {});
}, 1000);

// ---------- Listen-Player: spielt eigene Listen mit YouTube/SoundCloud-Titeln live,
// lädt den nächsten Titel vorher in einem zweiten, unsichtbaren Fenster → fast lückenlos ----------
const LP = { active: false, items: [], i: 0, room: null, players: [], cur: 0, preIdx: -1, mode: null, busy: false, started: 0, gen: 0 };
function lpPlayers() {
  if (LP.players.length) return LP.players;
  for (let k = 0; k < 2; k++) {
    const wv = document.createElement('webview');
    wv.setAttribute('useragent', navigator.userAgent.replace(/\s(Electron|WandDash|wanddash)\/[\d.]+/g, ''));
    wv.setAttribute('preload', new URL('wvpreload.js', location.href).href);
    wv.setAttribute('webpreferences', 'autoplayPolicy=no-user-gesture-required');
    wv.setAttribute('src', 'about:blank');
    wv.__ready = new Promise((res) => wv.addEventListener('dom-ready', res, { once: true }));
    wv.addEventListener('dom-ready', () => { try { wv.setAudioMuted(true); } catch (_) {} });
    wv.addEventListener('ipc-message', (e) => { if (e.channel === 'wd:playing' || e.channel === 'wd:paused') onWebPauseState(wv, e.channel === 'wd:playing'); });
    $('#lpholder').appendChild(wv);
    LP.players.push(wv);
  }
  return LP.players;
}
const lpState = (wv) => wv.executeJavaScript(`(() => { const s = window.__wdState ? window.__wdState() : null; if (s) s.ad = !!document.querySelector('.ad-showing, .ad-interrupting'); return s; })()`).catch(() => null);
async function lpLoad(wv, url, gen) {
  await wv.__ready; // Webview nimmt Befehle erst nach dem ersten Laden an
  await wv.loadURL(url).catch(() => {});
  try { wv.setAudioMuted(true); } catch (_) {}
  // warten, bis ein Medium bereit ist (SoundCloud: Wiedergabe anstoßen)
  for (let k = 0; k < 60 && gen === LP.gen; k++) {
    const s = await lpState(wv);
    if (s && s.ready >= 2) return true;
    if (k === 6 || k === 20) wv.executeJavaScript(`(() => { const v = document.querySelector('video'); if (v) { v.play(); return; } const b = document.querySelector('.sound__header .sc-button-play, .soundTitle__playButton .sc-button-play, .sc-button-play.sc-button-xlarge'); if (b) b.click(); })()`).catch(() => {});
    await sleep(250);
  }
  return false;
}
async function lpPreload(i) {
  const it = LP.items[i]; if (!it || it.src !== 'web') return;
  LP.preIdx = i;
  const wv = LP.players[LP.cur ^ 1], gen = LP.gen;
  wv.send('wdcap', 'stop');
  if (await lpLoad(wv, it.url, gen)) {
    // bereitgestellt, aber pausiert am Anfang
    wv.executeJavaScript('(() => { window.__wdPause && window.__wdPause(); const v = document.querySelector("video"); if (v) v.currentTime = 0; })()').catch(() => {});
  } else if (LP.preIdx === i) LP.preIdx = -1;
}
async function lpStartPlay(wv) {
  await wv.executeJavaScript(`(() => { const v = document.querySelector('video'); if (v) { v.play(); return 1; } const st = window.__wdcap; const a = st && st.last; if (a && a.paused) { a.play(); return 2; } const b = document.querySelector('.playControl:not(.playing), .sound__header .sc-button-play'); if (b) { b.click(); return 3; } return 0; })()`).catch(() => {});
}
async function lpGo(i) {
  if (LP.busy) return; LP.busy = true;
  const gen = ++LP.gen;
  try {
    LP.i = i;
    const it = LP.items[i];
    if (!it) { lpStop(true); toast('Liste zu Ende'); return; }
    if (it.src === 'web') {
      let wv;
      if (LP.preIdx === i) { LP.cur ^= 1; wv = LP.players[LP.cur]; }
      else { wv = LP.players[LP.cur]; if (!(await lpLoad(wv, it.url, gen))) { toast('Übersprungen: ' + it.title); LP.busy = false; return lpGo(i + 1); } }
      LP.preIdx = -1;
      const other = LP.players[LP.cur ^ 1];
      other.send('wdcap', 'stop'); pauseWv(other);
      await lpStartPlay(wv);
      LP.mode = 'web'; LP.started = Date.now();
      await liveTo(wv, LP.room, { title: it.title, artist: it.sub || '', art: it.art || '' });
    } else {
      LP.mode = 'native';
      LP.players.forEach((p) => { p.send('wdcap', 'stop'); pauseWv(p); });
      await call('cap:stop');
      await call('list:play', LP.room, [it], 0);
      LP.started = Date.now(); LP.nativePlayed = false;
    }
    toast(`▶ ${it.title}`);
    setTimeout(pollSonos, 1200);
  } catch (e) { toast(e.message); }
  finally { LP.busy = false; }
}
async function lpTick() {
  if (!LP.active || LP.busy) return;
  const next = LP.items[LP.i + 1];
  if (LP.mode === 'web') {
    const s = await lpState(LP.players[LP.cur]);
    if (!s || s.ad || !(s.d > 0)) return;
    const left = s.d - s.t;
    if (next && next.src === 'web' && LP.preIdx !== LP.i + 1 && left < 30) lpPreload(LP.i + 1);
    if ((s.ended || left < 0.2) && Date.now() - LP.started > 4000) lpGo(LP.i + 1);
  } else if (LP.mode === 'native') {
    const st = S.status[LP.room];
    if (!st) return;
    if (st.state === 'PLAYING') LP.nativePlayed = true;
    if (next && next.src === 'web' && LP.preIdx !== LP.i + 1 && st.dur && st.dur - curPosRaw(st) < 30) lpPreload(LP.i + 1);
    if (LP.nativePlayed && st.state === 'STOPPED' && Date.now() - LP.started > 4000) lpGo(LP.i + 1);
  }
}
const curPosRaw = (st) => (st.pos || 0) + (st.state === 'PLAYING' ? (Date.now() - (st.posAt || Date.now())) / 1000 : 0);
function lpStart(items, start) {
  S.livePaused = false;
  lpPlayers();
  if (S.link?.live) { const w = S.link.wv; stopSync(false); pauseWv(w); }
  pauseOthers(null);
  Object.assign(LP, { active: true, items, i: start, room: S.room, preIdx: -1, cur: 0 });
  clearInterval(LP.iv); LP.iv = setInterval(lpTick, 250);
  lpGo(start);
}
function lpStop(pauseSonos) {
  if (!LP.active) return;
  LP.active = false; LP.gen++; clearInterval(LP.iv);
  LP.players.forEach((p) => { try { p.send('wdcap', 'stop'); } catch (_) {} pauseWv(p); });
  if (pauseSonos) { call('sonos:transport', LP.room, 'pause').catch(() => {}); call('cap:stop').catch(() => {}); }
}
// Player-Tasten, während der Listen-Player läuft
function lpTransport(action) {
  if (!LP.active) return false;
  if (action === 'next') { lpGo(LP.i + 1); return true; }
  if (action === 'prev') { lpGo(Math.max(0, LP.i - 1)); return true; }
  if (LP.mode === 'web' && action === 'pause') { pauseWv(LP.players[LP.cur]); return true; }
  if (LP.mode === 'web' && action === 'play') { lpStartPlay(LP.players[LP.cur]); return true; }
  return false;
}

function stopSync(pauseSonos) {
  clearInterval(S.linkIv); S.linkIv = null;
  if (pauseSonos && S.link) call('sonos:transport', S.link.room, 'pause').catch(() => {});
  if (S.link?.live) { try { S.link.wv.send('wdcap', 'stop'); } catch (_) {} if (pauseSonos) call('cap:stop').catch(() => {}); }
  const wv = S.link?.wv || curWv();
  S.link = null;
  if (wv) { try { wv.setAudioMuted(false); } catch (_) {} }
  updateSonosBtn();
}
// Titel/Bild für die Anzeige (Sonos, Dashboard, Bildschirmschoner)
async function liveInfoUpdate(wv) {
  const r = await wv.executeJavaScript(`(() => {
    const yt = location.href.match(/[?&]v=([\\w-]{6,})/) || location.pathname.match(/shorts\\/([\\w-]+)/);
    const sc = document.querySelector('.playbackSoundBadge__titleLink');
    const scImg = document.querySelector('.playbackSoundBadge__avatar span[style*="background-image"]');
    const ch = document.querySelector('ytd-channel-name a, #owner #channel-name a, .slim-owner-channel-name, ytm-slim-owner-renderer .slim-owner-channel-name');
    if (sc) return { title: sc.getAttribute('title') || sc.textContent.trim(), artist: ((document.querySelector('.playbackSoundBadge__lightLink') || {}).textContent || '').trim(), art: scImg ? (scImg.style.backgroundImage.match(/url\\("?(.*?)"?\\)/) || [])[1] || '' : '' };
    return { title: document.title.replace(/^\\(\\d+\\)\\s*/, '').replace(/\\s*-\\s*YouTube.*$/, ''), artist: ch ? ch.textContent.trim() : '', art: yt ? 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg' : '' };
  })()`).catch(() => null);
  if (r) { call('cap:info', r).catch(() => {}); return r; }
  return {};
}
// Live: Ton der Seite abgreifen und wie einen Radiosender an Sonos geben – kein Download, keine Bot-Sperre
async function sendToSonos() {
  const room = S.link?.room || S.room, wv = curWv();
  if (!wv || S.link?.live) return;
  if (LP.active) lpStop(false);
  pauseOthers(wv);
  S.link = { url: S.browserUrl, room, wv, live: true, file: null }; S.livePaused = false;
  updateSonosBtn();
  try {
    // falls gerade nichts spielt: Wiedergabe anstoßen
    wv.executeJavaScript("(() => { const v = document.querySelector('video'); if (v && v.paused) v.play(); else { const b = document.querySelector('.playControl:not(.playing)'); if (b && document.querySelector('.playbackSoundBadge__titleLink')) b.click(); } })()").catch(() => {});
    const info = await liveInfoUpdate(wv);
    await liveTo(wv, room, info);
    if (!S.link?.live) return;
    S.link.file = 'live';
    toast(`▶ live auf ${roomName(room)}${S.st.liveLagShown ? '' : ' · Ton kommt ein paar Sekunden nach dem Bild'}`);
    if (!S.st.liveLagShown) save('liveLagShown', true);
    setTimeout(pollSonos, 1500);
    setTimeout(async () => { const st = await call('cap:status').catch(() => null); if (S.link?.live && st && !st.lastIn) toast('Noch kein Ton – Video kurz pausieren und wieder starten'); }, 4000);
  } catch (e) {
    toast('Sonos: ' + e.message);
    try { wv.send('wdcap', 'stop'); } catch (_) {}
    call('cap:stop').catch(() => {});
    stopSync(false);
  }
  updateSonosBtn();
}
async function sendToSonosFile() {
  const url = streamTarget(), room = S.link?.room || S.room, wv = curWv();
  if (!wv || !url) return;
  const isSC = /soundcloud\.com/.test(url);
  // SoundCloud: eigenen Player anhalten (kein Video zum Mitlaufen); YouTube: stumm weiterlaufen
  if (isSC) wv.executeJavaScript("(() => { const b = document.querySelector('.playControl.playing'); if (b) b.click(); })()").catch(() => {});
  else wv.setAudioMuted(true);
  clearInterval(S.linkIv);
  S.link = { url, room, file: null, wv };
  updateSonosBtn();
  const v0 = await vidState(wv);
  try {
    const r = await call('stream:play', room, url, v0 ? { t: v0.t, at: v0.p ? Date.now() : 0 } : null);
    if (!S.link || S.link.url !== url) return; // inzwischen weitergeklickt
    S.link.file = r.file;
    if (v0 && !v0.p) call('sonos:transport', room, 'pause').catch(() => {});
    await wv.executeJavaScript(SYNC_JS).catch(() => {});
    S.linkIv = setInterval(syncTick, 4000);
    setTimeout(syncTick, 1500);
    toast(`▶ ${r.title} → ${roomName(room)}`);
    setTimeout(pollSonos, 1200);
  } catch (e) {
    if (isYtLogin(e)) ytLoginHelp(); else toast('Sonos: ' + e.message);
    if (S.link && S.link.url === url) stopSync(false);
  }
  updateSonosBtn();
}
// alle 4 s: Video an die Sonos-Position anpassen
async function syncTick() {
  const L = S.link, wv = L && L.wv;
  if (!L || !L.file || !wv || L.live) return;
  const [p, v] = await Promise.all([call('sonos:position', L.room).catch(() => null), vidState(wv)]);
  if (!p || !v || S.link !== L) return;
  if (!decodeURIComponent(p.uri || '').includes(L.file)) { stopSync(false); toast('Sonos spielt inzwischen etwas anderes'); return; }
  if (p.state === 'PLAYING' && v.p) {
    const now = p.pos + (Date.now() - p.at) / 1000 + 0.5; // Sonos meldet ganze Sekunden
    if (Math.abs(v.t - now) > 1.6) vidSet(wv, now);
  }
}
// Pause / Play / Spulen im Video → Sonos
function onVideoEvent(msg) {
  if (S.link?.live) return; // live: Pause/Play wirken direkt auf den Ton
  const m = /^WDSYNC (\w+) ([\d.]+)/.exec(msg || '');
  if (!m || !S.link || !S.link.file) return;
  const [, ev, t] = m, room = S.link.room;
  if (ev === 'pause') call('sonos:transport', room, 'pause').catch(() => {});
  if (ev === 'play') call('sonos:seek', room, +t).catch(() => {}).then(() => call('sonos:transport', room, 'play').catch(() => {}));
  if (ev === 'seeked') call('sonos:seek', room, +t).catch(() => {});
}
// YouTube-Bot-Sperre: einmal im WandDash-Browser anmelden (oder cookies.txt importieren)
const isYtLogin = (e) => /verlangt eine Anmeldung/.test(e?.message || e || '');
function ytLoginHelp() {
  modal(`<h1>YouTube möchte eine Anmeldung</h1>
    <p class="muted">YouTube sperrt das Laden ohne Anmeldung, besonders bei Internet über Starlink. Melde dich einmal im WandDash-Browser bei YouTube an – WandDash nutzt die Anmeldung dann auch zum Laden für Sonos.</p>
    <p class="muted" style="font-size:14px">Falls Google die Anmeldung im eingebauten Browser ablehnt: am PC mit der Browser-Erweiterung „Get cookies.txt LOCALLY“ auf youtube.com eine <b>cookies.txt</b> speichern und hier importieren.</p>
    <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="btn small" data-x>Später</button><div class="grow"></div><button class="btn small" data-imp>cookies.txt importieren</button><button class="btn on" data-login>Bei YouTube anmelden</button></div>`, (c) => {
    $('[data-x]', c).addEventListener('click', closeModal);
    $('[data-login]', c).addEventListener('click', () => { closeModal(); stopSync(false); openQuick({ name: 'YouTube-Anmeldung', type: 'url', target: 'https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://www.youtube.com/') }); });
    $('[data-imp]', c).addEventListener('click', async () => { closeModal(); if (await call('yt:importCookies').catch(() => false)) toast('Importiert – nochmal „Auf Sonos“ tippen'); });
  });
}
function firewallHelp() {
  modal(`<h1>Sonos erreicht das Surface nicht</h1>
    <p class="muted">Der Ton liegt bereit, aber die Lautsprecher konnten ihn nicht abholen. Meist blockiert das die Windows-Firewall – deren Rückfrage erscheint beim ersten Mal oft unsichtbar hinter dem Vollbild. Oder das WLAN ist in Windows als „Öffentlich“ eingestellt.</p>
    <p class="muted">„Freigabe einrichten“ erlaubt nur Geräten aus deinem Heimnetz den Zugriff auf WandDash (Port ${53700}). Windows fragt dafür einmal nach Administrator-Rechten.</p>
    <div class="row" style="margin-top:16px"><button class="btn small" data-x>Später</button><div class="grow"></div><button class="btn on" data-fw>Freigabe einrichten</button></div>`, (c) => {
    $('[data-x]', c).addEventListener('click', closeModal);
    $('[data-fw]', c).addEventListener('click', async () => {
      closeModal();
      try { await call('stream:firewall'); toast('Freigabe eingerichtet – nochmal „Auf Sonos“ tippen'); } catch (e) { toast('Firewall: ' + e.message); }
      stopSync(false);
    });
  });
}

function initBrowser() {
  const b = $('#browser');
  $('[data-b=back]', b).innerHTML = ICON('back', 28);
  $('[data-b=fwd]', b).innerHTML = ICON('fwd', 28);
  $('[data-b=reload]', b).innerHTML = ICON('reload', 26);
  $$('[data-b]', b).forEach((btn) => btn.addEventListener('click', () => {
    const wv = curWv();
    const k = btn.dataset.b;
    if (k === 'close') {
      mirrorStop();
      clearInterval(S.scIv); S.scNow = null;
      const w = curWv();
      if (w) {
        try { rememberWeb(w.dataset.key, w.getURL()); } catch (_) {}
        // läuft nicht über Sonos → auf dem Tablet anhalten (bleibt aber an der Stelle)
        if (!(S.link && S.link.wv === w)) w.executeJavaScript("(() => { document.querySelectorAll('video,audio').forEach((m) => m.pause()); const b = document.querySelector('.playControl.playing'); if (b) b.click(); })()").catch(() => {});
      }
      b.classList.remove('show'); S.browserOpen = false; S.lastAct = Date.now(); updateSonosBtn(); return;
    }
    if (k === 'sonos') return S.link ? stopSync(true) : sendToSonos();
    if (k === 'more') {
      const title = ($('#btitle').textContent || '').replace(/\s*[-|–]\s*(YouTube|YouTube Music)$/i, '').replace(/\s*\|\s*.*SoundCloud.*$/i, '') || 'Video';
      const url = streamTarget(), sc = /soundcloud/.test(url || '');
      return itemMenu({ src: 'web', url, title: sc && S.scNow === url && S.scTitle ? S.scTitle : title, sub: sc ? (S.scBy || 'SoundCloud') : 'YouTube' }, { play: sendToSonos });
    }
    if (k === 'room') { const i = S.rooms.findIndex((r) => r.uuid === S.room); S.room = S.rooms[(i + 1) % S.rooms.length].uuid; updateSonosBtn(); return; }
    if (!wv) return;
    if (k === 'back' && wv.canGoBack()) wv.goBack();
    if (k === 'fwd' && wv.canGoForward()) wv.goForward();
    if (k === 'reload') wv.reload();
  }));
}

// ---------- Modal ----------
function modal(html, bind) {
  const m = $('#modal');
  m.innerHTML = `<div class="card">${html}</div>`;
  m.classList.add('show');
  m.onclick = (e) => { if (e.target === m) closeModal(); };
  bind && bind($('.card', m));
}
function closeModal() { $('#modal').classList.remove('show'); $('#modal').innerHTML = ''; }

function timePicker(title, value, onSave, extra = []) {
  let [h, m] = (value || '07:00').split(':').map(Number);
  modal(`<h1>${esc(title)}</h1>
    <div class="timepick">
      <div class="c"><button class="ibtn" data-a="h+">${ICON('plus')}</button><div class="v" data-v="h"></div><button class="ibtn" data-a="h-">${ICON('minus')}</button></div>
      <div class="v" style="width:30px">:</div>
      <div class="c"><button class="ibtn" data-a="m+">${ICON('plus')}</button><div class="v" data-v="m"></div><button class="ibtn" data-a="m-">${ICON('minus')}</button></div>
    </div>
    <div class="row" style="flex-wrap:wrap">${extra.map(([l, k]) => `<button class="btn small" data-x="${k}">${l}</button>`).join('')}<div class="grow"></div><button class="btn on wide" data-a="ok">Speichern</button></div>`,
  (c) => {
    const upd = () => { $('[data-v=h]', c).textContent = pad(h); $('[data-v=m]', c).textContent = pad(m); };
    upd();
    const rep = (btn, fn) => { let iv, to; btn.addEventListener('pointerdown', () => { fn(); upd(); to = setTimeout(() => { iv = setInterval(() => { fn(); upd(); }, 90); }, 400); }); const end = () => { clearTimeout(to); clearInterval(iv); }; btn.addEventListener('pointerup', end); btn.addEventListener('pointerleave', end); };
    rep($('[data-a="h+"]', c), () => { h = (h + 1) % 24; });
    rep($('[data-a="h-"]', c), () => { h = (h + 23) % 24; });
    rep($('[data-a="m+"]', c), () => { m = (m + 5) % 60; });
    rep($('[data-a="m-"]', c), () => { m = (m + 55) % 60; });
    $('[data-a=ok]', c).addEventListener('click', () => { closeModal(); onSave(`${pad(h)}:${pad(m)}`); });
    $$('[data-x]', c).forEach((b) => b.addEventListener('click', () => { closeModal(); onSave(null, b.dataset.x, `${pad(h)}:${pad(m)}`); }));
  });
}

// ================= SEITEN =================

// ---------- Start ----------
RENDER.home = (p) => {
  const wx = weatherNow();
  const days = S.weather?.daily;
  const scenes = S.st.scenes || [];
  const st = S.status[S.room] || {};
  const art = st.art && S.art.get(st.art);
  const today = S.events.filter((e) => e.end > Date.now() && dayStart(e.start) <= dayStart(Date.now()) + 86400000).slice(0, 4);
  const timers = (S.st.timers || []).slice(0, 2);
  const quick = S.st.quick || [];
  const anyOn = S.wled.some((w) => w.online && w.on);
  const mb = modeBtns(S.room, 'sm');

  const src = sourceOf(st);
  p.innerHTML = `<div class="home">
    <div class="htop">
    <div><div class="clock" data-clock>${fmtTime()}</div><div class="date" data-date>${fmtDate()}</div>
      <button class="btn small" data-mic title="Sprechen">${ICON('mic', 20)}</button><button class="btn small alloff" data-alloff>${ICON('power', 20)} Alles aus</button></div>
    <div class="hmid"><div class="scenes4">${scenes.slice(0, 4).map((s) => `<button class="btn" data-scene="${s.id}">${esc(s.name)}${s.data ? '' : ' <span class="dim">+</span>'}</button>`).join('')}</div>${quoteHtml('hquote')}</div>
    <div>${wx ? `<div class="wx-now">${ICON(wx.ic, 64)}<div class="t">${wx.t}°</div><div><div>${wx.tx}</div><div class="muted" style="font-size:15px">gefühlt ${wx.f}° · Wind ${wx.wind} km/h</div></div></div>
      <div class="wx-days">${days ? days.time.slice(0, 4).map((d, i) => `<div class="wx-day"><div class="muted">${i ? new Date(d).toLocaleDateString('de-DE', { weekday: 'short' }) : 'Heute'}</div>${ICON(WX(days.weather_code[i])[0], 26)}<div>${Math.round(days.temperature_2m_max[i])}° <span class="dim">${Math.round(days.temperature_2m_min[i])}°</span></div></div>`).join('') : ''}</div>` : '<div class="muted" style="text-align:right">Wetter lädt …</div>'}</div>

    </div>

    <div class="lights">
      ${S.wled.map((w) => `<button class="tile ${w.on && w.online ? 'on' : ''} ${w.online ? '' : 'off'} ${wledLocked(w.ip) ? 'locked' : ''}" data-l="${w.ip}">${wledLocked(w.ip) ? `<span class="lki">${ICON('lock', 18)}</span>` : ''}<span class="dot" style="background:${shownColor(w)}"></span><span class="nm">${esc(w.name)}</span><span class="sub">${!w.online ? 'offline' : w.on ? `An · ${Math.round(w.bri / 2.55)} %` : 'Aus'}</span><span class="bbar"><i style="width:${w.on ? Math.round(w.bri / 2.55) : 0}%"></i></span></button>`).join('')}
      ${S.wled.length ? `<button class="tile ${anyOn ? 'on' : ''}" data-lall><span class="nm">Alle</span><span class="sub">${anyOn ? 'Alle aus' : 'Alle an'}</span><span class="bbar"><i style="width:${anyOn ? Math.round(Math.max(...S.wled.filter((w) => w.on).map((w) => w.bri)) / 2.55) : 0}%"></i></span></button>` : '<div class="card muted">Suche WLED-Leisten im Netz …</div>'}
    </div>

    <div class="card">${S.room ? `
      <div class="np">
        <button class="cover" data-gomusik style="${art ? `background-image:url('${art}')` : ''}">${art ? '' : ICON('music', 40)}</button>
        <div class="grow">
          <div class="row" style="gap:8px"><button class="muted grow ell" data-cycle style="font-size:15px;text-transform:uppercase;letter-spacing:.1em;text-align:left">${esc(roomName(S.room))} ›</button>${mb.sh}${mb.rp}<button class="ibtn sm" data-addcur title="Zu Liste">${ICON('listadd', 20)}</button></div>
          <div class="tt ell" style="margin-top:8px">${esc(st.title || (st.state === 'PLAYING' ? '' : 'Nichts läuft'))}</div>
          <div class="ar ell">${esc(st.artist || '')}</div>
          ${src ? `<div class="srcl">${ICON(src.icon, 16)} ${esc(src.label)}</div>` : ''}
          <div class="ctrls">
            <button class="ibtn" data-tr="prev">${ICON('prev', 24)}</button>
            <button class="ibtn big on" data-tr="${isPlaying(S.room) ? 'pause' : 'play'}">${ICON(isPlaying(S.room) ? 'pause' : 'play', 30)}</button>
            <button class="ibtn" data-tr="next">${ICON('next', 24)}</button>
          </div>
        </div>
      </div>
      <div class="rng" style="margin-top:12px">${ICON('vol', 24)}<input type="range" min="0" max="100" value="${masterVal()}" data-master><span class="val">${masterVal()} %</span></div>
      <div class="dim ell" style="font-size:13px;margin-left:38px">${activeRooms().map((r) => esc(r.name)).join(' · ')}</div>`
      : '<div class="muted">Suche Sonos im Netz …</div>'}</div>

    <div class="bottom3">
      <div class="card"><h2>Termine</h2>${today.length ? today.map((e) => `<div class="ev"><span class="tm">${dayStart(e.start) > dayStart(Date.now()) ? 'morgen' : evTime(e)}</span><span class="ell">${esc(e.title)}</span></div>`).join('') : `<div class="empty">${calConnected() ? 'Heute und morgen frei' : 'Kalender unter „Mehr“ verbinden'}</div>`}</div>
      <div class="card"><h2>Timer</h2>${timers.length ? timers.map((t) => `<div class="row" style="justify-content:space-between"><span class="muted ell">${esc(t.label)}</span><span style="font-size:30px;font-weight:300;font-variant-numeric:tabular-nums" data-tleft="${t.id}">${fmtLeft(t.end - Date.now())}</span></div>`).join('') :
        `<div class="chips">${[3, 5, 10].map((m) => `<button class="btn small" data-qt="${m}">${m} min</button>`).join('')}</div>`}</div>
      <div class="card"><h2>Schnellaufrufe</h2><div class="chips">${quick.map((q) => `<button class="btn small" data-q="${q.id}">${esc(q.name)}</button>`).join('') || '<span class="empty">unter „Mehr“ anlegen</span>'}</div></div>
    </div>
  </div>`;

  // Szenen
  $$('[data-scene]', p).forEach((b) => {
    const sc = (S.st.scenes || []).find((s) => s.id === b.dataset.scene);
    hold(b, 900, () => {
      const list = (S.st.scenes || []).map((s) => (s.id === sc.id ? { ...s, data: captureScene() } : s));
      save('scenes', list); toast(`„${sc.name}“ gespeichert`); render(true);
    }, () => applyScene(sc));
  });
  $('[data-alloff]', p).addEventListener('click', allOff);
  $('[data-mic]', p)?.addEventListener('click', () => voiceListen());
  // Licht-Kacheln: tippen = an/aus, halten = Einstellungen
  $$('[data-l]', p).forEach((b) => {
    const w = S.wled.find((x) => x.ip === b.dataset.l);
    lightTile(b, () => [w.ip], () => { S.wledSel = new Set([w.ip]); go('licht'); }, async () => { await setWled([w.ip], { on: !w.on, transition: 8 }); render(true); });
  });
  const la = $('[data-lall]', p);
  la && lightTile(la, () => onlyOn(allIps()), () => { S.wledSel = new Set(allIps()); go('licht'); }, async () => { await setWled(allIps(), { on: !anyOn, transition: 8 }); render(true); });
  $('[data-gomusik]', p)?.addEventListener('click', () => go('musik'));
  // Musik
  $('[data-cycle]', p)?.addEventListener('click', () => { const i = S.rooms.findIndex((r) => r.uuid === S.room); S.room = S.rooms[(i + 1) % S.rooms.length].uuid; render(true); });
  $$('[data-tr]', p).forEach((b) => b.addEventListener('click', () => sonos('sonos:transport', S.room, b.dataset.tr)));
  bindMaster($('[data-master]', p));
  bindModeBtns(p, S.room);
  // Timer & Schnellaufrufe
  $$('[data-qt]', p).forEach((b) => b.addEventListener('click', () => startTimer(+b.dataset.qt * 60)));
  $$('[data-q]', p).forEach((b) => b.addEventListener('click', () => openQuick(quick.find((q) => q.id === b.dataset.q))));
};
// Licht-Kachel: tippen = an/aus, halten = Einstellungen, seitlich wischen = Helligkeit
function lightTile(el, getIps, onHold, onTap) {
  let sx = 0, sy = 0, mode = null, b0 = 0, ht = null, w0 = 1, last = -1, grp = null;
  const getIps0 = getIps; getIps = () => grp || getIps0();
  el.style.touchAction = 'pan-y';
  const send = throttle((bri) => setWled(getIps(), bri > 2 ? { on: true, bri, transition: 2 } : { on: false, transition: 2 }), 120);
  const show = (bri) => {
    const pct = Math.round(bri / 2.55);
    $('.bbar i', el).style.width = pct + '%';
    $('.sub', el).textContent = bri > 2 ? `An · ${pct} %` : 'Aus';
    el.classList.toggle('on', bri > 2);
    // „Alle“ gedimmt → einzelne Kacheln live mitziehen (gesperrte bleiben stehen)
    for (const ip of getIps()) {
      const t = document.querySelector(`[data-l="${ip}"]`);
      if (!t || t === el || wledLocked(ip)) continue;
      $('.bbar i', t).style.width = pct + '%';
      $('.sub', t).textContent = bri > 2 ? `An · ${pct} %` : 'Aus';
      t.classList.toggle('on', bri > 2);
    }
  };
  el.addEventListener('pointerdown', (e) => {
    if (getIps().every(wledLocked)) { mode = null; toast('Gesperrt – auf der Lichtseite entsperren'); return; }
    grp = null; grp = getIps();
    sx = e.clientX; sy = e.clientY; mode = 'press'; w0 = el.getBoundingClientRect().width;
    const ws = S.wled.filter((x) => getIps().includes(x.ip));
    b0 = Math.max(0, ...ws.map((x) => (x.on ? x.bri : 0)));
    ht = setTimeout(() => { if (mode === 'press') { mode = 'held'; navigator.vibrate?.(30); onHold(); } }, 550);
  });
  el.addEventListener('pointermove', (e) => {
    if (!mode || mode === 'held') return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (mode === 'press') {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { mode = 'drag'; clearTimeout(ht); S.dragging = true; el.classList.add('dragging'); try { el.setPointerCapture(e.pointerId); } catch (_) {} }
      else if (Math.abs(dy) > 12) { mode = null; clearTimeout(ht); return; }
    }
    if (mode === 'drag') {
      const bri = clamp(Math.round(b0 + (dx / w0) * 255 * 1.3), 0, 255);
      if (bri !== last) { last = bri; show(bri); send(bri); }
    }
  });
  const end = () => {
    clearTimeout(ht);
    if (mode === 'press') onTap();
    if (mode === 'drag') {
      el.classList.remove('dragging'); S.dragging = false;
      // Endwert sofort setzen (nicht auf den gedrosselten Nachzügler warten), dann alle Kacheln neu zeichnen
      if (last >= 0) setWled(getIps(), last > 2 ? { on: true, bri: last, transition: 2 } : { on: false, transition: 2 });
      render(true); setTimeout(pollWled, 800);
    }
    mode = null; last = -1; grp = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', () => { clearTimeout(ht); mode = null; S.dragging = false; el.classList.remove('dragging'); });
}

// Woher kommt die Musik? (für die Anzeige am Player und den Sprung zur Quelle)
function sourceOf(st) {
  const u = decodeURIComponent((st && st.uri) || '');
  if (!st || !st.title && !u.trim()) return null;
  if (/\/live\.mp3/.test(u)) {
    if (LP.active) return { kind: 'list', icon: 'listadd', label: 'Liste' + (LP.listName ? ' · ' + LP.listName : '') };
    const lu = S.link?.wv?.__url || S.link?.url || '';
    return /soundcloud/.test(lu) ? { kind: 'web', icon: 'vol', label: 'SoundCloud · live' } : { kind: 'web', icon: 'vol', label: 'YouTube · live' };
  }
  if (/:53700\/f\//.test(u)) return { kind: 'file', icon: 'music', label: /\/f\/sc_/.test(u) ? 'SoundCloud' : 'YouTube' };
  if (/spotify/i.test(u)) return { kind: 'sp', icon: 'music', label: 'Spotify' };
  if (/x-file-cifs:|x-smb:/i.test(u)) return { kind: 'nas', icon: 'folder', label: 'NAS' };
  if (/sid=160\b/.test(u)) return { kind: 'fav', icon: 'music', label: 'SoundCloud (Sonos)' };
  if (/x-sonosapi-stream|x-sonosapi-radio|x-rincon-mp3radio|aac:|hls-radio/.test(u)) return { kind: 'radio', icon: 'music', label: 'Radio' };
  if (/x-sonos-htastream/.test(u)) return { kind: 'line', icon: 'tv', label: 'TV-Ton' };
  if (/x-rincon-stream/.test(u)) return { kind: 'line', icon: 'vol', label: 'Eingang' };
  return u.trim() ? { kind: 'fav', icon: 'music', label: 'Sonos' } : null;
}
// Tipp aufs Cover bei Musik → passende Quelle öffnen
function openSource() {
  const st = S.status[S.room] || {};
  const src = sourceOf(st);
  if (!src) return;
  const u = decodeURIComponent(st.uri || '').split(' ')[0];
  if (src.kind === 'list') { S.src = 'fav'; S.myOpen = LP.listId || null; return render(true); }
  if (src.kind === 'web' || src.kind === 'file') {
    const sc = /SoundCloud/.test(src.label);
    return openQuick({ name: sc ? 'SoundCloud' : 'YouTube', type: 'url', target: sc ? 'https://soundcloud.com/discover' : 'https://www.youtube.com/' });
  }
  if (src.kind === 'sp') { S.src = 'sp'; S.sp.detail = null; if (!S.sp.items.length && S.spState?.connected) spLoad(S.sp.view); return render(true); }
  if (src.kind === 'nas') {
    // Ordner des laufenden Titels öffnen
    const m = u.match(/^x-file-cifs:(\/\/.+)\/[^/]+$/);
    S.src = 'lib'; S.lib = { stack: [{ id: 'S:', title: 'Ordner' }], items: [], total: 0, loading: false };
    if (m) { const folder = m[1]; libOpen({ id: 'S:' + folder, title: decodeURIComponent(folder.split('/').pop()) }); return; }
    S.lib.stack = []; return render(true);
  }
  S.src = 'fav'; S.myOpen = null; render(true);
}

// Startseite: ein Regler für alle aktiven Lautsprecher, prozentual
function activeRooms() { const a = S.rooms.filter((r) => isPlaying(r.uuid) || (S.status[r.uuid]?.tv && S.status[r.uuid]?.state === 'PLAYING')); return a.length ? a : S.rooms; }
function masterVal() { return Math.max(0, ...activeRooms().map((r) => S.status[r.uuid]?.volume || 0)); }
function bindMaster(inp) {
  if (!inp) return;
  let base = null, m0 = 0; const senders = {};
  const begin = () => { base = Object.fromEntries(activeRooms().map((r) => [r.uuid, S.status[r.uuid]?.volume || 0])); m0 = Math.max(0, ...Object.values(base)); };
  inp.addEventListener('pointerdown', begin);
  inp.addEventListener('input', () => {
    if (!base) begin();
    const m1 = +inp.value; inp.nextElementSibling.textContent = m1 + ' %';
    for (const [u, v0] of Object.entries(base)) {
      const v = m0 > 0 ? clamp(Math.round((v0 * m1) / m0), 0, 100) : m1; // einmal auf 0 → danach alle gleich
      if (S.status[u]) S.status[u].volume = v;
      (senders[u] ||= throttle((x) => call('sonos:volume', u, x).catch(() => {}), 200))(v);
    }
  });
  inp.addEventListener('change', () => { base = null; });
}
function bindVol(inp, uuid) {
  if (!inp) return;
  const send = throttle((v) => call('sonos:volume', uuid, v).catch(() => {}), 200);
  inp.addEventListener('input', () => {
    const v = +inp.value; inp.nextElementSibling && (inp.nextElementSibling.textContent = v);
    if (S.status[uuid]) S.status[uuid].volume = v; send(v);
  });
}

// ---------- Licht ----------
const SWATCH = [
  ['Warmweiß', [0, 0, 0, 255], 0, '#ffbe78'], ['Neutral', [0, 0, 0, 255], 128, '#ffe9cf'], ['Kaltweiß', [0, 0, 0, 255], 255, '#d2e1ff'],
  ['Rot', [255, 0, 0, 0], 127, '#ff2a1a'], ['Orange', [255, 90, 0, 0], 127, '#ff7a1a'], ['Lila', [140, 0, 255, 0], 127, '#8c2aff'],
  ['Blau', [0, 60, 255, 0], 127, '#1a5cff'], ['Grün', [0, 255, 60, 0], 127, '#1aff5c']
];
RENDER.licht = (p) => {
  if (!S.wled.length) { p.innerHTML = '<h1>Licht</h1><div class="card muted">Noch keine WLED-Leisten gefunden. Sie werden automatisch im WLAN gesucht – oder unter „Mehr“ per IP eintragen.</div>'; return; }
  const ips = selIps();
  const ref = S.wled.find((w) => w.ip === ctlIps()[0]) || S.wled.find((w) => w.ip === ips[0]) || S.wled[0];
  const allSel = S.wled.every((w) => S.wledSel.has(w.ip));
  const anyOn = ips.some((ip) => S.wled.find((w) => w.ip === ip)?.on);
  const [r, g, b, wh = 0] = ref.col || [0, 0, 0, 0];
  const [hue, sat] = rgb2hsv(r, g, b);
  const fxNames = (ref.effects || []).map((n, i) => [i, n]).filter(([, n]) => n && n !== 'RSVD' && n !== '-');

  p.innerHTML = `
    <div class="sel">
      <button class="btn ${allSel ? 'on' : ''}" data-sel="all">Alle</button>
      ${S.wled.map((w) => { const lk = wledLocked(w.ip); return `<span class="lk"><button class="btn ${!allSel && S.wledSel.has(w.ip) && !lk ? 'on' : ''} ${lk ? 'locked' : ''}" data-sel="${w.ip}" ${w.online && !lk ? '' : 'disabled'} ${w.online ? '' : 'style="opacity:.4"'}><span style="width:14px;height:14px;border-radius:50%;background:${shownColor(w)};display:inline-block"></span>${esc(w.name)}</button><button class="ibtn lockb ${lk ? 'on' : ''}" data-lock="${w.ip}" title="${lk ? 'Gesperrt – tippen zum Entsperren' : 'Sperren'}">${ICON(lk ? 'lock' : 'unlock', 22)}</button></span>`; }).join('')}
      <button class="ibtn big ${anyOn ? 'on' : ''}" data-pow>${ICON('power', 32)}</button>
    </div>
    <div class="licht">
      <div class="col">
        <div class="card col">
          <div class="rng"><span class="lbl">Helligkeit</span><input type="range" min="1" max="255" value="${ref.bri ?? 128}" data-k="bri"><span class="val">${Math.round((ref.bri ?? 128) / 2.55)} %</span></div>
          <div class="rng"><span class="lbl">Farbe</span><input type="range" min="0" max="359" value="${Math.round(hue)}" data-k="hue" style="--track:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)"><span class="val"></span></div>
          <div class="rng"><span class="lbl">Sättigung</span><input type="range" min="0" max="100" value="${Math.round(sat * 100)}" data-k="sat" style="--track:linear-gradient(90deg,#fff,${hex(hsv2rgb(hue, 1, 1))})"><span class="val"></span></div>
          <div class="rng"><span class="lbl">Weiß</span><input type="range" min="0" max="255" value="${wh}" data-k="w" style="--track:linear-gradient(90deg,#222,#fff)"><span class="val">${Math.round(wh / 2.55)} %</span></div>
          <div class="rng"><span class="lbl">Weißton</span><input type="range" min="0" max="255" value="${ref.cct ?? 127}" data-k="cct" style="--track:linear-gradient(90deg,#ffb060,#fff4e5,#cfe0ff)"><span class="val"></span></div>
        </div>
        <div class="card"><div class="sw">${SWATCH.map(([n, , , c], i) => `<button title="${n}" data-sw="${i}" style="background:${c}"></button>`).join('')}</div></div>
      </div>
      <div class="col">
        <div class="card row">
          <div class="grow"><div style="font-size:18px">Musik-Farbe</div><div class="muted" style="font-size:14px">Eingeschaltete Leisten übernehmen die Farbe vom Albumcover</div></div>
          <button class="toggle ${S.st.coverSync ? 'on' : ''}" data-cs></button>
        </div>
        <div class="card row">
          <div class="grow"><div style="font-size:18px">Bei Timer blinken</div><div class="muted" style="font-size:14px">Leisten blinken kurz, wenn ein Timer abläuft</div></div>
          <button class="toggle ${S.st.timerFlash !== false ? 'on' : ''}" data-tf></button>
        </div>
        <div class="card">
          <h2>Effekte</h2>
          <div class="fxlist" data-keepscroll>${fxNames.map(([i, n]) => `<button class="btn ${ref.fx === i ? 'on' : ''}" data-fx="${i}">${esc(n)}</button>`).join('') || '<span class="empty">Effektliste lädt …</span>'}</div>
          <div class="rng" style="margin-top:12px"><span class="lbl">Tempo</span><input type="range" min="0" max="255" value="${ref.sx ?? 128}" data-k="sx"><span class="val"></span></div>
        </div>
      </div>
    </div>`;

  $$('[data-lock]', p).forEach((b) => b.addEventListener('click', () => {
    const ip = b.dataset.lock, cur = S.st.wledLock || [], lk = !cur.includes(ip);
    save('wledLock', lk ? [...cur, ip] : cur.filter((x) => x !== ip));
    const w = S.wled.find((x) => x.ip === ip);
    toast(lk ? `${w?.name || 'Leiste'} gesperrt – bleibt so, wie sie ist` : `${w?.name || 'Leiste'} entsperrt`);
    render(true);
  }));
  $$('[data-sel]', p).forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.sel;
    S.wledSel = k === 'all' ? new Set(S.wled.map((w) => w.ip)) : new Set([k]);
    render(true);
  }));
  $('[data-pow]', p).addEventListener('click', async () => { await setWled(selIps(), { on: !anyOn, transition: 5 }); render(true); });
  $('[data-cs]', p).addEventListener('click', () => { save('coverSync', !S.st.coverSync); S.syncedArt = null; coverSync(); render(true); });
  $('[data-tf]', p).addEventListener('click', () => { save('timerFlash', S.st.timerFlash === false); render(true); });
  $$('[data-sw]', p).forEach((b) => b.addEventListener('click', async () => {
    const [, col, cct] = SWATCH[+b.dataset.sw];
    await setWled(ctlIps(), { on: true, col, cct, fx: 0, transition: 12 }); render(true);
  }));
  $$('[data-fx]', p).forEach((b) => b.addEventListener('click', async () => { await setWled(ctlIps(), { on: true, fx: +b.dataset.fx }); render(true); }));

  const send = throttle((patch) => setWled(ctlIps(), patch), 150);
  $$('input[data-k]', p).forEach((inp) => {
    inp.addEventListener('input', () => {
      const v = +inp.value, k = inp.dataset.k, val = inp.nextElementSibling;
      if (k === 'bri') { val.textContent = Math.round(v / 2.55) + ' %'; send({ on: true, bri: v }); }
      if (k === 'w') { val.textContent = Math.round(v / 2.55) + ' %'; const c = [...(ref.col || [0, 0, 0, 0])]; c[3] = v; send({ on: true, col: c }); }
      if (k === 'cct') send({ cct: v });
      if (k === 'sx') send({ sx: v });
      if (k === 'hue' || k === 'sat') {
        const h = +$('[data-k=hue]', p).value, s = +$('[data-k=sat]', p).value / 100;
        $('[data-k=sat]', p).style.setProperty('--track', `linear-gradient(90deg,#fff,${hex(hsv2rgb(h, 1, 1))})`);
        const rgb = hsv2rgb(h, s, 1);
        send({ on: true, fx: 0, col: [...rgb, (ref.col || [])[3] || 0] });
      }
    });
  });
};

// ---------- Songtexte (LRCLIB), synchron zur Sonos-Position ----------
S.lyr = { key: null, data: null };
const lyrSource = () => playingNow() || S.status[S.room] || null;
async function ensureLyrics(st) {
  const k = st && st.title && st.artist ? (st.artist + '|' + st.title) : null;
  if (!k || k === S.lyr.key) return;
  S.lyr = { key: k, data: null, loading: true };
  const d = await call('lyrics:get', { artist: st.artist, title: st.title, album: st.album, duration: st.dur }).catch(() => null);
  if (S.lyr.key === k) { S.lyr.data = d; S.lyr.loading = false; S.lyrIdx = -2; tickLyrics(); }
}
const lyrOffset = () => S.st.lyrOffset || 0;
const curPos = (st) => (st ? (st.pos || 0) + 0.5 + lyrOffset() + (st.state === 'PLAYING' ? (Date.now() - (st.posAt || Date.now())) / 1000 : 0) : 0);
// solange ein Songtext sichtbar ist: Position alle 1,5 s direkt bei Sonos abfragen
async function refreshLyrPos() {
  const visible = S.showLyr && (($$('[data-lyr]').length > 0) || S.saver === 'cover');
  if (!visible || !S.lyr.data || !S.lyr.data.synced.length) return;
  const st = lyrSource(); if (!st || !st.uuid) return;
  const p = await call('sonos:position', st.uuid).catch(() => null);
  if (!p || !S.status[st.uuid]) return;
  const tgt = S.status[st.uuid];
  // Sonos meldet ganze Sekunden: nur übernehmen, wenn es nicht rückwärts springt (Rundung)
  const est = (tgt.pos || 0) + (tgt.state === 'PLAYING' ? (p.at - (tgt.posAt || p.at)) / 1000 : 0);
  if (Math.abs(p.pos - est) > 1.2 || p.state !== tgt.state) { tgt.pos = p.pos; tgt.posAt = p.at; }
  else if (p.pos > est - 0.05) { tgt.pos = p.pos; tgt.posAt = p.at; }
  tgt.state = p.state;
}
function lyricLines(st) {
  const d = S.lyr.data;
  if (!st || !d) return { msg: S.lyr.loading ? 'Songtext wird gesucht …' : 'Kein Songtext gefunden', idx: -1 };
  if (d.instrumental) return { msg: '♪ Instrumental', idx: -1 };
  if (!d.synced.length) return d.plain ? { plain: d.plain, idx: -1 } : { msg: 'Kein Songtext gefunden', idx: -1 };
  const t = curPos(st) + 0.3; // Zeile minimal vorher zeigen, damit man mitlesen kann
  let i = -1; for (let k = 0; k < d.synced.length; k++) { if (d.synced[k].t <= t) i = k; else break; }
  const L = (k) => (d.synced[k] && d.synced[k].text) || (k >= 0 && k < d.synced.length ? '♪' : '');
  return { idx: i, prev: L(i - 1), cur: i < 0 ? '' : L(i), next: L(i + 1), next2: L(i + 2) };
}
function lyrHtml(l, big) {
  if (l.msg) return `<div class="ly-msg">${esc(l.msg)}</div>`;
  if (l.plain) return `<div class="ly-plain">${esc(l.plain).replace(/\n/g, '<br>')}</div>`;
  return `<div class="ly-l dim1">${esc(l.prev)}</div><div class="ly-l cur ${big ? 'big' : ''}">${esc(l.cur || '…')}</div><div class="ly-l dim1">${esc(l.next)}</div><div class="ly-l dim2">${esc(l.next2)}</div>`;
}
function tickLyrics() {
  const boxes = $$('[data-lyr]'), sv = S.saver === 'cover' && S.showLyr ? $('#saver .cv-layer.cur .cv-lyr') : null;
  if (S.saver === 'cover' && !S.showLyr) { const e = $('#saver .cv-layer.cur .cv-lyr'); if (e && e.innerHTML) e.innerHTML = ''; }
  if (!boxes.length && !sv) return;
  const st = lyrSource();
  ensureLyrics(st);
  const l = lyricLines(st);
  const sig = l.idx + '|' + (l.msg || '') + (l.plain ? 'p' : '') + S.lyr.key;
  if (sig === S.lyrSig) return;
  S.lyrSig = sig;
  boxes.forEach((b) => { b.innerHTML = lyrHtml(l, false); if (l.plain) b.scrollTop = 0; });
  if (sv) sv.innerHTML = l.plain || l.msg ? '' : lyrHtml(l, true);
}

// ---------- Spotify ----------
S.sp = { view: 'playlists', detail: null, items: [], loading: false, res: null, q: '' }; S.spSeq = 0;
async function loadSpState() { S.spState = await call('spotify:state').catch(() => null); }
async function spLoad(view) {
  S.sp = { ...S.sp, view, detail: null, items: [], loading: true };
  render(true);
  try {
    if (view === 'playlists') S.sp.items = await call('spotify:playlists');
    if (view === 'liked') S.sp.items = (await call('spotify:liked', 0)).items;
    if (view === 'recent') S.sp.items = await call('spotify:recent');
    if (view === 'top') S.sp.items = await call('spotify:top');
  } catch (e) { toast(e.message); }
  S.sp.loading = false; render(true);
}
async function spOpen(pl) {
  S.sp.detail = { ...pl, tracks: null, loading: true }; render(true);
  try { S.sp.detail.tracks = pl.kind === 'playlist' ? await call('spotify:playlist', pl.id) : null; } catch (e) { toast(e.message); }
  S.sp.detail.loading = false; render(true);
}
async function spPlay(item, following = []) {
  leaveLive();
  toast(`${item.title} → ${roomName(S.room)}`);
  try { const how = await call('spotify:play', S.room, item, following); if (how === 'connect') toast(`▶ über Spotify Connect auf ${roomName(S.room)}`); setTimeout(pollSonos, 1500); }
  catch (e) { toast(e.message); }
}
const panel = (head, body) => `${head}<div class="mscroll" data-keepscroll>${body}</div>`;
const backHead = (attr, title, right = '') => `<div class="row phead"><button class="ibtn sm" ${attr}>${ICON('back', 22)}</button><div class="grow ell ptitle">${esc(title)}</div>${right}</div>`;
const spTrackRows = (list) => list.map((t, i) => `<div class="lrow" data-spt="${i}"><div class="la" style="${t.art ? `background-image:url('${t.art}')` : ''}">${t.art ? '' : ICON('music', 22)}</div>
  <div class="grow" style="min-width:0"><div class="ell">${esc(t.title)}</div><div class="dim ell" style="font-size:14px">${esc(t.sub)}</div></div></div>`).join('');
const spTiles = (list, attr) => `<div class="tiles">${list.map((p, i) => `<button class="fav" ${attr}="${i}"><div class="cv" style="${p.art ? `background-image:url('${p.art}')` : ''}">${p.art ? '' : ICON('music', 28)}</div><div class="ft ell">${esc(p.title)}</div></button>`).join('')}</div>`;

function spotifyPanel() {
  const st = S.spState;
  if (!st?.connected) return panel('', `<div class="empty" style="padding:20px 0">Spotify ist noch nicht verbunden.</div><button class="btn" data-gomehr>Unter „Mehr“ verbinden</button>`);
  const sp = S.sp;
  if (sp.detail) {
    const d = sp.detail;
    return panel(backHead('data-spback', d.title, `<button class="btn small on" data-spall>${ICON('play', 18)} Abspielen</button>`),
      d.loading ? '<div class="empty">Lade …</div>' : d.tracks ? spTrackRows(d.tracks) : '<div class="empty">Die Titelliste zeigt Spotify nur bei eigenen Playlists – „Abspielen“ funktioniert trotzdem.</div>');
  }
  const search = `<div class="searchbar">${ICON('search', 20)}<input data-spq placeholder="Spotify durchsuchen …" value="${esc(sp.q)}" enterkeyhint="search">${sp.q ? `<button data-spclr>${ICON('x', 20)}</button>` : ''}</div>`;
  if (sp.q) {
    const r = sp.res;
    const body = sp.searching && !r ? '<div class="empty">Suche …</div>' : !r ? '' : `
      ${r.tracks.length ? `<h2>Titel</h2>${spTrackRows(r.tracks)}` : ''}
      ${r.playlists.length ? `<h2 class="sec">Playlists</h2>${spTiles(r.playlists, 'data-spp')}` : ''}
      ${r.albums.length ? `<h2 class="sec">Alben</h2>${spTiles(r.albums, 'data-spa')}` : ''}
      ${!r.tracks.length && !r.playlists.length && !r.albums.length ? '<div class="empty">Nichts gefunden</div>' : ''}`;
    return panel(search, body);
  }
  const sub = [['playlists', 'Playlists'], ['liked', 'Lieblingssongs'], ['recent', 'Zuletzt'], ['top', 'Top']]
    .map(([k, l]) => `<button class="btn small ${sp.view === k ? 'on' : ''}" data-spv="${k}">${l}</button>`).join('');
  const body = sp.loading ? '<div class="empty">Lade …</div>' : sp.view === 'playlists' ? spTiles(sp.items, 'data-spl') : (spTrackRows(sp.items) || '<div class="empty">Leer</div>');
  return panel(search + `<div class="row subtabs">${sub}</div>`, body);
}
function bindSpotify(p) {
  $('[data-gomehr]', p)?.addEventListener('click', () => go('mehr'));
  $$('[data-spv]', p).forEach((b) => b.addEventListener('click', () => spLoad(b.dataset.spv)));
  $('[data-spback]', p)?.addEventListener('click', () => { S.sp.detail = null; render(true); });
  $('[data-spall]', p)?.addEventListener('click', () => spPlay(S.sp.detail));
  const spHold = (el, it, tap) => hold(el, 550, () => itemMenu(asSp(it), { play: () => spPlay(it) }), tap);
  $$('[data-spl]', p).forEach((b) => { const it = S.sp.items[+b.dataset.spl]; spHold(b, it, () => spOpen(it)); });
  $$('[data-spa]', p).forEach((b) => { const it = S.sp.res.albums[+b.dataset.spa]; spHold(b, it, () => spPlay(it)); });
  $$('[data-spp]', p).forEach((b) => { const it = S.sp.res.playlists[+b.dataset.spp]; spHold(b, it, () => spOpen(it)); });
  $$('[data-spt]', p).forEach((r) => {
    const inSearch = !S.sp.detail && !!S.sp.q;
    const list = S.sp.detail ? S.sp.detail.tracks : inSearch ? S.sp.res.tracks : S.sp.items;
    const i = +r.dataset.spt, follow = inSearch ? [] : list.slice(i + 1, i + 80);
    hold(r, 550, () => itemMenu(asSp(list[i]), { play: () => spPlay(list[i], follow) }), () => spPlay(list[i], follow));
  });
  const q = $('[data-spq]', p);
  const run = async (v) => {
    S.sp.q = v; S.sp.searching = true;
    if (!v) { S.sp.res = null; S.sp.searching = false; render(true); return; }
    const mine = ++S.spSeq;
    try { const r = await call('spotify:search', v); if (mine === S.spSeq) S.sp.res = r; } catch (e) { toast(e.message); }
    if (mine === S.spSeq) { S.sp.searching = false; render(true); const i = $('[data-spq]'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  };
  q?.addEventListener('input', () => { clearTimeout(S.spT); const v = q.value.trim(); S.spT = setTimeout(() => { if (v !== S.sp.q) { S.sp.res = null; run(v); } }, 600); });
  q?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(S.spT); run(q.value.trim()); q.blur(); } });
  $('[data-spclr]', p)?.addEventListener('click', () => { S.sp.q = ''; S.sp.res = null; render(true); if (!S.sp.items.length) spLoad(S.sp.view); });
}

// ---------- Warteschlange, Zufall/Wiederholen, eigene Listen, Gedrückthalten-Menü ----------
const isRadio = (u) => /^x-sonosapi-(stream|radio|hls)|^x-rincon-mp3radio|^aac:|^hls-radio|^x-rincon-stream/.test(u || '');
const KEEP = ['src', 'kind', 'id', 'uri', 'meta', 'url', 'title', 'sub', 'art', 'parent', 'cls', 'container'];
const slim = (it) => Object.fromEntries(Object.entries(it).filter(([k, v]) => KEEP.includes(k) && v !== undefined && v !== ''));
const asLib = (it) => slim({ ...it, src: 'lib' });
const asSp = (it) => slim({ ...it, src: 'sp' });
const asFav = (f) => slim({ src: 'fav', uri: f.uri, meta: f.meta, title: f.title, art: f.art });

function modeOf(st) {
  const m = st?.playMode || 'NORMAL';
  return { sh: m.startsWith('SHUFFLE'), rp: m === 'REPEAT_ALL' || m === 'SHUFFLE' ? 'all' : m === 'REPEAT_ONE' || m === 'SHUFFLE_REPEAT_ONE' ? 'one' : 'none' };
}
const modeName = (sh, rp) => (!sh ? { all: 'REPEAT_ALL', one: 'REPEAT_ONE', none: 'NORMAL' } : { all: 'SHUFFLE', one: 'SHUFFLE_REPEAT_ONE', none: 'SHUFFLE_NOREPEAT' })[rp];
async function setMode(uuid, patch) {
  const m = modeOf(S.status[uuid]), sh = patch.sh ?? m.sh, rp = patch.rp ?? m.rp, name = modeName(sh, rp);
  try { await call('sonos:playmode', uuid, name); if (S.status[uuid]) S.status[uuid].playMode = name; render(true); toast(patch.sh !== undefined ? (sh ? 'Zufall an' : 'Zufall aus') : { all: 'Alle wiederholen', one: 'Titel wiederholen', none: 'Wiederholen aus' }[rp]); }
  catch (e) { toast(/UPnP 7\d\d/.test(e.message) ? 'Bei Radio nicht möglich' : 'Sonos: ' + e.message); }
}
function modeBtns(uuid, cls = '') {
  const m = modeOf(S.status[uuid]);
  return { sh: `<button class="ibtn ${cls} ${m.sh ? 'on' : ''}" data-msh title="Zufall">${ICON('shuffle', 22)}</button>`,
    rp: `<button class="ibtn ${cls} ${m.rp !== 'none' ? 'on' : ''}" data-mrp title="Wiederholen">${ICON(m.rp === 'one' ? 'repeat1' : 'repeat', 22)}</button>` };
}
function bindModeBtns(p, uuid) {
  $$('[data-msh]', p).forEach((b) => b.addEventListener('click', () => setMode(uuid, { sh: !modeOf(S.status[uuid]).sh })));
  $$('[data-mrp]', p).forEach((b) => b.addEventListener('click', () => setMode(uuid, { rp: { none: 'all', all: 'one', one: 'none' }[modeOf(S.status[uuid]).rp] })));
  $$('[data-addcur]', p).forEach((b) => b.addEventListener('click', addCurrentToList));
  $$('[data-queue]', p).forEach((b) => b.addEventListener('click', openQueue));
}

function actionSheet(title, sub, actions) {
  modal(`<h1 class="ell" style="margin-bottom:4px">${esc(title || '')}</h1>${sub ? `<div class="muted ell" style="margin-bottom:14px">${esc(sub)}</div>` : '<div style="height:10px"></div>'}
    <div class="col" style="gap:10px">${actions.map(([l, ic], i) => `<button class="btn" data-ac="${i}" style="justify-content:flex-start">${ICON(ic, 22)} ${esc(l)}</button>`).join('')}</div>`,
  (c) => $$('[data-ac]', c).forEach((b) => b.addEventListener('click', () => { closeModal(); actions[+b.dataset.ac][2](); })));
}
function itemMenu(item, opts = {}) {
  const radio = item.src === 'fav' && isRadio(item.uri);
  const acts = [];
  if (!opts.noPlay) acts.push(['Jetzt abspielen', 'play', opts.play || (() => playItems([item], 0))]);
  if (!radio) acts.push(['Als Nächstes', 'playnext', () => qAdd(item, true)], ['Zur Warteschlange', 'queue', () => qAdd(item, false)], ['Zu Liste hinzufügen …', 'listadd', () => pickList(item)]);
  (opts.extra || []).forEach((a) => acts.push(a));
  actionSheet(item.title, item.sub || (radio ? 'Radiosender' : ''), acts);
}
async function qAdd(item, next) {
  toast(item.src === 'web' ? 'Wird geladen …' : next ? 'Als Nächstes …' : 'Zur Warteschlange …');
  try {
    const r = await call('q:add', S.room, item, next);
    toast(r === 'started' ? `▶ ${item.title}` : r === 'queued-later' ? 'In der Warteschlange – läuft nach dem Radio-Stopp' : next ? `Als Nächstes: ${item.title}` : `Zur Warteschlange: ${item.title}`);
    setTimeout(pollSonos, 800);
  } catch (e) { isYtLogin(e) ? ytLoginHelp() : toast(e.message); }
}
async function playItems(items, start = 0) {
  // enthält die Liste YouTube/SoundCloud → Listen-Player (live, mit Vorladen)
  if (items.slice(start).some((x) => x.src === 'web')) { const l = myLists().find((x) => x.id === S.myOpen); LP.listId = l?.id || null; LP.listName = l?.name || ''; lpStart(items, start); return; }
  leaveLive();
  toast(`${items[start].title} → ${roomName(S.room)}`);
  try { await call('list:play', S.room, items, start); setTimeout(pollSonos, 1200); }
  catch (e) { isYtLogin(e) ? ytLoginHelp() : toast(e.message); }
}

// eigene Listen
const myLists = () => S.st.myLists || [];
function saveLists(l) { save('myLists', l); }
function pickList(item) {
  const lists = myLists();
  modal(`<h1>Zu Liste hinzufügen</h1><div class="muted ell" style="margin:-8px 0 14px">${esc(item.title)}</div>
    <div class="col" style="gap:10px;max-height:46vh;overflow-y:auto">${lists.map((l, i) => `<button class="btn" data-pl="${i}" style="justify-content:flex-start">${ICON('listadd', 22)} ${esc(l.name)} <span class="dim">· ${l.items.length}</span></button>`).join('')}</div>
    <div class="line" style="margin-top:14px"><input class="fld" data-nl placeholder="Neue Liste …"><button class="btn small on" data-nlok>Anlegen</button></div>`, (c) => {
    const add = (idx) => { const l = myLists().map((x, i) => (i === idx ? { ...x, items: [...x.items, slim(item)] } : x)); saveLists(l); closeModal(); toast(`In „${l[idx].name}“`); if (S.tab === 'musik') render(true); };
    $$('[data-pl]', c).forEach((b) => b.addEventListener('click', () => add(+b.dataset.pl)));
    const mk = () => { const n = $('[data-nl]', c).value.trim(); if (!n) return toast('Namen eingeben'); saveLists([...myLists(), { id: uid(), name: n, items: [] }]); add(myLists().length - 1); };
    $('[data-nlok]', c).addEventListener('click', mk);
    $('[data-nl]', c).addEventListener('keydown', (e) => { if (e.key === 'Enter') mk(); });
  });
}
async function addCurrentToList() {
  const st = S.status[S.room] || {};
  if (st.live) {
    if (LP.active && LP.mode === 'web' && LP.items[LP.i]) return pickList(LP.items[LP.i]);
    const wv = S.link?.wv;
    if (wv) {
      // SoundCloud: Titel aus dem Player unten; YouTube: aktuelle Videoseite
      const r = await wv.executeJavaScript(`(() => { const a = document.querySelector('.playbackSoundBadge__titleLink'); return a ? a.href.split('?')[0] : location.href; })()`).catch(() => null);
      const url = r && streamable(r) ? r : (streamable(wv.__url || '') ? wv.__url : null);
      if (url) return pickList({ src: 'web', url, title: st.title || 'Titel', sub: st.artist || (/soundcloud/.test(url) ? 'SoundCloud' : 'YouTube'), art: st.art || '' });
    }
    return toast('Diesen Live-Titel kann ich nicht zuordnen');
  }
  try { const it = await call('sonos:current', S.room); pickList(it); }
  catch (e) { toast(e.message); }
}
function renameList(id) {
  const l = myLists().find((x) => x.id === id);
  modal(`<h1>Liste umbenennen</h1><input class="fld" data-rn value="${esc(l.name)}"><div class="row" style="margin-top:14px"><div class="grow"></div><button class="btn on" data-ok>Speichern</button></div>`, (c) => {
    $('[data-ok]', c).addEventListener('click', () => { const n = $('[data-rn]', c).value.trim(); if (n) saveLists(myLists().map((x) => (x.id === id ? { ...x, name: n } : x))); closeModal(); render(true); });
  });
}
function listMenu(l) {
  actionSheet(l.name, `${l.items.length} Titel`, [
    ['Abspielen', 'play', () => l.items.length ? playItems(l.items, 0) : toast('Liste ist leer')],
    ['Zufällig abspielen', 'shuffle', async () => { if (!l.items.length) return toast('Liste ist leer'); const a = [...l.items].sort(() => Math.random() - 0.5); playItems(a, 0); }],
    ['Umbenennen', 'edit', () => renameList(l.id)],
    ['Löschen', 'trash', () => actionSheet(`„${l.name}“ löschen?`, '', [['Ja, löschen', 'trash', () => { saveLists(myLists().filter((x) => x.id !== l.id)); S.myOpen = null; render(true); }], ['Abbrechen', 'x', () => {}]])]
  ]);
}
function listItemMenu(l, i) {
  const it = l.items[i];
  const upd = (items) => { saveLists(myLists().map((x) => (x.id === l.id ? { ...x, items } : x))); render(true); };
  itemMenu(it, { play: () => playItems(l.items, i), extra: [
    ...(i > 0 ? [['Nach oben', 'up', () => { const a = [...l.items]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; upd(a); }]] : []),
    ...(i < l.items.length - 1 ? [['Nach unten', 'down', () => { const a = [...l.items]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; upd(a); }]] : []),
    ['Aus Liste entfernen', 'trash', () => upd(l.items.filter((_, k) => k !== i))]
  ] });
}
const srcLabel = (it) => ({ sp: 'Spotify', lib: 'NAS', web: /soundcloud/.test(it.url || '') ? 'SoundCloud' : 'YouTube', fav: 'Sonos', raw: 'Sonos' }[it.src] || '');
function favPanel() {
  const lists = myLists();
  if (S.myOpen) {
    const l = lists.find((x) => x.id === S.myOpen);
    if (!l) { S.myOpen = null; return favPanel(); }
    return panel(backHead('data-myback', l.name, `<button class="ibtn sm" data-mymenu>${ICON('dots', 22)}</button><button class="btn small on" data-myplay>${ICON('play', 18)} Abspielen</button>`),
      `${l.items.map((t, i) => `<div class="lrow" data-myi="${i}"><div class="la" style="${t.art ? `background-image:url('${t.art}')` : ''}">${t.art ? '' : ICON('music', 22)}</div>
        <div class="grow" style="min-width:0"><div class="ell">${esc(t.title)}</div><div class="dim ell" style="font-size:14px">${esc([t.sub, srcLabel(t)].filter(Boolean).join(' · '))}</div></div></div>`).join('') || '<div class="empty">Noch leer – Titel überall gedrückt halten → „Zu Liste hinzufügen“.</div>'}`);
  }
  return panel('', `<h2>Meine Listen</h2>
    <div class="tiles" style="margin-bottom:18px">
      ${lists.map((l, i) => { const a = (l.items.find((x) => x.art) || {}).art; return `<button class="fav" data-myl="${i}"><div class="cv" style="${a ? `background-image:url('${a}')` : ''}">${a ? '' : ICON('listadd', 30)}</div><div class="ft ell">${esc(l.name)} <span class="dim">· ${l.items.length}</span></div></button>`; }).join('')}
      <button class="fav" data-mynew><div class="cv">${ICON('plus', 30)}</div><div class="ft">Neue Liste</div></button>
    </div>
    <h2 class="sec">Sonos-Favoriten</h2>
    <div class="tiles">
      ${S.favs.map((f, i) => `<button class="fav" data-fav="${i}"><div class="cv" style="${f.art ? `background-image:url('${f.art}')` : ''}">${f.art ? '' : ICON('music', 30)}</div><div class="ft ell">${esc(f.title)}</div></button>`).join('') || '<div class="empty">Keine Sonos-Favoriten gefunden</div>'}
    </div>
    <div class="dim" style="font-size:13px;margin-top:12px">Gedrückt halten = Menü (Als Nächstes, Warteschlange, Zu Liste hinzufügen).</div>`);
}
function bindFavPanel(p) {
  $('[data-myback]', p)?.addEventListener('click', () => { S.myOpen = null; render(true); });
  const cur = () => myLists().find((x) => x.id === S.myOpen);
  $('[data-myplay]', p)?.addEventListener('click', () => { const l = cur(); l.items.length ? playItems(l.items, 0) : toast('Liste ist leer'); });
  $('[data-mymenu]', p)?.addEventListener('click', () => listMenu(cur()));
  $$('[data-myi]', p).forEach((r) => hold(r, 550, () => listItemMenu(cur(), +r.dataset.myi), () => playItems(cur().items, +r.dataset.myi)));
  $$('[data-myl]', p).forEach((b) => { const l = myLists()[+b.dataset.myl]; hold(b, 550, () => listMenu(l), () => { S.myOpen = l.id; render(true); }); });
  $('[data-mynew]', p)?.addEventListener('click', () => modal(`<h1>Neue Liste</h1><input class="fld" data-nl placeholder="Name, z. B. Kochen"><div class="row" style="margin-top:14px"><div class="grow"></div><button class="btn on" data-ok>Anlegen</button></div>`, (c) => {
    const mk = () => { const n = $('[data-nl]', c).value.trim(); if (!n) return; saveLists([...myLists(), { id: uid(), name: n, items: [] }]); closeModal(); render(true); };
    $('[data-ok]', c).addEventListener('click', mk); $('[data-nl]', c).addEventListener('keydown', (e) => { if (e.key === 'Enter') mk(); });
  }));
  $$('[data-fav]', p).forEach((b) => { const f = S.favs[+b.dataset.fav]; hold(b, 550, () => itemMenu(asFav(f), { play: () => playFav(S.room, f) }), () => playFav(S.room, f)); });
}

// Warteschlange anzeigen
function openLpQueue() {
  const draw = () => modal(`<div class="row" style="margin-bottom:10px"><h1 class="grow" style="margin:0">Warteschlange</h1><span class="muted">${esc(LP.listName || 'Liste')} · live</span></div>
    <div class="llist" style="max-height:58vh">${LP.items.map((t, i) => `<div class="lrow ${i === LP.i ? 'qcur' : ''}" data-lq="${i}"><span class="dim" style="width:28px;text-align:right">${i === LP.i ? ICON('vol', 18) : i + 1}</span>
      <div class="la" style="${t.art ? `background-image:url('${t.art}')` : ''}">${t.art ? '' : ICON('music', 20)}</div><div class="grow" style="min-width:0"><div class="ell">${esc(t.title)}</div><div class="dim ell" style="font-size:14px">${esc([t.sub, srcLabel(t)].filter(Boolean).join(' · '))}</div></div></div>`).join('')}</div>
    <div class="row" style="margin-top:14px"><div class="grow"></div><span class="dim" style="font-size:13px">Tippen = abspielen · halten = entfernen</span></div>`, (c) => {
    $$('[data-lq]', c).forEach((r) => hold(r, 600, () => { const i = +r.dataset.lq; if (i === LP.i) return toast('Läuft gerade'); LP.items = LP.items.filter((_, k) => k !== i); if (i < LP.i) LP.i--; if (LP.preIdx === i) LP.preIdx = -1; else if (LP.preIdx > i) LP.preIdx--; draw(); }, () => { closeModal(); lpGo(+r.dataset.lq); }));
    const cur = $('.qcur', c); if (cur) cur.scrollIntoView({ block: 'center' });
  });
  draw();
}
async function openQueue() {
  if (LP.active) return openLpQueue();
  const room = S.room;
  let q = { items: [], current: 0 };
  const draw = () => modal(`<div class="row" style="margin-bottom:10px"><h1 class="grow" style="margin:0">Warteschlange</h1><span class="muted">${esc(roomName(room))}</span></div>
    <div class="llist" style="max-height:58vh" data-qlist>${q.items.map((t) => `<div class="lrow ${t.n === q.current ? 'qcur' : ''}" data-qn="${t.n}"><span class="dim" style="width:28px;text-align:right">${t.n === q.current ? ICON('vol', 18) : t.n}</span>
      <div class="la" style="${t.art ? `background-image:url('${t.art}')` : ''}">${t.art ? '' : ICON('music', 20)}</div><div class="grow" style="min-width:0"><div class="ell">${esc(t.title)}</div><div class="dim ell" style="font-size:14px">${esc(t.sub || '')}</div></div></div>`).join('') || '<div class="empty">Die Warteschlange ist leer.</div>'}</div>
    ${q.pending ? `<div class="muted" style="font-size:14px;margin-top:10px">${ICON('reload', 16)} noch ${q.pending} Titel werden eingereiht …</div>` : ''}
    <div class="row" style="margin-top:14px"><button class="btn small" data-qclr>Leeren (halten)</button><div class="grow"></div><span class="dim" style="font-size:13px">Tippen = abspielen · halten = entfernen</span></div>`, (c) => {
    $$('[data-qn]', c).forEach((r) => hold(r, 600, async () => { await call('q:remove', room, +r.dataset.qn).catch((e) => toast(e.message)); await load(); }, async () => { await call('q:jump', room, +r.dataset.qn).catch((e) => toast(e.message)); closeModal(); setTimeout(pollSonos, 600); }));
    hold($('[data-qclr]', c), 900, async () => { await call('q:clear', room).catch((e) => toast(e.message)); await load(); }, () => toast('Gedrückt halten zum Leeren'));
    const cur = $('.qcur', c); if (cur) cur.scrollIntoView({ block: 'center' });
  });
  const load = async () => {
    q = await call('q:list', room).catch((e) => { toast(e.message); return q; });
    const pr = await call('list:progress').catch(() => null);
    q.pending = pr && pr.room === room ? pr.left : 0;
    draw();
    if (q.pending > 0) setTimeout(() => { if ($('[data-qlist]')) load(); }, 2000); // wird noch eingereiht → nachladen
  };
  draw(); await load();
}

// ---------- Musik ----------
const LIB_ROOT = [
  ['A:ARTIST', 'Künstler'], ['A:ALBUM', 'Alben'], ['A:GENRE', 'Genres'], ['S:', 'Ordner'], ['A:PLAYLISTS', 'Playlists (Dateien)']
];
async function libOpen(entry, keepStack) {
  if (!keepStack) S.lib.stack.push(entry);
  S.lib.loading = true; S.lib.items = []; render(true);
  try { const r = await call('sonos:browse', entry.id, 0); S.lib.items = r.items; S.lib.total = r.total; }
  catch (e) { toast('Bibliothek: ' + e.message); }
  S.lib.loading = false; render(true);
  const pg = $('[data-libscroll]'); if (pg) pg.scrollTop = 0;
}
function libBack() {
  S.lib.stack.pop();
  const top = S.lib.stack[S.lib.stack.length - 1];
  if (!top || (S.src === 'sq' && S.lib.stack.length === 0)) { S.lib.items = []; if (S.src === 'sq') { S.src = 'fav'; } render(true); return; }
  libOpen(top, true);
}
async function libMore() {
  const top = S.lib.stack[S.lib.stack.length - 1]; if (!top) return;
  try { const r = await call('sonos:browse', top.id, S.lib.items.length); S.lib.items = [...S.lib.items, ...r.items]; render(true); }
  catch (e) { toast(e.message); }
}
// ---------- NAS-Suche (Titel, Künstler, Album, Dateiname – fehlertolerant) ----------
const nasScope = (top) => (top && /^S:\/\//.test(top.id) ? top : null);
function nasBar(top) {
  const sc = nasScope(top);
  return `<div class="searchbar">${ICON('search', 20)}<input data-nasq placeholder="${sc ? `In „${esc(sc.title)}“ suchen …` : 'NAS durchsuchen …'}" value="${esc(S.nas.q)}" enterkeyhint="search">${S.nas.q ? `<button data-nasclr>${ICON('x', 20)}</button>` : ''}</div>`;
}
function nasPanel(top) {
  const r = S.nas.res, sc = nasScope(top);
  const chip = sc ? `<div class="row subtabs"><button class="btn small ${S.nas.all ? '' : 'on'}" data-nasall="0">Dieser Ordner</button><button class="btn small ${S.nas.all ? 'on' : ''}" data-nasall="1">Überall</button></div>` : '';
  const row = (it, attr, i) => `<div class="lrow" ${attr}="${i}">
    <div class="la" style="${it.art ? `background-image:url('${it.art}')` : ''}">${it.art ? '' : ICON(it.container ? 'folder' : 'music', 22)}</div>
    <div class="grow" style="min-width:0"><div class="ell">${esc(it.title)}</div><div class="dim ell" style="font-size:14px">${esc(it.sub || [it.artist, it.album].filter(Boolean).join(' · '))}</div></div>
    ${it.container ? ICON('fwd', 22) : ''}</div>`;
  let body;
  if (!r) body = '<div class="empty">Suche …</div>';
  else if (!r.count && r.building) body = `<div class="empty">Musikbibliothek wird eingelesen … ${r.progress || 0} Titel</div>`;
  else if (!r.count) body = '<div class="empty">Keine Titel in der Sonos-Musikbibliothek gefunden.</div>';
  else body = (r.folders.length ? `<h2>Ordner</h2>${r.folders.map((f, i) => row(f, 'data-nf', i)).join('')}` : '')
    + (r.tracks.length ? `<h2 class="${r.folders.length ? 'sec' : ''}">Titel</h2>${r.tracks.map((t, i) => row(t, 'data-nt', i)).join('')}` : '')
    + (!r.folders.length && !r.tracks.length ? '<div class="empty">Nichts gefunden</div>' : '')
    + `<div class="dim" style="font-size:13px;margin-top:12px">${r.count} Titel im Index${r.building ? ' · wird aktualisiert …' : ''} <button class="srcl" data-nasre style="display:inline-flex">Neu einlesen</button></div>`;
  return nasBar(top) + chip + `<div class="mscroll" data-keepscroll>${body}</div>`;
}
async function nasRun() {
  const top = S.lib.stack[S.lib.stack.length - 1], sc = nasScope(top);
  const mine = ++S.nasSeq || (S.nasSeq = 1);
  try {
    const r = await call('nas:search', S.nas.q, sc && !S.nas.all ? sc.id : null);
    if (mine !== S.nasSeq) return;
    S.nas.res = r;
    if (r.building && !r.count) setTimeout(() => { if (S.nas.q && S.src === 'lib') nasRun(); }, 2000);
  } catch (e) { toast(e.message); }
  render(true);
  const i = $('[data-nasq]'); if (i && document.activeElement !== i && S.nasFocus) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function bindNas(p) {
  const q = $('[data-nasq]', p); if (!q) return;
  q.addEventListener('input', () => {
    clearTimeout(S.nasT); S.nasFocus = true;
    S.nasT = setTimeout(() => { const v = q.value.trim(); if (v === S.nas.q) return; S.nas.q = v; if (!v) { S.nas.res = null; render(true); return; } nasRun(); }, 350);
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(S.nasT); S.nas.q = q.value.trim(); S.nasFocus = false; q.blur(); if (S.nas.q) nasRun(); else render(true); } });
  $('[data-nasclr]', p)?.addEventListener('click', () => { S.nas.q = ''; S.nas.res = null; S.nasFocus = false; render(true); });
  $$('[data-nasall]', p).forEach((b) => b.addEventListener('click', () => { S.nas.all = b.dataset.nasall === '1'; S.nasFocus = false; nasRun(); }));
  $('[data-nasre]', p)?.addEventListener('click', async () => { await call('nas:reindex').catch(() => {}); toast('Musikbibliothek wird neu eingelesen'); setTimeout(nasRun, 1500); });
  const r = S.nas.res; if (!r) return;
  $$('[data-nf]', p).forEach((b) => b.addEventListener('click', () => { const f = r.folders[+b.dataset.nf]; S.nas.q = ''; S.nas.res = null; libOpen({ id: f.id, title: f.title, container: true }); }));
  $$('[data-nt]', p).forEach((b) => {
    const it = { ...r.tracks[+b.dataset.nt] }; it.sub = [it.artist, it.album].filter(Boolean).join(' · ');
    hold(b, 550, () => itemMenu(asLib(it), { play: () => libPlay(it) }), () => libPlay(it));
  });
}

async function libPlay(it, following = []) {
  leaveLive();
  toast(`${it.title} → ${roomName(S.room)}`);
  try { await call('sonos:playItem', S.room, it, following); setTimeout(pollSonos, 500); }
  catch (e) { toast('Sonos: ' + e.message); }
}

function musicPanel() {
  const tabs = `<div class="row srctabs" style="margin-bottom:12px">
    ${[['fav', 'Favoriten'], ['sp', 'Spotify'], ['lib', 'NAS'], ['sq', 'Sonos-Listen']].map(([k, l]) => `<button class="btn small ${S.src === k ? 'on' : ''}" data-src="${k}">${l}</button>`).join('')}
    <button class="btn small" data-web="https://m.youtube.com">YouTube</button><button class="btn small" data-web="https://soundcloud.com/discover">SoundCloud</button></div>`;
  if (S.src === 'sp') return tabs + spotifyPanel();
  if (S.src === 'fav') return tabs + favPanel();
  const top = S.lib.stack[S.lib.stack.length - 1];
  if (S.src === 'lib' && S.nas.q) return tabs + nasPanel(top);
  if (S.src === 'lib' && !top) {
    return tabs + panel(nasBar(top), `<div class="libroot">${LIB_ROOT.map(([id, t]) => `<button class="btn" data-lroot="${id}">${ICON('folder', 22)} ${esc(t)}</button>`).join('')}</div>
      <div class="dim" style="font-size:13px;margin-top:12px">Zeigt die Musik, die in der Sonos-App als Musikbibliothek eingebunden ist (z. B. deine NAS-Freigabe).<br>Sonos-App → Einstellungen → System → Musikbibliothek → Freigabe hinzufügen.</div>`);
  }
  return tabs + (S.src === 'lib' ? nasBar(top) : '') + backHead('data-lback', top?.title || '', top?.uri ? `<button class="btn small on" data-lall>${ICON('play', 18)} Alle abspielen</button>` : '') + `
    <div class="mscroll" data-keepscroll data-libscroll>
      ${S.lib.loading ? '<div class="empty">Lade …</div>' : S.lib.items.map((it, i) => `<div class="lrow" data-li="${i}">
        <div class="la" style="${it.art ? `background-image:url('${it.art}')` : ''}">${it.art ? '' : ICON(it.container ? 'folder' : 'music', 22)}</div>
        <div class="grow" style="min-width:0"><div class="ell">${esc(it.title)}</div>${it.sub ? `<div class="dim ell" style="font-size:14px">${esc(it.sub)}</div>` : ''}</div>
        ${it.container ? ICON('fwd', 22) : ''}
      </div>`).join('') || '<div class="empty">Leer</div>'}
      ${!S.lib.loading && S.lib.items.length < S.lib.total ? '<button class="btn small" data-lmore style="width:100%;margin-top:8px">Mehr laden</button>' : ''}
    </div>`;
}

RENDER.musik = (p) => {
  if (!S.rooms.length) { p.innerHTML = '<h1>Musik</h1><div class="card muted">Suche Sonos-Lautsprecher im Netz …</div>'; return; }
  const st = S.status[S.room] || {};
  const art = st.art && S.art.get(st.art);
  const grouped = S.rooms.some((r) => r.coordinator !== r.uuid);
  const mc = S.rooms.find((r) => r.uuid === S.room)?.coordinator;
  const inMusic = (r) => r.coordinator === mc && !S.status[mc]?.tv;
  p.innerHTML = `<div class="mwrap">
    <div class="rooms">${S.rooms.map((r) => {
      const s = S.status[r.uuid] || {};
      const lead = s.tv ? 'TV-Ton' : r.coordinator !== r.uuid ? `mit ${esc(roomName(r.coordinator))}` : (isPlaying(r.uuid) ? esc(s.title || 'läuft') : 'Pause');
      return `<div class="card room">
        <div class="row"><div class="grow"><div style="font-size:20px">${esc(r.name)}</div><div class="muted ell" style="font-size:14px">${lead}</div></div>
        ${r.tv ? `<button class="btn small tvb ${s.tv ? 'on' : ''}" data-tvon="${r.uuid}">${ICON('tv', 20)} TV</button>` : ''}
        <button class="ibtn sm ${inMusic(r) ? 'on' : ''}" data-mon="${r.uuid}" title="Musik hier">${ICON('music', 22)}</button></div>
        <div class="rng">${ICON('vol', 22)}<input type="range" min="0" max="100" value="${s.volume || 0}" data-rv="${r.uuid}"><span class="val">${s.volume || 0}</span></div>
      </div>`;
    }).join('')}</div>
    <div class="mmain">
      <div class="card mleft">
        ${S.showLyr ? `<div class="lyrbox" data-lyr></div><div class="row lyradj"><button class="btn small" data-lyo="-0.5">Text später</button><span class="dim" data-lyov>${(lyrOffset() > 0 ? '+' : '') + lyrOffset().toFixed(1)} s</span><button class="btn small" data-lyo="0.5">Text früher</button></div>` : `<div class="cover xf" style="width:100%;height:auto;aspect-ratio:1;max-height:250px;max-width:250px;margin:0 auto;${art ? `background-image:url('${art}')` : ''}">${art ? '' : ICON('music', 60)}</div>`}
        <div style="text-align:center;margin-top:14px">${S.rooms.length > 1 ? `<button class="muted" data-cycle style="font-size:14px;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">${esc(roomName(S.room))} ›</button>` : ''}<div class="ell" style="font-size:22px">${esc(st.title || 'Nichts läuft')}</div><div class="muted ell">${esc(st.artist || st.station || roomName(S.room))}</div>
          ${sourceOf(st) ? `<button class="srcl" data-opensrc style="margin:6px auto 0">${ICON(sourceOf(st).icon, 16)} ${esc(sourceOf(st).label)} ›</button>` : ''}</div>
        <div class="ctrls" style="justify-content:center">
          ${modeBtns(S.room, 'sm').sh}
          <button class="ibtn" data-tr="prev">${ICON('prev')}</button>
          <button class="ibtn big on" data-tr="${isPlaying(S.room) ? 'pause' : 'play'}">${ICON(isPlaying(S.room) ? 'pause' : 'play', 30)}</button>
          <button class="ibtn" data-tr="next">${ICON('next')}</button>
          ${modeBtns(S.room, 'sm').rp}
        </div>
        <div class="row" style="margin-top:16px;gap:10px">
          <button class="btn small grow" data-grp>${ICON('group', 22)} ${grouped ? 'Trennen' : 'Alle'}</button>
          <button class="btn small ${S.st.coverSync ? 'on' : ''}" data-cs title="Licht">${ICON('palette', 22)}</button>
          <button class="btn small ${S.showLyr ? 'on' : ''}" data-lyt>Text</button>
          <button class="btn small" data-addcur title="Zu Liste">${ICON('listadd', 22)}</button>
          <button class="btn small" data-queue title="Warteschlange">${ICON('queue', 22)}</button>
          <button class="btn small ${S.st.autoplay !== false ? 'on' : ''}" data-auto title="Autoplay: ähnliche Musik, wenn die Warteschlange endet">Auto</button>
        </div>
      </div>
      <div class="card mright">${musicPanel()}</div>
    </div></div>`;
  const regroup = () => setTimeout(async () => { await pollRooms(); await pollSonos(); render(true); }, 600);
  $$('[data-mon]', p).forEach((b) => b.addEventListener('click', async () => {
    const r = S.rooms.find((x) => x.uuid === b.dataset.mon); const on = !inMusic(r);
    b.classList.toggle('on', on); b.disabled = true;
    try { const res = await call('sonos:music', r.uuid, on, S.room); if (res?.room) S.room = res.room; } catch (e) { toast('Sonos: ' + e.message); }
    regroup();
  }));
  $$('[data-tvon]', p).forEach((b) => b.addEventListener('click', async () => {
    const u = b.dataset.tvon; if (S.status[u]?.tv) return;
    leaveLive(); b.classList.add('on'); toast(`${roomName(u)}: TV-Ton`);
    try { await call('sonos:tv', u); } catch (e) { toast('Sonos: ' + e.message); }
    regroup();
  }));
  $('[data-cycle]', p)?.addEventListener('click', () => { const i = S.rooms.findIndex((r) => r.uuid === S.room); S.room = S.rooms[(i + 1) % S.rooms.length].uuid; render(true); });
  $$('[data-rv]', p).forEach((i) => bindVol(i, i.dataset.rv));
  $$('[data-tr]', p).forEach((b) => b.addEventListener('click', () => sonos('sonos:transport', S.room, b.dataset.tr)));
  bindFavPanel(p);
  $$('[data-src]', p).forEach((b) => b.addEventListener('click', () => {
    S.src = b.dataset.src; S.lib = { stack: [], items: [], total: 0, loading: false };
    if (S.src === 'sq') libOpen({ id: 'SQ:', title: 'Sonos-Playlists' });
    else if (S.src === 'sp') { if (S.spState?.connected && !S.sp.items.length && S.sp.view !== 'search') spLoad(S.sp.view); else render(true); }
    else render(true);
  }));
  $$('[data-lroot]', p).forEach((b) => b.addEventListener('click', () => libOpen({ id: b.dataset.lroot, title: b.textContent })));
  bindSpotify(p);
  bindNas(p);
  $$('[data-web]', p).forEach((b) => b.addEventListener('click', () => openSite(/soundcloud/.test(b.dataset.web) ? 'soundcloud' : 'youtube')));
  $('[data-lback]', p)?.addEventListener('click', libBack);
  $('[data-lmore]', p)?.addEventListener('click', libMore);
  $('[data-lall]', p)?.addEventListener('click', () => libPlay(S.lib.stack[S.lib.stack.length - 1]));

  $$('[data-li]', p).forEach((r) => {
    const i = +r.dataset.li, it = S.lib.items[i];
    const playHere = () => (it.container ? libPlay(it) : libPlay(it, S.lib.items.slice(i + 1).filter((x) => !x.container && x.uri)));
    hold(r, 550, () => (it.uri ? itemMenu(asLib(it), { play: playHere }) : toast('Ordner öffnen, um Titel zu wählen')), () => (it.container ? libOpen(it) : playHere()));
  });
  $('[data-auto]', p)?.addEventListener('click', () => { const on = S.st.autoplay === false; save('autoplay', on); toast(on ? 'Autoplay an: am Ende geht es mit ähnlicher Musik weiter' : 'Autoplay aus'); render(true); });
  $('[data-cs]', p).addEventListener('click', () => { save('coverSync', !S.st.coverSync); S.syncedArt = null; coverSync(); render(true); });
  bindModeBtns(p, S.room);
  $$('.mleft .cover, [data-opensrc]', p).forEach((b) => b.addEventListener('click', openSource));
  $('[data-lyt]', p).addEventListener('click', () => { S.showLyr = !S.showLyr; save('showLyr', S.showLyr); S.lyrSig = null; render(true); tickLyrics(); });
  $$('[data-lyo]', p).forEach((b) => b.addEventListener('click', () => {
    const v = Math.round((lyrOffset() + +b.dataset.lyo) * 10) / 10;
    save('lyrOffset', Math.max(-5, Math.min(5, v))); S.lyrSig = null; tickLyrics();
    $('[data-lyov]', p).textContent = (lyrOffset() > 0 ? '+' : '') + lyrOffset().toFixed(1) + ' s';
  }));
  S.lyrSig = null; tickLyrics();
  $('[data-grp]', p).addEventListener('click', async () => {
    try {
      if (grouped) for (const r of S.rooms) { if (r.coordinator !== r.uuid) await call('sonos:leave', r.uuid); }
      else for (const r of S.rooms) { if (r.uuid !== S.room) await call('sonos:join', r.uuid, S.room); }
    } catch (e) { toast('Sonos: ' + e.message); }
    setTimeout(async () => { await pollRooms(); await pollSonos(); render(true); }, 900);
  });
};

// ---------- TV (Samsung) ----------
const TV_APPS = [['Netflix', '3201907018807'], ['YouTube', '111299001912'], ['Prime Video', '3201910019365'], ['Disney+', '3201901017640'], ['Spotify', '3201606009684']];
const DEFAULT_CH = [['Das Erste', '1'], ['ZDF', '2'], ['WDR', '3'], ['RTL', '4'], ['SAT.1', '5'], ['ProSieben', '6'], ['VOX', '7'], ['kabel eins', '8']];
const tvChannels = () => S.st.tvChannels || DEFAULT_CH.map(([name, num]) => ({ id: uid(), name, num }));
const tvKey = (k) => call('tv:key', k).catch((e) => toast('TV: ' + e.message));
async function pollTv() {
  if (!S.st.tv?.ip) return;
  if (!S.st.tv.mode) { const m = await call('tv:detect', S.st.tv.ip).catch(() => null); if (m) { save('tv', { ...S.st.tv, mode: m }); await call('tv:config', { mode: m }); } }
  try { const p = await call('tv:power'); if (p !== S.tv.power) { S.tv.power = p; if (S.tab === 'tv') render(); } } catch (_) {}
}
async function tvPowerOn() {
  const r = await call('tv:on').catch((e) => { toast(e.message); return null; });
  if (r === 'cast') {
    if (S.st.cast?.ip) { toast('TV wird über den Chromecast eingeschaltet …'); await call('cast:wake', S.st.cast.ip).catch((e) => toast('Chromecast: ' + e.message)); }
    else toast('Dieser TV lässt sich nur über den Chromecast einschalten – unten verbinden');
  } else toast('TV wird eingeschaltet …');
}
async function tvEnsureOn() {
  if (S.tv.power === 'on') return;
  await tvPowerOn();
  for (let i = 0; i < 12; i++) { await sleep(1000); await pollTv(); if (S.tv.power === 'on') break; }
  await sleep(2500);
}
async function tvChannel(num) {
  await tvEnsureOn();
  await call('tv:keys', [...String(num)].map((d) => 'KEY_' + d).concat('KEY_ENTER')).catch((e) => toast('TV: ' + e.message));
}
function editChannel(ch) {
  modal(`<h1>${ch ? 'Sender bearbeiten' : 'Sender hinzufügen'}</h1>
    <div class="line"><input class="fld" data-n placeholder="Name, z. B. Das Erste" value="${esc(ch?.name || '')}"><input class="fld" data-k placeholder="Nr." style="width:120px" inputmode="numeric" value="${esc(ch?.num || '')}"></div>
    <div class="row" style="margin-top:14px">${ch ? '<button class="btn small" data-del>Löschen</button>' : ''}<div class="grow"></div><button class="btn on wide" data-ok>Speichern</button></div>`, (c) => {
    $('[data-ok]', c).addEventListener('click', () => {
      const name = $('[data-n]', c).value.trim(), num = $('[data-k]', c).value.replace(/\D/g, '');
      if (!name || !num) return toast('Name und Nummer eingeben');
      const list = tvChannels();
      save('tvChannels', ch ? list.map((x) => (x.id === ch.id ? { ...x, name, num } : x)) : [...list, { id: uid(), name, num }]);
      closeModal(); render(true);
    });
    $('[data-del]', c)?.addEventListener('click', () => { save('tvChannels', tvChannels().filter((x) => x.id !== ch.id)); closeModal(); render(true); });
  });
}
function repeatBtn(btn, fn, every = 260) {
  let iv, to;
  btn.addEventListener('pointerdown', () => { fn(); to = setTimeout(() => { iv = setInterval(fn, every); }, 450); });
  const end = () => { clearTimeout(to); clearInterval(iv); };
  btn.addEventListener('pointerup', end); btn.addEventListener('pointerleave', end); btn.addEventListener('pointercancel', end);
}

// ---------- Chromecast ----------
async function pollCast() {
  if (!S.st.cast?.ip || S.tab !== 'tv' || S.idle) return;
  try { S.cast = await call('cast:status', S.st.cast.ip); S.cast.err = null; }
  catch (e) { S.cast = { err: e.message }; }
  if (!S.dragging) render();
}
function castCard() {
  const cc = S.st.cast;
  if (!cc?.ip) {
    const list = S.castFound || [];
    return `<div class="card"><h2>Chromecast</h2>
      ${list.length ? list.map((c, i) => `<button class="btn small" data-cpick="${i}" style="width:100%;justify-content:flex-start;margin-bottom:8px">${ICON('tv', 20)} ${esc(c.name)} <span class="dim">${c.ip}</span></button>`).join('') : `<div class="empty">${S.castSearching ? 'Suche …' : 'Noch keiner gefunden'}</div>`}
      <button class="btn small" data-csearch style="width:100%">${ICON('reload', 20)} Suchen</button>
      <div class="line" style="margin-top:10px"><input class="fld" data-cip placeholder="oder IP, z. B. 192.168.178.70"><button class="btn small" data-cipok>OK</button></div>
      <div class="dim" style="font-size:13px">Die IP steht in der Google-Home-App → Chromecast → Einstellungen → Geräteinformationen.</div></div>`;
  }
  const c = S.cast || {};
  return `<div class="card"><div class="row" style="margin-bottom:10px"><h2 class="grow" style="margin:0">${esc(cc.name || 'Chromecast')}</h2><button class="btn small" data-cwake>TV an</button></div>
    ${c.err ? `<div class="empty">${esc(c.err)}</div>` : `<div class="row" style="gap:12px">
      <div class="la" style="width:56px;height:56px;border-radius:10px;background:var(--card2) center/cover;flex:none;${c.image ? `background-image:url('${c.image}')` : ''}"></div>
      <div class="grow" style="min-width:0"><div class="ell">${esc(c.title || c.app || 'Nichts läuft')}</div><div class="dim ell" style="font-size:14px">${esc(c.title ? (c.sub || c.app || '') : c.app ? c.text : 'bereit zum Streamen')}</div></div>
      ${c.app ? `<button class="ibtn" data-cm="${c.playing === 'PLAYING' ? 'pause' : 'play'}">${ICON(c.playing === 'PLAYING' ? 'pause' : 'play', 22)}</button><button class="ibtn" data-cm="quit" title="Streamen beenden">${ICON('x', 22)}</button>` : ''}
    </div>
    <div class="rng" style="margin-top:8px"><button data-cmute>${ICON(c.muted ? 'mute' : 'vol', 22)}</button><input type="range" min="0" max="100" value="${c.volume ?? 0}" data-cvol><span class="val">${c.volume ?? 0}</span></div>`}
  </div>`;
}
function bindCast(p) {
  $('[data-csearch]', p)?.addEventListener('click', async () => { S.castSearching = true; render(true); S.castFound = await call('cast:search').catch(() => []); S.castSearching = false; if (!S.castFound.length) toast('Kein Chromecast gefunden – IP eintragen'); render(true); });
  $('[data-cipok]', p)?.addEventListener('click', async () => {
    const ip = $('[data-cip]', p).value.trim(); if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return toast('Bitte eine IP eingeben');
    try { const c = await call('cast:probe', ip); save('cast', c); toast('Verbunden: ' + c.name); pollCast(); render(true); } catch (e) { toast(e.message); }
  });
  $$('[data-cpick]', p).forEach((b) => b.addEventListener('click', () => { const c = S.castFound[+b.dataset.cpick]; save('cast', c); pollCast(); render(true); }));
  $('[data-cwake]', p)?.addEventListener('click', async () => { toast('TV wird über den Chromecast eingeschaltet …'); await call('cast:wake', S.st.cast.ip).catch((e) => toast('Chromecast: ' + e.message)); setTimeout(() => { pollTv(); pollCast(); }, 4000); });
  $$('[data-cm]', p).forEach((b) => b.addEventListener('click', async () => { await call('cast:media', S.st.cast.ip, b.dataset.cm).catch((e) => toast(e.message)); setTimeout(pollCast, 600); }));
  $('[data-cmute]', p)?.addEventListener('click', () => { call('cast:mute', S.st.cast.ip, !(S.cast?.muted)).then(pollCast).catch((e) => toast(e.message)); });
  const v = $('[data-cvol]', p);
  if (v) {
    const send = throttle((x) => call('cast:volume', S.st.cast.ip, x).catch(() => {}), 300);
    v.addEventListener('input', () => { v.nextElementSibling.textContent = v.value; if (S.cast) S.cast.volume = +v.value; send(+v.value); });
  }
}

RENDER.tv = (p) => {
  const cfg = S.st.tv || {};
  if (!cfg.ip) {
    const found = S.tv.found;
    p.innerHTML = `<h1>TV</h1><div class="card" style="max-width:720px">
      <p>Samsung-Fernseher im Netzwerk verbinden.</p>
      <button class="btn on wide" data-find>${ICON('reload', 22)} TV suchen</button>
      ${found ? `<div class="col" style="margin-top:16px">${found.length ? found.map((t, i) => `<button class="btn" data-pick="${i}" style="justify-content:flex-start">${ICON('tv', 22)} ${esc(t.name)} <span class="dim">${t.ip}</span></button>`).join('') : '<div class="empty">Kein Samsung-TV gefunden. Ist er an und im selben WLAN?</div>'}</div>` : ''}
      <div class="line" style="margin-top:20px"><input class="fld" data-ip placeholder="oder IP eingeben, z. B. 192.168.178.60"><button class="btn small" data-save>Verbinden</button></div>
      <p class="dim" style="font-size:14px">Beim ersten Befehl fragt der Fernseher nach Erlaubnis → „Zulassen“ wählen.<br>Ältere Geräte (mit AllShare): Menü → Netzwerk → AllShare-Einstellungen → Gerät erlauben.</p>
    </div><div style="max-width:720px;margin-top:var(--gap)">${castCard()}</div>`;
    bindCast(p);
    $('[data-find]', p).addEventListener('click', async () => { toast('Suche Fernseher …'); S.tv.found = await call('tv:discover').catch(() => []); render(true); });
    $$('[data-pick]', p).forEach((b) => b.addEventListener('click', async () => {
      const t = S.tv.found[+b.dataset.pick];
      await call('tv:config', { ip: t.ip, mac: t.mac, name: t.name, mode: t.mode }); save('tv', { ...(S.st.tv || {}), ip: t.ip, mac: t.mac, name: t.name, mode: t.mode });
      tvKey('KEY_INFO'); toast('Am Fernseher „Zulassen“ wählen'); pollTv(); render(true);
    }));
    $('[data-save]', p).addEventListener('click', async () => {
      const ip = $('[data-ip]', p).value.trim(); if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return toast('Bitte eine IP eingeben');
      const mode = await call('tv:detect', ip).catch(() => null);
      if (!mode) return toast('Unter dieser IP antwortet kein Samsung-TV – ist er an?');
      await call('tv:config', { ip, mode }); save('tv', { ...(S.st.tv || {}), ip, mode, name: 'Samsung TV' });
      toast('Am Fernseher „Zulassen“ wählen'); tvKey('KEY_INFO'); pollTv(); render(true);
    });
    return;
  }
  const on = S.tv.power === 'on';
  const legacy = cfg.mode === 'legacy';
  const chs = tvChannels();
  const pad3 = [['', ''], ['up', 'KEY_UP'], ['', ''], ['back', 'KEY_LEFT'], ['ok', 'KEY_ENTER'], ['fwd', 'KEY_RIGHT'], ['', ''], ['down', 'KEY_DOWN'], ['', '']];
  p.innerHTML = `<div class="row" style="margin-bottom:14px"><h1 class="grow" style="margin:0">${esc(cfg.name || 'TV')}</h1>
      <span class="muted">${on ? 'an' : S.tv.power === 'standby' ? 'Standby' : S.tv.power === 'off' ? 'aus' : '…'}</span>
      <button class="ibtn big ${on ? 'on' : ''}" data-pw>${ICON('power', 32)}</button></div>
    <div class="tvgrid">
      <div class="card col">
        <div class="tvrow"><span class="lbl">Lautstärke</span><button class="ibtn" data-rk="KEY_VOLDOWN">${ICON('minus')}</button><button class="ibtn" data-k="KEY_MUTE">${ICON('mute', 22)}</button><button class="ibtn" data-rk="KEY_VOLUP">${ICON('plus')}</button></div>
        <div class="tvrow"><span class="lbl">Programm</span><button class="ibtn" data-rk="KEY_CHDOWN">${ICON('minus')}</button><span style="width:64px"></span><button class="ibtn" data-rk="KEY_CHUP">${ICON('plus')}</button></div>
        <div class="row"><button class="btn small grow" data-k="KEY_SOURCE">Quelle</button><button class="btn small grow" data-k="${legacy ? 'KEY_MENU' : 'KEY_HOME'}">${legacy ? 'Menü' : 'Home'}</button><button class="btn small grow" data-k="KEY_RETURN">Zurück</button></div>
        <div class="row"><button class="btn small grow" data-k="KEY_GUIDE">TV-Guide</button><button class="btn small grow" data-k="KEY_INFO">Info</button><button class="btn small grow" data-num>123</button></div>
      </div>
      <div class="card"><div class="dpad">${pad3.map(([ic, k]) => k ? `<button class="ibtn big ${ic === 'ok' ? 'on' : ''}" data-rk="${k}">${ic === 'ok' ? 'OK' : ICON(ic, 30)}</button>` : '<span></span>').join('')}</div>
        ${legacy ? '' : `<h2 style="margin-top:18px">Apps</h2><div class="chips">${TV_APPS.map(([n, id]) => `<button class="btn small" data-app="${id}">${n}</button>`).join('')}</div>`}
        <div style="margin-top:16px">${castCard().replace('<div class="card">', '<div>')}</div></div>
      <div class="card"><div class="row" style="margin-bottom:10px"><h2 class="grow" style="margin:0">Sender</h2><button class="ibtn" data-addch>${ICON('plus')}</button></div>
        <div class="chgrid" data-keepscroll>${chs.map((c) => `<button class="btn small" data-ch="${c.id}"><span class="dim">${esc(c.num)}</span> ${esc(c.name)}</button>`).join('')}</div>
        <div class="dim" style="font-size:13px;margin-top:8px">Gedrückt halten = bearbeiten</div></div>
    </div>
    <div class="row" style="margin-top:var(--gap)"><div class="grow"></div><button class="btn small" data-forget>Anderen TV verbinden (halten)</button></div>`;
  $('[data-pw]', p).addEventListener('click', async () => {
    if (on) { await call('tv:off').catch(() => {}); S.tv.power = 'standby'; toast('TV aus'); }
    else { await tvPowerOn(); setTimeout(pollTv, 6000); }
    render(true);
  });
  bindCast(p);
  $$('[data-k]', p).forEach((b) => b.addEventListener('click', () => tvKey(b.dataset.k)));
  $$('[data-rk]', p).forEach((b) => repeatBtn(b, () => tvKey(b.dataset.rk)));
  $$('[data-app]', p).forEach((b) => b.addEventListener('click', async () => { await tvEnsureOn(); call('tv:launch', b.dataset.app).catch((e) => toast(e.message)); }));
  $$('[data-ch]', p).forEach((b) => { const c = chs.find((x) => x.id === b.dataset.ch); hold(b, 700, () => editChannel(c), () => { toast(c.name); tvChannel(c.num); }); });
  $('[data-addch]', p).addEventListener('click', () => editChannel(null));
  $('[data-num]', p).addEventListener('click', () => {
    let v = '';
    modal(`<h1>Nummer</h1><div class="timepick"><div class="v" data-v style="width:auto;min-width:200px">–</div></div>
      <div class="numpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map((n) => `<button class="btn ${n === 'OK' ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`, (c) => {
      $$('[data-n]', c).forEach((b) => b.addEventListener('click', () => {
        const n = b.dataset.n;
        if (n === 'C') v = ''; else if (n === 'OK') { if (v) tvChannel(v); closeModal(); return; } else if (v.length < 4) v += n;
        $('[data-v]', c).textContent = v || '–';
      }));
    });
  });
  hold($('[data-forget]', p), 900, () => { save('tv', {}); call('tv:config', { ip: null, token: null, mac: null }); S.tv = { power: 'unknown', found: null }; render(true); }, () => toast('Gedrückt halten'));
};

// ---------- Timer ----------
RENDER.timer = (p) => {
  const ts = S.st.timers || [];
  p.innerHTML = `<h1>Timer</h1>
    <div class="presets">${[1, 2, 3, 5, 8, 10, 15, 20, 30, 60].map((m) => `<button class="btn" data-m="${m}">${m < 60 ? m + ' min' : '1 Std'}</button>`).join('')}</div>
    <div class="row" style="margin-top:var(--gap)"><button class="btn grow" data-custom>${ICON('plus', 22)} Eigene Zeit</button></div>
    <div class="timers">${ts.map((t) => `<div class="card"><div class="tmr">
        <div class="grow"><div class="muted ell">${esc(t.label)}</div><div class="left" data-tleft="${t.id}">${fmtLeft(t.end - Date.now())}</div><div class="bar"><i data-tbar="${t.id}"></i></div></div>
        <button class="ibtn" data-add="${t.id}" title="+1 min">${ICON('plus')}</button>
        <button class="ibtn" data-del="${t.id}">${ICON('x')}</button></div></div>`).join('')}</div>`;
  $$('[data-m]', p).forEach((b) => b.addEventListener('click', () => startTimer(+b.dataset.m * 60)));
  $$('[data-add]', p).forEach((b) => b.addEventListener('click', () => { save('timers', (S.st.timers || []).map((t) => (t.id === b.dataset.add ? { ...t, end: t.end + 60000, total: t.total + 60000 } : t))); tickTimers(); }));
  $$('[data-del]', p).forEach((b) => b.addEventListener('click', () => { save('timers', (S.st.timers || []).filter((t) => t.id !== b.dataset.del)); render(true); }));
  $('[data-custom]', p).addEventListener('click', () => {
    let h = 0, m = 12;
    modal(`<h1>Eigene Zeit</h1><div class="timepick">
      <div class="c"><button class="ibtn" data-a="h+">${ICON('plus')}</button><div class="v" data-v="h"></div><span class="muted">Std</span><button class="ibtn" data-a="h-">${ICON('minus')}</button></div>
      <div class="c"><button class="ibtn" data-a="m+">${ICON('plus')}</button><div class="v" data-v="m"></div><span class="muted">Min</span><button class="ibtn" data-a="m-">${ICON('minus')}</button></div></div>
      <input class="fld" placeholder="Name (optional), z. B. Nudeln" data-lbl>
      <div class="row" style="margin-top:14px"><div class="grow"></div><button class="btn on wide" data-ok>Starten</button></div>`, (c) => {
      const upd = () => { $('[data-v=h]', c).textContent = h; $('[data-v=m]', c).textContent = pad(m); };
      upd();
      const steps = { 'h+': () => { h = Math.min(h + 1, 23); }, 'h-': () => { h = Math.max(h - 1, 0); }, 'm+': () => { m = (m + 1) % 60; }, 'm-': () => { m = (m + 59) % 60; } };
      $$('[data-a]', c).forEach((b) => {
        let iv, to;
        b.addEventListener('pointerdown', () => { steps[b.dataset.a](); upd(); to = setTimeout(() => { iv = setInterval(() => { steps[b.dataset.a](); upd(); }, 80); }, 400); });
        const end = () => { clearTimeout(to); clearInterval(iv); }; b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end);
      });
      $('[data-ok]', c).addEventListener('click', () => { const sec = h * 3600 + m * 60; if (!sec) return; closeModal(); startTimer(sec, $('[data-lbl]', c).value.trim()); });
    });
  });
};

// ---------- Einkauf ----------
// Handys im WLAN: QR-Code scannen → gleiche Liste, live synchron
async function shopQr(plain = false) {
  let l; try { l = await call('shop:link'); } catch (e) { toast(e.message); return; }
  const useApp = l.app && !plain;
  const body = (x) => `<h1 style="margin-bottom:6px">Einkaufsliste aufs Handy</h1>
    <div class="muted" style="font-size:15px;margin-bottom:12px">${useApp ? 'Im WLAN scannen, dann im Browser „App installieren“ bzw. „Zum Home-Bildschirm“. Geht auch unterwegs ohne WLAN und gleicht sich zu Hause automatisch ab.' : 'Einfacher Link: nur im WLAN, nicht installierbar – gut zum Testen, ob die Verbindung grundsätzlich klappt.'}</div>
    ${x.app ? `<div class="chips" style="margin-bottom:12px"><button class="btn small ${useApp ? 'on' : ''}" data-shopmode="app">App-Link</button><button class="btn small ${useApp ? '' : 'on'}" data-shopmode="plain">Einfacher Link</button></div>` : ''}
    <div style="display:flex;gap:22px;align-items:flex-start"><img src="${useApp ? x.qr : x.qrPlain}" style="width:230px;height:230px;border-radius:14px;background:#fff;padding:8px;flex:none">
    <div class="col" style="gap:10px;min-width:0"><div class="dim" style="font-size:14px;overflow-wrap:anywhere">${esc(useApp ? x.url : x.plain)}</div>
    <div class="muted" style="font-size:14px">${x.devices ? `${x.devices} Gerät${x.devices > 1 ? 'e' : ''} gerade verbunden` : 'Noch kein Handy verbunden'}</div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" data-shopdiag>Verbindung prüfen</button><button class="btn small" data-shopreset>Neuer Link</button></div>
    <div data-shopdiagout style="font-size:14px"></div></div></div>`;
  modal(body(l), (c) => {
    $$('[data-shopmode]', c).forEach((b) => b.addEventListener('click', () => { closeModal(); setTimeout(() => shopQr(b.dataset.shopmode === 'plain'), 250); }));
    $('[data-shopreset]', c)?.addEventListener('click', async () => {
      const n = await call('shop:reset').catch(() => null); if (!n) return;
      closeModal(); toast('Neuer Link – alte Handys gesperrt, bitte neu scannen'); setTimeout(() => shopQr(plain), 300);
    });
    $('[data-shopdiag]', c)?.addEventListener('click', async (e) => {
      const out = $('[data-shopdiagout]', c); e.target.disabled = true; out.innerHTML = '<span class="muted">prüfe …</span>';
      let d; try { d = await call('shop:diag'); } catch (err) { out.textContent = err.message; return; } finally { e.target.disabled = false; }
      const ln = (ok, t, hint) => `<div style="margin-top:6px">${ok ? '✓' : '✗'} ${esc(t)}${!ok && hint ? `<div class="dim" style="font-size:13px;margin-left:18px">${esc(hint)}</div>` : ''}</div>`;
      out.innerHTML = ln(d.http.ok, `Liste im WLAN (http, ${d.ip})`, `Server antwortet nicht: ${d.http.err || d.http.code}`)
        + ln(!!d.certUntil, d.certUntil ? `Zertifikat gültig bis ${d.certUntil}` : 'Zertifikat fehlt', `Download von local-ip.sh klappt nicht${d.certError ? ': ' + d.certError : ''} – Internet am Tablet?`)
        + ln(d.dnsOk, `Name ${d.host} → ${d.dns || '–'}`, d.dns ? `zeigt auf ${d.dns}, nicht auf ${d.ip}` : `wird nicht aufgelöst (${d.dnsErr || '?'}) – FritzBox-Rebind-Ausnahme „local-ip.sh“ prüfen, Box ggf. neu starten`)
        + ln(d.https.ok, 'App-Server (https, Port 53701)', d.httpsError || d.https.err || '')
        + `<div class="dim" style="font-size:13px;margin-top:8px">Klappt hier alles, aber das Handy lädt nicht: Handy im selben WLAN (nicht Gast-WLAN)? Unter „Mehr“ die Netzwerkfreigabe nochmal ausführen.</div>`;
    });
  });
}
// Einkauf: mehrere Listen (Tabs), alle Änderungen laufen über denselben Abgleich wie die Handys
const shopLists = () => (Array.isArray(S.st.shoppingLists) && S.st.shoppingLists.length ? S.st.shoppingLists : [{ id: 'main', name: 'Einkauf' }]);
async function shopOp(ops) {
  try {
    const r = await call('shop:op', [].concat(ops));
    S.st.shopping = r.items; S.st.shoppingLists = r.lists; S.st.shoppingFreq = r.freq;
  } catch (e) { toast(e.message); }
}
function askName(title, value, done) {
  modal(`<h1 style="margin-bottom:12px">${esc(title)}</h1><div class="shopin"><input class="fld" data-nm value="${esc(value || '')}" placeholder="Name" maxlength="30"><button class="btn on" data-nmok>OK</button></div>`, (c) => {
    const i = $('[data-nm]', c); setTimeout(() => { i.focus(); i.select(); }, 50);
    const ok = () => { const v = i.value.trim(); if (!v) return; closeModal(); done(v); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    $('[data-nmok]', c).addEventListener('click', ok);
  });
}
RENDER.einkauf = (p) => {
  const ls = shopLists();
  if (!ls.some((l) => l.id === S.shopTab)) S.shopTab = ls[0].id;
  const tab = S.shopTab;
  const all = S.st.shopping || [];
  const list = all.filter((i) => (i.list || 'main') === tab);
  const freq = S.st.shoppingFreq || {};
  const open = new Set(list.filter((i) => !i.done).map((i) => i.text.toLowerCase()));
  const sugg = Object.entries(freq).filter(([t]) => !open.has(t.toLowerCase())).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t);
  const items = [...list.filter((i) => !i.done), ...list.filter((i) => i.done)];
  const cnt = (id) => all.filter((i) => (i.list || 'main') === id && !i.done).length;
  p.innerHTML = `<div class="row"><h1 class="grow">Einkauf</h1>${S.voice?.ok !== false ? `<button class="btn small" data-mic>${ICON('mic', 20)} Sprechen</button>` : ''}<button class="btn small" data-shopqr>${ICON('link', 20)} Aufs Handy</button><button class="btn small" data-amz>${ICON('cart', 20)} Amazon</button></div>
    <div class="chips shoptabs">${ls.map((l) => `<button class="btn small ${l.id === tab ? 'on' : ''}" data-tab="${l.id}">${esc(l.name)}${cnt(l.id) ? ` <span class="tcnt">${cnt(l.id)}</span>` : ''}</button>`).join('')}<button class="btn small" data-tabadd>${ICON('plus', 18)}</button></div>
    <div class="shopin"><input placeholder="Was fehlt?" data-in enterkeyhint="enter"><button class="btn on wide" data-addi>${ICON('plus', 22)} Hinzufügen</button></div>
    ${sugg.length ? `<div class="chips" style="margin-top:var(--gap)">${sugg.map((t) => `<button class="btn small" data-sg="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="list">${items.map((i) => `<button class="item ${i.done ? 'done' : ''}" data-it="${i.id}"><span class="box">${i.done ? ICON('check', 20) : ''}</span><span class="tx grow ell">${esc(i.text)}</span></button>`).join('') || '<div class="empty">Liste ist leer</div>'}</div>
    <div class="dim" style="font-size:13px;margin-top:10px">Tippen = abhaken · gedrückt halten = bei Amazon suchen / entfernen · Tab gedrückt halten = umbenennen / löschen</div>
    ${list.some((i) => i.done) ? `<div class="row" style="margin-top:var(--gap)"><button class="btn grow" data-clr>${ICON('trash', 22)} Erledigte löschen (gedrückt halten)</button></div>` : ''}`;
  const inp = $('[data-in]', p);
  const refocus = () => { const i = $('[data-in]'); if (i) { i.focus(); } };
  const add = async (text) => {
    text = text.trim(); if (!text) { refocus(); return; }
    if (list.some((i) => !i.done && i.text.toLowerCase() === text.toLowerCase())) { toast('Steht schon drauf'); inp.value = ''; refocus(); return; }
    inp.value = '';
    await shopOp({ op: 'add', id: uid(), text, list: tab });
    render(true); refocus(); // Cursor bleibt im Feld → gleich das Nächste eintippen
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(inp.value); });
  const addBtn = $('[data-addi]', p);
  addBtn.addEventListener('pointerdown', (e) => e.preventDefault()); // Knopf nimmt dem Feld nicht den Fokus
  addBtn.addEventListener('click', () => add(inp.value));
  $$('[data-sg]', p).forEach((b) => b.addEventListener('click', () => add(b.dataset.sg)));
  const amazon = (q) => openQuick({ name: 'Amazon', type: 'url', target: q ? `https://www.amazon.de/s?k=${encodeURIComponent(q)}` : 'https://www.amazon.de' });
  $('[data-amz]', p).addEventListener('click', () => amazon(''));
  $('[data-shopqr]', p).addEventListener('click', () => shopQr());
  $('[data-mic]', p)?.addEventListener('click', () => voiceListen());
  // Tabs
  $$('[data-tab]', p).forEach((b) => {
    const l = ls.find((x) => x.id === b.dataset.tab);
    hold(b, 550, () => actionSheet(l.name, 'Liste', [
      ['Umbenennen', 'edit', () => askName('Liste umbenennen', l.name, async (name) => { await shopOp({ op: 'listRename', id: l.id, name }); render(true); })],
      ...(ls.length > 1 ? [['Liste löschen', 'trash', async () => { await shopOp({ op: 'listRemove', id: l.id }); toast(`„${l.name}“ gelöscht`); render(true); }]] : [])
    ]), () => { S.shopTab = l.id; render(true); });
  });
  $('[data-tabadd]', p).addEventListener('click', () => askName('Neue Liste', '', async (name) => { const id = uid(); await shopOp({ op: 'listAdd', id, name }); S.shopTab = id; render(true); }));
  $$('[data-it]', p).forEach((b) => {
    const it = all.find((i) => i.id === b.dataset.it);
    const toggle = async () => { await shopOp({ op: 'set', id: it.id, done: !it.done }); render(true); };
    hold(b, 550, () => actionSheet(it.text, '', [
      ['Bei Amazon suchen', 'cart', () => amazon(it.text)],
      [it.done ? 'Wieder offen' : 'Erledigt', 'check', toggle],
      ...ls.filter((l) => l.id !== tab).map((l) => [`Nach „${l.name}“ verschieben`, 'fwd', async () => { await shopOp([{ op: 'remove', id: it.id }, { op: 'add', id: uid(), text: it.text, list: l.id }]); render(true); }]),
      ['Entfernen', 'trash', async () => { await shopOp({ op: 'remove', id: it.id }); render(true); }]
    ]), toggle);
  });
  const clr = $('[data-clr]', p);
  clr && hold(clr, 900, async () => { await shopOp({ op: 'clear', list: tab }); toast('Erledigte gelöscht'); render(true); }, () => toast('Gedrückt halten zum Löschen'));
};

// ---------- Kalender ----------
RENDER.kalender = (p) => {
  if (!calConnected()) {
    p.innerHTML = `<h1>Kalender</h1><div class="card"><p>Noch kein Kalender verbunden.</p>
      <p class="muted">Unter „Mehr“ → Kalender meldest du dich mit deinem Google-Konto an (nur Lesezugriff, nichts wird öffentlich).</p>
      <button class="btn" data-goto>Zu „Mehr“</button></div>`;
    $('[data-goto]', p).addEventListener('click', () => go('mehr'));
    return;
  }
  const groups = new Map();
  for (const e of S.events.filter((x) => x.end > Date.now())) {
    const k = Math.max(dayStart(e.start), dayStart(Date.now()));
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  p.innerHTML = `<div class="row"><h1 class="grow">Kalender</h1>${S.calErr ? `<span class="muted" style="font-size:15px">${esc(S.calErr)}</span>` : ''}<button class="ibtn" data-rl>${ICON('reload')}</button></div>
    <div class="days">${[...groups.entries()].map(([k, evs]) => `<div class="card"><h2>${dayLabel(k)}</h2>${evs.map((e) => `<div class="ev"><span class="tm">${dayStart(e.start) < k ? 'läuft' : evTime(e)}</span><span class="grow"><span>${esc(e.title)}</span>${e.location ? `<div class="dim ell" style="font-size:14px">${esc(e.location)}</div>` : ''}</span></div>`).join('')}</div>`).join('') || '<div class="card muted">Keine Termine in den nächsten 7 Tagen</div>'}</div>`;
  $('[data-rl]', p).addEventListener('click', () => { toast('Lade Termine …'); pollCal(); });
};

// ---------- Wecker ----------
RENDER.wecker = (p) => {
  const a = alarmCfg();
  const nx = nextAlarm();
  p.innerHTML = `<div class="row"><h1 class="grow">Wecker</h1><span class="muted">${nx ? 'Nächster: ' + nx.toLocaleDateString('de-DE', { weekday: 'long' }) + ' ' + fmtTime(nx) : 'aus'}</span><button class="toggle ${a.enabled ? 'on' : ''}" data-en style="margin-left:16px"></button></div>
    <div class="wdays">${DAYS.map(([k, n]) => `<button class="card wday ${a.days[k] ? '' : 'offd'}" data-d="${k}"><div class="d">${n}</div><div class="t">${a.days[k] || 'aus'}</div></button>`).join('')}</div>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--gap);margin-top:var(--gap)">
      <div class="card"><h2>Sonnenaufgang vorher</h2><div class="chips">${[10, 15, 20, 25, 30].map((m) => `<button class="btn small ${a.sunriseMin === m ? 'on' : ''}" data-sr="${m}">${m} min</button>`).join('')}</div>
        <p class="muted" style="font-size:15px;margin:14px 0 0">Alle WLED-Leisten werden langsam heller: erst tiefrot, dann warm, am Ende hell. Das Surface sollte dafür eingeschaltet bleiben (normaler Wandbetrieb).</p>
        <button class="btn small" data-test style="margin-top:14px">Test: 1-Minuten-Sonnenaufgang</button></div>
      <div class="card"><div class="row"><h2 class="grow" style="margin:0">Musik zum Wecken</h2><button class="toggle ${a.music ? 'on' : ''}" data-mu></button></div>
        <div style="margin-top:14px;${a.music ? '' : 'opacity:.4;pointer-events:none'}">
          <div class="chips">${S.rooms.map((r) => `<button class="btn small ${a.musicRoom === r.uuid ? 'on' : ''}" data-mr="${r.uuid}">${esc(r.name)}</button>`).join('') || '<span class="empty">Sonos wird gesucht …</span>'}</div>
          <button class="btn small" data-mf style="margin-top:12px;width:100%;justify-content:flex-start">${ICON('music', 22)} ${esc(a.musicFav || 'Favorit wählen')}</button>
          <div class="rng" style="margin-top:8px"><span class="lbl">Endlautstärke</span><input type="range" min="3" max="40" value="${a.musicVol}" data-mv><span class="val">${a.musicVol}</span></div>
        </div></div>
    </div>`;
  const set = (patch) => { save('alarm', { ...alarmCfg(), ...patch }); render(true); };
  $('[data-en]', p).addEventListener('click', () => set({ enabled: !a.enabled }));
  $('[data-mu]', p).addEventListener('click', () => set({ music: !a.music }));
  $$('[data-sr]', p).forEach((b) => b.addEventListener('click', () => set({ sunriseMin: +b.dataset.sr })));
  $$('[data-mr]', p).forEach((b) => b.addEventListener('click', () => set({ musicRoom: b.dataset.mr })));
  const mv = $('[data-mv]', p);
  mv.addEventListener('input', () => { mv.nextElementSibling.textContent = mv.value; });
  mv.addEventListener('change', () => set({ musicVol: +mv.value }));
  $('[data-test]', p).addEventListener('click', () => { if (S.sunrise) S.sunrise.stop(); toast('Test läuft – 1 Minute'); runSunrise(60000, alarmCfg()); });
  $('[data-mf]', p).addEventListener('click', () => {
    modal(`<h1>Favorit zum Wecken</h1><div class="tiles" style="max-height:60vh;overflow-y:auto">${S.favs.map((f, i) => `<button class="fav" data-pf="${i}"><div class="cv" style="${f.art ? `background-image:url('${f.art}')` : ''}">${f.art ? '' : ICON('music', 26)}</div><div class="ft ell">${esc(f.title)}</div></button>`).join('')}</div>`,
      (c) => $$('[data-pf]', c).forEach((b) => b.addEventListener('click', () => { closeModal(); set({ musicFav: S.favs[+b.dataset.pf].title }); })));
  });
  $$('[data-d]', p).forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.d, name = DAYS.find((d) => d[0] === k)[1];
    timePicker(`Wecker ${name}`, a.days[k] || '06:30', (val, extra, cur) => {
      const days = { ...alarmCfg().days };
      if (val) days[k] = val;
      else if (extra === 'off') days[k] = null;
      else if (extra === 'wk') ['1', '2', '3', '4', '5'].forEach((d) => { days[d] = cur; });
      else if (extra === 'we') ['6', '0'].forEach((d) => { days[d] = cur; });
      set({ days, enabled: true });
    }, [['An diesem Tag aus', 'off'], ['Für Mo–Fr', 'wk'], ['Für Sa+So', 'we']]);
  }));
};

// ---------- Mehr / Einstellungen ----------
// ---------- Updates (GitHub phlpjo/WallDash) ----------
S.upd = {};
function updText(u) {
  switch (u.status) {
    case 'checking': return 'Suche nach Updates …';
    case 'uptodate': return 'Aktuell – keine neuere Version.';
    case 'available': return `Version ${u.latest} verfügbar.`;
    case 'noasset': return `Version ${u.latest} gefunden, aber ohne Windows-Zip.`;
    case 'downloading': return `Lade Version ${u.latest} … ${u.progress || 0} %`;
    case 'extracting': return 'Entpacke Update …';
    case 'ready': return `Version ${u.ready?.version || u.latest} ist bereit.${S.st.autoUpdate !== false ? ' Wird nachts im Ruhemodus installiert.' : ''}`;
    case 'error': return 'Fehler: ' + (u.error || 'unbekannt');
    default: return u.checkedAt ? '' : 'Noch nicht gesucht.';
  }
}
function updCard() {
  const u = S.upd;
  const btn = u.status === 'ready' ? `<button class="btn small on" data-updi>${ICON('reload', 20)} Jetzt installieren &amp; neu starten</button>`
    : u.status === 'available' ? `<button class="btn small on" data-updd>Herunterladen</button>`
    : `<button class="btn small" data-updc ${['checking', 'downloading', 'extracting'].includes(u.status) ? 'disabled' : ''}>Jetzt suchen</button>`;
  return `<div class="card"><div class="row"><h2 class="grow">Updates</h2><span class="muted" style="font-size:14px;margin-right:10px">automatisch</span><button class="toggle ${S.st.autoUpdate !== false ? 'on' : ''}" data-updauto></button></div>
    <p class="muted" style="font-size:14px;margin-top:-4px">Installiert: ${esc(S.version || '')} · Quelle: github.com/phlpjo/WallDash</p>
    <div class="row" style="margin-top:6px"><div class="grow" style="font-size:15px" data-updtxt>${esc(updText(u))}</div>${btn}</div>
    ${u.checkedAt ? `<div class="dim" style="font-size:13px;margin-top:6px">Zuletzt gesucht: ${new Date(u.checkedAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>` : ''}</div>`;
}
function bindUpd(p) {
  $('[data-updauto]', p)?.addEventListener('click', () => { save('autoUpdate', S.st.autoUpdate === false); render(true); });
  $('[data-updc]', p)?.addEventListener('click', () => call('upd:check').catch((e) => toast(e.message)));
  $('[data-updd]', p)?.addEventListener('click', () => call('upd:download').catch((e) => toast('Update: ' + e.message)));
  $('[data-updi]', p)?.addEventListener('click', async () => {
    actionSheet('Update installieren?', `WandDash startet gleich mit Version ${S.upd.ready?.version || ''} neu.`, [
      ['Installieren & neu starten', 'reload', () => call('upd:install').catch((e) => toast('Update: ' + e.message))]
    ]);
  });
}
function onUpd(st) {
  const prev = S.upd.status; S.upd = st || {};
  if (S.tab === 'mehr') { const t = $('[data-updtxt]'); if (t && prev === S.upd.status) t.textContent = updText(S.upd); else render(true); }
  if (prev !== 'ready' && S.upd.status === 'ready' && S.st.autoUpdate === false) toast(`Update ${S.upd.ready?.version} bereit – unter „Mehr“ installieren`);
}
// Schoner regelmäßig neu bewerten: Pause von außen, neue Bilder im Ordner, Musik beendet …
setInterval(() => { if (S.idle) saverTick(); }, 3000);
// automatisch: nachts im Ruhemodus installieren, wenn nichts läuft
setInterval(() => {
  const h = new Date().getHours();
  if (S.upd.status === 'ready' && S.st.autoUpdate !== false && S.idle && h >= 3 && h < 5 && !S.rooms.some((r) => isPlaying(r.uuid))) call('upd:install').catch(() => {});
}, 60000);

RENDER.mehr = (p) => {
  const br = { auto: true, manual: 70, min: 8, max: 100, idleMax: 25, ...(S.st.brightness || {}) };
  const scenes = S.st.scenes || [];
  const quick = S.st.quick || [];
  const cals = S.st.calendars || [];
  const wx = S.st.weather || { name: 'Nideggen', lat: 50.6897, lon: 6.4836 };
  p.innerHTML = `<div class="row"><h1 class="grow">Mehr</h1><span class="dim" style="font-size:14px">WandDash ${S.version || ''} · Strg+Shift+Q beendet</span></div><div class="set">
    <div class="col">
      <div class="card"><h2>Szenen</h2><p class="muted" style="font-size:14px;margin-top:-4px">Auf der Startseite: Tippen = abrufen, gedrückt halten = aktuellen Zustand speichern.</p>
        ${scenes.map((s) => `<div class="line"><input class="fld" value="${esc(s.name)}" data-sn="${s.id}"><span class="dim" style="font-size:13px;width:70px">${s.data ? 'gespeichert' : 'leer'}</span><button class="ibtn" data-sx="${s.id}" title="löschen">${ICON('trash', 22)}</button></div>`).join('')}
        <button class="btn small" data-sa>${ICON('plus', 20)} Szene</button></div>
      <div class="card"><h2>Schnellaufrufe</h2><p class="muted" style="font-size:14px;margin-top:-4px">Webseite (öffnet im Dashboard) oder Programmpfad (z. B. C:\\Programme\\…\\app.exe)</p>
        ${quick.map((q) => `<div class="line"><input class="fld" style="width:34%" value="${esc(q.name)}" data-qn="${q.id}" placeholder="Name"><input class="fld" value="${esc(q.target)}" data-qt2="${q.id}" placeholder="https://… oder C:\\…"><button class="ibtn" data-qd="${q.id}">${ICON('trash', 22)}</button></div>`).join('')}
        <button class="btn small" data-qa>${ICON('plus', 20)} Schnellaufruf</button></div>
      ${updCard()}
      <div class="card"><div class="row"><h2 class="grow">Sprachsteuerung</h2></div>
        <p class="muted" style="font-size:14px;margin-top:-4px">Läuft komplett auf dem Tablet, ohne Internet (Modell einmalig ca. 45 MB). Mikro-Knopf auf der Startseite und bei Einkauf. Beispiele: „Kartoffeln und Milch auf die Einkaufsliste“, „Zahnpasta auf die Drogerieliste“, „Licht aus“, „Sofa an“, „nächstes Lied“, „lauter“, „Timer fünf Minuten“, „Szene Kino“, „alles aus“.</p>
        <div class="row" style="margin-top:6px"><div class="grow">Immer zuhören<div class="muted" style="font-size:14px">Befehl mit „Computer …“ beginnen, z. B. „Computer, Licht an“. Braucht etwas Rechenleistung.</div></div><button class="toggle ${S.st.voiceAlways ? 'on' : ''}" data-valw></button></div>
        <div class="row" style="margin-top:10px"><div class="grow muted" style="font-size:14px" data-vst>…</div><button class="btn small" data-vtest>${ICON('mic', 20)} Ausprobieren</button></div></div>
      <div class="card"><div class="row"><h2 class="grow">Tageszitat</h2><button class="toggle ${S.st.quoteOn === false ? '' : 'on'}" data-qon></button></div>
        <p class="muted" style="font-size:14px;margin-top:-4px">Eins pro Zeile, Autor mit Gedankenstrich: <i>Zitat — Name</i>. Jeden Tag ein anderes, auf Startseite und Ruhebildschirm.</p>
        <textarea class="fld qarea" data-qlist rows="7" placeholder="Zitat — Autor">${esc(quoteList().join('\n'))}</textarea>
        <div class="row" style="margin-top:10px"><div class="grow muted ell" style="font-size:14px" data-qprev>Heute: ${esc(dailyQuote()?.text || '–')}</div><button class="btn small" data-qnext>Anderes heute</button></div></div>
      <div class="card"><h2>Bildschirmschoner (Bilder)</h2>
        <div class="dim ell" style="font-size:14px">${esc(S.saverDir || '')}</div>
        <div class="muted" style="font-size:14px;margin:4px 0 10px">${(S.saverImgs || []).length} Bilder</div>
        <div class="row"><button class="btn small grow" data-svpick>Ordner wählen</button><button class="btn small grow" data-svopen>Ordner öffnen</button><button class="ibtn" data-svre>${ICON('reload', 22)}</button></div>
        <div style="margin-top:12px">Bildwechsel alle</div>
        <div class="chips" style="margin-top:8px">${[[10, '10 s'], [20, '20 s'], [45, '45 s'], [120, '2 min']].map(([v, l]) => `<button class="btn small ${saverCfg().interval === v ? 'on' : ''}" data-svi="${v}">${l}</button>`).join('')}</div>
        <div class="row" style="margin-top:14px"><div class="grow">Anwesenheit per Kamera<div class="muted" style="font-size:14px">Bewegung → Bilder · niemand da → schwarz. Die Kamera-LED leuchtet im Ruhemodus.</div></div><button class="toggle ${saverCfg().presence ? 'on' : ''}" data-svp></button></div>
        ${saverCfg().presence ? `<div style="margin-top:10px">Empfindlichkeit</div><div class="chips" style="margin-top:8px">${[[1, 'niedrig'], [2, 'mittel'], [3, 'hoch']].map(([v, l]) => `<button class="btn small ${saverCfg().sens === v ? 'on' : ''}" data-svs="${v}">${l}</button>`).join('')}</div>
          <div style="margin-top:10px">Ohne Bewegung schwarz nach</div><div class="chips" style="margin-top:8px">${[1, 3, 5, 10].map((v) => `<button class="btn small ${saverCfg().holdMin === v ? 'on' : ''}" data-svh="${v}">${v} min</button>`).join('')}</div>`
          : `<div class="row" style="margin-top:12px"><div class="grow">Bilder statt Uhr im Ruhemodus</div><button class="toggle ${saverCfg().always ? 'on' : ''}" data-sva></button></div>`}
      </div>
      <div class="card"><h2>Spotify</h2>
        ${S.spState?.connected ? `
          <div class="row">${ICON('check', 22)}<div class="grow">Verbunden${S.spState.me ? ' als ' + esc(S.spState.me.name) : ''}${S.spState.error ? `<div class="muted" style="font-size:14px">${esc(S.spState.error)}</div>` : ''}</div><button class="btn small" data-splogout>Abmelden (halten)</button></div>
          <div class="muted" style="font-size:14px;margin-top:10px">${S.spState.sonosReady ? 'Wiedergabe direkt über Sonos: bereit.' : 'Tipp: Speichere in der Sonos-App einmal einen beliebigen Spotify-Titel als Favorit. Dann startet WandDash Spotify direkt über Sonos (mit Warteschlange). Ohne Favorit wird Spotify Connect genutzt.'}</div>`
        : `<div class="muted" style="font-size:14px;margin-bottom:10px">Playlists, Lieblingssongs und Suche direkt in WandDash. Braucht Spotify Premium und einmalig einen kostenlosen Entwickler-Zugang.</div>
          <input class="fld" data-spid placeholder="Client-ID" value="${esc(S.spState?.clientId || '')}" style="margin-bottom:10px">
          <div class="row"><button class="btn small" data-sphelp>Anleitung</button><div class="grow"></div><button class="btn small on" data-splogin>Mit Spotify anmelden</button></div>`}
      </div>
      <div class="card"><h2>Kalender</h2>
        ${S.gcal?.connected ? `
          <div class="row" style="margin-bottom:10px">${ICON('check', 22)}<div class="grow">Mit Google verbunden <span class="dim" style="font-size:14px">(nur lesen)</span></div><button class="btn small" data-glogout>Abmelden (halten)</button></div>
          ${(S.gcalCals || []).map((c) => `<div class="row" style="margin-bottom:8px"><span style="width:14px;height:14px;border-radius:50%;background:${esc(c.color || '#888')};flex:none"></span><div class="grow ell">${esc(c.name)}</div><button class="toggle ${(S.gcal.cals || []).includes(c.id) ? 'on' : ''}" data-gc="${esc(c.id)}"></button></div>`).join('') || '<div class="empty">Kalender werden geladen …</div>'}`
        : `<div class="muted" style="font-size:14px;margin-bottom:10px">Mit deinem Google-Konto anmelden – nur Lesezugriff, nichts wird öffentlich. Einmalig brauchst du dafür einen eigenen Zugang aus der Google Cloud (kostenlos, ca. 5 Minuten).</div>
          <input class="fld" data-gid placeholder="Client-ID (…apps.googleusercontent.com)" value="${esc(S.gcal?.clientId || '')}" style="margin-bottom:8px">
          <input class="fld" data-gsec type="password" placeholder="${S.gcal?.hasSecret ? 'Client-Schlüssel gespeichert' : 'Client-Schlüssel'}" style="margin-bottom:10px">
          <div class="row"><button class="btn small" data-ghelp>Anleitung</button><div class="grow"></div><button class="btn small on" data-glogin>Mit Google anmelden</button></div>`}
        <details style="margin-top:14px"><summary class="muted" style="font-size:14px;padding:6px 0">Alternativ: iCal-Link (z. B. andere Kalender)</summary>
          ${(S.st.calendars || []).map((c, i) => `<div class="line"><input class="fld" value="${esc(c)}" data-cl="${i}" placeholder="https://…/basic.ics"><button class="ibtn" data-cd="${i}">${ICON('trash', 22)}</button></div>`).join('')}
          <button class="btn small" data-ca>${ICON('plus', 20)} iCal-Link</button></details>
      </div>
    </div>
    <div class="col">
      <div class="card"><h2>Bildschirm</h2>
        <div class="row" style="margin-bottom:10px"><div class="grow">Automatische Helligkeit<div class="muted" style="font-size:14px">über den Lichtsensor des Surface</div></div><button class="toggle ${br.auto ? 'on' : ''}" data-ba></button></div>
        ${br.auto ? '' : `<div class="rng"><span class="lbl">Helligkeit</span><input type="range" min="1" max="100" value="${br.manual}" data-bk="manual"><span class="val">${br.manual}</span></div>`}
        <div class="rng"><span class="lbl">Minimum</span><input type="range" min="0" max="60" value="${br.min}" data-bk="min"><span class="val">${br.min}</span></div>
        <div class="rng"><span class="lbl">Ruhemodus</span><input type="range" min="0" max="80" value="${br.idleMax}" data-bk="idleMax"><span class="val">${br.idleMax}</span></div>
        <div style="margin-top:10px">Ruhebildschirm nach</div>
        <div class="chips" style="margin-top:8px">${[1, 2, 3, 5, 10, 30].map((m) => `<button class="btn small ${(S.st.idleMin ?? 3) === m ? 'on' : ''}" data-im="${m}">${m} min</button>`).join('')}</div>
        <div style="margin-top:16px">Bildschirm ganz aus (im Ruhemodus) nach</div>
        <div class="chips" style="margin-top:8px">${[[0, 'nie'], [10, '10 min'], [30, '30 min'], [60, '1 Std']].map(([m, l]) => `<button class="btn small ${screenCfg().afterMin === m ? 'on' : ''}" data-so="${m}">${l}</button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><div class="grow">Nachts aus<div class="muted" style="font-size:14px">Antippen weckt ihn wieder</div></div>
          <button class="btn small" data-nf>${screenCfg().from}</button><span class="muted">–</span><button class="btn small" data-nt>${screenCfg().to}</button>
          <button class="toggle ${screenCfg().night ? 'on' : ''}" data-ny></button></div>
        ${S.lux != null ? `<div class="dim" style="font-size:14px;margin-top:10px">Sensor: ${Math.round(S.lux)} lx · Bildschirm ${Math.round(S.curBright)} %</div>` : ''}
      </div>
      <div class="card"><h2>WLED-Leisten</h2>
        ${S.wled.map((w) => `<div class="line"><input class="fld" value="${esc((S.st.wledNames || {})[w.ip] || w.name)}" data-wn="${w.ip}"><span class="dim" style="width:140px;font-size:14px">${w.ip}${w.online ? '' : ' · offline'}</span></div>`).join('') || '<div class="empty">noch keine gefunden</div>'}
        <div class="line"><input class="fld" placeholder="IP manuell, z. B. 192.168.178.50" data-wip><button class="btn small" data-wadd>Hinzufügen</button></div>
        ${(S.st.wledManual || []).length ? `<div class="chips">${S.st.wledManual.map((ip) => `<button class="btn small" data-wrm="${ip}">${ip} ✕</button>`).join('')}</div>` : ''}</div>
      <div class="card"><h2>Wetter-Ort</h2><div class="line"><input class="fld" value="${esc(wx.name)}" data-wx="name" style="width:40%"><input class="fld" value="${wx.lat}" data-wx="lat"><input class="fld" value="${wx.lon}" data-wx="lon"></div></div>
      <div class="card"><h2>YouTube / SoundCloud → Sonos</h2>
        <div class="row" style="flex-wrap:wrap;gap:10px"><div class="grow muted" style="font-size:14px">${S.ytIn ? 'Bei YouTube angemeldet.' : 'Nicht bei YouTube angemeldet – YouTube blockt das Laden sonst oft.'}</div>
          <button class="btn small" data-ytlogin>${S.ytIn ? 'Konto wechseln' : 'Bei YouTube anmelden'}</button><button class="btn small" data-ytimp>cookies.txt</button><button class="btn small" data-fw2>Firewall-Freigabe</button></div></div>
      <div class="card row"><button class="btn small grow" data-win>${S.full === false ? 'Vollbild' : 'Fenstermodus'}</button><button class="btn small grow" data-quit>Beenden (halten)</button></div>
    </div></div>`;

  const onField = (sel, fn) => $$(sel, p).forEach((i) => i.addEventListener('change', () => fn(i)));
  onField('[data-sn]', (i) => save('scenes', (S.st.scenes || []).map((s) => (s.id === i.dataset.sn ? { ...s, name: i.value.trim() || s.name } : s))));
  $$('[data-sx]', p).forEach((b) => hold(b, 700, () => { save('scenes', (S.st.scenes || []).filter((s) => s.id !== b.dataset.sx)); toast('Szene gelöscht'); render(true); }, () => toast('Gedrückt halten zum Löschen')));
  $('[data-qon]', p)?.addEventListener('click', () => { save('quoteOn', S.st.quoteOn === false); render(true); });
  $('[data-qlist]', p)?.addEventListener('change', (e) => { save('quotes', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean)); toast(`${quoteList().length} Zitate gespeichert`); render(true); });
  bindUpd(p);
  $('[data-valw]', p)?.addEventListener('click', () => { save('voiceAlways', !S.st.voiceAlways); voiceAlwaysApply(); render(true); });
  $('[data-vtest]', p)?.addEventListener('click', () => voiceListen());
  call('voice:state').then((v) => { const e = $('[data-vst]', p); if (e) e.textContent = v.status === 'ready' ? 'Sprachmodell geladen ✓' : v.status === 'downloading' ? `Sprachmodell lädt … ${v.progress || 0} %` : v.status === 'error' ? 'Fehler: ' + v.error : 'Sprachmodell wird beim ersten Sprechen geladen'; }).catch(() => {});
  $('[data-qnext]', p)?.addEventListener('click', () => { save('quoteShift', (S.st.quoteShift || 0) + 1); render(true); });
  $('[data-sa]', p).addEventListener('click', () => {
    if ((S.st.scenes || []).length >= 8) return toast('Maximal 8 Szenen');
    save('scenes', [...(S.st.scenes || []), { id: uid(), name: 'Szene ' + ((S.st.scenes || []).length + 1), data: null }]); render(true);
  });
  onField('[data-qn]', (i) => save('quick', (S.st.quick || []).map((q) => (q.id === i.dataset.qn ? { ...q, name: i.value.trim() } : q))));
  onField('[data-qt2]', (i) => save('quick', (S.st.quick || []).map((q) => (q.id === i.dataset.qt2 ? { ...q, target: i.value.trim(), type: /^[a-z]:\\|^\\\\|\.exe$|\.lnk$/i.test(i.value.trim()) ? 'app' : 'url' } : q))));
  $$('[data-qd]', p).forEach((b) => hold(b, 600, () => { save('quick', (S.st.quick || []).filter((q) => q.id !== b.dataset.qd)); render(true); }, () => toast('Gedrückt halten zum Löschen')));
  $('[data-qa]', p).addEventListener('click', () => { save('quick', [...(S.st.quick || []), { id: uid(), name: 'Neu', type: 'url', target: '' }]); render(true); });
  onField('[data-cl]', (i) => { const c = [...(S.st.calendars || [])]; c[+i.dataset.cl] = i.value.trim(); save('calendars', c.filter(Boolean)); pollCal(); });
  $$('[data-cd]', p).forEach((b) => hold(b, 600, () => { save('calendars', (S.st.calendars || []).filter((_, i) => i !== +b.dataset.cd)); S.events = []; render(true); }, () => toast('Gedrückt halten zum Löschen')));
  $('[data-splogin]', p)?.addEventListener('click', async () => {
    toast('Browser öffnet sich – dort anmelden');
    try { await call('spotify:login', $('[data-spid]', p).value.trim()); await loadSpState(); toast('Spotify verbunden'); S.sp.items = []; }
    catch (e) { toast('Spotify: ' + e.message); }
    render(true);
  });
  $('[data-sphelp]', p)?.addEventListener('click', () => modal(`<h1>Spotify-Zugang anlegen</h1>
    <ol style="line-height:1.65;font-size:16px;padding-left:22px;margin:0">
      <li><b>developer.spotify.com/dashboard</b> öffnen und mit deinem Premium-Konto anmelden</li>
      <li><b>Create app</b> → Name „WandDash“, Beschreibung beliebig</li>
      <li>Redirect URI genau so eintragen und auf „Add“ tippen:<br><b>${esc(S.spState?.redirect || 'http://127.0.0.1:53683/callback')}</b></li>
      <li>Bei „Which API/SDKs“ <b>Web API</b> anhaken → Bedingungen akzeptieren → Save</li>
      <li>In der App unter <b>Settings</b> die <b>Client ID</b> kopieren (ein Secret brauchst du nicht)</li>
      <li>Hier einfügen → „Mit Spotify anmelden“</li>
    </ol>
    <div class="row" style="margin-top:16px"><div class="grow"></div><button class="btn on" data-x>Verstanden</button></div>`, (c) => $('[data-x]', c).addEventListener('click', closeModal)));
  const spo = $('[data-splogout]', p);
  spo && hold(spo, 900, async () => { await call('spotify:logout'); await loadSpState(); render(true); }, () => toast('Gedrückt halten zum Abmelden'));
  $('[data-glogin]', p)?.addEventListener('click', async () => {
    const id = $('[data-gid]', p).value.trim(), sec = $('[data-gsec]', p).value.trim();
    toast('Browser öffnet sich – dort anmelden');
    try { await call('gcal:login', id, sec); await loadGcal(); await pollCal(); toast('Google Kalender verbunden'); }
    catch (e) { toast('Google: ' + e.message); }
    render(true);
  });
  $('[data-ghelp]', p)?.addEventListener('click', () => modal(`<h1>Google-Zugang anlegen</h1>
    <ol style="line-height:1.65;font-size:16px;padding-left:22px;margin:0">
      <li><b>console.cloud.google.com</b> öffnen → oben „Projekt auswählen“ → <b>Neues Projekt</b> „WandDash“</li>
      <li>„APIs &amp; Dienste“ → Bibliothek → <b>Google Calendar API</b> → Aktivieren</li>
      <li>„Google Auth Platform“ / OAuth-Zustimmungsbildschirm: Typ <b>Extern</b>, App-Name „WandDash“, deine E-Mail</li>
      <li>Dort unter <b>Zielgruppe</b> → „App veröffentlichen“ (sonst läuft die Anmeldung nach 7 Tagen ab). Die Warnung „nicht überprüft“ beim Anmelden ist normal → „Erweitert“ → „weiter zu WandDash“.</li>
      <li><b>Clients</b> → Client erstellen → Anwendungstyp <b>Desktop-App</b>.<br><span class="muted">Hast du schon eine „Webanwendung“ angelegt: dort unter „Autorisierte Weiterleitungs-URIs“ genau <b>http://127.0.0.1:53682</b> eintragen und speichern.</span></li>
      <li>Client-ID und Clientschlüssel hier einfügen → „Mit Google anmelden“</li>
    </ol>
    <div class="row" style="margin-top:16px"><div class="grow"></div><button class="btn on" data-x>Verstanden</button></div>`, (c) => $('[data-x]', c).addEventListener('click', closeModal)));
  const lo = $('[data-glogout]', p);
  lo && hold(lo, 900, async () => { await call('gcal:logout'); await loadGcal(); await pollCal(); render(true); }, () => toast('Gedrückt halten zum Abmelden'));
  $$('[data-gc]', p).forEach((b) => b.addEventListener('click', async () => {
    const cur = new Set(S.gcal.cals || []); cur.has(b.dataset.gc) ? cur.delete(b.dataset.gc) : cur.add(b.dataset.gc);
    S.gcal.cals = [...cur]; await call('gcal:select', S.gcal.cals); render(true); pollCal();
  }));
  $('[data-ca]', p).addEventListener('click', () => { modal(`<h1>Kalender hinzufügen</h1><input class="fld" data-nc placeholder="iCal-Link einfügen"><div class="row" style="margin-top:14px"><div class="grow"></div><button class="btn on wide" data-ok>Speichern</button></div>`, (c) => {
    $('[data-ok]', c).addEventListener('click', () => { const v = $('[data-nc]', c).value.trim(); if (v) { save('calendars', [...(S.st.calendars || []), v]); pollCal(); } closeModal(); render(true); });
  }); });
  $('[data-ba]', p).addEventListener('click', () => { save('brightness', { ...br, auto: !br.auto }); applyBrightness(); render(true); });
  $$('[data-bk]', p).forEach((i) => {
    i.addEventListener('input', () => { i.nextElementSibling.textContent = i.value; });
    i.addEventListener('change', () => { save('brightness', { ...br, ...(S.st.brightness || {}), [i.dataset.bk]: +i.value }); applyBrightness(); });
  });
  $$('[data-im]', p).forEach((b) => b.addEventListener('click', () => { save('idleMin', +b.dataset.im); render(true); }));
  const sc = (patch) => { save('screenOff', { ...screenCfg(), ...patch }); render(true); };
  const sv = (patch) => { save('saver', { ...saverCfg(), ...patch }); render(true); };
  $('[data-svpick]', p).addEventListener('click', async () => { const d = await call('saver:pick').catch(() => null); if (d) { S.saverDir = d; await loadSaverImgs(); render(true); } });
  $('[data-svopen]', p).addEventListener('click', () => call('saver:open'));
  $('[data-svre]', p).addEventListener('click', async () => { await loadSaverImgs(); toast(`${S.saverImgs.length} Bilder`); render(true); });
  $$('[data-svi]', p).forEach((b) => b.addEventListener('click', () => sv({ interval: +b.dataset.svi })));
  $('[data-svp]', p).addEventListener('click', () => sv({ presence: !saverCfg().presence }));
  $$('[data-svs]', p).forEach((b) => b.addEventListener('click', () => sv({ sens: +b.dataset.svs })));
  $$('[data-svh]', p).forEach((b) => b.addEventListener('click', () => sv({ holdMin: +b.dataset.svh })));
  $('[data-sva]', p)?.addEventListener('click', () => sv({ always: !saverCfg().always }));
  $$('[data-so]', p).forEach((b) => b.addEventListener('click', () => sc({ afterMin: +b.dataset.so })));
  $('[data-ny]', p).addEventListener('click', () => sc({ night: !screenCfg().night }));
  $('[data-nf]', p).addEventListener('click', () => timePicker('Nachts aus ab', screenCfg().from, (v) => v && sc({ from: v })));
  $('[data-nt]', p).addEventListener('click', () => timePicker('Nachts aus bis', screenCfg().to, (v) => v && sc({ to: v })));
  onField('[data-wn]', (i) => { save('wledNames', { ...(S.st.wledNames || {}), [i.dataset.wn]: i.value.trim() }); pollWled(); });
  $('[data-wadd]', p).addEventListener('click', () => { const v = $('[data-wip]', p).value.trim(); if (!/^\d+\.\d+\.\d+\.\d+$/.test(v)) return toast('Bitte eine IP eingeben'); save('wledManual', [...new Set([...(S.st.wledManual || []), v])]); pollWled().then(() => render(true)); });
  $$('[data-wrm]', p).forEach((b) => b.addEventListener('click', () => { save('wledManual', (S.st.wledManual || []).filter((x) => x !== b.dataset.wrm)); S.wled = S.wled.filter((w) => w.ip !== b.dataset.wrm); pollWled().then(() => render(true)); }));
  onField('[data-wx]', () => { save('weather', { name: $('[data-wx=name]', p).value.trim(), lat: parseFloat($('[data-wx=lat]', p).value.replace(',', '.')), lon: parseFloat($('[data-wx=lon]', p).value.replace(',', '.')) }); pollWeather(); });
  $('[data-ytlogin]', p).addEventListener('click', () => openQuick({ name: 'YouTube-Anmeldung', type: 'url', target: 'https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://www.youtube.com/') }));
  $('[data-ytimp]', p).addEventListener('click', async () => { if (await call('yt:importCookies').catch(() => false)) toast('cookies.txt importiert'); });
  $('[data-fw2]', p).addEventListener('click', async () => { try { await call('stream:firewall'); toast('Freigabe eingerichtet'); } catch (e) { toast('Firewall: ' + e.message); } });
  $('[data-win]', p).addEventListener('click', async () => { S.full = await call('app:toggleFull').catch(() => S.full); render(true); });
  hold($('[data-quit]', p), 1200, () => call('app:quit'), () => toast('Gedrückt halten zum Beenden'));
};


// ---------- Bildschirmschoner mit Bildern + Anwesenheit (Kamera) ----------
const saverCfg = () => ({ interval: 20, presence: false, sens: 2, holdMin: 3, always: true, ...(S.st.saver || {}) });
let svLayer = 0, svIv = null, svLoaded = 0;
async function loadSaverImgs() {
  try {
    const l = (await call('saver:list')) || [];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    S.saverImgs = l; svLoaded = Date.now();
  } catch (_) { S.saverImgs = []; }
}
function nextImg() {
  const imgs = S.saverImgs || []; if (!imgs.length) return;
  const im = imgs[(S.saverIdx = ((S.saverIdx || 0) + 1) % imgs.length)];
  const pre = new Image();
  pre.onload = () => {
    const els = $$('#saver .sv-img'), nx = els[svLayer ^ 1], cur = els[svLayer];
    nx.style.backgroundImage = `url("${im.url}")`;
    nx.classList.remove('kb'); void nx.offsetWidth; nx.style.setProperty('--kb', (saverCfg().interval + 3) + 's');
    nx.classList.add('kb', 'vis'); cur.classList.remove('vis');
    svLayer ^= 1;
  };
  pre.onerror = () => setTimeout(nextImg, 200);
  pre.src = im.url;
}
function updateSaverInfo() {
  if (!S.saver) return;
  const wx = weatherNow();
  const pl = S.rooms.map((r) => S.status[r.uuid]).find((x) => x && x.state === 'PLAYING' && !x.tv);
  const t = (S.st.timers || [])[0];
  $('#saver .sv-info').innerHTML = `<div class="t" data-clock>${fmtTime()}</div><div class="d" data-date>${fmtDate()}</div>
    <div class="ln">${wx ? `<span class="row" style="gap:8px">${ICON(wx.ic, 24)} ${wx.t}° · ${wx.tx}</span>` : ''}</div>
    ${pl && S.saver !== 'cover' ? `<div class="ln row" style="gap:8px">${ICON('music', 20)} <span class="ell">${esc(pl.title)}${pl.artist ? ' · ' + esc(pl.artist) : ''}</span></div>` : ''}
    ${t ? `<div class="ln row" style="gap:8px">${ICON('timer', 20)} <span data-tleft="${t.id}">${fmtLeft(t.end - Date.now())}</span></div>` : ''}`;
  const q = $('#saver .sv-quote'); if (q) q.innerHTML = S.saver === 'cover' ? quoteHtml('cquote') : '';
}
function playingNow() {
  let u = isPlaying(S.room) ? S.room : S.rooms.find((r) => isPlaying(r.uuid))?.uuid;
  // Titelwechsel: Sonos ist kurz „TRANSITIONING“/pausiert → nicht gleich zurück zum normalen Schoner
  if (u) S.lastPl = { u, at: Date.now() };
  else if (S.lastPl && Date.now() - S.lastPl.at < 12000 && Date.now() - (S.userPause || 0) > 15000) {
    // nur echte Übergänge überbrücken – Pause zeigt keinen Titel mehr
    const st = S.status[S.lastPl.u]?.state;
    if (st === 'TRANSITIONING' || (st === 'PAUSED_PLAYBACK' && Date.now() - S.lastPl.at < 4000)) u = S.lastPl.u;
  }
  if (!u) return null;
  const st = S.status[u] || {};
  return { ...st, room: roomName(u), artData: st.art ? S.art.get(st.art) : '' };
}
let cvKey = null;
function renderCover() {
  if (S.saver !== 'cover') return;
  const pl = playingNow(); if (!pl) return;
  const box = $('#saver .sv-cover');
  let cur = $('.cv-layer.cur', box);
  const tkey = (pl.title || pl.station || '') + '|' + (pl.artist || '');
  // neuer Titel, Cover noch nicht geladen → kurz das alte stehen lassen statt erst Platzhalter, dann Cover
  if (cur && cur.dataset.t !== tkey && pl.art && !pl.artData) {
    if (!S.cvWait || S.cvWait.k !== tkey) { S.cvWait = { k: tkey, at: Date.now() }; setTimeout(renderCover, 2600); }
    if (Date.now() - S.cvWait.at < 2500) return;
  }
  const key = tkey + '|' + (pl.artData ? pl.art : '');
  const txt = `<div class="rm">${esc(pl.room)}</div><div class="ti">${esc(pl.title || pl.station || '')}</div>
    <div class="ar">${esc(pl.artist || '')}</div>${pl.album ? `<div class="al">${esc(pl.album)}</div>` : ''}<div class="cv-lyr"></div>`;
  if (cur && cur.dataset.k === key) { const rm = $('.rm', cur); if (rm && rm.textContent !== pl.room) rm.textContent = pl.room; return; }
  // neue Ebene einblenden, alte ausblenden
  const lay = document.createElement('div');
  lay.className = 'cv-layer cur'; lay.dataset.k = key; lay.dataset.t = tkey;
  lay.innerHTML = `<div class="cv-bg" style="background-image:${pl.artData ? `url('${pl.artData}')` : 'none'}"></div>
    <div class="cv-main"><div class="cv-art" style="background-image:${pl.artData ? `url('${pl.artData}')` : 'none'}">${pl.artData ? '' : ICON('music', 90)}</div><div class="cv-txt">${txt}</div></div>`;
  box.appendChild(lay);
  if (cur) { cur.classList.remove('cur'); const old = cur; setTimeout(() => old.remove(), 1500); requestAnimationFrame(() => old.classList.remove('vis')); }
  $$('.cv-layer:not(.cur)', box).forEach((o) => { if (o !== cur) o.remove(); });
  void lay.offsetWidth; lay.classList.add('vis');
  cvKey = key; S.lyrSig = null; tickLyrics();
}
function setSaver(mode) {
  if (mode === S.saver) { if (mode === 'cover') renderCover(); return; }
  clearInterval(svIv);
  const el = $('#saver');
  if (!mode) {
    S.saver = false; el.classList.remove('show', 'covermode');
    $('#saver .sv-cover').innerHTML = '';
    $$('#saver .sv-img').forEach((e) => e.classList.remove('vis'));
    applyBrightness(); return;
  }
  S.saver = mode; cvKey = null; if (mode !== 'cover') $('#saver .sv-cover').innerHTML = '';
  el.classList.add('show'); el.classList.toggle('covermode', mode === 'cover');
  if (mode === 'images') { nextImg(); svIv = setInterval(nextImg, saverCfg().interval * 1000); }
  else { $$('#saver .sv-img').forEach((e) => e.classList.remove('vis')); renderCover(); }
  updateSaverInfo(); applyBrightness();
}
const showSaver = () => setSaver('images');
const hideSaver = () => setSaver(null);
// Was soll der Schoner zeigen? Musik läuft → Cover, sonst Bilder (falls vorhanden)
const saverMode = (allowImages) => (playingNow() ? 'cover' : allowImages && (S.saverImgs || []).length ? 'images' : null);

// Bewegungserkennung: kleines Kamerabild (40×30) vergleichen – nichts wird gespeichert oder gesendet
let cam = null, camIv = null, prevFrame = null, camWarned = false;
async function camStart() {
  if (cam || camStart.busy) return;
  camStart.busy = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 160, height: 120, frameRate: 5, facingMode: 'user' }, audio: false });
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play();
    const c = document.createElement('canvas'); c.width = 40; c.height = 30;
    const x = c.getContext('2d', { willReadFrequently: true });
    cam = { stream }; prevFrame = null;
    camIv = setInterval(() => {
      x.drawImage(v, 0, 0, 40, 30);
      const d = x.getImageData(0, 0, 40, 30).data, g = new Float32Array(1200);
      let sum = 0;
      for (let i = 0; i < 1200; i++) { g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; sum += g[i]; }
      if (prevFrame) {
        const off = (sum - prevFrame.sum) / 1200; // Belichtungswechsel ausgleichen
        const sens = saverCfg().sens, thr = [0, 32, 24, 16][sens], need = [0, 100, 55, 25][sens];
        let n = 0;
        for (let i = 0; i < 1200; i++) if (Math.abs(g[i] - prevFrame.g[i] - off) > thr) n++;
        if (n > need) { S.lastMotion = Date.now(); if (!S.saver || S.off) saverTick(); }
      }
      prevFrame = { g, sum };
    }, 600);
  } catch (e) {
    console.error('Kamera:', e.message);
    if (!camWarned) { camWarned = true; toast('Kamera nicht verfügbar – Windows-Datenschutz → Kamera prüfen'); }
  }
  camStart.busy = false;
}
function camStop() {
  clearInterval(camIv); camIv = null; prevFrame = null;
  if (cam) cam.stream.getTracks().forEach((t) => t.stop());
  cam = null;
}
function saverTick() {
  const c = saverCfg();
  if (!S.idle) { hideSaver(); camStop(); return; }
  if (Date.now() - svLoaded > 60000) loadSaverImgs(); // neue Bilder im Ordner spätestens nach einer Minute
  if (c.presence) {
    camStart();
    const present = Date.now() - Math.max(S.lastMotion || 0, S.lastAct) < c.holdMin * 60000;
    if (present) { setOff(false); setSaver(saverMode(true)); }
    else { hideSaver(); setOff(true); }
  } else {
    camStop();
    setSaver(S.off ? null : saverMode(c.always));
  }
}

// ---------- Ruhebildschirm, Display aus & Helligkeit ----------
const screenCfg = () => ({ afterMin: 30, night: true, from: '23:00', to: '06:00', ...(S.st.screenOff || {}) });
function inWindow(from, to) {
  const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
  const [fh, fm] = from.split(':').map(Number), [th, tm] = to.split(':').map(Number);
  const a = fh * 60 + fm, b = th * 60 + tm;
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
async function idleGlow(artUrl) {
  const data = artUrl && S.art.get(artUrl);
  if (!data || S.glowArt === artUrl) return;
  S.glowArt = artUrl;
  const rgb = await dominantColor(data);
  S.glow = rgb ? `rgb(${rgb.map(Math.round).join(',')})` : null;
  $('#idle')?.style.setProperty('--glow', S.glow || 'transparent');
}
function updateIdle() {
  if (!S.idle) return;
  const wx = weatherNow();
  const d = S.weather?.daily;
  const pl = S.rooms.map((r) => S.status[r.uuid] && { ...S.status[r.uuid], room: r.name }).find((s) => s && s.state === 'PLAYING' && !s.tv);
  const plArt = pl?.art && S.art.get(pl.art);
  const evs = S.events.filter((e) => e.end > Date.now() && dayStart(e.start) <= dayStart(Date.now()) + 86400000).slice(0, 3);
  const ts = (S.st.timers || []).slice(0, 2);
  const nx = nextAlarm();
  idleGlow(pl?.art);
  if (!pl) { S.glowArt = null; $('#idle').style.setProperty('--glow', 'transparent'); }
  $('#idle').innerHTML = `<div class="idle-glow"></div>
    <div class="idle-l">
      <div class="clock" data-clock>${fmtTime()}</div>
      <div class="date" data-date>${fmtDate()}</div>
      ${quoteHtml('iquote')}
      ${nx && nx - Date.now() < 18 * 3600000 ? `<div class="muted row" style="gap:10px;margin-top:26px;font-size:20px">${ICON('alarm', 24)} Wecker ${fmtTime(nx)}</div>` : ''}
    </div>
    <div class="idle-r">
      ${wx ? `<div class="icard"><div class="row" style="gap:18px">${ICON(wx.ic, 58)}<div class="grow"><div style="font-size:46px;font-weight:200;line-height:1">${wx.t}°</div><div class="muted">${wx.tx} · gefühlt ${wx.f}°</div></div></div>
        ${d ? `<div class="row" style="justify-content:space-between;margin-top:14px">${d.time.slice(1, 4).map((t, i) => `<div style="text-align:center" class="muted">${new Date(t).toLocaleDateString('de-DE', { weekday: 'short' })}<div style="display:flex;justify-content:center;margin:4px 0">${ICON(WX(d.weather_code[i + 1])[0], 24)}</div><span style="color:var(--t1)">${Math.round(d.temperature_2m_max[i + 1])}°</span> ${Math.round(d.temperature_2m_min[i + 1])}°</div>`).join('')}</div>` : ''}</div>` : ''}
      ${pl ? `<div class="icard row" style="gap:16px"><div class="cover" style="width:110px;height:110px;${plArt ? `background-image:url('${plArt}')` : ''}">${plArt ? '' : ICON('music', 34)}</div>
        <div class="grow" style="min-width:0"><div class="dim" style="font-size:13px;letter-spacing:.1em;text-transform:uppercase">${esc(pl.room)}</div><div class="ell" style="font-size:21px;margin-top:4px">${esc(pl.title)}</div><div class="muted ell">${esc(pl.artist || pl.station || '')}</div></div></div>` : ''}
      ${evs.length ? `<div class="icard">${evs.map((e) => `<div class="ev"><span class="tm">${dayStart(e.start) > dayStart(Date.now()) ? 'morgen' : evTime(e)}</span><span class="ell">${esc(e.title)}</span></div>`).join('')}</div>` : ''}
      ${ts.length ? `<div class="icard">${ts.map((t) => `<div class="row" style="justify-content:space-between"><span class="muted row" style="gap:8px">${ICON('timer', 20)} ${esc(t.label)}</span><span style="font-size:30px;font-weight:300;font-variant-numeric:tabular-nums" data-tleft="${t.id}">${fmtLeft(t.end - Date.now())}</span></div>`).join('')}</div>` : ''}
    </div>`;
}
// Standby: Lautstärke + Wiedergabe unten rechts, ohne den Bildschirm aufzuwecken
function sbRoom() { return S.rooms.find((r) => isPlaying(r.uuid) && r.coordinator === r.uuid)?.uuid || S.room; }
function renderSbctl() {
  const el = $('#sbctl'); if (!el) return;
  const show = S.idle && !S.off && S.rooms.length > 0;
  el.classList.toggle('show', show);
  if (!show) return;
  const u = sbRoom(), pl = isPlaying(u);
  if (el.dataset.ready === '1') { // nur aktualisieren – Regler nicht unter dem Finger neu bauen
    const b = $('[data-sbt=toggle]', el); if (b.dataset.pl !== String(pl)) { b.dataset.pl = String(pl); b.innerHTML = ICON(pl ? 'pause' : 'play', 30); }
    const r = $('[data-sbv]', el); if (!S.dragging && document.activeElement !== r) { r.value = masterVal(); r.nextElementSibling.textContent = masterVal() + ' %'; }
    return;
  }
  el.dataset.ready = '1';
  el.innerHTML = `<button class="ibtn" data-sbt="prev">${ICON('prev', 24)}</button>
    <button class="ibtn big" data-sbt="toggle" data-pl="${pl}">${ICON(pl ? 'pause' : 'play', 30)}</button>
    <button class="ibtn" data-sbt="next">${ICON('next', 24)}</button>
    <div class="rng">${ICON('vol', 22)}<input type="range" min="0" max="100" value="${masterVal()}" data-sbv><span class="val">${masterVal()} %</span></div>`;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); S.lastAct = Date.now(); });
  $$('[data-sbt]', el).forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    const u2 = sbRoom(), a = b.dataset.sbt === 'toggle' ? (isPlaying(u2) ? 'pause' : 'play') : b.dataset.sbt;
    if (a === 'pause' || a === 'play') { if (S.status[u2]) S.status[u2].state = a === 'pause' ? 'PAUSED_PLAYBACK' : 'PLAYING'; renderSbctl(); }
    sonos('sonos:transport', u2, a);
  }));
  bindMaster($('[data-sbv]', el));
}
function goIdle() {
  if (S.idle || S.browserOpen || $('#alert').classList.contains('show') || $('#modal').classList.contains('show')) return;
  S.idle = true; S.idleSince = Date.now(); document.body.classList.add('idle'); $('#idle').classList.add('show'); updateIdle(); applyBrightness(); renderSbctl();
  saverTick();
  loadSaverImgs().then(() => { if (S.idle) saverTick(); }); // Ordner frisch einlesen
  if (S.tab !== 'home') go('home');
}
function setOff(v) {
  if (S.off === v) return;
  S.off = v; if (v) hideSaver(); $('#idle').classList.toggle('off', v); applyBrightness(); renderSbctl();
}
function checkOff() {
  if (!S.idle || S.off || saverCfg().presence) return; // mit Kamera entscheidet die Anwesenheit
  const c = screenCfg();
  if ((c.afterMin && Date.now() - S.idleSince > c.afterMin * 60000) || (c.night && inWindow(c.from, c.to))) setOff(true);
}
function wake() {
  S.lastAct = Date.now();
  if (S.off) setOff(false);
  hideSaver(); camStop();
  if (!S.idle) return;
  S.idle = false; document.body.classList.remove('idle'); $('#idle').classList.remove('show'); renderSbctl(); applyBrightness(); pollWled(); render(true);
}
document.addEventListener('pointerdown', () => { S.lastAct = Date.now(); }, true);
document.addEventListener('keydown', () => { S.lastAct = Date.now(); }, true);

async function applyBrightness() {
  if (S.off) { S.curBright = 0; call('bright:set', 0).catch(() => {}); return; }
  const br = { auto: true, manual: 70, min: 8, max: 100, idleMax: 25, ...(S.st.brightness || {}) };
  let target = br.manual;
  if (br.auto) {
    try { S.lux = await call('bright:lux'); } catch (_) { S.lux = null; }
    if (S.lux != null) {
      const k = clamp(Math.log10(S.lux + 1) / 3, 0, 1); // 0 lx … 1000 lx
      target = br.min + (br.max - br.min) * k;
    }
  }
  if (S.saver) target = clamp(target, br.idleMax, 60);
  else if (S.idle) target = Math.min(target, br.idleMax);
  target = Math.max(target, br.min);
  S.curBright = S.curBright + (target - S.curBright) * (Math.abs(target - S.curBright) > 25 ? 1 : 0.5);
  call('bright:set', S.curBright).catch(() => {});
}

// ---------- Sterne ----------
function stars() {
  const c = $('#stars'), x = c.getContext('2d');
  let W, H, dpr, list = [];
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr;
    const n = Math.round((innerWidth * innerHeight) / 11000);
    list = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random(), p: Math.random() * 6.28 }));
  };
  resize(); addEventListener('resize', resize);
  let last = 0;
  const frame = (t) => {
    requestAnimationFrame(frame);
    if (t - last < 40 || S.browserOpen) return; // ~25 fps reicht für sanftes Gleiten
    const dt = Math.min(t - last, 100) / 16.7; last = t;
    x.clearRect(0, 0, W, H);
    for (const s of list) {
      const sp = (0.04 + s.z * 0.16) * dpr * dt;
      s.x -= sp; s.y -= sp * 0.28; s.p += 0.012 * dt;
      if (s.x < -2) { s.x = W + 2; s.y = Math.random() * H; }
      if (s.y < -2) { s.y = H + 2; }
      const a = (0.25 + s.z * 0.55) * (0.75 + 0.25 * Math.sin(s.p));
      x.globalAlpha = a; x.fillStyle = '#fff';
      x.beginPath(); x.arc(s.x, s.y, (0.5 + s.z * 1.1) * dpr, 0, 6.283); x.fill();
    }
  };
  requestAnimationFrame(frame);
}

// Im Fenstermodus: kleiner Knopf oben rechts zurück ins Vollbild
function updateFullBtn() {
  let b = $('#fullbtn');
  if (S.full === false) {
    if (!b) {
      b = document.createElement('button'); b.id = 'fullbtn'; b.className = 'btn small';
      b.innerHTML = '⛶ Vollbild';
      b.addEventListener('click', async () => { S.full = await call('app:fullscreen').catch(() => S.full); updateFullBtn(); if (S.tab === 'mehr') render(true); });
      document.body.appendChild(b);
    }
  } else if (b) b.remove();
}

// ---------- Start ----------
(async function init() {
  buildTabs(); initBrowser(); stars();
  $('#p-home').innerHTML = `<div class="clock" data-clock>${fmtTime()}</div><div class="date" data-date>${fmtDate()}</div><div class="muted" style="margin-top:20px">Startet …</div>`;
  await loadStore();
  $('#idle').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wake(); });
  render(true);

  call('app:version').then((v) => { S.version = v; }).catch(() => {});
  call('upd:state').then(onUpd).catch(() => {});
  bridge.on('upd:state', onUpd);
  bridge.on('shop:changed', (d) => {
    S.st.shopping = d.shopping; S.st.shoppingFreq = d.shoppingFreq; if (d.shoppingLists) S.st.shoppingLists = d.shoppingLists;
    if (S.tab !== 'einkauf') return;
    const inp = $('[data-in]'), typing = inp && document.activeElement === inp ? inp.value : null;
    render(true);
    if (typing !== null) { const i = $('[data-in]'); if (i) { i.value = typing; i.focus(); } }
  });
  S.showLyr = !!S.st.showLyr;
  setInterval(refreshLyrPos, 1500);
  await loadGcal();
  loadSpState();
  setInterval(tickLyrics, 400);
  pollWled(); pollWeather(); pollCal();
  await pollRooms(); await pollSonos();
  const playing = S.rooms.find((r) => isPlaying(r.uuid)); if (playing) S.room = playing.uuid;
  render();

  setInterval(tickClock, 1000);
  setInterval(tickTimers, 500);
  setInterval(() => { if (!S.idle) pollWled(); }, 5000);
  setInterval(pollSonos, 3000);
  setInterval(pollRooms, 60000);
  setInterval(() => { S.favs = []; pollRooms(); }, 10 * 60000);
  setInterval(pollWeather, 15 * 60000);
  setInterval(pollCal, 15 * 60000);
  setInterval(checkAlarm, 15000);
  setInterval(applyBrightness, 10000);
  setInterval(() => { if (Date.now() - S.lastAct > (S.st.idleMin ?? 3) * 60000) goIdle(); }, 5000);
  setInterval(() => { if (S.idle) updateIdle(); }, 30000);
  setInterval(checkOff, 15000);
  setInterval(saverTick, 2000);
  setInterval(updateSaverInfo, 30000);
  loadSaverImgs(); call('saver:dir').then((d) => { S.saverDir = d; }).catch(() => {});
  $('#saver').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wake(); });
  pollTv(); setInterval(pollTv, 15000);
  setInterval(pollCast, 8000);
  applyBrightness();
  bridge.on('wled:changed', () => pollWled());
  bridge.on('stream:status', (m) => toast(m));
  // Cover hat sich geändert (Prüfung im Hintergrund) → nachladen
  bridge.on('art:updated', (url, data) => { S.art.set(url, data); if (S.syncedArt === url) S.syncedArt = null; render(); coverSync(); renderCover(); updateIdle(); });
  bridge.on('stream:firewall', () => { if (!$('#modal').classList.contains('show')) firewallHelp(); });
  bridge.on('app:full', (v) => { S.full = v; if (S.tab === 'mehr') render(true); updateFullBtn(); });
  call('app:isFull').then((v) => { S.full = v; updateFullBtn(); }).catch(() => {});
})();
