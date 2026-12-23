import { describe, expect, it } from 'vitest';
import { leseDatei, schreibeDatei } from '../src/kern/datei';
import { RAND, druckname } from '../src/kern/druck';
import { KLEBEFLAECHE, anleitung, kachelformate, wirksam, zerlege } from '../src/kern/kacheln';
import { PAPIERFORMATE, neueKarte } from '../src/kern/modell';

const ALLE = PAPIERFORMATE.flatMap((f) => (['quer', 'hoch'] as const).flatMap((a) => kachelformate(f).map((k) => [f, a, k] as const)));

it('bietet nur kleinere Blätter an', () => expect(PAPIERFORMATE.map(kachelformate)).toEqual([[], ['A4'], ['A4', 'A3'], ['A4', 'A3']]));
it('nimmt ein einziges Blatt, wenn die Aufteilung nicht zum Format passt', () => {
  expect(wirksam('A1', 'A3')).toBe('A3');
  expect(wirksam('A3', 'A3')).toBeNull();
  expect(wirksam('A4', 'A4')).toBeNull();
  expect(wirksam('A2', null)).toBeNull();
});
it.each([['A3', 'A4', 3], ['A2', 'A4', 6], ['A1', 'A4', 9], ['A2', 'A3', 3], ['A1', 'A3', 6]] as const)('%s auf %s braucht %i Blätter, quer wie hoch', (f, k, n) => {
  for (const a of ['quer', 'hoch'] as const) expect(zerlege(f, a, k).kacheln).toHaveLength(n);
});

describe.each(ALLE)('%s %s auf %s', (f, a, k) => {
  const z = zerlege(f, a, k);
  it('deckt die Karte genau ab, die Außenkanten liegen auf den Papierkanten', () => {
    const letzte = z.kacheln.at(-1)!;
    expect(z.kacheln[0]).toMatchObject({ x: 0, y: 0, links: 0, oben: 0 });
    expect(letzte.x + z.blatt.b).toBeCloseTo(z.karte.b, 6);
    expect(letzte.y + z.blatt.h).toBeCloseTo(z.karte.h, 6);
    expect(letzte).toMatchObject({ rechts: null, unten: null });
  });
  it('lässt genug zum Kleben und druckt nichts Sichtbares in den Druckerrand', () => {
    for (const q of z.kacheln) {
      for (const [ab, laenge] of [[q.rechts, z.blatt.b], [q.unten, z.blatt.h]] as const) if (ab !== null) expect(laenge - RAND - ab).toBeGreaterThanOrEqual(KLEBEFLAECHE - 0.01);
      if (q.spalte) expect(q.links).toBeGreaterThanOrEqual(RAND);
      if (q.reihe) expect(q.oben).toBeGreaterThanOrEqual(RAND);
      // Die Kante des nächsten Blatts liegt genau an der Marke
      const rechts = z.kacheln.find((w) => w.reihe === q.reihe && w.spalte === q.spalte + 1);
      if (rechts) expect(rechts.x + rechts.links).toBeCloseTo(q.x + q.rechts!, 6);
      const unten = z.kacheln.find((w) => w.spalte === q.spalte && w.reihe === q.reihe + 1);
      if (unten) expect(unten.y + unten.oben).toBeCloseTo(q.y + q.unten!, 6);
    }
  });
  it('setzt jede Blattnummer dorthin, wo sie abgeschnitten oder überklebt wird', () => {
    for (const { nummer: n, links, oben, rechts, unten } of z.kacheln) {
      const halb = 2; // halbe Höhe des Schriftfelds
      const quer = n.hochkant ? n.x : n.y;
      const [schnitt, ab, laenge] = n.hochkant ? [links, rechts, z.blatt.b] : [oben, unten, z.blatt.h];
      const abgeschnitten = quer - halb >= RAND && quer + halb <= schnitt;
      const ueberklebt = ab !== null && quer - halb >= ab && quer + halb <= laenge - RAND;
      expect(abgeschnitten || ueberklebt, JSON.stringify(n)).toBe(true);
    }
  });
});

it('erklärt nur, was bei dieser Aufteilung nötig ist', () => {
  expect(anleitung(zerlege('A1', 'quer', 'A4')).join(' ')).toMatch(/links und oben.*jede Reihe auf den unteren Rand/);
  const reihe = anleitung(zerlege('A3', 'quer', 'A4')).join(' ');
  expect(reihe).toContain('Blatt links an der');
  expect(reihe).not.toContain('unteren Rand');
  expect(anleitung(zerlege('A3', 'hoch', 'A4')).join(' ')).toMatch(/Blatt oben an der.*Klebe jedes Blatt auf den unteren Rand/);
});
it('merkt sich die Aufteilung und nennt sie im Dateinamen', () => {
  const k = neueKarte();
  k.druck.kacheln = 'A3';
  const r = leseDatei(schreibeDatei(k));
  expect(r.ok && r.karte.druck.kacheln).toBe('A3');
  const alt = JSON.parse(schreibeDatei(k));
  alt.druck.kacheln = 'A7';
  const s = leseDatei(JSON.stringify(alt));
  expect(s.ok && s.karte.druck.kacheln).toBeNull();
  expect(druckname('Mathe', 'A1', 'anmalen', 'pdf', 'A4')).toBe('Mathe (A1 auf A4-Blättern, zum Anmalen).pdf');
});
