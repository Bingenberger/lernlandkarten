# Lernlandkarten-Generator

Läuft vollständig im Browser, ohne Konto und ohne Server. Was das Werkzeug können soll, steht in `LERNLANDKARTEN-GENERATOR.md`.

**Stand:** Die Schritte 1 (Fundament), 2 (Stilrahmen, abgenommen), 3 (Dorf), 4 (Editor), 5 (Druckexport), 6 (Wald) und 7 (digitaler Export: HTML-Datei und SCORM 1.2) sind fertig, dazu vier weitere Landschaften aus Schritt 8: Inseln, Bergpfad, Weltraum und Bauernhof. Auch der Kacheldruck ist fertig: eine große Karte auf mehreren A4- oder A3-Blättern mit Klebeplan. Offen ist der Test des SCORM-Pakets in Moodle und LearningView; geprüft ist es bisher nur mit einer nachgebauten Plattform.

```bash
npm install
npm run dev        # ausprobieren, Adresse steht im Terminal
npm test           # Tests
npm run pruefen    # Typen prüfen
npm run build      # fertiger Ordner dist/, auch für nginx
```

Der Ordner `dist/` braucht einen Webserver; ein Doppelklick auf `index.html` genügt nicht.
Die Browserproben laufen gegen das fertige Build: `PW_PATH=<Pfad zu playwright> node tests/browser.mjs`, für den Editor `tests/editor.mjs`, für den Druck `tests/druck.mjs` (braucht zusätzlich poppler-utils), für die digitale Karte `tests/digital.mjs`, für die Wegverläufe `tests/verlauf.mjs`.

| Ordner | Inhalt |
|---|---|
| `src/kern/` | Datenmodell, Import, Layout, Textsatz, Farben, Speicher (ohne Oberfläche) |
| `src/szenarien/<name>/` | ein Szenario: `szenario.json` und SVG-Dateien; neue Ordner werden beim Bauen gefunden |
| `src/kern/layout*.ts` | die vier Wegverläufe; gemeinsame Bausteine in `bloecke.ts`, `layout.ts` prüft auf Überlappungen und sucht Abwandlungen |
| `src/ansicht/` | Oberfläche und Kartenbild |
| `src/kinder/` | die antippbare Karte für Kinder, ohne Svelte; wird beim Bauen zu einem Skript zusammengefasst und in die exportierte Datei eingebettet |
| `src/schriften/` | Acht freie Schriften (OFL), Liste in `index.ts`; `druck/` enthält dieselben Schriften als TTF für PDF, PNG und SVG (`werkzeuge/schriften.py`) |
| `muster/` | Musterblatt (`werkzeuge/muster.py`) und Übersichten aller Grafiken, je Landschaft eine Datei, zum Beispiel `inseln.html` |
| `werkzeuge/<landschaft>.py` | zeichnet alle Grafiken einer Landschaft samt `szenario.json` und Übersicht neu; gemeinsame Bausteine in `zeichnen.py` |
| `referenz/` | Vorlage „Deutsch Klasse 1“; liegt nur auf dem eigenen Rechner und wird nicht veröffentlicht |

## Veröffentlichen

`.github/workflows/veroeffentlichen.yml` prüft und baut die Seite bei jedem Push auf `main` und stellt sie auf GitHub Pages bereit. Dafür muss im Projekt auf GitHub einmal unter Settings, Pages als Source „GitHub Actions“ gewählt sein. Schlägt eine Prüfung fehl, bleibt die bisherige Seite online.

`lizenzen.html` entsteht beim Bauen aus den verwendeten Paketen (`werkzeuge/lizenzen.ts`).

`impressum.html` und `datenschutz.html` entstehen ebenfalls beim Bauen (`werkzeuge/rechtliches.ts`). Name, Anschrift und Kontakt stehen nicht im Projekt: Lokal kommen sie aus `impressum.json` (Vorlage: `impressum.beispiel.json`), auf GitHub aus dem Secret `IMPRESSUM` mit demselben Inhalt (Settings, Secrets and variables, Actions). Fehlen sie auf GitHub, bricht der Bau ab. Lokal erscheinen dann Platzhalter.

## Lizenz

Code, Texte und Grafiken stehen unter [CC0 1.0](LICENSE): Du darfst sie ohne Nachfrage und ohne Namensnennung benutzen, verändern und weitergeben. Die Schriften stehen unter der SIL Open Font License (`src/schriften/LIZENZ.txt`), die Programmbibliotheken unter ihren eigenen Lizenzen (`lizenzen.html`).
