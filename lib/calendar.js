// Google Kalender (oder jeder andere) über die geheime iCal-Adresse
const ical = require('node-ical');

const dayKey = (d) => d.toISOString().slice(0, 10);

async function load(urls, days = 7) {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const to = new Date(from); to.setDate(to.getDate() + days);
  const out = [];
  for (const raw of urls) {
    if (!raw) continue;
    const url = raw.trim().replace(/^webcal:/i, 'https:');
    try {
      const r = await fetch(url);
      const data = ical.sync.parseICS(await r.text());
      for (const ev of Object.values(data)) {
        if (ev.type !== 'VEVENT' || !ev.start) continue;
        const allDay = ev.datetype === 'date' || ev.start.dateOnly;
        const dur = (ev.end ? +ev.end : +ev.start) - +ev.start;
        const push = (s, e, src) => {
          if (e <= from || s >= to) return;
          out.push({ title: src.summary || '(ohne Titel)', start: +s, end: +e, allDay, location: src.location || '' });
        };
        if (ev.rrule) {
          const occ = ev.rrule.between(new Date(+from - 86400000), to, true);
          for (const o of occ) {
            let s = new Date(o);
            if (allDay) s = new Date(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
            if (ev.exdate && Object.values(ev.exdate).some((x) => dayKey(new Date(x)) === dayKey(s))) continue;
            const ov = ev.recurrences && ev.recurrences[dayKey(s)];
            if (ov) push(ov.start, ov.end || new Date(+ov.start + dur), ov);
            else push(s, new Date(+s + dur), ev);
          }
        } else {
          push(ev.start, ev.end || new Date(+ev.start + dur), ev);
        }
      }
    } catch (e) { console.error('Kalender', url, e.message); }
  }
  return out.sort((a, b) => a.start - b.start);
}

module.exports = { load };
