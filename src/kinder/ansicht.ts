import type { Ablage } from './ablage';
import { ganzeKarte, mittig, verschiebe, zoome, zoomstufe, type Ausschnitt } from './ausschnitt';
import { lies, naechste, type Stufe } from './stand';

/** Ab so vielen Bildpunkten ist es ein Ziehen und kein Tippen mehr; Kinderfinger rutschen leicht. */
const ZIEHSCHWELLE = 12;
const KNOEPFE = [
  ['naeher', 'Größer', 'M4 12h16M12 4v16'],
  ['ferner', 'Kleiner', 'M4 12h16'],
  ['ganz', 'Ganze Karte', 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'],
] as const;

/** Macht aus dem Kartenbild in `wurzel` die antippbare Karte. Gibt eine Funktion zum Abbauen zurück. */
export function starte(wurzel: HTMLElement, ablage: Ablage) {
  const svg = wurzel.querySelector('svg')!;
  const objekte = Array.from(svg.querySelectorAll<SVGGElement>('[data-kompetenz]'));
  const kennung = (o: Element) => o.getAttribute('data-kompetenz')!;
  const saetze = new Map(objekte.map((o) => [o, o.getAttribute('aria-label') || '']));
  const stand = lies(ablage.lade(), objekte.map(kennung));

  function zeige(o: SVGGElement) {
    const stufe: Stufe | undefined = stand.get(kennung(o));
    if (stufe) o.setAttribute('data-stand', stufe);
    else o.removeAttribute('data-stand');
    o.setAttribute('aria-label', `${saetze.get(o)} ${(stufe && svg.getAttribute(`data-${stufe}`)) || 'Noch offen'}`);
  }
  objekte.forEach(zeige);

  const hinweis = document.createElement('p');
  hinweis.className = 'kinderhinweis';
  hinweis.setAttribute('role', 'status');
  wurzel.appendChild(hinweis);
  const melde = (text: string) => {
    if (hinweis.textContent !== text) hinweis.textContent = text;
  };
  const gespeichert = (ja: boolean) => melde(ja ? '' : 'Das wurde nicht gespeichert. Sag bitte deiner Lehrkraft Bescheid.');

  function schalte(o: SVGGElement) {
    const id = kennung(o);
    const neu = naechste(stand.get(id));
    if (neu) stand.set(id, neu);
    else stand.delete(id);
    zeige(o);
    gespeichert(ablage.sichere(stand, stand.size === objekte.length));
  }

  // Zoomen und Verschieben
  const [, , b, h] = svg.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
  const karte = { b, h };
  let fenster = { b: 1, h: 1 };
  let a: Ausschnitt = { x: 0, y: 0, b, h };
  const leiste = document.createElement('div');
  leiste.className = 'kinderknoepfe';
  const knoepfe = {} as Record<(typeof KNOEPFE)[number][0], HTMLButtonElement>;
  for (const [art, name, form] of KNOEPFE) {
    const k = document.createElement('button');
    k.type = 'button';
    k.setAttribute('aria-label', name);
    k.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${form}"/></svg>`;
    leiste.appendChild((knoepfe[art] = k));
  }
  wurzel.appendChild(leiste);

  function setze(neu: Ausschnitt) {
    a = neu;
    svg.setAttribute('viewBox', [a.x, a.y, a.b, a.h].map((w) => w.toFixed(3)).join(' '));
    const stufe = zoomstufe(a, karte, fenster);
    // aria-disabled statt disabled: Sonst verliert der Knopf beim letzten Druck den Tastaturfokus
    knoepfe.ferner.setAttribute('aria-disabled', String(stufe < 1.001));
    knoepfe.ganz.setAttribute('aria-disabled', String(stufe < 1.001));
    knoepfe.naeher.setAttribute('aria-disabled', String(stufe > 5.999));
  }
  function messe() {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const vorher = zoomstufe(a, karte, fenster);
    const mitte = { x: a.x + a.b / 2, y: a.y + a.h / 2 };
    const erstesMal = fenster.b === 1;
    fenster = { b: r.width, h: r.height };
    const ganz = ganzeKarte(karte, fenster);
    if (erstesMal || vorher < 1.001) return setze(ganz);
    const [nb, nh] = [ganz.b / vorher, ganz.h / vorher];
    setze(mittig({ x: mitte.x - nb / 2, y: mitte.y - nh / 2, b: nb, h: nh }, karte));
  }
  const imFenster = (x: number, y: number) => {
    const r = svg.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  const zoomeUm = (faktor: number, p = { x: fenster.b / 2, y: fenster.h / 2 }) => setze(zoome(a, faktor, p, karte, fenster));
  knoepfe.naeher.onclick = () => zoomeUm(1.5);
  knoepfe.ferner.onclick = () => zoomeUm(1 / 1.5);
  knoepfe.ganz.onclick = () => setze(ganzeKarte(karte, fenster));

  const finger = new Map<number, { x: number; y: number }>();
  let anfang = { x: 0, y: 0 };
  let gezogen = false;
  svg.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.isPrimary) {
      finger.clear();
      gezogen = false;
      anfang = { x: e.clientX, y: e.clientY };
    }
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size > 1) gezogen = true;
  });
  const bewegt = (e: PointerEvent) => {
    const vorher = finger.get(e.pointerId);
    if (!vorher || finger.size > 2) return;
    const jetzt = { x: e.clientX, y: e.clientY };
    if (finger.size === 1) {
      if (!gezogen) {
        if (Math.hypot(jetzt.x - anfang.x, jetzt.y - anfang.y) < ZIEHSCHWELLE) return;
        gezogen = true;
      } else setze(verschiebe(a, jetzt.x - vorher.x, jetzt.y - vorher.y, karte, fenster));
      finger.set(e.pointerId, jetzt);
      return;
    }
    const anderer = Array.from(finger).filter(([id]) => id !== e.pointerId)[0]![1];
    const abstand = (p: { x: number; y: number }) => Math.max(20, Math.hypot(p.x - anderer.x, p.y - anderer.y));
    const mitte = imFenster((jetzt.x + anderer.x) / 2, (jetzt.y + anderer.y) / 2);
    const gezoomt = zoome(a, abstand(jetzt) / abstand(vorher), mitte, karte, fenster);
    setze(verschiebe(gezoomt, (jetzt.x - vorher.x) / 2, (jetzt.y - vorher.y) / 2, karte, fenster));
    finger.set(e.pointerId, jetzt);
  };
  const losgelassen = (e: PointerEvent) => finger.delete(e.pointerId);
  // Am Fenster statt am Bild: Der Finger darf die Karte beim Ziehen verlassen.
  window.addEventListener('pointermove', bewegt);
  window.addEventListener('pointerup', losgelassen);
  window.addEventListener('pointercancel', losgelassen);

  svg.addEventListener('click', (e) => {
    const o = (e.target as Element).closest<SVGGElement>('[data-kompetenz]');
    if (o && !gezogen) schalte(o);
  });
  svg.addEventListener('keydown', (e) => {
    const o = (e.target as Element).closest<SVGGElement>('[data-kompetenz]');
    if (!o || e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    schalte(o);
  });
  svg.addEventListener('focusin', (e) => {
    // Beim Durchgehen mit der Tabulatortaste kommt das Objekt ins Bild, beim Tippen bleibt alles stehen
    if (finger.size) return;
    const [o, bild] = [(e.target as Element).getBoundingClientRect(), svg.getBoundingClientRect()];
    if (o.left >= bild.left && o.right <= bild.right && o.top >= bild.top && o.bottom <= bild.bottom) return;
    setze(verschiebe(a, bild.left + bild.width / 2 - (o.left + o.width / 2), bild.top + bild.height / 2 - (o.top + o.height / 2), karte, fenster));
  });
  svg.addEventListener('wheel', (e) => {
    const p = imFenster(e.clientX, e.clientY);
    const einheit = e.deltaMode === 1 ? 16 : 1;
    const neu = e.ctrlKey || e.metaKey
      ? zoome(a, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * einheit)) * 0.01), p, karte, fenster)
      : verschiebe(a, -e.deltaX * einheit, -e.deltaY * einheit, karte, fenster);
    // Am Rand der Karte rollt die umgebende Seite weiter
    if (e.ctrlKey || e.metaKey || neu.x !== a.x || neu.y !== a.y) e.preventDefault();
    setze(neu);
  }, { passive: false });
  window.addEventListener('resize', messe);
  messe();

  return {
    melde,
    gespeichert,
    beende() {
      window.removeEventListener('pointermove', bewegt);
      window.removeEventListener('pointerup', losgelassen);
      window.removeEventListener('pointercancel', losgelassen);
      window.removeEventListener('resize', messe);
    },
  };
}
