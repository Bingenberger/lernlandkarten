import {
  HAUPTWEG, LEGENDENHOEHE, MARKE, NEBENWEG, OBJEKT, SCHILD, TITELHOEHE,
  abstandZuKasten, abtasten, flaeche, kasten, ueberlappt, type Kasten,
} from './geometrie';
import { OBJEKTVARIANTEN } from './layout';
import type { Ausrichtung, Bereich, Layout, Punkt } from './modell';

export const klemme = (w: number, von: number, bis: number) => Math.min(bis, Math.max(von, w));

/** Hält einen Mittelpunkt auf der Fläche, damit nichts unerreichbar wird. */
export function begrenze(p: Punkt, ausrichtung: Ausrichtung): Punkt {
  const { b, h } = flaeche(ausrichtung);
  const r = (n: number) => Math.round(n * 100) / 100;
  return { x: r(klemme(p.x, 5, b - 5)), y: r(klemme(p.y, 5, h - 5)) };
}

const plus = (p: Punkt, d: Punkt, f = 1): Punkt => ({ x: p.x + d.x * f, y: p.y + d.y * f });
const minus = (a: Punkt, b: Punkt): Punkt => ({ x: a.x - b.x, y: a.y - b.y });
const abstand = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y);

export function naechster(spur: Punkt[], p: Punkt): Punkt {
  let bester = spur[0]!;
  for (const q of spur) if (abstand(q, p) < abstand(bester, p)) bester = q;
  return { ...bester };
}

/** Verschiebt einen Stützpunkt; die Nachbarn folgen mit abnehmender Stärke. */
function biege(punkte: Punkt[], index: number, delta: Punkt, reichweite: number, ersterFest: boolean): Punkt[] {
  const strecke = [0];
  for (let i = 1; i < punkte.length; i++) strecke.push(strecke[i - 1]! + abstand(punkte[i - 1]!, punkte[i]!));
  return punkte.map((p, i) => {
    if (i === 0 && ersterFest && index !== 0) return { ...p };
    const d = Math.abs(strecke[i]! - strecke[index]!) / reichweite;
    return i === index ? plus(p, delta) : d < 1 ? plus(p, delta, Math.cos((d * Math.PI) / 2) ** 2) : { ...p };
  });
}

/** Wie weit sich der Hauptweg an der Stelle p verschoben hat. */
function versatz(alt: Punkt[], neu: Punkt[], p: Punkt): Punkt {
  let beste = { d: Infinity, v: { x: 0, y: 0 } };
  for (let i = 0; i < alt.length - 1; i++) {
    const a = alt[i]!;
    const b = alt[i + 1]!;
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
    const t = klemme(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2, 0, 1);
    const d = abstand(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (d < beste.d) {
      const va = minus(neu[i]!, a);
      const vb = minus(neu[i + 1]!, b);
      beste = { d, v: { x: va.x + (vb.x - va.x) * t, y: va.y + (vb.y - va.y) * t } };
    }
  }
  return beste.v;
}

/**
 * Setzt einen Stützpunkt auf ziel. ausgang ist der Stand zu Beginn des Ziehens: So hängt das
 * Ergebnis nur vom Zielpunkt ab, nicht vom Weg der Maus dorthin.
 */
export function verschiebeWegpunkt(l: Layout, ausgang: Layout, id: string, index: number, ziel: Punkt) {
  const finde = (x: Layout, wegId: string) => x.wege.find((w) => w.id === wegId);
  const alt = finde(ausgang, id);
  const weg = finde(l, id);
  const altHaupt = finde(ausgang, 'haupt');
  if (!alt?.punkte[index] || !weg || !altHaupt) return;
  const reichweite = Math.max(25, 60 * l.massstab);
  l.vonHand = true;
  let p = begrenze(ziel, l.ausrichtung);

  if (id !== 'haupt') {
    if (index === 0) p = naechster(abtasten(altHaupt.punkte, 0.5), p);
    const delta = minus(p, alt.punkte[index]!);
    weg.punkte = biege(alt.punkte, index, delta, reichweite, true);
    if (index === 0 && ausgang.schilder[id]) l.schilder[id] = begrenze(plus(ausgang.schilder[id]!, delta), l.ausrichtung);
    return;
  }
  const neu = biege(alt.punkte, index, minus(p, alt.punkte[index]!), reichweite, false);
  weg.punkte = neu;
  l.start = begrenze(plus(ausgang.start, minus(neu[0]!, alt.punkte[0]!)), l.ausrichtung);
  l.ziel = begrenze(plus(ausgang.ziel, minus(neu.at(-1)!, alt.punkte.at(-1)!)), l.ausrichtung);
  const spur = abtasten(neu, 0.5);
  for (const ast of ausgang.wege) {
    const hier = finde(l, ast.id);
    if (ast.id === 'haupt' || !hier) continue;
    const anfang = ast.punkte[0]!;
    const delta = minus(naechster(spur, plus(anfang, versatz(alt.punkte, neu, anfang))), anfang);
    hier.punkte = biege(ast.punkte, 0, delta, reichweite, false);
    if (ausgang.schilder[ast.id]) l.schilder[ast.id] = begrenze(plus(ausgang.schilder[ast.id]!, delta), l.ausrichtung);
  }
}

/** Verbindung von einem abseits stehenden Objekt zu seinem Weg; null, wenn es nah genug steht. */
export function stichweg(l: Layout, kompetenzId: string, bereichId: string): Punkt[] | null {
  const platz = l.objekte[kompetenzId];
  const weg = l.wege.find((w) => w.id === bereichId);
  if (!platz || !weg) return null;
  const k = kasten(platz, OBJEKT, l.massstab);
  let beste = { d: Infinity, p: weg.punkte[0]! };
  for (const p of abtasten(weg.punkte, 1)) {
    const d = abstandZuKasten(p, k);
    if (d < beste.d - 1e-6 || (d < beste.d + 1e-6 && abstand(p, platz) < abstand(beste.p, platz))) beste = { d, p };
  }
  if (beste.d < (NEBENWEG / 2 + 17) * l.massstab) return null;
  const a = { x: platz.x, y: platz.y };
  const b = beste.p;
  // Leichter Bogen, damit es nicht wie mit dem Lineal gezogen aussieht
  const bogen = 0.07;
  return [a, { x: (a.x + b.x) / 2 - (b.y - a.y) * bogen, y: (a.y + b.y) / 2 + (b.x - a.x) * bogen }, { x: b.x, y: b.y }];
}

/** Welche Kompetenz zu welchem Bereich gehört. */
export const zuordnung = (bereiche: Bereich[]) => new Map(bereiche.flatMap((b) => b.kompetenzen.map((k): [string, string] => [k.id, b.id])));

interface Umfeld {
  kaesten: Kasten[];
  spuren: { punkte: Punkt[]; breite: number }[];
  rahmen: { x0: number; y0: number; x1: number; y1: number };
}

function istFrei(k: Kasten, u: Umfeld, luft: number): boolean {
  const { x0, y0, x1, y1 } = u.rahmen;
  if (k.x - k.b / 2 < x0 || k.x + k.b / 2 > x1 || k.y - k.h / 2 < y0 || k.y + k.h / 2 > y1) return false;
  const weit = { ...k, b: k.b + 2 * luft, h: k.h + 2 * luft };
  if (u.kaesten.some((a) => ueberlappt(weit, a))) return false;
  return !u.spuren.some((w) => w.punkte.some((p) => abstandZuKasten(p, k) < w.breite / 2 + luft));
}

/**
 * Ergänzt und entfernt, was sich an der Struktur geändert hat, ohne Vorhandenes zu bewegen.
 * eng = true: Für mindestens ein Teil gab es keine freie Stelle, es überlappt.
 */
export function passeLayoutAn(
  alt: Layout, vorher: Map<string, string>, bereiche: Bereich[], optionen: { legende: boolean; hindernisse: Kasten[] },
): { layout: Layout; eng: boolean } {
  const l = structuredClone(alt);
  const s = l.massstab;
  const jetzt = zuordnung(bereiche);
  const bIds = new Set(bereiche.map((b) => b.id));
  for (const id of Object.keys(l.objekte)) if (!jetzt.has(id) || (vorher.has(id) && vorher.get(id) !== jetzt.get(id))) delete l.objekte[id];
  for (const id of Object.keys(l.schilder)) if (!bIds.has(id)) delete l.schilder[id];
  l.wege = l.wege.filter((w) => w.id === 'haupt' || bIds.has(w.id));

  const { b, h } = flaeche(l.ausrichtung);
  const breite = (id: string) => (id === 'haupt' ? HAUPTWEG : NEBENWEG) * s;
  const u: Umfeld = {
    kaesten: [
      ...Object.values(l.objekte).map((p) => kasten(p, OBJEKT, s)),
      ...Object.values(l.schilder).map((p) => kasten(p, SCHILD, s)),
      kasten(l.start, MARKE, s), kasten(l.ziel, MARKE, s), ...optionen.hindernisse,
    ],
    spuren: l.wege.map((w) => ({ punkte: abtasten(w.punkte, 2), breite: breite(w.id) })),
    rahmen: { x0: 2, y0: TITELHOEHE, x1: b - 2, y1: h - 2 - (optionen.legende ? LEGENDENHOEHE : 0) },
  };
  let eng = false;

  for (const bereich of bereiche) {
    if (!l.schilder[bereich.id] || !l.wege.some((w) => w.id === bereich.id)) {
      eng = !neueAbzweigung(l, bereich.id, u, s) || eng;
    }
    const spur = abtasten(l.wege.find((w) => w.id === bereich.id)!.punkte, 3);
    let letzte = bereich.kompetenzen.map((k) => l.objekte[k.id]?.variante).filter((v) => v !== undefined).at(-1) ?? 0;
    for (const k of bereich.kompetenzen) {
      if (l.objekte[k.id]) continue;
      const kandidaten: { p: Punkt; kosten: number }[] = [];
      for (let x = u.rahmen.x0 + (OBJEKT.b * s) / 2; x <= u.rahmen.x1 - (OBJEKT.b * s) / 2; x += 4)
        for (let y = u.rahmen.y0 + (OBJEKT.h * s) / 2; y <= u.rahmen.y1 - (OBJEKT.h * s) / 2; y += 4) {
          const p = { x, y };
          const kante = kasten(p, OBJEKT, s);
          kandidaten.push({ p, kosten: Math.min(...spur.map((q) => abstandZuKasten(q, kante))) + abstand(p, spur.at(-1)!) * 0.01 });
        }
      kandidaten.sort((a, c) => a.kosten - c.kosten);
      const frei = kandidaten.find(({ p }) => istFrei(kasten(p, OBJEKT, s), u, 2 * s));
      if (!frei) eng = true;
      const p = frei?.p ?? versetzt(spur.at(-1)!, Object.keys(l.objekte).length);
      letzte = (letzte + 1) % OBJEKTVARIANTEN;
      l.objekte[k.id] = { ...begrenze(p, l.ausrichtung), variante: letzte };
      u.kaesten.push(kasten(l.objekte[k.id]!, OBJEKT, s));
    }
  }
  return { layout: l, eng };
}

/** Ohne freie Stelle liegen neue Objekte aufgefächert am Ende des Wegs, damit man jedes greifen kann. */
const versetzt = (p: Punkt, n: number): Punkt => ({ x: p.x + ((n * 7) % 43) - 21, y: p.y + ((n * 11) % 37) - 18 });

/** Sucht am Hauptweg eine Stelle für Abzweigung und Schild. false, wenn es nur mit Überlappung ging. */
function neueAbzweigung(l: Layout, id: string, u: Umfeld, s: number): boolean {
  const haupt = abtasten(l.wege.find((w) => w.id === 'haupt')!.punkte, 4);
  const andere = u.spuren.filter((w) => w.breite !== HAUPTWEG * s);
  const nebenweg = NEBENWEG * s;
  const setze = (a: Punkt, seite: number, laenge: number, rechts: number) => {
    const ende = { x: a.x, y: a.y + seite * laenge };
    const schild = { x: a.x + rechts * (nebenweg / 2 + 3 * s + (SCHILD.b * s) / 2), y: a.y + seite * (HAUPTWEG / 2 + 6 + SCHILD.h / 2) * s };
    return { schild, punkte: [{ ...a }, { x: a.x + 1.5 * s, y: a.y + (seite * laenge) / 2 }, ende] };
  };
  const uebernimm = (v: ReturnType<typeof setze>) => {
    l.wege.push({ id, punkte: v.punkte });
    l.schilder[id] = begrenze(v.schild, l.ausrichtung);
    u.spuren.push({ punkte: abtasten(v.punkte, 2), breite: nebenweg });
    u.kaesten.push(kasten(v.schild, SCHILD, s));
  };
  for (const laenge of [75, 50, 32])
    for (const a of haupt)
      for (const seite of [-1, 1])
        for (const rechts of [1, -1]) {
          const v = setze(a, seite, laenge * s, rechts);
          const anfang = (HAUPTWEG / 2 + 2) * s;
          const streifen: Kasten = { x: a.x, y: a.y + (seite * (anfang + laenge * s)) / 2, b: nebenweg, h: laenge * s - anfang };
          if (istFrei(streifen, { ...u, spuren: andere }, 2 * s) && istFrei(kasten(v.schild, SCHILD, s), u, s)) {
            uebernimm(v);
            return true;
          }
        }
  uebernimm(setze(haupt[Math.floor(haupt.length / 2)]!, 1, 32 * s, 1));
  return false;
}
