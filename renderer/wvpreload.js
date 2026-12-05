// Läuft in YouTube-/SoundCloud-Seiten im WandDash-Browser (und im unsichtbaren Listen-Player).
// - meldet, wenn die Seite etwas abspielt (damit andere Quellen anhalten)
// - greift auf Wunsch den Ton ab (Opus über den Browser-Encoder) und schickt ihn an WandDash → Sonos
const { ipcRenderer, webFrame } = require('electron');

webFrame.executeJavaScript(`(() => {
  if (window.__wdcap) return;
  const st = window.__wdcap = { on: false, known: new Set(), used: new WeakSet(), ctx: null, mix: null, proc: null, last: null };
  const post = (m) => window.postMessage(m, '*');
  const attach = (el) => {
    st.known.add(el);
    if (!st.on || st.used.has(el)) return;
    try {
      const s = el.captureStream ? el.captureStream() : null;
      if (!s) return;
      st.used.add(el);
      const add = () => { const t = s.getAudioTracks(); if (t.length) { try { st.ctx.createMediaStreamSource(new MediaStream(t)).connect(st.mix); } catch (e) {} } };
      add(); s.addEventListener('addtrack', add);
    } catch (e) { console.log('WDCAP-ERR ' + e.message); }
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { attach(this); st.last = this; return play.apply(this, arguments); };
  // „spielt“-Meldung (auch bei Autoplay)
  document.addEventListener('play', (e) => { if (e.target instanceof HTMLMediaElement) { st.known.add(e.target); st.last = e.target; attach(e.target); post({ wdplaying: 1 }); } }, true);
  document.addEventListener('pause', (e) => { if (e.target instanceof HTMLMediaElement) post({ wdpaused: 1 }); }, true);

  const start = async () => {
    if (st.on) return;
    st.on = true; st.used = new WeakSet();
    st.ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'playback' });
    try { await st.ctx.resume(); } catch (e) {}
    st.mix = st.ctx.createMediaStreamDestination();
    document.querySelectorAll('video,audio').forEach(attach); st.known.forEach(attach);
    // Kodierung übernimmt der Browser in einem eigenen Thread → stabil auch bei voller Seite
    post({ wdbegin: 1 });
    st.rec = new MediaRecorder(st.mix.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
    st.rec.ondataavailable = async (ev) => { if (ev.data && ev.data.size) post({ wdchunk: await ev.data.arrayBuffer() }); };
    st.rec.start(100);
  };
  const stop = () => {
    if (!st.on) return;
    st.on = false;
    try { st.rec.stop(); } catch (e) {}
    try { st.ctx.close(); } catch (e) {}
  };
  // Zustand des laufenden Mediums (für den Listen-Player)
  window.__wdState = () => {
    const els = [...document.querySelectorAll('video,audio'), ...st.known];
    const m = els.find((x) => !x.paused) || st.last || els[0];
    return m ? { t: m.currentTime || 0, d: isFinite(m.duration) ? m.duration : 0, p: !m.paused, ended: m.ended, ready: m.readyState } : null;
  };
  window.__wdPause = () => { document.querySelectorAll('video,audio').forEach((m) => m.pause()); st.known.forEach((m) => { try { m.pause(); } catch (e) {} }); const b = document.querySelector('.playControl.playing'); if (b) b.click(); };
  window.addEventListener('message', (e) => { if (e.data === 'wdcap:start') start(); if (e.data === 'wdcap:stop') stop(); });
  setInterval(() => document.querySelectorAll('video,audio').forEach(attach), 1500);
})()`).catch(() => {});

ipcRenderer.on('wdcap', (_e, cmd) => window.postMessage('wdcap:' + cmd, '*'));
window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data) return;
  if (e.data.wdbegin) ipcRenderer.send('cap:begin');
  if (e.data.wdchunk) ipcRenderer.send('cap:chunk', e.data.wdchunk);
  if (e.data.wdplaying) ipcRenderer.sendToHost('wd:playing');
  if (e.data.wdpaused) ipcRenderer.sendToHost('wd:paused');
});
