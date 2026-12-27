<script lang="ts">
  import { digitalname } from '../kern/digital';
  import type { Karte } from '../kern/modell';
  import type { Ablage } from '../kinder/ablage';
  import { starte } from '../kinder/ansicht';
  import '../kinder/ansicht.css';
  import { kodiere } from '../kinder/stand';
  import { szenario } from '../szenarien';
  import { herunterladen } from './dateien';
  import Kartenbild from './Kartenbild.svelte';

  let { karte = $bindable(), id, mindestschrift, melde }: {
    karte: Karte;
    /** Kennung der Karte im Browser, trennt die Stände verschiedener Karten */
    id: string;
    mindestschrift: number;
    melde: (text: string) => void;
  } = $props();

  type Art = 'html' | 'scorm';
  let svg = $state<SVGSVGElement>();
  let vorschau = $state<HTMLElement>();
  let laeuft = $state<Art | null>(null);

  // Die Vorschau merkt sich das Angetippte nur, solange dieser Schritt offen ist.
  let probestand = '';
  const probe: Ablage = { lade: () => probestand, sichere: (stand) => ((probestand = kodiere(stand)), true), spuele: () => true, schliesse() {} };
  $effect(() => {
    JSON.stringify(karte);
    if (!svg || !vorschau) return;
    vorschau.replaceChildren(svg.cloneNode(true));
    return starte(vorschau, probe).beende;
  });

  async function erstelle(art: Art) {
    if (!svg || laeuft) return;
    laeuft = art;
    try {
      const { alsHtml, alsScorm } = await import('./digital');
      herunterladen(digitalname(karte.meta.titel, art), await (art === 'html' ? alsHtml : alsScorm)(svg, $state.snapshot(karte) as Karte, id));
    } catch (e) {
      console.error(e);
      melde('Die Datei konnte nicht erstellt werden. Lade die Seite neu und versuche es noch einmal.');
    } finally {
      laeuft = null;
    }
  }
</script>

<div class="nebeneinander">
  <section class="einstellungen">
    <h1>Digitale Karte</h1>
    <p>Die Kinder tippen {szenario(karte.szenario.id).objektname} an: einmal für Grün, zweimal für Gelb, dreimal für Orange. Rechts kannst du es ausprobieren.</p>
    <fieldset>
      <legend>Für die Lernplattform</legend>
      <p>Das SCORM-Paket lädst du zum Beispiel in Moodle hoch. Die Plattform merkt sich den Stand für jedes Kind.</p>
      <button class="haupt" disabled={!!laeuft} onclick={() => erstelle('scorm')}>{laeuft === 'scorm' ? 'Paket wird erstellt …' : 'SCORM-Paket herunterladen'}</button>
    </fieldset>
    <fieldset>
      <legend>Als einzelne Datei</legend>
      <p>Die Datei öffnet sich im Browser, auch ohne Internet.</p>
      <p class="achtung">Nicht für Geräte, die sich Kinder teilen: Der Stand liegt nur im Browser des Geräts, und das nächste Kind sieht ihn.</p>
      <button disabled={!!laeuft} onclick={() => erstelle('html')}>{laeuft === 'html' ? 'Datei wird erstellt …' : 'HTML-Datei herunterladen'}</button>
    </fieldset>
    <label class="wahl"><input type="checkbox" bind:checked={karte.legende.an} /> Legende mit den Zeichen anzeigen</label>
  </section>
  <div class="vorschau kinderrahmen" style:background={karte.gestaltung.hintergrund}>
    <div class="kinderansicht" bind:this={vorschau}></div>
  </div>
  <div hidden><Kartenbild {karte} layout={karte.layout!} {mindestschrift} digital bind:svg /></div>
</div>
