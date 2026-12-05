// Einfacher JSON-Speicher im Benutzerordner der App
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  wledManual: [],            // zusätzlich manuell eingetragene IPs
  wledNames: {},             // ip -> eigener Name
  scenes: [
    { id: 's1', name: 'Kino', data: null },
    { id: 's2', name: 'Party', data: null },
    { id: 's3', name: 'Gemütlich', data: null },
    { id: 's4', name: 'Gute Nacht', data: null }
  ],
  quick: [
    { id: 'q1', name: 'Rezepte', type: 'url', target: 'https://www.chefkoch.de' },
    { id: 'q2', name: 'YouTube', type: 'url', target: 'https://www.youtube.com' }
  ],
  shopping: [],              // {id, text, done}
  shoppingFreq: {},          // text -> Anzahl
  timers: [],                // laufende Timer {id, label, end, total}
  alarm: {
    enabled: false,
    days: { 1: '06:30', 2: '06:30', 3: '06:30', 4: '06:30', 5: '06:30', 6: null, 0: null },
    sunriseMin: 25,
    music: true,
    musicRoom: null,
    musicFav: null,
    musicVol: 18
  },
  calendars: [],             // iCal-Links
  weather: { name: 'Nideggen', lat: 50.6897, lon: 6.4836 },
  idleMin: 3,
  brightness: { auto: true, manual: 70, min: 8, max: 100, idleMax: 25 },
  coverSync: false,
  lastFav: {}                // room -> zuletzt gestarteter Favorit
};

class Store {
  constructor(dir) {
    this.file = path.join(dir, 'wanddash.json');
    this.data = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      this.data = { ...this.data, ...raw };
    } catch (_) {}
    this.t = null;
  }
  get(key) { return key ? this.data[key] : this.data; }
  set(key, val) {
    this.data[key] = val;
    clearTimeout(this.t);
    this.t = setTimeout(() => this.flush(), 400);
    return val;
  }
  flush() {
    try {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (e) { console.error('Speichern fehlgeschlagen', e); }
  }
}

module.exports = Store;
