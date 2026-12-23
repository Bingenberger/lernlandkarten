import { describe, expect, it } from 'vitest';
import type { Bereich, Layout } from '../src/kern/modell';
import { abtasten } from '../src/kern/geometrie';
import { berechneLayout, findeKollisionen } from '../src/kern/layout';
import { passeLayoutAn, stichweg, verschiebeWegpunkt, zuordnung } from '../src/kern/bearbeiten';

function bereiche(...anzahlen: number[]): Bereich[] {
  let k = 0;
  return anzahlen.map((n, i) => ({ id: `b${i + 1}`, name: `B${i + 1}`, kompetenzen: Array.from({ length: n }, () => ({ id: `k${++k}`, text: 'Ich kann.' })) }));
}
const quer = { ausrichtung: 'quer', legende: true } as const;
const abstandZumWeg = (l: Layout, id: string, p: { x: number; y: number }) =>
  Math.min(...abtasten(l.wege.find((w) => w.id === id)!.punkte, 0.5).map((q) => Math.hypot(q.x - p.x, q.y - p.y)));

describe('Weg verbiegen', () => {
  const b = bereiche(4, 4, 4, 4);
  const vorher = berechneLayout(b, quer);
  const haupt = vorher.wege.find((w) => w.id === 'haupt')!.punkte;
  it('biegt Nachbarpunkte mit und lässt ferne stehen', () => {
    const l = structuredClone(vorher);
    const mitte = Math.floor(haupt.length / 2);
    verschiebeWegpunkt(l, vorher, 'haupt', mitte, { x: haupt[mitte]!.x, y: haupt[mitte]!.y + 20 });
    const neu = l.wege.find((w) => w.id === 'haupt')!.punkte;
    expect(neu[mitte]!.y).toBeCloseTo(haupt[mitte]!.y + 20, 1);
    expect(neu[mitte + 1]!.y - haupt[mitte + 1]!.y).toBeGreaterThan(3);
    expect(neu[0]).toEqual(haupt[0]);
    expect(l.vonHand).toBe(true);
  });
  it('hält Abzweigungen am Hauptweg und Start am Wegende', () => {
    for (let i = 0; i < haupt.length; i++) {
      const l = structuredClone(vorher);
      verschiebeWegpunkt(l, vorher, 'haupt', i, { x: haupt[i]!.x + 6, y: haupt[i]!.y - 25 });
      for (const w of l.wege) if (w.id !== 'haupt') expect(abstandZumWeg(l, 'haupt', w.punkte[0]!)).toBeLessThan(1);
      const h = l.wege.find((w) => w.id === 'haupt')!.punkte;
      expect(l.start.y - h[0]!.y).toBeCloseTo(vorher.start.y - haupt[0]!.y, 1);
    }
  });
  it('führt den Anfang einer Abzweigung nur auf dem Hauptweg entlang', () => {
    const l = structuredClone(vorher);
    verschiebeWegpunkt(l, vorher, 'b1', 0, { x: 200, y: 20 });
    expect(abstandZumWeg(l, 'haupt', l.wege.find((w) => w.id === 'b1')!.punkte[0]!)).toBeLessThan(1);
  });
});

describe('Stichweg', () => {
  it('fehlt im automatischen Layout', () => {
    for (const v of [[4, 6, 3, 4], [1, 20, 1], [5], [8, 8, 8, 8]]) {
      const b = bereiche(...v);
      const l = berechneLayout(b, quer);
      for (const x of b) for (const k of x.kompetenzen) expect(stichweg(l, k.id, x.id), `${v} ${k.id}`).toBeNull();
    }
  });
  it('verbindet ein weggezogenes Objekt mit seinem Weg', () => {
    const l = berechneLayout(bereiche(4, 4), quer);
    l.objekte.k1 = { x: 390, y: 60, variante: 0 };
    const s = stichweg(l, 'k1', 'b1')!;
    expect(s[0]).toEqual({ x: 390, y: 60 });
    expect(abstandZumWeg(l, 'b1', s.at(-1)!)).toBeLessThan(1);
  });
});

describe('Handarbeit bleibt erhalten', () => {
  it('lässt alles stehen und setzt neue Kompetenzen an freie Stellen', () => {
    const alt = bereiche(4, 3, 3, 4);
    const l = berechneLayout(alt, quer);
    l.vonHand = true;
    const neu = structuredClone(alt);
    neu[1]!.kompetenzen.push({ id: 'k90', text: 'Ich neu.' });
    const r = passeLayoutAn(l, zuordnung(alt), neu, { legende: true, hindernisse: [] });
    for (const id of Object.keys(l.objekte)) expect(r.layout.objekte[id]).toEqual(l.objekte[id]);
    expect(r.eng).toBe(false);
    expect(findeKollisionen(r.layout, neu, { legende: true })).toEqual([]);
  });
  it('entfernt Gelöschtes und setzt Umgehängtes um', () => {
    const alt = bereiche(4, 3, 3);
    const l = berechneLayout(alt, quer);
    const neu = structuredClone(alt).slice(0, 2);
    neu[1]!.kompetenzen.push(neu[0]!.kompetenzen.shift()!);
    const r = passeLayoutAn(l, zuordnung(alt), neu, { legende: true, hindernisse: [] });
    expect(Object.keys(r.layout.objekte)).toHaveLength(7);
    expect(Object.keys(r.layout.schilder)).toEqual(['b1', 'b2']);
    expect(r.layout.wege.map((w) => w.id).sort()).toEqual(['b1', 'b2', 'haupt']);
    expect(abstandZumWeg(r.layout, 'b2', r.layout.objekte.k1!)).toBeLessThan(abstandZumWeg(r.layout, 'b1', r.layout.objekte.k1!));
  });
  it('gibt neuen Bereichen eine Abzweigung am Hauptweg', () => {
    const alt = bereiche(3, 3);
    const l = berechneLayout(alt, quer);
    const neu = [...structuredClone(alt), { id: 'b9', name: 'Neu', kompetenzen: [{ id: 'k90', text: 'Ich neu.' }] }];
    const r = passeLayoutAn(l, zuordnung(alt), neu, { legende: true, hindernisse: [] });
    expect(abstandZumWeg(r.layout, 'haupt', r.layout.wege.find((w) => w.id === 'b9')!.punkte[0]!)).toBeLessThan(1);
    expect(r.layout.schilder.b9).toBeDefined();
    expect(r.layout.objekte.k90).toBeDefined();
  });
  it('meldet, wenn kein Platz mehr ist, und verliert trotzdem nichts', () => {
    const alt = bereiche(8, 8, 8, 8);
    const l = berechneLayout(alt, quer);
    const neu = structuredClone(alt);
    for (let i = 0; i < 25; i++) neu[0]!.kompetenzen.push({ id: `k${100 + i}`, text: 'x' });
    const r = passeLayoutAn(l, zuordnung(alt), neu, { legende: true, hindernisse: [] });
    expect(r.eng).toBe(true);
    expect(Object.keys(r.layout.objekte)).toHaveLength(57);
  });
});
