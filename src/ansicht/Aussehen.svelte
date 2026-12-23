<script lang="ts">
  import { PALETTEN } from '../kern/farben';
  import type { Karte } from '../kern/modell';
  import { SCHRIFTEN } from '../schriften';
  import { SZENARIEN, szenario, wegart } from '../szenarien';
  let { karte = $bindable() }: { karte: Karte } = $props();

  const FARBEN = [
    ['Wiese', '#e4efd3'], ['Himmel', '#dcecf5'], ['Rosa', '#fde0e0'], ['Sand', '#f6ecd2'], ['Flieder', '#ebe3f4'], ['Meer', '#cde7ee'], ['Weltall', '#d3d6f0'], ['Weiß', '#ffffff'],
  ] as const;
  const aktuell = $derived(szenario(karte.szenario.id));
  function waehlePalette(p: (typeof PALETTEN)[number]) {
    karte.gestaltung.hintergrund = p.hintergrund;
    karte.gestaltung.palette = { abgeleitet: false, farben: Object.fromEntries(p.akzente.map((f, i) => [`akzent${i + 1}`, f])) };
  }
  function waehleHintergrund(farbe: string) {
    karte.gestaltung.hintergrund = farbe;
    karte.gestaltung.palette = { abgeleitet: true, farben: {} };
  }
  const istPalette = (p: (typeof PALETTEN)[number]) =>
    !karte.gestaltung.palette.abgeleitet && karte.gestaltung.hintergrund === p.hintergrund && karte.gestaltung.palette.farben.akzent1 === p.akzente[0];
  function waehleSzenario(id: string) {
    // Wer selbst eine Farbe gewählt hat, behält sie
    const { hintergrund, palette } = karte.gestaltung;
    if (palette.abgeleitet && hintergrund === aktuell.hintergrund) karte.gestaltung.hintergrund = szenario(id).hintergrund;
    karte.szenario = { id, wegart: wegart(szenario(id), karte.szenario.wegart).id };
  }
</script>

<section class="einstellungen">
  <h1>Aussehen</h1>
  <fieldset>
    <legend>Landschaft</legend>
    {#each SZENARIEN as s}
      <label class="wahl"><input type="radio" name="szenario" checked={aktuell.id === s.id} onchange={() => waehleSzenario(s.id)} /> {s.name}</label>
    {/each}
  </fieldset>
  {#if aktuell.wegarten.length > 1}
    <fieldset>
      <legend>Weg</legend>
      {#each aktuell.wegarten as w}
        <label class="wahl"><input type="radio" name="wegart" value={w.id} bind:group={karte.szenario.wegart} /> {w.name}</label>
      {/each}
    </fieldset>
  {/if}
  <fieldset>
    <legend>Farben</legend>
    {#each PALETTEN as p}
      <label class="wahl">
        <input type="radio" name="farben" checked={istPalette(p)} onchange={() => waehlePalette(p)} />
        <span class="farbe streifen" style:background={p.hintergrund}>{#each p.akzente.slice(0, 4) as a}<i style:background={a}></i>{/each}</span>{p.name}
      </label>
    {/each}
    <p>Oder nur einen Hintergrund wählen, die übrigen Farben werden dazu passend berechnet:</p>
    {#each FARBEN as [name, farbe]}
      <label class="wahl"><input type="radio" name="farben" checked={karte.gestaltung.palette.abgeleitet && karte.gestaltung.hintergrund === farbe} onchange={() => waehleHintergrund(farbe)} /><span class="farbe" style:background={farbe}></span>{name}</label>
    {/each}
    <label class="wahl"><input type="color" value={karte.gestaltung.hintergrund} oninput={(e) => waehleHintergrund(e.currentTarget.value)} /> Eigene Farbe</label>
    <label class="wahl"><input type="checkbox" bind:checked={karte.gestaltung.bereichsfarben} /> Jeder Bereich bekommt eine eigene Farbe</label>
  </fieldset>
  <fieldset>
    <legend>Schrift</legend>
    <label>Titel und Schilder
      <select bind:value={karte.gestaltung.schrift.ueberschrift}>{#each SCHRIFTEN as s}<option value={s.id}>{s.name}</option>{/each}</select>
    </label>
    <label>Ich-kann-Sätze
      <select bind:value={karte.gestaltung.schrift.text}>{#each SCHRIFTEN as s}<option value={s.id}>{s.name}</option>{/each}</select>
    </label>
  </fieldset>
  <fieldset>
    <legend>Beschriftung</legend>
    <label>Anfang des Weges <input bind:value={karte.beschriftung.start} /></label>
    <label>Ende des Weges <input bind:value={karte.beschriftung.ziel} /></label>
  </fieldset>
  <fieldset>
    <legend>Legende</legend>
    <label class="wahl"><input type="checkbox" bind:checked={karte.legende.an} /> Legende anzeigen</label>
    {#if karte.legende.an}
      <label>Grün <input bind:value={karte.legende.gruen} /></label>
      <label>Gelb <input bind:value={karte.legende.gelb} /></label>
      <label>Orange <input bind:value={karte.legende.orange} /></label>
    {/if}
  </fieldset>
</section>
