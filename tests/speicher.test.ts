import { beforeEach, describe, expect, it } from 'vitest';
import { neueKarte } from '../src/kern/modell';
import { Kartenspeicher } from '../src/kern/speicher';

class TestStorage {
  daten = new Map<string, string>();
  voll = false;
  get length() { return this.daten.size; }
  key(i: number) { return [...this.daten.keys()][i] ?? null; }
  getItem(k: string) { return this.daten.get(k) ?? null; }
  setItem(k: string, v: string) {
    if (this.voll) throw new DOMException('voll', 'QuotaExceededError');
    this.daten.set(k, v);
  }
  removeItem(k: string) { this.daten.delete(k); }
  clear() { this.daten.clear(); }
}
let storage: TestStorage;
let speicher: Kartenspeicher;
beforeEach(() => {
  storage = new TestStorage();
  speicher = new Kartenspeicher(storage);
});
const karte = (titel: string) => ({ ...neueKarte(), meta: { titel, fach: 'Deutsch', klasse: '1' } });

describe('Kartenspeicher', () => {
  it('speichert mehrere Karten, die neueste zuerst', () => {
    speicher.speichere('a', karte('Alt'), 1);
    speicher.speichere('b', karte('Neu'), 2);
    expect(speicher.liste().map((e) => e.titel)).toEqual(['Neu', 'Alt']);
    expect(speicher.lade('a')).toEqual({ ok: true, karte: karte('Alt'), hinweise: [] });
    speicher.loesche('a');
    expect(speicher.liste()).toHaveLength(1);
  });
  it('meldet vollen Speicher und behält den alten Stand', () => {
    speicher.speichere('a', karte('Vorher'));
    storage.voll = true;
    expect(speicher.speichere('a', karte('Nachher'))).toBe(false);
    const r = speicher.lade('a');
    expect(r.ok && r.karte.meta.titel).toBe('Vorher');
  });
  it('zeigt eine kaputte Karte an, ohne die übrigen zu verlieren', () => {
    speicher.speichere('a', karte('Gut'));
    storage.setItem('lernlandkarte:x', '{kaputt');
    storage.setItem('etwas-anderes', '1');
    const l = speicher.liste();
    expect(l.map((e) => [e.id, e.lesbar])).toEqual(expect.arrayContaining([['a', true], ['x', false]]));
    expect(l).toHaveLength(2);
    expect(speicher.lade('x').ok).toBe(false);
  });
  it('kommt ohne Browserspeicher aus', () => {
    const ohne = new Kartenspeicher(null);
    expect(ohne.liste()).toEqual([]);
    expect(ohne.speichere('a', karte('A'))).toBe(false);
  });
});
