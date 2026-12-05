const { app, BrowserWindow, ipcMain, powerSaveBlocker, shell, screen, globalShortcut, dialog, session, safeStorage } = require('electron');
const { pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs');

// ---------- Protokoll in %APPDATA%\WandDash\wanddash.log ----------
let logFile = null;
function log(...a) {
  const line = `[${new Date().toISOString()}] ${a.map((x) => (x instanceof Error ? x.stack : typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`;
  process.stdout.write(line);
  try { if (logFile) fs.appendFileSync(logFile, line); } catch (_) {}
}
// Fehler nie als (im Kiosk versteckten, blockierenden) Dialog anzeigen
process.on('uncaughtException', (e) => log('FEHLER main:', e));
process.on('unhandledRejection', (e) => log('FEHLER promise:', e));

// Grafikkarte nutzen (Videodekodierung entlastet die CPU → kein Knarzen beim Live-Ton).
// Falls je ein Schwarzbild auftritt: mit --nogpu starten.
if (process.argv.includes('--nogpu')) app.disableHardwareAcceleration();
const Store = require('./lib/store');
const wled = require('./lib/wled');
const sonos = require('./lib/sonos');
const nasindex = require('./lib/nasindex');
const autoplay = require('./lib/autoplay');
const updater = require('./lib/updater');
const shopsync = require('./lib/shopsync');
const voice = require('./lib/voice');
const bright = require('./lib/brightness');
const cal = require('./lib/calendar');
const tv = require('./lib/samsung');
const cast = require('./lib/chromecast');
const gcal = require('./lib/gcal');
const stream = require('./lib/stream');
const spotify = require('./lib/spotify');
const lyrics = require('./lib/lyrics');

const windowed = process.argv.includes('--windowed');
// ohne „Electron“-Kennung – Google & Co. lehnen Anmeldungen sonst gern ab
app.userAgentFallback = app.userAgentFallback.replace(/\s(Electron|wanddash|WandDash)\/\S+/g, '');
let win, store;

if (!app.requestSingleInstanceLock()) app.quit();

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().size;
  win = new BrowserWindow({
    width: windowed ? 1280 : width,
    height: windowed ? 853 : height,
    fullscreen: !windowed,
    kiosk: !windowed,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      webviewTag: true,
      backgroundThrottling: false
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  setTimeout(() => { if (win && !win.isVisible()) win.show(); }, 4000);
  win.on('restore', () => { if (win.__wasFull) { win.__wasFull = false; win.setKiosk(true); } });
  const sendFull = () => win && win.webContents.send('app:full', win.isKiosk() || win.isFullScreen());
  win.on('enter-full-screen', sendFull); win.on('leave-full-screen', sendFull);
  win.webContents.on('did-finish-load', () => log('Oberfläche geladen'));
  win.webContents.on('did-fail-load', (_e, c, d) => log('FEHLER laden', c, d));
  win.webContents.on('console-message', (_e, level, msg, line, src) => { if (level >= 2) log('[renderer]', msg, src + ':' + line); });
  win.webContents.on('render-process-gone', (_e, d) => log('FEHLER renderer weg', d.reason));
  if (process.env.WANDDASH_EVAL) setTimeout(() => win.webContents.executeJavaScript(process.env.WANDDASH_EVAL).then((r) => log('EVAL', r)).catch((e) => log('EVAL-FEHLER', e.message)), 3000);
  if (process.env.WANDDASH_SHOT) setTimeout(async () => {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(process.env.WANDDASH_SHOT, img.toPNG());
    log('shot saved');
  }, 8000);
  // Links aus Webviews nicht in neuen Fenstern öffnen
  // Popups aus Webseiten: Anmelde-Fenster (Google, Apple, Facebook …) als echtes Fenster öffnen,
  // damit die Anmeldung zurück an die Seite melden kann; alles andere im selben Browser laden.
  const AUTH = /accounts\.google\.|appleid\.apple\.|facebook\.com\/(dialog|login|v\d)|secure\.soundcloud\.com|soundcloud\.com\/(connect|signin)|login\.|oauth|\/auth/i;
  app.on('web-contents-created', (_e, wc) => {
    wc.setWindowOpenHandler(({ url, features }) => {
      const isPopup = AUTH.test(url) || /width=|height=/.test(features || '');
      if (wc.getType() === 'webview' && isPopup) {
        return { action: 'allow', overrideBrowserWindowOptions: { parent: win, width: 520, height: 720, alwaysOnTop: true, autoHideMenuBar: true, backgroundColor: '#ffffff', title: 'Anmelden' } };
      }
      if (wc.getType() === 'webview' || wc.getType() === 'window') wc.loadURL(url);
      return { action: 'deny' };
    });
    wc.on('did-create-window', (w) => { try { w.center(); w.focus(); } catch (_) {} });
  });
}

const safe = (name, fn) => { try { fn(); } catch (e) { log('FEHLER ' + name + ':', e); } };

app.whenReady().then(() => {
  logFile = path.join(app.getPath('userData'), 'wanddash.log');
  try { if (fs.existsSync(logFile) && fs.statSync(logFile).size > 2e6) fs.unlinkSync(logFile); } catch (_) {}
  log('Start', app.getVersion(), process.platform, process.arch);
  // Kamera (Anwesenheit) erlauben
  safe('rechte', () => {
    session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'fullscreen'].includes(perm)));
    session.defaultSession.setPermissionCheckHandler((_wc, perm) => ['media', 'fullscreen'].includes(perm));
  });
  createWindow();                                   // Fenster zuerst – egal was danach passiert
  safe('store', () => { store = new Store(app.getPath('userData')); });
  safe('energie', () => powerSaveBlocker.start('prevent-display-sleep'));
  safe('autostart', () => { if (!windowed && app.isPackaged) app.setLoginItemSettings({ openAtLogin: true }); });
  safe('helligkeit', () => bright.start());
  safe('bilderordner', () => fs.mkdirSync(saverDir(), { recursive: true }));
  safe('tv', () => {
    const t = store.get('tv') || {};
    tv.init({ ip: t.ip || null, token: t.token || null, mac: t.mac || null, mode: t.mode || null }, (token) => store.set('tv', { ...(store.get('tv') || {}), token }), log);
    // ältere Einrichtung ohne Typ: einmal erkennen (neu = Tizen, alt = Port 55000)
    if (t.ip && !t.mode) tv.detect(t.ip).then((m) => { if (m) { tv.configure({ mode: m }); store.set('tv', { ...(store.get('tv') || {}), mode: m }); log('TV-Typ erkannt:', m); } }).catch(() => {});
  });
  safe('chromecast-suche', () => cast.startDiscovery(log));
  safe('updater', () => {
    updater.init(app, log, (st) => win && !win.isDestroyed() && win.webContents.send('upd:state', st));
    const auto = async () => {
      const st = await updater.check();
      if (st.status === 'available' && store?.get('autoUpdate') !== false) updater.download().catch(() => {});
    };
    setTimeout(auto, 2 * 60000); setInterval(auto, 6 * 3600000);
  });
  safe('nasindex', () => {
    nasindex.init(app.getPath('userData'), (id, st, n) => sonos.browse(id, st, n), log);
    setTimeout(() => { const st = nasindex.state(); if (!st.building && (!st.count || Date.now() - st.at > 12 * 3600e3)) nasindex.build(); }, 20000);
  });
  safe('stream', () => { stream.init(app.getPath('userData'), log); stream.setCookieProvider(ytCookies); });
  safe('sprache', () => voice.init({ app, stream, log, notify: (st) => win && !win.isDestroyed() && win.webContents.send('voice:state', { ...st, url: voice.state().url }) }));
  safe('einkauf-wlan', () => shopsync.init({ store, stream, log, dataDir: app.getPath('userData'), onChange: (d) => win && !win.isDestroyed() && win.webContents.send('shop:changed', d) }));
  safe('spotify', () => spotify.init(
    () => { const c = store.get('spotify') || {}; return { clientId: c.clientId, refresh: dec(c.refresh) }; },
    (patch) => { const c = store.get('spotify') || {}; store.set('spotify', { ...c, ...(patch.refresh ? { refresh: enc(patch.refresh) } : {}) }); }
  ));
  safe('wled-suche', () => wled.startDiscovery(() => win && win.webContents.send('wled:changed'), log));
  // Notausgänge: Strg+Shift+Q beendet, Strg+Shift+I Entwicklerwerkzeuge, Strg+Shift+F Fenstermodus
  safe('tasten', () => {
    globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
    globalShortcut.register('CommandOrControl+Shift+I', () => win && win.webContents.toggleDevTools());
    globalShortcut.register('CommandOrControl+Shift+F', () => setFull(!isFull()));
    globalShortcut.register('F11', () => { if (win && win.isFocused()) setFull(!isFull()); });
  });
});

app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
app.on('before-quit', () => { safe('quit', () => { store && store.flush(); bright.stop(); wled.stop(); globalShortcut.unregisterAll(); }); });
app.on('window-all-closed', () => app.quit());

// ---------- IPC ----------
const h = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => {
  try { return { ok: true, data: await fn(...a) }; }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
});
const hs = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => {
  if (!store) return { ok: false, error: 'Speicher nicht bereit' };
  try { return { ok: true, data: await fn(...a) }; }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
});

hs('store:get', (k) => store.get(k));
hs('store:set', (k, v) => { const r = store.set(k, v); if (k === 'shopping' || k === 'shoppingFreq' || k === 'shoppingLists') shopsync.broadcast(); return r; });
h('shop:link', () => shopsync.link());
h('shop:reset', () => shopsync.resetToken());
h('shop:diag', () => shopsync.diag());
h('voice:state', () => voice.state());
h('voice:prepare', async () => { await voice.prepare(); return voice.state(); });
h('shop:op', (ops) => { const r = shopsync.apply(ops); return { items: r.items, lists: r.lists, freq: store.get('shoppingFreq') || {} }; });
h('app:version', () => app.getVersion());

h('wled:list', () => wled.list(store ? store.get('wledManual') : []));
h('wled:get', (ip) => wled.getState(ip));
h('wled:set', (ip, p) => ((store?.get('wledLock') || []).includes(ip) ? { locked: true } : wled.setState(ip, p))); // Schloss: gesperrte Leisten nie ändern

h('sonos:rooms', () => sonos.topology());
// Cover für Radio & Co. über die iTunes-Suche (kostenlos, ohne Schlüssel)
// ---------- Cover-Zwischenspeicher (auf der Festplatte) ----------
// 1) Gemerktes sofort liefern  2) im Hintergrund prüfen, ob es noch stimmt  3) bei Änderung nachreichen
const artDir = () => path.join(app.getPath('userData'), 'artcache');
const sha = (x) => require('crypto').createHash('sha1').update(x).digest('hex');
const artBase = (url) => path.join(artDir(), sha(url).slice(0, 24));
const artData = (type, buf) => `data:${type};base64,${buf.toString('base64')}`;
async function artFetch(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('Cover ' + r.status);
    return { type: r.headers.get('content-type') || 'image/jpeg', buf: Buffer.from(await r.arrayBuffer()) };
  } finally { clearTimeout(t); }
}
function artStore(base, type, buf) {
  fs.mkdirSync(artDir(), { recursive: true });
  fs.writeFileSync(base + '.bin', buf);
  fs.writeFileSync(base + '.json', JSON.stringify({ type, hash: sha(buf), checked: Date.now() }));
}
const revalidating = new Set();
async function artRevalidate(url, base, meta) {
  if (revalidating.has(base)) return;
  revalidating.add(base);
  try {
    const { type, buf } = await artFetch(url);
    if (sha(buf) !== meta.hash) { artStore(base, type, buf); win && win.webContents.send('art:updated', url, artData(type, buf)); }
    else fs.writeFileSync(base + '.json', JSON.stringify({ ...meta, checked: Date.now() }));
  } catch (_) {} finally { revalidating.delete(base); }
}
function artCleanup() {
  try {
    const f = fs.readdirSync(artDir()).filter((n) => n.endsWith('.bin')).map((n) => ({ n, t: fs.statSync(path.join(artDir(), n)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const x of f.slice(600)) { const b = path.join(artDir(), x.n.replace(/\.bin$/, '')); try { fs.unlinkSync(b + '.bin'); fs.unlinkSync(b + '.json'); } catch (_) {} }
  } catch (_) {}
}
let artWrites = 0;
async function coverFor(url) {
  const base = artBase(url);
  try {
    const meta = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
    const buf = fs.readFileSync(base + '.bin');
    const now = new Date(); fs.utimesSync(base + '.bin', now, now);
    if (Date.now() - (meta.checked || 0) > 6 * 3600000) artRevalidate(url, base, meta); // nicht abwarten
    return artData(meta.type, buf);
  } catch (_) {}
  const { type, buf } = await artFetch(url);
  artStore(base, type, buf);
  if (++artWrites % 50 === 0) artCleanup();
  return artData(type, buf);
}

// Cover-Suche über iTunes – Ergebnisse dauerhaft merken
const lookupFile = () => path.join(app.getPath('userData'), 'artlookup.json');
let artCache = null, lookupSaveT = null;
const lookupLoad = () => { if (artCache) return; try { artCache = new Map(Object.entries(JSON.parse(fs.readFileSync(lookupFile(), 'utf8')))); } catch (_) { artCache = new Map(); } };
const lookupSave = () => { clearTimeout(lookupSaveT); lookupSaveT = setTimeout(() => { try { fs.writeFileSync(lookupFile(), JSON.stringify(Object.fromEntries([...artCache].slice(-2000)))); } catch (_) {} }, 2000); };
const lookupBusy = new Set();
function lookupArt(artist, title) {
  lookupLoad();
  const k = (artist + '|' + title).toLowerCase();
  const hit = artCache.get(k);
  // bekannt → sofort; „nichts gefunden“ nach einem Tag erneut versuchen
  if (hit && (hit.url || Date.now() - hit.t < 86400000)) return hit.url || null;
  if (!lookupBusy.has(k)) {
    lookupBusy.add(k);
    (async () => {
      try {
        const clean = (x) => x.replace(/\(.*?\)|\[.*?\]|feat\..*$/gi, '').trim();
        const r = await fetch(`https://itunes.apple.com/search?country=DE&entity=song&limit=1&term=${encodeURIComponent(clean(artist) + ' ' + clean(title))}`);
        const j = await r.json();
        artCache.set(k, { url: j.results?.[0]?.artworkUrl100?.replace('100x100bb', '600x600bb') || null, t: Date.now() });
        lookupSave();
      } catch (_) {} finally { lookupBusy.delete(k); }
    })();
  }
  return null; // Status nicht aufhalten – beim nächsten Abfragen ist das Cover da
}
function spotifyArt(id) {
  lookupLoad();
  const k = 'sp:' + id, hit = artCache.get(k);
  if (hit && (hit.url || Date.now() - hit.t < 3600000)) return hit.url || null;
  if (!lookupBusy.has(k)) {
    lookupBusy.add(k);
    (async () => {
      let url = null;
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
        const j = await (await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent('https://open.spotify.com/track/' + id)}`, { signal: ctl.signal })).json();
        clearTimeout(t); url = j.thumbnail_url || null;
      } catch (_) {}
      if (!url) url = (await spotify.trackArt(id).catch(() => '')) || null; // Spotify-Konto verbunden → Web-API
      artCache.set(k, { url, t: Date.now() }); lookupSave();
      lookupBusy.delete(k);
    })();
  }
  return null;
}
h('sonos:status', async (u) => {
  const st = await sonos.status(u);
  if (/\/live\.mp3/.test(st.uri || '')) {
    st.title = liveInfo.title || st.title; st.artist = liveInfo.artist || ''; st.art = liveInfo.art || ''; st.stream = false; st.live = true;
    // Position der Quelle – Sonos spielt live ca. 2 s später
    if (liveInfo.posAt) { st.pos = Math.max(0, (liveInfo.pos || 0) - 2); st.dur = liveInfo.dur || 0; st.posAt = liveInfo.posAt; if (liveInfo.playing === false) st.state = 'PAUSED_PLAYBACK'; }
    return st;
  }
  const own = stream.lookup(st.uri);
  if (own) { st.title = own.title; st.artist = own.artist; st.art = own.art || st.art; st.station = own.source; st.stream = false; }
  // Spotify: Cover direkt von Spotify (schneller und zuverlässiger als über den Lautsprecher)
  const spId = decodeURIComponent(st.uri || '').match(/spotify:track:([A-Za-z0-9]{22})/)?.[1];
  if (spId) {
    const a = spotifyArt(spId) || (st.artist && st.title ? lookupArt(st.artist, st.title) : null);
    if (a) st.art = a;
  }
  if (st.artist && st.title && (st.stream || !st.art)) {
    const a = lookupArt(st.artist, st.title);
    if (a) st.art = a;
  }
  return st;
});
// YouTube-Anmeldung aus dem WandDash-Browser als cookies.txt für yt-dlp
// (eine selbst importierte Datei hat Vorrang)
async function ytCookies() {
  const imported = path.join(app.getPath('userData'), 'yt-cookies-import.txt');
  if (fs.existsSync(imported)) return imported;
  const all = await session.defaultSession.cookies.get({});
  const list = all.filter((c) => /(^|\.)(youtube\.com|google\.com)$/.test(c.domain || ''));
  if (!list.length) return null;
  const lines = ['# Netscape HTTP Cookie File'];
  for (const c of list) {
    const dom = c.hostOnly ? c.domain : (c.domain.startsWith('.') ? c.domain : '.' + c.domain);
    lines.push([dom, dom.startsWith('.') ? 'TRUE' : 'FALSE', c.path || '/', c.secure ? 'TRUE' : 'FALSE', Math.round(c.expirationDate || (Date.now() / 1000 + 86400 * 30)), c.name, c.value].join('\t'));
  }
  const f = path.join(app.getPath('userData'), 'yt-cookies.txt');
  fs.writeFileSync(f, lines.join('\n') + '\n');
  return f;
}
h('yt:loggedIn', async () => (await session.defaultSession.cookies.get({ domain: '.youtube.com' })).some((c) => ['SID', '__Secure-3PSID', 'LOGIN_INFO'].includes(c.name)));
h('yt:importCookies', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'cookies.txt für YouTube wählen', filters: [{ name: 'Cookies', extensions: ['txt'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return false;
  fs.copyFileSync(r.filePaths[0], path.join(app.getPath('userData'), 'yt-cookies-import.txt'));
  return true;
});
h('yt:clearImport', () => { try { fs.unlinkSync(path.join(app.getPath('userData'), 'yt-cookies-import.txt')); } catch (_) {} return true; });

// YouTube / SoundCloud → Sonos (Datei zwischenspeichern, dann an Sonos geben)
h('stream:play', async (u, url, startAt) => {
  const ip = sonos.roomIp(u);
  if (!ip) throw new Error('Raum nicht gefunden');
  const st = await stream.prepare(url, ip, (msg) => win && win.webContents.send('stream:status', msg));
  const t0 = Date.now();
  // Startposition = Video-Position beim Klick + Ladezeit (falls das Video weiterlief)
  const pos = startAt ? startAt.t + (startAt.at ? (Date.now() - startAt.at) / 1000 + 1 : 0) : 0;
  await sonos.playFile(u, st, pos);
  // Holt Sonos die Datei nicht ab, blockiert meist die Windows-Firewall
  setTimeout(() => { if (!stream.fetchedSince(st.file, t0 - 1000)) { log('Sonos hat die Datei nicht abgeholt – Firewall?'); win && win.webContents.send('stream:firewall'); } }, 9000);
  return { title: st.title, artist: st.artist, duration: st.duration, file: st.file };
});
h('stream:firewall', () => stream.firewall(process.execPath));

// ---------- Live: Ton aus dem WandDash-Browser → Sonos (wie ein Radiosender) ----------
const liveInfo = { title: '', artist: '', art: '' };
ipcMain.on('cap:chunk', (e, ab) => { try { stream.liveFeed(Buffer.from(ab), e.sender.id); } catch (_) {} });
ipcMain.on('cap:begin', (e) => { try { stream.liveBegin(e.sender.id); } catch (_) {} });
h('cap:source', (id) => stream.liveSource(id));
h('cap:start', () => stream.liveStart((m) => win && win.webContents.send('stream:status', m)));
h('cap:play', async (u, info) => {
  Object.assign(liveInfo, info || {});
  const ip = sonos.roomIp(u);
  if (!ip) throw new Error('Raum nicht gefunden');
  const url = stream.liveUrl(ip);
  log('Live an Sonos:', url);
  try { await sonos.playLive(u, url, liveInfo); }
  catch (e) {
    const st = stream.liveStatus();
    log('Live-Start fehlgeschlagen:', e.message, '| Sonos-Verbindungen:', st.hits, '| Server:', st.server);
    // Sonos hat den Stream nie abgeholt → das Surface ist für die Lautsprecher nicht erreichbar
    if (!st.hits) { win && win.webContents.send('stream:firewall'); throw new Error('Sonos erreicht das Surface nicht – meist die Windows-Firewall'); }
    throw e;
  }
  setTimeout(() => { if (!stream.liveStatus().clients) { log('Sonos hört nicht zu – Firewall?'); win && win.webContents.send('stream:firewall'); } }, 9000);
  return true;
});
h('cap:info', (info) => Object.assign(liveInfo, info || {}));
h('cap:status', () => stream.liveStatus());
h('cap:stop', () => stream.liveStop());
h('sonos:seek', (u, sec) => sonos.seek(u, sec));
h('sonos:position', (u) => sonos.position(u));
h('sonos:browse', (id, start) => sonos.browse(id, start));
h('sonos:playItem', (u, it, following) => sonos.playItem(u, it, following || []));
h('sonos:favorites', () => sonos.favorites());
h('sonos:play', (u, fav) => sonos.playFavorite(u, fav));
h('sonos:transport', (u, a) => sonos.transport(u, a));
h('sonos:volume', (u, v) => sonos.setVolume(u, v));
h('sonos:join', (u, t) => sonos.join(u, t));
h('sonos:leave', (u) => sonos.leave(u));
h('upd:state', () => updater.state());
h('upd:check', () => updater.check());
h('upd:download', () => updater.download());
h('upd:install', () => updater.install(() => app.exit(0)));
h('sonos:music', (u, on, ref) => sonos.setMusic(u, on, ref));
h('sonos:tv', (u) => sonos.tvOn(u));
h('nas:search', async (q, scope) => {
  const st = nasindex.state();
  if (!st.building && (!st.count || Date.now() - st.at > 12 * 3600e3)) nasindex.build();
  return nasindex.search(q, scope);
});
h('nas:reindex', () => { nasindex.build(); return nasindex.state(); });
h('sonos:art', (url) => coverFor(url));

h('tv:discover', () => tv.discover());
h('tv:config', (c) => { tv.configure(c); store.set('tv', { ...(store.get('tv') || {}), ...c }); });
h('tv:info', () => tv.info());
h('tv:detect', (ip) => tv.detect(ip));
h('tv:power', () => tv.power());
h('tv:key', (k) => tv.key(k));
h('tv:keys', (l) => tv.keys(l));
h('tv:launch', (id) => tv.launch(id));
h('tv:on', () => tv.on());
h('tv:off', () => tv.off());

h('cast:list', () => cast.list());
h('cast:search', () => cast.search());
h('cast:probe', (ip) => cast.probe(ip));
h('cast:status', (ip) => cast.status(ip));
h('cast:volume', (ip, v) => cast.setVolume(ip, v));
h('cast:mute', (ip, m) => cast.mute(ip, m));
h('cast:media', (ip, a) => cast.media(ip, a));
h('cast:wake', (ip) => cast.wakeTv(ip));

h('bright:lux', () => bright.lux());
h('bright:set', (p) => bright.set(p));
h('bright:available', () => bright.available);

// Google-Zugang verschlüsselt ablegen (Windows: an dein Benutzerkonto gebunden)
const enc = (t) => (safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(t).toString('base64') : t);
const dec = (t) => (t && t.startsWith('enc:') ? safeStorage.decryptString(Buffer.from(t.slice(4), 'base64')) : t);
const gcfg = () => { const g = store.get('gcal') || {}; return { ...g, secret: dec(g.secret), refresh: dec(g.refresh) }; };

h('cal:load', async (urls) => {
  const out = await cal.load(urls || [], 7);
  const g = gcfg();
  if (g.refresh && (g.cals || []).length) out.push(...(await gcal.events(g, g.cals, 7)));
  return out.sort((a, b) => a.start - b.start);
});
h('gcal:state', () => { const g = store.get('gcal') || {}; return { clientId: g.clientId || '', hasSecret: !!g.secret, connected: !!g.refresh, cals: g.cals || [] }; });
h('gcal:login', async (clientId, secret) => {
  const g = store.get('gcal') || {};
  const sec = secret || dec(g.secret);
  if (!clientId || !sec) throw new Error('Client-ID und Client-Schlüssel eintragen');
  if (win && isFull()) { win.__wasFull = true; win.setKiosk(false); win.minimize(); }
  try {
    const refresh = await gcal.login(clientId, sec, (u) => shell.openExternal(u));
    store.set('gcal', { ...g, clientId, secret: enc(sec), refresh: enc(refresh) });
    const cals = await gcal.calendars(gcfg());
    store.set('gcal', { ...store.get('gcal'), cals: cals.filter((c) => c.primary).map((c) => c.id) });
    return true;
  } finally { if (win) { win.restore(); win.focus(); } }
});
// ---------- Spotify ----------
h('spotify:state', async () => {
  const c = store.get('spotify') || {};
  const out = { clientId: c.clientId || '', connected: !!c.refresh, sonosReady: !!sonos.spotifyTemplate(), redirect: spotify.REDIRECT };
  if (out.connected) { try { out.me = await spotify.me(); } catch (e) { out.error = e.message; } }
  return out;
});
h('spotify:login', async (clientId) => {
  if (!clientId) throw new Error('Client-ID eintragen');
  store.set('spotify', { ...(store.get('spotify') || {}), clientId });
  if (win && isFull()) { win.__wasFull = true; win.setKiosk(false); win.minimize(); }
  try {
    const refresh = await spotify.login(clientId, (u) => shell.openExternal(u));
    store.set('spotify', { ...(store.get('spotify') || {}), clientId, refresh: enc(refresh) });
    return true;
  } finally { if (win) { win.restore(); win.focus(); } }
});
h('spotify:logout', () => { spotify.logout(); const c = store.get('spotify') || {}; store.set('spotify', { clientId: c.clientId }); });
h('spotify:playlists', () => spotify.playlists());
h('spotify:playlist', (id) => spotify.playlistTracks(id));
h('spotify:liked', (off) => spotify.liked(off || 0));
h('spotify:recent', () => spotify.recent());
h('spotify:top', () => spotify.top());
h('spotify:search', (q) => spotify.search(q));
// erst direkt über Sonos (wie ein Favorit), sonst über Spotify Connect
h('spotify:play', async (u, item, following) => {
  try { await sonos.playSpotify(u, item, following || []); return 'sonos'; }
  catch (e1) {
    const room = (sonos.rooms().find((r) => r.uuid === u) || {}).name || '';
    try { await spotify.playConnect(room, item, following || []); return 'connect'; }
    catch (e2) {
      log('Spotify abspielen:', e1.message, '/', e2.message);
      if (e1.message === 'NO_TEMPLATE') throw new Error('Speichere in der Sonos-App einmal einen Spotify-Titel als Favorit – dann klappt es. (' + e2.message + ')');
      throw new Error(e1.message);
    }
  }
});
h('lyrics:get', (info) => lyrics.get(info));

// ---------- Warteschlange & eigene Listen ----------
async function resolveRef(u, item) {
  if (item.src === 'web') {
    const st = await stream.prepare(item.url, sonos.roomIp(u), (msg) => win && win.webContents.send('stream:status', msg));
    return sonos.fileRef(st);
  }
  return sonos.itemRef(item);
}
h('q:add', async (u, item, next) => sonos.queueAdd(u, await resolveRef(u, item), !!next));
h('q:list', (u) => sonos.queueList(u));
// Autoplay: letzter Titel der Warteschlange läuft → ähnliche neue Spotify-Titel anhängen
const autoBusy = new Set();
h('auto:extend', async (u) => {
  if (autoBusy.has(u)) return 0;
  autoBusy.add(u);
  try {
    const q = await sonos.queueList(u);
    if (!q.items.length || q.current < q.items.length) return 0; // es kommt noch etwas
    const hist = store.get('autoHist') || [];
    const exclude = new Set([...hist, ...q.items.map((t) => autoplay.key(t.sub, t.title))]);
    const seeds = q.items.slice(-6).map((t) => ({ artist: t.sub, title: t.title }));
    const sim = await autoplay.similar(seeds, exclude, 12);
    const items = (await autoplay.toSpotify(spotify, sim)).slice(0, 10);
    let n = 0;
    for (const it of items) { try { await sonos.queueAdd(u, await sonos.itemRef(it), false); n++; } catch (e) { log('Autoplay:', it.title, e.message); } }
    store.set('autoHist', [...hist, ...items.map((t) => autoplay.key(t.sub, t.title))].slice(-600));
    log('Autoplay:', sim.length, 'ähnliche gefunden,', n, 'angehängt');
    return n;
  } finally { autoBusy.delete(u); }
});
h('q:jump', (u, n) => sonos.queueJump(u, n));
h('q:remove', (u, n) => sonos.queueRemove(u, n));
h('q:clear', (u) => sonos.queueClear(u));
h('sonos:playmode', (u, m) => sonos.setPlayMode(u, m));
// Liste ab Eintrag „start“ abspielen; der Rest wird im Hintergrund angehängt
let listJob = null; // Fortschritt beim Einreihen (für die Anzeige der Warteschlange)
h('list:progress', () => listJob);
h('list:play', async (u, items, start) => {
  const list = items.slice(start || 0);
  if (!list.length) throw new Error('Liste ist leer');
  let i = 0, gen = null, lastErr = null;
  for (; i < list.length && gen === null; i++) {
    try { gen = await sonos.replaceAndPlay(u, await resolveRef(u, list[i])); } catch (e) { lastErr = e; log('Liste: übersprungen', list[i].title, e.message); }
  }
  if (gen === null) throw lastErr || new Error('Nichts abspielbar');
  listJob = { room: u, left: list.length - i };
  (async () => {
    for (; i < list.length; i++) {
      if (gen !== sonos.getQueueGen()) break;
      try { const ref = await resolveRef(u, list[i]); if (gen !== sonos.getQueueGen()) break; await sonos.queueAdd(u, ref, false); }
      catch (e) { log('Liste: übersprungen', list[i].title, e.message); }
      if (listJob) listJob.left = list.length - i - 1;
    }
    listJob = null;
  })();
  return true;
});
h('sonos:current', async (u) => {
  const it = await sonos.currentItem(u);
  const own = stream.lookup(it.fileUri);
  if (own && own.url) return { src: 'web', url: own.url, title: own.title, sub: own.artist, art: own.art };
  return it;
});
h('gcal:calendars', () => gcal.calendars(gcfg()));
h('gcal:select', (ids) => store.set('gcal', { ...(store.get('gcal') || {}), cals: ids }));
h('gcal:logout', () => { gcal.logout(); const g = store.get('gcal') || {}; store.set('gcal', { clientId: g.clientId, secret: g.secret }); });

h('weather', async (lat, lon) => {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,precipitation' +
    '&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
    '&timezone=Europe%2FBerlin&forecast_days=5';
  const r = await fetch(u);
  return r.json();
});

h('open:external', (target) => {
  if (/^https?:/i.test(target)) return shell.openExternal(target);
  return shell.openPath(target);
});

// ---------- Bildschirmschoner-Bilder ----------
const IMG = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
function saverDir() { return (store && store.get('saverDir')) || path.join(app.getPath('pictures'), 'WandDash Bildschirmschoner'); }
function listImages(dir, depth = 0, out = []) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return out; }
  for (const e of ents) {
    const f = path.join(dir, e.name);
    if (e.isDirectory() && depth < 2) listImages(f, depth + 1, out);
    else if (e.isFile() && IMG.test(e.name)) out.push(f);
    if (out.length > 2000) break;
  }
  return out;
}
h('saver:dir', () => saverDir());
h('saver:list', () => listImages(saverDir()).map((f) => ({ url: pathToFileURL(f).href, name: path.basename(f).replace(IMG, '') })));
h('saver:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Ordner für Bildschirmschoner', defaultPath: saverDir(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  store.set('saverDir', r.filePaths[0]);
  return r.filePaths[0];
});
h('saver:open', () => { fs.mkdirSync(saverDir(), { recursive: true }); if (win && isFull()) { win.__wasFull = true; win.setKiosk(false); win.minimize(); } return shell.openPath(saverDir()); });

h('app:quit', () => app.quit());
// Vollbild ⇄ Fenster
const isFull = () => !!win && (win.isKiosk() || win.isFullScreen());
function setFull(on) {
  if (!win) return false;
  if (on) { win.setKiosk(true); win.setFullScreen(true); }
  else { win.setKiosk(false); win.setFullScreen(false); win.setSize(1280, 853); win.center(); }
  return on;
}
h('app:windowed', () => setFull(false));
h('app:fullscreen', () => setFull(true));
h('app:toggleFull', () => setFull(!isFull()));
h('app:isFull', () => isFull());
