/** Macht aus dem angezeigten Kartenbild eine Druckdatei. Wird erst beim Herunterladen nachgeladen. */
import { parse, type Font } from 'opentype.js';
import type { Zugabe } from '../kern/anschnitt';
import { RAND, laeufe } from '../kern/druck';
import { anleitung, type Kachel, type Zerlegung } from '../kern/kacheln';
import { SCHRIFTEN } from '../schriften';

interface Masse {
  b: number;
  h: number;
}
export interface Ausgabe {
  blob: Blob;
  /** Zeichen, die in keiner der Schriften vorkommen und deshalb fehlen */
  fehlend: string[];
}

const NS = 'http://www.w3.org/2000/svg';
const QUELLEN = import.meta.glob<string>('../schriften/druck/*.ttf', { query: '?inline', import: 'default' });
const dateien = new Map<string, string>();
/** Die gewählte Schrift und dahinter die Ersatzschriften, in derselben Reihenfolge wie im Browser */
const kette = (familie: string | null) => [...new Set([(SCHRIFTEN.find((s) => s.familie === familie) ?? SCHRIFTEN[0]!).id, 'andika', 'andika-erweitert'])];
/** Holt nur die Schriften, die auf der Karte vorkommen. */
async function ladeSchriften(svg: SVGSVGElement) {
  const namen = new Set(['andika', 'andika-erweitert', ...[...svg.querySelectorAll('text')].flatMap((t) => kette(t.getAttribute('font-family')))]);
  await Promise.all([...namen].filter((n) => !dateien.has(n)).map(async (n) => dateien.set(n, await QUELLEN[`../schriften/druck/${n}.ttf`]!())));
}
const base64 = (name: string) => dateien.get(name)!.slice(dateien.get(name)!.indexOf(',') + 1);

const gelesen = new Map<string, Font>();
function schrift(name: string): Font {
  let f = gelesen.get(name);
  if (!f) gelesen.set(name, (f = parse(Uint8Array.from(atob(base64(name)), (z) => z.charCodeAt(0)).buffer)));
  return f;
}

const zuHex = (farbe: string) => {
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(farbe);
  return rgb ? '#' + rgb.slice(1).map((k) => Number(k).toString(16).padStart(2, '0')).join('') : farbe;
};
function neu(name: string, attribute: Record<string, string | number>, inhalt = ''): SVGElement {
  const e = document.createElementNS(NS, name);
  for (const [k, w] of Object.entries(attribute)) e.setAttribute(k, String(w));
  e.textContent = inhalt;
  return e;
}

/**
 * Kopie ohne CSS-Variablen und ohne Abhängigkeit von installierten Schriften.
 * alsUmriss: Texte werden zu Formen. Sonst bleiben sie Text, mit dem Namen der eingebetteten Schrift.
 */
async function festschreiben(svg: SVGSVGElement, alsUmriss: boolean): Promise<{ kopie: SVGSVGElement; fehlend: string[]; benutzt: Set<string> }> {
  await ladeSchriften(svg);
  const kopie = svg.cloneNode(true) as SVGSVGElement;
  const fehlend = new Set<string>();
  const benutzt = new Set<string>();
  const originale = [...svg.querySelectorAll('*')];
  [...kopie.querySelectorAll('*')].forEach((e, i) => {
    for (const art of ['fill', 'stroke'] as const)
      if (e.getAttribute(art)?.includes('var(')) e.setAttribute(art, zuHex(getComputedStyle(originale[i]!)[art]));
    e.removeAttribute('style');
    if (e.getAttribute('data-rolle') === 'textfeld') return e.remove();
    e.removeAttribute('data-rolle');
    if (e.localName !== 'text') return;

    const groesse = Number(e.getAttribute('font-size'));
    const namen = kette(e.getAttribute('font-family'));
    const teile = laeufe(e.textContent ?? '', namen.map((n) => (z: string) => schrift(n).charToGlyphIndex(z) > 0));
    teile.fehlend.forEach((z) => fehlend.add(z));
    // Im PDF setzt der Betrachter die Buchstaben ohne Unterschneidung, also muss auch die Breite so gemessen werden.
    const art = { kerning: alsUmriss };
    const breiten = teile.laeufe.map((l) => schrift(namen[l.schrift]!).getAdvanceWidth(l.text, groesse, art));
    let x = Number(e.getAttribute('x'));
    if (e.getAttribute('text-anchor') === 'middle') x -= breiten.reduce((a, b) => a + b, 0) / 2;
    const y = Number(e.getAttribute('y'));
    const fill = e.getAttribute('fill') ?? '#000000';
    const ersatz = teile.laeufe.map((l, n) => {
      const name = namen[l.schrift]!;
      const f = schrift(name);
      const hier = x;
      x += breiten[n]!;
      if (alsUmriss) return neu('path', { d: f.getPath(l.text, hier, y, groesse, art).toPathData(3), fill });
      benutzt.add(name);
      // Leerzeichen am Anfang gehen beim Umwandeln verloren, deshalb rückt der Text um ihre Breite ein.
      const text = l.text.trimStart();
      const einzug = f.getAdvanceWidth(l.text.slice(0, l.text.length - text.length), groesse, art);
      return neu('text', { x: hier + einzug, y, 'font-size': groesse, 'font-family': name, fill }, text);
    });
    e.replaceWith(...ersatz);
  });
  for (const a of ['role', 'aria-label', 'class', 'style']) kopie.removeAttribute(a);
  const kommentare = document.createTreeWalker(kopie, NodeFilter.SHOW_COMMENT);
  const weg: Node[] = [];
  while (kommentare.nextNode()) weg.push(kommentare.currentNode);
  weg.forEach((k) => (k as Comment).remove());
  return { kopie, fehlend: [...fehlend], benutzt };
}

function alsText(kopie: SVGSVGElement, breite: string, hoehe: string, titel: string): string {
  kopie.setAttribute('width', breite);
  kopie.setAttribute('height', hoehe);
  kopie.prepend(neu('title', {}, titel));
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(kopie)}`;
}

export async function alsSvg(svg: SVGSVGElement, blatt: Masse, titel: string): Promise<Ausgabe> {
  const { kopie, fehlend } = await festschreiben(svg, true);
  return { blob: new Blob([alsText(kopie, `${blatt.b}mm`, `${blatt.h}mm`, titel)], { type: 'image/svg+xml' }), fehlend };
}

export async function alsPng(svg: SVGSVGElement, pixel: Masse, titel: string): Promise<Ausgabe> {
  const { kopie, fehlend } = await festschreiben(svg, true);
  const url = URL.createObjectURL(new Blob([alsText(kopie, `${pixel.b}`, `${pixel.h}`, titel)], { type: 'image/svg+xml' }));
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const flaeche = document.createElement('canvas');
    flaeche.width = pixel.b;
    flaeche.height = pixel.h;
    flaeche.getContext('2d')!.drawImage(bild, 0, 0, pixel.b, pixel.h);
    const blob = await new Promise<Blob | null>((gut) => flaeche.toBlob(gut, 'image/png'));
    if (!blob) throw new Error('Das Bild ist für diesen Browser zu groß.');
    return { blob, fehlend };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Leeres PDF mit eingebetteten Schriften */
async function neuesPdf(blatt: Masse, titel: string, schriften: Iterable<string>) {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const pdf = new jsPDF({ unit: 'mm', format: [blatt.b, blatt.h], orientation: blatt.b > blatt.h ? 'landscape' : 'portrait', compress: true, putOnlyUsedFonts: true });
  pdf.setProperties({ title: titel, creator: 'Lernlandkarten-Generator' });
  pdf.setLanguage('de');
  for (const name of schriften) {
    pdf.addFileToVFS(`${name}.ttf`, base64(name));
    pdf.addFont(`${name}.ttf`, name, 'normal');
  }
  return { pdf, svg2pdf };
}
type Pdf = Awaited<ReturnType<typeof neuesPdf>>['pdf'];

export async function alsPdf(svg: SVGSVGElement, blatt: Masse, titel: string, zugabe: Zugabe): Promise<Ausgabe> {
  const { kopie, fehlend, benutzt } = await festschreiben(svg, false);
  const { pdf, svg2pdf } = await neuesPdf(blatt, titel, benutzt);
  await svg2pdf(kopie, pdf, { x: 0, y: 0, width: blatt.b, height: blatt.h });
  if (zugabe.anschnitt) {
    // Daran erkennt die Druckerei das fertige Format und den Anschnitt
    const seite = pdf.getCurrentPageInfo().pageContext as unknown as Record<string, object>;
    const punkt = (mm: number) => (mm * 72) / 25.4;
    const kasten = (rand: number) => ({ bottomLeftX: punkt(rand), bottomLeftY: punkt(rand), topRightX: punkt(blatt.b - rand), topRightY: punkt(blatt.h - rand) });
    seite.trimBox = kasten(zugabe.aussen);
    seite.bleedBox = kasten(zugabe.aussen - zugabe.anschnitt);
  }
  return { blob: pdf.output('blob'), fehlend };
}

const TINTE = '#33272a';
/** Schrifthöhe in Millimetern statt in Punkt */
const setzeSchrift = (pdf: Pdf, mm: number) => pdf.setFont('andika', 'normal').setFontSize((mm * 72) / 25.4).setTextColor(TINTE);

/** Marken auf einem Blatt. Alles liegt dort, wo später geschnitten oder überklebt wird. */
function zeichneMarken(pdf: Pdf, z: Zerlegung, k: Kachel) {
  const { b, h } = z.blatt;
  // Weiß unterlegt, damit die Marken auch auf dunklen Flächen zu sehen sind
  const strich = (x1: number, y1: number, x2: number, y2: number, gestrichelt: boolean) => {
    for (const [farbe, breite] of [['#ffffff', 0.7], [TINTE, 0.25]] as const) {
      // Ganz auf der Seite, die verschwindet
      const [dx, dy] = [x1 === x2 ? breite / 2 : 0, y1 === y2 ? breite / 2 : 0];
      const seite = gestrichelt ? -1 : 1;
      pdf.setDrawColor(farbe).setLineWidth(breite).setLineCap('butt').setLineDashPattern(gestrichelt && farbe === TINTE ? [2.5, 1.5] : [], 0);
      pdf.line(x1 + seite * dx, y1 + seite * dy, x2 + seite * dx, y2 + seite * dy);
    }
  };
  if (k.links) strich(k.links, 0, k.links, h, true);
  if (k.oben) strich(0, k.oben, b, k.oben, true);
  const LANG = 12;
  if (k.rechts !== null) {
    strich(k.rechts, k.oben || RAND, k.rechts, (k.oben || RAND) + LANG, false);
    const ende = k.unten ?? h - RAND;
    strich(k.rechts, ende - LANG, k.rechts, ende, false);
  }
  if (k.unten !== null) {
    strich(k.links || RAND, k.unten, (k.links || RAND) + LANG, k.unten, false);
    const ende = k.rechts ?? b - RAND;
    strich(ende - LANG, k.unten, ende, k.unten, false);
  }

  const text = `Blatt ${k.nr} von ${z.kacheln.length}`;
  setzeSchrift(pdf, 2.8);
  const breite = pdf.getTextWidth(text);
  const { x, y, hochkant } = k.nummer;
  const [kb, kh] = hochkant ? [4, breite + 3] : [breite + 3, 4];
  pdf.setFillColor('#ffffff').rect(x - kb / 2, y - kh / 2, kb, kh, 'F');
  if (hochkant) pdf.text(text, x + 1, y + breite / 2, { angle: 90 });
  else pdf.text(text, x - breite / 2, y + 1);
}

/** Erste Seite: Übersicht, Anleitung und Messlinie */
async function zeichnePlan(pdf: Pdf, z: Zerlegung, format: string, karte: (x: number, y: number, breite: number) => Promise<unknown>) {
  const { b, h } = z.blatt;
  const aussen = 15;
  const innen = b - 2 * aussen;
  setzeSchrift(pdf, 8).text('Klebeplan', aussen, aussen + 7);
  setzeSchrift(pdf, 4.4).text(`Karte in ${format} auf ${z.kacheln.length} Blättern ${z.format}`, aussen, aussen + 15);

  setzeSchrift(pdf, 4.2);
  const zeilen = anleitung(z).map((satz) => pdf.splitTextToSize(satz, innen - 8) as string[]);
  const texthoehe = zeilen.reduce((summe, t) => summe + t.length * 5.6 + 1.6, 0);
  const messlinie = h - aussen - 2;
  let y = messlinie - 11 - texthoehe + 4.2;

  // Die Übersicht bekommt den Platz dazwischen
  const oben = aussen + 21;
  const m = Math.min(innen / z.karte.b, (y - 4.2 - 6 - oben) / z.karte.h);
  const [kb, kh] = [z.karte.b * m, z.karte.h * m];
  const x0 = (b - kb) / 2;
  await karte(x0, oben, kb);
  pdf.setDrawColor(TINTE).setLineWidth(0.4).setLineDashPattern([], 0).rect(x0, oben, kb, kh);
  for (const k of z.kacheln) {
    const [x1, y1] = [k.x + k.links, k.y + k.oben];
    const [x2, y2] = [k.x + (k.rechts ?? b), k.y + (k.unten ?? h)];
    if (k.spalte) pdf.line(x0 + x1 * m, oben + y1 * m, x0 + x1 * m, oben + y2 * m);
    if (k.reihe) pdf.line(x0 + x1 * m, oben + y1 * m, x0 + x2 * m, oben + y1 * m);
    const [mx, my] = [x0 + ((x1 + x2) / 2) * m, oben + ((y1 + y2) / 2) * m];
    pdf.setFillColor('#ffffff').circle(mx, my, 5, 'FD');
    setzeSchrift(pdf, 5.4);
    pdf.text(String(k.nr), mx - pdf.getTextWidth(String(k.nr)) / 2, my + 1.95);
  }

  setzeSchrift(pdf, 4.2);
  zeilen.forEach((t, i) => {
    pdf.text(`${i + 1}.`, aussen, y);
    for (const zeile of t) {
      pdf.text(zeile, aussen + 8, y);
      y += 5.6;
    }
    y += 1.6;
  });
  pdf.setLineWidth(0.4);
  pdf.line(aussen, messlinie, aussen + 100, messlinie);
  for (const x of [aussen, aussen + 100]) pdf.line(x, messlinie - 2, x, messlinie + 2);
  pdf.text('10 cm', aussen + 104, messlinie + 1.4);
}

/** Eine große Karte auf mehreren Blättern, davor der Klebeplan */
export async function alsKachelPdf(svg: SVGSVGElement, z: Zerlegung, format: string, titel: string): Promise<Ausgabe> {
  const { kopie, fehlend, benutzt } = await festschreiben(svg, false);
  const { pdf, svg2pdf } = await neuesPdf(z.blatt, titel, benutzt.add('andika'));
  await zeichnePlan(pdf, z, format, (x, y, breite) => svg2pdf(kopie, pdf, { x, y, width: breite, height: (breite * z.karte.h) / z.karte.b }));
  for (const k of z.kacheln) {
    pdf.addPage([z.blatt.b, z.blatt.h], z.ausrichtung === 'quer' ? 'landscape' : 'portrait');
    // Was über das Blatt hinausragt, schneidet der Seitenrand ab
    await svg2pdf(kopie, pdf, { x: -k.x, y: -k.y, width: z.karte.b, height: z.karte.h });
    zeichneMarken(pdf, z, k);
  }
  return { blob: pdf.output('blob'), fehlend };
}
