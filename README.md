# Weltkenner

Web-App zum Lernen der Länder und Hauptstädte, optimiert für das iPhone. Kein Server, kein Login; alles bleibt auf dem Gerät.

- `npm install`, dann `npm run dev` zum Entwickeln, `npm run build` für die fertige Version in `dist/`
- `npm test` prüft die Lernlogik
- Funfacts und Hauptstädte: `data/facts/*.json`, danach `node scripts/build-countries.mjs --strict`
- Karte: `npm run data` erzeugt `public/geo.json` neu (braucht die Natural-Earth-Dateien in `data/raw/`)
- Lernregeln und Quellen: `docs/LERNMETHODEN.md`

Karte: Natural Earth (gemeinfrei). Satellitenbild: NASA Blue Marble (gemeinfrei), aufbereitet mit `scripts/build-texture.mjs`. Flaggen: flag-icons (MIT). Länderliste: world-countries (ODbL).

## Schrift

Die veröffentlichte Version nutzt Figtree (SIL Open Font License). Liegen lokal `src/proxima.css` und `public/fonts` vor, verwendet der Build stattdessen Proxima Nova. Beides ist gitignored, weil Proxima Nova für Websites eine Webfont-Lizenz braucht.

## Veröffentlichen

Jeder Push auf `main` testet, baut und veröffentlicht über GitHub Actions auf GitHub Pages.
