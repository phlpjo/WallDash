// Sprachsteuerung (offline, Vosk): Mikro-Knopf oder dauerhaft mit „Computer …“
// Zwei Erkenner laufen parallel: frei (für Einkaufsliste) und mit fester Befehlsliste (genauer für Licht/Musik/Timer).
(function () {
  const WAKE = 'computer';
  const ZAHL = { ein: 1, eine: 1, einen: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100 };
  const EINER = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
  // „fünfundzwanzig“ → 25
  function zahl(w) {
    if (/^\d+$/.test(w)) return +w;
    if (ZAHL[w] != null) return ZAHL[w];
    const m = w.match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)$/);
    return m ? EINER.indexOf(m[1]) + ZAHL[m[2]] : null;
  }
  const TIMER_N = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90];
  const zahlWort = (n) => {
    for (const [w, v] of Object.entries(ZAHL)) if (v === n && w !== 'ein' && w !== 'einen' && w !== 'eins') return w;
    const e = n % 10, z = n - e; return EINER[e] + 'und' + Object.keys(ZAHL).find((k) => ZAHL[k] === z);
  };
  const KLEIN = new Set(['und', 'oder', 'für', 'mit', 'von', 'ohne', 'zum', 'zur', 'der', 'die', 'das', 'den', 'dem', 'vom', 'aus', 'in', 'im']);
  // „zwei liter milch“ → „2 Liter Milch“
  function artikel(t) {
    const w = t.trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '';
    const n = zahl(w[0]); if (n != null && w.length > 1) w[0] = String(n);
    return w.map((x, i) => (KLEIN.has(x) && i > 0 ? x : x.charAt(0).toUpperCase() + x.slice(1))).join(' ');
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

  // Befehlsliste für den zweiten Erkenner – aus den aktuellen Namen gebaut
  function grammar(ctx) {
    const g = ['licht an', 'licht aus', 'alle lichter an', 'alle lichter aus', 'lichter an', 'lichter aus', 'licht heller', 'licht dunkler',
      'alles aus', 'musik an', 'musik aus', 'musik stopp', 'pause', 'weiter', 'nächstes lied', 'nächster titel', 'vorheriges lied', 'letztes lied', 'lauter', 'leiser'];
    for (const n of ctx.lights || []) { const x = norm(n); if (x) g.push(x + ' an', x + ' aus'); }
    for (const n of ctx.scenes || []) { const x = norm(n); if (x) g.push('szene ' + x); }
    g.push('timer eine minute');
    for (const n of TIMER_N.slice(1)) g.push('timer ' + zahlWort(n) + ' minuten');
    return [...g, ...g.map((x) => WAKE + ' ' + x), '[unk]'];
  }

  // Text → Aktion. ctx: { lights: [names], scenes: [names], lists: [{id,name}] }
  function parse(open, cmd, ctx) {
    let t = norm(open), c = norm(String(cmd || '').replace(/\[unk\]/g, ' '));
    const woke = t.startsWith(WAKE + ' ') || c.startsWith(WAKE + ' ');
    t = t.replace(new RegExp('^' + WAKE + '\\s+'), ''); c = c.replace(new RegExp('^' + WAKE + '\\s+'), '');
    // 1) Einkauf: „kartoffeln (und milch) auf die einkaufsliste / auf die drogerieliste / auf drogerie“
    const lists = ctx.lists || [];
    const m = t.match(/^(?:bitte\s+)?(?:setz(?:e)?|schreib(?:e)?|pack(?:e)?|tu|füg(?:e)?|notier(?:e)?)?\s*(.+?)\s+(?:auf|zur|zu|in)\s+(?:die\s+|den\s+|der\s+|meine\s+)?(.+?)(?:\s+(?:hinzu|setzen|schreiben|drauf|dazu))?$/);
    if (m) {
      const ziel = m[2].replace(/\s+/g, '');
      const named = lists.find((l) => { const n = norm(l.name).replace(/\s+/g, ''); return n && (ziel === n || ziel === n + 'liste' || ziel === 'liste' + n || ziel.includes(n)); });
      if (named || /liste|einkauf/.test(ziel)) {
        const items = m[1].split(/\s*,\s*|\s+und\s+/).map(artikel).filter(Boolean);
        const list = named || lists[0] || { id: 'main', name: 'Einkauf' };
        if (items.length) return { type: 'shop', items, list, woke, text: t };
      }
    }
    // 2) feste Befehle – erst der Befehls-Erkenner (genauer), dann der freie Text
    const known = new Set(grammar(ctx).filter((x) => x !== '[unk]' && !x.startsWith(WAKE + ' ')));
    const cand = [c, t].filter((x) => x && known.has(x));
    const x = cand[0] || t;
    const r = (type, extra) => ({ type, woke, text: x, ...extra });
    if (/^(alle )?licht(er)? an$/.test(x)) return r('light', { on: true });
    if (/^(alle )?licht(er)? aus$/.test(x)) return r('light', { on: false });
    if (/^licht (heller|dunkler)$/.test(x)) return r('bright', { delta: /heller/.test(x) ? 50 : -50 });
    if (x === 'alles aus') return r('alloff');
    if (/^(musik (an|weiter|start)|weiter)$/.test(x)) return r('music', { action: 'play' });
    if (/^(musik (aus|stopp|stop|pause)|pause|stopp)$/.test(x)) return r('music', { action: 'pause' });
    if (/^nächste[rs]? (lied|titel|song)$/.test(x)) return r('music', { action: 'next' });
    if (/^(vorherige[rs]?|letzte[rs]?) (lied|titel|song)$/.test(x)) return r('music', { action: 'prev' });
    if (/^(lauter|leiser)$/.test(x)) return r('volume', { delta: x === 'lauter' ? 10 : -10 });
    let tm = x.match(/^timer (?:auf |für )?(\S+) minuten?$/);
    if (tm && zahl(tm[1]) != null) return r('timer', { min: zahl(tm[1]) });
    const sc = x.match(/^szene (.+)$/);
    if (sc) { const s = (ctx.scenes || []).find((n) => norm(n) === sc[1]); if (s) return r('scene', { name: s }); }
    const ln = x.match(/^(.+) (an|aus)$/);
    if (ln) { const l = (ctx.lights || []).find((n) => norm(n) === ln[1]); if (l) return r('lightone', { name: l, on: ln[2] === 'an' }); }
    return { type: 'none', woke, text: t || c };
  }

  const api = { parse, grammar, artikel, zahl, WAKE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.VoiceParse = api;
})();

// ---------- Erkennung im Tablet (nur im Browser-Teil) ----------
if (typeof window !== 'undefined' && typeof S !== 'undefined') {
  S.voice = { ok: null, on: false, busy: false };
  const V = { model: null, ctx: null, stream: null, proc: null, recOpen: null, recCmd: null, gramSig: '', res: {}, timer: null, until: 0 };

  const vctx = () => ({
    lights: S.wled.map((w) => w.name).filter(Boolean),
    scenes: (S.st.scenes || []).map((s) => s.name).filter(Boolean),
    lists: (typeof shopLists === 'function' ? shopLists() : [{ id: 'main', name: 'Einkauf' }])
  });
  const always = () => !!S.st.voiceAlways;

  function pill(text, sub) {
    let el = document.getElementById('vpill');
    if (!el) { el = document.createElement('div'); el.id = 'vpill'; el.addEventListener('click', () => voiceStop()); document.body.appendChild(el); }
    el.innerHTML = text ? `<span class="vdot"></span><span>${esc(text)}</span>${sub ? `<span class="vsub">${esc(sub)}</span>` : ''}` : '';
    el.classList.toggle('show', !!text);
  }
  function beep(f = 880) {
    try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.value = 0.06; o.connect(g); g.connect(a.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.18); o.stop(a.currentTime + 0.2); setTimeout(() => a.close(), 400); } catch (_) {}
  }
  function loadScript() {
    if (window.Vosk) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = '../node_modules/vosk-browser/dist/vosk.js'; s.onload = res; s.onerror = () => rej(new Error('Spracherkennung fehlt')); document.head.appendChild(s); });
  }
  async function ensureModel() {
    let st = await call('voice:state');
    if (st.status !== 'ready') {
      st = await call('voice:prepare');
      if (st.status !== 'ready') {
        pill('Sprachmodell wird geladen …', 'einmalig ca. 45 MB');
        st = await new Promise((res) => {
          const iv = setInterval(async () => {
            const s2 = await call('voice:state').catch(() => ({}));
            if (s2.status === 'downloading') pill('Sprachmodell wird geladen …', (s2.progress || 0) + ' %');
            if (s2.status === 'extracting') pill('Sprachmodell wird entpackt …');
            if (s2.status === 'ready' || s2.status === 'error') { clearInterval(iv); res(s2); }
          }, 800);
        });
        if (st.status !== 'ready') { pill(''); throw new Error(st.error || 'Sprachmodell nicht verfügbar'); }
      }
    }
    if (V.model) return;
    pill('Spracherkennung startet …');
    await loadScript();
    V.model = await Vosk.createModel(st.url, -1);
  }
  function makeCmdRecognizer() {
    const g = VoiceParse.grammar(vctx()), sig = JSON.stringify(g);
    if (V.recCmd && sig === V.gramSig) return;
    try { V.recCmd && V.recCmd.remove(); } catch (_) {}
    V.recCmd = new V.model.KaldiRecognizer(16000, sig); V.gramSig = sig;
    V.recCmd.on('result', (m) => onResult('cmd', m.result.text));
  }
  async function ensureMic() {
    if (V.proc) return;
    V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    V.ctx = new AudioContext({ sampleRate: 16000 });
    const src = V.ctx.createMediaStreamSource(V.stream);
    V.proc = V.ctx.createScriptProcessor(4096, 1, 1);
    V.proc.onaudioprocess = (e) => {
      if (!S.voice.on) return;
      const d = e.inputBuffer.getChannelData(0);
      try { V.recOpen.acceptWaveformFloat(d.slice(), V.ctx.sampleRate); V.recCmd.acceptWaveformFloat(d.slice(), V.ctx.sampleRate); } catch (_) {}
    };
    src.connect(V.proc); const mute = V.ctx.createGain(); mute.gain.value = 0; V.proc.connect(mute); mute.connect(V.ctx.destination);
    V.recOpen = new V.model.KaldiRecognizer(16000);
    V.recOpen.on('result', (m) => onResult('open', m.result.text));
    V.recOpen.on('partialresult', (m) => { const p = m.result.partial; if (p && !always()) pill('Ich höre …', p); });
    makeCmdRecognizer();
  }
  // beide Erkenner liefern ihr Ergebnis kurz nacheinander → kurz sammeln, dann auswerten
  function onResult(kind, text) {
    V.res[kind] = text || '';
    clearTimeout(V.res.t);
    const go = () => { const o = V.res.open || '', c = V.res.cmd || ''; V.res = {}; if (o.trim() || c.replace(/\[unk\]/g, '').trim()) handle(o, c); };
    if ('open' in V.res && 'cmd' in V.res) go(); else V.res.t = setTimeout(go, 1500); // auf den zweiten Erkenner kurz warten
  }
  async function handle(open, cmd) {
    const a = VoiceParse.parse(open, cmd, vctx());
    if (always() && !S.voice.ptt) {
      // Dauerhören: nur nach dem Weckwort – „Computer“ allein öffnet ein kurzes Fenster für den Befehl
      if (a.type === 'none' && a.woke && !a.text.replace(/\s/g, '')) { V.until = Date.now() + 7000; beep(); pill('Ja?'); setTimeout(() => { if (Date.now() > V.until - 100) pill(''); }, 7000); return; }
      if (!a.woke && Date.now() > V.until) return;
    }
    V.until = 0;
    const ok = await run(a);
    if (ok) beep(1175); else if (S.voice.ptt || a.woke) toast(`🎤 „${a.text}“ – nicht verstanden`);
    if (S.voice.ptt) voiceStop(); else pill('');
  }
  async function run(a) {
    const room = typeof sbRoom === 'function' ? sbRoom() : S.room;
    switch (a.type) {
      case 'shop': {
        // bekannte Artikel bevorzugen: „Nutter“ → „Butter“, wenn Butter schon mal auf der Liste stand
        const known = [...new Set([...Object.keys(S.st.shoppingFreq || {}), ...(S.st.shopping || []).map((i) => i.text)])];
        const lev = (x, y) => { const d = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 1; j <= y.length; j++) d[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return d[x.length][y.length]; };
        a.items = a.items.map((it) => { const l = it.toLowerCase(); let best = null, bd = 9; for (const k of known) { const dd = lev(l, k.toLowerCase()); if (dd < bd) { bd = dd; best = k; } } return best && bd > 0 && bd <= (l.length >= 7 ? 2 : l.length >= 4 ? 1 : 0) ? best : it; });
      }
        await shopOp(a.items.map((text) => ({ op: 'add', id: uid(), text, list: a.list.id })));
        toast(`🛒 ${a.items.join(', ')} → ${a.list.name}`); if (S.tab === 'einkauf') render(true); return true;
      case 'light': await setWled(allIps(), { on: a.on, transition: 8 }); toast(`💡 Licht ${a.on ? 'an' : 'aus'}`); render(); return true;
      case 'lightone': { const w = S.wled.find((x) => x.name === a.name); if (!w) return false; await setWled([w.ip], { on: a.on, transition: 8 }); toast(`💡 ${a.name} ${a.on ? 'an' : 'aus'}`); render(); return true; }
      case 'bright': {
        const ws = S.wled.filter((w) => w.on && w.online); if (!ws.length) return false;
        for (const w of ws) await setWled([w.ip], { bri: Math.max(5, Math.min(255, (w.bri || 128) + a.delta)), transition: 6 });
        toast(`💡 ${a.delta > 0 ? 'heller' : 'dunkler'}`); render(); return true;
      }
      case 'alloff': await allOff(); toast('Alles aus'); return true;
      case 'music': if (!room) return false; await sonos('sonos:transport', room, a.action); toast({ play: '▶ Musik', pause: '⏸ Pause', next: '⏭ Nächster Titel', prev: '⏮ Vorheriger Titel' }[a.action]); return true;
      case 'volume': {
        const rs = activeRooms();
        for (const r of rs) { const v = Math.max(0, Math.min(100, (S.status[r.uuid]?.volume || 0) + a.delta)); if (S.status[r.uuid]) S.status[r.uuid].volume = v; call('sonos:volume', r.uuid, v).catch(() => {}); }
        toast(a.delta > 0 ? '🔊 lauter' : '🔉 leiser'); render(); return true;
      }
      case 'timer': startTimer(a.min * 60); toast(`⏱ Timer ${a.min} min`); return true;
      case 'scene': { const sc = (S.st.scenes || []).find((s) => s.name === a.name); if (!sc) return false; await applyScene(sc); toast(`Szene ${a.name}`); return true; }
      default: return false;
    }
  }
  async function start(ptt) {
    if (S.voice.busy) return;
    S.voice.busy = true;
    try {
      await ensureModel();
      await ensureMic();
      makeCmdRecognizer();
      S.voice.ok = true; S.voice.on = true; S.voice.ptt = ptt;
      if (V.ctx.state === 'suspended') await V.ctx.resume();
      if (ptt) { beep(); pill('Ich höre …', 'z. B. „Kartoffeln auf die Einkaufsliste“'); clearTimeout(V.timer); V.timer = setTimeout(() => voiceStop(true), 9000); }
      else pill('');
    } catch (e) {
      pill(''); S.voice.on = false;
      toast('Sprache: ' + (/Permission|NotAllowed|NotFound/i.test(e.name || e.message) ? 'kein Mikrofon' : e.message));
    } finally { S.voice.busy = false; }
  }
  // Knopf: einmal zuhören
  window.voiceListen = () => { if (S.voice.on && S.voice.ptt) { voiceStop(); return; } start(true); };
  window.voiceStop = (timeout) => {
    clearTimeout(V.timer);
    if (S.voice.ptt) { S.voice.ptt = false; if (!always()) S.voice.on = false; }
    pill(timeout ? '' : '');
    if (!always() && V.stream && !S.voice.on) { V.stream.getTracks().forEach((t) => t.stop()); try { V.ctx.close(); } catch (_) {} V.proc = null; V.stream = null; V.ctx = null; try { V.recOpen.remove(); V.recCmd.remove(); } catch (_) {} V.recOpen = V.recCmd = null; V.gramSig = ''; }
  };
  // Dauerhören an/aus (Einstellung)
  window.voiceAlwaysApply = () => { if (always()) start(false); else { S.voice.on = false; voiceStop(); } };
  // Namen geändert (Leisten, Szenen) → Befehlsliste neu
  setInterval(() => { if (V.model && V.recOpen) makeCmdRecognizer(); }, 60000);
  setTimeout(() => { if (always()) start(false); }, 8000);
}
