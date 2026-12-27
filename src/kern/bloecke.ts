import type { Punkt } from './modell';
import { HAUPTWEG, MARKE, NEBENWEG, OBJEKT, SCHILD } from './geometrie';

export const GROESSTER_MASSSTAB = 1.3;
export const LUFT = 5;
const WELLE = 7;

/** Alle Grundmaße, umgerechnet auf einen Maßstab. */
export function masse(s: number) {
  const g = LUFT * s;
  return {
    s, g,
    ob: OBJEKT.b * s, oh: OBJEKT.h * s,
    sb: SCHILD.b * s, sh: SCHILD.h * s,
    hw: HAUPTWEG * s, nw: NEBENWEG * s,
    welle: WELLE * s,
    /** Rand links und rechts für Start, Ziel und Kehren */
    kehre: MARKE.b * s + 2 * g,
    /** Abstand von der Wegmitte bis zur ersten Objektreihe; dazwischen steht das Schild */
    hals: (HAUPTWEG / 2 + WELLE + LUFT + SCHILD.h + LUFT) * s,
  };
}
export type Masse = ReturnType<typeof masse>;

/** gaenge = 0: Objekte beiderseits einer senkrechten Abzweigung, sonst Zahl der waagerechten Gänge. */
export interface Bauform {
  gaenge: number;
  spalten: number;
  breite: number;
  hoehe: number;
}

export function schmalsteBauform(n: number, hoehe: number, m: Masse): Bauform | null {
  const { ob, oh, nw, g } = m;
  if (n === 0) return hoehe >= 0 ? { gaenge: 0, spalten: 0, breite: nw + g + m.sb + g, hoehe: 0 } : null;
  const formen: Bauform[] = [{ gaenge: 0, spalten: 0, breite: n === 1 ? nw + ob + 2 * g : nw + 2 * ob + 3 * g, hoehe: Math.ceil(n / 2) * (oh + g) }];
  for (let p = 1; p <= Math.ceil(n / 2); p++) {
    const spalten = Math.ceil(n / (2 * p));
    formen.push({
      gaenge: p,
      spalten,
      breite: nw + g + spalten * (ob + g) + (p > 1 ? nw + g : 0),
      hoehe: p * (2 * oh + nw + 3 * g),
    });
  }
  return formen.filter((f) => f.hoehe <= hoehe).sort((a, b) => a.breite - b.breite || a.gaenge - b.gaenge)[0] ?? null;
}

/** Fläche für Weg und Objekte, ohne Titel, Legende und Rand */
export interface Rahmen {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
export interface Rohkarte {
  haupt: Punkt[];
  start: Punkt;
  ziel: Punkt;
  /** je Bereich einer, in der Reihenfolge der Bereiche */
  bloecke: Block[];
}
export interface Plan {
  massstab: number;
  zeichne: (unruhe: number, zufall: () => number) => Rohkarte;
}
/**
 * Sucht die größte Anordnung bis zum Maßstab `hoechstens`. Mit `wahl` (Zufallszahlen)
 * nimmt sie irgendeine passende statt der ausgewogensten.
 */
export type Planer = (anzahlen: number[], rahmen: Rahmen, hoechstens: number, wahl?: () => number) => Plan;

/** Ergebnis für einen Bereich: Plätze der Objekte in Reihenfolge, Schild und Abzweigung */
export interface Block {
  objekte: Punkt[];
  schild: Punkt;
  punkte: Punkt[];
}

/**
 * Zeichnet eine Abzweigung in eigenen Koordinaten: u läuft entlang des Hauptwegs, v von ihm weg.
 * ansatz nennt für ein u, bei welchem v der Hauptweg dort wirklich liegt.
 */
export function zeichneBlock(o: {
  form: Bauform;
  n: number;
  m: Masse;
  /** Platz über form.breite hinaus */
  dehnung: number;
  /** Verfügbare Tiefe hinter dem Hals */
  hoehe: number;
  ort: (u: number, v: number) => Punkt;
  ansatz: (u: number) => number;
  unruhe: number;
  zufall: () => number;
}): Block {
  const { form, n, m, dehnung, ort, unruhe, zufall } = o;
  const { ob, oh, sb, sh, nw, g, s } = m;
  const objekte: Punkt[] = [];
  const punkte: Punkt[] = [];
  const wackeln = (weite: number) => (zufall() * 2 - 1) * weite * unruhe;
  const setze = (k: number, u: number, v: number) => {
    objekte[k] = ort(u, v);
  };
  const luftV = Math.max(0, o.hoehe - form.hoehe);
  const schildV = m.hals - g - sh / 2;
  let schild: Punkt;

  if (form.gaenge === 0) {
    const mitte = n > 1 ? (form.breite + dehnung) / 2 : nw / 2 + g / 2;
    const reihen = Math.ceil(n / 2);
    const extra = Math.min(reihen ? luftV / reihen : 0, oh * 0.3);
    let ende = m.hals + g;
    for (let k = 0; k < n; k++) {
      const seitlich = nw / 2 + g + ob / 2 + zufall() * unruhe * Math.min(dehnung / 2, 9 * s);
      const v = m.hals + (Math.floor(k / 2) + 0.5) * (oh + g + extra) + wackeln(Math.min(extra / 2, 5 * s));
      setze(k, mitte + (n === 1 || k % 2 === 1 ? seitlich : -seitlich), v);
      ende = v;
    }
    const beginn = o.ansatz(mitte);
    punkte.push(ort(mitte, beginn));
    const schritte = Math.max(2, Math.round(ende / (30 * s)));
    for (let k = 1; k <= schritte; k++) {
      const schwung = k === schritte ? 0 : (k % 2 ? 1 : -1) * g * 0.3 * unruhe;
      punkte.push(ort(mitte + schwung, beginn + ((ende - beginn) * k) / schritte));
    }
    schild = ort(mitte + nw / 2 + g * 0.6 + sb / 2, schildV);
  } else {
    const p = form.gaenge;
    const steigU = nw / 2 + g / 2;
    const ersteU = nw + g;
    const spaltenbreite = ob + g + dehnung / form.spalten;
    const kehrU = ersteU + form.spalten * spaltenbreite + nw / 2;
    const takt = 2 * oh + nw + 3 * g + Math.min(luftV / p, oh * 0.25);
    const gangV = (a: number) => m.hals + a * takt + oh + g + nw / 2;
    const beginn = o.ansatz(steigU);
    punkte.push(ort(steigU, beginn));
    let k = 0;
    for (let a = 0; a < p && k < n; a++) {
      const hin = a % 2 === 0;
      const v = gangV(a);
      const bogen = Math.min(ob * 0.32, oh * 0.32);
      const anfangU = hin ? steigU : kehrU;
      const vorzeichen = hin ? 1 : -1;
      if (a === 0 && beginn < m.hals * 0.45) punkte.push(ort(steigU + g * 0.2 * unruhe, m.hals * 0.6));
      punkte.push(ort(anfangU, v - bogen), ort(anfangU + vorzeichen * bogen * 0.3, v - bogen * 0.3), ort(anfangU + vorzeichen * bogen, v));
      let letzteU = anfangU;
      for (let c = 0; c < form.spalten && k < n; c++) {
        const spalte = hin ? c : form.spalten - 1 - c;
        const u = ersteU + (spalte + 0.5) * spaltenbreite;
        const frei = Math.min(dehnung / form.spalten / 2, 5 * s);
        setze(k++, u + wackeln(frei), v - nw / 2 - g - oh / 2);
        if (k < n) setze(k++, u + wackeln(frei), v + nw / 2 + g + oh / 2);
        letzteU = u;
        const schwung = (c % 2 ? 1 : -1) * g * 0.25 * unruhe;
        if (Math.abs(u - anfangU) > bogen * 1.2) punkte.push(ort(u, v + schwung));
      }
      if (k < n) {
        const kehre = hin ? kehrU : steigU;
        punkte.push(ort(kehre - vorzeichen * bogen, v), ort(kehre - vorzeichen * bogen * 0.3, v + bogen * 0.3), ort(kehre, v + bogen));
      } else if (Math.abs(letzteU - anfangU) <= bogen * 1.2) punkte.push(ort(letzteU + vorzeichen * bogen, v));
    }
    schild = ort(steigU + nw / 2 + g * 0.6 + sb / 2, schildV);
  }
  return { objekte, schild, punkte };
}

/** Alle Arten, m Bereiche in Reihenfolge auf k Bahnen zu verteilen. */
export function aufteilungen(anzahlen: number[], k: number): number[][][] {
  const m = anzahlen.length;
  const bilde = (grenzen: number[]) => {
    const g = [0, ...grenzen, m];
    return g.slice(1).map((ende, i) => Array.from({ length: ende - g[i]! }, (_, j) => g[i]! + j));
  };
  if (k === 1) return [bilde([])];
  if (m > 12) {
    // Bei sehr vielen Bereichen nur gleichmäßig nach Gewicht teilen
    const gewicht = anzahlen.map((n) => n + 1);
    const summe = gewicht.reduce((a, b) => a + b, 0);
    const grenzen: number[] = [];
    let bisher = 0;
    gewicht.forEach((w, i) => {
      if (grenzen.length < k - 1 && bisher + w / 2 >= (summe * (grenzen.length + 1)) / k && i > 0) grenzen.push(i);
      bisher += w;
    });
    return grenzen.length === k - 1 ? [bilde(grenzen)] : [];
  }
  const ergebnis: number[][][] = [];
  const waehle = (ab: number, grenzen: number[]) => {
    if (grenzen.length === k - 1) {
      ergebnis.push(bilde(grenzen));
      return;
    }
    for (let i = ab; i < m; i++) waehle(i + 1, [...grenzen, i]);
  };
  waehle(1, []);
  return ergebnis;
}

/** Kleiner Zufallsgenerator mit festem Startwert: gleiche Angaben, gleiche Karte. */
export function wuerfel(anzahlen: number[], mischung = 0) {
  let z = anzahlen.reduce((a, n) => (a * 31 + n + 7) % 2147483647, 17 + mischung * 7919) || 1;
  return () => {
    z = (z * 48271) % 2147483647;
    return z / 2147483647;
  };
}
