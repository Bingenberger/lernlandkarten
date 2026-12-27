// Wegverläufe im Browser: Auswahl, „Andere Anordnung“, Rückfrage und Rückgängig. PW_PATH=<Pfad> node tests/verlauf.mjs [Ordner für Bilder]
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { beende, oeffneSeite } from './browserstart.mjs';

const bilder = process.argv[2];
const VERLAEUFE = [['Durch die Mitte', 'mitte'], ['Welle', 'welle'], ['Schlangenlinie', 'schlange'], ['Von unten nach oben', 'aufwaerts']];
try {
  const { seite, probleme } = await oeffneSeite();
  const schritt = (name) => seite.getByRole('navigation').getByRole('button', { name }).click();
  const stand = async () => {
    await seite.waitForTimeout(400);
    return seite.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((x) => x.startsWith('lernlandkarte:')))).karte);
  };
  const waehle = (name) => seite.getByRole('radio', { name, exact: true }).check({ force: true });
  const andere = () => seite.getByRole('button', { name: 'Andere Anordnung' }).click();
  const karte = (name) => bilder && seite.locator('.kartenblatt svg').first().screenshot({ path: `${bilder}/${name}.png` });

  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await schritt('Kompetenzen');
  await seite.getByLabel('Liste einfügen').fill(readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8'));
  await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
  await schritt('Aussehen');
  await seite.locator('.blatt svg').waitFor();
  assert.equal(await seite.getByRole('radio', { name: 'Durch die Mitte' }).isChecked(), true);
  for (const [name, id] of VERLAEUFE) {
    await waehle(name);
    if (bilder && id === 'welle') await seite.screenshot({ path: `${bilder}/auswahl.png`, fullPage: true });
    await schritt('Karte');
    let vorher = await stand();
    assert.equal(vorher.weg.verlauf, id);
    await karte(`${id}-0`);
    for (const m of [1, 2, 3]) {
      await andere();
      const k = await stand();
      assert.ok(k.weg.mischung > vorher.weg.mischung);
      assert.notDeepEqual(k.layout, vorher.layout);
      assert.deepEqual(k.bereiche, vorher.bereiche);
      vorher = k;
      await karte(`${id}-${m}`);
    }
    if (bilder) {
      await seite.getByLabel('Ausrichtung').selectOption('hoch');
      await karte(`${id}-hoch`);
      await andere();
      await karte(`${id}-hoch2`);
      await seite.getByLabel('Ausrichtung').selectOption('quer');
    }
    // Nach dem Neuladen steht dieselbe Karte da
    const gesichert = await stand();
    await seite.reload();
    await seite.locator('button.titel').click();
    assert.deepEqual(await stand(), gesichert);
    await schritt('Aussehen');
  }

  // Von Hand Verschobenes geht nur nach Rückfrage verloren
  await schritt('Karte');
  await seite.locator('[data-art=objekt]').first().focus();
  await seite.keyboard.press('ArrowRight');
  const verschoben = await stand();
  assert.equal(verschoben.layout.vonHand, true);
  await andere();
  await seite.getByRole('button', { name: 'Abbrechen' }).click();
  assert.deepEqual(await stand(), verschoben);
  await andere();
  await seite.getByRole('dialog').getByRole('button', { name: 'Neu anordnen' }).click();
  assert.equal((await stand()).layout.vonHand, false);
  await seite.getByRole('button', { name: 'Rückgängig' }).click();
  assert.deepEqual(await stand(), verschoben);

  // Beim Wechsel des Verlaufs hilft „Rückgängig“ in der Meldung
  await schritt('Aussehen');
  await waehle('Welle');
  assert.equal((await stand()).layout.vonHand, false);
  await seite.locator('.meldung').getByRole('button', { name: 'Rückgängig' }).click();
  assert.deepEqual((await stand()).layout, verschoben.layout);
  assert.equal((await stand()).weg.verlauf, verschoben.weg.verlauf);

  assert.deepEqual(probleme, []);
  console.log('Verlaufsprobe bestanden');
} finally {
  await beende();
}
