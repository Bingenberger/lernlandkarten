# Entwurf: Editor (Schritt 4)

Stand: 23.12.2026 · freigegeben · Grundlage: Abschnitte 8 und 9 der Spezifikation

- **Ziehen:** Objekte, Schilder, Start, Ziel und Dekoration. Dekoration kommt aus einer Leiste auf die Karte und lässt sich dort skalieren, drehen, spiegeln und löschen.
- **Wege:** Ein ausgewählter Weg zeigt Stützpunkte. Wer einen zieht, biegt auch die Nachbarn weich mit. Abzweigungen bleiben am Hauptweg, Start und Ziel an seinen Enden.
- **Verbindung:** Steht ein Objekt weiter weg von seinem Weg, zeichnet die Karte einen schmalen Stichweg dorthin. Er wird berechnet und nicht gespeichert.
- **Handarbeit bleibt:** Nach der ersten Verschiebung gilt `layout.vonHand`. Neue Kompetenzen und Bereiche kommen dann an eine freie Stelle, alles andere bleibt stehen. „Neu anordnen“ und ein Wechsel der Ausrichtung verwerfen Verschiebungen nach Rückfrage, die Dekoration bleibt.
- **Texte:** Doppelklick oder Eingabetaste öffnet das Textfeld direkt auf der Karte.
- **Rückgängig und Wiederholen** gelten für alle Schritte, auch für Texte und Farben.
- **Paletten:** Fertige Paletten setzen Hintergrund und Bereichsfarben. Wer danach eine Hintergrundfarbe wählt, bekommt wieder abgeleitete Farben.
- **Tastatur:** Pfeiltasten verschieben, Entf löscht Dekoration, Strg+Z und Strg+Umschalt+Z.
- **Löschen:** Jedes Teil lässt sich löschen, der Rest bleibt stehen. Ein Haus nimmt seine Kompetenz aus der Liste mit. Schild, Weg, Stichweg, Start, Ziel, Titel und Legende werden nur ausgeblendet (`ausgeblendet`, `legende.an`) und sind wieder einblendbar. „Ganzen Bereich löschen“ entfernt Schild, Weg und alle Kompetenzen.
