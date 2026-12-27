import { describe, expect, it } from 'vitest';
import type { Ausrichtung, Bereich, Verlaufsart } from '../src/kern/modell';
import { berechneLayout, findeKollisionen } from '../src/kern/layout';

export function bereiche(...anzahlen: number[]): Bereich[] {
  let k = 0;
  return anzahlen.map((n, i) => ({
    id: `b${i + 1}`,
    name: `Bereich ${i + 1}`,
    kompetenzen: Array.from({ length: n }, () => ({ id: `k${++k}`, text: `Ich kann Nummer ${k}.` })),
  }));
}
const verteilungen: number[][] = [
  [1], [2], [5], [25], [0], [0, 3],
  [4, 6, 3, 4], [1, 1], [3, 3, 3], [5, 4, 6, 5, 3], [8, 8, 8, 8], [1, 20, 1], [20, 1, 1, 1], [2, 2, 2, 2, 2, 2, 2],
  Array(12).fill(1), Array(12).fill(5), Array(20).fill(2), [60], [30, 30, 30],
];

/** Je Verlauf eine eigene Testdatei, damit sie gleichzeitig laufen */
export const pruefeVerlauf = (verlauf: Verlaufsart) =>
  describe(`Wegverlauf ${verlauf}`, () => {
  for (const ausrichtung of ['quer', 'hoch'] as Ausrichtung[])
    for (const legende of [true, false])
      for (const v of verteilungen)
        it(`${verlauf}, ${ausrichtung}, Legende ${legende ? 'an' : 'aus'}, ${v.length > 8 ? `${v.length} × ${v[0]}` : v.join('+')}: nichts überlappt`, () => {
          const b = bereiche(...v);
          for (const mischung of [0, 1, 2]) {
            const l = berechneLayout(b, { ausrichtung, legende, verlauf, mischung });
            expect(findeKollisionen(l, b, { legende }), `Mischung ${mischung}`).toEqual([]);
            expect(Object.keys(l.objekte)).toHaveLength(v.reduce((a, c) => a + c, 0));
            expect(Object.keys(l.schilder)).toHaveLength(v.length);
            expect(l.wege).toHaveLength(v.length + 1);
          }
        });

  it(`${verlauf}: hält zufällige Verteilungen aus`, () => {
    let z = 7;
    const zufall = (n: number) => ((z = (z * 48271) % 2147483647) % n);
    for (let i = 0; i < 150; i++) {
      const v = Array.from({ length: 1 + zufall(9) }, () => zufall(11));
      const b = bereiche(...v);
      const l = berechneLayout(b, { ausrichtung: i % 2 ? 'hoch' : 'quer', legende: i % 3 > 0, verlauf, mischung: i % 5 });
      expect(findeKollisionen(l, b, { legende: i % 3 > 0 }), `${v.join('+')} (${i})`).toEqual([]);
    }
  });
  });
