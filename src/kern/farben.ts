type Rgb = [number, number, number];

export interface Palette {
  hintergrund: string;
  wand: string;
  kontur: string;
  schrift: string;
  schriftAufHintergrund: string;
  /** Eine Farbe je Bereich, mit der dazu lesbaren Schriftfarbe */
  akzente: { farbe: string; schrift: string }[];
}

export const DUNKEL = '#33272a';
const HELL = '#ffffff';
export const LEGENDENFARBEN = { gruen: '#6fbf5a', gelb: '#ffd93b', orange: '#f7943d' };

const zuRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const zuHex = (rgb: number[]) => '#' + rgb.map((k) => Math.round(Math.min(1, Math.max(0, k)) * 255).toString(16).padStart(2, '0')).join('');
const linear = (k: number) => (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4);
const gamma = (k: number) => (k <= 0.0031308 ? 12.92 * k : 1.055 * k ** (1 / 2.4) - 0.055);

function helligkeit(hex: string): number {
  const [r, g, b] = zuRgb(hex).map(linear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function kontrast(a: string, b: string): number {
  const [hell, dunkel] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x) as [number, number];
  return (hell + 0.05) / (dunkel + 0.05);
}
/** Dunkel, wenn lesbar; sonst weiß; Schwarz nur, wenn beides nicht reicht. */
export function schriftAuf(flaeche: string): string {
  return [DUNKEL, HELL].find((f) => kontrast(f, flaeche) >= 4.5) ?? '#000000';
}

/** OKLCH: gleiche Helligkeitswerte wirken für jeden Farbton gleich hell. */
function oklch(l: number, c: number, h: number): string {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return zuHex(
    [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ].map((k) => gamma(Math.max(0, k))),
  );
}
function farbton(hex: string): number | null {
  const [r, g, b] = zuRgb(hex).map(linear) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.hypot(A, B) < 0.01 ? null : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
}

export function mische(a: string, b: string, anteilB: number): string {
  const y = zuRgb(b);
  return zuHex(zuRgb(a).map((k, i) => k * (1 - anteilB) + y[i]! * anteilB));
}

/** Fertige Zusammenstellungen; alle Farben sind mit dunkler oder weißer Schrift lesbar. */
export const PALETTEN: { name: string; hintergrund: string; akzente: string[] }[] = [
  { name: 'Ziegelrot', hintergrund: '#fde4e1', akzente: ['#c4453f', '#f0b9b7', '#8c3a3d', '#f58a80', '#d9a08f', '#a85a50'] },
  { name: 'Bunte Häuser', hintergrund: '#e4efd3', akzente: ['#d9695c', '#6aa9c4', '#e3b04b', '#a58cc9', '#7fb069', '#e08fae'] },
  { name: 'Am Meer', hintergrund: '#e0eef4', akzente: ['#3f7f9e', '#f2c572', '#7cc4c0', '#e58a6b', '#a9bfe0', '#c9b48a'] },
  { name: 'Herbst', hintergrund: '#f7ecd4', akzente: ['#c8643a', '#e0a93b', '#8a9a4b', '#a9553f', '#d9b98a', '#7d6b57'] },
  { name: 'Beerengarten', hintergrund: '#f1e6f3', akzente: ['#8e5a9b', '#d9779b', '#6f86c2', '#b9a3d6', '#c2476b', '#8fb8a4'] },
];

/** akzentfarben: aus einer fertigen Palette; ohne sie wird alles aus dem Hintergrund abgeleitet. */
export function leitePaletteAb(hintergrund: string, anzahl: number, akzentfarben: string[] = []): Palette {
  // Erster Akzent gegenüber dem Hintergrund, die weiteren im goldenen Winkel: Nachbarn sind immer gut zu trennen
  const start = (farbton(hintergrund) ?? 200) + 180;
  const akzente = Array.from({ length: Math.max(1, anzahl) }, (_, i) => {
    const runde = Math.floor(i / (akzentfarben.length || 1));
    const farbe = akzentfarben.length
      ? mische(akzentfarben[i % akzentfarben.length]!, runde % 2 ? '#ffffff' : '#000000', Math.min(0.6, runde * 0.25))
      : oklch([0.72, 0.66, 0.8][i % 3]!, 0.105, (start + i * 137.508) % 360);
    return { farbe, schrift: schriftAuf(farbe) };
  });
  return {
    hintergrund,
    wand: mische('#ffffff', hintergrund, helligkeit(hintergrund) > 0.4 ? 0.08 : 0),
    kontur: DUNKEL,
    schrift: DUNKEL,
    schriftAufHintergrund: schriftAuf(hintergrund),
    akzente,
  };
}
