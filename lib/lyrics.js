// Synchrone Songtexte über LRCLIB (kostenlos, ohne Konto)
const cache = new Map();
const UA = { 'User-Agent': 'WandDash/1.8 (Wand-Dashboard)' };

const clean = (s) => (s || '')
  .replace(/\s*[-–]\s*(\d{4}\s*)?(Remaster(ed)?|Radio Edit|Single Version|Live|Mono|Stereo|Original Mix|Edit)[^-–]*$/i, '')
  .replace(/\s*[([](feat\.|ft\.|with|Remaster|Live|Radio Edit|Official|Lyric|Audio|Video|HD|4K)[^)\]]*[)\]]/gi, '')
  .trim();

function parse(lrc) {
  const out = [];
  for (const line of (lrc || '').split('\n')) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: +m[1] * 60 + +m[2], text });
  }
  return out.sort((a, b) => a.t - b.t);
}

async function q(path) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch('https://lrclib.net/api' + path, { headers: UA, signal: ctl.signal });
    if (r.status === 404) return null;
    return await r.json();
  } finally { clearTimeout(t); }
}

async function get({ artist, title, album, duration }) {
  if (!artist || !title) return null;
  const key = (artist + '|' + title).toLowerCase();
  if (cache.has(key)) return cache.get(key);
  const a = clean(artist.split(/,|&| x | feat\. /i)[0]), tt = clean(title);
  let hit = null;
  try {
    if (duration > 0) hit = await q('/get?' + new URLSearchParams({ artist_name: a, track_name: tt, album_name: album || '', duration: Math.round(duration) }));
    if (!hit || (!hit.syncedLyrics && !hit.plainLyrics)) {
      const list = (await q('/search?' + new URLSearchParams({ artist_name: a, track_name: tt }))) || [];
      const score = (x) => (x.syncedLyrics ? 0 : 1000) + (duration ? Math.abs((x.duration || 0) - duration) : 0);
      hit = list.filter((x) => x.syncedLyrics || x.plainLyrics).sort((x, y) => score(x) - score(y))[0] || null;
    }
  } catch (_) { return null; } // Netzfehler nicht zwischenspeichern
  const res = hit ? { synced: parse(hit.syncedLyrics), plain: hit.plainLyrics || '', instrumental: !!hit.instrumental } : { synced: [], plain: '', none: true };
  cache.set(key, res);
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  return res;
}

module.exports = { get, parse };
