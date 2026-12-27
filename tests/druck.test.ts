import { describe, expect, it } from 'vitest';
import { ANSCHNITT, zugabeVon } from '../src/kern/anschnitt';
import { RAND, blattmasse, dateimasse, druckname, kartenausschnitt, laeufe, pngMasse } from '../src/kern/druck';
import { leseDatei, schreibeDatei } from '../src/kern/datei';
import { SEITENRAND, flaeche, namensplatz, titelkasten } from '../src/kern/geometrie';
import { loescheTeil } from '../src/kern/loeschen';
import { PAPIERFORMATE, neueKarte } from '../src/kern/modell';

describe('Blatt', () => {
  it('kennt die genauen Papiermaße', () => {
    expect(blattmasse('A4', 'hoch')).toEqual({ b: 210, h: 297 });
    expect(blattmasse('A1', 'quer')).toEqual({ b: 841, h: 594 });
  });
  it('zeigt auf jedem Blatt die ganze Karte, mittig und unverzerrt', () => {
    for (const format of PAPIERFORMATE)
      for (const ausrichtung of ['quer', 'hoch'] as const) {
        const f = flaeche(ausrichtung);
        const blatt = blattmasse(format, ausrichtung);
        const a = kartenausschnitt(format, ausrichtung);
        expect(a.b / a.h).toBeCloseTo(blatt.b / blatt.h, 6);
        expect(a.b).toBeGreaterThanOrEqual(f.b - 1e-9);
        expect(a.h).toBeGreaterThanOrEqual(f.h - 1e-9);
        // Die Reihen A4 bis A1 weichen nur um Bruchteile eines Millimeters voneinander ab
        expect(a.b - f.b).toBeLessThan(1);
        expect(a.x + a.b / 2).toBeCloseTo(f.b / 2, 6);
        expect(a.y + a.h / 2).toBeCloseTo(f.h / 2, 6);
        expect(a.rand * (blatt.b / a.b)).toBeCloseTo(RAND, 6);
        // Der weiße Rand schneidet nichts ab, was automatisch angeordnet ist
        expect(a.rand).toBeLessThanOrEqual(SEITENRAND);
      }
  });
  it('begrenzt die Bildgröße, damit auch Tablets sie schaffen', () => {
    expect(pngMasse('A4', 'quer')).toEqual({ b: 3508, h: 2480 });
    for (const format of PAPIERFORMATE) {
      const { b, h } = pngMasse(format, 'hoch');
      expect(Math.max(b, h)).toBeLessThanOrEqual(4961);
    }
  });
  it('nennt Format und Fassung im Dateinamen', () => {
    expect(druckname('Deutsch 1/2', 'A3', 'farbig', 'pdf')).toBe('Deutsch 1 2 (A3).pdf');
    expect(druckname('', 'A4', 'anmalen', 'png')).toBe('Karte (A4, zum Anmalen).png');
    expect(druckname('Mathe', 'A1', 'leer', 'svg')).toBe('Mathe (A1, leer).svg');
  });
});

describe('Anschnitt', () => {
  const mit = (druck: object, format: 'A4' | 'A3' = 'A3') => {
    const k = neueKarte();
    k.papier.format = format;
    Object.assign(k.druck, druck);
    return zugabeVon(k);
  };
  it('gibt rundum 3 mm zu, mit Schnittmarken 10 mm', () => {
    expect(mit({})).toEqual({ anschnitt: 0, aussen: 0 });
    expect(mit({ schnittmarken: true })).toEqual({ anschnitt: 0, aussen: 0 });
    expect(mit({ anschnitt: true })).toEqual({ anschnitt: 3, aussen: 3 });
    expect(mit({ anschnitt: true, schnittmarken: true })).toEqual({ anschnitt: 3, aussen: 10 });
    expect(dateimasse('A3', 'quer', 3)).toEqual({ b: 426, h: 303 });
    // Mit Marken passt A4 auf A3 und A3 auf SRA3 (320 x 450)
    expect(dateimasse('A3', 'hoch', 10)).toEqual({ b: 317, h: 440 });
  });
  it('entfällt, wenn die Karte auf mehrere Blätter verteilt wird', () => {
    expect(mit({ anschnitt: true, kacheln: 'A4' })).toEqual({ anschnitt: 0, aussen: 0 });
    // Auf A4 gibt es nichts zu verteilen, die alte Einstellung stört nicht
    expect(mit({ anschnitt: true, kacheln: 'A4' }, 'A4').anschnitt).toBe(ANSCHNITT);
  });
  it('lässt die Karte im fertigen Format unverändert', () => {
    for (const format of PAPIERFORMATE)
      for (const ausrichtung of ['quer', 'hoch'] as const) {
        const ohne = kartenausschnitt(format, ausrichtung);
        const a = kartenausschnitt(format, ausrichtung, 3);
        const m = blattmasse(format, ausrichtung).b / ohne.b;
        expect((ohne.x - a.x) * m).toBeCloseTo(3, 6);
        expect((ohne.y - a.y) * m).toBeCloseTo(3, 6);
        expect((a.b - ohne.b) * m).toBeCloseTo(6, 6);
        expect((a.h - ohne.h) * m).toBeCloseTo(6, 6);
        const bild = pngMasse(format, ausrichtung, 10);
        expect(Math.max(bild.b, bild.h)).toBeLessThanOrEqual(4961);
      }
    expect(pngMasse('A4', 'quer', 3)).toEqual({ b: 3579, h: 2551 });
  });
  it('steht im Dateinamen', () => {
    expect(druckname('Mathe', 'A3', 'farbig', 'pdf', null, true)).toBe('Mathe (A3 mit Anschnitt).pdf');
  });
});

describe('Schriftläufe', () => {
  const hat = [(z: string) => /[a-zäöü .]/i.test(z), (z: string) => /[a-zł ]/i.test(z)];
  it('nimmt die erste Schrift, die ein Zeichen hat, und fasst zusammen', () => {
    expect(laeufe('Paweł liest.', hat)).toEqual({ laeufe: [{ schrift: 0, text: 'Pawe' }, { schrift: 1, text: 'ł' }, { schrift: 0, text: ' liest.' }], fehlend: [] });
  });
  it('meldet Zeichen, die keine Schrift hat, auch zusammengesetzte Emojis', () => {
    expect(laeufe('Ich 😀 kann 👩‍🏫 das 😀', hat)).toMatchObject({ fehlend: ['😀', '👩‍🏫'] });
    expect(laeufe('Ich 😀 kann', hat).laeufe.map((l) => l.text).join('')).toBe('Ich  kann');
  });
  it('versteht zerlegte Umlaute und überspringt unsichtbare Zeichen', () => {
    expect(laeufe('scho\u0308n\u00ad\u200b\u00a0so', hat)).toEqual({ laeufe: [{ schrift: 0, text: 'schön so' }], fehlend: [] });
  });
});

describe('Namensfeld und Druckeinstellungen', () => {
  it('überdeckt den Titel nicht', () => {
    for (const ausrichtung of ['quer', 'hoch'] as const) {
      const f = flaeche(ausrichtung);
      const n = namensplatz(f);
      const t = titelkasten(f, true);
      expect(t.x + t.b / 2).toBeLessThan(n.x - n.b / 2);
      expect(n.x + n.b / 2).toBeLessThanOrEqual(f.b - SEITENRAND);
      expect(t.b).toBeGreaterThan(120);
      expect(titelkasten(f, false).x).toBe(f.b / 2);
    }
  });
  it('lässt sich auf der Karte löschen', () => {
    const k = neueKarte();
    k.druck.namensfeld = true;
    loescheTeil(k, 'name', 'name');
    expect(k.druck.namensfeld).toBe(false);
  });
  it('steht in der Datei; ältere oder falsche Angaben bekommen Standardwerte', () => {
    const k = neueKarte();
    k.druck = { fassung: 'anmalen', namensfeld: true, rand: false, kacheln: 'A4', anschnitt: true, schnittmarken: true };
    const r = leseDatei(schreibeDatei(k));
    expect(r.ok && r.karte).toEqual(k);
    for (const druck of [undefined, 7, { fassung: 'bunt', namensfeld: 'ja', anschnitt: 3 }]) {
      const r2 = leseDatei(JSON.stringify({ ...k, druck }));
      expect(r2.ok && r2.karte.druck).toEqual({ fassung: 'farbig', namensfeld: false, rand: true, kacheln: null, anschnitt: false, schnittmarken: false });
    }
  });
});
