# Fundament und Musterblatt – Umsetzungsplan

> Umsetzung direkt in der laufenden Sitzung (superpowers:executing-plans). Der Ordner ist kein Git-Repository; es wird nichts committet, solange das niemand wünscht.

**Ziel:** Aus einer Kompetenzliste entsteht im Browser eine automatisch angeordnete Lernlandkarte, die gespeichert und als Datei weitergegeben werden kann. Dazu Stilrahmen und Musterblatt zur Abnahme.

**Aufbau:** Reine TypeScript-Module in `src/kern/` (ohne DOM, testbar), Szenarien als Ordner in `src/szenarien/`, Svelte-Oberfläche in `src/ansicht/`. Die Karte ist ein SVG in Millimetern.

**Technik:** Vite, TypeScript, Svelte 5, Vitest, read-excel-file; Browserprobe mit Playwright.

**Grundlage:** `docs/superpowers/specs/2026-12-23-fundament-und-musterblatt-design.md`, `LERNLANDKARTEN-GENERATOR.md`

## Für alle Aufgaben

- Keine Anfrage nach außen zur Laufzeit; im Build per Content-Security-Policy erzwungen.
- Bezugsfläche: A3, 420 × 297 mm quer, 297 × 420 mm hoch. A4 bis A1 haben dasselbe Seitenverhältnis, darum ändert das Papierformat nur die gedruckte Größe, nicht die Positionen.
- Kompetenz-Objekte haben in jedem Szenario dieselbe Grundfläche (50 × 46 mm × Maßstab). So lässt ein Szenariowechsel die Positionen unberührt.
- Kleinste gedruckte Schrift: 3,2 mm (etwa 9 pt). Darunter Warnung mit Formatvorschlag.
- Oberfläche auf Deutsch, Anrede „du“.

## Worauf besonders zu achten ist

1. Aus Word kopiert, Leerzeile nach jeder Zeile: „Ich …“-Zeilen gehören zum Bereich davor. (Aufgabe 2)
2. Zwei Spalten aus Excel ins Textfeld kopiert (Tabulatoren): wie eine Tabelle lesen. (Aufgabe 2)
3. CSV aus deutschem Excel: Semikolon und Windows-1252, Umlaute bleiben heil. (Aufgabe 3)
4. Sehr ungleiche Listen (1 Bereich mit 25 Kompetenzen, 12 Bereiche mit je 1): Karte ohne Überlappung. (Aufgabe 4)
5. Browserspeicher voll oder ein Eintrag kaputt: Meldung, die übrigen Karten bleiben erreichbar. (Aufgabe 5)

## Aufgabe 1: Projekt und Datenmodell

Dateien: `package.json`, `vite.config.ts`, `tsconfig.json`, `svelte.config.js`, `index.html`, `src/kern/modell.ts`, `src/kern/datei.ts`, `tests/datei.test.ts`

- `neueKarte(): Karte`, `neueId(karte, 'b' | 'k'): string`
- `leseDatei(text: string): { ok: true; karte: Karte; hinweise: string[] } | { ok: false; fehler: string }`
- `migriere(roh, ziel?, schritte?)` wendet `MIGRATIONEN[von]` der Reihe nach an
- [ ] Tests: Hin- und Rückweg gleich; kein JSON, fremdes JSON und neuere `formatVersion` geben verständliche Fehler; Migrationskette läuft in Reihenfolge; doppelte IDs werden ersetzt und das Layout verworfen; ungültige Farben fallen auf den Standard zurück

## Aufgabe 2: Textimport

Dateien: `src/kern/import-text.ts`, `tests/import-text.test.ts`

- `leseText(text: string): ImportBereich[]` mit `ImportBereich = { name: string; kompetenzen: string[] }`
- [ ] Tests: Beispiel aus 7.1; `#` und `:`; Aufzählungen und Nummern entfernt, „3 Wörter“ und „10.000“ bleiben; keine Bereiche ergibt einen Bereich mit leerem Namen; Punkte 1 und 2 von oben; gleichnamige Bereiche werden zusammengeführt

## Aufgabe 3: Tabellenimport

Dateien: `src/kern/import-tabelle.ts`, `tests/import-tabelle.test.ts`, `public/vorlage-kompetenzen.xlsx`

- `leseZeilen(zeilen: unknown[][]): ImportBereich[]`, `leseCsv(bytes: Uint8Array): string[][]`, `leseTabellenDatei(datei: File): Promise<{ bereiche; hinweise }>`
- [ ] Tests: Kopfzeile, leere Spalte A, nur eine Spalte gefüllt, echte `.xlsx`, Punkt 3 von oben, `.xls` gibt eine Anleitung statt eines Absturzes

## Aufgabe 4: Automatisches Layout und Texteinpassung

Dateien: `src/kern/layout.ts`, `src/kern/geometrie.ts`, `src/kern/textsatz.ts`, `tests/layout.test.ts`, `tests/textsatz.test.ts`

- `berechneLayout(bereiche, optionen: { ausrichtung; legende: boolean }): Layout`
- `findeKollisionen(layout, bereiche): string[]`
- `setzeTexte(texte, feld, messen, mindestgroesse): { groesse; zeilen; zuKlein }[]`
- Verfahren: Der Hauptweg läuft in 1 bis 3 waagerechten Bahnen. Je Bahn liegen Bereiche ober- und unterhalb. Ein Bereich steht entweder an einer senkrechten Abzweigung oder an einer, die in Gängen hin und her läuft. Gewählt wird die Aufteilung mit dem größten Maßstab. Kleine Verschiebungen aus einem festen Startwert lockern das Raster und werden verringert, falls etwas kollidiert.
- [ ] Tests: keine Kollision und alles auf der Fläche für viele Verteilungen in beiden Ausrichtungen (Punkt 4 von oben); gleiche Eingabe, gleiches Ergebnis; Textänderung ändert keine Position

## Aufgabe 5: Farben, Szenarien, Speicher

Dateien: `src/kern/farben.ts`, `src/kern/speicher.ts`, `src/szenarien/index.ts`, `src/szenarien/{dorf,wald}/`, `tests/farben.test.ts`, `tests/speicher.test.ts`, `tests/szenarien.test.ts`

- `leitePaletteAb(hintergrund: string, anzahl: number): Palette`; Text auf Fläche mindestens 4,5 : 1
- `Kartenspeicher(storage)` mit `liste`, `lade`, `speichere`, `loesche`
- [ ] Tests: Kontrast für helle, dunkle und bunte Hintergründe; jedes Szenario liefert alle Rollen aus 13.3; Punkt 5 von oben

## Aufgabe 6: Oberfläche

Dateien: `src/App.svelte`, `src/ansicht/*.svelte`, `src/stil.css`, `src/schriften/`

- „Meine Karten“ und vier jederzeit erreichbare Schritte: Grunddaten, Kompetenzen, Aussehen, Karte
- [ ] Browserprobe: Liste einfügen, Vorschau ändern, Karte sehen, neu laden, Datei exportieren und wieder einlesen, keine Anfrage an fremde Adressen, keine Fehler in der Konsole

## Aufgabe 7: Stilrahmen und Musterblatt

Dateien: `STILRAHMEN.md`, `muster/*.svg`, `muster/musterblatt.html`

- Haus, Baum, Wegstück, Brunnen, Bank; dazu dieselben Dateien als Ausmalversion und mit Selbsteinschätzung
- [ ] Prüfung: Rollen vorhanden, Flächen geschlossen, keine Filter, Raster oder Schriften
- [ ] **Halt bis zur Abnahme**
