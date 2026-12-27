<script lang="ts">
  import { tick } from 'svelte';
  import { begrenze, klemme, verschiebeWegpunkt } from '../kern/bearbeiten';
  import { LEGENDENHOEHE, MARKE, OBJEKT, SCHILD, SEITENRAND, flaeche, namensplatz, pfad, titelkasten } from '../kern/geometrie';
  import { OBJEKTVARIANTEN } from '../kern/layout';
  import { loescheBereich, loescheTeil, schluesselVon, type Teilart } from '../kern/loeschen';
  import type { Karte, Layout, Punkt } from '../kern/modell';
  import { dekoelement, szenario, type Dekoelement } from '../szenarien';
  import Grafik from './Grafik.svelte';
  import Kartenbild from './Kartenbild.svelte';
  import { farbstil, paletteVon } from './stil';

  let {
    karte = $bindable(), zieht = $bindable(false), mindestschrift, neuAnordnen, andereAnordnung, melde,
  }: {
    karte: Karte;
    /** true, solange die Maus etwas bewegt */
    zieht?: boolean;
    mindestschrift: number;
    neuAnordnen: () => void;
    /** Verteilt die Bereiche anders, beim gewählten Wegverlauf */
    andereAnordnung: () => void;
    melde: (text: string) => void;
  } = $props();

  type Art = Teilart;
  interface Auswahl {
    art: Art;
    id: string;
  }
  interface Zug {
    x: number;
    y: number;
    bewegt: boolean;
    folge: (p: Punkt, e: PointerEvent) => void;
    /** Neue Dekoration, die außerhalb der Karte losgelassen wird, verschwindet wieder. */
    neu?: number;
  }

  const layout = $derived(karte.layout as Layout);
  const f = $derived(flaeche(layout.ausrichtung));
  const s = $derived(layout.massstab);
  const sz = $derived(szenario(karte.szenario.id));
  const palette = $derived(paletteVon(karte));
  const dekostil = $derived(farbstil(palette, palette.akzente[0]!.farbe, sz));

  let svg = $state<SVGSVGElement>();
  let fenster = $state<HTMLDivElement>();
  let auswahl = $state<Auswahl | null>(null);
  let textfeld = $state<Auswahl | null>(null);
  let zug: Zug | null = null;
  let letzterTipp = { schluessel: '', zeit: 0 };
  let zoom = $state(1);
  let breite = $state(800);
  let hoehe = $state(600);
  const passend = $derived(Math.max(200, Math.min(breite - 4, ((hoehe - 4) * f.b) / f.h)));

  // Rückgängig kann das ausgewählte Teil entfernt haben
  const gewaehlt = $derived(auswahl && gibtEs(auswahl) ? auswahl : null);
  function gibtEs({ art, id }: Auswahl): boolean {
    const schluessel = schluesselVon(art, id);
    if (schluessel && karte.ausgeblendet.includes(schluessel)) return false;
    if (art === 'legende') return karte.legende.an;
    if (art === 'name') return karte.druck.namensfeld;
    if (art === 'stich') return !!layout.objekte[id];
    if (art === 'objekt') return !!layout.objekte[id];
    if (art === 'schild') return !!layout.schilder[id];
    if (art === 'weg') return layout.wege.some((w) => w.id === id);
    if (art === 'deko') return !!karte.deko[Number(id)];
    return true;
  }
  const deko = $derived(gewaehlt?.art === 'deko' ? karte.deko[Number(gewaehlt.id)]! : null);
  const gewaehlterWeg = $derived(gewaehlt?.art === 'weg' ? layout.wege.find((w) => w.id === gewaehlt.id)! : null);

  const mm = (e: { clientX: number; clientY: number }): Punkt => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  const ort = ({ art, id }: Auswahl): Punkt | null =>
    art === 'objekt' ? layout.objekte[id]! : art === 'schild' ? layout.schilder[id]! : art === 'marke' ? layout[id as 'start' | 'ziel'] : art === 'deko' ? karte.deko[Number(id)]! :
    art === 'titel' ? titelkasten(f, karte.druck.namensfeld) : art === 'name' ? namensplatz(f) : art === 'legende' ? { x: f.b / 2, y: f.h - SEITENRAND / 2 - LEGENDENHOEHE / 2 } : null;

  function mass({ art, id }: Auswahl): { b: number; h: number } | null {
    if (art === 'titel') return { b: titelkasten(f, karte.druck.namensfeld).b, h: 20 };
    if (art === 'name') return namensplatz(f);
    if (art === 'legende') return { b: f.b * 0.75, h: 11 };
    const m = { objekt: OBJEKT, schild: SCHILD, marke: MARKE }[art as 'objekt'];
    if (m) return { b: m.b * s, h: m.h * s };
    if (art !== 'deko') return null;
    const d = karte.deko[Number(id)]!;
    const g = dekoelement(d.asset)?.element.grafik;
    const k = (OBJEKT.b / 100) * s * d.skalierung;
    return g ? { b: g.b * k, h: g.h * k } : null;
  }

  const strich = $derived(0.7 / Math.sqrt(zoom));
  const rahmen = $derived.by(() => {
    const p = gewaehlt && ort(gewaehlt);
    const m = gewaehlt && mass(gewaehlt);
    return p && m ? { x: p.x, y: p.y, b: m.b / 2 + 1.2, h: m.h / 2 + 1.2 } : null;
  });

  function bewege(was: Auswahl, ziel: Punkt, ausgang: Layout) {
    const p = begrenze(ziel, layout.ausrichtung);
    if (was.art === 'deko') return void Object.assign(karte.deko[Number(was.id)]!, p);
    if (was.art === 'marke') {
      // Start und Ziel ziehen das Wegende mit
      const start = was.id === 'start';
      const haupt = ausgang.wege.find((w) => w.id === 'haupt')!.punkte;
      const ende = start ? haupt[0]! : haupt.at(-1)!;
      const alt = ausgang[was.id as 'start' | 'ziel'];
      return verschiebeWegpunkt(layout, ausgang, 'haupt', start ? 0 : haupt.length - 1, { x: ende.x + p.x - alt.x, y: ende.y + p.y - alt.y });
    }
    const liste = was.art === 'objekt' ? layout.objekte : was.art === 'schild' ? layout.schilder : null;
    if (!liste?.[was.id]) return;
    Object.assign(liste[was.id]!, p);
    layout.vonHand = true;
  }

  function beginne(e: PointerEvent, folge: Zug['folge'], neu?: number) {
    zug = { x: e.clientX, y: e.clientY, bewegt: false, folge, neu };
  }
  function zieheTeil(e: PointerEvent, was: Auswahl, neu?: number) {
    const von = ort(was);
    if (!von) return;
    const griff = mm(e);
    // Neues aus der Leiste sitzt genau unter der Maus, auch wenn sie noch neben der Karte ist
    const versatz = neu === undefined ? { x: von.x - griff.x, y: von.y - griff.y } : { x: 0, y: 0 };
    const ausgang = $state.snapshot(layout) as Layout;
    beginne(e, (p) => bewege(was, { x: p.x + versatz.x, y: p.y + versatz.y }, ausgang), neu);
  }

  function druecke(e: PointerEvent) {
    if (e.button !== 0 || !svg) return;
    const ziel = e.target as Element;
    const griff = ziel.closest<SVGElement>('[data-griff]')?.dataset.griff;
    if (griff && deko) {
      const d = deko;
      const p = mm(e);
      if (griff === 'groesse') {
        const start = { weite: Math.hypot(p.x - d.x, p.y - d.y) || 1, skalierung: d.skalierung };
        beginne(e, (q) => (d.skalierung = klemme((start.skalierung * Math.hypot(q.x - d.x, q.y - d.y)) / start.weite, 0.3, 4)));
      } else
        beginne(e, (q, ev) => {
          const grad = (Math.atan2(q.y - d.y, q.x - d.x) * 180) / Math.PI + 90;
          // Nahe an geraden Winkeln einrasten; mit der Umschalttaste frei
          const gerade = Math.round(grad / 45) * 45;
          d.drehung = Math.round((!ev.shiftKey && Math.abs(grad - gerade) < 5 ? gerade : grad) + 360) % 360;
        });
      return;
    }
    if (griff && gewaehlterWeg) {
      const ausgang = $state.snapshot(layout) as Layout;
      const { id } = gewaehlterWeg;
      return beginne(e, (p) => verschiebeWegpunkt(layout, ausgang, id, Number(griff), p));
    }
    const teil = ziel.closest<SVGElement>('[data-art]');
    if (teil) {
      auswahl = { art: teil.dataset.art as Art, id: teil.dataset.id! };
      zieheTeil(e, auswahl);
      // Titel und Wege lassen sich nicht als Ganzes ziehen, sollen aber auf Doppelklick reagieren
      zug ??= { x: e.clientX, y: e.clientY, bewegt: false, folge: () => {} };
      return;
    }
    auswahl = null;
    const halt = { links: fenster!.scrollLeft, oben: fenster!.scrollTop, x: e.clientX, y: e.clientY };
    beginne(e, (_, ev) => fenster!.scrollTo(halt.links - ev.clientX + halt.x, halt.oben - ev.clientY + halt.y));
  }
  function bewegeMaus(e: PointerEvent) {
    if (!zug || !svg) return;
    if (!zug.bewegt && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 4) return;
    zug.bewegt = true;
    zieht = true;
    zug.folge(mm(e), e);
  }
  function lasseLos(e: PointerEvent) {
    if (!zug) return;
    const { bewegt, neu } = zug;
    zug = null;
    zieht = false;
    if (neu !== undefined && bewegt && !ueberKarte(e)) {
      karte.deko.splice(neu, 1);
      auswahl = null;
      return;
    }
    if (bewegt || !gewaehlt || e.type === 'pointercancel') return;
    const schluessel = `${gewaehlt.art}/${gewaehlt.id}`;
    if (letzterTipp.schluessel === schluessel && e.timeStamp - letzterTipp.zeit < 450) schreibe(gewaehlt);
    letzterTipp = { schluessel, zeit: e.timeStamp };
  }
  const ueberKarte = (e: PointerEvent) => {
    const r = fenster!.getBoundingClientRect();
    return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
  };

  // ---------------------------------------------------------------- Dekoration
  function neueDeko(d: Dekoelement, p: Punkt): number {
    karte.deko.push({ asset: d.asset, ...begrenze(p, layout.ausrichtung), skalierung: 1, drehung: 0, gespiegelt: false });
    const index = karte.deko.length - 1;
    auswahl = { art: 'deko', id: String(index) };
    return index;
  }
  let ausLeiste: { element: Dekoelement; x: number; y: number } | null = null;
  let ebenGezogen = false;
  function leisteDruecken(e: PointerEvent, element: Dekoelement) {
    if (e.button !== 0) return;
    ausLeiste = { element, x: e.clientX, y: e.clientY };
    ebenGezogen = false;
  }
  function leisteBewegen(e: PointerEvent) {
    if (!ausLeiste) return;
    if (Math.hypot(e.clientX - ausLeiste.x, e.clientY - ausLeiste.y) < 5 || !ueberKarte(e)) return;
    const index = neueDeko(ausLeiste.element, mm(e));
    zieheTeil(e, auswahl!, index);
    zug!.bewegt = true;
    ausLeiste = null;
    ebenGezogen = true;
  }
  function leisteKlick(d: Dekoelement) {
    if (ebenGezogen) return void (ebenGezogen = false);
    const r = fenster!.getBoundingClientRect();
    const mitte = mm({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    // Mehrmals geklickt: nicht genau übereinander legen
    const n = karte.deko.length % 6;
    neueDeko(d, { x: mitte.x + n * 7 - 18, y: mitte.y + n * 5 - 12 });
  }
  function loesche() {
    if (!gewaehlt) return;
    const { art, id } = gewaehlt;
    auswahl = null;
    // Sonst bliebe der Fokus auf einem Teil, das es nicht mehr gibt oder das nachgerückt ist
    fenster?.focus({ preventScroll: true });
    loescheTeil(karte, art, id);
    if (art === 'objekt') melde('Die Kompetenz ist aus der Liste gelöscht. „Rückgängig“ oben holt sie zurück.');
  }
  function loescheGanz(id: string) {
    const name = bereich(id)?.name;
    auswahl = null;
    fenster?.focus({ preventScroll: true });
    loescheBereich(karte, id);
    melde(`Der Bereich „${name}“ ist mit allen Kompetenzen gelöscht. „Rückgängig“ oben holt ihn zurück.`);
  }
  function nameVon(schluessel: string): string {
    const [art, id] = schluessel.split('-') as [string, string?];
    if (!id) return { titel: 'Titel', start: 'Anfang des Weges', ziel: 'Ende des Weges' }[art] ?? art;
    if (art === 'stich') return `Stichweg zu „${kompetenz(id)?.text}“`;
    if (id === 'haupt') return 'Hauptweg';
    return `${art === 'weg' ? 'Weg' : 'Schild'} „${bereich(id)?.name}“`;
  }
  const verborgen = $derived([
    ...karte.ausgeblendet.map((x) => ({ name: nameVon(x), zeige: () => (karte.ausgeblendet = karte.ausgeblendet.filter((y) => y !== x)) })),
    ...(karte.legende.an ? [] : [{ name: 'Legende', zeige: () => (karte.legende.an = true) }]),
  ]);
  function verdoppele() {
    if (!deko) return;
    const kopie = $state.snapshot(deko);
    karte.deko.push({ ...kopie, ...begrenze({ x: kopie.x + 10, y: kopie.y + 6 }, layout.ausrichtung) });
    auswahl = { art: 'deko', id: String(karte.deko.length - 1) };
  }
  function nachVorne() {
    if (!deko) return;
    karte.deko.push(...karte.deko.splice(Number(gewaehlt!.id), 1));
    auswahl = { art: 'deko', id: String(karte.deko.length - 1) };
  }

  function andereForm() {
    const platz = layout.objekte[gewaehlt!.id]!;
    platz.variante = (platz.variante + 1) % OBJEKTVARIANTEN;
  }

  // ---------------------------------------------------------------- Texte
  const kompetenz = (id: string) => karte.bereiche.flatMap((b) => b.kompetenzen).find((k) => k.id === id);
  const bereich = (id: string) => karte.bereiche.find((b) => b.id === id);
  function lies({ art, id }: Auswahl): string {
    if (art === 'objekt') return kompetenz(id)?.text ?? '';
    if (art === 'schild') return bereich(id)?.name ?? '';
    return art === 'marke' ? karte.beschriftung[id as 'start' | 'ziel'] : karte.meta.titel;
  }
  function setze({ art, id }: Auswahl, roh: string) {
    const wert = roh.replace(/\s*\n\s*/g, ' ');
    if (art === 'objekt') kompetenz(id)!.text = wert;
    else if (art === 'schild') bereich(id)!.name = wert;
    else if (art === 'marke') karte.beschriftung[id as 'start' | 'ziel'] = wert;
    else karte.meta.titel = wert;
  }
  const hatText = (a: Auswahl) => ['objekt', 'schild', 'marke', 'titel'].includes(a.art);
  let vorherigerText = '';
  async function schreibe(a: Auswahl) {
    if (!hatText(a)) return;
    vorherigerText = lies(a);
    textfeld = { ...a };
    await tick();
    const feld = document.getElementById('kartentext') as HTMLTextAreaElement | null;
    feld?.focus();
    feld?.select();
  }
  function texttaste(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') setze(textfeld!, vorherigerText);
    if (e.key !== 'Escape' && e.key !== 'Enter') return;
    e.preventDefault();
    textfeld = null;
  }
  const textkasten = $derived.by(() => {
    if (!textfeld || !gibtEs(textfeld)) return null;
    const p = ort(textfeld);
    const m = mass(textfeld);
    if (!p || !m) return null;
    return { links: ((p.x - m.b / 2) / f.b) * 100, oben: ((p.y - m.h / 2) / f.h) * 100, b: (m.b / f.b) * 100, h: (m.h / f.h) * 100 };
  });

  // ---------------------------------------------------------------- Tastatur und Zoom
  function taste(e: KeyboardEvent) {
    if (!gewaehlt || textfeld) return;
    const weite = e.shiftKey ? 5 : 1;
    const richtung = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const p = ort(gewaehlt);
    if (richtung && p) bewege(gewaehlt, { x: p.x + richtung[0]! * weite, y: p.y + richtung[1]! * weite }, $state.snapshot(layout) as Layout);
    else if (e.key === 'Delete' || e.key === 'Backspace') loesche();
    else if (e.key === 'Enter' && hatText(gewaehlt)) schreibe(gewaehlt);
    else if (e.key === 'Escape') auswahl = null;
    else return;
    e.preventDefault();
  }
  function fokussiert(e: FocusEvent) {
    const teil = (e.target as Element).closest<SVGElement>('[data-art]');
    if (teil && !zug) auswahl = { art: teil.dataset.art as Art, id: teil.dataset.id! };
  }
  /** Vergrößert um eine Stelle herum, die dabei unter der Maus stehen bleibt. */
  async function zoome(faktor: number, bei?: { clientX: number; clientY: number }) {
    const r = fenster!.getBoundingClientRect();
    const stelle = bei ?? { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    const vorher = mm(stelle);
    zoom = klemme(zoom * faktor, 1, 6);
    await tick();
    const m = svg!.getScreenCTM()!;
    const nachher = new DOMPoint(vorher.x, vorher.y).matrixTransform(m);
    fenster!.scrollBy(nachher.x - stelle.clientX, nachher.y - stelle.clientY);
  }
  function rad(e: WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoome(Math.exp(-e.deltaY / 400), e);
  }

  // ---------------------------------------------------------------- Rückfrage
  let dialog = $state<HTMLDialogElement>();
  let danach: () => void = () => {};
  let abgebrochen: () => void = () => {};
  function frage(ja: () => void, nein: () => void = () => {}) {
    if (!layout.vonHand) return ja();
    danach = ja;
    abgebrochen = nein;
    dialog!.returnValue = '';
    dialog!.showModal();
  }
  function beantwortet() {
    if (dialog!.returnValue === 'ja') danach();
    else abgebrochen();
  }
  function ordneNeu() {
    frage(() => {
      auswahl = null;
      neuAnordnen();
      melde('Die Karte ist neu angeordnet.');
    });
  }
  function mische() {
    frage(() => {
      auswahl = null;
      andereAnordnung();
    });
  }
  function drehePapier(e: Event & { currentTarget: HTMLSelectElement }) {
    const feld = e.currentTarget;
    const ziel = feld.value as 'quer' | 'hoch';
    frage(
      () => {
        auswahl = null;
        zoom = 1;
        karte.papier.ausrichtung = ziel;
      },
      () => (feld.value = karte.papier.ausrichtung),
    );
  }
</script>

<svelte:window
  onpointermove={(e) => { leisteBewegen(e); bewegeMaus(e); }}
  onpointerup={(e) => { ausLeiste = null; lasseLos(e); }}
  onpointercancel={(e) => { ausLeiste = null; lasseLos(e); }}
/>

{#snippet ebene()}
  {#if gewaehlterWeg}
    <path d={pfad(gewaehlterWeg.punkte)} fill="none" stroke="#1f6fb2" stroke-width={strich * 1.4} pointer-events="none" />
    {#each gewaehlterWeg.punkte as p, i}
      <circle data-griff={i} class="griff" cx={p.x} cy={p.y} r={3 / Math.sqrt(zoom)} fill="#fff" stroke="#1f6fb2" stroke-width={strich * 1.6} />
    {/each}
  {:else if rahmen}
      <g transform="translate({rahmen.x} {rahmen.y}) rotate({deko?.drehung ?? 0})" stroke="#1f6fb2" stroke-width={strich * 1.6}>
        <rect x={-rahmen.b} y={-rahmen.h} width={2 * rahmen.b} height={2 * rahmen.h} fill="none" stroke-dasharray="{strich * 4} {strich * 3}" pointer-events="none" />
        {#if deko}
          <path d="M0 {-rahmen.h}V{-rahmen.h - 6}" fill="none" />
          <circle data-griff="drehen" class="griff" cx="0" cy={-rahmen.h - 7.5} r="2.6" fill="#fff"><title>Drehen</title></circle>
          <rect data-griff="groesse" class="griff ecke" x={rahmen.b - 2.3} y={rahmen.h - 2.3} width="4.6" height="4.6" fill="#fff"><title>Größe ändern</title></rect>
        {/if}
      </g>
  {/if}
{/snippet}

<div class="editor">
  <div class="arbeitsflaeche">
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class={['kartenfenster', { gross: zoom > 1 }]}
      role="application"
      tabindex="-1"
      aria-label="Karte bearbeiten"
      bind:this={fenster}
      bind:clientWidth={breite}
      bind:clientHeight={hoehe}
      onpointerdown={druecke}
      onkeydown={taste}
      onfocusin={fokussiert}
      onwheel={rad}
    >
      <div class="kartenblatt" style:width="{passend * zoom}px">
        <Kartenbild {karte} {layout} {mindestschrift} bearbeitbar bind:svg {ebene} />
        {#if textfeld && textkasten}
          <textarea
            id="kartentext"
            aria-label="Text auf der Karte"
            value={lies(textfeld)}
            oninput={(e) => setze(textfeld!, e.currentTarget.value)}
            onkeydown={texttaste}
            onpointerdown={(e) => e.stopPropagation()}
            onblur={() => (textfeld = null)}
            style:left="{textkasten.links}%"
            style:top="{textkasten.oben}%"
            style:width="{textkasten.b}%"
            style:height="{textkasten.h}%"></textarea>
        {/if}
      </div>
    </div>
    <div class="knopfreihe zoomleiste">
      <button class="klein" onclick={() => zoome(1 / 1.3)} disabled={zoom <= 1} aria-label="Verkleinern">−</button>
      <button class="klein" onclick={() => zoome(1.3)} disabled={zoom >= 6} aria-label="Vergrößern">+</button>
      <button class="klein" onclick={() => (zoom = 1)} disabled={zoom === 1}>Ganze Karte</button>
      <button class="klein" onclick={mische}>Andere Anordnung</button>
      <button class="klein" onclick={ordneNeu} disabled={!layout.vonHand}>Neu anordnen</button>
      <label>Ausrichtung
        <select value={karte.papier.ausrichtung} onchange={drehePapier}><option value="quer">Querformat</option><option value="hoch">Hochformat</option></select>
      </label>
    </div>
  </div>

  <aside>
    <section class="auswahl" aria-live="polite">
      {#if !gewaehlt}
        <h2>Karte bearbeiten</h2>
        <p>Klicke etwas an und zieh es an eine andere Stelle. Ein Doppelklick öffnet den Text, die Taste Entf löscht.</p>
        {#if verborgen.length}
          <h3>Von der Karte genommen</h3>
          <ul class="verborgen">
            {#each verborgen as v}<li><span>{v.name}</span><button class="klein" onclick={v.zeige} aria-label="{v.name} wieder anzeigen">Anzeigen</button></li>{/each}
          </ul>
        {/if}
      {:else if gewaehlt.art === 'objekt'}
        <h2>Kompetenz</h2>
        <button onclick={() => schreibe(gewaehlt)}>Text ändern</button>
        <button onclick={andereForm}>Andere Form</button>
      {:else if gewaehlt.art === 'weg'}
        <h2>{gewaehlt.id === 'haupt' ? 'Hauptweg' : `Weg „${bereich(gewaehlt.id)?.name}“`}</h2>
        <p>Zieh an den Punkten, um den Weg zu verbiegen.</p>
      {:else if deko}
        <h2>{dekoelement(deko.asset)?.element.name}</h2>
        <label>Größe <input type="range" min="0.3" max="4" step="0.05" bind:value={deko.skalierung} /></label>
        <label>Drehung <input type="range" min="0" max="359" step="1" bind:value={deko.drehung} /></label>
        <button onclick={() => (deko.gespiegelt = !deko.gespiegelt)}>Spiegeln</button>
        <button onclick={verdoppele}>Verdoppeln</button>
        <button onclick={nachVorne}>Nach vorne</button>
      {:else if gewaehlt.art === 'legende'}
        <h2>Legende</h2>
        <p>Die Texte änderst du unter „Aussehen“.</p>
      {:else if gewaehlt.art === 'name'}
        <h2>Namensfeld</h2>
        <p>Hier schreibt das Kind seinen Namen auf.</p>
      {:else if gewaehlt.art === 'stich'}
        <h2>Stichweg</h2>
        <p>Er verbindet {szenario(karte.szenario.id).objektname} mit dem Weg und wandert beim Verschieben mit.</p>
      {:else}
        <h2>{gewaehlt.art === 'schild' ? 'Schild' : gewaehlt.art === 'titel' ? 'Titel' : gewaehlt.id === 'start' ? 'Anfang des Weges' : 'Ende des Weges'}</h2>
        <button onclick={() => schreibe(gewaehlt)}>Text ändern</button>
      {/if}
      {#if gewaehlt}
        <button onclick={loesche}>Löschen</button>
        {#if gewaehlt.art === 'schild' || (gewaehlt.art === 'weg' && gewaehlt.id !== 'haupt')}
          <button onclick={() => loescheGanz(gewaehlt.id)}>Ganzen Bereich löschen</button>
        {/if}
      {/if}
    </section>
    <section>
      <h2>Dekoration</h2>
      {#if sz.deko.length}
        <p>Zieh ein Bild auf die Karte.</p>
        <div class="fundus">
          {#each sz.deko as d (d.asset)}
            <button title={d.name} aria-label="{d.name} hinzufügen" onpointerdown={(e) => leisteDruecken(e, d)} onclick={() => leisteKlick(d)}>
              <svg viewBox="-2 -2 {d.grafik.b + 4} {d.grafik.h + 4}" aria-hidden="true"><Grafik grafik={d.grafik} x={d.grafik.b / 2} y={d.grafik.h / 2} breite={d.grafik.b} stil={dekostil} /></svg>
            </button>
          {/each}
        </div>
      {:else}
        <p>Für diese Landschaft gibt es noch keine Dekoration.</p>
      {/if}
    </section>
  </aside>
</div>

<dialog bind:this={dialog} onclose={beantwortet}>
  <form method="dialog">
    <h2>Karte neu anordnen?</h2>
    <p>Häuser, Schilder und Wege kommen an ihre automatischen Plätze. Was du verschoben hast, geht dabei verloren. Texte und Dekoration bleiben.</p>
    <div class="knopfreihe">
      <button class="haupt" value="ja">Neu anordnen</button>
      <button value="">Abbrechen</button>
    </div>
  </form>
</dialog>
