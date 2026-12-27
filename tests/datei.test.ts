import { describe, expect, it } from 'vitest';
import { neueId, neueKarte, type Karte } from '../src/kern/modell';
import { leseDatei, migriere, schreibeDatei } from '../src/kern/datei';

function beispiel(): Karte {
  const k = neueKarte();
  k.bereiche = [
    { id: 'b1', name: 'Lesen', kompetenzen: [{ id: 'k1', text: 'Ich kann Silben lesen.' }] },
    { id: 'b2', name: 'Schreiben', kompetenzen: [{ id: 'k4', text: 'Ich kann meinen Namen schreiben.' }] },
  ];
  k.layout = {
    ausrichtung: 'quer', massstab: 1, vonHand: true,
    objekte: { k1: { x: 1, y: 2, variante: 0 }, k4: { x: 5, y: 6, variante: 1 } },
    schilder: { b1: { x: 1, y: 1 }, b2: { x: 2, y: 2 } },
    start: { x: 0, y: 0 }, ziel: { x: 9, y: 9 },
    wege: [{ id: 'haupt', punkte: [{ x: 0, y: 0 }, { x: 9, y: 9 }] }],
  };
  return k;
}
const mit = (aendern: (k: any) => void) => {
  const k = structuredClone(beispiel()) as any;
  aendern(k);
  return leseDatei(JSON.stringify(k));
};

describe('Kartendatei', () => {
  it('bleibt beim Schreiben und Lesen gleich', () => {
    const r = leseDatei(schreibeDatei(beispiel()));
    expect(r).toEqual({ ok: true, karte: beispiel(), hinweise: [] });
  });
  it('liest den Wegverlauf, ältere Dateien bekommen den geraden Weg', () => {
    const weg = (w: unknown) => { const r = mit((k) => (k.weg = w)); return r.ok && r.karte.weg; };
    expect(weg({ verlauf: 'welle', mischung: 4 })).toEqual({ verlauf: 'welle', mischung: 4 });
    for (const w of [undefined, 'welle', { verlauf: 'zickzack', mischung: -1 }, { mischung: 1.5 }]) expect(weg(w)).toEqual({ verlauf: 'mitte', mischung: 0 });
    // Das gespeicherte Layout bleibt dabei erhalten
    const alt = mit((k) => delete k.weg);
    expect(alt.ok && alt.karte.layout).toEqual(beispiel().layout);
  });
  it('meldet Dateien, die keine Karte sind', () => {
    for (const t of ['', 'Hallo', '[]', 'null', '{"name":"x"}']) {
      const r = leseDatei(t);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.fehler).toMatch(/keine Lernlandkarte|nicht lesbar/);
    }
  });
  it('meldet neuere Dateien', () => {
    const r = mit((k) => (k.formatVersion = 99));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fehler).toMatch(/neueren Version/);
  });
  it('ersetzt doppelte IDs und verwirft dann das Layout', () => {
    const r = mit((k) => (k.bereiche[1].kompetenzen[0].id = 'k1'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ids = r.karte.bereiche.flatMap((b) => b.kompetenzen.map((k) => k.id));
    expect(new Set(ids).size).toBe(2);
    expect(r.karte.layout).toBeNull();
  });
  it('verwirft ein Layout, das nicht zu den Kompetenzen passt', () => {
    const r = mit((k) => delete k.layout.objekte.k4);
    expect(r.ok && r.karte.layout).toBeNull();
    const r2 = mit((k) => (k.layout.objekte.k4.x = 'links'));
    expect(r2.ok && r2.karte.layout).toBeNull();
  });
  it('setzt ungültige Farben auf den Standard', () => {
    const r = mit((k) => (k.gestaltung.hintergrund = 'url(https://example.org)'));
    expect(r.ok && r.karte.gestaltung.hintergrund).toBe(neueKarte().gestaltung.hintergrund);
  });
  it('liest Dateien aus der Zeit vor dem Editor', () => {
    const r = mit((k) => {
      delete k.layout.vonHand;
      k.deko = [{ asset: 'dorf/bank', x: 1, y: 2, skalierung: 1, drehung: 0 }];
    });
    expect(r.ok && r.karte.layout?.vonHand).toBe(false);
    expect(r.ok && r.karte.deko[0]!.gespiegelt).toBe(false);
  });
  it('füllt fehlende Angaben auf', () => {
    const r = leseDatei(JSON.stringify({ formatVersion: 1, bereiche: [{ name: 'Lesen', kompetenzen: [{ text: 'Ich lese.' }] }] }));
    expect(r.ok && r.karte.bereiche).toEqual([{ id: 'b1', name: 'Lesen', kompetenzen: [{ id: 'k1', text: 'Ich lese.' }] }]);
    expect(r.ok && r.karte.legende.an).toBe(true);
  });
});

describe('Migration', () => {
  it('wendet die Schritte der Reihe nach an', () => {
    const r = migriere({ formatVersion: 1, spur: 'a' }, 3, {
      1: (k) => ({ ...k, spur: k.spur + 'b' }),
      2: (k) => ({ ...k, spur: k.spur + 'c' }),
    });
    expect(r).toEqual({ formatVersion: 3, spur: 'abc' });
  });
});

it('vergibt IDs, ohne frühere zu wiederholen', () => {
  expect(neueId(beispiel().bereiche, 'k')).toBe('k5');
  expect(neueId([], 'b')).toBe('b1');
});
