<script lang="ts">
  import { tick } from 'svelte';
  import { leseText, type ImportBereich } from '../kern/import-text';
  import { Importfehler, leseTabellenDatei } from '../kern/import-tabelle';
  import { anzahlKompetenzen, neueId, type Karte } from '../kern/modell';
  import { mehrzahl } from './dateien';

  let { karte = $bindable(), entwurf = $bindable(), melde }: { karte: Karte; entwurf: string; melde: (text: string, rueckgaengig?: () => void) => void } = $props();

  const LANG = 90;
  let fehler = $state('');
  let offen = $state(false);
  const erkannt = $derived(leseText(entwurf));
  const anzahl = (b: ImportBereich[]) => b.reduce((n, x) => n + x.kompetenzen.length, 0);
  const lange = $derived(karte.bereiche.flatMap((b) => b.kompetenzen).filter((k) => k.text.length > LANG).length);
  const stand = () => {
    const vorher = $state.snapshot(karte.bereiche);
    return () => (karte.bereiche = vorher);
  };

  function uebernimm(neu: ImportBereich[], ersetzen: boolean, hinweise: string[] = []) {
    const zurueck = stand();
    const gabEsSchon = karte.bereiche.length > 0;
    if (ersetzen) karte.bereiche = [];
    for (const b of neu) {
      let ziel = b.name ? karte.bereiche.find((x) => x.name.toLocaleLowerCase('de') === b.name.toLocaleLowerCase('de')) : undefined;
      if (!ziel) {
        karte.bereiche.push({ id: neueId(karte.bereiche, 'b'), name: b.name, kompetenzen: [] });
        ziel = karte.bereiche.at(-1)!;
      }
      for (const t of b.kompetenzen) ziel.kompetenzen.push({ id: neueId(karte.bereiche, 'k'), text: t });
    }
    entwurf = '';
    fehler = '';
    offen = false;
    melde(
      [`${mehrzahl(anzahl(neu), 'Kompetenz', 'Kompetenzen')} in ${mehrzahl(neu.length, 'Bereich', 'Bereichen')} übernommen.`, ...hinweise].join(' '),
      gabEsSchon ? zurueck : undefined,
    );
  }

  async function dateiGewaehlt(e: Event & { currentTarget: HTMLInputElement }) {
    const datei = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!datei) return;
    try {
      const r = await leseTabellenDatei(datei);
      uebernimm(r.bereiche, false, r.hinweise);
    } catch (f) {
      fehler = f instanceof Importfehler ? f.message : 'Die Datei ließ sich nicht lesen.';
    }
  }

  const fokus = async (id: string) => {
    await tick();
    document.getElementById(id)?.focus();
  };
  function neuerBereich() {
    const id = neueId(karte.bereiche, 'b');
    karte.bereiche.push({ id, name: '', kompetenzen: [] });
    fokus(`name-${id}`);
  }
  function neueKompetenz(b: number, nach: number) {
    const id = neueId(karte.bereiche, 'k');
    karte.bereiche[b]!.kompetenzen.splice(nach + 1, 0, { id, text: '' });
    fokus(`text-${id}`);
  }
  function loescheBereich(b: number) {
    const zurueck = stand();
    const [weg] = karte.bereiche.splice(b, 1);
    melde(`Bereich „${weg!.name || 'ohne Namen'}“ gelöscht.`, zurueck);
  }
  function loescheKompetenz(b: number, k: number) {
    const zurueck = stand();
    const [weg] = karte.bereiche[b]!.kompetenzen.splice(k, 1);
    if (weg!.text) melde('Kompetenz gelöscht.', zurueck);
  }
  function tausche<T>(liste: T[], i: number, j: number) {
    [liste[i], liste[j]] = [liste[j]!, liste[i]!];
  }
  function haengeUm(von: number, k: number, nach: number) {
    const [x] = karte.bereiche[von]!.kompetenzen.splice(k, 1);
    karte.bereiche[nach]!.kompetenzen.push(x!);
  }
  function taste(e: KeyboardEvent, b: number, k: number) {
    if (e.key === 'Enter') {
      e.preventDefault();
      neueKompetenz(b, k);
    }
  }
</script>

{#snippet einlesen()}
  <div class="einlesen">
    <label>
      Liste einfügen
      <textarea bind:value={entwurf} rows="12" placeholder={'Lesen\nIch kann Silben lesen.\nIch kann kurze Wörter lesen.\n\nSchreiben\nIch kann meinen Namen schreiben.'}></textarea>
    </label>
    <div class="hilfe">
      <p>Die erste Zeile eines Absatzes ist der Bereich, darunter steht je Zeile eine Kompetenz. Eine Leerzeile beginnt den nächsten Bereich.</p>
      <p>Aufzählungszeichen und Nummern werden entfernt. Auch zwei aus Excel kopierte Spalten werden erkannt.</p>
      <hr />
      <label class="knopf">
        Excel- oder CSV-Datei wählen
        <input class="versteckt" type="file" accept=".xlsx,.csv,.xls" onchange={dateiGewaehlt} />
      </label>
      <p>Spalte A ist der Bereich, Spalte B die Kompetenz. <a href="./vorlage-kompetenzen.xlsx" download>Leere Vorlage herunterladen</a></p>
      <p>Die Datei bleibt auf deinem Gerät.</p>
    </div>
    {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
    <div class="knopfreihe" aria-live="polite">
      <button class="haupt" disabled={erkannt.length === 0} onclick={() => uebernimm(erkannt, false)}>
        {karte.bereiche.length ? 'Zur Liste hinzufügen' : 'Liste übernehmen'}
      </button>
      {#if karte.bereiche.length}
        <button disabled={erkannt.length === 0} onclick={() => uebernimm(erkannt, true)}>Bisherige Liste ersetzen</button>
      {/if}
      {#if erkannt.length}
        <span>Erkannt: {mehrzahl(anzahl(erkannt), 'Kompetenz', 'Kompetenzen')} in {mehrzahl(erkannt.length, 'Bereich', 'Bereichen')}</span>
      {/if}
    </div>
  </div>
{/snippet}

<section>
  <h1>Kompetenzen</h1>
  {#if karte.bereiche.length === 0}
    {@render einlesen()}
    <p>Oder ohne Liste: <button onclick={neuerBereich}>Ersten Bereich von Hand anlegen</button></p>
  {:else}
    <p>
      {mehrzahl(anzahlKompetenzen(karte.bereiche), 'Kompetenz', 'Kompetenzen')} in {mehrzahl(karte.bereiche.length, 'Bereich', 'Bereichen')}.
      Prüfe die Liste und ändere, was nicht stimmt.
    </p>
    {#if lange}
      <p class="achtung">
        {lange === 1 ? 'Ein Satz ist' : `${lange} Sätze sind`} länger als {LANG} Zeichen. Auf der Karte wird die Schrift dafür klein. Kürzere Sätze können Kinder leichter lesen.
      </p>
    {/if}

    {#each karte.bereiche as bereich, b (bereich.id)}
      <fieldset>
        <legend class="versteckt">{bereich.name || 'Bereich ohne Namen'}</legend>
        <div class="zeile kopf">
          <input id="name-{bereich.id}" bind:value={bereich.name} aria-label="Name des Bereichs" placeholder="Name des Bereichs" class={{ fehlt: !bereich.name.trim() }} />
          <button class="klein" disabled={b === 0} onclick={() => tausche(karte.bereiche, b, b - 1)} aria-label="Bereich nach oben" title="Nach oben">↑</button>
          <button class="klein" disabled={b === karte.bereiche.length - 1} onclick={() => tausche(karte.bereiche, b, b + 1)} aria-label="Bereich nach unten" title="Nach unten">↓</button>
          <button class="klein" onclick={() => loescheBereich(b)} aria-label="Bereich löschen" title="Löschen">✕</button>
        </div>
        {#each bereich.kompetenzen as k, i (k.id)}
          <div class="zeile">
            <textarea id="text-{k.id}" rows="1" bind:value={k.text} onkeydown={(e) => taste(e, b, i)} aria-label="Kompetenz" placeholder="Ich kann …" class={{ lang: k.text.length > LANG }}></textarea>
            {#if karte.bereiche.length > 1}
              <select aria-label="In anderen Bereich umhängen" value={b} onchange={(e) => haengeUm(b, i, Number(e.currentTarget.value))}>
                {#each karte.bereiche as ziel, z}<option value={z}>{ziel.name || 'Ohne Namen'}</option>{/each}
              </select>
            {/if}
            <button class="klein" disabled={i === 0} onclick={() => tausche(bereich.kompetenzen, i, i - 1)} aria-label="Kompetenz nach oben" title="Nach oben">↑</button>
            <button class="klein" disabled={i === bereich.kompetenzen.length - 1} onclick={() => tausche(bereich.kompetenzen, i, i + 1)} aria-label="Kompetenz nach unten" title="Nach unten">↓</button>
            <button class="klein" onclick={() => loescheKompetenz(b, i)} aria-label="Kompetenz löschen" title="Löschen">✕</button>
          </div>
        {/each}
        <button onclick={() => neueKompetenz(b, bereich.kompetenzen.length - 1)}>Kompetenz ergänzen</button>
      </fieldset>
    {/each}
    <div class="knopfreihe">
      <button onclick={neuerBereich}>Bereich ergänzen</button>
      <button onclick={() => (offen = !offen)} aria-expanded={offen}>Weitere Liste einlesen</button>
    </div>
    {#if offen}{@render einlesen()}{/if}
  {/if}
</section>
