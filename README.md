# WandDash

Wand-Dashboard für das Surface Go: WLED, Sonos, Szenen, Timer, Einkauf, Wecker, Wetter und Google Kalender.
Läuft komplett auf dem Tablet, ohne Server und ohne Cloud.

## Installieren
1. Surface aus dem **S-Modus** holen (Microsoft Store → „Aus S-Modus wechseln“, kostenlos), sonst startet keine .exe.
2. `WandDash-1.0.0-win-x64.zip` z. B. nach `C:\WandDash` entpacken → `WandDash.exe` starten.
3. Windows-Firewall-Abfrage **erlauben (Private Netzwerke)**, sonst findet die App Sonos und WLED nicht.
4. Autostart: Verknüpfung zu `WandDash.exe` in `shell:startup` legen (die Installer-Version macht das selbst).

Installer (.exe) bauen: Repo auf GitHub pushen → Actions → „Windows-Build“ starten.

## Bedienung
- **Szenen:** tippen = abrufen, gedrückt halten = aktuellen Zustand von Licht + Sonos speichern
- **Licht-Kachel:** tippen = an/aus, gedrückt halten = Einstellungen dieser Leiste
- **Musik-Farbe:** eingeschaltete Leisten übernehmen die Farbe vom Albumcover
- **Sonos:** spielt deine Sonos-Favoriten (Spotify, SoundCloud, Radio … alles, was dort gespeichert ist)
- **Kalender:** Google Kalender → Einstellungen → Kalender → „Privatadresse im iCal-Format“ → unter Mehr einfügen
- **Wecker:** Sonnenaufgang über alle Leisten, danach Musik mit langsam steigender Lautstärke
- **Beenden:** Mehr → „Beenden“ gedrückt halten

## Entwicklung
```
npm install
npm run dev      # im Fenster
npm start        # Vollbild/Kiosk
```
Daten liegen in `%APPDATA%\WandDash\wanddash.json`.
