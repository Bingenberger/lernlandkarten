import { wirksam } from './kacheln';
import type { Karte } from './modell';

/** Farbe über die Schnittkante hinaus, in Millimetern: das übliche Maß der Druckereien */
export const ANSCHNITT = 3;
/** Mit Schnittmarken ist die Datei auf jeder Seite so viel größer. So passt A4 auf A3 und A3 auf SRA3. */
const MARKENRAND = 10;

export interface Zugabe {
  /** So weit reicht die Farbe über das fertige Format hinaus */
  anschnitt: number;
  /** So viel größer als das fertige Format ist die Datei auf jeder Seite */
  aussen: number;
}
/** Beim Verteilen auf mehrere Blätter gibt es keinen Anschnitt. */
export function zugabeVon({ papier, druck }: Pick<Karte, 'papier' | 'druck'>): Zugabe {
  if (!druck.anschnitt || wirksam(papier.format, druck.kacheln)) return { anschnitt: 0, aussen: 0 };
  return { anschnitt: ANSCHNITT, aussen: druck.schnittmarken ? MARKENRAND : ANSCHNITT };
}
