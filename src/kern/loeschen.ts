import type { Bereich, Karte } from './modell';

export type Teilart = 'objekt' | 'schild' | 'marke' | 'weg' | 'stich' | 'deko' | 'titel' | 'legende' | 'name';

/** Schlüssel in karte.ausgeblendet; null für Teile, die wirklich gelöscht statt ausgeblendet werden. */
export function schluesselVon(art: Teilart, id: string): string | null {
  if (art === 'titel' || art === 'marke') return id;
  return art === 'schild' || art === 'weg' || art === 'stich' ? `${art}-${id}` : null;
}

/** Nimmt ein Teil von der Karte. Alles andere bleibt an seinem Platz. */
export function loescheTeil(karte: Karte, art: Teilart, id: string) {
  if (karte.layout) karte.layout.vonHand = true;
  if (art === 'deko') karte.deko.splice(Number(id), 1);
  else if (art === 'legende') karte.legende.an = false;
  else if (art === 'name') karte.druck.namensfeld = false;
  else if (art === 'objekt') {
    for (const b of karte.bereiche) {
      const i = b.kompetenzen.findIndex((k) => k.id === id);
      if (i >= 0) b.kompetenzen.splice(i, 1);
    }
  } else {
    const schluessel = schluesselVon(art, id)!;
    if (!karte.ausgeblendet.includes(schluessel)) karte.ausgeblendet.push(schluessel);
  }
}

export function loescheBereich(karte: Karte, id: string) {
  if (karte.layout) karte.layout.vonHand = true;
  const i = karte.bereiche.findIndex((b) => b.id === id);
  if (i >= 0) karte.bereiche.splice(i, 1);
}

/** Behält nur Schlüssel vorhandener Teile. Eine neu vergebene Kennung wäre sonst von Anfang an unsichtbar. */
export function bereinigeAusgeblendet(schluessel: string[], bereiche: Bereich[]): string[] {
  const gueltig = new Set([
    'titel', 'start', 'ziel', 'weg-haupt',
    ...bereiche.flatMap((b) => [`weg-${b.id}`, `schild-${b.id}`, ...b.kompetenzen.map((k) => `stich-${k.id}`)]),
  ]);
  return [...new Set(schluessel)].filter((s) => gueltig.has(s));
}
