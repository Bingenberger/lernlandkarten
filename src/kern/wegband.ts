import { abtasten, pfad } from './geometrie';
import type { Punkt, Weg } from './modell';

/** Strichstärke der Kontur in Millimetern bei Maßstab 1, wie an den Häusern */
const KONTUR = 1;
const WACKELN = 0.4;
export type Wegmuster = 'striche' | 'steine' | 'bretter' | 'sterne' | 'spuren';

export interface Wegformen {
  kontur: string;
  rand: string;
  flaeche: string;
  muster: string;
}

function wuerfel(name: string) {
  let z = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 11) || 1;
  return (von: number, bis: number) => {
    z = (z * 48271) % 2147483647;
    return von + (z / 2147483647) * (bis - von);
  };
}

/** Punkte im Abstand von etwa einem Schritt, jeweils mit der Richtung quer zum Weg. */
function gerippe(punkte: Punkt[], schritt: number) {
  const dicht = abtasten(punkte, 0.5);
  const stellen: Punkt[] = [dicht[0]!];
  let weg = 0;
  for (let i = 1; i < dicht.length; i++) {
    weg += Math.hypot(dicht[i]!.x - dicht[i - 1]!.x, dicht[i]!.y - dicht[i - 1]!.y);
    if (weg >= schritt) {
      stellen.push(dicht[i]!);
      weg = 0;
    }
  }
  const ende = dicht.at(-1)!;
  if (weg > schritt / 3 || stellen.length < 2) stellen.push(ende);
  else stellen[stellen.length - 1] = ende;
  return stellen.map((p, i) => {
    const a = stellen[Math.max(0, i - 1)]!;
    const b = stellen[Math.min(stellen.length - 1, i + 1)]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { p, laengs: { x: (b.x - a.x) / l, y: (b.y - a.y) / l } };
  });
}

/** Beide Kanten schwanken unabhängig. Die äußerste Linie bleibt innerhalb der vollen Breite. */
export function umriss(punkte: Punkt[], breite: number, s: number, name: string, einzug = 0): Punkt[] {
  const wurf = wuerfel(name);
  const stellen = gerippe(punkte, 7 * s);
  const halb = breite / 2 - WACKELN * s - einzug;
  const links: Punkt[] = [];
  const rechts: Punkt[] = [];
  for (const { p, laengs } of stellen) {
    const a = halb + wurf(-WACKELN, WACKELN) * s;
    const b = halb + wurf(-WACKELN, WACKELN) * s;
    links.push({ x: p.x - laengs.y * a, y: p.y + laengs.x * a });
    rechts.push({ x: p.x + laengs.y * b, y: p.y - laengs.x * b });
  }
  // Runde Enden: drei Punkte auf einem Halbkreis
  const kappe = ({ p, laengs }: (typeof stellen)[number], vorne: 1 | -1): Punkt[] =>
    [50, 0, -50].map((grad) => {
      const w = (grad * Math.PI) / 180;
      const x = laengs.x * vorne;
      const y = laengs.y * vorne;
      return { x: p.x + (x * Math.cos(w) - y * Math.sin(w)) * halb, y: p.y + (x * Math.sin(w) + y * Math.cos(w)) * halb };
    });
  return [...links, ...kappe(stellen.at(-1)!, 1), ...rechts.reverse(), ...kappe(stellen[0]!, -1)];
}

const geschlossen = (p: Punkt[]) => pfad([...p, p[0]!]) + 'Z';

/** haupt: der Hauptweg, auf dem das Muster einer Abzweigung nicht beginnen soll. */
export function wegformen(weg: Weg, breite: number, s: number, muster: Wegmuster | undefined, haupt: { punkte: Punkt[]; breite: number } | null): Wegformen {
  // Beim Ziehen ändert sich meist nur ein Weg; die übrigen kommen aus dem Zwischenspeicher.
  const schluessel = JSON.stringify([weg, breite, s, muster, muster && haupt]);
  let formen = speicher.get(schluessel);
  if (!formen) {
    if (speicher.size > 200) speicher.clear();
    speicher.set(schluessel, (formen = berechne(weg, breite, s, muster, haupt)));
  }
  return formen;
}
const speicher = new Map<string, Wegformen>();

function berechne(weg: Weg, breite: number, s: number, muster: Wegmuster | undefined, haupt: { punkte: Punkt[]; breite: number } | null): Wegformen {
  const einzug = KONTUR * s + breite * 0.095;
  return {
    kontur: geschlossen(umriss(weg.punkte, breite, s, weg.id)),
    rand: geschlossen(umriss(weg.punkte, breite, s, weg.id, KONTUR * s)),
    flaeche: geschlossen(umriss(weg.punkte, breite, s, weg.id, einzug)),
    muster: muster ? zeichneMuster(weg, breite, s, muster, haupt) : '',
  };
}

function zeichneMuster(weg: Weg, breite: number, s: number, muster: Wegmuster, haupt: { punkte: Punkt[]; breite: number } | null): string {
  const wurf = wuerfel(`${weg.id}/${muster}`);
  const spur = haupt ? abtasten(haupt.punkte, 1) : [];
  const frei = (p: Punkt, rand: number) => !spur.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < haupt!.breite / 2 + rand);
  let d = '';
  if (muster === 'striche') {
    const l = breite * 0.2;
    const b = breite * 0.04;
    for (const { p, laengs } of gerippe(weg.punkte, breite * 0.85).slice(1, -1)) {
      if (!frei(p, l)) continue;
      const ecke = (u: number, v: number): Punkt => {
        const a = u * l + wurf(-0.15, 0.15) * s;
        const q = v * b + wurf(-0.12, 0.12) * s;
        return { x: p.x + laengs.x * a - laengs.y * q, y: p.y + laengs.y * a + laengs.x * q };
      };
      d += geschlossen([ecke(-1, -1), ecke(0, -1.2), ecke(1, -1), ecke(1, 1), ecke(0, 1.1), ecke(-1, 1)]);
    }
  } else if (muster === 'bretter') {
    // Fugen quer über den Steg
    const halb = breite * 0.36;
    const b = 0.38 * s;
    for (const { p, laengs } of gerippe(weg.punkte, 4.6 * s).slice(1, -1)) {
      if (!frei(p, 1.5 * s)) continue;
      const schief = wurf(-0.5, 0.5) * s;
      const ecke = (u: number, v: number): Punkt => {
        const a = v * b + (u / halb) * schief;
        return { x: p.x + laengs.x * a - laengs.y * u, y: p.y + laengs.y * a + laengs.x * u };
      };
      d += geschlossen([ecke(-halb, -1), ecke(0, -0.8), ecke(halb, -1), ecke(halb, 1), ecke(0, 1), ecke(-halb, 0.8)]);
    }
  } else if (muster === 'sterne') {
    for (const [i, { p, laengs }] of gerippe(weg.punkte, 7.5 * s).slice(1, -1).entries()) {
      const quer = (i % 2 ? 1 : -1) * wurf(0.04, 0.22) * breite;
      const m = { x: p.x - laengs.y * quer, y: p.y + laengs.x * quer };
      const r = wurf(0.09, 0.15) * breite;
      if (!frei(m, r)) continue;
      const dreh = wurf(0, 1.2);
      const zacken = Array.from({ length: 10 }, (_, k) => {
        const l = r * (k % 2 ? 0.48 : 1) * wurf(0.93, 1.07);
        return `${(m.x + l * Math.sin(dreh + (k * Math.PI) / 5)).toFixed(2)} ${(m.y - l * Math.cos(dreh + (k * Math.PI) / 5)).toFixed(2)}`;
      });
      d += `M${zacken.join('L')}Z`;
    }
  } else if (muster === 'spuren') {
    const stellen = gerippe(weg.punkte, 6 * s);
    for (const seite of [-1, 1]) {
      const kante = (aussen: number) =>
        stellen.map(({ p, laengs }) => {
          const q = seite * breite * (0.19 + aussen * 0.055) + wurf(-0.18, 0.18) * s;
          return { x: p.x - laengs.y * q, y: p.y + laengs.x * q };
        }).filter((q) => frei(q, 0));
      const [innen, aussen] = [kante(-1), kante(1)];
      if (Math.min(innen.length, aussen.length) > 1) d += geschlossen([...innen, ...aussen.reverse()]);
    }
  } else {
    for (const { p, laengs } of gerippe(weg.punkte, 5 * s)) {
      const quer = wurf(-0.26, 0.26) * breite;
      const m = { x: p.x - laengs.y * quer, y: p.y + laengs.x * quer };
      const r = wurf(0.45, 0.95) * s;
      if (!frei(m, r)) continue;
      d += geschlossen([0.2, 1.4, 2.7, 3.9, 5.2].map((w) => ({ x: m.x + r * wurf(0.9, 1.4) * Math.cos(w), y: m.y + r * wurf(0.6, 0.95) * Math.sin(w) })));
    }
  }
  return d;
}
