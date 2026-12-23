/** Einschätzung je Kompetenz. Was fehlt, ist offen. */
export type Stufe = 'gruen' | 'gelb' | 'orange';
export type Stand = Map<string, Stufe>;

export const STUFEN: Stufe[] = ['gruen', 'gelb', 'orange'];
const ZEICHEN: Record<Stufe, string> = { gruen: 'g', gelb: 'y', orange: 'o' };
/** So viel nimmt SCORM 1.2 in cmi.suspend_data auf. */
export const HOECHSTLAENGE = 4096;

/** offen, grün, gelb, orange und wieder offen */
export const naechste = (stufe: Stufe | undefined): Stufe | undefined => STUFEN[stufe ? STUFEN.indexOf(stufe) + 1 : 0];

/** Zum Beispiel '1;k1g;k4o'. Vorn steht die Version des Formats. */
export const kodiere = (stand: Stand): string => ['1', ...Array.from(stand, ([id, stufe]) => encodeURIComponent(id) + ZEICHEN[stufe])].join(';');

/** Übernimmt nur Kompetenzen, die es auf dieser Karte gibt. Unlesbares gilt als offen. */
export function lies(text: string | null | undefined, ids: string[]): Stand {
  const stand: Stand = new Map();
  const [version, ...teile] = (text || '').split(';');
  if (version !== '1') return stand;
  const bekannt = new Map(ids.map((id) => [encodeURIComponent(id), id]));
  for (const teil of teile) {
    const id = bekannt.get(teil.slice(0, -1));
    const stufe = STUFEN.find((s) => ZEICHEN[s] === teil.slice(-1));
    if (id !== undefined && stufe) stand.set(id, stufe);
  }
  return stand;
}

/** Längster möglicher Stand dieser Karte */
export const laengsterStand = (ids: string[]) => kodiere(new Map(ids.map((id) => [id, 'gruen']))).length;
