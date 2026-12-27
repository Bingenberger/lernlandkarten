# Wegverlauf

Bisher gewann immer die Anordnung mit den größten Häusern, fast immer ein gerader Weg von links nach rechts. Karten sollen verschiedener aussehen.

- **Auswahl „Wegverlauf“ unter Aussehen**, mit kleinen Bildern: Durch die Mitte (Standard, ab zwei Bereichen Abzweigungen auf beiden Seiten), Welle, Schlangenlinie, Von unten nach oben.
- **„Andere Anordnung“ auf der Karte:** verteilt die Bereiche neu und spiegelt den Weg. Fragt nach, wenn etwas von Hand verschoben ist.
- **Wechsel des Verlaufs** ordnet neu an. War etwas verschoben, erscheint „Rückgängig“.
- **Vorhandene Karten** bleiben, wie sie sind, bis jemand etwas auswählt oder den Aufbau ändert.
- `karte.weg = { verlauf, mischung }`; gleiche Angaben ergeben dieselbe Karte. Fehlt es in einer Datei, gilt „Durch die Mitte“.

## Ansätze

1. Vier feste Verläufe und ein Knopf für Abwandlungen (gewählt): vorhersehbar, alles bleibt prüfbar.
2. Nur würfeln: weniger zu bedienen, aber niemand kann einen Verlauf gezielt wählen.
3. Weg frei zeichnen: am freiesten, aber mühsam; Verbiegen von Hand gibt es schon.

## Berechnung

- `bloecke.ts` zeichnet eine Abzweigung in eigenen Koordinaten; `layout.ts` (Bahnen: Mitte, Schlangenlinie), `layout-welle.ts` und `layout-aufwaerts.ts` ordnen sie an.
- Jeder Verlauf sucht den größten Maßstab ohne Überlappung. `findeKollisionen` prüft das Ergebnis; bleibt etwas übrig, wird mit kleinerem Maßstab neu geplant.
- Geprüft werden alle Verläufe, Formate und Mischungen mit denselben Verteilungen wie bisher.
- Im Hochformat pendelt die Welle zwischen links und rechts, sonst würden die Häuser zu klein.
- „Andere Anordnung“ probiert bis zu zehn Mischungen, bis sich die Karte deutlich von den zuletzt gezeigten unterscheidet.
