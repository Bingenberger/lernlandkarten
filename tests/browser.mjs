// Browserprobe gegen das fertige Build: PW_PATH=<Pfad zu playwright> node tests/browser.mjs [Ordner für Bilder]
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { beende, oeffneSeite } from './browserstart.mjs';

const bilder = process.argv[2];
try {
  const { seite, probleme } = await oeffneSeite();
  const bild = async (name) => bilder && seite.screenshot({ path: `${bilder}/${name}.png`, fullPage: true });
  const schritt = (name) => seite.getByRole('navigation').getByRole('button', { name }).click();
  const texte = () => seite.locator('.kartenblatt svg text').allTextContents();

  await bild('1-liste');
  const oben = await seite.evaluate(() => [...document.querySelectorAll('.knopfreihe > *')].map((k) => Math.round(k.getBoundingClientRect().top)));
  assert.equal(new Set(oben).size, 1, `Knöpfe auf verschiedener Höhe: ${oben}`);
  const links = await seite.evaluate(() => ['main h1', '.rechtliches a'].map((k) => Math.round(document.querySelector(k).getBoundingClientRect().left)));
  assert.equal(links[0], links[1], 'Rechtliches steht nicht linksbündig');
  for (const [name, inhalt] of [['Impressum', 'Angaben gemäß § 5 DDG'], ['Datenschutz', 'Speicherung in deinem Browser']]) {
    await seite.getByRole('link', { name }).click();
    await seite.getByRole('heading', { name, exact: true }).waitFor();
    await seite.getByRole('heading', { name: inhalt }).waitFor();
    await bild(`1-${name.toLowerCase()}`);
    await seite.getByRole('link', { name: 'Zurück zu den Lernlandkarten' }).click();
  }
  await seite.getByRole('link', { name: 'Lizenzen der Schriften und Programme' }).click();
  await seite.getByRole('heading', { name: 'Lizenzen' }).waitFor();
  const lizenzen = await seite.locator('details').allTextContents();
  for (const t of ['SIL Open Font License, Version 1.1', 'The ABeeZee Project Authors', 'Braille Institute', 'DISCLAIMER', 'jspdf', 'svelte', 'opentype.js']) assert.ok(lizenzen.some((l) => l.includes(t)), `${t} fehlt auf der Lizenzseite`);
  await seite.getByText('Gruschudru Basic, Andika, Playwrite DE Grund').click();
  await bild('1-lizenzen');
  await seite.getByRole('link', { name: 'Zurück zu den Lernlandkarten' }).click();
  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await seite.getByLabel('Fach').fill('Deutsch');
  await seite.getByLabel('Klasse').fill('1');
  assert.equal(await seite.getByLabel('Titel auf der Karte').inputValue(), 'Meine Lernlandkarte Deutsch – Klasse 1');
  await seite.getByRole('button', { name: 'Weiter zu Kompetenzen' }).click();
  await seite.getByLabel('Liste einfügen').fill(readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8'));
  await bild('2-einlesen');
  await schritt('Grunddaten');
  await schritt('Kompetenzen');
  assert.match(await seite.getByLabel('Liste einfügen').inputValue(), /Rechtschreiben/);
  await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
  assert.equal(await seite.getByLabel('Name des Bereichs').count(), 4);
  await seite.getByLabel('Name des Bereichs').first().fill('Leseweg');
  await bild('3-vorschau');
  await schritt('Aussehen');
  await seite.locator('.blatt svg').waitFor();
  await bild('4-aussehen');
  await schritt('Karte');
  await seite.locator('.kartenblatt svg').waitFor();
  assert.ok((await texte()).includes('Leseweg'));
  await bild('5-karte');

  // Kein Text ragt aus seinem Kasten
  const zuBreit = () => seite.evaluate(() => {
    const felder = [...document.querySelectorAll('.kartenblatt [data-rolle=textfeld]')].map((f) => f.getBoundingClientRect());
    return [...document.querySelectorAll('.kartenblatt svg text')].filter((t) => {
      const r = t.getBoundingClientRect();
      const feld = felder.find((f) => r.x + r.width / 2 > f.left && r.x + r.width / 2 < f.right && r.y + r.height / 2 > f.top && r.y + r.height / 2 < f.bottom);
      return feld && (r.left < feld.left - 1.5 || r.right > feld.right + 1.5);
    }).map((t) => t.textContent);
  });
  assert.deepEqual(await zuBreit(), []);

  // Szenariowechsel lässt die Positionen unberührt
  const stand = () => seite.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('lernlandkarte:'));
    return JSON.parse(localStorage.getItem(k)).karte;
  });
  await seite.waitForTimeout(500);
  const vorher = await stand();
  await schritt('Aussehen');
  const waehleAussehen = (name) => seite.getByRole('radio', { name, exact: true }).check();
  const hintergruende = [];
  for (const name of ['Inseln', 'Bergpfad', 'Weltraum', 'Bauernhof', 'Wald']) {
    await waehleAussehen(name);
    await schritt('Karte');
    assert.deepEqual(await zuBreit(), [], name);
    await bild(`6-${name.toLowerCase()}`);
    await seite.waitForTimeout(500);
    const k = await stand();
    assert.equal(k.szenario.id, name.toLowerCase());
    assert.deepEqual(k.layout, vorher.layout, name);
    hintergruende.push(k.gestaltung.hintergrund);
    await schritt('Aussehen');
  }
  assert.deepEqual(hintergruende, ['#cde7ee', '#dcecf5', '#d3d6f0', '#f6ecd2', '#e4efd3']);
  // Eine selbst gewählte Farbe bleibt beim Wechsel der Landschaft
  await waehleAussehen('Rosa');
  await waehleAussehen('Inseln');
  assert.equal(await seite.getByRole('radio', { name: 'Rosa', exact: true }).isChecked(), true);
  await waehleAussehen('Wiese');
  await waehleAussehen('Wald');
  await schritt('Karte');
  await seite.waitForTimeout(500);
  const nachher = await stand();
  assert.equal(nachher.szenario.id, 'wald');
  assert.deepEqual(nachher.layout, vorher.layout);
  assert.deepEqual(nachher.bereiche, vorher.bereiche);

  await seite.getByLabel('Ausrichtung').selectOption('hoch');
  await seite.getByLabel('Papier').selectOption('A4');
  await bild('7-hoch-a4');

  // Neu laden, sichern, wieder einlesen
  await seite.waitForTimeout(500);
  await seite.reload();
  await seite.getByRole('button', { name: 'Meine Lernlandkarte Deutsch – Klasse 1' }).click();
  assert.ok((await texte()).includes('Leseweg'));
  const [download] = await Promise.all([seite.waitForEvent('download'), seite.getByRole('button', { name: 'Als Datei sichern' }).click()]);
  assert.equal(download.suggestedFilename().replaceAll('_', ' '), 'Meine Lernlandkarte Deutsch – Klasse 1.lernlandkarte.json');
  const datei = await download.path();
  assert.deepEqual(JSON.parse(readFileSync(datei, 'utf8')), await stand());
  await seite.getByRole('button', { name: 'Meine Karten' }).click();
  await seite.getByLabel('Kartendatei öffnen').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: readFileSync(datei) });
  await seite.locator('.kartenblatt svg').waitFor();
  await seite.getByRole('button', { name: 'Meine Karten' }).click();
  assert.equal(await seite.locator('.liste li').count(), 2);
  await seite.getByLabel('Kartendatei öffnen').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('quatsch') });
  await seite.getByText('nicht lesbar').waitFor();
  await seite.locator('.liste li').first().getByRole('button', { name: 'Löschen' }).click();
  assert.equal(await seite.locator('.liste li').count(), 1);
  await seite.getByRole('button', { name: 'Rückgängig' }).click();
  assert.equal(await seite.locator('.liste li').count(), 2);

  // Dekoration aus einer Kartendatei wird gezeichnet, Unbekanntes übergangen
  await seite.getByRole('button', { name: 'Meine Lernlandkarte Deutsch – Klasse 1' }).first().click();
  const mitDeko = JSON.parse(readFileSync(datei, 'utf8'));
  mitDeko.papier = vorher.papier;
  mitDeko.layout = vorher.layout;
  mitDeko.szenario = { id: 'dorf', wegart: 'schotter' };
  mitDeko.deko = [['kirche', 205, 88], ['teich', 210, 232], ['baum', 32, 100], ['sonne', 28, 52], ['spielplatz', 390, 235], ['blumen', 25, 190], ['gibt-es-nicht', 10, 10]].map(([a, x, y]) => ({ asset: `dorf/${a}`, x, y, skalierung: 1, drehung: 0 }));
  await seite.getByRole('button', { name: 'Meine Karten' }).click();
  await seite.getByLabel('Kartendatei öffnen').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(mitDeko)) });
  await seite.locator('.kartenblatt [data-rolle=turm]').waitFor();
  assert.equal(await seite.locator('.kartenblatt [data-rolle=ente]').count(), 1);
  await bild('8-deko');
  await seite.getByRole('button', { name: 'Meine Karten' }).click();

  // Excel-Vorlage herunterladen und eine CSV-Datei einlesen
  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await schritt('Kompetenzen');
  const [vorlage] = await Promise.all([seite.waitForEvent('download'), seite.getByRole('link', { name: /Vorlage/ }).click()]);
  const waehle = (name, buffer) => seite.getByLabel('Excel- oder CSV-Datei wählen').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await waehle('vorlage.xlsx', readFileSync(await vorlage.path()));
  await seite.getByRole('alert').getByText('keine Kompetenzen').waitFor();
  await waehle('liste.csv', Buffer.from('Bereich;Kompetenz\r\nZahlen;Ich z\xe4hle bis 20.\r\n;Ich ordne Zahlen.', 'latin1'));
  assert.equal(await seite.getByLabel('Kompetenz', { exact: true }).first().inputValue(), 'Ich zähle bis 20.');

  assert.deepEqual(probleme, []);
  console.log('Browserprobe bestanden');
} finally {
  await beende();
}
