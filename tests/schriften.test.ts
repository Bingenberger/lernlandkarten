import { readFileSync, statSync } from 'node:fs';
import { parse } from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { ZEILENHOEHE } from '../src/kern/textsatz';
import { SCHRIFTEN, familie } from '../src/schriften';

const pfad = (d: string) => new URL(`../src/schriften/${d}`, import.meta.url);
const stil = readFileSync(new URL('../src/stil.css', import.meta.url), 'utf8');
const lizenz = readFileSync(pfad('LIZENZ.txt'), 'utf8');

it('bietet acht Schriften an und nimmt für unbekannte die erste', () => {
  expect(SCHRIFTEN.map((s) => s.id)).toEqual(['gruschudru', 'andika', 'grundschrift', 'abeezee', 'patrick-hand', 'atkinson', 'fredoka', 'grandstander']);
  expect(familie('gibt-es-nicht')).toBe(SCHRIFTEN[0]!.familie);
});

describe.each(SCHRIFTEN)('$name', (s) => {
  const bytes = readFileSync(pfad(`druck/${s.id}.ttf`));
  const f = parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer);
  it('liegt lokal für Bildschirm und Druck bereit, mit Lizenzhinweis', () => {
    expect(statSync(pfad(`${s.datei}.woff2`)).size).toBeLessThan(30_000);
    expect(stil).toContain(`@font-face { font-family: '${s.css}'; src: url('./schriften/${s.datei}.woff2')`);
    expect(s.familie).toMatch(new RegExp(`^'${s.css}'.*sans-serif$`));
    expect(lizenz).toContain(`${s.css} (`);
  });
  it('hat alle Zeichen für deutsche Texte', () => {
    const fehlt = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzäöüÄÖÜß0123456789 \u00a0.,:;!?-–…„“‚‘()/%+=<>×÷€&é'].filter((z) => f.charToGlyphIndex(z) < 1);
    expect(fehlt).toEqual([]);
  });
  it('passt mit Ober- und Unterlängen in den Zeilenabstand', () => {
    const kasten = (z: string) => f.charToGlyph(z).getBoundingBox();
    expect((kasten('l').y2 - kasten('g').y1) / f.unitsPerEm).toBeLessThan(ZEILENHOEHE);
    // Der Text sitzt damit auf Schildern so mittig wie bisher
    expect(kasten('H').y2 / f.unitsPerEm).toBeGreaterThan(0.6);
    expect(kasten('H').y2 / f.unitsPerEm).toBeLessThan(0.8);
  });
});
