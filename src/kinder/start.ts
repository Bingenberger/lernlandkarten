/** Einstieg der exportierten Datei. Wird beim Bauen zu einem einzigen Skript zusammengefasst (vite.config.ts). */
import { browserablage, findeApi, scormablage } from './ablage';
import { starte } from './ansicht';

const wurzel = document.querySelector<HTMLElement>('.kinderansicht')!;
const { karte, scorm } = wurzel.dataset;

let uhr = 0;
const spaeter = (tu: () => void) => {
  clearTimeout(uhr);
  uhr = window.setTimeout(tu, 400);
};
const api = scorm === 'ja' ? findeApi(window) : null;
const plattform = api && scormablage(api, spaeter, (ja) => ansicht.gespeichert(ja));
const ablage = plattform || browserablage(`lernlandkarte:${karte}`, () => window.localStorage);
const ansicht = starte(wurzel, ablage);

if (scorm === 'ja' && !plattform) ansicht.melde('Die Lernplattform antwortet nicht. Was du antippst, bleibt nur auf diesem Gerät.');
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && !ablage.spuele()) ansicht.gespeichert(false);
});
window.addEventListener('pagehide', () => ablage.schliesse());
// Zurückblättern kann die geschlossene Seite wieder hervorholen; dann neu mit der Plattform verbinden
window.addEventListener('pageshow', (e) => e.persisted && plattform && location.reload());
