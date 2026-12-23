import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Importfehler, leseCsv, leseTabellenDatei, leseZeilen } from '../src/kern/import-tabelle';
import { baueXlsx } from './xlsx';

const b = (name: string, ...kompetenzen: string[]) => ({ name, kompetenzen });
const datei = (inhalt: Uint8Array | string, name: string) => new File([inhalt as BlobPart], name);

describe('Tabellenzeilen', () => {
  it('überspringt die Kopfzeile und ergänzt leere Bereiche', () => {
    expect(leseZeilen([['Bereich', 'Kompetenz'], ['Lesen', 'Ich a.'], [null, 'Ich b.'], [], ['Schreiben', 'Ich c.']])).toEqual([
      b('Lesen', 'Ich a.', 'Ich b.'),
      b('Schreiben', 'Ich c.'),
    ]);
  });
  it('behält die erste Zeile, wenn sie keine Kopfzeile ist', () => {
    expect(leseZeilen([['Lesen', 'Ich a.']])).toEqual([b('Lesen', 'Ich a.')]);
  });
  it('liest eine einzelne Spalte wie Text', () => {
    expect(leseZeilen([['Lesen'], ['Ich a.'], ['Ich b.']])).toEqual([b('Lesen', 'Ich a.', 'Ich b.')]);
  });
  it('kommt mit Zahlen in Zellen zurecht', () => {
    expect(leseZeilen([['Rechnen', 1]])).toEqual([b('Rechnen', '1')]);
  });
});

describe('CSV', () => {
  it('liest deutsches Excel: Semikolon und Windows-1252', () => {
    const bytes = Uint8Array.from('Lesen;Ich kann W\xf6rter, S\xe4tze lesen.\r\n;"Ich lese ""laut""; und gern."', (c) => c.charCodeAt(0));
    expect(leseCsv(bytes)).toEqual([['Lesen', 'Ich kann Wörter, Sätze lesen.'], ['', 'Ich lese "laut"; und gern.']]);
  });
  it('liest UTF-8 mit BOM und Komma', () => {
    expect(leseCsv(new TextEncoder().encode('\ufeffLesen,"Ich kann Wörter, Sätze lesen."\n'))).toEqual([['Lesen', 'Ich kann Wörter, Sätze lesen.']]);
  });
});

describe('Dateien', () => {
  it('liest eine echte .xlsx und nennt das gelesene Blatt', async () => {
    const x = baueXlsx([
      { name: 'Deutsch', zeilen: [['Bereich', 'Kompetenz'], ['Lesen', 'Ich höre Wörter.'], [null, 'Ich b.']] },
      { name: 'Mathe', zeilen: [['Zahlen', 'Ich zähle.']] },
    ]);
    const r = await leseTabellenDatei(datei(x, 'liste.xlsx'));
    expect(r.bereiche).toEqual([b('Lesen', 'Ich höre Wörter.', 'Ich b.')]);
    expect(r.hinweise.join()).toContain('Deutsch');
  });
  it('erklärt bei .xls, beschädigten, leeren und fremden Dateien, was zu tun ist', async () => {
    const xls = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0]);
    await expect(leseTabellenDatei(datei(xls, 'alt.xls'))).rejects.toThrow(/\.xlsx/);
    await expect(leseTabellenDatei(datei('PK kaputt', 'x.xlsx'))).rejects.toThrow(Importfehler);
    await expect(leseTabellenDatei(datei('', 'x.csv'))).rejects.toThrow(/keine Kompetenzen/);
    await expect(leseTabellenDatei(datei('%PDF', 'x.pdf'))).rejects.toThrow(/nicht unterstützt/);
  });
  it('liefert eine Vorlage, die bis auf die Kopfzeile leer ist', async () => {
    const v = new Uint8Array(readFileSync('public/vorlage-kompetenzen.xlsx'));
    await expect(leseTabellenDatei(datei(v, 'vorlage.xlsx'))).rejects.toThrow(/keine Kompetenzen/);
  });
});
