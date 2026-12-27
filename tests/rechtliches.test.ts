import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { datenschutz, findeAngaben, impressum, liesAngaben } from '../werkzeuge/rechtliches';

const echt = { name: 'Kim <Muster>', anschrift: ['Musterweg 1', '12345 Musterstadt'], telefon: '0123 456', email: 'kim@example.org' };
const vorlage = readFileSync(new URL('../impressum.beispiel.json', import.meta.url), 'utf8');

describe('Impressum und Datenschutz', () => {
  let ordner = '';
  beforeEach(() => {
    ordner = mkdtempSync(join(tmpdir(), 'impressum-'));
    writeFileSync(join(ordner, 'impressum.beispiel.json'), vorlage);
  });
  afterEach(() => rmSync(ordner, { recursive: true }));

  it('zeigt auf beiden Seiten alle Angaben, sicher maskiert', () => {
    for (const html of [impressum(echt), datenschutz(echt)]) {
      for (const t of ['Kim &lt;Muster&gt;', 'Musterweg 1', '12345 Musterstadt', '0123 456', 'mailto:kim@example.org']) expect(html).toContain(t);
      expect(html).not.toContain('<Muster>');
    }
  });
  it('nimmt lokal die Vorlage, bis es eigene Angaben gibt', () => {
    expect(findeAngaben(ordner, undefined, false).name).toBe('[NAME]');
    writeFileSync(join(ordner, 'impressum.json'), JSON.stringify(echt));
    expect(findeAngaben(ordner, undefined, false)).toEqual(echt);
  });
  it('bricht auf GitHub ohne echte Angaben ab', () => {
    for (const geheim of [undefined, '', '  ', vorlage]) expect(() => findeAngaben(ordner, geheim, true)).toThrow('Secret IMPRESSUM');
    expect(findeAngaben(ordner, JSON.stringify(echt), true)).toEqual(echt);
  });
  it('nennt fehlende Felder, aber keine Inhalte', () => {
    expect(() => liesAngaben(JSON.stringify({ ...echt, email: '', anschrift: [] }))).toThrow('Im Impressum fehlt: anschrift, email.');
    expect(() => liesAngaben('{"name": "Geheim')).toThrow('Die Angaben fürs Impressum sind kein gültiges JSON.');
    expect(() => liesAngaben('null')).toThrow('name, anschrift, telefon, email');
  });
});
