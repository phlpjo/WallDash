// Spotify Web API – Anmeldung per PKCE (ohne Client-Secret), Durchsuchen, Spotify Connect
const http = require('http');
const crypto = require('crypto');

const PORT = 53683;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative user-library-read user-read-recently-played user-top-read';
let access = null, accessExp = 0, cfgGet = () => ({}), cfgSet = () => {};

const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function init(get, set) { cfgGet = get; cfgSet = set; }

function login(clientId, openUrl) {
  return new Promise((resolve, reject) => {
    const verifier = b64url(crypto.randomBytes(48));
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
    const state = b64url(crypto.randomBytes(16));
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/callback') { res.writeHead(404); return res.end(); }
      const code = u.searchParams.get('code');
      const ok = code && u.searchParams.get('state') === state;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<html><body style="font-family:sans-serif;background:#000;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh"><h2>${ok ? 'Fertig – du kannst dieses Fenster schließen.' : 'Anmeldung abgebrochen.'}</h2></body></html>`);
      srv.close(); clearTimeout(tm);
      if (!ok) return reject(new Error(u.searchParams.get('error') || 'Anmeldung abgebrochen'));
      try {
        const j = await tokenReq({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier });
        resolve(j.refresh_token);
      } catch (e) { reject(e); }
    });
    const tm = setTimeout(() => { srv.close(); reject(new Error('Zeit abgelaufen')); }, 5 * 60000);
    srv.on('error', (e) => { clearTimeout(tm); reject(new Error(e.code === 'EADDRINUSE' ? `Port ${PORT} belegt – WandDash neu starten` : e.message)); });
    srv.listen(PORT, '127.0.0.1', () => {
      openUrl('https://accounts.spotify.com/authorize?' + new URLSearchParams({
        client_id: clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES,
        code_challenge_method: 'S256', code_challenge: challenge, state
      }));
    });
  });
}

async function tokenReq(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params)
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(j.error === 'invalid_grant' ? 'Spotify-Anmeldung abgelaufen – bitte neu anmelden' : (j.error_description || j.error || 'Spotify-Fehler'));
  access = j.access_token; accessExp = Date.now() + (j.expires_in - 60) * 1000;
  if (j.refresh_token) cfgSet({ refresh: j.refresh_token }); // Spotify tauscht den Schlüssel bei jeder Erneuerung
  return j;
}

async function token() {
  if (access && Date.now() < accessExp) return access;
  const c = cfgGet();
  if (!c.refresh) throw new Error('Spotify nicht verbunden');
  await tokenReq({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.clientId });
  return access;
}

async function api(path, opts = {}) {
  const r = await fetch('https://api.spotify.com/v1' + path, {
    ...opts, headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json', ...(opts.headers || {}) }
  });
  if (r.status === 204 || r.status === 202) return null;
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) {}
  if (!r.ok) {
    if (r.status === 429) throw new Error('Spotify: zu viele Anfragen – kurz warten');
    throw new Error(j?.error?.message || `Spotify-Fehler ${r.status}`);
  }
  return j;
}

const img = (imgs) => { const a = imgs || []; return (a.find((i) => i.width && i.width <= 320 && i.width >= 200) || a[0] || {}).url || ''; };
const mapTrack = (t) => t && t.id ? ({ kind: 'track', id: t.id, uri: t.uri, title: t.name, sub: (t.artists || []).map((a) => a.name).join(', '), album: t.album?.name || '', art: img(t.album?.images), dur: Math.round((t.duration_ms || 0) / 1000) }) : null;
const mapList = (p, kind) => p && p.id ? ({ kind, id: p.id, uri: p.uri, title: p.name, sub: kind === 'album' ? (p.artists || []).map((a) => a.name).join(', ') : (p.owner?.display_name || ''), art: img(p.images), container: true }) : null;

async function me() { const j = await api('/me'); return { name: j.display_name || j.id, id: j.id, product: j.product }; }
async function playlists() {
  const out = [];
  for (let off = 0; off < 200; off += 50) {
    const j = await api(`/me/playlists?limit=50&offset=${off}`);
    out.push(...(j.items || []).map((p) => mapList(p, 'playlist')).filter(Boolean));
    if (!j.next) break;
  }
  return out;
}
async function playlistTracks(id) {
  const j = await api(`/playlists/${id}/items?limit=100`);
  if (!j || !j.items) return null; // fremde Playlist: Titel nicht abrufbar
  return j.items.map((x) => mapTrack(x.item || x.track)).filter(Boolean);
}
async function liked(offset = 0) {
  const j = await api(`/me/tracks?limit=50&offset=${offset}`);
  return { items: (j.items || []).map((x) => mapTrack(x.track)).filter(Boolean), total: j.total || 0 };
}
async function recent() {
  const j = await api('/me/player/recently-played?limit=50');
  const seen = new Set();
  return (j.items || []).map((x) => mapTrack(x.track)).filter((t) => t && !seen.has(t.id) && seen.add(t.id));
}
async function top() {
  const j = await api('/me/top/tracks?limit=50&time_range=short_term');
  return (j.items || []).map(mapTrack).filter(Boolean);
}
async function search(q) {
  const j = await api(`/search?${new URLSearchParams({ q, type: 'track,album,playlist', limit: '10' })}`);
  return {
    tracks: (j.tracks?.items || []).map(mapTrack).filter(Boolean),
    albums: (j.albums?.items || []).map((a) => mapList(a, 'album')).filter(Boolean),
    playlists: (j.playlists?.items || []).map((p) => mapList(p, 'playlist')).filter(Boolean)
  };
}

// Spotify Connect: Sonos-Raum als Gerät suchen und dort abspielen
async function playConnect(roomName, item, following = []) {
  const d = await api('/me/player/devices');
  const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
  const dev = (d.devices || []).find((x) => norm(x.name) === norm(roomName)) || (d.devices || []).find((x) => norm(x.name).includes(norm(roomName)));
  if (!dev) throw new Error(`„${roomName}“ ist in Spotify nicht als Gerät sichtbar`);
  const body = item.kind === 'track' ? { uris: [item.uri, ...following.map((f) => f.uri)].slice(0, 100) } : { context_uri: item.uri };
  await api(`/me/player/play?device_id=${encodeURIComponent(dev.id)}`, { method: 'PUT', body: JSON.stringify(body) });
}

async function trackArt(id) { const t = await api('/tracks/' + id); return ((t?.album?.images) || [])[0]?.url || ''; }
function logout() { access = null; accessExp = 0; }

module.exports = { REDIRECT, init, login, me, playlists, playlistTracks, liked, recent, top, search, playConnect, logout, trackArt };
