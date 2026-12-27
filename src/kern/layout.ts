import type { Ausrichtung, Bereich, Layout, ObjektPlatz, Punkt, Verlaufsart } from './modell';
import {
  HAUPTWEG, LEGENDENHOEHE, MARKE, NEBENWEG, OBJEKT, SCHILD, SEITENRAND, TITELHOEHE,
  abstandZuKasten, abtasten, flaeche, kasten, ueberlappt, type Kasten,
} from './geometrie';
import { GROESSTER_MASSSTAB, wuerfel, type Planer, type Rohkarte } from './bloecke';
import { mitte, schlange } from './layout-bahnen';
import { welle } from './layout-welle';
import { aufwaerts, pendel } from './layout-aufwaerts';

export interface LayoutOptionen {
  ausrichtung: Ausrichtung;
  legende: boolean;
  verlauf?: Verlaufsart;
  mischung?: number;
}

export const OBJEKTVARIANTEN = 4;
/** So viel kleiner dürfen die Objekte werden, damit es für Abwandlungen genug Auswahl gibt. */
const SPIELRAUM = [0.93, 1, 0.97, 0.87, 0.9];
const PLANER: Record<Verlaufsart, Planer> = { mitte, schlange, welle, aufwaerts };

export function berechneLayout(bereiche: Bereich[], optionen: LayoutOptionen): Layout {
  const { ausrichtung, legende, verlauf = 'mitte', mischung = 0 } = optionen;
  const anzahlen = bereiche.map((b) => b.kompetenzen.length);
  const { b, h } = flaeche(ausrichtung);
  const rahmen = { x0: SEITENRAND, x1: b - SEITENRAND, y0: TITELHOEHE, y1: h - SEITENRAND - (legende ? LEGENDENHOEHE : 0) };
  const planer = verlauf === 'welle' && ausrichtung === 'hoch' ? pendel : PLANER[verlauf];
  let plan = planer(anzahlen, rahmen, GROESSTER_MASSSTAB);
  if (mischung) plan = planer(anzahlen, rahmen, plan.massstab * SPIELRAUM[mischung % SPIELRAUM.length]!, wuerfel(anzahlen, mischung));
  let layout!: Layout;
  for (let versuch = 0; versuch < 12; versuch++) {
    for (const unruhe of [1, 0.5, 0.2, 0]) {
      const zufall = wuerfel(anzahlen, mischung);
      layout = fertige(plan.zeichne(unruhe, zufall), bereiche, ausrichtung, plan.massstab, mischung % 2 === 1, zufall);
      if (findeKollisionen(layout, bereiche, { legende }).length === 0) return layout;
    }
    plan = planer(anzahlen, rahmen, plan.massstab * 0.96, mischung ? wuerfel(anzahlen, mischung + versuch * 2) : undefined);
  }
  return layout;
}

/** Wie weit die Schilder im Mittel auseinanderliegen. Sie zeigen am deutlichsten, ob zwei Karten verschieden wirken. */
function unterschied(a: Layout, b: Layout): number {
  const abstaende = Object.entries(a.schilder).map(([id, p]) => Math.hypot(p.x - (b.schilder[id]?.x ?? 0), p.y - (b.schilder[id]?.y ?? 0)));
  return abstaende.reduce((x, y) => x + y, 0) / Math.max(1, abstaende.length);
}

/** Sucht ab der aktuellen Mischung die nächste, die sich von den zuletzt gezeigten Karten deutlich unterscheidet. */
export function andereAnordnung(bereiche: Bereich[], optionen: LayoutOptionen, gezeigt: Layout[]): { mischung: number; layout: Layout } {
  const deutlich = 45;
  let beste: { mischung: number; layout: Layout; abstand: number } | null = null;
  for (let i = 1; i <= 10; i++) {
    const mischung = (optionen.mischung ?? 0) + i;
    const layout = berechneLayout(bereiche, { ...optionen, mischung });
    const abstand = Math.min(...gezeigt.map((g) => unterschied(layout, g)));
    if (!beste || abstand > beste.abstand) beste = { mischung, layout, abstand };
    if (abstand >= deutlich) break;
  }
  return { mischung: beste!.mischung, layout: beste!.layout };
}

function fertige(roh: Rohkarte, bereiche: Bereich[], ausrichtung: Ausrichtung, massstab: number, spiegeln: boolean, zufall: () => number): Layout {
  const { b } = flaeche(ausrichtung);
  const lege = (p: Punkt): Punkt => ({ x: spiegeln ? b - p.x : p.x, y: p.y });
  const objekte: Record<string, ObjektPlatz> = {};
  bereiche.forEach((bereich, i) => bereich.kompetenzen.forEach((k, j) => (objekte[k.id] = { ...lege(roh.bloecke[i]!.objekte[j]!), variante: 0 })));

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
  return runde({
    ausrichtung,
    massstab,
    vonHand: false,
    objekte,
    schilder: Object.fromEntries(bereiche.map((x, i) => [x.id, lege(roh.bloecke[i]!.schild)])),
    start: lege(roh.start),
    ziel: lege(roh.ziel),
    wege: [{ id: 'haupt', punkte: roh.haupt.map(lege) }, ...bereiche.map((x, i) => ({ id: x.id, punkte: roh.bloecke[i]!.punkte.map(lege) }))],
  });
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
