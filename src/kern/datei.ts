import { bereinigeAusgeblendet } from './loeschen';
import { FORMAT_VERSION, PAPIERFORMATE, VERLAEUFE, neueId, neueKarte, type Bereich, type Karte, type Layout } from './modell';

type Roh = Record<string, any>;
export type Migrationen = Record<number, (karte: Roh) => Roh>;

/** Schritt n macht aus einer Datei der Version n eine der Version n + 1. */
export const MIGRATIONEN: Migrationen = {};

export function migriere(roh: Roh, ziel = FORMAT_VERSION, schritte = MIGRATIONEN): Roh {
  let karte = roh;
  for (let v = Number(roh.formatVersion); v < ziel; v++) {
    const schritt = schritte[v];
    if (!schritt) throw new Error(`Keine Migration ab Version ${v}`);
    karte = { ...schritt(karte), formatVersion: v + 1 };
  }
  return karte;
}

export type Leseergebnis = { ok: true; karte: Karte; hinweise: string[] } | { ok: false; fehler: string };

const istObjekt = (w: unknown): w is Roh => typeof w === 'object' && w !== null && !Array.isArray(w);
const text = (w: unknown, ersatz: string) => (typeof w === 'string' ? w : ersatz);
const wahr = (w: unknown, ersatz: boolean) => (typeof w === 'boolean' ? w : ersatz);
const zahl = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w);
const punkt = (w: unknown) => istObjekt(w) && zahl(w.x) && zahl(w.y);
export const istFarbe = (w: unknown): w is string => typeof w === 'string' && /^#[0-9a-f]{6}$/i.test(w);

export function schreibeDatei(karte: Karte): string {
  return JSON.stringify(karte, null, 2);
}

export function leseDatei(inhalt: string): Leseergebnis {
  let roh: unknown;
  try {
    roh = JSON.parse(inhalt);
  } catch {
    return { ok: false, fehler: 'Die Datei ist nicht lesbar. Vielleicht ist sie beschädigt oder gehört zu einem anderen Programm.' };
  }
  if (!istObjekt(roh) || !Number.isInteger(roh.formatVersion) || !Array.isArray(roh.bereiche)) {
    return { ok: false, fehler: 'Das ist keine Lernlandkarte. Wähle eine Datei mit der Endung .lernlandkarte.json.' };
  }
  if (roh.formatVersion > FORMAT_VERSION) {
    return { ok: false, fehler: 'Die Datei stammt aus einer neueren Version. Lade diese Seite neu und versuche es noch einmal.' };
  }
  try {
    roh = migriere(roh);
  } catch {
    return { ok: false, fehler: 'Das ist keine Lernlandkarte, die dieses Werkzeug kennt.' };
  }
  return pruefe(roh as Roh);
}

function pruefe(roh: Roh): Leseergebnis {
  const std = neueKarte();
  const hinweise: string[] = [];
  const teil = (name: string): Roh => (istObjekt(roh[name]) ? roh[name] : {});
  const meta = teil('meta');
  const szenario = teil('szenario');
  const weg = teil('weg');
  const gestaltung = teil('gestaltung');
  const schrift = istObjekt(gestaltung.schrift) ? gestaltung.schrift : {};
  const palette = istObjekt(gestaltung.palette) ? gestaltung.palette : {};
  const farben = istObjekt(palette.farben) ? palette.farben : {};
  const beschriftung = teil('beschriftung');
  const legende = teil('legende');
  const papier = teil('papier');
  const druck = teil('druck');

  const { bereiche, idsGeaendert } = leseBereiche(roh.bereiche);
  if (idsGeaendert) hinweise.push('Einige Kennungen in der Datei waren doppelt. Die Karte wird neu angeordnet.');

  const karte: Karte = {
    formatVersion: FORMAT_VERSION,
    meta: {
      titel: text(meta.titel, std.meta.titel),
      fach: text(meta.fach, ''),
      klasse: zahl(meta.klasse) ? String(meta.klasse) : text(meta.klasse, ''),
    },
    szenario: { id: text(szenario.id, std.szenario.id), wegart: text(szenario.wegart, std.szenario.wegart) },
    weg: {
      verlauf: VERLAEUFE.includes(weg.verlauf) ? weg.verlauf : std.weg.verlauf,
      mischung: Number.isInteger(weg.mischung) && weg.mischung >= 0 && weg.mischung < 1e6 ? weg.mischung : 0,
    },
    gestaltung: {
      hintergrund: istFarbe(gestaltung.hintergrund) ? gestaltung.hintergrund : std.gestaltung.hintergrund,
      palette: {
        abgeleitet: wahr(palette.abgeleitet, true),
        farben: Object.fromEntries(Object.entries(farben).filter((e): e is [string, string] => istFarbe(e[1]))),
      },
      bereichsfarben: wahr(gestaltung.bereichsfarben, true),
      schrift: {
        ueberschrift: text(schrift.ueberschrift, std.gestaltung.schrift.ueberschrift),
        text: text(schrift.text, std.gestaltung.schrift.text),
      },
    },
    beschriftung: { start: text(beschriftung.start, 'Start'), ziel: text(beschriftung.ziel, 'Ziel') },
    legende: {
      an: wahr(legende.an, true),
      gruen: text(legende.gruen, std.legende.gruen),
      gelb: text(legende.gelb, std.legende.gelb),
      orange: text(legende.orange, std.legende.orange),
    },
    papier: {
      format: PAPIERFORMATE.includes(papier.format) ? papier.format : std.papier.format,
      ausrichtung: papier.ausrichtung === 'hoch' ? 'hoch' : 'quer',
    },
    druck: {
      fassung: ['farbig', 'anmalen', 'leer'].includes(druck.fassung) ? druck.fassung : std.druck.fassung,
      namensfeld: wahr(druck.namensfeld, std.druck.namensfeld),
      rand: wahr(druck.rand, std.druck.rand),
      kacheln: ['A4', 'A3'].includes(druck.kacheln) ? druck.kacheln : null,
      anschnitt: wahr(druck.anschnitt, false),
      schnittmarken: wahr(druck.schnittmarken, false),
    },
    bereiche,
    layout: null,
    deko: Array.isArray(roh.deko)
      ? roh.deko
          .filter((d: unknown) => istObjekt(d) && typeof d.asset === 'string' && punkt(d))
          .map((d: Roh) => ({
            asset: d.asset,
            x: d.x,
            y: d.y,
            skalierung: zahl(d.skalierung) && d.skalierung > 0 ? d.skalierung : 1,
            drehung: zahl(d.drehung) ? d.drehung : 0,
            gespiegelt: d.gespiegelt === true,
          }))
      : [],
    ausgeblendet: bereinigeAusgeblendet(
      Array.isArray(roh.ausgeblendet) ? roh.ausgeblendet.filter((x: unknown) => typeof x === 'string') : [],
      bereiche,
    ),
  };
  if (!idsGeaendert && layoutPasst(roh.layout, karte)) karte.layout = { ...(roh.layout as Layout), vonHand: roh.layout.vonHand === true };
  return { ok: true, karte, hinweise };
}

function leseBereiche(roh: unknown[]): { bereiche: Bereich[]; idsGeaendert: boolean } {
  const bereiche: Bereich[] = [];
  const vergeben = new Set<string>();
  let idsGeaendert = false;
  const ohneId: { art: 'b' | 'k'; setze: (id: string) => void }[] = [];
  const nimm = (id: unknown, art: 'b' | 'k', setze: (id: string) => void) => {
    if (typeof id === 'string' && new RegExp(`^${art}\\d{1,9}$`).test(id) && !vergeben.has(id)) {
      vergeben.add(id);
      setze(id);
    } else {
      if (id !== undefined) idsGeaendert = true;
      ohneId.push({ art, setze });
    }
  };
  for (const b of roh) {
    if (!istObjekt(b)) continue;
    const bereich: Bereich = { id: '', name: text(b.name, ''), kompetenzen: [] };
    nimm(b.id, 'b', (id) => (bereich.id = id));
    for (const k of Array.isArray(b.kompetenzen) ? b.kompetenzen : []) {
      if (!istObjekt(k) || typeof k.text !== 'string') continue;
      const kompetenz = { id: '', text: k.text };
      nimm(k.id, 'k', (id) => (kompetenz.id = id));
      bereich.kompetenzen.push(kompetenz);
    }
    bereiche.push(bereich);
  }
  for (const { art, setze } of ohneId) setze(neueId(bereiche, art));
  return { bereiche, idsGeaendert };
}

/** Prüft auch, ob das Layout genau die vorhandenen Bereiche und Kompetenzen kennt. */
function layoutPasst(l: unknown, karte: Karte): boolean {
  if (!istObjekt(l) || !istObjekt(l.objekte) || !istObjekt(l.schilder) || !Array.isArray(l.wege)) return false;
  if (l.ausrichtung !== karte.papier.ausrichtung || !zahl(l.massstab) || l.massstab <= 0) return false;
  if (!punkt(l.start) || !punkt(l.ziel)) return false;
  const kIds = karte.bereiche.flatMap((b) => b.kompetenzen.map((k) => k.id));
  const bIds = karte.bereiche.map((b) => b.id);
  return (
    Object.keys(l.objekte).length === kIds.length &&
    kIds.every((id) => punkt(l.objekte[id]) && Number.isInteger(l.objekte[id].variante) && l.objekte[id].variante >= 0) &&
    Object.keys(l.schilder).length === bIds.length &&
    bIds.every((id) => punkt(l.schilder[id])) &&
    l.wege.every((w: unknown) => istObjekt(w) && typeof w.id === 'string' && Array.isArray(w.punkte) && w.punkte.length > 1 && w.punkte.every(punkt))
  );
}
