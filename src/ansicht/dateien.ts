import { saubererName } from '../kern/druck';

export function herunterladen(name: string, inhalt: string | Blob) {
  const url = URL.createObjectURL(inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const dateiname = (titel: string) => `${saubererName(titel)}.lernlandkarte.json`;
export const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;
