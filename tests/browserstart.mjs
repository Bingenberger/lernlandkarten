import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const spiel = createRequire(import.meta.url)(process.env.PW_PATH ?? 'playwright');
// Mit ADRESSE läuft die Probe gegen einen schon gestarteten Server, so können mehrere Proben gleichzeitig laufen.
export const URL_ = process.env.ADRESSE ?? 'http://127.0.0.1:4179/';
let server;
if (!process.env.ADRESSE) {
  server = spawn('node_modules/.bin/vite', ['preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((gut, schlecht) => {
    server.stdout.on('data', (d) => String(d).includes('4179') && gut());
    server.on('exit', () => schlecht(new Error('Vorschauserver startet nicht')));
  });
}
export const browser = await spiel[process.env.PW_BROWSER ?? 'chromium'].launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {});

/** Öffnet eine leere Seite und sammelt Konsolenfehler und Anfragen an fremde Adressen. */
export async function oeffneSeite() {
  const kontext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const seite = await kontext.newPage();
  seite.setDefaultTimeout(8000);
  const probleme = [];
  seite.on('console', (m) => ['error', 'warning'].includes(m.type()) && probleme.push(m.text()));
  seite.on('pageerror', (e) => probleme.push(String(e)));
  seite.on('request', (r) => ![URL_, 'data:', 'blob:'].some((a) => r.url().startsWith(a)) && probleme.push(`Fremde Adresse: ${r.url()}`));
  await seite.goto(URL_);
  return { seite, probleme };
}
export async function beende() {
  await browser.close();
  server?.kill();
}
