import { describe, expect, it } from 'vitest';
import { empfohlenesFormat, setzeTexte, umbrechen } from '../src/kern/textsatz';
import { ladeTrennung, trennstellen } from '../src/kern/trennung';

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

describe('Worttrennung', async () => {
  await ladeTrennung();
  const grenzen = { max: 6, min: 3.2 };

  it('kennt deutsche Trennstellen und die Fugen zusammengesetzter Wörter', () => {
    const geteilt = (w: string) => trennstellen(w).map((n) => `${w.slice(0, n)}|${w.slice(n)}`);
    expect(geteilt('Subtraktionsaufgaben.')[0]).toBe('Subtraktions|aufgaben.');
    for (const w of ['Rechtschreib|strategien', 'Rechen|strategien.', 'Umkehr|aufgaben.', 'Problem|stellungen', 'Arbeits|anweisungen', 'Zusammen|hänge.', 'Darstellungs|formen', 'Informations|entnahme.', 'Zufalls|experimenten.', 'Satzschluss|zeichen.'])
      expect(geteilt(w.replace('|', ''))[0]).toBe(w);
    // Weder kurze Wörter noch winzige Reste
    expect(trennstellen('lesen')).toEqual([]);
    for (const w of ['Informationsentnahme', 'Zusammenhänge.', '(Wörterbuch)'])
      for (const n of trennstellen(w)) expect(Math.min(...[w.slice(0, n), w.slice(n)].map((t) => t.replace(/\P{L}/gu, '').length)), w).toBeGreaterThanOrEqual(4);
  });
  it('bricht nach Bindestrich und Schrägstrich um, ohne einen Strich zu ergänzen', () => {
    expect(umbrechen('einfache Raum-Lage-Beziehungen.', 6, messen)).toEqual(['einfache', 'Raum-Lage-', 'Beziehungen.']);
    expect(umbrechen('Messen/Daten', 4, messen)).toEqual(['Messen/', 'Daten']);
    expect(umbrechen('Wort- und Satz', 40, messen)).toEqual(['Wort- und Satz']);
    // „E-Mail“ und „1x1“ bleiben zusammen
    expect(umbrechen('eine E-Mail', 4, messen)).toEqual(['eine', 'E-Mail']);
  });
  it('trennt ein langes Wort, wenn der Satz sonst zu klein würde', () => {
    // Ungetrennt höchstens 22 / (21 * 0,5) = 2,1
    const [r] = setzeTexte(['Ich löse Subtraktionsaufgaben.'], { b: 22, h: 22 }, messen, grenzen);
    expect(r!.zuKlein).toBe(false);
    expect(r!.zeilen).toEqual(['Ich löse', 'Subtraktions-', 'aufgaben.']);
    expect(r!.groesse).toBeGreaterThan(3);
    for (const z of r!.zeilen) expect(messen(z) * r!.groesse).toBeLessThanOrEqual(22.01);
  });
  it('trennt nicht, solange der Satz auch so lesbar ist', () => {
    const [r] = setzeTexte(['Ich löse Subtraktionsaufgaben.'], feld, messen, grenzen);
    expect(r!.zeilen).toContain('Subtraktionsaufgaben.');
    expect(r!.zuKlein).toBe(false);
  });
  it('teilt kein Wort in mehr als zwei Stücke', () => {
    const [r] = setzeTexte(['Informationsentnahme'], { b: 8, h: 40 }, messen, grenzen);
    expect(r!.zeilen).toHaveLength(2);
  });
});
