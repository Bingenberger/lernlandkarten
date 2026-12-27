<script lang="ts">
  import type { Listeneintrag } from '../kern/speicher';
  import { mehrzahl } from './dateien';

  let {
    karten, neu, oeffnen, duplizieren, loeschen, sichern, einlesen,
  }: {
    karten: Listeneintrag[];
    neu: () => void;
    oeffnen: (id: string) => void;
    duplizieren: (id: string) => void;
    loeschen: (id: string) => void;
    sichern: (id: string) => void;
    einlesen: (datei: File) => void;
  } = $props();

  const datum = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'short' });
  function gewaehlt(e: Event & { currentTarget: HTMLInputElement }) {
    const datei = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (datei) einlesen(datei);
  }
</script>

<main class="liste">
  <h1>Meine Karten</h1>
  <div class="knopfreihe">
    <button class="haupt" onclick={neu}>Neue Karte anlegen</button>
    <label class="knopf">
      Kartendatei öffnen
      <input class="versteckt" type="file" accept=".json,application/json" onchange={gewaehlt} />
    </label>
  </div>

  {#if karten.length === 0}
    <p class="leer">
      Hier erscheinen deine Karten. Für den Anfang reicht eine Liste mit Ich-kann-Sätzen, zum Beispiel aus Word oder Excel.
    </p>
  {:else}
    <ul>
      {#each karten as k (k.id)}
        <li>
          <div>
            {#if k.lesbar}
              <button class="titel" onclick={() => oeffnen(k.id)}>{k.titel || 'Ohne Titel'}</button>
              <p>
                {[k.fach, k.klasse && `Klasse ${k.klasse}`, mehrzahl(k.kompetenzen, 'Kompetenz', 'Kompetenzen')].filter(Boolean).join(', ')}.
                Zuletzt geändert am {datum.format(k.geaendert)}.
              </p>
            {:else}
              <strong>{k.titel}</strong>
              <p>Der gespeicherte Eintrag ist beschädigt. Falls du eine Kartendatei gesichert hast, öffne sie oben.</p>
            {/if}
          </div>
          <div class="knopfreihe">
            <button onclick={() => sichern(k.id)}>Als Datei sichern</button>
            {#if k.lesbar}<button onclick={() => duplizieren(k.id)}>Duplizieren</button>{/if}
            <button onclick={() => loeschen(k.id)}>Löschen</button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
  <p class="hinweis">
    Die Karten liegen nur in diesem Browser. Beim Aufräumen der Browserdaten gehen sie verloren. Sichere wichtige Karten deshalb als Datei.
  </p>
  <nav class="hinweis rechtliches" aria-label="Rechtliches">
    <a href="./impressum.html">Impressum</a>
    <a href="./datenschutz.html">Datenschutz</a>
    <a href="./lizenzen.html">Lizenzen der Schriften und Programme</a>
  </nav>
</main>
