export const SCHRIFTEN = [
  { id: 'gruschudru', name: 'Gruschudru Basic', familie: "'Gruschudru Basic', 'Andika', sans-serif" },
  { id: 'andika', name: 'Andika', familie: "'Andika', sans-serif" },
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
