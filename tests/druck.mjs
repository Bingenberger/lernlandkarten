// Browserprobe für den Druck, Aufruf wie tests/browser.mjs. Braucht die poppler-Werkzeuge (pdfinfo, pdffonts, pdftotext, pdfimages, pdftoppm).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { beende, oeffneSeite } from './browserstart.mjs';

const bilder = process.argv[2];
const ordner = bilder ?? mkdtempSync(`${tmpdir()}/druckprobe-`);
const MASSE = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594] };
const werkzeug = (name, ...args) => execFileSync(name, args, { encoding: 'utf8' });
/** Andere Landschaften als das Dorf: nur A3, dafür mit allen Dekorationen */
async function probe(kurz, landschaft = 'Dorf') {
  const vor = landschaft === 'Dorf' ? '' : `${landschaft.toLowerCase()}-`;
  const { seite, probleme } = await oeffneSeite();
  const schritt = (name) => seite.getByRole('navigation').getByRole('button', { name }).click();
  const lade = async (knopf, als) => {
    const [d] = await Promise.all([seite.waitForEvent('download'), seite.getByRole('button', { name: knopf, exact: true }).click()]);
    const pfad = `${ordner}/${als}`;
    await d.saveAs(pfad);
    await seite.getByRole('button', { name: 'PDF herunterladen' }).waitFor();
    return { pfad, name: d.suggestedFilename().replaceAll('_', ' ') };
  };
  /** Anteil deutlich verschiedener Bildpunkte bei 1200 Punkten Breite. Ein Punkt Versatz (0,35 mm auf A3) gilt als Rundung. */
  const vergleiche = (a, b) => seite.evaluate(async (quellen) => {
    const daten = await Promise.all(quellen.map(async (q) => {
      const bild = new Image();
      bild.src = `data:image/png;base64,${q}`;
      await bild.decode();
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = Math.round((1200 * bild.height) / bild.width);
      const k = c.getContext('2d');
      k.imageSmoothingQuality = 'high';
      k.fillStyle = '#fff';
      k.fillRect(0, 0, c.width, c.height);
      k.drawImage(bild, 0, 0, c.width, c.height);
      return k.getImageData(0, 0, c.width, c.height).data;
    }));
    // Leicht weichzeichnen, sonst zählt jede anders geglättete Kante als Unterschied
    const weich = (von) => {
      const nach = new Float32Array(von.length);
      for (let i = 4804; i < von.length - 4804; i++) {
        let summe = 0;
        for (const z of [-4800, 0, 4800]) summe += von[i + z - 4] + von[i + z] + von[i + z + 4];
        nach[i] = summe / 9;
      }
      return nach;
    };
    const [p, q] = daten.map((d) => weich(weich(d)));
    const hoehe = Math.min(p.length, q.length) / 4800;
    const abstand = (i, j) => (Math.abs(p[i] - q[j]) + Math.abs(p[i + 1] - q[j + 1]) + Math.abs(p[i + 2] - q[j + 2])) / 3;
    let anders = 0;
    for (let y = 3; y < hoehe - 3; y++)
      for (let x = 3; x < 1197; x++) {
        const i = 4 * (y * 1200 + x);
        let kleinster = abstand(i, i);
        for (let dy = -1; dy <= 1 && kleinster > 30; dy++) for (let dx = -1; dx <= 1; dx++) kleinster = Math.min(kleinster, abstand(i, i + 4 * (dy * 1200 + dx)));
        if (kleinster > 30) anders++;
      }
    return anders / (1200 * hoehe);
  }, [a, b].map((p) => readFileSync(p).toString('base64')));

  if (landschaft === 'Schriften') return schriftenprobe();

  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await schritt('Kompetenzen');
  const liste = readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8');
  await seite.getByLabel('Liste einfügen').fill(`${liste}\n\nMiteinander\nIch lese mit Paweł und Ayşe „laut“ – zu 100 %.\nIch freue mich 😀.`);
  await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
  await schritt('Karte');
  if (landschaft === 'Dorf') {
    await seite.getByRole('button', { name: 'Kirche hinzufügen' }).click();
    await seite.getByRole('button', { name: 'Spiegeln' }).click();
  } else {
    await schritt('Aussehen');
    await seite.getByRole('radio', { name: landschaft, exact: true }).check();
    await schritt('Karte');
    const knoepfe = seite.locator('.fundus button');
    assert.ok((await knoepfe.count()) >= 12);
    for (const k of await knoepfe.all()) await k.click();
    assert.equal(await seite.locator('.kartenblatt [data-art=deko]').count(), await knoepfe.count());
  }
  await seite.getByRole('button', { name: 'Weiter zum Drucken' }).click();
  await seite.getByLabel('Namensfeld für das Kind').check();
  const vorschau = seite.locator('.vorschau svg');
  const fotografiere = async (name) => {
    // Der 2 Pixel breite Rahmen gehört zur Oberfläche, nicht zum Blatt
    // Beim Scrollen wandert die Vorschau mit, das Foto der ganzen Seite beginnt aber oben
    await seite.evaluate(() => scrollTo(0, 0));
    const r = await vorschau.boundingBox();
    await seite.screenshot({ path: `${ordner}/${name}.png`, fullPage: true, clip: { x: r.x + 2, y: r.y + 2, width: r.width - 4, height: r.height - 4 } });
  };
  await seite.screenshot({ path: `${ordner}/seite-${vor}${kurz}.png`, fullPage: true });

  await seite.locator(`input[name=fassung][value=${kurz}]`).check();
  for (const [format, [b, h]] of Object.entries(MASSE).filter(([f]) => landschaft === 'Dorf' || f === 'A3')) {
    await seite.getByLabel('Größe').selectOption(format);
    const { pfad, name } = await lade('PDF herunterladen', `${vor}${kurz}-${format}.pdf`);
    assert.equal(name, `Meine Lernlandkarte (${format}${{ farbig: '', anmalen: ', zum Anmalen', leer: ', leer' }[kurz]}).pdf`);
    const info = werkzeug('pdfinfo', pfad);
    assert.match(info, /Pages:\s+1\n/);
    const [, pb, ph] = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info);
    assert.ok(Math.abs((pb / 72) * 25.4 - b) < 0.1 && Math.abs((ph / 72) * 25.4 - h) < 0.1, `${format}: ${pb} x ${ph}`);
    // Zwei Kopfzeilen, danach je Schrift eine Zeile: emb sub uni
    const schriften = werkzeug('pdffonts', pfad).trim().split('\n').slice(2);
    assert.ok(schriften.length >= 1);
    for (const s of schriften) assert.match(s, /\byes\s+(yes|no)\s+yes\b/, s);
    assert.equal(werkzeug('pdfimages', '-list', pfad).trim().split('\n').length, 2, 'enthält Pixelbilder');
    assert.ok(statSync(pfad).size < 1_000_000, String(statSync(pfad).size));
    const text = werkzeug('pdftotext', '-layout', pfad, '-');
    for (const t of ['Name:', 'Das kann ich sicher']) assert.ok(text.includes(t), `${t} fehlt in ${kurz} ${format}`);
    for (const t of ['Meine Lernlandkarte', 'Paweł', 'Ayşe', '„laut“', 'Rechtschreiben', 'Start']) assert.equal(text.includes(t), kurz !== 'leer', `${t} in ${kurz} ${format}`);
    assert.equal(text.includes('Grün: Das kann'), kurz === 'anmalen');
    assert.equal((await seite.getByRole('status').allTextContents()).some((t) => t.includes('😀')), kurz !== 'leer');
  }
  // Vorschau, PNG und PDF zeigen dasselbe
  await seite.getByLabel('Größe').selectOption('A3');
  await fotografiere(`${vor}${kurz}-vorschau`);
  const png = (await lade('Bild (PNG)', `${vor}${kurz}.png`)).pfad;
  const kopf = readFileSync(png);
  assert.deepEqual([kopf.readUInt32BE(16), kopf.readUInt32BE(20)], [4961, 3508]);
  werkzeug('pdftoppm', '-png', '-singlefile', '-scale-to-x', '2400', '-scale-to-y', '-1', `${ordner}/${vor}${kurz}-A3.pdf`, `${ordner}/${vor}${kurz}-pdf`);
  const v = { pdf: await vergleiche(png, `${ordner}/${vor}${kurz}-pdf.png`), vorschau: await vergleiche(png, `${ordner}/${vor}${kurz}-vorschau.png`) };
  assert.ok(v.pdf < 0.001 && v.vorschau < 0.001, JSON.stringify(v));
  // Gegenprobe: Eine andere Fassung muss der Vergleich bemerken
  await seite.locator(`input[name=fassung][value=${kurz === 'leer' ? 'farbig' : 'leer'}]`).check();
  await fotografiere(`${vor}${kurz}-gegenprobe`);
  const falsch = await vergleiche(png, `${ordner}/${vor}${kurz}-gegenprobe.png`);
  console.log(vor + kurz, JSON.stringify({ ...v, falsch }));
  assert.ok(falsch > 0.01, String(falsch));
  await seite.locator(`input[name=fassung][value=${kurz}]`).check();

  const svg = readFileSync((await lade('SVG', `${vor}${kurz}.svg`)).pfad, 'utf8');
  assert.match(svg, /width="420mm" height="297mm"/);
  for (const verboten of ['var(', '<text', 'style=', '<!--', 'data-', 'http://www.w3.org/1999/xhtml']) assert.ok(!svg.includes(verboten), `${verboten} in ${kurz}.svg`);
  if (kurz === 'anmalen') {
    // Außer Weiß kommen nur Linien, Schrift und die drei Farben der Legende vor
    const flaechen = new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
    for (const f of ['#ffffff', '#6fbf5a', '#ffd93b', '#f7943d']) assert.ok(flaechen.delete(f), f);
    assert.ok(flaechen.size <= 2, [...flaechen].join(' '));
  }
  if (kurz === 'farbig' && landschaft === 'Dorf') await randUndHochformat();
  assert.deepEqual(probleme, []);

  /** Mit jeder zusätzlichen Schrift zeigen Vorschau, PDF und Bild dasselbe, und das PDF enthält die Schrift. */
  async function schriftenprobe() {
    await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
    await schritt('Kompetenzen');
    await seite.getByLabel('Liste einfügen').fill(`${readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8')}\n\nSchiff und Kaffee\nIch lese mit Paweł „fließend“ – Affe, Bett, Ball, Giraffe.`);
    await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
    const foto = async (name) => {
      await seite.evaluate(() => scrollTo(0, 0));
      const b = await seite.locator('.vorschau svg').boundingBox();
      await seite.screenshot({ path: `${ordner}/${name}.png`, fullPage: true, clip: { x: b.x + 2, y: b.y + 2, width: b.width - 4, height: b.height - 4 } });
      return `${ordner}/${name}.png`;
    };
    let vorige = null;
    for (const id of ['grundschrift', 'abeezee', 'patrick-hand', 'atkinson', 'fredoka', 'grandstander']) {
      await schritt('Aussehen');
      await seite.getByLabel('Titel und Schilder').selectOption(id);
      await seite.getByLabel('Ich-kann-Sätze').selectOption(id);
      if (id === 'grundschrift') await seite.screenshot({ path: `${ordner}/seite-schriften.png`, fullPage: true });
      await schritt('Drucken');
      const vorschau = await foto(`schrift-${id}-vorschau`);
      const png = (await lade('Bild (PNG)', `schrift-${id}.png`)).pfad;
      const { pfad } = await lade('PDF herunterladen', `schrift-${id}.pdf`);
      const schriften = werkzeug('pdffonts', pfad);
      assert.ok(schriften.includes(`\n${id} `), schriften);
      for (const s of schriften.trim().split('\n').slice(2)) assert.match(s, /\byes\s+(yes|no)\s+yes\b/, s);
      assert.match(werkzeug('pdftotext', '-layout', pfad, '-'), /Meine Lernlandkarte/);
      werkzeug('pdftoppm', '-png', '-singlefile', '-scale-to-x', '2400', '-scale-to-y', '-1', pfad, `${ordner}/schrift-${id}-pdf`);
      const v = { pdf: await vergleiche(png, `${ordner}/schrift-${id}-pdf.png`), vorschau: await vergleiche(png, vorschau), vorige: vorige && (await vergleiche(png, vorige)) };
      console.log(id, JSON.stringify(v));
      assert.ok(v.pdf < 0.001 && v.vorschau < 0.001, `${id}: ${JSON.stringify(v)}`);
      // Gegenprobe: Eine andere Schrift muss der Vergleich bemerken
      assert.ok(vorige === null || v.vorige > 0.002, `${id}: ${JSON.stringify(v)}`);
      vorige = png;
    }
    assert.deepEqual(probleme, []);
  }

  /** Schneidet und klebt die Blätter wie auf dem Klebeplan und vergleicht mit der ganzen Karte. Maße hier von Hand gerechnet. */
  async function kachelprobe() {
    await seite.getByLabel('Größe').selectOption('A3');
    assert.deepEqual(await seite.getByLabel('Drucken auf').locator('option').allTextContents(), ['einem Blatt A3', '3 Blättern A4 zum Zusammenkleben']);
    for (const fall of [
      { format: 'A1', auf: 'A4', b: 297, h: 210, nx: 3, ny: 3, sx: 272, sy: 192, links: 10, oben: 5 },
      { format: 'A3', auf: 'A4', b: 210, h: 297, nx: 3, ny: 1, sx: 105, sy: 0, links: 10, oben: 0 },
    ]) {
      const { format, auf, b, h, nx, ny } = fall;
      await seite.getByLabel('Größe').selectOption(format);
      await seite.getByLabel('Drucken auf').selectOption(auf);
      assert.equal(await seite.getByLabel('Weißer Rand').count(), 0);
      assert.equal(await seite.locator('.kacheln span').count(), nx * ny);
      const als = `kacheln-${format}`;
      // Das Auswahlfeld bleibt in seiner Spalte, auf dem Handy liegen die Linien weiter auf der Karte
      const lage = () => seite.evaluate(() => {
        const r = (q) => document.querySelector(q).getBoundingClientRect();
        const [v, k, w, e] = [r('.vorschau svg'), r('.kacheln'), r('.umbruch select'), r('.einstellungen')];
        return { linien: Math.max(Math.abs(v.left - k.left), Math.abs(v.top - k.top), Math.abs(v.right - k.right), Math.abs(v.bottom - k.bottom)), auswahl: w.right - e.right };
      });
      const gross = seite.viewportSize();
      for (const width of [390, gross.width]) {
        await seite.setViewportSize({ ...gross, width });
        const l = await lage();
        assert.ok(l.linien < 3 && l.auswahl < 1, `${width}: ${JSON.stringify(l)}`);
      }
      await seite.screenshot({ path: `${ordner}/seite-${als}.png`, fullPage: true });
      const { pfad, name } = await lade('PDF herunterladen', `${als}.pdf`);
      assert.equal(name, `Meine Lernlandkarte (${format} auf ${auf}-Blättern).pdf`);
      const info = werkzeug('pdfinfo', '-f', '1', '-l', '99', pfad);
      const seiten = [...info.matchAll(/Page\s+\d+ size:\s+([\d.]+) x ([\d.]+)/g)].map((t) => [t[1], t[2]].map((w) => Math.round((w / 72) * 25.4)));
      assert.deepEqual(seiten, Array(nx * ny + 1).fill([b, h]));
      assert.ok(statSync(pfad).size < 2_500_000, String(statSync(pfad).size));
      for (const s of werkzeug('pdffonts', pfad).trim().split('\n').slice(2)) assert.match(s, /\byes\s+(yes|no)\s+yes\b/, s);
      const texte = werkzeug('pdftotext', '-layout', pfad, '-').split('\f');
      assert.match(texte[0], /Klebeplan[^]*Tatsächliche Größe[^]*10 cm/);
      for (let i = 1; i <= nx * ny; i++) assert.equal(texte.filter((t) => t.includes(`Blatt ${i} von ${nx * ny}`)).length, 1);

      werkzeug('pdftoppm', '-png', '-r', '80', pfad, `${ordner}/${als}`);
      const stellen = String(nx * ny + 1).length;
      const blaetter = Array.from({ length: nx * ny }, (_, i) => readFileSync(`${ordner}/${als}-${String(i + 2).padStart(stellen, '0')}.png`).toString('base64'));
      const klebe = (versatz) => seite.evaluate(async ({ blaetter, fall }) => {
        const { b, h, nx, ny, sx, sy } = fall;
        const c = document.createElement('canvas');
        c.width = 2400;
        const m = 2400 / (sx * (nx - 1) + b);
        c.height = Math.round((sy * (ny - 1) + h) * m);
        const k = c.getContext('2d');
        for (const [i, q] of blaetter.entries()) {
          const bild = new Image();
          bild.src = `data:image/png;base64,${q}`;
          await bild.decode();
          const [spalte, reihe] = [i % nx, Math.floor(i / nx)];
          const [links, oben] = [spalte ? fall.links : 0, reihe ? fall.oben : 0];
          k.save();
          k.beginPath();
          k.rect((spalte * sx + links) * m, (reihe * sy + oben) * m, (b - links) * m, (h - oben) * m);
          k.clip();
          k.drawImage(bild, spalte * sx * m, reihe * sy * m, b * m, h * m);
          k.restore();
        }
        return c.toDataURL('image/png').split(',')[1];
      }, { blaetter, fall: { ...fall, sx: fall.sx + versatz } });
      writeFileSync(`${ordner}/${als}-geklebt.png`, Buffer.from(await klebe(0), 'base64'));
      writeFileSync(`${ordner}/${als}-schief.png`, Buffer.from(await klebe(-3), 'base64'));
      const ganz = (await lade('Bild (PNG)', `${als}-ganz.png`)).pfad;
      const abweichung = await vergleiche(ganz, `${ordner}/${als}-geklebt.png`);
      console.log(als, abweichung, statSync(pfad).size);
      assert.ok(abweichung < 0.001, String(abweichung));
      const schief = await vergleiche(ganz, `${ordner}/${als}-schief.png`);
      assert.ok(schief > 0.01, String(schief));
    }
    await seite.getByLabel('Drucken auf').selectOption('');
  }

  /** Maße hier von Hand gerechnet. Nach dem Schneiden muss genau die randlose Karte übrig bleiben. */
  async function anschnittprobe() {
    const ganz = (await lade('Bild (PNG)', 'randlos.png')).pfad;
    await seite.getByLabel('Mit Anschnitt').check();
    for (const { als, aussen } of [{ als: 'anschnitt', aussen: 3 }, { als: 'schnittmarken', aussen: 10 }]) {
      if (aussen === 10) await seite.getByLabel('Schnittmarken').check();
      const lage = await seite.evaluate(() => {
        const [v, s] = ['.vorschau svg', '.schnitt'].map((q) => document.querySelector(q).getBoundingClientRect());
        return { links: (s.left - v.left - 2) / (v.width - 4), oben: (s.top - v.top - 2) / (v.height - 4) };
      });
      assert.ok(Math.abs(lage.links - aussen / (420 + 2 * aussen)) < 0.003 && Math.abs(lage.oben - aussen / (297 + 2 * aussen)) < 0.003, JSON.stringify(lage));
      await seite.screenshot({ path: `${ordner}/seite-${als}.png`, fullPage: true });
      const { pfad, name } = await lade('PDF herunterladen', `${als}.pdf`);
      assert.equal(name, 'Meine Lernlandkarte (A3 mit Anschnitt).pdf');
      const kasten = (art) => new RegExp(`${art}:\\s+([\\d. ]+)`).exec(werkzeug('pdfinfo', '-box', pfad))[1].trim().split(/\s+/).map((w) => (w / 72) * 25.4);
      const [b, h] = [420 + 2 * aussen, 297 + 2 * aussen];
      for (const [art, r] of [['MediaBox', 0], ['TrimBox', aussen], ['BleedBox', aussen - 3]])
        kasten(art).forEach((w, i) => assert.ok(Math.abs(w - [r, r, b - r, h - r][i]) < 0.1, `${als} ${art}: ${w}`));
      // 254 dpi: zehn Punkte je Millimeter
      const punkt = (x, y) => [...execFileSync('pdftoppm', ['-r', '254', '-x', String(x * 10), '-y', String(y * 10), '-W', '1', '-H', '1', pfad]).subarray(-3)];
      const farbig = (p) => p.every((w, i) => Math.abs(w - [0xe4, 0xef, 0xd3][i]) <= 2);
      const r = aussen - 3;
      for (const [x, y] of [[r + 0.5, r + 0.5], [b - r - 0.5, h - r - 0.5]]) assert.ok(farbig(punkt(x, y)), `${als} ${x} ${y}`);
      if (r) for (const [x, y] of [[r - 0.5, r - 0.5], [b - r + 0.5, h - r + 0.5]]) assert.deepEqual(punkt(x, y), [255, 255, 255]);
      const svg = readFileSync((await lade('SVG', `${als}.svg`)).pfad, 'utf8');
      assert.ok(svg.includes(`width="${b}mm" height="${h}mm"`));
      // Zuschneiden und mit der randlosen Karte vergleichen, einmal absichtlich ohne Schnitt
      const png = (await lade('Bild (PNG)', `${als}.png`)).pfad;
      const schneide = async (rand, ziel) => {
        const d = await seite.evaluate(async ({ q, x, y }) => {
          const bild = new Image();
          bild.src = `data:image/png;base64,${q}`;
          await bild.decode();
          const c = document.createElement('canvas');
          [c.width, c.height] = [2400, Math.round((2400 * 297) / 420)];
          const [dx, dy] = [x * bild.width, y * bild.height];
          c.getContext('2d').drawImage(bild, dx, dy, bild.width - 2 * dx, bild.height - 2 * dy, 0, 0, c.width, c.height);
          return c.toDataURL('image/png').split(',')[1];
        }, { q: readFileSync(png).toString('base64'), x: rand / b, y: rand / h });
        writeFileSync(`${ordner}/${ziel}`, Buffer.from(d, 'base64'));
        return vergleiche(ganz, `${ordner}/${ziel}`);
      };
      const [gut, falsch] = [await schneide(aussen, `${als}-geschnitten.png`), await schneide(0, `${als}-ungeschnitten.png`)];
      console.log(als, gut, falsch);
      assert.ok(gut < 0.001 && falsch > 0.01, `${gut} ${falsch}`);
    }
    await seite.getByLabel('Schnittmarken').uncheck();
    await seite.getByLabel('Farbe bis zur Kante').check();
  }

  async function randUndHochformat() {
    // Ohne weißen Rand reicht die Farbe bis an die Ecke, mit Rand ist sie weiß
    await seite.locator('input[name=fassung][value=farbig]').check();
    const ecke = async (als) => {
      const { pfad } = await lade('PDF herunterladen', `${als}.pdf`);
      return execFileSync('pdftoppm', ['-r', '50', '-x', '1', '-y', '1', '-W', '1', '-H', '1', pfad]).subarray(-3);
    };
    assert.deepEqual([...(await ecke('rand'))], [255, 255, 255]);
    await seite.getByLabel('Farbe bis zur Kante').check();
    // PDF-Farben haben zwei Nachkommastellen, deshalb sind zwei Stufen Abweichung erlaubt
    [...(await ecke('randlos'))].forEach((w, i) => assert.ok(Math.abs(w - [0xe4, 0xef, 0xd3][i]) <= 2, String(w)));

    await anschnittprobe();
    await kachelprobe();

    // Hochformat mit langem Titel: Er weicht dem Namensfeld aus
    await schritt('Grunddaten');
    await seite.getByLabel('Titel auf der Karte').fill('Unsere große Lernlandkarte Deutsch für die Klasse 1b');
    await schritt('Karte');
    await seite.getByLabel('Ausrichtung').selectOption('hoch');
    if (await seite.getByRole('dialog').isVisible()) await seite.getByRole('dialog').getByRole('button', { name: 'Neu anordnen' }).click();
    await schritt('Drucken');
    await seite.getByLabel('Größe').selectOption('A4');
    const kaesten = await seite.evaluate(() => {
      const texte = [...document.querySelectorAll('.vorschau svg text')];
      const r = (t) => t.getBoundingClientRect();
      return { titel: Math.max(...texte.filter((t) => /Unsere|Klasse 1b/.test(t.textContent)).map((t) => r(t).right)), name: r(texte.find((t) => t.textContent === 'Name:')).left };
    });
    assert.ok(kaesten.titel < kaesten.name, JSON.stringify(kaesten));
    const hoch = await lade('PDF herunterladen', 'hoch.pdf');
    assert.match(werkzeug('pdfinfo', hoch.pfad), /Page size:\s+595\.\d+ x 841\.\d+/);
    werkzeug('pdftoppm', '-png', '-singlefile', '-r', '110', hoch.pfad, `${ordner}/hoch`);

    // Das Namensfeld lässt sich auch auf der Karte löschen
    await schritt('Karte');
    await seite.locator('[data-art=name]').focus();
    await seite.keyboard.press('Delete');
    await schritt('Drucken');
    assert.equal(await seite.getByLabel('Namensfeld für das Kind').isChecked(), false);
  }
}

try {
  await Promise.all([probe('farbig'), probe('anmalen'), probe('leer'), probe('anmalen', 'Wald')]);
  // Nacheinander in zwei Gruppen, damit der Rechner nicht überlastet wird
  await Promise.all([probe('farbig', 'Inseln'), probe('farbig', 'Bergpfad'), probe('farbig', 'Weltraum'), probe('farbig', 'Bauernhof'), probe('farbig', 'Schriften')]);
  console.log('Druckprobe bestanden');
} finally {
  await beende();
  if (!bilder) rmSync(ordner, { recursive: true });
}
