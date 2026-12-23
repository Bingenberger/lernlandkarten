import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

interface Paket {
  name: string;
  version: string;
  lizenz: string;
  text: string;
}
const maskiere = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lies = (pfad: string) => JSON.parse(readFileSync(pfad, 'utf8'));

function paket(wurzel: string, name: string): Paket {
  const ordner = join(wurzel, 'node_modules', name);
  const { version, license } = lies(join(ordner, 'package.json'));
  const dateien = readdirSync(ordner).filter((d) => /^(licen[sc]e|notice|copying)/i.test(d));
  if (!dateien.length) throw new Error(`Für ${name} fehlt der Lizenztext.`);
  return { name, version, lizenz: license ?? '', text: dateien.map((d) => readFileSync(join(ordner, d), 'utf8').trim()).join('\n\n') };
}

/** Alle Pakete aus package.json, die im Browser laufen, samt den Paketen, die sie selbst brauchen */
function verwendete(wurzel: string): Set<string> {
  const namen = new Set<string>();
  const nimm = (name: string) => {
    const datei = join(wurzel, 'node_modules', name, 'package.json');
    if (namen.has(name) || name.startsWith('@types/') || !existsSync(datei)) return;
    namen.add(name);
    Object.keys(lies(datei).dependencies ?? {}).forEach(nimm);
  };
  Object.keys(lies(join(wurzel, 'package.json')).dependencies).forEach(nimm);
  return namen;
}

export function seite(pakete: Paket[], schriften: { hinweis: string; ofl: string }): string {
  const eintrag = (titel: string, text: string) => `<details><summary>${maskiere(titel)}</summary><pre>${maskiere(text)}</pre></details>`;
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lizenzen – Lernlandkarten</title>
<link rel="icon" href="./symbol.svg" type="image/svg+xml">
<style>
body { max-width: 46rem; margin: 0 auto; padding: 1.5rem; font: 17px/1.5 sans-serif; color: #33272a; background: #e3edf1; }
a { color: inherit; }
details { margin: 0.4rem 0; padding: 0.5rem 0.8rem; background: #fff; border-radius: 5px; }
summary { cursor: pointer; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.85rem; }
</style>
</head>
<body>
<p><a href="./">Zurück zu den Lernlandkarten</a></p>
<h1>Lizenzen</h1>
<p>Der Lernlandkarten-Generator benutzt freie Schriften und Programmbibliotheken. Danke an alle, die daran arbeiten.</p>
<h2>Schriften</h2>
${eintrag('Gruschudru Basic und Andika, SIL Open Font License 1.1', `${schriften.hinweis.trim()}\n\n${schriften.ofl.trim()}`)}
<h2>Programmbibliotheken</h2>
${pakete.map((p) => eintrag(`${p.name} ${p.version}, ${p.lizenz}`, p.text)).join('\n')}
</body>
</html>
`;
}

/** Legt lizenzen.html neben die fertige Seite. Aufgeführt wird auch alles, was tatsächlich in den Dateien steckt. */
export function lizenzseite(wurzel: string): Plugin {
  return {
    name: 'lizenzseite',
    apply: 'build',
    generateBundle(_, dateien) {
      const namen = verwendete(wurzel);
      for (const d of Object.values(dateien))
        if (d.type === 'chunk')
          for (const id of Object.keys(d.modules)) {
            const name = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id)?.[1];
            if (name) namen.add(name);
          }
      const pakete = [...namen].sort((a, b) => a.localeCompare(b, 'de')).map((n) => paket(wurzel, n));
      const schrift = (d: string) => readFileSync(join(wurzel, 'src/schriften', d), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'lizenzen.html', source: seite(pakete, { hinweis: schrift('LIZENZ.txt'), ofl: schrift('OFL.txt') }) });
    },
  };
}
