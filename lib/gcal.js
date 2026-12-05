// Google Kalender per Anmeldung (OAuth, nur Lesezugriff) – kein öffentlicher Link nötig
const http = require('http');
const crypto = require('crypto');

const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const PORT = 53682;
const REDIRECT = `http://127.0.0.1:${PORT}`;
let access = null, accessExp = 0;

const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Anmeldung im normalen Browser, Rückmeldung an einen lokalen Port (127.0.0.1)
function login(clientId, secret, openUrl) {
  return new Promise((resolve, reject) => {
    const verifier = b64url(crypto.randomBytes(48));
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
    const state = b64url(crypto.randomBytes(16));
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.writeHead(404); return res.end(); }
      const code = u.searchParams.get('code');
      const ok = code && u.searchParams.get('state') === state;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<html><body style="font-family:sans-serif;background:#000;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh"><h2>${ok ? 'Fertig – du kannst dieses Fenster schließen.' : 'Anmeldung abgebrochen.'}</h2></body></html>`);
      srv.close(); clearTimeout(tm);
      if (!ok) return reject(new Error(u.searchParams.get('error') || 'Anmeldung abgebrochen'));
      try {
        const r = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code, client_id: clientId, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier })
        });
        const j = await r.json();
        if (!j.refresh_token) throw new Error(j.error_description || j.error || 'Kein Zugangsschlüssel erhalten');
        access = j.access_token; accessExp = Date.now() + (j.expires_in - 60) * 1000;
        resolve(j.refresh_token);
      } catch (e) { reject(e); }
    });
    let redirect = '';
    const tm = setTimeout(() => { srv.close(); reject(new Error('Zeit abgelaufen')); }, 5 * 60000);
    // fester Port, damit auch ein Client vom Typ „Webanwendung“ funktioniert (Weiterleitungs-URI dort eintragen)
    srv.on('error', (e) => { clearTimeout(tm); reject(new Error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt – WandDash neu starten` : e.message)); });
    srv.listen(PORT, '127.0.0.1', () => {
      redirect = REDIRECT;
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: SCOPE,
        access_type: 'offline', prompt: 'consent', code_challenge: challenge, code_challenge_method: 'S256', state
      });
      openUrl(url);
    });
  });
}

async function token(cfg) {
  if (access && Date.now() < accessExp) return access;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.secret, refresh_token: cfg.refresh, grant_type: 'refresh_token' })
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(j.error === 'invalid_grant' ? 'Google-Anmeldung abgelaufen – bitte neu anmelden' : (j.error_description || j.error || 'Google-Fehler'));
  access = j.access_token; accessExp = Date.now() + (j.expires_in - 60) * 1000;
  return access;
}
const api = async (cfg, path) => {
  const r = await fetch('https://www.googleapis.com/calendar/v3' + path, { headers: { Authorization: 'Bearer ' + (await token(cfg)) } });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'Google-Fehler');
  return j;
};

async function calendars(cfg) {
  const j = await api(cfg, '/users/me/calendarList?minAccessRole=reader');
  return (j.items || []).map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor, primary: !!c.primary }));
}

async function events(cfg, ids, days = 7) {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const to = new Date(from); to.setDate(to.getDate() + days);
  const out = [];
  for (const id of ids) {
    try {
      const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '100' });
      const j = await api(cfg, `/calendars/${encodeURIComponent(id)}/events?${q}`);
      for (const e of j.items || []) {
        if (e.status === 'cancelled') continue;
        const allDay = !!e.start?.date;
        const s = allDay ? new Date(e.start.date + 'T00:00:00') : new Date(e.start.dateTime);
        const en = allDay ? new Date(e.end.date + 'T00:00:00') : new Date(e.end.dateTime);
        out.push({ title: e.summary || '(ohne Titel)', start: +s, end: +en, allDay, location: e.location || '' });
      }
    } catch (e) { if (/abgelaufen/.test(e.message)) throw e; }
  }
  return out;
}

function logout() { access = null; accessExp = 0; }

module.exports = { REDIRECT, login, calendars, events, logout };
