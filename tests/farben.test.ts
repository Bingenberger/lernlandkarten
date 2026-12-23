import { describe, expect, it } from 'vitest';
import { PALETTEN, kontrast, leitePaletteAb } from '../src/kern/farben';

describe('Farbschema', () => {
  for (const h of ['#e4efd3', '#ffffff', '#000000', '#7f7f7f', '#ff0000', '#1b3a5c', '#ffe45e', '#fde0e0'])
    it(`bleibt auf ${h} lesbar`, () => {
      const p = leitePaletteAb(h, 9);
      expect(p.akzente).toHaveLength(9);
      expect(kontrast(p.schrift, p.wand)).toBeGreaterThanOrEqual(4.5);
      expect(kontrast(p.schriftAufHintergrund, h)).toBeGreaterThanOrEqual(4.5);
      for (const a of p.akzente) {
        expect(a.farbe).toMatch(/^#[0-9a-f]{6}$/);
        expect(kontrast(a.schrift, a.farbe)).toBeGreaterThanOrEqual(4.5);
      }
    });
  it('nimmt die Farben einer fertigen Palette und bleibt lesbar, auch wenn sie nicht reichen', () => {
    for (const p of PALETTEN) {
      const akzente = leitePaletteAb(p.hintergrund, 12, p.akzente).akzente;
      expect(akzente.slice(0, 3).map((a) => a.farbe)).toEqual(p.akzente.slice(0, 3));
      expect(new Set(akzente.map((a) => a.farbe)).size).toBe(12);
      for (const a of akzente) expect(kontrast(a.schrift, a.farbe)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('gibt den Bereichen verschiedene Farben', () => {
    expect(new Set(leitePaletteAb('#e4efd3', 12).akzente.map((a) => a.farbe)).size).toBe(12);
  });
});
