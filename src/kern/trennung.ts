/** Ein Zeichen, das in keinem Satz vorkommt */
const MARKE = '\u0001';
/** So viele Buchstaben bleiben auf jeder Seite mindestens stehen. */
const REST = 4;
/** Endungen, auf die in zusammengesetzten Wörtern ein Fugen-s folgt: Subtraktions|aufgaben */
const FUGE = /(?:ungs|ions|heits|keits|schafts|täts)$/;

/** Häufige Grundwörter in Zeugnissen und Lernzielen. Die Trennmuster kennen nur Silben, nicht die Teile eines Wortes. */
const GRUNDWORT = /^(?:anweisung|arbeit|aufgabe|auftr[aä]g|aufbau|begriff|bereich|beschreibung|beziehung|bild|b[uü]ch|einheit|entnahme|ergebnis|experiment|figur|form|gebrauch|geschichte|grenze|hang|hänge|heft|hilfe|inhalt|karte|kenntnis|körper|material|mittel|muster|operation|ordnung|quelle|raum|rechnung|regel|satz|sätze|schatz|schritt|spiel|sprache|stellung|strategie|tabelle|technik|text|unterricht|verfahren|verhalten|vorgang|vorgänge|weise|w[oö]rt|zahl|zeichen)/;

let trenne: ((text: string) => string) | null = null;

/** Lädt die Trennmuster. Ohne sie werden Wörter nur an Bindestrichen umbrochen. */
export async function ladeTrennung(): Promise<void> {
  const { default: muster } = await import('hyphen/de-1996');
  trenne = (text) => muster.hyphenateSync(text, { hyphenChar: MARKE });
}

/** Trennstellen eines Wortes, die ausgewogenste zuerst. Ist zu erkennen, woraus es zusammengesetzt ist, wird nur dort getrennt: „Subtraktions-aufgaben“ liest sich leichter als „Subtrakti-onsaufgaben“. */
export function trennstellen(wort: string): number[] {
  if (!trenne) return [];
  const buchstaben = (t: string) => t.replace(/\P{L}/gu, '').length;
  if (buchstaben(wort) < 2 * REST) return [];
  const stellen: number[] = [];
  let n = 0;
  for (const silbe of trenne(wort).split(MARKE).slice(0, -1)) stellen.push((n += silbe.length));
  const erlaubt = stellen.filter((s) => buchstaben(wort.slice(0, s)) >= REST && buchstaben(wort.slice(s)) >= REST);
  const fugen = erlaubt.filter((s) => FUGE.test(wort.slice(0, s)) || GRUNDWORT.test(wort.slice(s)));
  const schieflage = (s: number) => Math.abs(2 * s - wort.length);
  return (fugen.length ? fugen : erlaubt).sort((a, b) => schieflage(a) - schieflage(b));
}
