import { describe, expect, it } from 'vitest';
import { VERLAEUFE, type Verlaufsart } from '../src/kern/modell';
import { bereiche } from './layoutprobe';
import { andereAnordnung, berechneLayout, findeKollisionen } from '../src/kern/layout';

const quer = { ausrichtung: 'quer', legende: true } as const;

describe('Automatisches Layout', () => {
  it('ergibt bei gleicher Eingabe dieselbe Karte, auch wenn sich Texte ändern', () => {
    const a = bereiche(4, 6, 3, 4);
    const b = structuredClone(a);
    b[0]!.name = 'Ganz anders';
    b[1]!.kompetenzen[2]!.text = 'Neuer Satz';
    expect(berechneLayout(b, quer)).toEqual(berechneLayout(a, quer));
  });

  it('Abwandlungen sehen anders aus als ihre Vorgänger und ergeben immer dasselbe Bild', () => {
    for (const verlauf of VERLAEUFE)
      for (const v of [[4, 6, 3, 4], [5, 5, 5], [6]]) {
        const b = bereiche(...v);
        const karten = [0, 1, 2, 3, 4].map((mischung) => JSON.stringify(berechneLayout(b, { ...quer, verlauf, mischung })));
        karten.slice(1).forEach((k, i) => expect(k, `${verlauf} ${i}`).not.toBe(karten[i]));
        expect(JSON.stringify(berechneLayout(b, { ...quer, verlauf, mischung: 3 }))).toBe(karten[3]);
      }
  });

  it('„Andere Anordnung“ zeigt drei deutlich verschiedene Karten und nie zweimal hintereinander dieselbe', () => {
    const b = bereiche(6, 3, 3, 4);
    for (const verlauf of VERLAEUFE)
      for (const ausrichtung of ['quer', 'hoch'] as const) {
        const gezeigt = [berechneLayout(b, { ausrichtung, legende: true, verlauf })];
        let mischung = 0;
        for (let i = 0; i < 3; i++) {
          const neu = andereAnordnung(b, { ausrichtung, legende: true, verlauf, mischung }, gezeigt);
          // Füllt eine Karte das Blatt fast aus, gibt es nicht mehr als drei
          for (const alt of i < 2 ? gezeigt : gezeigt.slice(-1)) {
            const weg = b.map(({ id }) => Math.hypot(neu.layout.schilder[id]!.x - alt.schilder[id]!.x, neu.layout.schilder[id]!.y - alt.schilder[id]!.y));
            expect(weg.reduce((x, y) => x + y) / 4, `${verlauf} ${ausrichtung} ${i}`).toBeGreaterThan(30);
          }
          expect(neu.layout.massstab).toBeGreaterThan(gezeigt[0]!.massstab * 0.8);
          gezeigt.push(neu.layout);
          mischung = neu.mischung;
        }
      }
  });

  it('jeder Verlauf hat seine Gestalt', () => {
    const b = bereiche(4, 4, 4);
    const haupt = (verlauf: Verlaufsart) => berechneLayout(b, { ...quer, verlauf }).wege[0]!.punkte;
    const spanne = (p: { x: number; y: number }[], k: 'x' | 'y') => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k]));
    expect(spanne(haupt('mitte'), 'y')).toBeLessThan(20);
    expect(spanne(haupt('welle'), 'y')).toBeGreaterThan(50);
    expect(spanne(haupt('aufwaerts'), 'x')).toBeLessThan(20);
    expect(spanne(berechneLayout(b, { ausrichtung: 'hoch', legende: true, verlauf: 'welle' }).wege[0]!.punkte, 'x')).toBeGreaterThan(50);
    const s = haupt('schlange');
    expect(Math.abs(s[0]!.x - s.at(-1)!.x)).toBeLessThan(5);
    // Durch die Mitte: Schilder auf beiden Seiten des Wegs
    const l = berechneLayout(b, quer);
    const y = l.wege[0]!.punkte[0]!.y;
    expect(new Set(Object.values(l.schilder).map((p) => p.y < y)).size).toBe(2);
  });

  it('nutzt die Fläche: übliche Mengen bleiben groß genug', () => {
    expect(berechneLayout(bereiche(4, 4, 4, 4), quer).massstab).toBeGreaterThan(0.8);
    expect(berechneLayout(bereiche(5, 5, 5, 5, 5), quer).massstab).toBeGreaterThan(0.64);
    for (const verlauf of VERLAEUFE) for (const ausrichtung of ['quer', 'hoch'] as const)
      expect(berechneLayout(bereiche(6, 3, 3, 4), { ausrichtung, legende: true, verlauf }).massstab, `${verlauf} ${ausrichtung}`).toBeGreaterThan(0.6);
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
