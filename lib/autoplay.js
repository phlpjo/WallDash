// Autoplay: am Ende der Warteschlange ähnliche, neue Titel anhängen.
// Spotify gibt seine Empfehlungen für neue Apps nicht mehr heraus → Ähnlichkeit über die freie Deezer-API
// (Künstler-Radio + verwandte Künstler), danach jeden Titel bei Spotify suchen.
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)|\[.*?\]|feat\..*$|ft\..*$|- .*remaster.*$/gi, '').replace(/[^a-z0-9]+/g, ' ').trim();
const firstArtist = (s) => String(s || '').split(/,| & | x | feat\.? | ft\.? /i)[0].trim();
const key = (artist, title) => norm(firstArtist(artist)) + '|' + norm(title);

async function dz(path) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch('https://api.deezer.com' + path, { signal: ctl.signal });
    const j = await r.json();
    if (j.error) throw new Error('Deezer: ' + (j.error.message || 'Fehler'));
    return j;
  } finally { clearTimeout(t); }
}
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// seeds: [{ artist, title }] (die letzten Titel), exclude: Set von key()
async function similar(seeds, exclude, n = 10) {
  const artists = [...new Set(seeds.map((s) => firstArtist(s.artist)).filter(Boolean).reverse())].slice(0, 3);
  const seedArtists = new Set(artists.map(norm));
  const pool = [];
  for (const a of artists) {
    try {
      const id = (await dz(`/search/artist?q=${encodeURIComponent(a)}&limit=1`)).data?.[0]?.id;
      if (!id) continue;
      const [radio, rel] = await Promise.all([
        dz(`/artist/${id}/radio?limit=50`).catch(() => ({ data: [] })),
        dz(`/artist/${id}/related?limit=12`).catch(() => ({ data: [] }))
      ]);
      pool.push(...(radio.data || []));
      // ein paar verwandte Künstler mit ihren Top-Titeln → mehr Abwechslung
      for (const r of shuffle(rel.data || []).slice(0, 3)) {
        const top = await dz(`/artist/${r.id}/top?limit=6`).catch(() => ({ data: [] }));
        pool.push(...(top.data || []));
      }
    } catch (_) {}
  }
  const out = [], perArtist = new Map(), seen = new Set(exclude);
  let fromSeed = 0;
  for (const t of shuffle(pool)) {
    const artist = t.artist?.name || '', title = t.title_short || t.title || '';
    const k = key(artist, title), na = norm(artist);
    if (!title || seen.has(k)) continue;
    if ((perArtist.get(na) || 0) >= 2) continue;
    if (seedArtists.has(na)) { if (fromSeed >= 2) continue; fromSeed++; } // „neu und anders“: wenig vom selben Künstler
    seen.add(k); perArtist.set(na, (perArtist.get(na) || 0) + 1);
    out.push({ artist, title });
    if (out.length >= n) break;
  }
  return out;
}

// Deezer-Titel → Spotify-Titel
async function toSpotify(spotify, list) {
  const res = [];
  for (const t of list) {
    try {
      const r = await spotify.search(`track:${t.title} artist:${firstArtist(t.artist)}`);
      const na = norm(firstArtist(t.artist));
      const hit = r.tracks.find((x) => norm(x.sub).includes(na) || na.includes(norm(firstArtist(x.sub)))) || null;
      if (hit) res.push({ src: 'sp', kind: 'track', id: hit.id, uri: hit.uri, title: hit.title, sub: hit.sub, art: hit.art });
    } catch (e) { if (/zu viele/.test(e.message)) break; }
  }
  return res;
}

module.exports = { similar, toSpotify, key };
