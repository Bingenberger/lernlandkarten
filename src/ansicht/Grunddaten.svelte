<script lang="ts">
  import type { Karte } from '../kern/modell';
  let { karte = $bindable() }: { karte: Karte } = $props();

  // Der Titel folgt Fach und Klasse, bis ihn jemand selbst ändert.
  const vorschlag = (fach: string, klasse: string) =>
    ['Meine Lernlandkarte', fach.trim(), klasse.trim() && `– Klasse ${klasse.trim()}`].filter(Boolean).join(' ');
  function setze(feld: 'fach' | 'klasse', wert: string) {
    const folgt = karte.meta.titel === vorschlag(karte.meta.fach, karte.meta.klasse);
    karte.meta[feld] = wert;
    if (folgt) karte.meta.titel = vorschlag(karte.meta.fach, karte.meta.klasse);
  }
</script>

<section class="schmal">
  <h1>Grunddaten</h1>
  <label>Fach <input value={karte.meta.fach} oninput={(e) => setze('fach', e.currentTarget.value)} placeholder="Deutsch" /></label>
  <label class="kurz">Klasse <input value={karte.meta.klasse} oninput={(e) => setze('klasse', e.currentTarget.value)} placeholder="1" /></label>
  <label>Titel auf der Karte <input bind:value={karte.meta.titel} /></label>
</section>
