<script lang="ts">
  import { PALETTEN } from '../kern/farben';
  import type { Karte, Verlaufsart } from '../kern/modell';
  import { SCHRIFTEN, familie } from '../schriften';
  import { SZENARIEN, szenario, wegart } from '../szenarien';
  let { karte = $bindable() }: { karte: Karte } = $props();

  const FARBEN = [
    ['Wiese', '#e4efd3'], ['Himmel', '#dcecf5'], ['Rosa', '#fde0e0'], ['Sand', '#f6ecd2'], ['Flieder', '#ebe3f4'], ['Meer', '#cde7ee'], ['Weltall', '#d3d6f0'], ['Weiß', '#ffffff'],
  ] as const;
  const VERLAEUFE: { id: Verlaufsart; name: string; haupt: string; neben: string }[] = [
    { id: 'mitte', name: 'Durch die Mitte', haupt: 'M4 20H56', neben: 'M15 20V7M45 20V7M30 20V33' },
    { id: 'welle', name: 'Welle', haupt: 'M4 31H16C26 31 24 9 34 9S42 31 56 31', neben: 'M12 31V9M34 9V31M50 31V9' },
    { id: 'schlange', name: 'Schlangenlinie', haupt: 'M4 7H46C58 7 58 24 46 24H4', neben: 'M14 7V16M32 7V16M22 24V35M42 24V35' },
    { id: 'aufwaerts', name: 'Von unten nach oben', haupt: 'M30 37V3', neben: 'M30 29H49M30 20H11M30 11H49' },
  ];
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
      <legend>Wegart</legend>
      {#each aktuell.wegarten as w}
        <label class="wahl"><input type="radio" name="wegart" value={w.id} bind:group={karte.szenario.wegart} /> {w.name}</label>
      {/each}
    </fieldset>
  {/if}
  <fieldset class="verlaeufe">
    <legend>Wegverlauf</legend>
    {#each VERLAEUFE as v}
      <label>
        <input type="radio" name="verlauf" checked={karte.weg.verlauf === v.id} onchange={() => (karte.weg = { verlauf: v.id, mischung: 0 })} />
        <svg viewBox="0 0 60 40" aria-hidden="true"><path d={v.neben} /><path class="haupt" d={v.haupt} /></svg>
        {v.name}
      </label>
    {/each}
  </fieldset>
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
      <select bind:value={karte.gestaltung.schrift.ueberschrift} style:font-family={familie(karte.gestaltung.schrift.ueberschrift)}>{#each SCHRIFTEN as s}<option value={s.id} style:font-family={s.familie}>{s.name}</option>{/each}</select>
    </label>
    <label>Ich-kann-Sätze
      <select bind:value={karte.gestaltung.schrift.text} style:font-family={familie(karte.gestaltung.schrift.text)}>{#each SCHRIFTEN as s}<option value={s.id} style:font-family={s.familie}>{s.name}</option>{/each}</select>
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
