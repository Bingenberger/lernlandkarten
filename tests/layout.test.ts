import { describe, expect, it } from 'vitest';
import type { Ausrichtung, Bereich } from '../src/kern/modell';
import { berechneLayout, findeKollisionen } from '../src/kern/layout';

function bereiche(...anzahlen: number[]): Bereich[] {
  let k = 0;
  return anzahlen.map((n, i) => ({
    id: `b${i + 1}`,
    name: `Bereich ${i + 1}`,
    kompetenzen: Array.from({ length: n }, () => ({ id: `k${++k}`, text: `Ich kann Nummer ${k}.` })),
  }));
}
const quer = { ausrichtung: 'quer', legende: true } as const;

const verteilungen: number[][] = [
  [1], [2], [5], [25], [0], [0, 3],
  [4, 6, 3, 4], [1, 1], [3, 3, 3], [5, 4, 6, 5, 3], [8, 8, 8, 8], [1, 20, 1], [20, 1, 1, 1], [2, 2, 2, 2, 2, 2, 2],
  Array(12).fill(1), Array(12).fill(5), Array(20).fill(2), [60], [30, 30, 30],
];

describe('Automatisches Layout', () => {
  for (const ausrichtung of ['quer', 'hoch'] as Ausrichtung[])
    for (const legende of [true, false])
      for (const v of verteilungen)
        it(`${ausrichtung}, Legende ${legende ? 'an' : 'aus'}, ${v.length > 8 ? `${v.length} × ${v[0]}` : v.join('+')}: nichts überlappt`, () => {
          const b = bereiche(...v);
          const l = berechneLayout(b, { ausrichtung, legende });
          expect(findeKollisionen(l, b, { legende })).toEqual([]);
          expect(Object.keys(l.objekte)).toHaveLength(v.reduce((a, c) => a + c, 0));
          expect(Object.keys(l.schilder)).toHaveLength(v.length);
          expect(l.wege).toHaveLength(v.length + 1);
        });

  it('hält zufällige Verteilungen aus', () => {
    let z = 7;
    const zufall = (n: number) => ((z = (z * 48271) % 2147483647) % n);
    for (let i = 0; i < 150; i++) {
      const v = Array.from({ length: 1 + zufall(9) }, () => zufall(11));
      const b = bereiche(...v);
      const l = berechneLayout(b, { ausrichtung: i % 2 ? 'hoch' : 'quer', legende: i % 3 > 0 });
      expect(findeKollisionen(l, b, { legende: i % 3 > 0 }), v.join('+')).toEqual([]);
    }
  });

  it('ergibt bei gleicher Eingabe dieselbe Karte, auch wenn sich Texte ändern', () => {
    const a = bereiche(4, 6, 3, 4);
    const b = structuredClone(a);
    b[0]!.name = 'Ganz anders';
    b[1]!.kompetenzen[2]!.text = 'Neuer Satz';
    expect(berechneLayout(b, quer)).toEqual(berechneLayout(a, quer));
  });

  it('nutzt die Fläche: übliche Mengen bleiben groß genug', () => {
    expect(berechneLayout(bereiche(4, 4, 4, 4), quer).massstab).toBeGreaterThan(0.8);
    expect(berechneLayout(bereiche(5, 5, 5, 5, 5), quer).massstab).toBeGreaterThan(0.64);
    expect(berechneLayout(bereiche(4, 4, 4, 4), { ausrichtung: 'hoch', legende: true }).massstab).toBeGreaterThan(0.75);
  });

  it('mischt die Varianten: Nachbarn sehen verschieden aus', () => {
    const b = bereiche(10, 10);
    const l = berechneLayout(b, quer);
    for (const { kompetenzen } of b)
      kompetenzen.slice(1).forEach((k, i) => expect(l.objekte[k.id]!.variante).not.toBe(l.objekte[kompetenzen[i]!.id]!.variante));
  });

  it('bemerkt eine Überlappung', () => {
    const b = bereiche(4, 4);
    const l = berechneLayout(b, quer);
    l.objekte.k1 = { ...l.objekte.k2! };
    expect(findeKollisionen(l, b, { legende: true })).toContain('k1 / k2');
  });
});
