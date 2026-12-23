import { leseText, ohneAufzaehlung, Sammler, type ImportBereich } from './import-text';

export interface Tabellenergebnis {
  bereiche: ImportBereich[];
  hinweise: string[];
}

/** Meldung, die der Lehrkraft so angezeigt werden darf. */
export class Importfehler extends Error {}

const zelle = (w: unknown) => (w === null || w === undefined ? '' : String(w).replace(/\s+/g, ' ').trim());

function istKopfzeile(a: string, b: string): boolean {
  return (
    /^(bereich|bereiche|kompetenzbereich|lernbereich|thema)$/i.test(a) ||
    (a !== '' && /^(kompetenz|kompetenzen|ich[- ]kann([- ]s[aä]tze?)?|teilkompetenz|teilkompetenzen|lernziel|lernziele)$/i.test(b))
  );
}

/** Spalte A: Bereich, Spalte B: Kompetenz. */
export function leseZeilen(zeilen: unknown[][]): ImportBereich[] {
  let paare = zeilen.map((z) => [zelle(z[0]), zelle(z[1])] as const).filter(([a, b]) => a !== '' || b !== '');
  if (paare[0] && istKopfzeile(...paare[0])) paare = paare.slice(1);
  if (paare.length > 0 && paare.every(([, b]) => b === '')) return leseText(paare.map(([a]) => a).join('\n'));
  const sammler = new Sammler();
  for (const [a, b] of paare) {
    if (a !== '') sammler.bereich(a);
    const text = ohneAufzaehlung(b);
    if (text !== '') sammler.kompetenz(text);
  }
  return sammler.bereiche;
}

/** Deutsches Excel speichert CSV mit Semikolon und meist als Windows-1252. */
export function leseCsv(bytes: Uint8Array): string[][] {
  let text: string;
  try {
    text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  text = text.replace(/^\ufeff/, '');
  const angabe = /^sep=(.)\r?\n/i.exec(text);
  if (angabe) text = text.slice(angabe[0].length);
  const trenner = angabe?.[1] ?? findeTrenner(text);

  const zeilen: string[][] = [];
  let zeile: string[] = [];
  let feld = '';
  let inAnfuehrung = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inAnfuehrung) {
      if (c !== '"') feld += c;
      else if (text[i + 1] === '"') {
        feld += '"';
        i++;
      } else inAnfuehrung = false;
    } else if (c === '"' && feld === '') inAnfuehrung = true;
    else if (c === trenner) {
      zeile.push(feld);
      feld = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      zeilen.push([...zeile, feld]);
      zeile = [];
      feld = '';
    } else feld += c;
  }
  if (feld !== '' || zeile.length > 0) zeilen.push([...zeile, feld]);
  return zeilen;
}

/** Semikolon und Tabulator kommen in Sätzen kaum vor, das Komma schon: Es zählt nur, wenn die anderen fehlen. */
function findeTrenner(text: string): string {
  const ohneZitate = text.replace(/"(?:[^"]|"")*"/g, '');
  return [';', '\t'].find((t) => ohneZitate.includes(t)) ?? ',';
}

export async function leseTabellenDatei(datei: File): Promise<Tabellenergebnis> {
  const bytes = new Uint8Array(await datei.arrayBuffer());
  const hinweise: string[] = [];
  let zeilen: unknown[][];
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const { default: leseExcel } = await import('read-excel-file/universal-single-thread');
      const blaetter = await leseExcel(bytes.buffer);
      zeilen = (blaetter[0]?.data ?? []) as unknown[][];
      if (blaetter.length > 1) hinweise.push(`Gelesen wurde nur das erste Tabellenblatt „${blaetter[0]!.sheet}“.`);
    } catch {
      throw new Importfehler('Die Datei lässt sich nicht als Excel-Datei lesen. Öffne sie in Excel und speichere sie neu als .xlsx.');
    }
  } else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
    throw new Importfehler('Das ist eine ältere oder geschützte Excel-Datei. Speichere sie in Excel als „Excel-Arbeitsmappe (.xlsx)“ ohne Kennwort.');
  } else if (/\.(csv|txt|tsv)$/i.test(datei.name)) {
    zeilen = leseCsv(bytes);
  } else {
    throw new Importfehler('Dieses Dateiformat wird nicht unterstützt. Möglich sind .xlsx und .csv.');
  }
  const bereiche = leseZeilen(zeilen);
  if (bereiche.length === 0) throw new Importfehler('In der Datei stehen keine Kompetenzen. Spalte A ist der Bereich, Spalte B die Kompetenz.');
  return { bereiche, hinweise };
}
