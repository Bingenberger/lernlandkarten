import { PAPIERFORMATE, type Papierformat } from './modell';
import { trennstellen } from './trennung';

/** Breite eines Textes bei Schriftgröße 1 */
export type Messen = (text: string) => number;
export const ZEILENHOEHE = 1.2;
/** Kleinste gedruckte Schrift in Millimetern, etwa 9 Punkt */
export const KLEINSTE_SCHRIFT = 3.2;
/** Vergrößerung gegenüber der Bezugsfläche A3 */
export const DRUCKFAKTOR: Record<Papierformat, number> = { A4: Math.SQRT1_2, A3: 1, A2: Math.SQRT2, A1: 2 };

export interface GesetzterText {
  groesse: number;
  zeilen: string[];
  zuKlein: boolean;
}

/** Hinter Binde- und Schrägstrichen darf die Zeile enden. „E-Mail“ und „1x1“ bleiben zusammen. */
const stuecke = (wort: string) => wort.replace(/(\p{L}{2}[-/])(?=\p{L}{2})/gu, '$1\u0000').split('\u0000');
const woerter = (text: string) => text.split(/\s+/).filter(Boolean);

/** Bricht an Wortgrenzen um. Nur ein Wort, das allein nicht in die Zeile passt, wird getrennt. */
export function umbrechen(text: string, breite: number, messen: Messen): string[] {
  const zeilen: string[] = [];
  let zeile = '';
  const setze = (stueck: string, luecke: string) => {
    const probe = zeile ? zeile + luecke + stueck : stueck;
    if (messen(probe) <= breite) {
      zeile = probe;
      return;
    }
    if (zeile) zeilen.push(zeile);
    let rest = stueck;
    const stelle = messen(rest) > breite ? trennstellen(rest).find((n) => messen(`${rest.slice(0, n)}-`) <= breite && messen(rest.slice(n)) <= breite) : undefined;
    if (stelle) {
      zeilen.push(`${rest.slice(0, stelle)}-`);
      rest = rest.slice(stelle);
    }
    while (messen(rest) > breite && rest.length > 1) {
      let n = rest.length - 1;
      while (n > 1 && messen(`${rest.slice(0, n)}-`) > breite) n--;
      zeilen.push(`${rest.slice(0, n)}-`);
      rest = rest.slice(n);
    }
    zeile = rest;
  };
  for (const wort of woerter(text)) stuecke(wort).forEach((t, i) => setze(t, i ? '' : ' '));
  if (zeile) zeilen.push(zeile);
  return zeilen;
}

/** Größte Schrift, bei der der Text ins Feld passt. Getrennt wird jedes Wort höchstens einmal. */
function groessteSchrift(text: string, feld: { b: number; h: number }, messen: Messen, max: number, trennen: boolean): number {
  const teile = woerter(text).flatMap(stuecke);
  if (teile.length === 0) return max;
  const schmalste = (t: string) => Math.min(messen(t), ...(trennen ? trennstellen(t).map((n) => Math.max(messen(`${t.slice(0, n)}-`), messen(t.slice(n)))) : []));
  const passt = (g: number) => umbrechen(text, feld.b / g, messen).length * g * ZEILENHOEHE <= feld.h;
  let oben = Math.min(max, feld.b / Math.max(...teile.map(schmalste)));
  if (passt(oben)) return oben;
  let unten = 0.05;
  for (let i = 0; i < 24; i++) {
    const mitte = (unten + oben) / 2;
    if (passt(mitte)) unten = mitte;
    else oben = mitte;
  }
  return unten;
}

/** Ganze Wörter lesen Kinder leichter: Getrennt wird erst, wenn der Satz sonst unter die Mindestgröße fällt. */
function einzelgroesse(text: string, feld: { b: number; h: number }, messen: Messen, { max, min }: { max: number; min: number }): number {
  const ganz = groessteSchrift(text, feld, messen, max, false);
  return ganz >= min ? ganz : Math.max(ganz, groessteSchrift(text, feld, messen, max, true));
}

/**
 * Setzt alle Texte möglichst in einer gemeinsamen Größe. Texte, die nur unterhalb der
 * Mindestgröße passen, werden einzeln verkleinert und ziehen die anderen nicht mit.
 */
export function setzeTexte(texte: string[], feld: { b: number; h: number }, messen: Messen, grenzen: { max: number; min: number }): GesetzterText[] {
  const einzeln = texte.map((t) => einzelgroesse(t, feld, messen, grenzen));
  const lesbar = einzeln.filter((g) => g >= grenzen.min);
  // Ist die Mehrheit zu klein, bestimmt sie die gemeinsame Größe; nur die längsten Sätze bleiben Ausreißer.
  const gemeinsam = lesbar.length * 2 >= einzeln.length ? Math.min(...lesbar) : [...einzeln].sort((a, b) => a - b)[Math.floor(einzeln.length / 10)]!;
  return texte.map((t, i) => {
    const groesse = Math.min(einzeln[i]!, gemeinsam);
    // Winziger Zuschlag gegen Rundungsfehler an der Feldkante
    return { groesse, zeilen: umbrechen(t, (feld.b / groesse) * 1.0001, messen), zuKlein: einzeln[i]! < grenzen.min };
  });
}

/** Größen beziehen sich auf A3. null heißt: Selbst A1 reicht nicht. */
export function empfohlenesFormat(groessen: number[]): Papierformat | null {
  return PAPIERFORMATE.find((f) => groessen.every((g) => g * DRUCKFAKTOR[f] >= KLEINSTE_SCHRIFT - 1e-6)) ?? null;
}
