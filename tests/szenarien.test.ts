import { describe, expect, it } from 'vitest';
import { DUNKEL, kontrast } from '../src/kern/farben';
import { MARKE, OBJEKT, SCHILD } from '../src/kern/geometrie';
import { SZENARIEN, dekoelement, type Grafik } from '../src/szenarien';

const anzahl = (g: Grafik, rolle: string) => [...g.inhalt.matchAll(/data-rolle="([^"]+)"/g)].filter((m) => m[1]!.split(' ').includes(rolle)).length;
/** Punkte entlang der gezeichneten Kurven; versteht M, L, Q, C und Z mit absoluten Angaben */
function kurvenpunkte(d: string): { x: number; y: number }[] {
  expect(d).toMatch(/^[MLQCZ\d\s.-]+$/);
  const punkte: { x: number; y: number }[] = [];
  let hier = { x: 0, y: 0 };
  for (const [, art, werte] of d.matchAll(/([MLQC])([^MLQCZ]*)/g)) {
    const z = (werte!.match(/-?[\d.]+/g) ?? []).map(Number);
    const n = { M: 2, L: 2, Q: 4, C: 6 }[art as 'M']!;
    for (let i = 0; i < z.length; i += n) {
      const p = [hier.x, hier.y, ...z.slice(i, i + n)];
      for (let k = art === 'M' ? 16 : 1; k <= 16; k++) {
        // De Casteljau
        let q = p;
        while (q.length > 2) q = q.slice(0, -2).map((w, j) => w + (q[j + 2]! - w) * (k / 16));
        punkte.push({ x: q[0]!, y: q[1]! });
      }
      hier = punkte.at(-1)!;
    }
  }
  return punkte;
}
const verhaeltnis = (g: Grafik) => g.b / g.h;

it('kennt alle Landschaften in fester Reihenfolge', () => expect(SZENARIEN.map((s) => s.name)).toEqual(['Dorf', 'Wald', 'Inseln', 'Bergpfad', 'Weltraum', 'Bauernhof']));

describe.each(SZENARIEN)('Szenario $name', (s) => {
  const beschriftet = [...s.objekte, s.schild, s.start, s.ziel];
  const grafiken = [...beschriftet, ...s.deko.map((d) => d.grafik)];
  it('hat Objekte mit Textfeld und genau einer Einschätzungsfläche', () => {
    expect(s.objekte.length).toBeGreaterThanOrEqual(3);
    for (const o of s.objekte) {
      expect(anzahl(o, 'einschaetzung')).toBe(1);
      expect(verhaeltnis(o)).toBeCloseTo(OBJEKT.b / OBJEKT.h, 2);
    }
    for (const g of beschriftet) expect(g.textfeld).not.toBeNull();
  });
  it('passt in die Grundflächen des Layouts', () => {
    expect(verhaeltnis(s.schild)).toBeCloseTo(SCHILD.b / SCHILD.h, 2);
    expect(verhaeltnis(s.start)).toBeCloseTo(MARKE.b / MARKE.h, 2);
    expect(verhaeltnis(s.ziel)).toBeCloseTo(MARKE.b / MARKE.h, 2);
  });
  it('hält die technischen Regeln ein', () => {
    for (const g of grafiken) {
      expect(g.inhalt).not.toMatch(/<(image|filter|text|style|script|use)\b|href|url\(/);
      for (const [, form] of g.inhalt.matchAll(/<path([^>]*)>/g)) if (!form!.includes('data-rolle="strich"')) expect(form).toMatch(/\sd="[^"]+Z\s*"/i);
    }
  });
  it('kennt für jede benutzte Farbe einen Wert', () => {
    const bekannt = new Set(['wand', 'kontur', 'dach', 'einschaetzung', ...Object.keys(s.farben)]);
    for (const g of grafiken) for (const [, farbe] of g.inhalt.matchAll(/var\(--farbe-([a-z]+)/g)) expect(bekannt).toContain(farbe);
  });
  it('nennt mindestens eine Wegart', () => expect(s.wegarten.length).toBeGreaterThan(0));
  it('hat ein eigenes Wort und einen Hintergrund, auf dem dunkle Schrift und Linien gut zu sehen sind', () => {
    expect(s.objektname).toMatch(/^(ein|eine|einen) \p{Lu}/u);
    expect(kontrast(s.hintergrund, DUNKEL)).toBeGreaterThan(7);
  });
  it('zeichnet nichts über den Rand der Zeichenfläche hinaus', () => {
    for (const g of grafiken) for (const [, d] of g.inhalt.matchAll(/\sd="([^"]+)"/g)) for (const q of kurvenpunkte(d!)) {
      const ueber = Math.max(-q.x, -q.y, q.x - g.b, q.y - g.h);
      // Auf der Karte wird nichts abgeschnitten, eine halbe Einheit ist ein Viertelmillimeter
      expect(ueber, d!.slice(0, 60)).toBeLessThanOrEqual(0.55);
    }
  });
});

it.each([['dorf', ['strasse', 'schotter']], ['wald', ['waldweg']], ['inseln', ['steg', 'route']], ['bergpfad', ['bergpfad']], ['weltraum', ['sternenstrasse']], ['bauernhof', ['feldweg']]])('liefert %s vollständig', (id, wege) => {
  const s = SZENARIEN.find((x) => x.id === id)!;
  expect(s.objekte).toHaveLength(4);
  expect(new Set(s.objekte.map((o) => o.inhalt)).size).toBe(4);
  expect(s.wegarten.map((w) => w.id)).toEqual(wege);
  expect(s.deko.length).toBeGreaterThanOrEqual(12);
  expect(new Set(s.deko.map((d) => d.name)).size).toBe(s.deko.length);
  // Gleich große Textfelder, damit die Schrift auf allen Objekten einheitlich bleibt
  expect(new Set(s.objekte.map((o) => JSON.stringify(o.textfeld))).size).toBe(1);
  // Jedes Objekt und das Schild zeigen die Farbe des Bereichs
  for (const g of [...s.objekte, s.schild]) expect(g.inhalt).toContain('var(--farbe-dach)');
});
it.each(SZENARIEN.flatMap((s) => s.objekte.map((o, i) => [`${s.id} ${i + 1}`, o] as const)))('hält das Textfeld frei: %s', (name, o) => {
  const t = o.textfeld!;
  const nachFlaeche = o.inhalt.slice(o.inhalt.indexOf('einschaetzung"'));
  for (const [, d] of nachFlaeche.matchAll(/<path[^>]*\sd="([^"]+)"/g)) {
    // So weit reicht die Linie samt halber Strichstärke in das Textfeld hinein. Ecken und Ränder dürfen
    // gestreift werden, dort steht bei mittig gesetztem Text nichts; am Baum sitzen Früchte rundum.
    const tiefe = Math.max(...kurvenpunkte(d!).map((q) => Math.min(q.x - t.x, t.x + t.b - q.x, q.y - t.y, t.y + t.h - q.y) + 1));
    expect(tiefe, d!.slice(0, 60)).toBeLessThanOrEqual(name.startsWith('dorf') ? 3.5 : 2);
  }
});
it.each(SZENARIEN.map((s) => [s.id, s] as const))('lässt zweizeilige Namen nicht an den Rand des Schilds stoßen: %s', (_, s) => {
  const t = s.schild.textfeld!;
  const brett = /<path data-rolle="schild" d="([^"]+)"/.exec(s.schild.inhalt)![1]!;
  const rand = kurvenpunkte(brett).filter((q) => q.x > t.x && q.x < t.x + t.b);
  const oben = Math.max(...rand.filter((q) => q.y < 14).map((q) => q.y)) + 1;
  const unten = Math.min(...rand.filter((q) => q.y > 14).map((q) => q.y)) - 1;
  // Über der ersten Zeile bleibt im Feld etwas Luft, Unterlängen reichen bis an die Unterkante
  expect(t.y).toBeGreaterThanOrEqual(oben - 1);
  expect(t.y + t.h).toBeLessThanOrEqual(unten + 0.3);
  // Zwei Zeilen in der Größe, auf die sich Kartenbild.svelte verlässt (ZWEIZEILIG)
  expect((t.h * SCHILD.b) / s.schild.b / 2 / 1.2).toBeGreaterThanOrEqual(3.7);
});
it.each(SZENARIEN.find((s) => s.id === 'wald')!.objekte.map((o, i) => [i + 1, o] as const))('hält Abstand zwischen Früchten und Text: Baum %i', (_, o) => {
  const t = o.textfeld!;
  for (const [, d] of o.inhalt.matchAll(/<path data-rolle="frucht"[^>]*\sd="([^"]+)"/g))
    // Neben dem Feld; über und unter dem Text ist durch den Zeilenabstand schon Luft
    for (const q of kurvenpunkte(d!)) if (q.y > t.y && q.y < t.y + t.h * 0.75) expect(Math.max(t.x - q.x, q.x - t.x - t.b) - 1, d!.slice(0, 40)).toBeGreaterThanOrEqual(1.5);
});
it('findet Dekoration szenarioübergreifend', () => {
  expect(dekoelement('dorf/brunnen')?.szenario.id).toBe('dorf');
  expect(dekoelement('wald/fuchs')?.szenario.id).toBe('wald');
  expect(dekoelement('gibt/es-nicht')).toBeNull();
});
