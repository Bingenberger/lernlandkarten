import { SCHRIFTEN } from '../src/schriften';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { maskiere, nebenseite } from './seite';

interface Paket {
  name: string;
  version: string;
  lizenz: string;
  text: string;
}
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
  return nebenseite(
    'Lizenzen',
    `<p>Der Lernlandkarten-Generator benutzt freie Schriften und Programmbibliotheken. Danke an alle, die daran arbeiten.</p>
<h2>Schriften</h2>
${eintrag(`${SCHRIFTEN.map((s) => s.css).join(', ')}, SIL Open Font License 1.1`, `${schriften.hinweis.trim()}\n\n${schriften.ofl.trim()}`)}
<h2>Programmbibliotheken</h2>
${pakete.map((p) => eintrag(`${p.name} ${p.version}, ${p.lizenz}`, p.text)).join('\n')}`,
  );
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
      // hyphen nennt die Lizenz der eingebauten Trennmuster nicht selbst
      const zusatz: Record<string, string> = { hyphen: readFileSync(join(wurzel, 'werkzeuge/trennmuster-lizenz.txt'), 'utf8').trim() };
      const pakete = [...namen].sort((a, b) => a.localeCompare(b, 'de')).map((n) => paket(wurzel, n)).map((p) => (zusatz[p.name] ? { ...p, text: `${p.text}\n\n${zusatz[p.name]}` } : p));
      const schrift = (d: string) => readFileSync(join(wurzel, 'src/schriften', d), 'utf8');
      this.emitFile({ type: 'asset', fileName: 'lizenzen.html', source: seite(pakete, { hinweis: schrift('LIZENZ.txt'), ofl: schrift('OFL.txt') }) });
    },
  };
}
