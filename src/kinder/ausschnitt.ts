/** Der sichtbare Teil der Karte. Karte und Ausschnitt in Millimetern, Fenster in Bildpunkten. */
export interface Masse {
  b: number;
  h: number;
}
export interface Ausschnitt extends Masse {
  x: number;
  y: number;
}
export const STAERKSTER_ZOOM = 6;

export const ganzeKarte = (karte: Masse, fenster: Masse): Ausschnitt => {
  const m = Math.max(karte.b / fenster.b, karte.h / fenster.h);
  return mittig({ x: 0, y: 0, b: fenster.b * m, h: fenster.h * m }, karte);
};

const achse = (start: number, laenge: number, karte: number) => (laenge >= karte ? (karte - laenge) / 2 : Math.min(Math.max(start, 0), karte - laenge));
/** Hält den Ausschnitt auf der Karte; was kleiner ist als das Fenster, steht in der Mitte. */
export const mittig = (a: Ausschnitt, karte: Masse): Ausschnitt => ({ ...a, x: achse(a.x, a.b, karte.b), y: achse(a.y, a.h, karte.h) });

export const zoomstufe = (a: Ausschnitt, karte: Masse, fenster: Masse) => ganzeKarte(karte, fenster).b / a.b;

/** Der Punkt der Karte unter p (Bildpunkte im Fenster) bleibt beim Zoomen an seiner Stelle. */
export function zoome(a: Ausschnitt, faktor: number, p: { x: number; y: number }, karte: Masse, fenster: Masse): Ausschnitt {
  const ganz = ganzeKarte(karte, fenster);
  const stufe = Math.min(STAERKSTER_ZOOM, Math.max(1, (ganz.b / a.b) * faktor));
  const b = ganz.b / stufe;
  const h = ganz.h / stufe;
  return mittig({ x: a.x + (p.x / fenster.b) * (a.b - b), y: a.y + (p.y / fenster.h) * (a.h - h), b, h }, karte);
}
export const verschiebe = (a: Ausschnitt, dx: number, dy: number, karte: Masse, fenster: Masse): Ausschnitt =>
  mittig({ ...a, x: a.x - (dx / fenster.b) * a.b, y: a.y - (dy / fenster.h) * a.h }, karte);
