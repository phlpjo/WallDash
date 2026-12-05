// NAS-Suche: lokaler Index der Sonos-Musikbibliothek (A:TRACKS), fehlertolerante Suche
const fs = require('fs');
const path = require('path');

let file = null;
let idx = { at: 0, tracks: [] };   // gespeichert
let prep = [];                     // aufbereitet für die Suche
let folders = [];                  // [{ path, name, n }]
let building = null;               // laufender Aufbau
let progress = 0;
let browseFn = null;
let log = () => {};

const norm = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const words = (s) => (s ? s.split(' ').filter(Boolean) : []);
const dec = (s) => { try { return decodeURIComponent(s); } catch (_) { return s; } };

function filePath(uri) { const m = String(uri || '').match(/^x-file-cifs:(\/\/.+)$/); return m ? dec(m[1]) : ''; }

function prepare() {
  const fmap = new Map();
  prep = idx.tracks.map((t) => {
    const fp = filePath(t.uri);
    const dir = fp ? fp.slice(0, fp.lastIndexOf('/')) : '';
    const fname = fp ? fp.slice(fp.lastIndexOf('/') + 1).replace(/\.[a-z0-9]{2,4}$/i, '') : '';
    if (dir) {
      const f = fmap.get(dir) || { path: dir, name: dir.slice(dir.lastIndexOf('/') + 1), n: 0, enc: t.uri.match(/^x-file-cifs:(\/\/.+)\/[^/]+$/)?.[1] || '' };
      f.n++; fmap.set(dir, f);
    }
    const F = [[norm(t.title), 3], [norm(t.artist), 2.2], [norm(t.album), 1.6], [norm(fname), 1.4], [norm(dir.split('/').slice(-2).join(' ')), 0.8]];
    return { t, dir, F: F.map(([s, w]) => ({ s, c: s.replace(/ /g, ''), w: words(s), wt: w })) };
  });
  folders = [...fmap.values()].map((f) => { const s = norm(f.name); return { ...f, F: [{ s, c: s.replace(/ /g, ''), w: words(s), wt: 3 }] }; });
}

function init(dir, browse, logger) {
  file = path.join(dir, 'nasindex.json'); browseFn = browse; if (logger) log = logger;
  try { idx = JSON.parse(fs.readFileSync(file, 'utf8')); prepare(); } catch (_) {}
}

async function build() {
  if (building) return building;
  building = (async () => {
    const out = []; let start = 0, total = Infinity;
    try {
      while (start < total) {
        const r = await browseFn('A:TRACKS', start, 500);
        total = r.total; if (!r.items.length) break;
        for (const it of r.items) if (it.uri) out.push({ id: it.id, parent: it.parent, title: it.title, artist: it.artist || '', album: it.album || '', uri: it.uri, art: it.art || '', cls: it.cls });
        start += r.items.length; progress = out.length;
      }
      idx = { at: Date.now(), tracks: out }; prepare();
      try { fs.writeFileSync(file, JSON.stringify(idx)); } catch (_) {}
      log('NAS-Index:', out.length, 'Titel,', folders.length, 'Ordner');
    } catch (e) { log('NAS-Index Fehler:', e.message); }
    finally { building = null; }
  })();
  return building;
}

// Damerau-Levenshtein (begrenzt)
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}
const allow = (n) => (n <= 3 ? 0 : n <= 5 ? 1 : 2);

// Wie gut passt ein Suchwort zu einem Feld? 0 … 1
function tokScore(tok, f) {
  if (!f.s) return 0;
  let best = 0;
  for (const w of f.w) {
    if (w === tok) return 1;
    if (w.startsWith(tok)) best = Math.max(best, 0.88);
    else if (tok.length >= 3 && w.includes(tok)) best = Math.max(best, 0.7);
    const mx = allow(tok.length);
    if (mx && best < 0.6) {
      const dw = dist(tok, w, mx);
      if (dw <= mx) best = Math.max(best, dw === 1 ? 0.6 : 0.45);
      else if (w.length > tok.length) { const dp = dist(tok, w.slice(0, tok.length), mx); if (dp <= mx) best = Math.max(best, dp === 1 ? 0.52 : 0.38); }
    }
  }
  if (best < 0.7 && tok.length >= 4 && f.c.includes(tok)) best = 0.7; // „daftpunk“ ↔ „daft punk“
  return best;
}

function scoreOf(F, toks, phrase) {
  let sum = 0, hits = 0;
  for (const tok of toks) {
    let b = 0;
    for (const f of F) b = Math.max(b, tokScore(tok, f) * f.wt);
    if (b > 0) hits++;
    sum += b;
  }
  if (!hits || hits < Math.ceil(toks.length / 2)) return 0;
  let s = sum / toks.length;
  if (hits < toks.length) s *= 0.4;
  const t = F[0];
  if (phrase.length > 2 && t.s.includes(phrase)) s += t.s.startsWith(phrase) ? 1.2 : 0.7;
  if (phrase.length > 2 && t.s === phrase) s += 0.8;
  return s;
}

function search(q, scope) {
  const phrase = norm(q); const toks = words(phrase);
  const info = { count: idx.tracks.length, building: !!building, progress, at: idx.at };
  if (!toks.length) return { ...info, tracks: [], folders: [] };
  const sc = scope ? dec(scope.replace(/^S:/, '')) : '';
  const inScope = (d) => !sc || d === sc || d.startsWith(sc + '/');
  const tr = [];
  for (const p of prep) {
    if (!inScope(p.dir)) continue;
    const s = scoreOf(p.F, toks, phrase);
    if (s > 0) tr.push([s, p.t]);
  }
  tr.sort((a, b) => b[0] - a[0]);
  const fo = [];
  for (const f of folders) {
    if (!inScope(f.path) || f.path === sc) continue;
    const s = scoreOf(f.F, toks, phrase);
    if (s > 0) fo.push([s, f]);
  }
  fo.sort((a, b) => b[0] - a[0]);
  return {
    ...info,
    tracks: tr.slice(0, 80).map(([s, t]) => ({ ...t, score: Math.round(s * 100) / 100 })),
    folders: fo.slice(0, 8).map(([, f]) => ({ id: 'S:' + f.enc, title: f.name, sub: `${f.n} Titel · ${f.path.split('/').slice(-3, -1).join(' / ')}`, container: true, cls: 'object.container' }))
  };
}

const state = () => ({ count: idx.tracks.length, at: idx.at, building: !!building, progress });
module.exports = { init, build, search, state, _norm: norm };
