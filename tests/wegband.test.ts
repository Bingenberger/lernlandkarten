import { describe, expect, it } from 'vitest';
import { abtasten } from '../src/kern/geometrie';
import { umriss, wegformen } from '../src/kern/wegband';

const MUSTER = ['striche', 'steine', 'bretter', 'sterne', 'spuren'] as const;
const punkte = [{ x: 0, y: 0 }, { x: 40, y: 10 }, { x: 80, y: 0 }, { x: 90, y: 40 }];

describe('Gezeichneter Weg', () => {
  it('bleibt in der Breite, die das Layout freihält, und wackelt trotzdem', () => {
    const mitte = abtasten(punkte, 0.5);
    const abstaende = umriss(punkte, 13, 1, 'haupt').map((p) => Math.min(...mitte.map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
    expect(Math.max(...abstaende)).toBeLessThanOrEqual(6.6);
    expect(new Set(abstaende.map((a) => a.toFixed(1))).size).toBeGreaterThan(3);
  });
  it('liefert geschlossene Formen und ist jedes Mal gleich', () => {
    for (const muster of MUSTER) {
      const f = wegformen({ id: 'haupt', punkte }, 13, 1, muster, null);
      expect(f).toEqual(wegformen({ id: 'haupt', punkte }, 13, 1, muster, null));
      for (const d of [f.kontur, f.rand, f.flaeche]) expect(d).toMatch(/^M[^M]+Z$/);
      expect(f.muster).toMatch(muster === 'spuren' ? /^(M[^M]+Z){2}$/ : /^(M[^M]+Z){4,}$/);
    }
  });
  it.each(MUSTER)('hält das Muster auf dem Weg: %s', (muster) => {
    const mitte = abtasten(punkte, 0.5);
    const zahlen = wegformen({ id: 'haupt', punkte }, 13, 1, muster, null).muster.match(/-?[\d.]+/g)!.map(Number);
    // Auch die Griffpunkte der Kurven liegen auf der farbigen Fläche
    for (let i = 0; i < zahlen.length; i += 2) expect(Math.min(...mitte.map((q) => Math.hypot(zahlen[i]! - q.x, zahlen[i + 1]! - q.y)))).toBeLessThan(5.4);
  });
  it.each(MUSTER)('lässt das Muster der Abzweigung nicht auf den Hauptweg laufen: %s', (muster) => {
    const ast = { id: 'b1', punkte: [{ x: 40, y: 10 }, { x: 40, y: 60 }] };
    const f = wegformen(ast, 8.5, 1, muster, { punkte, breite: 13 });
    const ys = [...f.muster.matchAll(/M[\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]));
    expect(ys.length).toBeGreaterThan(1);
    expect(Math.min(...ys)).toBeGreaterThan(15);
  });
});
