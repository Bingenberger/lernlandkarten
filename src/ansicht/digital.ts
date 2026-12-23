/** Macht aus dem angezeigten Kartenbild die Datei für die Kinder. Wird erst beim Herunterladen nachgeladen. */
import { strToU8, zipSync } from 'fflate';
import skript from 'virtual:kinderskript';
import { kinderseite, manifest } from '../kern/digital';
import { anzahlKompetenzen, type Karte } from '../kern/modell';
import { HOECHSTLAENGE, laengsterStand } from '../kinder/stand';
import stil from '../kinder/ansicht.css?inline';
import andikaErweitert from '../schriften/andika-latin-ext-400-normal.woff2?inline';
import andika from '../schriften/andika-latin-400-normal.woff2?inline';
import gruschudru from '../schriften/gruschudru-basic-400.woff2?inline';

const schriftart = (familie: string, url: string, bereich = '') => `@font-face{font-family:'${familie}';src:url(${url}) format('woff2');${bereich && `unicode-range:${bereich}`}}`;

function seite(svg: SVGSVGElement, karte: Karte, id: string, scorm: boolean): string {
  const kopie = svg.cloneNode(true) as SVGSVGElement;
  kopie.querySelectorAll('[data-rolle=textfeld]').forEach((e) => e.remove());
  const inhalt = kopie.outerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><');
  const text = kopie.textContent ?? '';
  const schriften = [
    inhalt.includes('Gruschudru') ? schriftart('Gruschudru Basic', gruschudru) : '',
    schriftart('Andika', andika, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'),
    // 80 KB, die nur wenige Karten brauchen, zum Beispiel für polnische oder türkische Namen
    /[\u0100-\u0130\u0132-\u0151\u0154-\u02ba\u1e00-\u1eff]/.test(text) ? schriftart('Andika', andikaErweitert, 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1EFF') : '',
  ].join('');
  return kinderseite({ titel: karte.meta.titel || 'Lernlandkarte', id, scorm, hintergrund: karte.gestaltung.hintergrund, svg: inhalt, stil: schriften + stil, skript });
}

export const alsHtml = (svg: SVGSVGElement, karte: Karte, id: string) => new Blob([seite(svg, karte, id, false)], { type: 'text/html' });

export function alsScorm(svg: SVGSVGElement, karte: Karte, id: string): Blob {
  if (laengsterStand(karte.bereiche.flatMap((b) => b.kompetenzen.map((k) => k.id))) > HOECHSTLAENGE) throw new Error(`Zu viele Kompetenzen für SCORM 1.2: ${anzahlKompetenzen(karte.bereiche)}`);
  const zip = zipSync({ 'imsmanifest.xml': strToU8(manifest(karte.meta.titel || 'Lernlandkarte', id)), 'index.html': strToU8(seite(svg, karte, id, true)) });
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
