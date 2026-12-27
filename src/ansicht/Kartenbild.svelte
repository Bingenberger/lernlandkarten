<script lang="ts">
  import type { Karte, Layout, Punkt } from '../kern/modell';
  import { HAUPTWEG, LEGENDENHOEHE, MARKE, NEBENWEG, OBJEKT, SCHILD, SEITENRAND, STICHWEG, TITELHOEHE, flaeche, namensplatz, titelkasten } from '../kern/geometrie';
  import type { Snippet } from 'svelte';
  import { zugabeVon } from '../kern/anschnitt';
  import { kartenausschnitt } from '../kern/druck';
  import { wirksam } from '../kern/kacheln';
  import { stichweg } from '../kern/bearbeiten';
  import { schluesselVon, type Teilart } from '../kern/loeschen';
  import { DUNKEL, LEGENDENFARBEN } from '../kern/farben';
  import { STUFEN, type Stufe } from '../kinder/stand';
  import { wegformen } from '../kern/wegband';
  import { ZEILENHOEHE, setzeTexte, type GesetzterText } from '../kern/textsatz';
  import { familie, messenMit } from '../schriften';
  import { dekoelement, szenario, wegart, type Grafik as GrafikTyp, type Szenario } from '../szenarien';
  import Grafik from './Grafik.svelte';
  import { farbstil, paletteVon, umrisspalette } from './stil';

  let {
    karte, layout, mindestschrift, bearbeitbar = false, druck = false, digital = false, svg = $bindable(), ebene,
  }: {
    karte: Karte;
    layout: Layout;
    mindestschrift: number;
    /** Kennzeichnet alle Teile für den Editor und macht sie mit der Tastatur erreichbar. */
    bearbeitbar?: boolean;
    /** Zeigt das Blatt so, wie es gedruckt wird: Fassung und weißer Rand aus karte.druck */
    druck?: boolean;
    /** Für die Kinder-Ansicht: antippbare Objekte mit Zeichen für die Einschätzung, ohne Namensfeld */
    digital?: boolean;
    svg?: SVGSVGElement;
    /** Griffe und Rahmen des Editors, über der Karte */
    ebene?: Snippet;
  } = $props();

  const sichtbar = (art: Teilart, id: string) => !karte.ausgeblendet.includes(schluesselVon(art, id)!);
  const teil = (art: Teilart, id: string, name: string) =>
    bearbeitbar ? { 'data-art': art, 'data-id': id, tabindex: 0, role: 'button', 'aria-label': name } : {};

  const namensfeld = $derived(karte.druck.namensfeld && !digital);
  const antippbar = (id: string, text: string) => (digital ? { 'data-kompetenz': id, tabindex: 0, role: 'button', 'aria-label': text } : {});
  const legendentexte = $derived(digital ? Object.fromEntries(STUFEN.map((stufe) => [`data-${stufe}`, karte.legende[stufe]])) : {});

  const s = $derived(layout.massstab);
  const f = $derived(flaeche(layout.ausrichtung));
  const sz = $derived(szenario(karte.szenario.id));
  const weg = $derived(wegart(sz, karte.szenario.wegart));
  const umriss = $derived(druck && karte.druck.fassung === 'anmalen');
  const leer = $derived(druck && karte.druck.fassung === 'leer');
  const zugabe = $derived(druck ? zugabeVon(karte) : { anschnitt: 0, aussen: 0 });
  const blatt = $derived(druck ? kartenausschnitt(karte.papier.format, layout.ausrichtung, zugabe.aussen) : { x: 0, y: 0, ...f, rand: 0, mm: 1 });
  /** Weiß um die Karte: der Rand auf dem Papier oder der Platz für die Schnittmarken */
  const weiss = $derived(
    !druck ? 0 : zugabe.anschnitt ? (zugabe.aussen - zugabe.anschnitt) * blatt.mm : karte.druck.rand || wirksam(karte.papier.format, karte.druck.kacheln) ? blatt.rand : 0,
  );
  /** Zwei Striche je Ecke, 5 mm lang und 1 mm neben dem Anschnitt */
  const schnittmarken = $derived.by(() => {
    if (zugabe.aussen <= zugabe.anschnitt) return '';
    const { x, y, b, h, mm } = blatt;
    const [a, von, lang] = [zugabe.aussen * mm, (zugabe.aussen - zugabe.anschnitt - 6) * mm, 5 * mm];
    const quer = [y + a, y + h - a].map((sy) => `M${x + von} ${sy}h${lang}M${x + b - von} ${sy}h${-lang}`);
    const hoch = [x + a, x + b - a].map((sx) => `M${sx} ${y + von}v${lang}M${sx} ${y + h - von}v${-lang}`);
    return [...quer, ...hoch].join('');
  });
  const palette = $derived(umriss ? umrisspalette(paletteVon(karte)) : paletteVon(karte));
  const kopfSchrift = $derived(familie(karte.gestaltung.schrift.ueberschrift));
  const textSchrift = $derived(familie(karte.gestaltung.schrift.text));
  /** So groß passen auf jedes Schild zwei Zeilen. Nur längere Namen werden einzeln verkleinert. */
  const ZWEIZEILIG = 3.7;
  const kopfMessen = $derived(messenMit(karte.gestaltung.schrift.ueberschrift));
  const textMessen = $derived(messenMit(karte.gestaltung.schrift.text));

  const akzent = (i: number) => palette.akzente[karte.gestaltung.bereichsfarben ? i : 0]!;
  const stil = (i: number, von: Szenario = sz) => farbstil(palette, akzent(i).farbe, von, umriss);

  /** Rechnet das Textfeld einer Grafik in Millimeter auf der Karte um. */
  function feldAuf(g: GrafikTyp, p: Punkt, breite: number) {
    const m = breite / g.b;
    const t = g.textfeld ?? { x: 0, y: 0, b: g.b, h: g.h };
    return { x: p.x - breite / 2 + (t.x + t.b / 2) * m, y: p.y - (g.h * m) / 2 + (t.y + t.h / 2) * m, b: t.b * m, h: t.h * m };
  }

  const objekte = $derived(
    karte.bereiche.flatMap((b, i) =>
      b.kompetenzen.flatMap((k) => {
        const platz = layout.objekte[k.id];
        if (!platz) return [];
        const grafik = sz.objekte[platz.variante % sz.objekte.length]!;
        return [{ id: k.id, text: k.text, i, platz, grafik, feld: feldAuf(grafik, platz, OBJEKT.b * s) }];
      }),
    ),
  );
  /** Alle Textfelder werden auf das kleinste gerechnet, damit die Schrift einheitlich bleibt. */
  const feldB = $derived(Math.round(Math.min(...objekte.map((o) => o.feld.b)) * 1000) / 1000);
  const feldH = $derived(Math.round(Math.min(...objekte.map((o) => o.feld.h)) * 1000) / 1000);
  // Als Zeichenkette verglichen: Beim Verschieben wird der Textsatz nicht neu berechnet.
  const alleSaetze = $derived(JSON.stringify(objekte.map((o) => o.text)));
  const saetze = $derived(setzeTexte(JSON.parse(alleSaetze) as string[], { b: feldB, h: feldH }, textMessen, { max: 6.4 * s, min: mindestschrift }));

  const schilder = $derived(
    karte.bereiche.flatMap((b, i) => {
      const p = layout.schilder[b.id];
      return p && sichtbar('schild', b.id) ? [{ id: b.id, name: b.name, i, p, feld: feldAuf(sz.schild, p, SCHILD.b * s) }] : [];
    }),
  );
  const schildtexte = $derived(
    setzeTexte(schilder.map((x) => x.name), schilder[0]?.feld ?? { b: 1, h: 1 }, kopfMessen, { max: 8 * s, min: ZWEIZEILIG * s }),
  );
  const marken = $derived(
    ([['start', sz.start, layout.start], ['ziel', sz.ziel, layout.ziel]] as const).filter(([art]) => sichtbar('marke', art)).map(([art, grafik, p]) => {
      const feld = feldAuf(grafik, p, MARKE.b * s);
      return { art, grafik, p, feld, satz: setzeTexte([karte.beschriftung[art]], feld, kopfMessen, { max: 7 * s, min: 0 })[0]! };
    }),
  );
  const titel = $derived.by(() => {
    const platz = titelkasten(f, namensfeld);
    const satz = setzeTexte([karte.meta.titel], platz, kopfMessen, { max: 14, min: 0 })[0]!;
    const breite = Math.max(0, ...satz.zeilen.map(kopfMessen)) * satz.groesse;
    // In der Blattmitte, solange dort kein Namensfeld im Weg ist
    return { satz, y: platz.y, x: f.b / 2 + breite / 2 <= platz.x + platz.b / 2 ? f.b / 2 : platz.x };
  });
  const name = $derived.by(() => {
    const n = namensplatz(f);
    const links = n.x - n.b / 2;
    const linie = links + textMessen('Name:') * 6 + 2.5;
    const rechts = n.x + n.b / 2;
    const d = (rechts - linie) / 3;
    return { feld: n, links, y: n.y + 3, linie: `M${linie} ${n.y + 3.4}C${linie + d} ${n.y + 3} ${linie + 2 * d} ${n.y + 3.9} ${rechts} ${n.y + 3.3}` };
  });

  // Zuerst alle Konturen, dann alle Ränder und Flächen: So gehen die Abzweigungen nahtlos ineinander über.
  const wege = $derived.by(() => {
    const haupt = layout.wege.find((w) => w.id === 'haupt');
    const stiche = karte.bereiche.flatMap((b) =>
      b.kompetenzen.flatMap((k) => {
        const punkte = sichtbar('weg', b.id) && sichtbar('stich', k.id) ? stichweg(layout, k.id, b.id) : null;
        return punkte ? [{ id: `stich-${k.id}`, ...wegformen({ id: `stich-${k.id}`, punkte }, STICHWEG * s, s, undefined, null) }] : [];
      }),
    );
    const feste = [...layout.wege].reverse().filter((w) => sichtbar('weg', w.id)).map((w) => ({
      id: w.id,
      ...wegformen(w, (w === haupt ? HAUPTWEG : NEBENWEG) * s, s, weg.muster?.art, haupt && w !== haupt && sichtbar('weg', 'haupt') ? { punkte: haupt.punkte, breite: HAUPTWEG * s } : null),
    }));
    return [...stiche, ...feste];
  });
  /** Dekoration ist im Maßstab der Häuser gezeichnet: 100 Einheiten sind so breit wie ein Haus. */
  const deko = $derived(
    karte.deko.flatMap((d, index) => {
      const fund = dekoelement(d.asset);
      return fund ? [{ ...d, ...fund, index, breite: (fund.element.grafik.b / 100) * OBJEKT.b * s * d.skalierung }] : [];
    }),
  );

  // Kopien sind oft schwarz-weiß: Zum Anmalen steht die Farbe auch als Wort da.
  const ZEICHENFORM: Record<Stufe, string> = { gruen: 'M-0.45 0.05L-0.13 0.38L0.46 -0.34', gelb: 'M-0.52 0.14C-0.34 -0.3 -0.16 -0.22 0 0C0.16 0.22 0.34 0.3 0.52 -0.14', orange: 'M-0.45 0h0.01M0 0h0.01M0.45 0h0.01' };
  const FARBNAMEN = { gruen: 'Grün: ', gelb: 'Gelb: ', orange: 'Orange: ' };
  const legende = $derived.by(() => {
    const groesse = 5.2;
    const eintraege = STUFEN.map((farbe) => ({ stufe: farbe, farbe: LEGENDENFARBEN[farbe], text: (umriss ? FARBNAMEN[farbe] : '') + karte.legende[farbe] }));
    const breiten = eintraege.map((e) => textMessen(e.text) * groesse + 9);
    const luecke = 12;
    const gesamt = breiten.reduce((a, b) => a + b, 0) + luecke * 2;
    const m = Math.min(1, (f.b - 2 * SEITENRAND) / gesamt);
    let x = (f.b - gesamt * m) / 2;
    const y = f.h - SEITENRAND / 2 - LEGENDENHOEHE / 2;
    return eintraege.map((e, i) => {
      const hier = x;
      x += (breiten[i]! + luecke) * m;
      return { ...e, x: hier, y, m, groesse: groesse * m };
    });
  });
</script>

{#snippet zeilen(t: GesetzterText, x: number, y: number, farbe: string, schrift: string)}
  {#each leer ? [] : t.zeilen as zeile, i}
    <text
      {x}
      y={y + (i - (t.zeilen.length - 1) / 2) * t.groesse * ZEILENHOEHE + t.groesse * 0.34}
      font-size={t.groesse}
      font-family={schrift}
      fill={farbe}
      text-anchor="middle">{zeile}</text>
  {/each}
{/snippet}

<!-- Haken, Welle, drei Punkte: Die Einschätzung ist auch ohne Farbe zu erkennen. -->
{#snippet zeichen(stufe: Stufe, x: number, y: number, r: number)}
  <g transform="translate({x} {y}) scale({r})">
    <circle r="1" fill={LEGENDENFARBEN[stufe]} stroke={palette.kontur} stroke-width="0.18" />
    <path d={ZEICHENFORM[stufe]} fill="none" stroke={DUNKEL} stroke-width={stufe === 'orange' ? 0.3 : 0.24} stroke-linecap="round" stroke-linejoin="round" />
  </g>
{/snippet}

<svg bind:this={svg} xmlns="http://www.w3.org/2000/svg" viewBox="{blatt.x} {blatt.y} {blatt.b} {blatt.h}" role={bearbeitbar || digital ? 'group' : 'img'} aria-label={karte.meta.titel || 'Lernlandkarte'} {...legendentexte}>
  <rect x={blatt.x} y={blatt.y} width={blatt.b} height={blatt.h} fill={palette.hintergrund} />

  {#each wege as w (w.id)}<path data-rolle="kontur" d={w.kontur} fill={palette.kontur} />{/each}
  {#each wege as w (w.id)}<path data-rolle="rand" d={w.rand} fill={umriss ? '#ffffff' : weg.rand} />{/each}
  {#each wege as w (w.id)}<path data-rolle="weg" d={w.flaeche} fill={umriss ? '#ffffff' : weg.fuellung} />{/each}
  {#if weg.muster && !umriss}
    {#each wege as w (w.id)}{#if w.muster}<path data-rolle="muster" d={w.muster} fill={weg.muster.farbe} />{/if}{/each}
  {/if}
  {#if bearbeitbar}
    {#each wege as w (w.id)}
      {#if w.id.startsWith('stich-')}<path d={w.kontur} fill="transparent" {...teil('stich', w.id.slice(6), 'Stichweg')} />
      {:else}<path d={w.kontur} fill="transparent" {...teil('weg', w.id, w.id === 'haupt' ? 'Hauptweg' : `Weg ${karte.bereiche.find((b) => b.id === w.id)?.name ?? ''}`)} />{/if}
    {/each}
  {/if}

  {#each deko as d}
    <g transform="translate({d.x} {d.y}) rotate({d.drehung}) scale({d.gespiegelt ? -1 : 1} 1) translate({-d.x} {-d.y})" {...teil('deko', String(d.index), d.element.name)}>
      <Grafik grafik={d.element.grafik} x={d.x} y={d.y} breite={d.breite} stil={stil(0, d.szenario)} />
    </g>
  {/each}

  {#each marken as m (m.art)}
    <g {...teil('marke', m.art, m.art === 'start' ? 'Anfang des Weges' : 'Ende des Weges')}>
      <Grafik grafik={m.grafik} x={m.p.x} y={m.p.y} breite={MARKE.b * s} stil={stil(0)} />
      {@render zeilen(m.satz, m.feld.x, m.feld.y, palette.schrift, kopfSchrift)}
    </g>
  {/each}

  {#each schilder as x, n (x.id)}
    <g {...teil('schild', x.id, `Schild ${x.name}`)}>
      <Grafik grafik={sz.schild} x={x.p.x} y={x.p.y} breite={SCHILD.b * s} stil={stil(x.i)} />
      {@render zeilen(schildtexte[n]!, x.feld.x, x.feld.y, akzent(x.i).schrift, kopfSchrift)}
    </g>
  {/each}

  {#each objekte as o, n (o.id)}
    <g {...teil('objekt', o.id, o.text)} {...antippbar(o.id, o.text)}>
      <Grafik grafik={o.grafik} x={o.platz.x} y={o.platz.y} breite={OBJEKT.b * s} stil={stil(o.i)} />
      {@render zeilen(saetze[n]!, o.feld.x, o.feld.y, palette.schrift, textSchrift)}
      {#if digital}
        {#each STUFEN as stufe}
          <g data-zeichen={stufe}>{@render zeichen(stufe, o.platz.x + OBJEKT.b * s * 0.43, o.platz.y - OBJEKT.h * s * 0.38, 5.2 * s)}</g>
        {/each}
      {/if}
    </g>
    {#if bearbeitbar && saetze[n]!.zuKlein}
      <g class="warnung" transform="translate({o.platz.x + OBJEKT.b * s * 0.46} {o.platz.y - OBJEKT.h * s * 0.4}) scale({s})">
        <title>Dieser Satz ist zu lang und wird sehr klein gedruckt.</title>
        <circle r="5" fill="#b8433f" stroke="#fff" stroke-width="1" />
        <path d="M0 -2.8V0.6M0 2.6V2.7" stroke="#fff" stroke-width="1.5" stroke-linecap="round" />
      </g>
    {/if}
  {/each}

  {#if sichtbar('titel', 'titel')}<g {...teil('titel', 'titel', 'Titel')}>
    {#if bearbeitbar}<rect x="20" y="6" width={f.b - 40} height={TITELHOEHE - 10} fill="transparent" />{/if}
    {@render zeilen(titel.satz, titel.x, titel.y, palette.schriftAufHintergrund, kopfSchrift)}
  </g>{/if}

  {#if namensfeld}
    <g {...teil('name', 'name', 'Namensfeld')}>
      {#if bearbeitbar}<rect x={name.feld.x - name.feld.b / 2} y={name.feld.y - name.feld.h / 2} width={name.feld.b} height={name.feld.h} fill="transparent" />{/if}
      <text x={name.links} y={name.y} font-size="6" font-family={textSchrift} fill={palette.schriftAufHintergrund}>Name:</text>
      <path d={name.linie} fill="none" stroke={palette.schriftAufHintergrund} stroke-width="0.6" stroke-linecap="round" />
    </g>
  {/if}

  {#if karte.legende.an}
    <g {...teil('legende', 'legende', 'Legende')}>
    {#if bearbeitbar}<rect x="20" y={f.h - SEITENRAND / 2 - LEGENDENHOEHE} width={f.b - 40} height={LEGENDENHOEHE} fill="transparent" />{/if}
    {#each legende as e}
      {#if digital}{@render zeichen(e.stufe, e.x + 3 * e.m, e.y, 3.4 * e.m)}
      {:else}<circle cx={e.x + 3 * e.m} cy={e.y} r={2.8 * e.m} fill={e.farbe} stroke={palette.kontur} stroke-width="0.6" />{/if}
      <text x={e.x + 8 * e.m} y={e.y + e.groesse * 0.34} font-size={e.groesse} font-family={textSchrift} fill={palette.schriftAufHintergrund}>{e.text}</text>
    {/each}
    </g>
  {/if}
  {#if weiss}
    <path fill="#ffffff" fill-rule="evenodd" d="M{blatt.x} {blatt.y}h{blatt.b}v{blatt.h}h{-blatt.b}ZM{blatt.x + weiss} {blatt.y + weiss}h{blatt.b - 2 * weiss}v{blatt.h - 2 * weiss}h{2 * weiss - blatt.b}Z" />
  {/if}
  {#if schnittmarken}<path d={schnittmarken} fill="none" stroke="#000000" stroke-width={0.1 * blatt.mm} />{/if}
  {@render ebene?.()}
</svg>
