import { describe, expect, it, vi } from 'vitest';
import { digitalname, kinderseite, manifest } from '../src/kern/digital';
import { LEGENDENFARBEN, DUNKEL, kontrast } from '../src/kern/farben';
import { browserablage, findeApi, scormablage, type ScormApi } from '../src/kinder/ablage';
import { STAERKSTER_ZOOM, ganzeKarte, verschiebe, zoome, zoomstufe } from '../src/kinder/ausschnitt';
import { HOECHSTLAENGE, kodiere, laengsterStand, lies, naechste, type Stand } from '../src/kinder/stand';

describe('Stand', () => {
  it('schaltet offen, grün, gelb, orange und wieder offen', () => {
    expect([undefined, 'gruen', 'gelb', 'orange'].map((s) => naechste(s as never))).toEqual(['gruen', 'gelb', 'orange', undefined]);
  });
  it('kodiert kompakt und liest dasselbe zurück', () => {
    const stand: Stand = new Map([['k1', 'gruen'], ['k12', 'gelb'], ['k3', 'orange']]);
    expect(kodiere(stand)).toBe('1;k1g;k12y;k3o');
    expect(lies(kodiere(stand), ['k1', 'k2', 'k3', 'k12'])).toEqual(stand);
  });
  it('bleibt richtig, wenn die Karte umsortiert, ergänzt oder gekürzt wird', () => {
    expect(lies('1;k1g;k2o;k3y', ['k9', 'k3', 'k1'])).toEqual(new Map([['k1', 'gruen'], ['k3', 'gelb']]));
  });
  it('verträgt ungewöhnliche Kennungen', () => {
    const stand: Stand = new Map([['a;b', 'gruen'], ['ä 1', 'orange']]);
    expect(lies(kodiere(stand), ['a;b', 'ä 1'])).toEqual(stand);
    expect(kodiere(stand)).toMatch(/^[\x20-\x7e]+$/);
  });
  it.each(['', null, undefined, 'null', '2;k1g', '1', '1;', '1;k1', '1;k1x', '{"a":1}', ';;;'])('nimmt Unlesbares als offen: %s', (text) => {
    expect(lies(text, ['k1', 'k']).size).toBe(0);
  });
  it('passt auch bei 500 Kompetenzen in SCORM 1.2', () => {
    expect(laengsterStand(Array.from({ length: 500 }, (_, i) => `k${i + 1}`))).toBeLessThan(HOECHSTLAENGE);
  });
});

it('schreibt auf jeder Einschätzung lesbar', () => {
  for (const f of ['#ffffff', ...Object.values(LEGENDENFARBEN)]) expect(kontrast(DUNKEL, f)).toBeGreaterThanOrEqual(4.5);
});

describe('Ausschnitt', () => {
  const karte = { b: 420, h: 297 };
  it.each([[1024, 700], [400, 800], [1400, 500]])('zeigt die ganze Karte mittig: %i × %i', (b, h) => {
    const a = ganzeKarte(karte, { b, h });
    expect(a.b / a.h).toBeCloseTo(b / h);
    expect(a.b).toBeGreaterThanOrEqual(420 - 1e-9);
    expect(a.h).toBeGreaterThanOrEqual(297 - 1e-9);
    expect(a.x + a.b / 2).toBeCloseTo(210);
    expect(a.y + a.h / 2).toBeCloseTo(148.5);
  });
  const fenster = { b: 840, h: 594 };
  it('hält beim Zoomen den Punkt unter den Fingern fest', () => {
    const p = { x: 300, y: 200 };
    const ort = (a: ReturnType<typeof ganzeKarte>) => [a.x + (p.x / fenster.b) * a.b, a.y + (p.y / fenster.h) * a.h];
    const a = zoome(ganzeKarte(karte, fenster), 2, p, karte, fenster);
    const b = zoome(a, 1.5, p, karte, fenster);
    expect(zoomstufe(b, karte, fenster)).toBeCloseTo(3);
    ort(b).forEach((w, i) => expect(w).toBeCloseTo([150, 100][i]!));
  });
  it('bleibt in den Grenzen', () => {
    const ganz = ganzeKarte(karte, fenster);
    expect(zoomstufe(zoome(ganz, 99, { x: 0, y: 0 }, karte, fenster), karte, fenster)).toBeCloseTo(STAERKSTER_ZOOM);
    expect(zoome(ganz, 0.2, { x: 9, y: 9 }, karte, fenster)).toEqual(ganz);
    expect(verschiebe(ganz, 300, -200, karte, fenster)).toEqual(ganz);
    const nah = zoome(ganz, 2, { x: 420, y: 297 }, karte, fenster);
    expect(verschiebe(nah, 9999, 9999, karte, fenster)).toMatchObject({ x: 0, y: 0 });
    expect(verschiebe(nah, -9999, -9999, karte, fenster)).toMatchObject({ x: 210, y: 148.5 });
    expect(verschiebe(nah, 84, 0, karte, fenster).x).toBeCloseTo(nah.x - 21);
  });
});

/** Plattform nach den Regeln von SCORM 1.2 */
function plattform(daten: Record<string, string> = {}, antwort: Partial<Record<keyof ScormApi, string>> = {}) {
  const rufe: string[] = [];
  const tu = (name: keyof ScormApi, wert = 'true') => (rufe.push(name), antwort[name] ?? wert);
  const api: ScormApi = {
    LMSInitialize: () => tu('LMSInitialize'),
    LMSGetValue: (n) => tu('LMSGetValue', daten[n] ?? ''),
    LMSSetValue: (n, w) => {
      const r = tu('LMSSetValue');
      if (r === 'true') daten[n] = w;
      return r;
    },
    LMSCommit: () => tu('LMSCommit'),
    LMSFinish: () => tu('LMSFinish'),
  };
  return { api, daten, rufe };
}

describe('Lernplattform', () => {
  const sofort = (tu: () => void) => tu();
  it('meldet „begonnen“, sichert jede Änderung und meldet „alles eingeschätzt“', () => {
    const { api, daten, rufe } = plattform({ 'cmi.core.lesson_status': 'not attempted' });
    const melde = vi.fn();
    const a = scormablage(api, sofort, melde)!;
    expect(daten).toMatchObject({ 'cmi.core.lesson_status': 'incomplete', 'cmi.core.exit': 'suspend' });
    expect(a.sichere(new Map([['k1', 'gelb']]), false)).toBe(true);
    expect(daten['cmi.suspend_data']).toBe('1;k1y');
    expect(rufe.at(-1)).toBe('LMSCommit');
    a.sichere(new Map([['k1', 'gelb'], ['k2', 'gruen']]), true);
    expect(daten['cmi.core.lesson_status']).toBe('completed');
    expect(melde.mock.calls).toEqual([[true], [true]]);
    a.schliesse();
    a.schliesse();
    expect(rufe.filter((r) => r === 'LMSFinish')).toHaveLength(1);
  });
  it('setzt einen fertigen Stand beim Öffnen nicht zurück', () => {
    const { api, daten } = plattform({ 'cmi.core.lesson_status': 'completed', 'cmi.suspend_data': '1;k1g' });
    expect(scormablage(api, sofort, vi.fn())!.lade()).toBe('1;k1g');
    expect(daten['cmi.core.lesson_status']).toBe('completed');
  });
  it('schickt beim Schließen noch ab, was aufgeschoben war', () => {
    const { api, rufe } = plattform();
    const a = scormablage(api, () => {}, vi.fn())!;
    a.sichere(new Map([['k1', 'gruen']]), false);
    expect(rufe).not.toContain('LMSCommit');
    a.schliesse();
    expect(rufe.slice(-2)).toEqual(['LMSCommit', 'LMSFinish']);
  });
  it('sagt Bescheid, wenn das Speichern scheitert', () => {
    const melde = vi.fn();
    expect(scormablage(plattform({}, { LMSCommit: 'false' }).api, sofort, melde)!.sichere(new Map(), false)).toBe(true);
    expect(melde).toHaveBeenLastCalledWith(false);
    expect(scormablage(plattform({}, { LMSSetValue: 'false' }).api, sofort, melde)!.sichere(new Map(), false)).toBe(false);
    expect(scormablage(plattform({}, { LMSInitialize: 'false' }).api, sofort, melde)).toBeNull();
  });
  it('findet die Schnittstelle oben, im öffnenden Fenster und hinter fremden Fenstern', () => {
    const { api } = plattform();
    const fenster = (extra: object, parent?: object) => {
      const f: Record<string, unknown> = { opener: null, ...extra };
      f.parent = parent ?? f;
      f.top = parent ? (parent as { top: object }).top : f;
      return f;
    };
    const fremd = (parent: object) => Object.defineProperty(fenster({}, parent), 'API', { get: () => { throw new Error('SecurityError'); } });
    const finde = (f: object) => findeApi(f as Window);
    expect(finde(fenster({}, fenster({}, fenster({ API: api }))))).toBe(api);
    expect(finde(fenster({}, fremd(fenster({ API: api }))))).toBe(api);
    expect(finde(fenster({}, fenster({ opener: fenster({}, fenster({ API: api })) })))).toBe(api);
    expect(finde(fenster({}))).toBeNull();
  });
});

it('kommt ohne Browserspeicher zurecht', () => {
  const kaputt = browserablage('x', () => { throw new Error('gesperrt'); });
  expect(kaputt.lade()).toBeNull();
  expect(kaputt.sichere(new Map(), false)).toBe(false);
});

describe('Dateien', () => {
  it('maskiert Titel und Kennungen', () => {
    const m = manifest('Lesen & <b>„Schreiben“</b>\u0007', '12ab-3"4');
    expect(m).toContain('<title>Lesen &#38; &#60;b&#62;„Schreiben“&#60;/b&#62;</title>');
    expect(m).toContain('identifier="LERNLANDKARTE-12ab-34"');
    expect(m).toContain('<schemaversion>1.2</schemaversion>');
    const seite = kinderseite({ titel: '</title><script>', id: 'a"b', scorm: true, hintergrund: '#ffffff', schriften: ['Andika'], svg: '<svg/>', stil: '', skript: '0' });
    expect(seite).toContain('<title>&#60;/title&#62;&#60;script&#62;</title>');
    expect(seite).toContain('data-karte="a&#34;b" data-scorm="ja"');
  });
  it('lässt kein Skript zu, das die Seite zerreißt', () => {
    expect(() => kinderseite({ titel: '', id: '', scorm: false, hintergrund: '', schriften: [], svg: '', stil: '', skript: '"</script>"' })).toThrow();
  });
  it('benennt die Dateien', () => {
    expect(digitalname('Deutsch: Klasse 1', 'html')).toBe('Deutsch Klasse 1 (digital).html');
    expect(digitalname('Deutsch', 'scorm')).toBe('Deutsch (SCORM).zip');
  });
});
