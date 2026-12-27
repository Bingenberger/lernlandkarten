/** Macht aus dem angezeigten Kartenbild die Datei für die Kinder. Wird erst beim Herunterladen nachgeladen. */
import { strToU8, zipSync } from 'fflate';
import skript from 'virtual:kinderskript';
import { kinderseite, manifest } from '../kern/digital';
import { anzahlKompetenzen, type Karte } from '../kern/modell';
import { HOECHSTLAENGE, laengsterStand } from '../kinder/stand';
import stil from '../kinder/ansicht.css?inline';
import { SCHRIFTEN } from '../schriften';
import andikaErweitert from '../schriften/andika-latin-ext-400-normal.woff2?inline';
import andika from '../schriften/andika-latin-400-normal.woff2?inline';

const QUELLEN = import.meta.glob<string>(['../schriften/*.woff2', '!../schriften/andika-*.woff2'], { query: '?inline', import: 'default' });

const schriftart = (familie: string, url: string, bereich = '') => `@font-face{font-family:'${familie}';src:url(${url}) format('woff2');${bereich && `unicode-range:${bereich}`}}`;

async function seite(svg: SVGSVGElement, karte: Karte, id: string, scorm: boolean): Promise<string> {
  const kopie = svg.cloneNode(true) as SVGSVGElement;
  kopie.querySelectorAll('[data-rolle=textfeld]').forEach((e) => e.remove());
  const inhalt = kopie.outerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><');
  const text = kopie.textContent ?? '';
  // Nur die Schriften, die auf der Karte stehen
  const benutzt = new Set([...kopie.querySelectorAll('text')].map((t) => t.getAttribute('font-family')));
  const gewaehlt = SCHRIFTEN.filter((s) => s.id !== 'andika' && benutzt.has(s.familie));
  const schriften = [
    ...(await Promise.all(gewaehlt.map(async (s) => schriftart(s.css, await QUELLEN[`../schriften/${s.datei}.woff2`]!())))),
    schriftart('Andika', andika, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'),
    // 80 KB, die nur wenige Karten brauchen, zum Beispiel für polnische oder türkische Namen
    /[\u0100-\u0130\u0132-\u0151\u0154-\u02ba\u1e00-\u1eff]/.test(text) ? schriftart('Andika', andikaErweitert, 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1EFF') : '',
  ].join('');
  return kinderseite({ titel: karte.meta.titel || 'Lernlandkarte', id, scorm, hintergrund: karte.gestaltung.hintergrund, schriften: [...gewaehlt.map((s) => s.css), 'Andika'], svg: inhalt, stil: schriften + stil, skript });
}

export const alsHtml = async (svg: SVGSVGElement, karte: Karte, id: string) => new Blob([await seite(svg, karte, id, false)], { type: 'text/html' });

export async function alsScorm(svg: SVGSVGElement, karte: Karte, id: string): Promise<Blob> {
  if (laengsterStand(karte.bereiche.flatMap((b) => b.kompetenzen.map((k) => k.id))) > HOECHSTLAENGE) throw new Error(`Zu viele Kompetenzen für SCORM 1.2: ${anzahlKompetenzen(karte.bereiche)}`);
  const zip = zipSync({ 'imsmanifest.xml': strToU8(manifest(karte.meta.titel || 'Lernlandkarte', id)), 'index.html': strToU8(await seite(svg, karte, id, true)) });
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
