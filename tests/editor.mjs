// Browserprobe für den Editor, Aufruf wie tests/browser.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { beende, oeffneSeite } from './browserstart.mjs';

const bilder = process.argv[2];
try {
  const { seite, probleme } = await oeffneSeite();
  const bild = async (name) => bilder && seite.screenshot({ path: `${bilder}/${name}.png` });
  const schritt = (name) => seite.getByRole('navigation').getByRole('button', { name }).click();
  const stand = async () => {
    await seite.waitForTimeout(420);
    return seite.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((x) => x.startsWith('lernlandkarte:')))).karte);
  };
  const teil = (art, id) => seite.locator(`[data-art=${art}][data-id="${id}"]`);
  /** Bildschirmpunkt zu einer Stelle in Millimetern */
  const punkt = (x, y) => seite.evaluate(([x, y]) => {
    const p = new DOMPoint(x, y).matrixTransform(document.querySelector('.kartenblatt svg').getScreenCTM());
    return [p.x, p.y];
  }, [x, y]);
  const ziehe = async (von, nach) => {
    await seite.mouse.move(...von);
    await seite.mouse.down();
    await seite.mouse.move((von[0] + nach[0]) / 2, (von[1] + nach[1]) / 2, { steps: 4 });
    await seite.mouse.move(...nach, { steps: 4 });
    await seite.mouse.up();
  };
  const nah = (a, b, wie = 1) => assert.ok(Math.abs(a - b) <= wie, `${a} statt ${b}`);

  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await schritt('Kompetenzen');
  await seite.getByLabel('Liste einfügen').fill(readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8'));
  await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
  await schritt('Karte');
  const anfang = await stand();
  assert.equal(anfang.layout.vonHand, false);

  // Haus ziehen: nur dieses bewegt sich, ein Stichweg erscheint
  const k1 = anfang.layout.objekte.k1;
  await ziehe(await punkt(k1.x, k1.y), await punkt(210, 235));
  let k = await stand();
  nah(k.layout.objekte.k1.x, 210);
  nah(k.layout.objekte.k1.y, 235);
  assert.deepEqual(k.layout.objekte.k2, anfang.layout.objekte.k2);
  assert.deepEqual(k.layout.wege, anfang.layout.wege);
  assert.equal(k.layout.vonHand, true);
  assert.equal(await seite.locator('.kartenblatt [data-rolle=kontur]').count(), 6);

  // Ein Zug ist ein Schritt für Rückgängig
  await seite.keyboard.press('Control+z');
  assert.deepEqual((await stand()).layout, anfang.layout);
  await seite.keyboard.press('Control+Shift+Z');
  nah((await stand()).layout.objekte.k1.x, 210);

  // Text am Haus ändern, mit Escape verwerfen
  await teil('objekt', 'k2').dblclick({ position: { x: 40, y: 60 } });
  await seite.getByLabel('Text auf der Karte').fill('Ich lese gern.');
  await bild('e1-text');
  await seite.keyboard.press('Enter');
  assert.equal(await seite.getByLabel('Text auf der Karte').count(), 0);
  await teil('schild', 'b1').dblclick();
  await seite.getByLabel('Text auf der Karte').fill('Unsinn');
  await seite.keyboard.press('Escape');
  await teil('titel', 'titel').dblclick();
  await seite.getByLabel('Text auf der Karte').fill('Unsere Deutschkarte');
  await seite.keyboard.press('Enter');
  k = await stand();
  assert.equal(k.bereiche[0].kompetenzen[1].text, 'Ich lese gern.');
  assert.equal(k.bereiche[0].name, 'Lesen');
  assert.equal(k.meta.titel, 'Unsere Deutschkarte');

  // Hausform wechseln und mit den Pfeiltasten schieben
  await teil('objekt', 'k3').click();
  await seite.getByRole('button', { name: 'Andere Form' }).click();
  await teil('objekt', 'k3').focus();
  await seite.keyboard.press('Shift+ArrowRight');
  const danach = await stand();
  assert.notEqual(danach.layout.objekte.k3.variante, k.layout.objekte.k3.variante);
  nah(danach.layout.objekte.k3.x, k.layout.objekte.k3.x + 5, 0.1);

  // Weg verbiegen
  const haupt = danach.layout.wege.find((w) => w.id === 'haupt').punkte;
  await seite.mouse.click(...(await punkt((haupt[7].x + haupt[8].x) / 2, (haupt[7].y + haupt[8].y) / 2)));
  await seite.getByText('Zieh an den Punkten').waitFor();
  await ziehe(await punkt(haupt[8].x, haupt[8].y), await punkt(haupt[8].x, haupt[8].y + 14));
  await bild('e2-weg');
  k = await stand();
  nah(k.layout.wege.find((w) => w.id === 'haupt').punkte[8].y, haupt[8].y + 14);

  // Dekoration aus der Leiste ziehen, vergrößern, drehen, spiegeln
  const symbol = async (name) => {
    const r = await seite.getByRole('button', { name: `${name} hinzufügen` }).boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  // Über den Streifen neben der Karte hereingezogen: Das Bild sitzt trotzdem unter der Maus
  const fenster = seite.viewportSize();
  await seite.setViewportSize({ width: 1440, height: 810 });
  await seite.waitForTimeout(300);
  const von = await symbol('Teich');
  const nach = await punkt(200, 240);
  const [kante] = await punkt(420, 0);
  await seite.mouse.move(...von);
  await seite.mouse.down();
  await seite.mouse.move(kante + 25, nach[1]);
  await seite.mouse.move(...nach, { steps: 4 });
  await seite.mouse.up();
  k = await stand();
  assert.equal(k.deko.length, 1);
  nah(k.deko[0].x, 200);
  nah(k.deko[0].y, 240);
  await seite.getByRole('button', { name: 'Löschen', exact: true }).click();
  assert.equal((await stand()).deko.length, 0);
  await seite.setViewportSize(fenster);
  await seite.waitForTimeout(300);

  await ziehe(await symbol('Brunnen'), await punkt(30, 60));
  k = await stand();
  assert.equal(k.deko.length, 1);
  nah(k.deko[0].x, 30);
  const mitte = (l) => l.boundingBox().then((r) => [r.x + r.width / 2, r.y + r.height / 2]);
  const ecke = await mitte(seite.locator('[data-griff=groesse]'));
  await ziehe(ecke, [ecke[0] + 25, ecke[1] + 25]);
  const dreher = await mitte(seite.locator('[data-griff=drehen]'));
  await ziehe(dreher, [dreher[0] + 60, dreher[1] + 30]);
  await seite.getByRole('button', { name: 'Spiegeln' }).click();
  await bild('e3-deko');
  k = await stand();
  assert.ok(k.deko[0].skalierung > 1.2, String(k.deko[0].skalierung));
  assert.ok(k.deko[0].drehung > 20 && k.deko[0].drehung < 120, String(k.deko[0].drehung));
  assert.equal(k.deko[0].gespiegelt, true);
  // Neben der Karte losgelassen: nichts bleibt liegen. Klick und Entf gehen auch.
  const raus = await symbol('Bank');
  await seite.mouse.move(...raus);
  await seite.mouse.down();
  await seite.mouse.move(...(await punkt(200, 150)), { steps: 5 });
  await seite.mouse.move(...raus, { steps: 5 });
  await seite.mouse.up();
  assert.equal((await stand()).deko.length, 1);
  await seite.getByRole('button', { name: 'Kirche hinzufügen' }).click();
  assert.equal((await stand()).deko.length, 2);
  await teil('deko', '1').focus();
  await seite.keyboard.press('Delete');
  assert.equal((await stand()).deko.length, 1);

  // Zoom hält die Stelle unter der Maus fest
  const [zx, zy] = await punkt(300, 80);
  await seite.mouse.move(zx, zy);
  await seite.keyboard.down('Control');
  await seite.mouse.wheel(0, -300);
  await seite.keyboard.up('Control');
  await seite.waitForTimeout(100);
  const [nx, ny] = await punkt(300, 80);
  nah(nx, zx, 3);
  nah(ny, zy, 3);
  await bild('e4-zoom');
  await seite.getByRole('button', { name: 'Ganze Karte' }).click();

  // Neue Kompetenz und neuer Bereich: alles Verschobene bleibt stehen
  const vorNeu = await stand();
  await schritt('Kompetenzen');
  await seite.getByRole('button', { name: 'Kompetenz ergänzen' }).nth(1).click();
  await seite.keyboard.type('Ich schreibe Briefe.');
  await seite.getByRole('button', { name: 'Bereich ergänzen' }).click();
  await seite.keyboard.type('Forschen');
  await schritt('Karte');
  k = await stand();
  for (const id of Object.keys(vorNeu.layout.objekte)) assert.deepEqual(k.layout.objekte[id], vorNeu.layout.objekte[id]);
  assert.equal(Object.keys(k.layout.objekte).length, 17);
  assert.ok(k.layout.schilder.b5);
  await bild('e5-ergaenzt');

  // Neu anordnen nur nach Rückfrage
  await seite.getByRole('button', { name: 'Neu anordnen' }).click();
  await seite.getByRole('button', { name: 'Abbrechen' }).click();
  assert.deepEqual((await stand()).layout, k.layout);
  await seite.getByLabel('Ausrichtung').selectOption('hoch');
  await seite.getByRole('button', { name: 'Abbrechen' }).click();
  // Das Schließen des Dialogs meldet der Browser erst einen Augenblick später
  assert.equal((await stand()).papier.ausrichtung, 'quer');
  assert.equal(await seite.getByLabel('Ausrichtung').inputValue(), 'quer');
  await seite.getByRole('button', { name: 'Neu anordnen' }).click();
  await seite.getByRole('dialog').getByRole('button', { name: 'Neu anordnen' }).click();
  const neu = await stand();
  assert.equal(neu.layout.vonHand, false);
  assert.equal(neu.deko.length, 1);
  await seite.getByRole('button', { name: 'Rückgängig' }).click();
  assert.deepEqual((await stand()).layout, k.layout);

  // Alles lässt sich löschen, der Rest bleibt stehen
  const vorLoeschen = await stand();
  const loesche = async (art, id, taste) => {
    await teil(art, id).focus();
    if (taste) await seite.keyboard.press('Delete');
    else await seite.locator('.auswahl').getByRole('button', { name: 'Löschen', exact: true }).click();
    assert.equal(await teil(art, id).count(), 0, `${art} ${id}`);
  };
  await loesche('objekt', 'k4', true);
  await loesche('stich', 'k1', false);
  await loesche('schild', 'b2', false);
  await loesche('weg', 'b3', true);
  await loesche('weg', 'haupt', false);
  await loesche('marke', 'start', true);
  await loesche('marke', 'ziel', false);
  await loesche('titel', 'titel', true);
  await loesche('legende', 'legende', false);
  await bild('e7-geloescht');
  k = await stand();
  assert.equal(k.bereiche[0].kompetenzen.length, 5);
  assert.equal(k.meta.titel, 'Unsere Deutschkarte');
  for (const id of Object.keys(k.layout.objekte)) assert.deepEqual(k.layout.objekte[id], vorLoeschen.layout.objekte[id]);
  await seite.keyboard.press('Escape');
  await seite.getByRole('button', { name: 'Titel wieder anzeigen' }).click();
  await seite.getByRole('button', { name: 'Legende wieder anzeigen' }).click();
  assert.equal(await teil('titel', 'titel').count(), 1);
  assert.equal(await teil('legende', 'legende').count(), 1);
  await teil('schild', 'b4').focus();
  await seite.getByRole('button', { name: 'Ganzen Bereich löschen' }).click();
  k = await stand();
  assert.equal(k.bereiche.length, 4);
  assert.equal(await teil('weg', 'b4').count(), 0);
  while (await seite.getByRole('button', { name: 'Rückgängig' }).isEnabled()) {
    await seite.getByRole('button', { name: 'Rückgängig' }).click();
    if (JSON.stringify((await stand())) === JSON.stringify(vorLoeschen)) break;
  }
  assert.deepEqual(await stand(), vorLoeschen);

  // Fertige Palette; nach dem Neuladen ist alles noch da
  await schritt('Aussehen');
  await seite.getByLabel('Am Meer').check();
  k = await stand();
  assert.equal(k.gestaltung.palette.abgeleitet, false);
  await seite.reload();
  await seite.getByRole('button', { name: 'Unsere Deutschkarte' }).click();
  assert.deepEqual(await stand(), k);
  await bild('e6-palette');

  assert.deepEqual(probleme, []);
  console.log('Editorprobe bestanden');
} finally {
  await beende();
}
