import { describe, expect, it } from 'vitest';
import { bereinigeAusgeblendet, loescheBereich, loescheTeil, type Teilart } from '../src/kern/loeschen';
import { leseDatei, schreibeDatei } from '../src/kern/datei';
import { berechneLayout } from '../src/kern/layout';
import { neueKarte, type Karte } from '../src/kern/modell';

function karte(): Karte {
  const k = neueKarte();
  k.bereiche = [1, 2].map((b) => ({ id: `b${b}`, name: `B${b}`, kompetenzen: [1, 2, 3].map((n) => ({ id: `k${b}${n}`, text: 'Ich kann.' })) }));
  k.layout = berechneLayout(k.bereiche, { ausrichtung: 'quer', legende: true });
  k.deko = ['bank', 'baum'].map((a) => ({ asset: `dorf/${a}`, x: 50, y: 50, skalierung: 1, drehung: 0, gespiegelt: false }));
  return k;
}

describe('Löschen auf der Karte', () => {
  it('löscht mit dem Haus die Kompetenz und lässt den Rest stehen', () => {
    const k = karte();
    loescheTeil(k, 'objekt', 'k12');
    expect(k.bereiche[0]!.kompetenzen.map((x) => x.id)).toEqual(['k11', 'k13']);
    expect(k.layout!.vonHand).toBe(true);
  });
  it('blendet alles Übrige nur aus, ohne Inhalte zu verlieren', () => {
    const faelle: [Teilart, string, string][] = [
      ['titel', 'titel', 'titel'], ['marke', 'start', 'start'], ['marke', 'ziel', 'ziel'],
      ['weg', 'haupt', 'weg-haupt'], ['weg', 'b1', 'weg-b1'], ['schild', 'b2', 'schild-b2'], ['stich', 'k11', 'stich-k11'],
    ];
    for (const [art, id, schluessel] of faelle) {
      const k = karte();
      const vorher = structuredClone(k);
      loescheTeil(k, art, id);
      loescheTeil(k, art, id);
      expect(k.ausgeblendet).toEqual([schluessel]);
      expect(k.bereiche).toEqual(vorher.bereiche);
      expect(k.meta).toEqual(vorher.meta);
      expect({ ...k.layout!, vonHand: false }).toEqual(vorher.layout);
    }
  });
  it('schaltet die Legende ab und löscht Dekoration', () => {
    const k = karte();
    loescheTeil(k, 'legende', 'legende');
    loescheTeil(k, 'deko', '0');
    expect(k.legende.an).toBe(false);
    expect(k.deko.map((d) => d.asset)).toEqual(['dorf/baum']);
  });
  it('löscht einen ganzen Bereich', () => {
    const k = karte();
    loescheBereich(k, 'b1');
    expect(k.bereiche.map((b) => b.id)).toEqual(['b2']);
  });
  it('vergisst Ausgeblendetes, das es nicht mehr gibt, denn Kennungen werden neu vergeben', () => {
    const k = karte();
    k.ausgeblendet = ['titel', 'schild-b1', 'weg-b2', 'weg-haupt', 'stich-k11', 'stich-k23', 'quatsch'];
    loescheBereich(k, 'b1');
    expect(bereinigeAusgeblendet(k.ausgeblendet, k.bereiche)).toEqual(['titel', 'weg-b2', 'weg-haupt', 'stich-k23']);
  });
  it('bleibt in der Datei erhalten; ältere Dateien blenden nichts aus', () => {
    const k = karte();
    loescheTeil(k, 'schild', 'b1');
    const r = leseDatei(schreibeDatei(k));
    expect(r.ok && r.karte).toEqual(k);
    const alt = JSON.parse(schreibeDatei(k));
    delete alt.ausgeblendet;
    const r2 = leseDatei(JSON.stringify(alt));
    expect(r2.ok && r2.karte.ausgeblendet).toEqual([]);
  });
});
