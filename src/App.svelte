<script lang="ts">
  import { untrack } from 'svelte';
  import { begrenze, passeLayoutAn, zuordnung } from './kern/bearbeiten';
  import { leseDatei, schreibeDatei } from './kern/datei';
  import { andereAnordnung, berechneLayout } from './kern/layout';
  import { PAPIERFORMATE, anzahlKompetenzen, neueKarte, type Bereich, type Karte, type Layout } from './kern/modell';
  import { Kartenspeicher } from './kern/speicher';
  import { DRUCKFAKTOR, KLEINSTE_SCHRIFT, empfohlenesFormat, setzeTexte } from './kern/textsatz';
  import { OBJEKT, type Kasten } from './kern/geometrie';
  import { bereinigeAusgeblendet } from './kern/loeschen';
  import { Verlauf } from './kern/verlauf';
  import { messenMit, schriftenLaden } from './schriften';
  import { ladeTrennung } from './kern/trennung';
  import { dekoelement, szenario } from './szenarien';
  import { dateiname, herunterladen } from './ansicht/dateien';
  import Aussehen from './ansicht/Aussehen.svelte';
  import Digital from './ansicht/Digital.svelte';
  import Druck from './ansicht/Druck.svelte';
  import Grunddaten from './ansicht/Grunddaten.svelte';
  import Kartenbild from './ansicht/Kartenbild.svelte';
  import Karteneditor from './ansicht/Karteneditor.svelte';
  import Kompetenzen from './ansicht/Kompetenzen.svelte';
  import MeineKarten from './ansicht/MeineKarten.svelte';

  const SCHRITTE = ['Grunddaten', 'Kompetenzen', 'Aussehen', 'Karte', 'Drucken', 'Digital'] as const;

  function browserspeicher(): Storage | null {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
  const speicher = new Kartenspeicher(browserspeicher());

  let karten = $state(speicher.liste());
  let id = $state<string | null>(null);
  let karte = $state<Karte>(neueKarte());
  let schritt = $state(0);
  /** Eingefügte, noch nicht übernommene Liste; übersteht den Wechsel zwischen den Schritten */
  let entwurf = $state('');
  let speicherfehler = $state(false);
  let schriftenBereit = $state(false);
  let meldung = $state<{ text: string; rueckgaengig?: () => void } | null>(null);
  let gespeichert = '';
  let uhr: ReturnType<typeof setTimeout> | undefined;

  Promise.all([schriftenLaden(), ladeTrennung().catch(() => undefined)]).then(() => (schriftenBereit = true));

  let meldungsuhr: ReturnType<typeof setTimeout> | undefined;
  function melde(text: string, rueckgaengig?: () => void) {
    clearTimeout(meldungsuhr);
    meldung = { text, rueckgaengig };
    meldungsuhr = setTimeout(() => (meldung = null), rueckgaengig ? 20_000 : 7_000);
  }
  function geheZu(i: number) {
    schritt = i;
    meldung = null;
    scrollTo(0, 0);
  }

  function oeffne(neueId: string, k: Karte, beiSchritt: number) {
    id = neueId;
    karte = k;
    gespeichert = JSON.stringify(k);
    merkeAnordnung(k);
    verlauf = new Verlauf(gespeichert);
    zeigeVerlauf();
    entwurf = '';
    geheZu(beiSchritt);
  }
  function zurListe() {
    sichereJetzt();
    id = null;
    karten = speicher.liste();
  }
  function sichereJetzt() {
    clearTimeout(uhr);
    if (!id) return;
    const inhalt = JSON.stringify(karte);
    verlauf.merke(inhalt);
    zeigeVerlauf();
    if (inhalt === gespeichert) return;
    speicherfehler = !speicher.speichere(id, $state.snapshot(karte) as Karte);
    if (!speicherfehler) gespeichert = inhalt;
  }

  // Angeordnet wird nur, wenn sich Aufbau oder Fläche ändern, nicht bei Textänderungen.
  const merkmal = (k: Karte) => JSON.stringify([k.papier.ausrichtung, k.legende.an, k.weg.verlauf, k.bereiche.map((b) => [b.id, ...b.kompetenzen.map((x) => x.id)])]);
  let anordnung = '';
  let angeordneterVerlauf: Karte['weg']['verlauf'] = 'mitte';
  /** Aufbau, zu dem das aktuelle Layout gehört */
  let angeordnet = new Map<string, string>();
  function merkeAnordnung(k: Karte) {
    anordnung = k.layout || k.bereiche.length === 0 ? merkmal(k) : '';
    angeordnet = zuordnung(k.bereiche);
    angeordneterVerlauf = k.weg.verlauf;
  }
  const anordnungsangaben = () => ({ ausrichtung: karte.papier.ausrichtung, legende: karte.legende.an, ...karte.weg });
  const ordneAn = () => berechneLayout($state.snapshot(karte.bereiche) as Bereich[], anordnungsangaben());
  /** Die letzten Anordnungen, damit „Andere Anordnung“ nicht gleich wieder dieselbe zeigt */
  let gezeigt: Layout[] = [];
  function mische() {
    gezeigt = [...gezeigt.slice(-2), $state.snapshot(karte.layout) as Layout];
    const { mischung, layout } = andereAnordnung($state.snapshot(karte.bereiche) as Bereich[], anordnungsangaben(), gezeigt);
    karte.weg.mischung = mischung;
    karte.layout = layout;
  }
  function dekokaesten(): Kasten[] {
    return karte.deko.flatMap((d) => {
      const g = dekoelement(d.asset)?.element.grafik;
      const m = (OBJEKT.b / 100) * karte.layout!.massstab * d.skalierung;
      return g ? [{ x: d.x, y: d.y, b: g.b * m, h: g.h * m }] : [];
    });
  }
  $effect(() => {
    if (!id) return;
    const jetzt = merkmal(karte);
    if (jetzt === anordnung) return;
    untrack(() => {
      const bereiche = $state.snapshot(karte.bereiche) as Bereich[];
      if (bereiche.length === 0) karte.layout = null;
      else if (karte.layout?.vonHand && karte.weg.verlauf === angeordneterVerlauf && karte.layout.ausrichtung === karte.papier.ausrichtung) {
        const r = passeLayoutAn($state.snapshot(karte.layout) as Layout, angeordnet, bereiche, { legende: karte.legende.an, hindernisse: dekokaesten() });
        karte.layout = r.layout;
        if (r.eng) melde('Auf der Karte ist kaum noch Platz. Schiebe die neuen Teile zurecht oder wähle auf der Karte „Neu anordnen“.');
      } else {
        if (karte.layout?.vonHand && karte.weg.verlauf !== angeordneterVerlauf) {
          const { layout } = $state.snapshot(karte) as Karte;
          const vorher = angeordneterVerlauf;
          melde('Die Karte ist neu angeordnet. Was du verschoben hattest, ist wieder an seinem automatischen Platz.', () => {
            karte.weg = { ...karte.weg, verlauf: vorher };
            karte.layout = layout;
            merkeAnordnung(karte);
          });
        }
        karte.layout = ordneAn();
        for (const d of karte.deko) Object.assign(d, begrenze(d, karte.papier.ausrichtung));
      }
      karte.ausgeblendet = bereinigeAusgeblendet(karte.ausgeblendet, bereiche);
      merkeAnordnung(karte);
    });
  });
  $effect(() => {
    if (!id) return;
    JSON.stringify(karte);
    clearTimeout(uhr);
    // Ein Zug mit der Maus ist ein einziger Schritt für „Rückgängig“
    if (!zieht) uhr = setTimeout(sichereJetzt, 300);
  });

  let zieht = $state(false);
  let verlauf = new Verlauf('');
  let kannZurueck = $state(false);
  let kannVor = $state(false);
  function zeigeVerlauf() {
    kannZurueck = verlauf.kannZurueck;
    kannVor = verlauf.kannVor;
  }
  function gehe(richtung: 'zurueck' | 'vor') {
    if (zieht) return;
    sichereJetzt();
    const stand = verlauf[richtung]();
    if (stand === null) return;
    const k = JSON.parse(stand) as Karte;
    merkeAnordnung(k);
    karte = k;
    meldung = null;
    zeigeVerlauf();
  }
  function taste(e: KeyboardEvent) {
    if (!id || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    // In Textfeldern gilt das Rückgängig des Browsers
    if ((e.target as Element).closest('textarea, input:not([type=radio], [type=checkbox], [type=range]), dialog')) return;
    const z = e.key.toLowerCase();
    if (z !== 'z' && z !== 'y') return;
    e.preventDefault();
    gehe(z === 'y' || e.shiftKey ? 'vor' : 'zurueck');
  }

  const texte = $derived(karte.bereiche.flatMap((b) => b.kompetenzen.map((k) => k.text)));
  /** Einzelgrößen aller Sätze auf A3, wenn lange Wörter getrennt werden dürfen, für den Hinweis zum Papierformat */
  const groessen = $derived.by(() => {
    if (!schriftenBereit || !karte.layout || texte.length === 0) return [];
    const m = (OBJEKT.b * karte.layout.massstab) / szenario(karte.szenario.id).objekte[0]!.b;
    const felder = szenario(karte.szenario.id).objekte.map((o) => o.textfeld!);
    const feld = { b: Math.min(...felder.map((f) => f.b)) * m, h: Math.min(...felder.map((f) => f.h)) * m };
    const messen = messenMit(karte.gestaltung.schrift.text);
    return texte.map((t) => setzeTexte([t], feld, messen, { max: 6.4 * karte.layout!.massstab, min: Infinity })[0]!.groesse);
  });
  const mindestschrift = $derived(KLEINSTE_SCHRIFT / DRUCKFAKTOR[karte.papier.format]);
  const zuKlein = $derived(groessen.filter((g) => g < mindestschrift - 1e-6).length);
  const besser = $derived(empfohlenesFormat(groessen));

  async function einlesen(datei: File) {
    const r = leseDatei(await datei.text());
    if (!r.ok) return melde(r.fehler);
    const neu = crypto.randomUUID();
    if (!speicher.speichere(neu, r.karte)) speicherfehler = true;
    oeffne(neu, r.karte, 3);
    if (r.hinweise.length) melde(r.hinweise.join(' '));
  }
  function oeffnen(k: string) {
    const r = speicher.lade(k);
    if (r.ok) oeffne(k, r.karte, r.karte.bereiche.length ? 3 : 0);
    else melde(r.fehler);
  }
  function duplizieren(k: string) {
    const r = speicher.lade(k);
    if (!r.ok) return;
    r.karte.meta.titel += ' (Kopie)';
    speicherfehler = !speicher.speichere(crypto.randomUUID(), r.karte);
    karten = speicher.liste();
  }
  function loeschen(k: string) {
    const roh = speicher.rohdaten(k);
    const titel = karten.find((x) => x.id === k)?.titel;
    speicher.loesche(k);
    karten = speicher.liste();
    melde(`„${titel}“ gelöscht.`, () => {
      speicher.stelleWiederHer(k, roh);
      karten = speicher.liste();
    });
  }
  function sichern(k: string) {
    const r = speicher.lade(k);
    if (r.ok) herunterladen(dateiname(r.karte.meta.titel), schreibeDatei(r.karte));
    else herunterladen(dateiname('Beschädigte Karte'), speicher.rohdaten(k));
  }
</script>

{#snippet schriftwarnung()}
  {#if zuKlein}
    <p class="achtung" role="status">
      Auf {karte.papier.format} {zuKlein === 1 ? 'wird ein Satz' : `werden ${zuKlein} von ${anzahlKompetenzen(karte.bereiche)} Sätzen`} kleiner als 9 Punkt gedruckt.
      {#if besser}<button onclick={() => (karte.papier.format = besser!)}>Auf {besser} wechseln</button>
      {:else}Kürze die markierten Sätze oder teile die Liste auf zwei Karten auf.{/if}
    </p>
  {/if}
{/snippet}

<svelte:window onpagehide={sichereJetzt} onkeydown={taste} />

<header>
  {#if id}
    <button onclick={zurListe}>Meine Karten</button>
    <nav aria-label="Schritte">
      <ol>
        {#each SCHRITTE as name, i}
          <li><button aria-current={schritt === i ? 'step' : undefined} onclick={() => geheZu(i)}><span>{i + 1}</span>{name}</button></li>
        {/each}
      </ol>
    </nav>
    <div class="knopfreihe">
      <button class="klein" disabled={!kannZurueck} onclick={() => gehe('zurueck')} aria-label="Rückgängig" title="Rückgängig (Strg+Z)">↶</button>
      <button class="klein" disabled={!kannVor} onclick={() => gehe('vor')} aria-label="Wiederholen" title="Wiederholen (Strg+Umschalt+Z)">↷</button>
    </div>
    <button onclick={() => herunterladen(dateiname(karte.meta.titel), schreibeDatei($state.snapshot(karte) as Karte))}>Als Datei sichern</button>
  {:else}
    <strong class="marke">Lernlandkarten</strong>
  {/if}
</header>

{#if speicherfehler}
  <p class="fehler balken" role="alert">
    Der Browser konnte die letzte Änderung nicht speichern. Sichere die Karte als Datei, damit nichts verloren geht.
  </p>
{/if}

{#if !id}
  <MeineKarten {karten} {oeffnen} {duplizieren} {loeschen} {sichern} {einlesen} neu={() => oeffne(crypto.randomUUID(), neueKarte(), 0)} />
{:else}
  <main class={{ breit: schritt === 3 && !!karte.layout }}>
    {#if schritt === 0}<Grunddaten bind:karte />
    {:else if schritt === 1}<Kompetenzen bind:karte bind:entwurf {melde} />
    {:else if schritt === 2}
      <div class="nebeneinander">
        <Aussehen bind:karte />
        {#if karte.layout && schriftenBereit}<div class="blatt vorschau"><Kartenbild {karte} layout={karte.layout} {mindestschrift} /></div>{/if}
      </div>
    {:else if !karte.layout}
      <section class="schmal">
        <h1>Karte</h1>
        <p>Für die Karte fehlen noch die Kompetenzen.</p>
        <button class="haupt" onclick={() => geheZu(1)}>Kompetenzen einlesen</button>
      </section>
    {:else if schritt === 4}
      {#if schriftenBereit}<Druck bind:karte {mindestschrift} {melde} warnung={schriftwarnung} />{/if}
    {:else if schritt === 5}
      {#if schriftenBereit}<Digital bind:karte {id} {mindestschrift} {melde} />{/if}
    {:else}
      <div class="werkzeugleiste">
        <label>Papier <select bind:value={karte.papier.format}>{#each PAPIERFORMATE as f}<option>{f}</option>{/each}</select></label>
        {@render schriftwarnung()}
        <button class="haupt" onclick={() => geheZu(4)}>Weiter zum Drucken</button>
      </div>
      {#if schriftenBereit}
        <Karteneditor bind:karte bind:zieht {mindestschrift} {melde} neuAnordnen={() => (karte.layout = ordneAn())} andereAnordnung={mische} />
      {/if}
    {/if}
    {#if schritt < 3 && !(schritt === 1 && karte.bereiche.length === 0)}
      <button class="haupt weiter" onclick={() => geheZu(schritt + 1)}>Weiter zu {SCHRITTE[schritt + 1]}</button>
    {/if}
  </main>
{/if}

{#if meldung}
  <div class="meldung" role="status">
    {meldung.text}
    {#if meldung.rueckgaengig}<button onclick={() => { meldung?.rueckgaengig?.(); meldung = null; }}>Rückgängig</button>{/if}
    <button class="klein" onclick={() => (meldung = null)} aria-label="Meldung schließen">✕</button>
  </div>
{/if}
