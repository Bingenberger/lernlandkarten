# Digitale Karte für Kinder (Schritt 7)

- **Eine Quelle:** `Kartenbild` mit `digital` liefert das SVG. `src/kinder/` ist das kleine Skript dazu, ohne Svelte. Die Vorschau im Werkzeug benutzt genau dieses Skript.
- **Antippen:** offen → grün → gelb → orange → offen. Offen heißt weiß, auch bei Baumkronen (vom Nutzer so entschieden), damit Hellgrün nicht wie „Das kann ich sicher“ aussieht.
- **Symbole zusätzlich zur Farbe:** Haken, Welle, drei Punkte. Dieselben Zeichen stehen in der Legende.
- **Zoomen:** zwei Finger, Strg und Mausrad, Knöpfe. Verschieben mit einem Finger, sobald die Karte vergrößert ist. Nach dem Ziehen zählt kein Tippen.
- **HTML-Datei:** alles eingebettet, eigene Sicherheitsregel (CSP) verbietet jede Verbindung nach außen. Der Stand liegt in `localStorage`, getrennt je Karte.
- **SCORM 1.2:** ZIP mit `imsmanifest.xml` und `index.html`. Der Stand steht in `cmi.suspend_data`, zum Beispiel `1;k1g;k4o`. Mit Kennungen statt fester Reihenfolge bleibt er richtig, wenn die Lehrkraft die Karte ändert und neu hochlädt.
- **Status:** `incomplete`, sobald geöffnet; `completed`, wenn alles eingeschätzt ist. Keine Zeiten, keine Punkte, keine Namen.
- **Ohne Plattform:** Rückfall auf den Browserspeicher, mit sichtbarem Hinweis. Mit Plattform wird nichts im Browser abgelegt, weil Geräte geteilt werden.
