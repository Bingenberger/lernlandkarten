<svelte:options namespace="svg" />
<script lang="ts">
  import type { Grafik } from '../szenarien';
  let { grafik, x, y, breite, stil }: { grafik: Grafik; x: number; y: number; breite: number; stil: string } = $props();
  const f = $derived(breite / grafik.b);
</script>

<g transform="translate({x - breite / 2} {y - (grafik.h * f) / 2}) scale({f})" style={stil}>
  {@html grafik.inhalt}
</g>
