import { flaeche } from './geometrie';
import type { Ausrichtung, Fassung, Kachelformat, Papierformat } from './modell';

/** Weißer Rand in Millimetern auf dem Papier; so viel lassen übliche Drucker frei. */
export const RAND = 5;
const PAPIERMASSE: Record<Papierformat, [number, number]> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841] };

export function blattmasse(format: Papierformat, ausrichtung: Ausrichtung) {
  const [kurz, lang] = PAPIERMASSE[format];
  return ausrichtung === 'quer' ? { b: lang, h: kurz } : { b: kurz, h: lang };
}

export function dateimasse(format: Papierformat, ausrichtung: Ausrichtung, aussen: number) {
  const { b, h } = blattmasse(format, ausrichtung);
  return { b: b + 2 * aussen, h: h + 2 * aussen };
}

/** Das Blatt in Kartenmaßen, auf jeder Seite um aussen Millimeter vergrößert. Es ist höchstens einen Hauch größer als die Karte, weil A1 nicht genau doppelt so lang ist wie A3. */
export function kartenausschnitt(format: Papierformat, ausrichtung: Ausrichtung, aussen = 0) {
  const f = flaeche(ausrichtung);
  const blatt = blattmasse(format, ausrichtung);
  const m = Math.min(blatt.b / f.b, blatt.h / f.h);
  const b = (blatt.b + 2 * aussen) / m;
  const h = (blatt.h + 2 * aussen) / m;
  return { x: (f.b - b) / 2, y: (f.h - h) / 2, b, h, rand: RAND / m, mm: 1 / m };
}

/** 300 dpi, aber nie größer als A3: Größere Bilder schaffen manche Browser nicht. */
export function pngMasse(format: Papierformat, ausrichtung: Ausrichtung, aussen = 0) {
  const { b, h } = dateimasse(format, ausrichtung, aussen);
  const m = Math.min(300 / 25.4, 4961 / Math.max(b, h));
  return { b: Math.round(b * m), h: Math.round(h * m) };
}

export const FASSUNGEN: { id: Fassung; name: string; beschreibung: string }[] = [
  { id: 'farbig', name: 'Farbig', beschreibung: 'Die fertige Karte mit allen Texten.' },
  { id: 'anmalen', name: 'Zum Anmalen', beschreibung: 'Nur Umrisse, alle Flächen sind weiß. Die Texte bleiben.' },
  { id: 'leer', name: 'Leer', beschreibung: 'Farbig, aber ohne Titel und Texte. Zum Selbstbeschriften.' },
];

export const saubererName = (titel: string) => titel.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Karte';

export function druckname(titel: string, format: Papierformat, fassung: Fassung, endung: string, kacheln: Kachelformat | null = null, anschnitt = false): string {
  const zusatz = { farbig: '', anmalen: ', zum Anmalen', leer: ', leer' }[fassung];
  return `${saubererName(titel)} (${format}${kacheln ? ` auf ${kacheln}-Blättern` : ''}${anschnitt ? ' mit Anschnitt' : ''}${zusatz}).${endung}`;
}

export interface Lauf {
  /** Nummer der Schrift in der übergebenen Reihenfolge */
  schrift: number;
  text: string;
}
const UNSICHTBAR = /[\u00ad\u200b-\u200d\u2060\ufe0e\ufe0f\ufeff]/g;

/** Verteilt einen Text auf die erste Schrift, die das jeweilige Zeichen hat. Was keine hat, wird gemeldet. */
export function laeufe(text: string, hat: ((zeichen: string) => boolean)[]): { laeufe: Lauf[]; fehlend: string[] } {
  const ergebnis: Lauf[] = [];
  const fehlend = new Set<string>();
  for (const { segment } of new Intl.Segmenter('de').segment(text.normalize('NFC'))) {
    const zeichen = segment.replace(UNSICHTBAR, '').replace(/\s/g, ' ');
    if (!zeichen) continue;
    const schrift = hat.findIndex((h) => [...zeichen].every(h));
    if (schrift < 0) {
      fehlend.add(segment);
      continue;
    }
    const letzter = ergebnis.at(-1);
    if (letzter?.schrift === schrift) letzter.text += zeichen;
    else ergebnis.push({ schrift, text: zeichen });
  }
  return { laeufe: ergebnis, fehlend: [...fehlend] };
}
