import { DUNKEL, leitePaletteAb, type Palette } from '../kern/farben';
import type { Karte } from '../kern/modell';
import type { Szenario } from '../szenarien';

export function paletteVon(karte: Karte): Palette {
  const p = karte.gestaltung.palette;
  return leitePaletteAb(karte.gestaltung.hintergrund, karte.bereiche.length, p.abgeleitet ? [] : Object.values(p.farben));
}
/** Für die Fassung zum Anmalen: alle Flächen weiß, Linien und Schrift dunkel */
export const umrisspalette = (p: Palette): Palette => ({
  hintergrund: '#ffffff', wand: '#ffffff', kontur: p.kontur, schrift: DUNKEL, schriftAufHintergrund: DUNKEL,
  akzente: p.akzente.map(() => ({ farbe: '#ffffff', schrift: DUNKEL })),
});
/** Farben als CSS-Variablen, wie sie die Grafiken erwarten */
export const farbstil = (palette: Palette, dach: string, von: Szenario, nurUmriss = false) =>
  Object.entries({ wand: palette.wand, kontur: palette.kontur, dach, ...von.farben })
    .map(([name, farbe]) => `--farbe-${name}:${nurUmriss && name !== 'kontur' ? '#ffffff' : farbe}`)
    .join(';');
