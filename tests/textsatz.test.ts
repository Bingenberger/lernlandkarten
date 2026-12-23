import { describe, expect, it } from 'vitest';
import { empfohlenesFormat, setzeTexte, umbrechen } from '../src/kern/textsatz';

// Jedes Zeichen ist halb so breit wie die Schrift groß
const messen = (t: string) => t.length * 0.5;
const feld = { b: 40, h: 22 };

describe('Textsatz', () => {
  it('bricht an Wortgrenzen um', () => {
    expect(umbrechen('Ich kann kurze Wörter lesen.', 7, messen)).toEqual(['Ich kann kurze', 'Wörter lesen.']);
  });
  it('trennt nur Wörter, die allein nicht in die Zeile passen', () => {
    expect(umbrechen('Rechtschreibstrategien', 6, messen).every((z) => messen(z) <= 6)).toBe(true);
  });
  it('nutzt für alle dieselbe Größe und bleibt im Feld', () => {
    const r = setzeTexte(['Ich lese.', 'Ich kann einen Arbeitsauftrag lesen und ausführen.'], feld, messen, { max: 6, min: 3.2 });
    expect(r[0]!.groesse).toBe(r[1]!.groesse);
    for (const t of r) {
      expect(t.zuKlein).toBe(false);
      expect(t.zeilen.length * t.groesse * 1.2).toBeLessThanOrEqual(feld.h + 0.01);
      for (const z of t.zeilen) expect(messen(z) * t.groesse).toBeLessThanOrEqual(feld.b + 0.01);
    }
  });
  it('lässt einen überlangen Satz nicht alle anderen verkleinern', () => {
    const lang = 'Ich kann '.repeat(40);
    const [kurz, zuLang] = setzeTexte(['Ich lese.', lang], feld, messen, { max: 6, min: 3.2 });
    expect(kurz!.groesse).toBe(6);
    expect(zuLang!.zuKlein).toBe(true);
  });
  it('bleibt einheitlich, wenn die meisten Sätze zu klein sind', () => {
    const texte = ['Ich lese.', ...[60, 64, 68, 72, 76].map((n) => 'ab '.repeat(n))];
    const r = setzeTexte(texte, feld, messen, { max: 6, min: 3.2 });
    expect(r.filter((t) => t.zuKlein)).toHaveLength(5);
    expect(new Set(r.map((t) => t.groesse)).size).toBe(1);
  });
  it('kommt mit leeren Texten zurecht', () => {
    expect(setzeTexte([''], feld, messen, { max: 6, min: 3.2 })[0]!.zeilen).toEqual([]);
    expect(setzeTexte([], feld, messen, { max: 6, min: 3.2 })).toEqual([]);
  });
  it('empfiehlt das kleinste Format, in dem alles lesbar ist', () => {
    expect(empfohlenesFormat([5, 6])).toBe('A4');
    expect(empfohlenesFormat([5, 2.5])).toBe('A2');
    expect(empfohlenesFormat([1])).toBeNull();
  });
});
