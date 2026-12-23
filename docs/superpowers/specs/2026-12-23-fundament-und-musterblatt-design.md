# Entwurf: Fundament und Musterblatt (Schritte 1 und 2)

Stand: 23.12.2026 · freigegeben · Grundlage: `LERNLANDKARTEN-GENERATOR.md` (gilt weiter, wo hier nichts anderes steht)

## Absicht

Lehrkräfte ohne Technikkenntnisse machen aus einer Kompetenzliste eine Lernlandkarte zum Drucken oder für das Tablet. Kein Konto, kein Server, keine Anfragen nach außen.

## Umfang

- **Schritt 1:** Projekt, Datenmodell, Import (Text, Excel, CSV) mit Vorschau, automatisches Layout mit Platzhaltergrafiken, Speichern im Browser, Export und Import als Datei.
- **Schritt 2:** `STILRAHMEN.md` und Musterblatt: ein Haus, ein Baum, ein Wegstück, zwei Dekoelemente. Danach **Halt bis zur Abnahme**.

Nicht in diesem Umfang: restliche Grafiken, freier Editor, Druckexport, Kinder-Ansicht, SCORM.

## Entscheidungen

| Thema | Entscheidung |
|---|---|
| Weg | Geschwungener Hauptweg von Start bis Ziel, Bereiche zweigen nach beiden Seiten ab (Form B) |
| Bereichsname | Schild an der Abzweigung |
| Akzentfarbe (offener Punkt 3) | Jeder Bereich bekommt eine Dachfarbe aus der Palette, abschaltbar |
| Schriften (Punkt 4) | Gruschudru Basic und Andika, beide OFL, lokal eingebunden |
| Legende (Punkt 5) | Die drei vorgeschlagenen Texte als Vorgabe, editierbar |
| Gerüst (Punkt 1) | Neu aufgesetzt, das alte Gerüst war nicht auffindbar |
| Stil | Kräftige dunkle Kontur und weiße Wand wie in der Vorlage, alles neu gezeichnet |

Noch offen: weitere Szenarien (Punkt 2), Name und Adresse (Punkt 6). Als Wunsch notiert, nicht eingeplant: Schullogo auf der Karte.

## Ansätze

- **Wegform.** A: Kreuzung wie in der Vorlage, freie Richtungswahl, ab etwa 6 Bereichen eng. B: Hauptweg mit Abzweigungen, verträgt mehr Bereiche, legt aber eine Reihenfolge nahe. **Gewählt: B**, weil Schulen unterschiedlich viele Bereiche mitbringen.
- **Technik.** Vite, TypeScript und Svelte, wie in der Spezifikation empfohlen. Die Karte ist ein einziges SVG für Bildschirm, Druck und Kinder-Ansicht.

## Leitplanken für die Umsetzung

- Struktur und Szenario bleiben getrennt: Ein Szenario ist ein Ordner mit Grafiken und einer Konfigurationsdatei.
- Koordinaten in Millimetern auf einer Bezugsfläche, unabhängig vom Papierformat.
- Gleiche Eingabe ergibt die gleiche Karte. Objekte, Schilder und Wege überlappen nicht.
- Tests für Textimport, Excel-Import, Layout und Migration des Dateiformats.

Alles Übrige entscheidet, wer es umsetzt.
