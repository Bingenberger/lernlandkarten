import type { Ausrichtung, Bereich, Layout, ObjektPlatz, Punkt, Weg } from './modell';
import {
  HAUPTWEG, LEGENDENHOEHE, MARKE, NEBENWEG, OBJEKT, SCHILD, SEITENRAND, TITELHOEHE,
  abstandZuKasten, abtasten, flaeche, kasten, ueberlappt, type Kasten,
} from './geometrie';

export interface LayoutOptionen {
  ausrichtung: Ausrichtung;
  legende: boolean;
}

export const OBJEKTVARIANTEN = 4;
const GROESSTER_MASSSTAB = 1.3;
const LUFT = 5;
const WELLE = 7;

/** Alle Grundmaße, umgerechnet auf einen Maßstab. */
function masse(s: number) {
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
type Masse = ReturnType<typeof masse>;

/** gaenge = 0: Objekte beiderseits einer senkrechten Abzweigung, sonst Zahl der waagerechten Gänge. */
interface Bauform {
  gaenge: number;
  spalten: number;
  breite: number;
  hoehe: number;
}

function schmalsteBauform(n: number, hoehe: number, m: Masse): Bauform | null {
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

interface Seite {
  bereiche: number[];
  formen: Bauform[];
  hoehe: number;
}
interface Bahn {
  y: number;
  oben: Seite;
  unten: Seite;
}

/** Alle Arten, m Bereiche in Reihenfolge auf k Bahnen zu verteilen. */
function aufteilungen(anzahlen: number[], k: number): number[][][] {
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

const ANTEILE = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];

/** Verteilt die Bereiche einer Bahn auf oben und unten, am liebsten abwechselnd. */
function planeBahn(gruppe: number[], anzahlen: number[], y0: number, h: number, breite: number, m: Masse): { bahn: Bahn; guete: number } | null {
  const nachGewicht = [...gruppe].sort((a, b) => anzahlen[b]! - anzahlen[a]!);
  const ausgewogen: [number[], number[]] = [[], []];
  const last = [0, 0];
  for (const i of nachGewicht) {
    const seite = last[0]! <= last[1]! ? 0 : 1;
    ausgewogen[seite]!.push(i);
    last[seite]! += anzahlen[i]! + 1;
  }
  ausgewogen.forEach((s) => s.sort((a, b) => a - b));
  const gerade = gruppe.filter((_, j) => j % 2 === 0);
  const ungerade = gruppe.filter((_, j) => j % 2 === 1);
  const zuteilungen: [number[], number[]][] = [[gerade, ungerade], [ungerade, gerade], ausgewogen, [ausgewogen[1], ausgewogen[0]], [gruppe, []], [[], gruppe]];

  let beste: { bahn: Bahn; guete: number } | null = null;
  ANTEILE.forEach((anteil, a) => {
    zuteilungen.forEach(([oben, unten], z) => {
      const guete = -a - (z < 2 ? 0 : z < 4 ? 3 : 6);
      if (beste && beste.guete >= guete) return;
      const platz = [anteil * h - m.hals, (1 - anteil) * h - m.hals] as const;
      const mindest = m.hw / 2 + m.welle;
      if (Math.min(anteil, 1 - anteil) * h < mindest) return;
      const seiten = [oben, unten].map((bereiche, i): Seite | null => {
        const formen = bereiche.map((b) => schmalsteBauform(anzahlen[b]!, platz[i]!, m));
        if (formen.some((f) => !f)) return null;
        const gesamt = formen.reduce((summe, f) => summe + f!.breite, 0);
        return gesamt <= breite ? { bereiche, formen: formen as Bauform[], hoehe: platz[i]! } : null;
      });
      if (seiten[0] && seiten[1]) beste = { bahn: { y: y0 + anteil * h, oben: seiten[0], unten: seiten[1] }, guete };
    });
  });
  return beste;
}

interface Plan {
  m: Masse;
  bahnen: Bahn[];
}

function plane(anzahlen: number[], bereich: { x0: number; x1: number; y0: number; y1: number }): Plan {
  const hoehe = bereich.y1 - bereich.y0;
  const alle = [1, 2, 3, 4].filter((k) => k <= Math.max(1, anzahlen.length)).flatMap((k) => aufteilungen(anzahlen, k));
  for (let s = GROESSTER_MASSSTAB; ; s *= 0.97) {
    const m = masse(s);
    const breite = bereich.x1 - bereich.x0 - 2 * m.kehre;
    let bester: { bahnen: Bahn[]; guete: number } | null = null;
    for (const gruppen of breite > 0 ? alle : []) {
      const gewichte = gruppen.map((g) => g.reduce((summe, i) => summe + anzahlen[i]! + 1, 0));
      const summe = gewichte.reduce((a, b) => a + b, 0);
      for (const gleich of gruppen.length === 1 ? [true] : [true, false]) {
        const hoehen = gewichte.map((w) => hoehe * (gleich ? 1 / gruppen.length : w / summe));
        let y = bereich.y0;
        let guete = 0;
        const bahnen: Bahn[] = [];
        for (let i = 0; i < gruppen.length; i++) {
          const h = hoehen[i]!;
          const r = planeBahn(gruppen[i]!, anzahlen, y, h, breite, m);
          if (!r) break;
          bahnen.push(r.bahn);
          guete += r.guete / gruppen.length;
          y += h;
        }
        const genugAbstand = bahnen.every((b, i) => i === 0 || b.y - bahnen[i - 1]!.y > (MARKE.h + 2 * LUFT) * m.s);
        if (bahnen.length === gruppen.length && genugAbstand && (!bester || guete > bester.guete)) bester = { bahnen, guete };
      }
    }
    if (bester) return { m, bahnen: bester.bahnen };
  }
}

/** Kleiner Zufallsgenerator mit festem Startwert: gleiche Struktur, gleiche Karte. */
function wuerfel(anzahlen: number[]) {
  let z = anzahlen.reduce((a, n) => (a * 31 + n + 7) % 2147483647, 17) || 1;
  return () => {
    z = (z * 48271) % 2147483647;
    return z / 2147483647;
  };
}

export function berechneLayout(bereiche: Bereich[], optionen: LayoutOptionen): Layout {
  const anzahlen = bereiche.map((b) => b.kompetenzen.length);
  const { b, h } = flaeche(optionen.ausrichtung);
  const rahmen = {
    x0: SEITENRAND,
    x1: b - SEITENRAND,
    y0: TITELHOEHE,
    y1: h - SEITENRAND - (optionen.legende ? LEGENDENHOEHE : 0),
  };
  const plan = plane(anzahlen, rahmen);
  let layout!: Layout;
  for (const unruhe of [1, 0.5, 0.2, 0]) {
    layout = zeichne(bereiche, plan, rahmen, optionen.ausrichtung, unruhe, wuerfel(anzahlen));
    if (findeKollisionen(layout, bereiche, optionen).length === 0) break;
  }
  return layout;
}

function zeichne(
  bereiche: Bereich[], { m, bahnen }: Plan, rahmen: { x0: number; x1: number }, ausrichtung: Ausrichtung, unruhe: number, zufall: () => number,
): Layout {
  const { ob, oh, sb, sh, nw, hw, g, s } = m;
  const objekte: Record<string, ObjektPlatz> = {};
  const schilder: Record<string, Punkt> = {};
  const wege: Weg[] = [];
  const x0 = rahmen.x0 + m.kehre;
  const x1 = rahmen.x1 - m.kehre;
  const wegY = (bahn: Bahn, i: number, x: number) => bahn.y + Math.sin((x - x0) / 30 + i * 2) * m.welle * 0.9;
  const wackeln = (weite: number) => (zufall() * 2 - 1) * weite * unruhe;

  // Hauptweg: eine Bahn nach der anderen, abwechselnd nach rechts und nach links
  const haupt: Punkt[] = [];
  bahnen.forEach((bahn, i) => {
    const nachRechts = i % 2 === 0;
    const punkte: Punkt[] = [];
    const schritte = Math.max(4, Math.round((x1 - x0) / 26));
    for (let j = 0; j <= schritte; j++) {
      const x = x0 + ((x1 - x0) * j) / schritte;
      punkte.push({ x, y: wegY(bahn, i, x) });
    }
    haupt.push(...(nachRechts ? punkte : punkte.reverse()));
    const naechste = bahnen[i + 1];
    if (naechste) {
      const aussen = nachRechts ? rahmen.x1 - hw / 2 - 1 : rahmen.x0 + hw / 2 + 1;
      const innen = nachRechts ? x1 : x0;
      const bogen = Math.min(Math.abs(aussen - innen), (naechste.y - bahn.y) / 2.2);
      haupt.push({ x: aussen, y: bahn.y + bogen }, { x: aussen, y: naechste.y - bogen });
    }
  });
  wege.push({ id: 'haupt', punkte: haupt });
  const letzteNachRechts = bahnen.length % 2 === 1;
  const markeAbstand = (MARKE.b / 2 + HAUPTWEG / 2 + 0.5) * s;
  const start = { x: x0 - markeAbstand, y: haupt[0]!.y };
  const ziel = { x: letzteNachRechts ? x1 + markeAbstand : x0 - markeAbstand, y: haupt.at(-1)!.y };

  bahnen.forEach((bahn, i) => {
    for (const [seite, richtung] of [[bahn.oben, -1], [bahn.unten, 1]] as const) {
      const spiegeln = i % 2 === 1;
      const gesamt = seite.formen.reduce((summe, f) => summe + f.breite, 0);
      const rest = x1 - x0 - gesamt;
      let links = 0;
      seite.bereiche.forEach((index, j) => {
        const form = seite.formen[j]!;
        const bereich = bereiche[index]!;
        const anteil = rest * (form.breite / gesamt);
        // Etwas Luft in die Spalten, den Rest um den Block; oben und unten versetzt
        const spalten = form.gaenge > 0 ? form.spalten : 2;
        const dehnung = Math.min(anteil * 0.6, spalten * ob * 0.3);
        const blockbreite = form.breite + dehnung;
        const von = links + (anteil - dehnung) * (richtung === -1 ? 0.3 : 0.7);
        links += form.breite + anteil;
        /** u läuft in Wegrichtung, v vom Hauptweg weg */
        const ort = (u: number, v: number): Punkt => ({ x: spiegeln ? x1 - von - u : x0 + von + u, y: bahn.y + richtung * v });
        const n = bereich.kompetenzen.length;
        const setze = (k: number, u: number, v: number) => {
          objekte[bereich.kompetenzen[k]!.id] = { ...ort(u, v), variante: 0 };
        };
        const luftV = Math.max(0, seite.hoehe - form.hoehe);
        const punkte: Punkt[] = [];
        const ansatz = (u: number) => {
          const p = ort(u, 0);
          return { x: p.x, y: wegY(bahn, i, p.x) };
        };
        const schildV = m.hals - g - sh / 2;

        if (form.gaenge === 0) {
          const mitte = n > 1 ? blockbreite / 2 : nw / 2 + g / 2;
          const reihen = Math.ceil(n / 2);
          const extra = Math.min(reihen ? luftV / reihen : 0, oh * 0.3);
          let ende = m.hals + g;
          for (let k = 0; k < n; k++) {
            const seitlich = nw / 2 + g + ob / 2 + zufall() * unruhe * Math.min(dehnung / 2, 9 * s);
            const v = m.hals + (Math.floor(k / 2) + 0.5) * (oh + g + extra) + wackeln(Math.min(extra / 2, 5 * s));
            setze(k, mitte + (n === 1 || k % 2 === 1 ? seitlich : -seitlich), v);
            ende = v;
          }
          punkte.push(ansatz(mitte));
          const schritte = Math.max(2, Math.round(ende / (30 * s)));
          for (let k = 1; k <= schritte; k++) {
            const schwung = k === schritte ? 0 : (k % 2 ? 1 : -1) * g * 0.3 * unruhe;
            punkte.push(ort(mitte + schwung, (ende * k) / schritte));
          }
          schilder[bereich.id] = ort(mitte + nw / 2 + g * 0.6 + sb / 2, schildV);
        } else {
          const p = form.gaenge;
          const steigU = nw / 2 + g / 2;
          const ersteU = nw + g;
          const spaltenbreite = ob + g + dehnung / form.spalten;
          const kehrU = ersteU + form.spalten * spaltenbreite + nw / 2;
          const takt = 2 * oh + nw + 3 * g + Math.min(luftV / p, oh * 0.25);
          const gangV = (a: number) => m.hals + a * takt + oh + g + nw / 2;
          punkte.push(ansatz(steigU));
          let k = 0;
          for (let a = 0; a < p && k < n; a++) {
            const hin = a % 2 === 0;
            const v = gangV(a);
            const bogen = Math.min(ob * 0.32, oh * 0.32);
            const anfangU = hin ? steigU : kehrU;
            const vorzeichen = hin ? 1 : -1;
            if (a === 0) punkte.push(ort(steigU + g * 0.2 * unruhe, m.hals * 0.6));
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
          schilder[bereich.id] = ort(steigU + nw / 2 + g * 0.6 + sb / 2, schildV);
        }
        wege.push({ id: bereich.id, punkte });
      });
    }
  });

  // Varianten mischen, ohne dass zwei aufeinanderfolgende gleich aussehen
  for (const bereich of bereiche) {
    let vorher = -1;
    let davor = -1;
    for (const k of bereich.kompetenzen) {
      const frei = Array.from({ length: OBJEKTVARIANTEN }, (_, v) => v).filter((v) => v !== vorher && v !== davor);
      const variante = frei[Math.floor(zufall() * frei.length)]!;
      objekte[k.id]!.variante = variante;
      davor = vorher;
      vorher = variante;
    }
  }
  return runde({ ausrichtung, massstab: s, vonHand: false, objekte, schilder, start, ziel, wege });
}

const r = (n: number) => Math.round(n * 100) / 100;
function runde(l: Layout): Layout {
  const p = <T extends Punkt>(q: T): T => ({ ...q, x: r(q.x), y: r(q.y) });
  const alle = <T extends Punkt>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([id, q]) => [id, p(q)]));
  return {
    ...l,
    massstab: Math.floor(l.massstab * 1000) / 1000,
    objekte: alle(l.objekte),
    schilder: alle(l.schilder),
    start: p(l.start),
    ziel: p(l.ziel),
    wege: l.wege.map((w) => ({ id: w.id, punkte: w.punkte.map(p) })),
  };
}

/** Nennt alles, was sich überlappt oder über die Fläche ragt. */
export function findeKollisionen(l: Layout, bereiche: Bereich[], optionen: { legende: boolean }): string[] {
  const funde: string[] = [];
  const kaesten: [string, Kasten][] = [
    ...bereiche.flatMap((b) => b.kompetenzen.map((k): [string, Kasten] => [k.id, kasten(l.objekte[k.id]!, OBJEKT, l.massstab)])),
    ...bereiche.map((b): [string, Kasten] => [`Schild ${b.id}`, kasten(l.schilder[b.id]!, SCHILD, l.massstab)]),
    ['Start', kasten(l.start, MARKE, l.massstab)],
    ['Ziel', kasten(l.ziel, MARKE, l.massstab)],
  ];
  const { b, h } = flaeche(l.ausrichtung);
  const unten = h - (optionen.legende ? LEGENDENHOEHE : 0);
  kaesten.forEach(([name, k], i) => {
    if (k.x - k.b / 2 < 0 || k.x + k.b / 2 > b || k.y - k.h / 2 < TITELHOEHE - 1 || k.y + k.h / 2 > unten) funde.push(`${name} / Rand`);
    for (const [anderer, k2] of kaesten.slice(i + 1)) if (ueberlappt(k, k2)) funde.push(`${name} / ${anderer}`);
  });
  const spuren = l.wege.map((w) => ({ id: w.id, breite: (w.id === 'haupt' ? HAUPTWEG : NEBENWEG) * l.massstab, punkte: abtasten(w.punkte) }));
  spuren.forEach((w, i) => {
    for (const [name, k] of kaesten) if (w.punkte.some((p) => abstandZuKasten(p, k) < w.breite / 2)) funde.push(`Weg ${w.id} / ${name}`);
    if (w.punkte.some((p) => p.x < w.breite / 2 || p.x > b - w.breite / 2 || p.y < TITELHOEHE - 1 || p.y > unten)) funde.push(`Weg ${w.id} / Rand`);
    if (w.id === 'haupt') return;
    for (const v of spuren.slice(i + 1))
      if (v.id !== 'haupt' && w.punkte.some((p) => v.punkte.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < (w.breite + v.breite) / 2) && !amHauptweg(p, spuren[0]!)))
        funde.push(`Weg ${w.id} / Weg ${v.id}`);
  });
  return funde;
}

/** Abzweigungen dürfen sich am Hauptweg treffen, sonst nirgends. */
function amHauptweg(p: Punkt, haupt: { breite: number; punkte: Punkt[] }): boolean {
  return haupt.punkte.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < haupt.breite);
}
