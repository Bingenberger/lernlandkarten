import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { build, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { lizenzseite } from './werkzeuge/lizenzen';
import { rechtsseiten } from './werkzeuge/rechtliches';

/** Im fertigen Build darf die Seite nichts von außen laden und nichts senden. */
const csp: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
};

/** Fasst das Skript der Kinder-Ansicht zu einer Zeichenkette zusammen, die in die exportierte Datei kommt. */
const kinderskript: Plugin = {
  name: 'kinderskript',
  resolveId: (id) => (id === 'virtual:kinderskript' ? '\0kinderskript' : undefined),
  async load(id) {
    if (id !== '\0kinderskript') return;
    const eingang = fileURLToPath(new URL('./src/kinder/start.ts', import.meta.url));
    const ergebnis = await build({
      configFile: false,
      logLevel: 'warn',
      // Auch ältere Schul-Tablets sollen die Karte öffnen können
      build: { write: false, target: ['es2018', 'safari13'], lib: { entry: eingang, formats: ['iife'], name: 'Lernlandkarte' } },
    });
    const teile = [ergebnis].flat().flatMap((e) => ('output' in e ? e.output : []));
    if (teile.length !== 1 || teile[0]!.type !== 'chunk') throw new Error('Das Skript der Kinder-Ansicht muss genau eine Datei ergeben.');
    for (const datei of Object.keys(teile[0]!.modules)) this.addWatchFile(datei);
    return `export default ${JSON.stringify(teile[0]!.code)}`;
  },
};

const wurzel = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: './',
  plugins: [svelte(), csp, kinderskript, lizenzseite(wurzel), rechtsseiten(wurzel)],
  // jsPDF lädt diese Pakete nur für Funktionen nach, die hier nicht vorkommen.
  resolve: { alias: Object.fromEntries(['canvg', 'dompurify', 'html2canvas'].map((n) => [n, fileURLToPath(new URL('./src/leer.ts', import.meta.url))])) },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  // Die Zufallsproben der Wegverläufe brauchen auf GitHub länger als die üblichen 5 Sekunden.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
