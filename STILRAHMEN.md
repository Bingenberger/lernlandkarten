# Stilrahmen

Stand: 23.12.2026 · abgenommen · Beispiele: `muster/musterblatt.html`

## Strich

- Kontur überall gleich dunkel (`#33272a`) und gleich stark: 2 Einheiten bei einem 100 Einheiten breiten Haus. Enden und Ecken sind rund.
- Nichts ist ganz gerade. Lange Kanten schwanken um 1 bis 2 Einheiten, Ecken sitzen leicht versetzt.
- Das Wackeln steckt in den Pfaden. Keine SVG-Filter.
- Innenlinien sparsam: ein paar Ziegel, Fugen, Rinde. Nie hinter dem Text.

## Form

- Leichte Frontalansicht, keine Schatten, keine Verläufe.
- Rundlich und etwas gedrungen. Freundlich durch die Form, nicht durch Gesichter oder Herzchen. Tiere bekommen einfache Punktaugen.
- Alle Objekte stehen auf der Unterkante ihrer Zeichenfläche.

## Farbe

- Gedeckte, warme Töne. Jede Fläche ist einfarbig.
- Die Farbe des Bereichs sitzt beim Haus auf dem Dach, beim Baum auf den Früchten (Äpfel, Eicheln, Blüten, Zapfen), bei der Insel auf Schirm, Hüttendach, Flagge oder Segel, beim Planeten auf Ring, Kratern, Land oder Streifen.
- Die Textfläche ist hell und ruhig: beim Haus die Wand, beim Baum die Krone, bei der Insel der Sand, beim Planeten die Scheibe. Diese Fläche färbt sich bei der Selbsteinschätzung.

## Technik

| | Regel |
|---|---|
| Kompetenz-Objekt | `viewBox="0 0 100 92"`, in jedem Szenario gleich |
| Bereichsschild | `viewBox="0 0 92 28"` |
| Start und Ziel | `viewBox="0 0 52 52"` |
| Dekoration | eigene Größe, gleiche Strichstärke wie am Haus |
| Flächen | geschlossene Pfade, Farbe nur über `var(--farbe-…)` |
| Zierlinien | `data-rolle="strich"`, ohne Füllung, dürfen offen sein |
| Textfläche | ein unsichtbares Rechteck `data-rolle="textfeld"` |
| Selbsteinschätzung | genau eine Fläche mit der Rolle `einschaetzung` |
| Verboten | Rasterbilder, Filter, Schriften, Verweise nach außen |

Rollen: `wand`, `dach`, `schornstein`, `sockel`, `fenster`, `busch`, `krone`, `stamm`, `frucht`, `schild`, `pfosten`, `strich`; beim Weg `kontur`, `rand`, `weg`, `stein`.

Die Ausmalversion entsteht aus derselben Datei: alle Farben weiß, nur die Kontur bleibt.
