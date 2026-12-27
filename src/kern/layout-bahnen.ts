import type { Punkt } from './modell';
import { HAUPTWEG, MARKE } from './geometrie';
import {
  LUFT, aufteilungen, masse, schmalsteBauform, zeichneBlock,
  type Bauform, type Block, type Masse, type Plan, type Planer, type Rahmen, type Rohkarte,
} from './bloecke';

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

const ANTEILE = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];

/** Verteilt die Bereiche einer Bahn auf oben und unten, am liebsten abwechselnd. */
function planeBahn(gruppe: number[], anzahlen: number[], y0: number, h: number, breite: number, m: Masse, beidseitig: boolean, wahl?: () => number): { bahn: Bahn; guete: number } | null {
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
  let zuteilungen: [number[], number[]][] = [[gerade, ungerade], [ungerade, gerade], ausgewogen, [ausgewogen[1], ausgewogen[0]], [gruppe, []], [[], gruppe]];

  if (wahl) {
    const seiten = gruppe.map(() => wahl() < 0.5);
    zuteilungen.push([gruppe.filter((_, j) => seiten[j]), gruppe.filter((_, j) => !seiten[j])]);
  }
  if (beidseitig && gruppe.length > 1) zuteilungen = zuteilungen.filter(([oben, unten]) => oben.length && unten.length);

  let beste: { bahn: Bahn; guete: number } | null = null;
  ANTEILE.forEach((anteil, a) => {
    zuteilungen.forEach(([oben, unten], z) => {
      const guete = wahl ? wahl() * 10 : -a - (z < 2 ? 0 : z < 4 ? 3 : 6);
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

interface Bahnenplan {
  anzahlen: number[];
  m: Masse;
  bahnen: Bahn[];
}
interface Vorgabe {
  /** Wie viele Bahnen erlaubt sind */
  bahnen: number[];
  /** Ab zwei Bereichen müssen oben und unten welche stehen */
  beidseitig: boolean;
}

function plane(anzahlen: number[], bereich: Rahmen, hoechstens: number, vorgabe: Vorgabe, wahl?: () => number): Bahnenplan {
  const hoehe = bereich.y1 - bereich.y0;
  // Ein einziger Bereich steht an der ersten oder an der zweiten Bahn
  const alle = vorgabe.bahnen.flatMap((k) => (k <= anzahlen.length ? aufteilungen(anzahlen, k) : k === 2 ? [[[0], []], [[], [0]]] : []));
  for (let s = hoechstens; ; s *= 0.97) {
    const m = masse(s);
    const breite = bereich.x1 - bereich.x0 - 2 * m.kehre;
    let bester: { bahnen: Bahn[]; guete: number } | null = null;
    for (const gruppen of breite > 0 ? alle : []) {
      const gewichte = gruppen.map((g) => g.reduce((summe, i) => summe + anzahlen[i]! + 1, 0) || 1);
      const summe = gewichte.reduce((a, b) => a + b, 0);
      for (const gleich of gruppen.length === 1 ? [true] : [true, false]) {
        const hoehen = gewichte.map((w) => hoehe * (gleich ? 1 / gruppen.length : w / summe));
        let y = bereich.y0;
        let guete = 0;
        const bahnen: Bahn[] = [];
        for (let i = 0; i < gruppen.length; i++) {
          const h = hoehen[i]!;
          const r = planeBahn(gruppen[i]!, anzahlen, y, h, breite, m, vorgabe.beidseitig, wahl);
          if (!r) break;
          bahnen.push(r.bahn);
          guete += r.guete / gruppen.length;
          y += h;
        }
        const genugAbstand = bahnen.every((b, i) => i === 0 || b.y - bahnen[i - 1]!.y > (MARKE.h + 2 * LUFT) * m.s);
        if (bahnen.length === gruppen.length && genugAbstand && (!bester || guete > bester.guete)) bester = { bahnen, guete };
      }
    }
    if (bester) return { anzahlen, m, bahnen: bester.bahnen };
  }
}

const alsPlan = (p: Bahnenplan, rahmen: Rahmen): Plan => ({ massstab: p.m.s, zeichne: (unruhe, zufall) => zeichne(p, rahmen, unruhe, zufall) });

/** Ein Weg quer durch die Mitte, Abzweigungen oben und unten. Bei sehr vielen Bereichen mehrere Bahnen. */
export const mitte: Planer = (anzahlen, rahmen, hoechstens, wahl) => {
  const eine = plane(anzahlen, rahmen, hoechstens, { bahnen: [1], beidseitig: true }, wahl);
  const frei = plane(anzahlen, rahmen, hoechstens, { bahnen: [1, 2, 3, 4], beidseitig: false }, wahl);
  return alsPlan(eine.m.s >= frei.m.s * 0.8 ? eine : frei, rahmen);
};

/** Hin und zurück, in zwei bis vier Bahnen untereinander */
export const schlange: Planer = (anzahlen, rahmen, hoechstens, wahl) =>
  alsPlan(plane(anzahlen, rahmen, hoechstens, { bahnen: [2, 3, 4], beidseitig: false }, wahl), rahmen);

function zeichne({ anzahlen, m, bahnen }: Bahnenplan, rahmen: Rahmen, unruhe: number, zufall: () => number): Rohkarte {
  const { ob, hw, s } = m;
  const x0 = rahmen.x0 + m.kehre;
  const x1 = rahmen.x1 - m.kehre;
  const wegY = (bahn: Bahn, i: number, x: number) => bahn.y + Math.sin((x - x0) / 30 + i * 2) * m.welle * 0.9;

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
  const letzteNachRechts = bahnen.length % 2 === 1;
  const markeAbstand = (MARKE.b / 2 + HAUPTWEG / 2 + 0.5) * s;
  const start = { x: x0 - markeAbstand, y: haupt[0]!.y };
  const ziel = { x: letzteNachRechts ? x1 + markeAbstand : x0 - markeAbstand, y: haupt.at(-1)!.y };

  const bloecke: Block[] = [];
  bahnen.forEach((bahn, i) => {
    for (const [seite, richtung] of [[bahn.oben, -1], [bahn.unten, 1]] as const) {
      const spiegeln = i % 2 === 1;
      const gesamt = seite.formen.reduce((summe, f) => summe + f.breite, 0);
      const rest = x1 - x0 - gesamt;
      let links = 0;
      seite.bereiche.forEach((index, j) => {
        const form = seite.formen[j]!;
        const anteil = rest * (form.breite / gesamt);
        // Etwas Luft in die Spalten, den Rest um den Block; oben und unten versetzt
        const spalten = form.gaenge > 0 ? form.spalten : 2;
        const dehnung = Math.min(anteil * 0.6, spalten * ob * 0.3);
        const von = links + (anteil - dehnung) * (richtung === -1 ? 0.3 : 0.7);
        links += form.breite + anteil;
        /** u läuft in Wegrichtung, v vom Hauptweg weg */
        const ort = (u: number, v: number): Punkt => ({ x: spiegeln ? x1 - von - u : x0 + von + u, y: bahn.y + richtung * v });
        const ansatz = (u: number) => richtung * (wegY(bahn, i, ort(u, 0).x) - bahn.y);
        bloecke[index] = zeichneBlock({ form, n: anzahlen[index]!, m, dehnung, hoehe: seite.hoehe, ort, ansatz, unruhe, zufall });
      });
    }
  });
  return { haupt, start, ziel, bloecke };
}
