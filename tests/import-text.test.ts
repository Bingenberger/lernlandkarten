import { describe, expect, it } from 'vitest';
import { leseText } from '../src/kern/import-text';

const b = (name: string, ...kompetenzen: string[]) => ({ name, kompetenzen });

describe('Textimport', () => {
  it('liest das Beispiel der Spezifikation', () => {
    expect(leseText('Lesen\nIch kann Silben lesen.\nIch kann kurze Wörter lesen.\n\nSchreiben\nIch kann meinen Namen schreiben.')).toEqual([
      b('Lesen', 'Ich kann Silben lesen.', 'Ich kann kurze Wörter lesen.'),
      b('Schreiben', 'Ich kann meinen Namen schreiben.'),
    ]);
  });
  it('erkennt # und : auch mitten im Block', () => {
    expect(leseText('# Lesen\nIch lese.\nSchreiben:\nIch schreibe.')).toEqual([b('Lesen', 'Ich lese.'), b('Schreiben', 'Ich schreibe.')]);
  });
  it('entfernt Aufzählungszeichen und Nummern', () => {
    expect(leseText('Lesen\n- Ich a.\n•\tIch b.\n* Ich c.\n1. Ich d.\na) Ich e.\n– Ich f.\n1.2 Ich g.')).toEqual([
      b('Lesen', 'Ich a.', 'Ich b.', 'Ich c.', 'Ich d.', 'Ich e.', 'Ich f.', 'Ich g.'),
    ]);
  });
  it('lässt Zahlen im Satz stehen', () => {
    expect(leseText('Lesen\n3 Wörter lesen\n10.000 schreiben\nÜben')).toEqual([b('Lesen', '3 Wörter lesen', '10.000 schreiben', 'Üben')]);
  });
  it('legt alles in einen namenlosen Bereich, wenn keiner erkennbar ist', () => {
    expect(leseText('Ich kann A.\nIch kann B.\n\nIch kann C.')).toEqual([b('', 'Ich kann A.', 'Ich kann B.', 'Ich kann C.')]);
    expect(leseText('- Silben lesen\n- Wörter lesen')).toEqual([b('', 'Silben lesen', 'Wörter lesen')]);
  });
  it('versteht Text aus Word mit Leerzeilen nach jeder Zeile', () => {
    expect(leseText('Lesen\r\n\r\nIch kann A.\r\n\r\nIch kann B.\r\n\r\nSchreiben\r\n\r\nIch kann C.')).toEqual([
      b('Lesen', 'Ich kann A.', 'Ich kann B.'),
      b('Schreiben', 'Ich kann C.'),
    ]);
  });
  it('liest zwei Spalten, die aus Excel kopiert wurden', () => {
    expect(leseText('Bereich\tKompetenz\nLesen\tIch kann A.\n\tIch kann B.\nSchreiben\tIch kann C.')).toEqual([
      b('Lesen', 'Ich kann A.', 'Ich kann B.'),
      b('Schreiben', 'Ich kann C.'),
    ]);
  });
  it('führt gleichnamige Bereiche zusammen', () => {
    expect(leseText('Lesen\nIch a.\n\nSchreiben\nIch b.\n\nlesen\nIch c.')).toEqual([b('Lesen', 'Ich a.', 'Ich c.'), b('Schreiben', 'Ich b.')]);
  });
  it('liefert für leeren Text nichts', () => {
    expect(leseText(' \n\u00a0\n')).toEqual([]);
  });
});
