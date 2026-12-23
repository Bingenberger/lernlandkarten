import type { Wegmuster } from '../kern/wegband';

/**
 * Ein Szenario ist ein Ordner mit szenario.json und den dort genannten SVG-Dateien.
 * Neue Ordner werden beim Bauen von selbst gefunden.
 */
export interface Wegart {
  id: string;
  name: string;
  fuellung: string;
  rand: string;
  muster?: { art: Wegmuster; farbe: string };
}
export interface Grafik {
  inhalt: string;
  b: number;
  h: number;
  textfeld: { x: number; y: number; b: number; h: number } | null;
}
export interface Dekoelement {
  /** Eindeutig über alle Szenarien, zum Beispiel dorf/brunnen */
  asset: string;
  name: string;
  grafik: Grafik;
}
export interface Szenario {
  id: string;
  name: string;
  /** Im vierten Fall mit Artikel: „ein Haus“, „eine Insel“ */
  objektname: string;
  /** Vorschlag, gilt solange niemand selbst eine Farbe wählt */
  hintergrund: string;
  objekte: Grafik[];
  schild: Grafik;
  start: Grafik;
  ziel: Grafik;
  deko: Dekoelement[];
  farben: Record<string, string>;
  wegarten: Wegart[];
}
interface Konfiguration {
  name: string;
  objektname: string;
  hintergrund: string;
  reihenfolge: number;
  objekte: string[];
  schild: string;
  start: string;
  ziel: string;
  deko: { id: string; name: string; grafik: string }[];
  farben: Record<string, string>;
  wegarten: Wegart[];
}

export function leseGrafik(svg: string): Grafik {
  const viewBox = /<svg[^>]*\sviewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!viewBox) throw new Error('Grafik ohne viewBox ab 0 0');
  const feld = /<rect[^>]*data-rolle="textfeld"[^>]*>/.exec(svg)?.[0];
  const mass = (name: string) => Number(new RegExp(`\\s${name}="([\\d.]+)"`).exec(feld!)?.[1]);
  return {
    inhalt: svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim(),
    b: Number(viewBox[1]),
    h: Number(viewBox[2]),
    textfeld: feld ? { x: mass('x'), y: mass('y'), b: mass('width'), h: mass('height') } : null,
  };
}

const konfigurationen = import.meta.glob<Konfiguration>('./*/szenario.json', { eager: true, import: 'default' });
const dateien = import.meta.glob<string>('./*/*.svg', { eager: true, query: '?raw', import: 'default' });

export const SZENARIEN: Szenario[] = Object.entries(konfigurationen)
  .sort(([, a], [, b]) => a.reihenfolge - b.reihenfolge)
  .map(([pfad, k]) => {
    const ordner = pfad.replace('/szenario.json', '');
    const grafik = (name: string) => {
      const svg = dateien[`${ordner}/${name}.svg`];
      if (!svg) throw new Error(`Es fehlt ${ordner}/${name}.svg`);
      return leseGrafik(svg);
    };
    return {
      id: ordner.slice(2),
      name: k.name,
      objektname: k.objektname,
      hintergrund: k.hintergrund,
      objekte: k.objekte.map(grafik),
      schild: grafik(k.schild),
      start: grafik(k.start),
      ziel: grafik(k.ziel),
      deko: k.deko.map((d) => ({ asset: `${ordner.slice(2)}/${d.id}`, name: d.name, grafik: grafik(d.grafik) })),
      farben: k.farben,
      wegarten: k.wegarten,
    };
  });

export const szenario = (id: string): Szenario => SZENARIEN.find((s) => s.id === id) ?? SZENARIEN[0]!;
export const wegart = (s: Szenario, id: string): Wegart => s.wegarten.find((w) => w.id === id) ?? s.wegarten[0]!;

/** Sucht in allen Szenarien, damit Dekoration einen Wechsel der Landschaft übersteht. */
export function dekoelement(asset: string): { element: Dekoelement; szenario: Szenario } | null {
  for (const s of SZENARIEN) {
    const element = s.deko.find((d) => d.asset === asset);
    if (element) return { element, szenario: s };
  }
  return null;
}
