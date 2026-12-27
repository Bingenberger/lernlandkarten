import type { Punkt } from './modell';
import { MARKE } from './geometrie';
import { aufteilungen, masse, schmalsteBauform, zeichneBlock, type Bauform, type Block, type Masse, type Planer, type Rahmen, type Rohkarte } from './bloecke';

/** Ein Bogen des Wegs: im Tal stehen die Abzweigungen darüber, auf dem Berg darunter. */
interface Bogen {
  tal: boolean;
  bereiche: number[];
  formen: Bauform[];
  breite: number;
}
interface Wellenplan {
  anzahlen: number[];
  m: Masse;
  boegen: Bogen[];
  /** Tiefe hinter der Wegmitte für Abzweigungen, als Anteil der Höhe */
  tiefe: number;
}

const TIEFEN = [0.62, 0.68, 0.74, 0.8, 0.85];
/** Kleinster Platz für die Steigung zwischen zwei Bögen */
const steigung = (m: Masse) => m.hw + 2 * m.g + 14 * m.s;

function boegen(gruppen: number[][], talZuerst: boolean, alleFormen: (Bauform | null)[], breite: number, m: Masse): Bogen[] | null {
  const ergebnis: Bogen[] = [];
  let rest = breite - steigung(m) * Math.max(gruppen.length - 1, gruppen.length === 1 ? 2 : 0);
  for (const [i, bereiche] of gruppen.entries()) {
    const formen: Bauform[] = [];
    for (const b of bereiche) {
      const form = alleFormen[b];
      if (!form) return null;
      formen.push(form);
    }
    const summe = formen.reduce((a, f) => a + f.breite, 0);
    rest -= summe;
    if (rest < 0) return null;
    ergebnis.push({ tal: (i % 2 === 0) === talZuerst, bereiche, formen, breite: summe });
  }
  return ergebnis;
}

export const welle: Planer = (anzahlen, rahmen, hoechstens, wahl) => {
  const hoehe = rahmen.y1 - rahmen.y0;
  const n = anzahlen.length;
  const zahlen = n === 1 ? [1] : [2, 3, 4, 5, 6].filter((k) => k <= n);
  const alle = zahlen.flatMap((k) => aufteilungen(anzahlen, k));
  const suche = (ab: number, guete: (k: number, tiefe: number, talZuerst: boolean) => number): Wellenplan => {
    for (let s = ab; ; s *= 0.97) {
      const m = masse(s);
      const breite = rahmen.x1 - rahmen.x0 - 2 * m.kehre;
      let bester: { plan: Wellenplan; guete: number } | null = null;
      if (breite > 0)
        for (const tiefe of TIEFEN) {
          if ((1 - tiefe) * hoehe < (MARKE.h / 2 + 2) * s) continue;
          const formen = anzahlen.map((k) => schmalsteBauform(k, tiefe * hoehe - m.hals, m));
          for (const gruppen of alle)
            for (const talZuerst of [true, false]) {
              const wert = guete(gruppen.length, tiefe, talZuerst);
              if (bester && bester.guete >= wert) continue;
              const b = boegen(gruppen, talZuerst, formen, breite, m);
              if (b) bester = { plan: { anzahlen, m, boegen: b, tiefe }, guete: wert };
            }
        }
      if (bester) return bester.plan;
    }
  };
  // Erst die größte Anordnung suchen, dann für mehr Bögen und sanftere Steigungen etwas davon abgeben
  let plan = suche(hoechstens, () => 0);
  const schoen = (k: number, tiefe: number, talZuerst: boolean) => Math.min(k, 4) - tiefe * 4 + (talZuerst ? 0.1 : 0);
  plan = suche(wahl ? plan.m.s : plan.m.s * 0.97, wahl ? () => wahl() : schoen);
  return { massstab: plan.m.s, zeichne: (unruhe, zufall) => zeichne(plan, rahmen, unruhe, zufall) };
};

function zeichne({ anzahlen, m, boegen: b, tiefe }: Wellenplan, rahmen: Rahmen, unruhe: number, zufall: () => number): Rohkarte {
  const { s } = m;
  const hoehe = rahmen.y1 - rahmen.y0;
  const x0 = rahmen.x0 + m.kehre;
  const x1 = rahmen.x1 - m.kehre;
  const yVon = (tal: boolean) => (tal ? rahmen.y0 + tiefe * hoehe : rahmen.y1 - tiefe * hoehe);
  const allein = b.length === 1;
  const steigungen = allein ? 2 : b.length - 1;
  const rest = x1 - x0 - b.reduce((a, x) => a + x.breite, 0) - steigungen * steigung(m);
  const flanke = steigung(m) + Math.min((rest * 0.5) / steigungen, 60 * s);
  const uebrig = x1 - x0 - b.reduce((a, x) => a + x.breite, 0) - steigungen * flanke;
  const gesamt = b.reduce((a, x) => a + x.breite, 0);

  /** Jede Stufe verbindet zwei Höhen; sie reicht ein Stück unter die Nachbarn, wo ohnehin der Hals frei ist. */
  const ueber = 20 * s * unruhe;
  const stufen: { von: number; bis: number; a: number; b: number }[] = [];
  const plaetze: { bogen: Bogen; links: number; breite: number }[] = [];
  let x = x0;
  const stufe = (a: number, z: number) => {
    stufen.push({ von: x - ueber, bis: x + flanke + ueber, a, b: z });
    x += flanke;
  };
  if (allein) stufe((yVon(true) + yVon(false)) / 2, yVon(b[0]!.tal));
  b.forEach((bogen, i) => {
    const breite = bogen.breite + uebrig * (bogen.breite / gesamt);
    plaetze.push({ bogen, links: x, breite });
    x += breite;
    if (b[i + 1]) stufe(yVon(bogen.tal), yVon(!bogen.tal));
  });
  if (allein) stufe(yVon(b[0]!.tal), (yVon(true) + yVon(false)) / 2);

  const wegY = (px: number) => {
    let y = stufen.length ? stufen[0]!.a : yVon(b[0]!.tal);
    for (const st of stufen) {
      const t = Math.min(1, Math.max(0, (px - st.von) / (st.bis - st.von)));
      y += (st.b - st.a) * t * t * (3 - 2 * t);
    }
    return y + Math.sin((px - x0) / 30) * m.welle * 0.5;
  };
  const schritte = Math.max(8, Math.ceil((x1 - x0) / Math.min(13, flanke / 4)));
  const haupt = Array.from({ length: schritte + 1 }, (_, j) => {
    const px = x0 + ((x1 - x0) * j) / schritte;
    return { x: px, y: wegY(px) };
  });

  const bloecke: Block[] = [];
  for (const { bogen, links, breite } of plaetze) {
    const mitteY = yVon(bogen.tal);
    const richtung = bogen.tal ? -1 : 1;
    let von = links;
    bogen.bereiche.forEach((index, j) => {
      const form = bogen.formen[j]!;
      const platz = breite * (form.breite / bogen.breite);
      const dehnung = Math.min((platz - form.breite) * 0.7, (form.gaenge > 0 ? form.spalten : 2) * m.ob * 0.3);
      const beginn = von + (platz - form.breite - dehnung) / 2;
      von += platz;
      const ort = (u: number, v: number): Punkt => ({ x: beginn + u, y: mitteY + richtung * v });
      const ansatz = (u: number) => richtung * (wegY(beginn + u) - mitteY);
      bloecke[index] = zeichneBlock({ form, n: anzahlen[index]!, m, dehnung, hoehe: tiefe * hoehe - m.hals, ort, ansatz, unruhe, zufall });
    });
  }
  const seitlich = (MARKE.b / 2 + m.hw / s / 2 + 0.5) * s;
  return { haupt, start: { x: x0 - seitlich, y: haupt[0]!.y }, ziel: { x: x1 + seitlich, y: haupt.at(-1)!.y }, bloecke };
}
