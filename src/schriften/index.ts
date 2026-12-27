export interface Schrift {
  /** Steht in den Kartendateien und heißt wie die Datei in druck/ */
  id: string;
  name: string;
  /** Name in stil.css */
  css: string;
  /** Webschrift in diesem Ordner, ohne Endung */
  datei: string;
  /** Angabe für font-family; seltene Zeichen kommen aus Andika */
  familie: string;
}
const schrift = (id: string, name: string, datei: string, css = name): Schrift => ({ id, name, css, datei, familie: css === 'Andika' ? "'Andika', sans-serif" : `'${css}', 'Andika', sans-serif` });
export const SCHRIFTEN: Schrift[] = [
  schrift('gruschudru', 'Gruschudru Basic', 'gruschudru-basic-400'),
  schrift('andika', 'Andika', 'andika-latin-400-normal'),
  schrift('grundschrift', 'Grundschrift (Playwrite)', 'grundschrift-400', 'Playwrite DE Grund'),
  schrift('abeezee', 'ABeeZee', 'abeezee-400'),
  schrift('patrick-hand', 'Patrick Hand', 'patrick-hand-400'),
  schrift('atkinson', 'Atkinson Hyperlegible', 'atkinson-400'),
  schrift('fredoka', 'Fredoka', 'fredoka-500'),
  schrift('grandstander', 'Grandstander', 'grandstander-500'),
];
export const familie = (id: string) => (SCHRIFTEN.find((s) => s.id === id) ?? SCHRIFTEN[0]!).familie;

let kontext: CanvasRenderingContext2D | null = null;
/** Misst die Breite bei Schriftgröße 1. Die Schriften müssen schon geladen sein. */
export function messenMit(id: string) {
  const schrift = `100px ${familie(id)}`;
  return (text: string) => {
    kontext ??= document.createElement('canvas').getContext('2d')!;
    kontext.font = schrift;
    return kontext.measureText(text).width / 100;
  };
}
export const schriftenLaden = () =>
  Promise.all(SCHRIFTEN.map((s) => document.fonts.load(`20px ${s.familie}`, 'Aaäß'))).catch(() => undefined);
