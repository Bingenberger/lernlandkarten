import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { maskiere, nebenseite } from './seite';

export interface Angaben {
  name: string;
  anschrift: string[];
  telefon: string;
  email: string;
}

/** Prüft die Angaben. Die Meldungen nennen nur das Feld, nie den Inhalt, denn Bauprotokolle sind öffentlich. */
export function liesAngaben(json: string): Angaben {
  let a: Partial<Angaben> | null;
  try {
    a = JSON.parse(json);
  } catch {
    throw new Error('Die Angaben fürs Impressum sind kein gültiges JSON.');
  }
  const text = (t: unknown) => typeof t === 'string' && t.trim() !== '';
  const fehlt = [
    !text(a?.name) && 'name',
    !(Array.isArray(a?.anschrift) && a.anschrift.length > 0 && a.anschrift.every(text)) && 'anschrift',
    !text(a?.telefon) && 'telefon',
    !text(a?.email) && 'email',
  ].filter(Boolean);
  if (fehlt.length) throw new Error(`Im Impressum fehlt: ${fehlt.join(', ')}.`);
  return a as Angaben;
}

const PLATZHALTER = /\[[A-ZÄÖÜ][A-ZÄÖÜ -]*\]/;

/** Auf GitHub (`streng`) muss es echte Angaben geben; lokal genügt die Vorlage mit Platzhaltern. */
export function findeAngaben(wurzel: string, geheim: string | undefined, streng: boolean): Angaben {
  const eigene = join(wurzel, 'impressum.json');
  const quelle = geheim?.trim() || (existsSync(eigene) ? readFileSync(eigene, 'utf8') : '');
  if (streng && (!quelle || PLATZHALTER.test(quelle)))
    throw new Error('Das Secret IMPRESSUM fehlt oder enthält noch Platzhalter. Siehe README, Abschnitt „Veröffentlichen“.');
  return liesAngaben(quelle || readFileSync(join(wurzel, 'impressum.beispiel.json'), 'utf8'));
}

const adresse = (a: Angaben) => [a.name, ...a.anschrift].map(maskiere).join('<br>');
const kontakt = (a: Angaben) => `Telefon: ${maskiere(a.telefon)}<br>E-Mail: <a href="mailto:${maskiere(a.email)}">${maskiere(a.email)}</a>`;

export const impressum = (a: Angaben) =>
  nebenseite(
    'Impressum',
    `<h2>Angaben gemäß § 5 DDG</h2>
<p>${adresse(a)}</p>
<h2>Kontakt</h2>
<p>${kontakt(a)}</p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
<p>${maskiere(a.name)}, Anschrift wie oben</p>
<h2>Nachweise</h2>
<p>Schriften und Programmbibliotheken stehen mit ihren Lizenzen auf der Seite <a href="./lizenzen.html">Lizenzen</a>.</p>
<h2>Haftung für Links</h2>
<p>Diese Seite verlinkt auf andere Webseiten. Für deren Inhalte sind die jeweiligen Anbieter verantwortlich. Beim Verlinken waren keine Rechtsverstöße erkennbar. Wenn mir einer bekannt wird, entferne ich den Link.</p>
<h2>Hinweise auf Fehler</h2>
<p>Falls dir eine Urheberrechts- oder Markenverletzung auffällt, schreib mir bitte. Ich entferne den Inhalt dann umgehend.</p>`,
  );

export const datenschutz = (a: Angaben) =>
  nebenseite(
    'Datenschutz',
    `<p>Diese Seite setzt keine Cookies, wertet deinen Besuch nicht aus und lädt nichts von anderen Anbietern nach. Deine Karten bleiben in deinem Browser. Die Seite liegt bei GitHub. Dort wird beim Aufruf deine IP-Adresse gespeichert.</p>
<h2>Verantwortlich</h2>
<p>${adresse(a)}<br>${kontakt(a)}</p>
<h2>Aufruf der Seite bei GitHub Pages</h2>
<p>Die Seite wird über GitHub Pages ausgeliefert. Anbieter sind GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Niederlande, und GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA.</p>
<p>GitHub speichert bei jedem Aufruf aus Sicherheitsgründen die IP-Adresse. Dabei können weitere technische Angaben anfallen, zum Beispiel Datum und Uhrzeit, Browser und Betriebssystem. Ich habe keinen Zugriff auf diese Protokolle. Wie lange GitHub sie aufbewahrt, legt GitHub fest.</p>
<p>Das ist nötig, um die Seite auszuliefern und sicher zu betreiben (Art. 6 Abs. 1 lit. f DSGVO). Die Daten können in die USA übertragen werden. GitHub gibt an, nach dem EU-U.S. Data Privacy Framework zertifiziert zu sein. Mehr dazu steht in der <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzerklärung von GitHub</a> (englisch).</p>
<h2>Speicherung in deinem Browser</h2>
<p>Deine Karten speichert der Generator im lokalen Speicher deines Browsers (localStorage), damit du später daran weiterarbeiten kannst. Das ist für diese Funktion unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Weder die Karten noch eingelesene Dateien werden an mich oder an GitHub übertragen.</p>
<p>Die Karten bleiben gespeichert, bis du sie unter „Meine Karten“ löschst oder die Browserdaten entfernst. Wer dasselbe Benutzerkonto und denselben Browser verwendet, kann sie sehen.</p>
<h2>Digitale Karten für Kinder</h2>
<p>Eine digitale Karte, die du herunterlädst und weitergibst, merkt sich den Lernstand im Browser des Kindes oder in der Lernplattform, in der du sie bereitstellst. Ich erhalte davon nichts. Für den Einsatz in der Lernplattform gelten deren Datenschutzregeln.</p>
<h2>Links zu anderen Seiten</h2>
<p>Erst wenn du einen Link anklickst, verbindet sich dein Browser mit der anderen Seite. Dort gilt deren Datenschutzerklärung.</p>
<h2>Kontakt</h2>
<p>Wenn du mir schreibst oder mich anrufst, verarbeite ich deine Angaben, um dir zu antworten (Art. 6 Abs. 1 lit. f DSGVO). Ich lösche sie, sobald sie nicht mehr nötig sind und keine gesetzlichen Pflichten entgegenstehen.</p>
<h2>Deine Rechte</h2>
<p>Du hast das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung (Art. 15 bis 18 DSGVO). Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO). Für mich zuständig ist die Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen.</p>
<p><strong>Widerspruch:</strong> Einer Verarbeitung nach Art. 6 Abs. 1 lit. f DSGVO kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO).</p>`,
  );

/** Legt impressum.html und datenschutz.html neben die fertige Seite. */
export function rechtsseiten(wurzel: string): Plugin {
  return {
    name: 'rechtsseiten',
    apply: 'build',
    generateBundle() {
      const a = findeAngaben(wurzel, process.env.IMPRESSUM, process.env.GITHUB_ACTIONS === 'true');
      if (PLATZHALTER.test(JSON.stringify(a))) this.warn('Impressum und Datenschutz enthalten Platzhalter (impressum.json fehlt).');
      this.emitFile({ type: 'asset', fileName: 'impressum.html', source: impressum(a) });
      this.emitFile({ type: 'asset', fileName: 'datenschutz.html', source: datenschutz(a) });
    },
  };
}
