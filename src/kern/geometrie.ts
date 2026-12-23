import type { Ausrichtung, Punkt } from './modell';

/** Grundmaße in Millimetern auf der Bezugsfläche A3, bei Maßstab 1. */
export const OBJEKT = { b: 50, h: 46 };
export const SCHILD = { b: 46, h: 14 };
export const MARKE = { b: 26, h: 26 };
export const HAUPTWEG = 13;
export const NEBENWEG = 8.5;
/** Schmale Verbindung zu einem Objekt, das abseits seines Wegs steht */
export const STICHWEG = 5.5;

export const TITELHOEHE = 34;
export const LEGENDENHOEHE = 15;
export const SEITENRAND = 8;

export function flaeche(ausrichtung: Ausrichtung) {
  return ausrichtung === 'quer' ? { b: 420, h: 297 } : { b: 297, h: 420 };
}

export interface Kasten {
  x: number;
  y: number;
  b: number;
  h: number;
}
/** Linie für den Namen des Kindes, oben rechts neben dem Titel */
export const namensplatz = (f: { b: number }): Kasten => ({ x: f.b - 66, y: TITELHOEHE / 2 + 1, b: 104, h: 14 });
/** Platz für den Titel; mit Namensfeld bleibt nur die linke Seite */
export function titelkasten(f: { b: number }, namensfeld: boolean): Kasten {
  const n = namensplatz(f);
  const rechts = namensfeld ? n.x - n.b / 2 - 8 : f.b - 20;
  return { x: (20 + rechts) / 2, y: TITELHOEHE / 2 + 1, b: rechts - 20, h: 18 };
}

export const kasten = (p: Punkt, mass: { b: number; h: number }, s: number): Kasten => ({ x: p.x, y: p.y, b: mass.b * s, h: mass.h * s });

export const ueberlappt = (a: Kasten, b: Kasten) => Math.abs(a.x - b.x) * 2 < a.b + b.b - 0.01 && Math.abs(a.y - b.y) * 2 < a.h + b.h - 0.01;

export function abstandZuKasten(p: Punkt, k: Kasten): number {
  return Math.hypot(Math.max(0, Math.abs(p.x - k.x) - k.b / 2), Math.max(0, Math.abs(p.y - k.y) - k.h / 2));
}

/** Kontrollpunkte einer weichen Kurve durch alle Punkte (Catmull-Rom als Bézier). */
function segmente(p: Punkt[]): [Punkt, Punkt, Punkt, Punkt][] {
  const ergebnis: [Punkt, Punkt, Punkt, Punkt][] = [];
  const laenge = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < p.length - 1; i++) {
    const p1 = p[i]!;
    const p2 = p[i + 1]!;
    const p0 = p[i - 1] ?? p1;
    const p3 = p[i + 2] ?? p2;
    const d = laenge(p1, p2);
    // Tangenten an die Segmentlänge binden, damit enge Ecken nicht überschwingen
    const tangente = (a: Punkt, b: Punkt): Punkt => {
      const l = laenge(a, b) || 1;
      return { x: ((b.x - a.x) / l) * d, y: ((b.y - a.y) / l) * d };
    };
    const t1 = tangente(p0, p2);
    const t2 = tangente(p1, p3);
    ergebnis.push([p1, { x: p1.x + t1.x / 3, y: p1.y + t1.y / 3 }, { x: p2.x - t2.x / 3, y: p2.y - t2.y / 3 }, p2]);
  }
  return ergebnis;
}

const r = (n: number) => Math.round(n * 100) / 100;

export function pfad(punkte: Punkt[]): string {
  if (punkte.length === 0) return '';
  const start = punkte[0]!;
  return `M${r(start.x)} ${r(start.y)}` + segmente(punkte).map(([, a, b, c]) => `C${r(a.x)} ${r(a.y)} ${r(b.x)} ${r(b.y)} ${r(c.x)} ${r(c.y)}`).join('');
}

export function abtasten(punkte: Punkt[], schritt = 2): Punkt[] {
  const ergebnis: Punkt[] = punkte.slice(0, 1);
  for (const [a, b, c, d] of segmente(punkte)) {
    const n = Math.max(2, Math.ceil(Math.hypot(a.x - d.x, a.y - d.y) / schritt));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const misch = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
      ergebnis.push({ x: misch('x'), y: misch('y') });
    }
  }
  return ergebnis;
}
