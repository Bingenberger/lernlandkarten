# Lernlandkarten-Generator – Spezifikation

Stand: 22.12.2026 · Übergabedokument für den Coding-Agenten (Claude Code)

Stellen, die noch entschieden werden müssen, sind mit **[OFFEN]** markiert und in Abschnitt 14 gesammelt. Dort bitte nachfragen statt raten.

---

## 1. Ziel

Ein Web-Tool, mit dem Schulen eigene Lernlandkarten erstellen: Eine Landschaft (z. B. ein Dorf), durch die ein Weg führt. Vom Weg zweigen Bereiche ab, an den Abzweigungen stehen Objekte (z. B. Häuser), in denen jeweils eine Kompetenz als Ich-kann-Satz steht.

Vorlage ist die bestehende Karte „Meine Lernlandkarte Deutsch – Klasse 1" (Häuser mit Ich-kann-Sätzen an beschrifteten Wegen). **[PLATZHALTER: Referenzbild unter `referenz/` ablegen]**

Zielgruppe sind Lehrkräfte an Grundschulen, ohne technische Vorkenntnisse. Die fertigen Karten nutzen Kinder: ausgedruckt zum Anmalen oder digital zur Selbsteinschätzung.

## 2. Leitplanken

- **Keine Benutzerkonten, kein Backend, keine Datenbank.** Das Tool läuft vollständig im Browser.
- **Keine Daten verlassen das Gerät.** Auch Excel-Dateien werden nur lokal im Browser gelesen, nichts wird hochgeladen.
- **Keine externen Anfragen.** Schriften, Grafiken und Bibliotheken liegen lokal im Projekt. Keine CDNs, keine Google Fonts, kein Tracking.
- **Statischer Build**, der sich als Ordner per nginx ausliefern lässt (Ubuntu-Server, Ablage unter `/opt`).
- Oberfläche auf Deutsch.
- Zwei Ebenen, nicht mehr: **ein Fach → Bereiche → Kompetenzen**. Eine dritte Ebene ist bewusst ausgeschlossen.

## 3. Grundidee der Architektur: Struktur und Szenario getrennt

Das ist die wichtigste Entwurfsentscheidung.

- **Strukturschicht:** Fach, Bereiche, Kompetenzen, Positionen. Vollständig unabhängig vom Aussehen.
- **Szenarioschicht:** Das „Kostüm" der Karte – welche Objekte die Kompetenzen tragen, wie der Weg aussieht, welche Dekoration es gibt, welche Farben vorgeschlagen werden.

Ein Wechsel des Szenarios darf die Struktur und die Positionen nicht verändern. Ein neues Szenario hinzuzufügen heißt: einen Ordner mit Grafiken und eine Konfigurationsdatei anlegen, keinen Code am Editor ändern.

## 4. Szenarien

| Szenario | Kompetenz-Objekt | Wegart | Version |
|---|---|---|---|
| Dorf | Häuser | Dorfstraße oder Schotterweg | 1 |
| Wald | Bäume | Waldweg | 1 |
| Inseln | Inseln | Stege oder Bootsrouten | später **[OFFEN]** |
| Bergpfad | Hütten | Bergpfad, aufsteigend | später **[OFFEN]** |

Zelte waren als Idee im Gespräch, wurden aber als eher seltsam eingeschätzt und sind nicht geplant.

Die Wegart ist pro Szenario wählbar, wo mehrere sinnvoll sind (z. B. im Dorf asphaltierte Straße oder Schotterweg).

Jedes Szenario liefert:

- Kompetenz-Objekte in 3–4 Varianten (damit die Karte nicht kopiert aussieht)
- Bereichsschilder (Beschriftung an der Abzweigung)
- Start- und Zielmarke
- Wegstil (Breite, Füllung, Rand, ggf. Muster)
- Dekorationsfundus (siehe Abschnitt 8)
- eine Standard-Farbpalette

## 5. Datenmodell

Eine Karte ist ein JSON-Dokument. Es ist zugleich Speicherformat im Browser und Exportdatei.

```json
{
  "formatVersion": 1,
  "meta": { "titel": "Meine Lernlandkarte Deutsch", "fach": "Deutsch", "klasse": "1" },
  "szenario": { "id": "dorf", "wegart": "schotter" },
  "gestaltung": {
    "hintergrund": "#e8f0d8",
    "palette": { "abgeleitet": true, "farben": {} },
    "schrift": { "ueberschrift": "…", "text": "…" }
  },
  "bereiche": [
    {
      "id": "b1",
      "name": "Lesen",
      "kompetenzen": [
        { "id": "k1", "text": "Ich kann Silben lesen." }
      ]
    }
  ],
  "layout": {
    "format": "A3",
    "ausrichtung": "quer",
    "objekte": { "k1": { "x": 120, "y": 340, "variante": 2 } },
    "wege": []
  },
  "deko": [
    { "asset": "dorf/brunnen", "x": 500, "y": 200, "skalierung": 1, "drehung": 0 }
  ]
}
```

Anforderungen:

- `formatVersion` von Anfang an mitführen, beim Laden älterer Dateien migrieren.
- Koordinaten in einer formatunabhängigen Einheit (z. B. Millimeter auf einer Bezugsfläche), damit dieselbe Karte in A4 bis A1 exportierbar ist.
- IDs stabil halten, damit Positionen beim Bearbeiten der Texte erhalten bleiben.

## 6. Ablauf für die Lehrkraft

1. **Grunddaten:** Titel, Fach, Klasse.
2. **Kompetenzen einlesen** (Abschnitt 7), Vorschau prüfen und korrigieren.
3. **Szenario und Wegart wählen.**
4. **Gestaltung:** Hintergrundfarbe, Schrift.
5. **Automatisches Layout** erzeugt die Karte.
6. **Feinschliff im Editor:** verschieben, dekorieren, Texte anpassen.
7. **Export** (Abschnitt 10 und 11).

Die Schritte sind jederzeit wieder erreichbar; nichts ist eine Einbahnstraße.

## 7. Import der Kompetenzen

Schulen soll möglichst weit entgegengekommen werden. Zwei Wege:

### 7.1 Textfeld (Copy-Paste)

```
Lesen
Ich kann Silben lesen.
Ich kann kurze Wörter lesen.

Schreiben
Ich kann meinen Namen schreiben.
```

Regeln:

- Blöcke werden durch Leerzeilen getrennt. Die erste Zeile eines Blocks ist der Bereich, alle folgenden sind Kompetenzen.
- Zeilen, die mit `#` beginnen oder mit `:` enden, gelten immer als Bereich.
- Aufzählungszeichen und Nummerierungen am Zeilenanfang (`-`, `•`, `*`, `1.`, `a)`) werden entfernt.
- Gibt es keine erkennbaren Bereiche, landet alles in einem Bereich, der in der Vorschau benannt werden kann.

### 7.2 Excel-Datei

- `.xlsx`, zusätzlich `.csv`.
- Spalte A: Bereich, Spalte B: Kompetenz. Eine Kopfzeile wird erkannt und übersprungen.
- Leere Zelle in Spalte A bedeutet: gleicher Bereich wie in der Zeile darüber.
- Eine leere Vorlage zum Herunterladen anbieten.

### 7.3 Vorschau

Nach beiden Wegen folgt eine Vorschau, bevor die Karte gebaut wird: Bereiche umbenennen, Kompetenzen umhängen, umsortieren, bearbeiten, löschen, ergänzen. Dieselbe Ansicht dient später als Strukturbearbeitung.

### 7.4 Hinweise an die Lehrkraft

- Warnung bei sehr langen Sätzen (passen nicht ins Objekt).
- Hinweis, wenn die Anzahl der Kompetenzen für das gewählte Papierformat zu groß wird, mit Vorschlag eines größeren Formats.

## 8. Editor

Mischform: erst automatisch, dann frei.

### 8.1 Automatisches Layout

- Ein Hauptweg schlängelt sich von Start bis Ziel über die Fläche.
- Jeder Bereich ist eine Abzweigung vom Hauptweg, mit Bereichsschild an der Abzweigung.
- Die Kompetenz-Objekte stehen entlang der Abzweigung, abwechselnd links und rechts.
- Varianten der Objekte werden gemischt, aber deterministisch (gleiche Eingabe ergibt gleiche Karte).
- Keine Überlappungen von Objekten, Schildern und Wegen.
- Das Layout passt sich an Format und Ausrichtung an.
- Schaltfläche „Neu anordnen" setzt auf das automatische Layout zurück (mit Rückfrage, weil Handarbeit verloren geht).

### 8.2 Freies Bearbeiten

- Objekte, Schilder und Dekoration per Drag and Drop verschieben.
- Wege haben verschiebbare Stützpunkte und werden als weiche Kurven gezeichnet; verschobene Objekte bleiben mit ihrem Weg verbunden.
- Texte direkt am Objekt bearbeiten.
- Variante eines Objekts wechseln.
- Rückgängig und Wiederholen.
- Zoomen und Verschieben der Ansicht.

### 8.3 Dekorationsfundus

Aus einer Seitenleiste auf die Karte ziehen, dann verschieben, skalieren, drehen, spiegeln, löschen. Beispiele je Szenario:

- **Dorf:** Brunnen, Bäume, Zäune, Laternen, Bank, Kirche, Spielplatz, Teich, Wolken, Sonne
- **Wald:** Pilze, Büsche, Baumstümpfe, Farne, Steine, Bach, Hochsitz, Tiere (Reh, Fuchs, Eule, Eichhörnchen)

### 8.4 Texte in den Objekten

- Automatischer Zeilenumbruch und automatische Schriftgröße innerhalb der Textfläche des Objekts.
- Untere Grenze für die Schriftgröße; wird sie unterschritten, erscheint eine Warnung am Objekt.
- Einheitliche Schriftgröße über die ganze Karte bevorzugen (kleinster gemeinsamer Wert), damit das Bild ruhig bleibt.

## 9. Gestaltung

### 9.1 Farbschema

- Die Lehrkraft wählt eine **Hintergrundfarbe**. Daraus wird die übrige Palette abgeleitet (Weg, Objektflächen, Akzente, Schrift), sodass alles zusammenpasst.
- Zusätzlich einige fertige Paletten als Schnellauswahl.
- Lesbarkeit prüfen: ausreichender Kontrast zwischen Text und Objektfläche, sonst automatisch korrigieren.
- **[OFFEN]** Soll jeder Bereich eine eigene Akzentfarbe bekommen (z. B. Dachfarbe), damit Bereiche auf einen Blick unterscheidbar sind?

### 9.2 Schriften

- Auswahl aus einigen lokal eingebundenen Schriften, getrennt für Überschriften/Schilder und für die Ich-kann-Sätze.
- Mindestens eine gut lesbare Schrift für Leseanfänger (Druckschrift bzw. Grundschrift-nah).
- Nur Schriften mit Lizenz, die Einbettung in PDF und Weitergabe erlaubt (z. B. OFL).
- **[OFFEN]** Konkrete Schriftliste. Kandidat: die eigene Schrift „Gruschudru Basic" (OFL).

### 9.3 Beschriftungen

Titel, Bereichsnamen, Start/Ziel und Legendentexte sind frei editierbar.

## 10. Druckexport

- **Formate:** A4, A3, A2, A1, Hoch- oder Querformat.
- **Ausgabe:** PDF als Vektorgrafik mit eingebetteten Schriften, damit auch A1 scharf bleibt. Zusätzlich PNG und SVG.
- **Varianten:**
  - **Farbig:** fertige Karte mit Texten.
  - **Zum Anmalen:** nur Umrisse, Flächen weiß, Texte bleiben. Kinder malen jedes Objekt in der Farbe ihrer Selbsteinschätzung an.
  - **Leere Karte:** Landschaft und Objekte ohne Texte, zum Selbstbeschriften.
- **Legende** (zuschaltbar): Grün, Gelb, Orange mit editierbarer Bedeutung. **[OFFEN]** Standardtexte, Vorschlag: Grün = „Das kann ich sicher", Gelb = „Das kann ich schon ganz gut", Orange = „Das übe ich noch".
- Namensfeld für das Kind zuschaltbar.
- Druckränder berücksichtigen.
- Später denkbar: Kacheldruck (A1 verteilt auf mehrere A4-Blätter).

## 11. Digitaler Export für Kinder

Kein eigenes Hosting von Kinderdaten. Das Tool erzeugt Dateien, die die Schule über ihre eigene Plattform bereitstellt (Moodle, Logineo LMS, LearningView).

### 11.1 Kinder-Ansicht

- Zeigt die Karte ohne Editorfunktionen.
- Antippen eines Objekts schaltet die Einschätzung weiter: offen → Grün → Gelb → Orange → offen.
- Große Tippflächen, für Tablets ausgelegt. Zoomen und Verschieben per Geste.
- Die Einschätzung nicht allein über Farbe zeigen, sondern zusätzlich über ein kleines Symbol (Rot-Grün-Schwäche).

### 11.2 Einzelne HTML-Datei

- Eine einzige Datei, alles eingebettet (Grafiken, Schriften, Skript). Funktioniert ohne Internet.
- Der Stand liegt nur im Browser des jeweiligen Geräts. Das im Exportdialog deutlich sagen: für geteilte Geräte nicht geeignet.

### 11.3 SCORM-Paket

- **SCORM 1.2** als ZIP mit `imsmanifest.xml` (breiteste Unterstützung).
- Der Stand wird pro Kind über die Plattform gespeichert (`cmi.suspend_data`), nach jeder Änderung sichern.
- Achtung: `cmi.suspend_data` ist in SCORM 1.2 auf 4096 Zeichen begrenzt. Den Stand kompakt kodieren (z. B. ein Zeichen pro Kompetenz in fester Reihenfolge).
- `cmi.core.lesson_status` sinnvoll setzen (begonnen / alles eingeschätzt).
- Ohne erreichbare SCORM-Schnittstelle fällt die Ansicht auf Browserspeicher zurück.
- Testen in Moodle und LearningView.

## 12. Speichern und Laden

- **Automatisch im Browser** (IndexedDB oder localStorage), mehrere Karten nebeneinander, Übersicht „Meine Karten".
- **JSON-Export und -Import** als eigentliche Sicherung und zum Weitergeben an Kolleginnen und Kollegen. Dateiendung z. B. `.lernlandkarte.json`.
- Deutlicher Hinweis in der Oberfläche: Browserdaten können verloren gehen, die Datei ist das Backup.
- Beim Import die Datei prüfen und bei Fehlern verständlich melden.

## 13. Grafiken (SVG)

Alle Grafiken müssen neu erstellt werden, durchgehend als SVG. Der Agent erstellt sie selbst.

### 13.1 Reihenfolge

1. **Zuerst den Stilrahmen** als `STILRAHMEN.md` plus ein Musterblatt (ein Haus, ein Baum, ein Wegstück, zwei Dekoelemente) erstellen und zur Abnahme vorlegen.
2. Erst nach Abnahme die restlichen Grafiken bauen.

### 13.2 Stil

- **Handgezeichnet:** leicht wackelige Konturen, nichts ganz gerade, warm und freundlich. Nicht flach und geometrisch.
- Einheitliche Strichstärke, runde Linienenden, gleiche Perspektive (leichte Frontalansicht), gleiche Rundungen über alle Grafiken.
- Das Wackeln steckt in der Pfadgeometrie selbst, nicht in SVG-Filtern (Filter gehen beim PDF-Export oft verloren).
- Innen ruhig: Die Textfläche eines Objekts ist glatt und einfarbig, ohne Muster hinter dem Text.
- Kindgerecht, aber nicht kitschig.

### 13.3 Technische Regeln

- Einheitliche `viewBox` je Objekttyp.
- Umfärbbare Teile tragen feste Rollen, z. B. `data-rolle="wand"`, `"dach"`, `"tuer"`, `"fenster"`, `"kontur"`, bei Bäumen `"krone"`, `"stamm"`. Farben über CSS-Variablen (`fill: var(--farbe-dach)`), damit das Farbschema durchgreift.
- Jedes Kompetenz-Objekt enthält ein unsichtbares Rechteck `data-rolle="textfeld"`, das die Fläche für den Ich-kann-Satz festlegt.
- Jedes Kompetenz-Objekt enthält genau eine Fläche `data-rolle="einschaetzung"`, die bei der Selbsteinschätzung eingefärbt wird (im Dorf z. B. die Wand, im Wald die Krone).
- **Alle Formen geschlossen**, damit die Ausmalversion und das digitale Einfärben funktionieren. Die Ausmalversion entsteht aus derselben Datei: Flächen weiß, Konturen bleiben.
- Keine eingebetteten Rasterbilder, keine externen Verweise, keine Schriften in den Grafiken.
- Dateien klein und aufgeräumt halten.

### 13.4 Umfang für Version 1

- Dorf: 4 Hausvarianten, Bereichsschild, Start, Ziel, 2 Wegarten, ca. 12 Dekoelemente
- Wald: 4 Baumvarianten, Bereichsschild, Start, Ziel, 1 Wegart, ca. 12 Dekoelemente

## 14. Offene Punkte

1. **[OFFEN]** Bestehendes Projektgerüst der „Lernlandkarten-Werkstatt" weiterverwenden oder neu aufsetzen?
2. **[OFFEN]** Drittes und viertes Szenario: Inseln, Bergpfad oder etwas anderes?
3. **[OFFEN]** Eigene Akzentfarbe je Bereich?
4. **[OFFEN]** Schriftliste, einschließlich „Gruschudru Basic".
5. **[OFFEN]** Standardtexte der Legende für Grün, Gelb, Orange.
6. **[OFFEN]** Name und Adresse des Tools (Subdomain).

## 15. Technik

Empfehlung, der Agent darf begründet abweichen:

- **Vite + TypeScript**, schlankes UI-Framework (Svelte oder Preact).
- **Die Karte ist ein SVG-Dokument** und zugleich die einzige Quelle für Bildschirm, Druck und Kinder-Ansicht. Kein zweiter Renderpfad.
- **PDF:** SVG nach PDF als Vektor (z. B. jsPDF mit svg2pdf.js), Schriften einbetten. Falls die Einbettung unzuverlässig ist, Texte in Pfade wandeln.
- **Excel:** Bibliothek erst bei Bedarf nachladen (z. B. SheetJS aus offizieller Quelle oder read-excel-file).
- **ZIP für SCORM:** z. B. fflate.
- Alle Abhängigkeiten werden mitgebaut, nichts wird zur Laufzeit von außen geladen.
- **Tests** (Vitest) mindestens für: Textimport, Excel-Import, automatisches Layout (keine Überlappungen), Migration des Dateiformats, Kodierung des SCORM-Stands.
- Aktuelle Browser auf Desktop und Tablet. Der Editor ist für Desktop gedacht, die Kinder-Ansicht für Tablets.

## 16. Reihenfolge der Umsetzung

1. **Fundament:** Projekt, Datenmodell, Import mit Vorschau, automatisches Layout mit Platzhaltergrafiken, Speichern und JSON-Export.
2. **Stilrahmen und Musterblatt** – Abnahme abwarten.
3. **Dorf-Szenario** vollständig mit allen Grafiken.
4. **Editor:** Drag and Drop, Wege, Dekoration, Farbschema, Schriften, Rückgängig.
5. **Druckexport:** PDF in allen Formaten und drei Varianten.
6. **Wald-Szenario** – zugleich die Probe, ob die Trennung von Struktur und Szenario trägt.
7. **Digitaler Export:** HTML-Datei, dann SCORM.
8. **Später:** weitere Szenarien, Kacheldruck.

Nach jedem Schritt soll ein lauffähiger Stand vorliegen, der im Browser ausprobiert werden kann.

## 17. Bewusst nicht enthalten

- Benutzerkonten, Server-Speicherung, Auswertung von Kinderdaten durch das Tool
- Gemeinsames Bearbeiten in Echtzeit
- Mehr als zwei Strukturebenen
- Eine Sammlung fertiger Kompetenzlisten (kann später ergänzt werden)
