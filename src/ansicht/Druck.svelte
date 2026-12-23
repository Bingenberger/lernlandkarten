<script lang="ts">
  import type { Snippet } from 'svelte';
  import { FASSUNGEN, blattmasse, druckname, pngMasse } from '../kern/druck';
  import { kachelformate, wirksam, zerlege } from '../kern/kacheln';
  import { PAPIERFORMATE, type Kachelformat, type Karte } from '../kern/modell';
  import { herunterladen } from './dateien';
  import Kartenbild from './Kartenbild.svelte';

  let { karte = $bindable(), mindestschrift, melde, warnung }: {
    karte: Karte;
    mindestschrift: number;
    melde: (text: string) => void;
    /** Hinweis, wenn Sätze auf diesem Papier zu klein werden */
    warnung: Snippet;
  } = $props();

  type Dateiart = 'pdf' | 'png' | 'svg';
  let svg = $state<SVGSVGElement>();
  let laeuft = $state<Dateiart | null>(null);

  const kacheln = $derived(wirksam(karte.papier.format, karte.druck.kacheln));
  const zerlegung = $derived(kacheln && zerlege(karte.papier.format, karte.papier.ausrichtung, kacheln));
  const anzahl = (k: Kachelformat) => zerlege(karte.papier.format, karte.papier.ausrichtung, k).kacheln.length;
  /** Der sichtbare Teil jedes Blatts, für die Linien in der Vorschau */
  const felder = $derived.by(() => {
    if (!zerlegung) return [];
    const { karte: ganz, blatt, kacheln: alle } = zerlegung;
    const prozent = (teil: number, von: number) => `${(100 * teil) / von}%`;
    return alle.map((k) => ({
      nr: k.nr,
      kanten: [k.spalte && 'links', k.reihe && 'oben'],
      stil: `left:${prozent(k.x + k.links, ganz.b)};top:${prozent(k.y + k.oben, ganz.h)};width:${prozent((k.rechts ?? blatt.b) - k.links, ganz.b)};height:${prozent((k.unten ?? blatt.h) - k.oben, ganz.h)}`,
    }));
  });

  async function erstelle(art: Dateiart) {
    if (!svg || laeuft) return;
    laeuft = art;
    try {
      const { alsKachelPdf, alsPdf, alsPng, alsSvg } = await import('./ausgabe');
      const { format, ausrichtung } = karte.papier;
      const blatt = blattmasse(format, ausrichtung);
      const titel = karte.meta.titel || 'Lernlandkarte';
      const { blob, fehlend } =
        art === 'pdf' ? await (zerlegung ? alsKachelPdf(svg, zerlegung, format, titel) : alsPdf(svg, blatt, titel)) : art === 'png' ? await alsPng(svg, pngMasse(format, ausrichtung), titel) : alsSvg(svg, blatt, titel);
      herunterladen(druckname(karte.meta.titel, format, karte.druck.fassung, art, art === 'pdf' ? kacheln : null), blob);
      if (fehlend.length) melde(`Diese Zeichen gibt es in der Schrift nicht, sie fehlen in der Datei: ${fehlend.join(' ')}`);
    } catch (e) {
      console.error(e);
      melde(art === 'png' ? 'Das Bild konnte nicht erstellt werden. Nimm das PDF oder ein kleineres Papierformat.' : 'Die Datei konnte nicht erstellt werden. Lade die Seite neu und versuche es noch einmal.');
    } finally {
      laeuft = null;
    }
  }
</script>

<div class="nebeneinander">
  <section class="einstellungen">
    <h1>Drucken</h1>
    <fieldset>
      <legend>Fassung</legend>
      {#each FASSUNGEN as f}
        <label class="wahl oben"><input type="radio" name="fassung" value={f.id} bind:group={karte.druck.fassung} /> <span>{f.name}<small>{f.beschreibung}</small></span></label>
      {/each}
    </fieldset>
    <fieldset>
      <legend>Papier</legend>
      <label class="wahl">Größe <select bind:value={karte.papier.format}>{#each PAPIERFORMATE as f}<option>{f}</option>{/each}</select> {karte.papier.ausrichtung === 'quer' ? 'Querformat' : 'Hochformat'}</label>
      {#if kachelformate(karte.papier.format).length}
        <label class="wahl umbruch">Drucken auf
          <select value={kacheln ?? ''} onchange={(e) => (karte.druck.kacheln = (e.currentTarget.value || null) as Kachelformat | null)}>
            <option value="">einem Blatt {karte.papier.format}</option>
            {#each kachelformate(karte.papier.format) as k}<option value={k}>{anzahl(k)} Blättern {k} zum Zusammenkleben</option>{/each}
          </select>
        </label>
      {/if}
      {@render warnung()}
      {#if !kacheln}<label class="wahl oben"><input type="checkbox" bind:checked={karte.druck.rand} /> <span>Weißer Rand<small>5 mm, weil die meisten Drucker nicht bis zur Kante drucken. Für den Copyshop kannst du ihn weglassen.</small></span></label>{/if}
    </fieldset>
    <fieldset>
      <legend>Auf dem Blatt</legend>
      <label class="wahl"><input type="checkbox" bind:checked={karte.druck.namensfeld} /> Namensfeld für das Kind</label>
      <label class="wahl"><input type="checkbox" bind:checked={karte.legende.an} /> Legende</label>
    </fieldset>
    <div class="knopfreihe">
      <button class="haupt" disabled={!!laeuft} onclick={() => erstelle('pdf')}>{laeuft === 'pdf' ? 'PDF wird erstellt …' : 'PDF herunterladen'}</button>
      <button disabled={!!laeuft} onclick={() => erstelle('png')}>{laeuft === 'png' ? 'Bild wird erstellt …' : 'Bild (PNG)'}</button>
      <button disabled={!!laeuft} onclick={() => erstelle('svg')}>{laeuft === 'svg' ? 'SVG wird erstellt …' : 'SVG'}</button>
    </div>
    {#if kacheln}
      <p class="hinweis unten">Die erste Seite im PDF ist der Klebeplan mit der Anleitung. Wähle im Druckfenster „Tatsächliche Größe“, sonst passen die Blätter nicht aneinander. Bild und SVG bleiben ungeteilt.</p>
    {:else}
      <p class="hinweis unten">Zum Drucken nimmst du das PDF. Wähle im Druckfenster „Tatsächliche Größe“, dann stimmt das Papierformat genau.</p>
    {/if}
  </section>
  <div class="blatt vorschau">
    <Kartenbild {karte} layout={karte.layout!} {mindestschrift} druck bind:svg />
    {#if zerlegung}
      <div class="kacheln" aria-hidden="true">
        {#each felder as f (f.nr)}<div class={f.kanten} style={f.stil}><span>{f.nr}</span></div>{/each}
      </div>
    {/if}
  </div>
</div>
