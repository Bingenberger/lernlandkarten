/** Eine Karte ist ein JSON-Dokument: Speicherformat im Browser und Exportdatei zugleich. */
export const FORMAT_VERSION = 1;

export const PAPIERFORMATE = ['A4', 'A3', 'A2', 'A1'] as const;
export type Papierformat = (typeof PAPIERFORMATE)[number];
export type Ausrichtung = 'quer' | 'hoch';
export type Fassung = 'farbig' | 'anmalen' | 'leer';
export const VERLAEUFE = ['mitte', 'welle', 'schlange', 'aufwaerts'] as const;
export type Verlaufsart = (typeof VERLAEUFE)[number];
export type Kachelformat = 'A4' | 'A3';

export interface Punkt {
  x: number;
  y: number;
}
export interface Kompetenz {
  id: string;
  text: string;
}
export interface Bereich {
  id: string;
  name: string;
  kompetenzen: Kompetenz[];
}
export interface ObjektPlatz extends Punkt {
  variante: number;
}
export interface Weg {
  /** 'haupt' oder die ID des Bereichs */
  id: string;
  punkte: Punkt[];
}

/**
 * Alle Maße in Millimetern auf der Bezugsfläche A3. Punkte von Objekten,
 * Schildern und Marken bezeichnen die Mitte.
 */
export interface Layout {
  ausrichtung: Ausrichtung;
  massstab: number;
  /** true, sobald etwas verschoben wurde: Dann wird nicht mehr alles neu angeordnet. */
  vonHand: boolean;
  objekte: Record<string, ObjektPlatz>;
  schilder: Record<string, Punkt>;
  start: Punkt;
  ziel: Punkt;
  wege: Weg[];
}
export interface Deko extends Punkt {
  asset: string;
  skalierung: number;
  drehung: number;
  gespiegelt: boolean;
}
export interface Karte {
  formatVersion: number;
  meta: { titel: string; fach: string; klasse: string };
  szenario: { id: string; wegart: string };
  /** mischung: 0 ist die Grundanordnung, jede weitere Zahl eine Abwandlung */
  weg: { verlauf: Verlaufsart; mischung: number };
  gestaltung: {
    hintergrund: string;
    palette: { abgeleitet: boolean; farben: Record<string, string> };
    bereichsfarben: boolean;
    schrift: { ueberschrift: string; text: string };
  };
  beschriftung: { start: string; ziel: string };
  legende: { an: boolean; gruen: string; gelb: string; orange: string };
  papier: { format: Papierformat; ausrichtung: Ausrichtung };
  /** kacheln: Blattgröße, auf die eine größere Karte verteilt wird; null heißt ein einziges Blatt. anschnitt geht vor rand, schnittmarken gelten nur mit anschnitt. */
  druck: { fassung: Fassung; namensfeld: boolean; rand: boolean; kacheln: Kachelformat | null; anschnitt: boolean; schnittmarken: boolean };
  bereiche: Bereich[];
  /** null, solange noch keine Karte berechnet wurde */
  layout: Layout | null;
  deko: Deko[];
  /** Von der Karte genommene Teile, zum Beispiel 'titel', 'weg-b1' oder 'schild-b2' */
  ausgeblendet: string[];
}

export function neueKarte(): Karte {
  return {
    formatVersion: FORMAT_VERSION,
    meta: { titel: 'Meine Lernlandkarte', fach: '', klasse: '' },
    szenario: { id: 'dorf', wegart: 'strasse' },
    weg: { verlauf: 'mitte', mischung: 0 },
    gestaltung: {
      hintergrund: '#e4efd3',
      palette: { abgeleitet: true, farben: {} },
      bereichsfarben: true,
      schrift: { ueberschrift: 'gruschudru', text: 'gruschudru' },
    },
    beschriftung: { start: 'Start', ziel: 'Ziel' },
    legende: {
      an: true,
      gruen: 'Das kann ich sicher',
      gelb: 'Das kann ich schon ganz gut',
      orange: 'Das übe ich noch',
    },
    papier: { format: 'A3', ausrichtung: 'quer' },
    druck: { fassung: 'farbig', namensfeld: false, rand: true, kacheln: null, anschnitt: false, schnittmarken: false },
    bereiche: [],
    layout: null,
    deko: [],
    ausgeblendet: [],
  };
}

/** Nächste freie ID. Vergebene IDs ändern sich nie, damit Positionen erhalten bleiben. */
export function neueId(bereiche: Bereich[], art: 'b' | 'k'): string {
  const ids = bereiche.flatMap((b) => (art === 'b' ? [b.id] : b.kompetenzen.map((k) => k.id)));
  const hoechste = Math.max(0, ...ids.map((id) => Number(/^[bk](\d+)$/.exec(id)?.[1] ?? 0)));
  return `${art}${hoechste + 1}`;
}

export function anzahlKompetenzen(bereiche: Bereich[]): number {
  return bereiche.reduce((n, b) => n + b.kompetenzen.length, 0);
}
