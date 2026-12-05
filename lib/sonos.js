// Sonos lokal per UPnP/SOAP – keine Cloud, kein Server
const dgram = require('dgram');
const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  // Sonos liefert XML in XML (stark escaped) – große Ordner haben tausende Entities
  processEntities: { enabled: true, maxTotalExpansions: 50000000, maxExpandedLength: 500000000, maxEntitySize: 10000000, maxEntityCount: 100000 },
  isArray: (n) => ['ZoneGroup', 'ZoneGroupMember', 'item', 'container'].includes(n)
});

const SVC = {
  av: ['/MediaRenderer/AVTransport/Control', 'urn:schemas-upnp-org:service:AVTransport:1'],
  rc: ['/MediaRenderer/RenderingControl/Control', 'urn:schemas-upnp-org:service:RenderingControl:1'],
  cd: ['/MediaServer/ContentDirectory/Control', 'urn:schemas-upnp-org:service:ContentDirectory:1'],
  zt: ['/ZoneGroupTopology/Control', 'urn:schemas-upnp-org:service:ZoneGroupTopology:1']
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const text = (v) => (v == null ? '' : typeof v === 'object' ? (v['#text'] ?? '') : String(v));

let knownIps = new Set();
let queueGen = 0;
let lastFavs = []; // erhöht sich bei jedem neuen Start → Hintergrund-Einreihen bricht ab
let rooms = []; // {uuid, name, ip, coordinator}

async function soap(ip, svc, action, args = {}, timeout = 8000) {
  const [path, urn] = SVC[svc];
  const body = Object.entries(args).map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join('');
  const xml = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${urn}">${body}</u:${action}></s:Body></s:Envelope>`;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(`http://${ip}:1400${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPACTION: `"${urn}#${action}"` },
      body: xml,
      signal: ctl.signal
    });
    const res = await r.text();
    if (!r.ok) {
      const code = res.match(/<errorCode>(\d+)<\/errorCode>/)?.[1];
      throw new Error(`${action} ${r.status}${code ? ' (UPnP ' + code + ')' : ''}`);
    }
    const p = parser.parse(res);
    return p.Envelope?.Body?.[`${action}Response`] || {};
  } finally { clearTimeout(t); }
}

function ssdp(waitMs = 2500) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const ips = new Set();
    const msg = Buffer.from(
      'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: urn:schemas-upnp-org:device:ZonePlayer:1\r\n\r\n'
    );
    sock.on('message', (m, rinfo) => {
      if (/Sonos/i.test(m.toString()) || /ZonePlayer/i.test(m.toString())) ips.add(rinfo.address);
    });
    sock.on('error', () => {});
    sock.bind(() => {
      try { sock.setBroadcast(true); } catch (_) {}
      for (let i = 0; i < 3; i++) setTimeout(() => sock.send(msg, 1900, '239.255.255.250'), i * 300);
    });
    setTimeout(() => { try { sock.close(); } catch (_) {} resolve([...ips]); }, waitMs);
  });
}

// TV-fähige Lautsprecher (HDMI/optisch): Beam, Arc, Ray, Playbar, Playbase, Amp
const TVRX = /beam|arc|ray|playbar|playbase|amp/i;
const models = {};
async function modelOf(ip) {
  models[ip] = models[ip] || '';
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const x = await (await fetch(`http://${ip}:1400/xml/device_description.xml`, { signal: ctl.signal })).text(); clearTimeout(t);
    models[ip] = (x.match(/<modelName>([^<]*)<\/modelName>/) || [])[1] || '';
    const r = rooms.find((q) => q.ip === ip); if (r) { r.model = models[ip]; r.tv = TVRX.test(models[ip]); }
  } catch (_) { delete models[ip]; }
}

async function topology() {
  const tryIps = [...knownIps];
  if (!tryIps.length) (await ssdp()).forEach((ip) => { knownIps.add(ip); tryIps.push(ip); });
  for (const ip of tryIps) {
    try {
      const r = await soap(ip, 'zt', 'GetZoneGroupState');
      const st = parser.parse(text(r.ZoneGroupState));
      const groups = st.ZoneGroupState?.ZoneGroups?.ZoneGroup || st.ZoneGroups?.ZoneGroup || [];
      const out = [];
      for (const g of groups) {
        for (const m of g.ZoneGroupMember || []) {
          if (m.Invisible === '1') continue;
          const mip = (m.Location || '').match(/\/\/([\d.]+):/)?.[1];
          if (!mip) continue;
          knownIps.add(mip);
          out.push({ uuid: m.UUID, name: m.ZoneName, ip: mip, coordinator: g.Coordinator, model: models[mip] || '', tv: TVRX.test(models[mip] || '') });
          if (models[mip] === undefined) modelOf(mip);
        }
      }
      rooms = out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
      return rooms;
    } catch (_) { knownIps.delete(ip); }
  }
  // neu suchen, falls alle bekannten IPs weg sind
  if (tryIps.length) { knownIps.clear(); }
  return rooms;
}

const room = (uuid) => rooms.find((r) => r.uuid === uuid);
const coordOf = (uuid) => { const r = room(uuid); return r && (room(r.coordinator) || r); };

const secs = (t) => { const p = (t || '').split(':').map(Number); return p.length === 3 && p.every((x) => !isNaN(x)) ? p[0] * 3600 + p[1] * 60 + p[2] : 0; };
function parseDidl(s) {
  if (!s) return null;
  try {
    const d = parser.parse(s)['DIDL-Lite'];
    const it = (d?.item || d?.container || [])[0];
    return it || null;
  } catch (_) { return null; }
}

async function status(uuid) {
  const r = room(uuid); const c = coordOf(uuid);
  if (!r || !c) throw new Error('Raum nicht gefunden');
  const t0 = Date.now();
  const [ti, pi, vol, mi, ts] = await Promise.all([
    soap(c.ip, 'av', 'GetTransportInfo', { InstanceID: 0 }),
    soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 }),
    soap(r.ip, 'rc', 'GetVolume', { InstanceID: 0, Channel: 'Master' }),
    soap(c.ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).catch(() => ({})),
    soap(c.ip, 'av', 'GetTransportSettings', { InstanceID: 0 }).catch(() => ({}))
  ]);
  const md = parseDidl(text(pi.TrackMetaData));
  const media = parseDidl(text(mi.CurrentURIMetaData));
  let title = text(md?.title), artist = text(md?.creator), album = text(md?.album);
  const stream = text(md?.streamContent);
  if (stream) {
    const [a, t] = stream.includes(' - ') ? stream.split(' - ', 2) : ['', stream];
    artist = a || text(media?.title); title = t;
  }
  if (!title && media) title = text(media.title);
  // Dateinamen, URLs und Sonos-Platzhalter (Werbe-Jingles, „ZPSTR_CONNECTING“ …) nicht anzeigen
  const junk = (t) => !t || /:\/\/|[?&][\w.]+=|\.(mp3|aac|m4a|flac|ogg|wav|m3u8?)(\b|$)|^x-[a-z-]+:|^ZPSTR_|aw_0_1st|aw_O_1st/i.test(t);
  if (junk(title)) title = '';
  if (junk(artist)) artist = '';
  if (junk(album)) album = '';
  const station = junk(text(media?.title)) ? '' : text(media?.title);
  if (!title && station && text(ti.CurrentTransportState) === 'PLAYING') title = station;
  let art = text(md?.albumArtURI) || text(media?.albumArtURI);
  if (art && art.startsWith('/')) art = `http://${c.ip}:1400${art}`;
  const turi = text(pi.TrackURI) + ' ' + text(mi.CurrentURI);
  const tv = /x-sonos-htastream:/.test(turi);
  if (tv) { title = 'TV-Ton'; artist = ''; album = ''; art = ''; }
  const isStream = !!stream || /x-sonosapi-stream|x-sonosapi-radio|x-rincon-mp3radio|x-sonosapi-hls|aac:|hls-radio/.test(turi);
  return {
    uuid,
    state: text(ti.CurrentTransportState),
    title, artist, album, art, stream: isStream, station, uri: turi,
    pos: secs(text(pi.RelTime)), dur: secs(text(pi.TrackDuration)), posAt: Math.round((t0 + Date.now()) / 2),
    playMode: text(ts.PlayMode) || 'NORMAL', onQueue: text(mi.CurrentURI).startsWith('x-rincon-queue:'), track: Number(text(pi.Track)) || 0,
    volume: Number(text(vol.CurrentVolume)) || 0, tv,
    grouped: r.coordinator !== r.uuid || rooms.some((x) => x.uuid !== r.uuid && x.coordinator === r.uuid)
  };
}

async function favorites() {
  const ip = rooms[0]?.ip || [...knownIps][0];
  if (!ip) return [];
  const r = await soap(ip, 'cd', 'Browse', {
    ObjectID: 'FV:2', BrowseFlag: 'BrowseDirectChildren', Filter: '*', StartingIndex: 0, RequestedCount: 100, SortCriteria: ''
  });
  const d = parser.parse(text(r.Result))['DIDL-Lite'] || {};
  return lastFavs = (d.item || []).map((it) => {
    let art = text(it.albumArtURI);
    if (art && art.startsWith('/')) art = `http://${ip}:1400${art}`;
    return { title: text(it.title), uri: text(it.res), meta: text(it.resMD), art };
  });
}

const isQueueUri = (uri, cls = '') => /^x-rincon-cpcontainer:|^x-rincon-playlist:|savedqueues\.rsq|^file:.*\.m3u|^x-file-cifs:.*\.m3u/i.test(uri) ||
  (cls.includes('object.container') && !/radio|stream|broadcast/i.test(cls) && !/^x-sonosapi-(radio|stream|hls)/.test(uri));

async function queueAndPlay(c, uri, meta) {
  queueGen++; // laufendes Einreihen abbrechen
  await soap(c.ip, 'av', 'RemoveAllTracksFromQueue', { InstanceID: 0 });
  await soap(c.ip, 'av', 'AddURIToQueue', { InstanceID: 0, EnqueuedURI: uri, EnqueuedURIMetaData: meta, DesiredFirstTrackNumberEnqueued: 0, EnqueueAsNext: 0 });
  await soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon-queue:${c.uuid}#0`, CurrentURIMetaData: '' });
}
const direct = (c, uri, meta) => (queueGen++, soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: uri, CurrentURIMetaData: meta }));

async function playFavorite(uuid, fav) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  const uri = fav.uri || '';
  if (!uri) throw new Error('Favorit ohne Adresse – in der Sonos-App neu speichern');
  const cls = text(parseDidl(fav.meta)?.class);
  const attempts = isQueueUri(uri, cls)
    ? [() => queueAndPlay(c, uri, fav.meta), () => queueAndPlay(c, uri, ''), () => direct(c, uri, fav.meta)]
    : [() => direct(c, uri, fav.meta), () => direct(c, uri, ''), () => queueAndPlay(c, uri, fav.meta)];
  let err = null;
  for (const a of attempts) { try { await a(); err = null; break; } catch (e) { err = e; } }
  if (err) throw err;
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
}

// ---------- Musikbibliothek (NAS-Freigabe in Sonos), Sonos-Playlists ----------
const DIDL_HEAD = '<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" xmlns:r="urn:schemas-rinconnetworks-com:metadata-1-0/" xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/">';
function buildMeta(it) {
  return `${DIDL_HEAD}<item id="${esc(it.id)}" parentID="${esc(it.parent || '')}" restricted="true"><dc:title>${esc(it.title)}</dc:title><upnp:class>${esc(it.cls)}</upnp:class><desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">RINCON_AssociatedZPUDN</desc></item></DIDL-Lite>`;
}

async function browse(id, start = 0, count = 200) {
  const ip = rooms[0]?.ip || [...knownIps][0];
  if (!ip) return { items: [], total: 0 };
  const r = await soap(ip, 'cd', 'Browse', {
    ObjectID: id, BrowseFlag: 'BrowseDirectChildren', Filter: 'dc:title,res,upnp:class,upnp:albumArtURI,dc:creator,upnp:album', StartingIndex: start, RequestedCount: count, SortCriteria: ''
  }, 15000);
  const d = parser.parse(text(r.Result))['DIDL-Lite'] || {};
  const map = (it, container) => {
    let art = text(it.albumArtURI);
    if (art && art.startsWith('/')) art = `http://${ip}:1400${art}`;
    return { id: it.id, parent: it.parentID, title: text(it.title), sub: text(it.creator) || text(it.album), cls: text(it.class), uri: text(it.res), art, container, artist: text(it.creator), album: text(it.album) };
  };
  const items = [...(d.container || []).map((x) => map(x, true)), ...(d.item || []).map((x) => map(x, false))];
  return { items, total: Number(text(r.TotalMatches)) || items.length };
}

// spielt einen Titel und hängt die folgenden Titel des Ordners hinten an (damit „Weiter“ funktioniert)
async function playItem(uuid, it, following = []) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  if (!it.uri) throw new Error('Nicht direkt abspielbar – bitte öffnen');
  const meta = buildMeta(it);
  try { await queueAndPlay(c, it.uri, meta); }
  catch (_) { await queueAndPlay(c, it.uri, ''); }
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
  const gen = queueGen;
  // Rest im Hintergrund einreihen – bricht ab, sobald etwas anderes gestartet wird
  (async () => {
    for (const f of following) {
      if (gen !== queueGen) return;
      if (!f.uri) continue;
      await soap(c.ip, 'av', 'AddURIToQueue', { InstanceID: 0, EnqueuedURI: f.uri, EnqueuedURIMetaData: buildMeta(f), DesiredFirstTrackNumberEnqueued: 0, EnqueueAsNext: 0 }).catch(() => {});
    }
  })();
}

// ---------- Spotify direkt über den in Sonos verknüpften Spotify-Dienst ----------
// Konto-Nummer (sn) und Dienst-Kennung werden aus einem Spotify-Favoriten abgelesen.
function spotifyTemplate() {
  const f = lastFavs.find((x) => /spotify(%3a|:)/i.test(x.uri) && /sid=\d+/.test(x.uri));
  if (!f) return null;
  const sid = f.uri.match(/sid=(\d+)/)[1], sn = (f.uri.match(/sn=(\d+)/) || [])[1] || '1';
  const desc = (f.meta.match(/<desc[^>]*>([^<]+)<\/desc>/) || [])[1] || (sid === '12' ? 'SA_RINCON2311_X_#Svc2311-0-Token' : 'SA_RINCON3079_X_#Svc3079-0-Token');
  return { sid, sn, desc };
}
function spotifyMeta(id, cls, desc) {
  return `${DIDL_HEAD}<item id="${id}" restricted="true"><dc:title></dc:title><upnp:class>${cls}</upnp:class><desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">${esc(desc)}</desc></item></DIDL-Lite>`;
}
function spotifyRef(item, tp) {
  const enc = encodeURIComponent(item.uri); // spotify%3Atrack%3A…
  const q = (flags) => `?sid=${tp.sid}&flags=${flags}&sn=${tp.sn}`;
  if (item.kind === 'track') return { uri: `x-sonos-spotify:${enc}${q(8224)}`, meta: spotifyMeta(`00032020${enc}`, 'object.item.audioItem.musicTrack', tp.desc) };
  if (item.kind === 'album') return { uri: `x-rincon-cpcontainer:1004206c${enc}${q(8300)}`, meta: spotifyMeta(`1004206c${enc}`, 'object.container.album.musicAlbum', tp.desc) };
  return { uri: `x-rincon-cpcontainer:1006206c${enc}${q(8300)}`, meta: spotifyMeta(`1006206c${enc}`, 'object.container.playlistContainer', tp.desc) };
}
async function playSpotify(uuid, item, following = []) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  if (!lastFavs.length) await favorites().catch(() => {});
  const tp = spotifyTemplate();
  if (!tp) throw new Error('NO_TEMPLATE');
  const ref = spotifyRef(item, tp);
  await queueAndPlay(c, ref.uri, ref.meta);
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
  const gen = queueGen;
  (async () => {
    for (const f of following) {
      if (gen !== queueGen) return;
      const r = spotifyRef(f, tp);
      await soap(c.ip, 'av', 'AddURIToQueue', { InstanceID: 0, EnqueuedURI: r.uri, EnqueuedURIMetaData: r.meta, DesiredFirstTrackNumberEnqueued: 0, EnqueueAsNext: 0 }).catch(() => {});
    }
  })();
}

// Datei vom Surface (YouTube / SoundCloud) als normaler Titel
const hms = (sec) => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; };
async function playFile(uuid, st, startAt = 0) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  const ref = fileRef(st);
  await queueAndPlay(c, ref.uri, ref.meta); // über die Warteschlange → „Als Nächstes“ & Weiter funktionieren
  let sought = startAt <= 2;
  if (!sought) sought = await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'REL_TIME', Target: hms(startAt) }).then(() => true, () => false);
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
  // manche Geräte spulen erst, wenn die Wiedergabe läuft
  if (!sought) { await new Promise((r) => setTimeout(r, 700)); await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'REL_TIME', Target: hms(startAt + 0.7) }).catch(() => {}); }
}
function fileRef(st) {
  return { uri: st.fileUrl, meta: `${DIDL_HEAD}<item id="WD:${esc(st.key || 'x')}" parentID="WD:0" restricted="true"><dc:title>${esc(st.title)}</dc:title><dc:creator>${esc(st.artist || '')}</dc:creator>${st.art ? `<upnp:albumArtURI>${esc(st.art)}</upnp:albumArtURI>` : ''}<upnp:class>object.item.audioItem.musicTrack</upnp:class><res protocolInfo="http-get:*:${st.mime}:*"${st.duration ? ` duration="${hms(st.duration)}"` : ''}>${esc(st.fileUrl)}</res></item></DIDL-Lite>` };
}

// ---------- einheitliche Einträge (NAS, Spotify, Favorit, Roh) → Sonos-Adresse ----------
async function itemRef(it) {
  if (it.src === 'lib') return { uri: it.uri, meta: buildMeta(it) };
  if (it.src === 'sp') {
    if (!lastFavs.length) await favorites().catch(() => {});
    const tp = spotifyTemplate();
    if (!tp) throw new Error('Für Spotify bitte einmal einen Spotify-Titel in der Sonos-App als Favorit speichern');
    return spotifyRef(it, tp);
  }
  if (it.src === 'fav' || it.src === 'raw') return { uri: it.uri, meta: it.meta || '' };
  throw new Error('Unbekannter Eintrag');
}
const isRadioUri = (u) => /^x-sonosapi-(stream|radio|hls)|^x-rincon-mp3radio|^aac:|^hls-radio|^x-rincon-stream|^x-sonos-htastream/.test(u || '');

async function replaceAndPlay(uuid, ref) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  if (isRadioUri(ref.uri)) { await direct(c, ref.uri, ref.meta); }
  else {
    try { await queueAndPlay(c, ref.uri, ref.meta); } catch (_) { await queueAndPlay(c, ref.uri, ''); }
  }
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
  return queueGen;
}

// an die Warteschlange hängen – „next“ = direkt hinter den laufenden Titel
async function queueAdd(uuid, ref, next) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  if (isRadioUri(ref.uri)) throw new Error('Radiosender können nicht in die Warteschlange');
  const [pi, mi, ti] = await Promise.all([
    soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 }),
    soap(c.ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).catch(() => ({})),
    soap(c.ip, 'av', 'GetTransportInfo', { InstanceID: 0 })
  ]);
  const onQueue = text(mi.CurrentURI).startsWith('x-rincon-queue:');
  const cur = Number(text(pi.Track)) || 0;
  const add = (meta) => soap(c.ip, 'av', 'AddURIToQueue', { InstanceID: 0, EnqueuedURI: ref.uri, EnqueuedURIMetaData: meta, DesiredFirstTrackNumberEnqueued: next && onQueue && cur ? cur + 1 : 0, EnqueueAsNext: next ? 1 : 0 });
  let r; try { r = await add(ref.meta); } catch (_) { r = await add(''); }
  const first = Number(text(r.FirstTrackNumberEnqueued)) || 1;
  const state = text(ti.CurrentTransportState);
  // läuft gerade nichts aus der Warteschlange → dort starten
  if (!onQueue && state !== 'PLAYING') {
    await soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon-queue:${c.uuid}#0`, CurrentURIMetaData: '' });
    await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'TRACK_NR', Target: first }).catch(() => {});
    await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
    return 'started';
  }
  return onQueue ? 'queued' : 'queued-later';
}

async function queueList(uuid) {
  const c = coordOf(uuid);
  if (!c) return { items: [], current: 0 };
  const [r, pi, mi] = await Promise.all([
    soap(c.ip, 'cd', 'Browse', { ObjectID: 'Q:0', BrowseFlag: 'BrowseDirectChildren', Filter: '*', StartingIndex: 0, RequestedCount: 500, SortCriteria: '' }, 8000),
    soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 }),
    soap(c.ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).catch(() => ({}))
  ]);
  const d = parser.parse(text(r.Result))['DIDL-Lite'] || {};
  const items = (d.item || []).map((it, i) => {
    let art = text(it.albumArtURI);
    if (art && art.startsWith('/')) art = `http://${c.ip}:1400${art}`;
    return { n: i + 1, title: text(it.title), sub: text(it.creator) || text(it.album), art };
  });
  return { items, current: text(mi.CurrentURI).startsWith('x-rincon-queue:') ? Number(text(pi.Track)) || 0 : 0 };
}
async function queueJump(uuid, n) {
  const c = coordOf(uuid);
  const mi = await soap(c.ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).catch(() => ({}));
  if (!text(mi.CurrentURI).startsWith('x-rincon-queue:')) await soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon-queue:${c.uuid}#0`, CurrentURIMetaData: '' });
  await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'TRACK_NR', Target: n });
  await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
}
async function queueRemove(uuid, n) {
  const c = coordOf(uuid);
  await soap(c.ip, 'av', 'RemoveTrackFromQueue', { InstanceID: 0, ObjectID: `Q:0/${n}`, UpdateID: 0 });
}
async function queueClear(uuid) {
  const c = coordOf(uuid);
  queueGen++;
  await soap(c.ip, 'av', 'RemoveAllTracksFromQueue', { InstanceID: 0 });
}
async function setPlayMode(uuid, mode) {
  const c = coordOf(uuid);
  await soap(c.ip, 'av', 'SetPlayMode', { InstanceID: 0, NewPlayMode: mode });
}

// aktuell laufender Titel als Listen-Eintrag
async function currentItem(uuid) {
  const c = coordOf(uuid);
  const pi = await soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 });
  const uri = text(pi.TrackURI), rawMeta = text(pi.TrackMetaData);
  const md = parseDidl(rawMeta);
  let art = text(md?.albumArtURI); if (art && art.startsWith('/')) art = `http://${c.ip}:1400${art}`;
  const base = { title: text(md?.title), sub: text(md?.creator), art };
  if (!uri) throw new Error('Gerade läuft nichts');
  if (isRadioUri(uri) || text(md?.streamContent)) throw new Error('Radio kann nicht in eine Liste');
  const sp = decodeURIComponent(uri).match(/spotify:track:([A-Za-z0-9]+)/);
  if (sp) return { src: 'sp', kind: 'track', id: sp[1], uri: 'spotify:track:' + sp[1], ...base };
  return { src: 'raw', uri, meta: rawMeta, ...base, fileUri: uri };
}

// Live-Ton vom Surface als Radiosender
async function playLive(uuid, hostPath, info = {}) {
  const c = coordOf(uuid);
  if (!c) throw new Error('Raum nicht gefunden');
  queueGen++;
  const meta = `${DIDL_HEAD}<item id="R:0/0/99" parentID="R:0/0" restricted="true"><dc:title>${esc(info.title || 'WandDash')}</dc:title>${info.art ? `<upnp:albumArtURI>${esc(info.art)}</upnp:albumArtURI>` : ''}<upnp:class>object.item.audioItem.audioBroadcast</upnp:class><desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">SA_RINCON65031_</desc></item></DIDL-Lite>`;
  await soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: 'x-rincon-mp3radio://' + hostPath, CurrentURIMetaData: meta }, 15000);
  // Sonos braucht einen Moment, bis der Stream offen ist (sonst UPnP 701) → mehrfach versuchen
  let last = null;
  for (let i = 0; i < 6; i++) {
    try { await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 }, 15000); return; }
    catch (e) { last = e; if (!/UPnP 70[14]/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 1200)); }
  }
  throw last;
}
async function seek(uuid, sec) {
  const c = coordOf(uuid);
  await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'REL_TIME', Target: hms(sec) });
}
async function position(uuid) {
  const c = coordOf(uuid);
  const t0 = Date.now();
  const [pi, ti] = await Promise.all([soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 }), soap(c.ip, 'av', 'GetTransportInfo', { InstanceID: 0 })]);
  const at = Math.round((t0 + Date.now()) / 2);
  const t = text(pi.RelTime).split(':').map(Number);
  return { pos: t.length === 3 ? t[0] * 3600 + t[1] * 60 + t[2] : 0, uri: text(pi.TrackURI), state: text(ti.CurrentTransportState), at };
}
const roomIp = (uuid) => coordOf(uuid)?.ip;

async function transport(uuid, action) {
  const c = coordOf(uuid);
  const map = { play: ['Play', { Speed: 1 }], pause: ['Pause', {}], next: ['Next', {}], prev: ['Previous', {}], stop: ['Stop', {}] };
  const [a, extra] = map[action];
  try { await soap(c.ip, 'av', a, { InstanceID: 0, ...extra }); }
  catch (e) {
    // Sonos meldet „kein weiterer Titel“, obwohl die Warteschlange mehr hat (z. B. Quelle nicht auf Warteschlange,
    // oder Einreihen im Hintergrund gerade erst fertig) → direkt zur Nummer springen
    if (!['next', 'prev'].includes(action)) throw e;
    const [pi, mi, q] = await Promise.all([
      soap(c.ip, 'av', 'GetPositionInfo', { InstanceID: 0 }),
      soap(c.ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).catch(() => ({})),
      soap(c.ip, 'cd', 'Browse', { ObjectID: 'Q:0', BrowseFlag: 'BrowseDirectChildren', Filter: 'dc:title', StartingIndex: 0, RequestedCount: 1, SortCriteria: '' }).catch(() => ({}))
    ]);
    const total = Number(text(q.TotalMatches)) || 0;
    const onQ = text(mi.CurrentURI).startsWith('x-rincon-queue:');
    const cur = onQ ? Number(text(pi.Track)) || 0 : 0;
    const target = action === 'next' ? cur + 1 : Math.max(1, cur - 1);
    if (!total || target > total) throw e;
    if (!onQ) await soap(c.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon-queue:${c.uuid}#0`, CurrentURIMetaData: '' });
    await soap(c.ip, 'av', 'Seek', { InstanceID: 0, Unit: 'TRACK_NR', Target: target });
    await soap(c.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 });
  }
}

async function setVolume(uuid, v) {
  const r = room(uuid);
  await soap(r.ip, 'rc', 'SetVolume', { InstanceID: 0, Channel: 'Master', DesiredVolume: Math.max(0, Math.min(100, Math.round(v))) });
}

async function join(uuid, targetUuid) {
  const r = room(uuid); const t = coordOf(targetUuid);
  await soap(r.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon:${t.uuid}`, CurrentURIMetaData: '' });
}

async function leave(uuid) {
  const r = room(uuid);
  await soap(r.ip, 'av', 'BecomeCoordinatorOfStandaloneGroup', { InstanceID: 0 });
}

// ---------- Musik-Boxen wählen, TV-Ton ----------
const avInfo = (ip) => soap(ip, 'av', 'GetMediaInfo', { InstanceID: 0 }).then((mi) => text(mi.CurrentURI)).catch(() => '');
const isTvUri = (u) => /^x-sonos-htastream:/.test(u || '');
// Lautsprecher aus seiner Gruppe lösen – die übrigen spielen weiter
async function detach(uuid) {
  const r = room(uuid); if (!r) return;
  const members = rooms.filter((x) => x.coordinator === r.coordinator && x.uuid !== uuid);
  if (r.coordinator !== uuid) { await soap(r.ip, 'av', 'BecomeCoordinatorOfStandaloneGroup', { InstanceID: 0 }); return; }
  if (!members.length) return;
  try { await soap(r.ip, 'av', 'DelegateGroupCoordinationTo', { InstanceID: 0, NewCoordinator: members[0].uuid, RejoinGroup: 0 }); }
  catch (_) { // ältere Firmware: Mitglieder einzeln lösen und neu um das erste gruppieren
    for (const m of members) await soap(m.ip, 'av', 'BecomeCoordinatorOfStandaloneGroup', { InstanceID: 0 }).catch(() => {});
  }
}
async function settle() { await new Promise((r) => setTimeout(r, 700)); await topology(); }

// on: Lautsprecher spielt die Musik von „ref“ mit · off: Lautsprecher raus + Pause
async function setMusic(uuid, on, refUuid) {
  await topology();
  const r = room(uuid); if (!r) throw new Error('Raum nicht gefunden');
  if (on) {
    const ref = coordOf(refUuid);
    const refTv = !ref || isTvUri(await avInfo(ref.ip));
    if (!ref || refTv || ref.uuid === uuid) {
      // Bezugsraum spielt TV → dieser Lautsprecher wird eigener Musikraum
      await detach(uuid); await settle(); return { room: uuid };
    }
    if (r.coordinator === ref.uuid) return { room: refUuid };
    if (r.coordinator === uuid) await detach(uuid);
    await soap(r.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-rincon:${ref.uuid}`, CurrentURIMetaData: '' });
    await settle(); return { room: refUuid };
  }
  const others = rooms.filter((x) => x.coordinator === r.coordinator && x.uuid !== uuid);
  if (!others.length) { await soap(r.ip, 'av', 'Pause', { InstanceID: 0 }).catch(() => {}); return { room: refUuid }; }
  await detach(uuid); await settle();
  await soap(r.ip, 'av', 'Pause', { InstanceID: 0 }).catch(() => {});
  return { room: uuid === refUuid ? others[0].uuid : refUuid };
}

// TV-Ton auf dem Lautsprecher (Beam o. ä.), Musik auf den anderen aus
async function tvOn(uuid) {
  await topology();
  const r = room(uuid); if (!r) throw new Error('Raum nicht gefunden');
  await detach(uuid); await settle();
  await soap(r.ip, 'av', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: `x-sonos-htastream:${uuid}:spdif`, CurrentURIMetaData: '' });
  await soap(r.ip, 'av', 'Play', { InstanceID: 0, Speed: 1 }).catch(() => {});
  for (const c of rooms.filter((x) => x.coordinator === x.uuid && x.uuid !== uuid)) await soap(c.ip, 'av', 'Pause', { InstanceID: 0 }).catch(() => {});
  return { room: uuid };
}

async function art(url) {
  const r = await fetch(url);
  const buf = Buffer.from(await r.arrayBuffer());
  return `data:${r.headers.get('content-type') || 'image/jpeg'};base64,${buf.toString('base64')}`;
}

module.exports = { playLive, itemRef, fileRef, replaceAndPlay, queueAdd, queueList, queueJump, queueRemove, queueClear, setPlayMode, currentItem, getQueueGen: () => queueGen, playSpotify, spotifyTemplate, playFile, seek, position, roomIp, browse, playItem, topology, status, favorites, playFavorite, transport, setVolume, join, leave, art, setMusic, tvOn, rooms: () => rooms };
