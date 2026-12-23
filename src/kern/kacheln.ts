import { RAND, blattmasse } from './druck';
import { PAPIERFORMATE, type Ausrichtung, type Kachelformat, type Papierformat } from './modell';

/** So breit muss die Fläche mindestens sein, auf die das nächste Blatt geklebt wird. Alles in Millimetern. */
export const KLEBEFLAECHE = 8;
/** Breiter Schnittstreifen: Neben dem nicht bedruckbaren Rand ist Platz für die Blattnummer. */
const BREITER_SCHNITT = 2 * RAND;

export interface Achse {
  anzahl: number;
  /** Abstand von Blattkante zu Blattkante auf der fertigen Karte */
  schritt: number;
  /** So viel wird an jedem Blatt außer dem ersten abgeschnitten */
  schnitt: number;
}
export interface Kachel {
  nr: number;
  spalte: number;
  reihe: number;
  /** Linke obere Ecke des Papiers auf der fertigen Karte */
  x: number;
  y: number;
  /** Abzuschneiden: links und oben. 0 heißt, das Blatt bleibt dort ganz. */
  links: number;
  oben: number;
  /** Ab hier liegt das nächste Blatt darüber, gemessen auf dem Papier; null am Rand der Karte */
  rechts: number | null;
  unten: number | null;
  /** Mitte der Blattnummer, an einer Stelle, die später nicht zu sehen ist */
  nummer: { x: number; y: number; hochkant: boolean };
}
export interface Zerlegung {
  format: Kachelformat;
  ausrichtung: Ausrichtung;
  blatt: { b: number; h: number };
  karte: { b: number; h: number };
  spalten: Achse;
  reihen: Achse;
  kacheln: Kachel[];
}

function achse(karte: number, blatt: number): Achse {
  if (blatt >= karte - 0.01) return { anzahl: 1, schritt: 0, schnitt: 0 };
  let anzahl = 2;
  const fuge = () => (anzahl * blatt - karte) / (anzahl - 1);
  while (fuge() < 2 * RAND + KLEBEFLAECHE - 0.01) anzahl++;
  return { anzahl, schritt: blatt - fuge(), schnitt: fuge() >= RAND + BREITER_SCHNITT + KLEBEFLAECHE ? BREITER_SCHNITT : RAND };
}

/** Auf welche kleineren Blätter sich ein Format verteilen lässt */
export const kachelformate = (format: Papierformat): Kachelformat[] =>
  (['A4', 'A3'] as const).filter((k) => PAPIERFORMATE.indexOf(k) < PAPIERFORMATE.indexOf(format));

export function zerlege(format: Papierformat, ausrichtung: Ausrichtung, auf: Kachelformat): Zerlegung {
  const karte = blattmasse(format, ausrichtung);
  const [a, b] = (['quer', 'hoch'] as const).map((richtung) => {
    const blatt = blattmasse(auf, richtung);
    return { richtung, blatt, spalten: achse(karte.b, blatt.b), reihen: achse(karte.h, blatt.h) };
  });
  const menge = (w: typeof a) => w!.spalten.anzahl * w!.reihen.anzahl;
  const { richtung, blatt, spalten, reihen } = (menge(a) <= menge(b) ? a : b)!;

  const kacheln = Array.from({ length: spalten.anzahl * reihen.anzahl }, (_, i): Kachel => {
    const spalte = i % spalten.anzahl;
    const reihe = Math.floor(i / spalten.anzahl);
    const links = spalte ? spalten.schnitt : 0;
    const oben = reihe ? reihen.schnitt : 0;
    const rechts = spalte < spalten.anzahl - 1 ? spalten.schritt + spalten.schnitt : null;
    const unten = reihe < reihen.anzahl - 1 ? reihen.schritt + reihen.schnitt : null;
    const [mx, my] = [(blatt.b + links) / 2, (blatt.h + oben) / 2];
    // Zuerst auf die Klebefläche, sonst in den breiten Schnittstreifen
    const nummer =
      rechts !== null ? { x: (rechts + blatt.b - RAND) / 2, y: my, hochkant: true }
      : unten !== null ? { x: mx, y: (unten + blatt.h - RAND) / 2, hochkant: false }
      : links === BREITER_SCHNITT ? { x: (RAND + links) / 2, y: my, hochkant: true }
      : { x: mx, y: (RAND + oben) / 2, hochkant: false };
    return { nr: i + 1, spalte, reihe, x: spalte * spalten.schritt, y: reihe * reihen.schritt, links, oben, rechts, unten, nummer };
  });
  return { format: auf, ausrichtung: richtung, blatt, karte, spalten, reihen, kacheln };
}

/** Kurze Anleitung für den Klebeplan */
export function anleitung(z: Zerlegung): string[] {
  const seiten = [z.spalten.anzahl > 1 && 'links', z.reihen.anzahl > 1 && 'oben'].filter(Boolean).join(' und ');
  return [
    `Drucke alle Blätter auf ${z.format} in „Tatsächliche Größe“, nicht mit „An Seite anpassen“.`,
    'Miss die Linie unten nach. Ist sie 10 cm lang, stimmt die Größe.',
    `Schneide jedes Blatt ${seiten} an der gestrichelten Linie ab. Blatt 1 bleibt ganz.`,
    ...(z.spalten.anzahl > 1 ? ['Klebe jedes Blatt auf den rechten Rand des vorigen, bis die Reihe fertig ist. Die kurzen Striche zeigen, wo die Kante liegt.'] : []),
    ...(z.reihen.anzahl > 1 ? [z.spalten.anzahl > 1 ? 'Klebe dann jede Reihe auf den unteren Rand der Reihe darüber.' : 'Klebe jedes Blatt auf den unteren Rand des vorigen. Die kurzen Striche zeigen, wo die Kante liegt.'] : []),
  ];
}

/** Die eingestellte Aufteilung, falls sie zum Papierformat passt; sonst ein einziges Blatt */
export const wirksam = (format: Papierformat, kacheln: Kachelformat | null): Kachelformat | null =>
  kacheln && kachelformate(format).includes(kacheln) ? kacheln : null;
