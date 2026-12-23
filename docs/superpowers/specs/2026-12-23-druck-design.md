# Druckexport (Schritt 5)

- **Eine Quelle:** `Kartenbild` mit `druck` zeigt genau das Blatt. `ausgabe.ts` friert dieses SVG ein (Farben fest, Texte aufgelöst) und macht daraus PDF, PNG oder SVG.
- **PDF:** Vektor mit eingebetteten Schriften, Text bleibt durchsuchbar. Blattmaße exakt nach DIN.
- **PNG und SVG:** Texte als Umrisse, damit sie ohne installierte Schrift gleich aussehen. PNG mit 300 dpi, höchstens A3-Größe (4961 Punkte), weil größere Bilder manche Browser überfordern.
- **Fassungen:** farbig; zum Anmalen (alle Flächen weiß, die Legende nennt die Farbe auch als Wort, für Schwarz-Weiß-Kopien); leer (ohne Titel, Schilder, Sätze, Start und Ziel).
- **Legende und Namensfeld** haben eigene Schalter und gelten in jeder Fassung.
- **Weißer Rand:** 5 mm auf dem Papier, abschaltbar. Er deckt nur ab und verkleinert nichts, damit die Schriftgröße stimmt.
- **Fehlende Zeichen** (zum Beispiel Emojis) werden ausgelassen und nach dem Herunterladen genannt.
