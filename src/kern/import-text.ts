import { leseZeilen } from './import-tabelle';

export interface ImportBereich {
  name: string;
  kompetenzen: string[];
}

const ZEICHEN = /^[-–—•‣◦▪●·*]\s+|^[-–—•‣◦▪●·](?=\S)|^o\t\s*/u;
const NUMMER = /^(?:\d{1,3}[.)]|\d{1,2}(?:\.\d{1,2})+[.)]?|[a-zA-Z]\))\s+/u;

interface Zeile {
  text: string;
  bereich: boolean;
  aufzaehlung: 'zeichen' | 'nummer' | null;
}

export function ohneAufzaehlung(text: string): string {
  return text.trim().replace(ZEICHEN, '').replace(NUMMER, '').trim();
}

function leseZeile(roh: string): Zeile {
  const t = roh.trim();
  const aufzaehlung = ZEICHEN.test(t) ? 'zeichen' : NUMMER.test(t) ? 'nummer' : null;
  const ohne = ohneAufzaehlung(t);
  const bereich = ohne.startsWith('#') || ohne.endsWith(':');
  return { text: bereich ? ohne.replace(/^#+\s*/, '').replace(/\s*:$/, '') : ohne, bereich, aufzaehlung };
}

const istIchSatz = (z: Zeile) => /^ich\b/i.test(z.text);

/** Die erste Zeile eines Blocks ist der Bereich, außer sie ist erkennbar selbst eine Kompetenz. */
function beginntMitBereich(block: Zeile[]): boolean {
  const erste = block[0]!;
  if (erste.bereich) return true;
  if (istIchSatz(erste)) return false;
  const lauterPunkte = block.length > 1 && erste.aufzaehlung !== null && block.every((z) => z.aufzaehlung === erste.aufzaehlung);
  return !lauterPunkte;
}

export function leseText(eingabe: string): ImportBereich[] {
  const zeilen = eingabe
    .replace(/\r\n?|\u2028|\u2029|\u000b/g, '\n')
    .replace(/[\u200b\u200c\u200d\ufeff\u00ad]/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n');

  const spalten = zeilen.map((z) => z.replace(ZEICHEN, '').split('\t'));
  if (spalten.some((s) => s[0]!.trim() !== '' && (s[1] ?? '').trim() !== '')) return leseZeilen(spalten);

  const ergebnis = new Sammler();
  let block: Zeile[] = [];
  const schliesse = () => {
    if (block.length === 0) return;
    const kopf = beginntMitBereich(block);
    block.forEach((z, i) => {
      if (z.bereich || (i === 0 && kopf)) ergebnis.bereich(z.text);
      else ergebnis.kompetenz(z.text);
    });
    block = [];
  };
  for (const z of zeilen) {
    if (z.trim() === '') schliesse();
    else {
      const gelesen = leseZeile(z);
      if (gelesen.text !== '') block.push(gelesen);
    }
  }
  schliesse();
  return ergebnis.bereiche;
}

/** Sammelt Kompetenzen und führt gleichnamige Bereiche zusammen. */
export class Sammler {
  bereiche: ImportBereich[] = [];
  private aktuell: ImportBereich | null = null;

  bereich(name: string) {
    const sauber = name.replace(/\s+/g, ' ').trim();
    const schluessel = sauber.toLocaleLowerCase('de');
    this.aktuell = this.bereiche.find((b) => b.name.toLocaleLowerCase('de') === schluessel) ?? null;
    if (!this.aktuell) {
      this.aktuell = { name: sauber, kompetenzen: [] };
      this.bereiche.push(this.aktuell);
    }
  }
  kompetenz(text: string) {
    if (!this.aktuell) this.bereich('');
    this.aktuell!.kompetenzen.push(text.replace(/\s+/g, ' ').trim());
  }
}
