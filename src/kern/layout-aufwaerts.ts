import type { Punkt } from './modell';
import { MARKE } from './geometrie';
import { aufteilungen, masse, type Block, type Masse, type Plan, type Planer, type Rahmen, type Rohkarte } from './bloecke';

/**
 * Abzweigung zur Seite: Die Straße läuft waagerecht, Objekte stehen darüber und darunter,
 * bei vielen Objekten in mehreren Gängen übereinander.
 */
interface Querform {
  gaenge: number;
  /** Plätze über und unter der Straße, je als Abstand vom Beginn der Seite */
  oben: number[];
  unten: number[];
  hoehe: number;
  /** Abstand der Straße des ersten Gangs vom unteren Rand des Blocks */
  strasse: number;
}

const halsVon = (m: Masse) => m.hw / 2 + m.welle + m.g;

function flachsteForm(n: number, tiefe: number, m: Masse): Querform | null {
  const { ob, oh, sb, sh, nw, g } = m;
  const hals = halsVon(m);
  if (tiefe < hals + sb + g) return null;
  if (n === 0) return { gaenge: 1, oben: [], unten: [], hoehe: sh + nw + 3 * g, strasse: nw / 2 + g };
  const plaetze = (von: number, bis: number) => Array.from({ length: Math.max(0, Math.floor((bis - von) / (ob + g))) }, (_, i) => von + (i + 0.5) * (ob + g));
  // Neben dem Schild ist Platz für eine einzelne Reihe
  const reihe = plaetze(hals + sb + g, tiefe);
  if (reihe.length >= n) return { gaenge: 1, oben: reihe.slice(0, n), unten: [], hoehe: oh + nw + 3 * g, strasse: nw / 2 + g };
  for (let p = 1; ; p++) {
    const innen = p > 2 ? nw + g : 0;
    const aussen = p > 1 ? nw + g : 0;
    const oben = plaetze(hals + sb + g, tiefe - aussen);
    const unten = plaetze(hals + innen, tiefe - aussen);
    if (!unten.length) return null;
    // Nur der erste Gang teilt sich den Platz mit dem Schild
    if (oben.length + unten.length + (p - 1) * 2 * unten.length < n) {
      if (p > n) return null;
      continue;
    }
    return { gaenge: p, oben, unten, hoehe: p * (2 * oh + nw + 3 * g) + g, strasse: oh + nw / 2 + 2 * g };
  }
}

interface Seite {
  bereiche: number[];
  formen: Querform[];
  /** Zusätzlicher Abstand, damit die äußersten Straßen den Hauptweg noch treffen */
  polster: [unten: number, oben: number];
  hoehe: number;
}
interface Aufplan {
  anzahlen: number[];
  m: Masse;
  x: number;
  links: Seite;
  rechts: Seite;
}

const ANTEILE = [0.5, 0.44, 0.56, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78, 0.15, 0.85];
/** So weit bleibt der Hauptweg von beiden Enden der Fläche weg; dort stehen Start und Ziel. */
const ende = (m: Masse) => (MARKE.h + 1) * m.s + m.hw / 2;

function planeSeite(bereiche: number[], anzahlen: number[], tiefe: number, hoehe: number, m: Masse): Seite | null {
  const formen: Querform[] = [];
  for (const b of bereiche) {
    const f = flachsteForm(anzahlen[b]!, tiefe, m);
    if (!f) return null;
    formen.push(f);
  }
  if (!formen.length) return { bereiche, formen, polster: [0, 0], hoehe: 0 };
  const mindest = ende(m) + m.nw;
  const letzte = formen.at(-1)!;
  const polster: [number, number] = [Math.max(0, mindest - formen[0]!.strasse), Math.max(0, mindest - (letzte.hoehe - letzte.strasse))];
  const summe = formen.reduce((a, f) => a + f.hoehe, 0) + polster[0] + polster[1];
  return summe <= hoehe ? { bereiche, formen, polster, hoehe: summe } : null;
}

/** Der Hauptweg steigt von unten nach oben, die Abzweigungen gehen nach links und rechts. */
export const aufwaerts: Planer = (anzahlen, rahmen, hoechstens, wahl) => {
  const alle = anzahlen.map((_, i) => i);
  const gerade = alle.filter((i) => i % 2 === 0);
  const ungerade = alle.filter((i) => i % 2 === 1);
  const ausgewogen: [number[], number[]] = [[], []];
  const last = [0, 0];
  for (const i of [...alle].sort((a, b) => anzahlen[b]! - anzahlen[a]!)) {
    const seite = last[0]! <= last[1]! ? 0 : 1;
    ausgewogen[seite]!.push(i);
    last[seite]! += anzahlen[i]! + 1;
  }
  ausgewogen.forEach((s) => s.sort((a, b) => a - b));
  const zuteilungen: [number[], number[]][] = [[ungerade, gerade], [gerade, ungerade], ausgewogen, [ausgewogen[1], ausgewogen[0]]];
  if (wahl)
    for (let i = 0; i < 4; i++) {
      const seiten = alle.map(() => wahl() < 0.5);
      zuteilungen.push([alle.filter((b) => seiten[b]), alle.filter((b) => !seiten[b])]);
    }
  const breite = rahmen.x1 - rahmen.x0;
  const hoehe = rahmen.y1 - rahmen.y0;
  for (let s = hoechstens; ; s *= 0.97) {
    const m = masse(s);
    let bester: { plan: Aufplan; guete: number } | null = null;
    ANTEILE.forEach((anteil, a) =>
      zuteilungen.forEach(([l, r], z) => {
        const guete = wahl ? wahl() : -a - (z < 2 ? 0 : 3);
        if ((bester && bester.guete >= guete) || Math.min(anteil, 1 - anteil) * breite < Math.max(m.hw / 2 + m.welle, (MARKE.b / 2) * s)) return;
        const links = planeSeite(l, anzahlen, anteil * breite, hoehe, m);
        const rechts = links && planeSeite(r, anzahlen, (1 - anteil) * breite, hoehe, m);
        if (links && rechts) bester = { plan: { anzahlen, m, x: rahmen.x0 + anteil * breite, links, rechts }, guete };
      }),
    );
    if (bester) {
      const { plan } = bester as { plan: Aufplan };
      return { massstab: s, zeichne: (unruhe, zufall) => zeichne(plan, rahmen, unruhe, zufall) } satisfies Plan;
    }
  }
};

/** Zeichnet eine Abzweigung zur Seite; v läuft vom Hauptweg weg, hoch über die Straße hinaus. */
function zeichneQuerblock(o: {
  form: Querform;
  n: number;
  m: Masse;
  /** Mitte des Hauptwegs, auf die sich die Tiefe bezieht, und seine tatsächliche Lage an der Abzweigung */
  x: number;
  ansatzX: number;
  strasse: number;
  richtung: 1 | -1;
  tiefe: number;
  unruhe: number;
  zufall: () => number;
}): Block {
  const { form, n, m, unruhe, zufall } = o;
  const { ob, oh, sb, sh, nw, g, s } = m;
  const wackeln = (weite: number) => (zufall() * 2 - 1) * weite * unruhe;
  const ort = (v: number, hoch: number): Punkt => ({ x: o.x + o.richtung * v, y: o.strasse - hoch });
  const takt = 2 * oh + nw + 3 * g;
  const abstand = nw / 2 + g + oh / 2;
  const spalten = Math.max(form.oben.length, form.unten.length);
  // Freie Tiefe auf die Spalten verteilen
  const genutzt = Math.max(0, ...form.oben, ...form.unten) + ob / 2 + g / 2 + (form.gaenge > 1 ? nw + g : 0);
  const zug = Math.min(Math.max(0, o.tiefe - genutzt) / Math.max(1, spalten), ob * 0.25);
  const gedehnt = (reihe: number[]) => reihe.map((v, i) => v + zug * (i + (reihe.length < spalten ? 1 : 0) + 0.5));
  const reiheOben = gedehnt(form.oben);
  const reiheUnten = gedehnt(form.unten);
  const objekte: Punkt[] = [];
  const punkte: Punkt[] = [{ x: o.ansatzX, y: o.strasse }];
  const kehreAussen = Math.max(0, ...reiheOben, ...reiheUnten) + ob / 2 + g + nw / 2;
  const kehreInnen = halsVon(m) + nw / 2;
  if (n === 0) punkte.push(ort(halsVon(m) + sb / 2, g * 0.3 * unruhe), ort(halsVon(m) + sb, 0));
  for (let gang = 0; gang < form.gaenge && objekte.length < n; gang++) {
    const hoch = gang * takt;
    const hinaus = gang % 2 === 0;
    const plaetze = [
      ...(gang === 0 ? reiheOben : reiheUnten).map((v) => ({ v, d: abstand })),
      ...reiheUnten.map((v) => ({ v, d: -abstand })),
    ].sort((a, b) => (hinaus ? a.v - b.v : b.v - a.v) || b.d - a.d);
    const benutzt = plaetze.slice(0, n - objekte.length);
    for (const p of benutzt) objekte.push(ort(p.v + wackeln(Math.min(zug / 2, 4 * s)), hoch + p.d));
    const voll = objekte.length < n;
    const richtungV = hinaus ? 1 : -1;
    const bogen = oh * 0.3;
    if (gang > 0) punkte.push(ort((hinaus ? kehreInnen : kehreAussen) + richtungV * bogen, hoch));
    const start = gang === 0 ? halsVon(m) : hinaus ? kehreInnen : kehreAussen;
    const ziel = voll ? (hinaus ? kehreAussen : kehreInnen) - richtungV * bogen : benutzt.at(-1)!.v;
    const stuecke = Math.max(1, Math.round(Math.abs(ziel - start) / (ob * 0.9)));
    for (let k = 1; k <= stuecke; k++) {
      const v = start + ((ziel - start) * k) / stuecke;
      if (gang > 0 && Math.abs(v - start) <= bogen * 1.3) continue;
      punkte.push(ort(v, hoch + (k < stuecke ? (k % 2 ? 1 : -1) * g * 0.25 * unruhe : 0)));
    }
    if (voll) {
      const kehre = hinaus ? kehreAussen : kehreInnen;
      punkte.push(ort(kehre - richtungV * bogen * 0.3, hoch + bogen * 0.3), ort(kehre, hoch + bogen), ort(kehre, hoch + takt - bogen), ort(kehre - richtungV * bogen * 0.3, hoch + takt - bogen * 0.3));
    }
  }
  return { objekte, schild: ort(halsVon(m) + sb / 2, nw / 2 + g * 0.6 + sh / 2), punkte };
}

function zeichne({ anzahlen, m, x: mitteX, links, rechts }: Aufplan, rahmen: Rahmen, unruhe: number, zufall: () => number): Rohkarte {
  const { s } = m;
  const unten = rahmen.y1 - ende(m);
  const oben = rahmen.y0 + ende(m);
  const wegX = (y: number) => mitteX + Math.sin((unten - y) / 34) * m.welle * 0.9;
  const schritte = Math.max(5, Math.round((unten - oben) / 24));
  const haupt = Array.from({ length: schritte + 1 }, (_, j) => {
    const y = unten + ((oben - unten) * j) / schritte;
    return { x: wegX(y), y };
  });

  const bloecke: Block[] = [];
  for (const [seite, richtung] of [[links, -1], [rechts, 1]] as const) {
    const luft = rahmen.y1 - rahmen.y0 - seite.hoehe;
    const tiefe = richtung === -1 ? mitteX - rahmen.x0 : rahmen.x1 - mitteX;
    // Die Lücken links und rechts verschieden verteilen, damit sich Abzweigungen selten gegenüberliegen
    const zuerst = richtung === 1 ? 0.3 : 0.7;
    const luecke = seite.formen.length > 1 ? (luft * 0.7) / (seite.formen.length - 1) : 0;
    let y = rahmen.y1 - seite.polster[0] - (seite.formen.length > 1 ? luft * 0.3 : luft) * zuerst;
    seite.bereiche.forEach((index, j) => {
      const form = seite.formen[j]!;
      const strasse = y - form.strasse;
      y -= form.hoehe + luecke;
      bloecke[index] = zeichneQuerblock({ form, n: anzahlen[index]!, m, x: mitteX, ansatzX: wegX(strasse), strasse, richtung, tiefe, unruhe, zufall });
    });
  }
  const abstand = (MARKE.h / 2 + 0.5) * s + m.hw / 2;
  return { haupt, start: { x: haupt[0]!.x, y: unten + abstand }, ziel: { x: haupt.at(-1)!.x, y: oben - abstand }, bloecke };
}

interface Pendelplan {
  anzahlen: number[];
  m: Masse;
  gruppen: number[][];
  /** true: Die Abzweigungen der ersten Gruppe gehen nach rechts */
  rechtsZuerst: boolean;
  seite: Seite;
  tiefe: number;
}
const PENDELTIEFEN = [0.62, 0.68, 0.74, 0.8, 0.86];
const querung = (m: Masse) => m.hw + 2 * m.g + 14 * m.s;

/** Die Welle im Hochformat: Der Weg pendelt auf dem Weg nach oben zwischen links und rechts. */
export const pendel: Planer = (anzahlen, rahmen, hoechstens, wahl) => {
  const n = anzahlen.length;
  const breite = rahmen.x1 - rahmen.x0;
  const hoehe = rahmen.y1 - rahmen.y0;
  const alle = [1, 2, 3, 4, 5, 6].filter((k) => k <= n && (k > 1 || n === 1)).flatMap((k) => aufteilungen(anzahlen, k));
  const reihenfolge = anzahlen.map((_, i) => i);
  const suche = (ab: number, guete: (k: number, tiefe: number) => number): Pendelplan => {
    for (let s = ab; ; s *= 0.97) {
      const m = masse(s);
      let bester: { plan: Pendelplan; guete: number } | null = null;
      for (const tiefe of PENDELTIEFEN) {
        if ((1 - tiefe) * breite < Math.max(m.hw / 2 + m.welle, (MARKE.b / 2) * s)) continue;
        const seite = planeSeite(reihenfolge, anzahlen, tiefe * breite, hoehe, m);
        if (!seite) continue;
        for (const gruppen of alle) {
          if (seite.hoehe + Math.max(gruppen.length - 1, n === 1 ? 1 : 0) * querung(m) > hoehe) continue;
          const wert = guete(gruppen.length, tiefe);
          if (!bester || wert > bester.guete) bester = { plan: { anzahlen, m, gruppen, rechtsZuerst: wahl ? wahl() < 0.5 : true, seite, tiefe }, guete: wert };
        }
      }
      if (bester) return bester.plan;
    }
  };
  let plan = suche(hoechstens, () => 0);
  plan = suche(wahl ? plan.m.s : plan.m.s * 0.97, wahl ?? ((k, tiefe) => Math.min(k, 5) - tiefe * 4));
  return { massstab: plan.m.s, zeichne: (unruhe, zufall) => zeichnePendel(plan, rahmen, unruhe, zufall) };
};

function zeichnePendel({ anzahlen, m, gruppen, rechtsZuerst, seite, tiefe }: Pendelplan, rahmen: Rahmen, unruhe: number, zufall: () => number): Rohkarte {
  const { s } = m;
  const breite = rahmen.x1 - rahmen.x0;
  const unten = rahmen.y1 - ende(m);
  const oben = rahmen.y0 + ende(m);
  const xVon = (rechts: boolean) => (rechts ? rahmen.x1 - tiefe * breite : rahmen.x0 + tiefe * breite);
  // Ein einzelner Bereich: Der Weg quert erst über ihm auf die andere Seite
  const querungen = Math.max(gruppen.length - 1, anzahlen.length === 1 ? 1 : 0);
  const luft = rahmen.y1 - rahmen.y0 - seite.hoehe - querungen * querung(m);
  const flanke = querung(m) + (querungen ? Math.min((luft * 0.5) / querungen, 45 * s) : 0);
  const rest = luft - querungen * (flanke - querung(m));
  const luecke = rest / (anzahlen.length + 1);

  const ueber = 8 * s * unruhe;
  const stufen: { von: number; bis: number; dx: number }[] = [];
  const bloecke: Block[] = [];
  const auftrag: { index: number; strasse: number; rechts: boolean }[] = [];
  let y = rahmen.y1 - seite.polster[0] - luecke;
  gruppen.forEach((gruppe, i) => {
    const rechts = (i % 2 === 0) === rechtsZuerst;
    for (const index of gruppe) {
      const form = seite.formen[index]!;
      auftrag.push({ index, strasse: y - form.strasse, rechts });
      y -= form.hoehe + luecke;
    }
    if (i < querungen) {
      stufen.push({ von: y + luecke / 2 + ueber, bis: y + luecke / 2 - flanke - ueber, dx: xVon(!rechts) - xVon(rechts) });
      y -= flanke;
    }
  });
  const wegX = (py: number) => {
    let x = xVon(rechtsZuerst);
    for (const st of stufen) {
      const t = Math.min(1, Math.max(0, (st.von - py) / (st.von - st.bis)));
      x += st.dx * t * t * (3 - 2 * t);
    }
    return x + Math.sin((unten - py) / 34) * m.welle * 0.6;
  };
  const schritte = Math.max(8, Math.ceil((unten - oben) / Math.min(14, flanke / 5)));
  const haupt = Array.from({ length: schritte + 1 }, (_, j) => {
    const py = unten + ((oben - unten) * j) / schritte;
    return { x: wegX(py), y: py };
  });
  for (const { index, strasse, rechts } of auftrag)
    bloecke[index] = zeichneQuerblock({
      form: seite.formen[index]!, n: anzahlen[index]!, m, x: xVon(rechts), ansatzX: wegX(strasse), strasse, richtung: rechts ? 1 : -1, tiefe: tiefe * breite, unruhe, zufall,
    });
  const abstand = (MARKE.h / 2 + 0.5) * s + m.hw / 2;
  return { haupt, start: { x: haupt[0]!.x, y: unten + abstand }, ziel: { x: haupt.at(-1)!.x, y: oben - abstand }, bloecke };
}
