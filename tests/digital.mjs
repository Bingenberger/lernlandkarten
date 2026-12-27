// Browserprobe für die digitale Karte, Aufruf wie tests/browser.mjs. Öffnet die heruntergeladenen Dateien selbst.
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { beende, browser, oeffneSeite } from './browserstart.mjs';

const bilder = process.argv[2];
const ordner = bilder ?? mkdtempSync(`${tmpdir()}/digitalprobe-`);
const GRUEN = 'rgb(111, 191, 90)';
const objekt = (wo, n) => wo.locator('[data-kompetenz]').nth(n);
const farbe = (o) => o.locator('[data-rolle~=einschaetzung]').evaluate((e) => getComputedStyle(e).fill);
const zeichen = (o) => o.evaluate((e) => [...e.querySelectorAll('[data-zeichen]')].filter((z) => getComputedStyle(z).display !== 'none').map((z) => z.dataset.zeichen).join());
/** Lage auf der ganzen Seite, im Browser gemessen: In WebKit stimmt boundingBox() bei SVG-Teilen nicht. */
const lageVon = (o) => o.evaluate((e) => {
  const r = e.getBoundingClientRect();
  const f = window.frameElement?.getBoundingClientRect();
  return { x: r.x + (f?.x ?? 0) + (window.frameElement?.clientLeft ?? 0), y: r.y + (f?.y ?? 0) + (window.frameElement?.clientTop ?? 0), width: r.width, height: r.height };
});
/** Echter Mausklick oder Fingertipp mitten auf den Satz */
async function tippe(o, finger = false) {
  const r = await lageVon(o.locator('text').first());
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  await (finger ? o.page().touchscreen.tap(x, y) : o.page().mouse.click(x, y));
}
const breite = (wo) => wo.locator('.kinderansicht > svg').evaluate((s) => s.viewBox.baseVal.width);

async function seiteOhneNetz(optionen) {
  const kontext = await browser.newContext(optionen);
  const seite = await kontext.newPage();
  seite.setDefaultTimeout(8000);
  const probleme = [];
  seite.on('console', (m) => ['error', 'warning'].includes(m.type()) && probleme.push(m.text()));
  seite.on('pageerror', (e) => probleme.push(String(e)));
  return { seite, probleme };
}

async function erzeuge(landschaft) {
  const { seite, probleme } = await oeffneSeite();
  const schritt = (name) => seite.getByRole('navigation').getByRole('button', { name }).click();
  await seite.getByRole('button', { name: 'Neue Karte anlegen' }).click();
  await schritt('Kompetenzen');
  const liste = readFileSync(new URL('./beispiel.txt', import.meta.url), 'utf8');
  await seite.getByLabel('Liste einfügen').fill(landschaft === 'Wald' ? `${liste}\n\nMiteinander\nIch lese mit Paweł <b>&amp;</b> Ayşe.` : liste);
  await seite.getByRole('button', { name: 'Liste übernehmen' }).click();
  await schritt('Aussehen');
  await seite.getByRole('radio', { name: landschaft, exact: true }).check();
  if (landschaft === 'Wald') await seite.getByLabel('Ich-kann-Sätze').selectOption('patrick-hand');
  await schritt('Drucken');
  await seite.getByLabel('Namensfeld für das Kind').check();
  await schritt('Digital');

  // Die Vorschau ist die echte Kinder-Ansicht
  const vorschau = seite.locator('.kinderrahmen');
  assert.equal(await vorschau.getByText('Name:').count(), 0);
  const erstes = objekt(vorschau, 0);
  assert.equal(await farbe(erstes), 'rgb(255, 255, 255)');
  await tippe(erstes);
  assert.equal(await farbe(erstes), GRUEN);
  await vorschau.getByRole('button', { name: 'Größer' }).click();
  await seite.getByLabel('Legende mit den Zeichen anzeigen').uncheck();
  await vorschau.getByText('Das kann ich sicher').waitFor({ state: 'detached' });
  assert.equal(await zeichen(erstes), 'gruen', 'Umschalten der Legende vergisst die Probe');
  await seite.getByLabel('Legende mit den Zeichen anzeigen').check();
  await vorschau.getByText('Das kann ich sicher').waitFor();
  await seite.screenshot({ path: `${ordner}/schritt-${landschaft}.png` });

  const pfade = {};
  for (const [knopf, art] of [['HTML-Datei herunterladen', 'html'], ['SCORM-Paket herunterladen', 'zip']]) {
    const [d] = await Promise.all([seite.waitForEvent('download'), seite.getByRole('button', { name: knopf }).click()]);
    pfade[art] = `${ordner}/${landschaft}.${art}`;
    await d.saveAs(pfade[art]);
    assert.equal(d.suggestedFilename().replaceAll('_', ' '), art === 'html' ? 'Meine Lernlandkarte (digital).html' : 'Meine Lernlandkarte (SCORM).zip');
    assert.ok(statSync(pfade[art]).size < 700_000, String(statSync(pfade[art]).size));
  }
  assert.deepEqual(probleme, []);
  return pfade;
}

async function einzeldatei(pfad, landschaft) {
  const { seite, probleme } = await seiteOhneNetz({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const fremd = [];
  seite.on('request', (r) => !/^(file|data):/.test(r.url()) && fremd.push(r.url()));
  await seite.goto(pathToFileURL(pfad).href);
  assert.equal(await seite.title(), 'Meine Lernlandkarte');
  assert.equal(await seite.locator('[data-stand]').count(), 0, 'Die Probe aus der Vorschau darf nicht mitkommen');
  await seite.evaluate(() => document.fonts.ready);
  const geladen = await seite.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, '')));
  assert.ok(geladen.includes('Gruschudru Basic'), geladen.join());
  // Die große Zusatzschrift ist nur dabei, wenn eine Karte sie braucht
  assert.equal(await seite.evaluate(() => document.fonts.size), landschaft === 'Wald' ? 4 : 2);
  assert.equal(geladen.includes('Patrick Hand'), landschaft === 'Wald', geladen.join());
  if (landschaft === 'Wald') assert.equal(await seite.getByText('<b>&amp;</b>').count(), 1);

  // offen, grün, gelb, orange, offen: Farbe, Zeichen und Vorlesetext gehören zusammen
  const o = objekt(seite, 0);
  const folge = [];
  for (let i = 0; i < 5; i++) {
    folge.push([await farbe(o), await zeichen(o), (await o.getAttribute('aria-label')).split('. ')[1]]);
    await tippe(o, true);
  }
  assert.deepEqual(folge, [
    ['rgb(255, 255, 255)', '', 'Noch offen'],
    [GRUEN, 'gruen', 'Das kann ich sicher'],
    ['rgb(255, 217, 59)', 'gelb', 'Das kann ich schon ganz gut'],
    ['rgb(247, 148, 61)', 'orange', 'Das übe ich noch'],
    ['rgb(255, 255, 255)', '', 'Noch offen'],
  ]);
  await objekt(seite, 1).focus();
  await seite.keyboard.press('Enter');
  await seite.keyboard.press(' ');
  assert.equal(await zeichen(objekt(seite, 1)), 'gelb');
  for (let n = 2; n < 6; n++) for (let i = 2; i <= n; i++) await tippe(objekt(seite, n), true);
  const stand = () => seite.locator('[data-kompetenz]').evaluateAll((l) => l.map((e) => e.dataset.stand?.[2] ?? '-').join(''));
  const vorher = await stand();
  // u, l, a: der dritte Buchstabe von gruen, gelb, orange
  assert.match(vorher, /^ulula-+$/);
  await seite.screenshot({ path: `${ordner}/kind-${landschaft}.png` });

  // Zwei Finger vergrößern, ein Finger verschiebt; beides verändert keine Einschätzung
  const ganz = await breite(seite);
  const r = await lageVon(objekt(seite, 3));
  const m = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  await seite.evaluate(({ m }) => {
    const ziel = document.elementFromPoint(m.x, m.y);
    const sende = (art, id, x, y) => ziel.dispatchEvent(new PointerEvent(art, { pointerId: id, isPrimary: id === 11, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
    sende('pointerdown', 11, m.x - 40, m.y);
    sende('pointerdown', 12, m.x + 40, m.y);
    for (let i = 1; i <= 10; i++) {
      sende('pointermove', 11, m.x - 40 - i * 4, m.y);
      sende('pointermove', 12, m.x + 40 + i * 4, m.y);
    }
    sende('pointerup', 11, m.x - 80, m.y);
    sende('pointerup', 12, m.x + 80, m.y);
    ziel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }, { m });
  assert.ok(Math.abs(ganz / (await breite(seite)) - 2) < 0.02, `Zoom ${ganz / (await breite(seite))}`);
  const lage = () => seite.locator('.kinderansicht > svg').getAttribute('viewBox');
  const nah = await lage();
  await seite.mouse.move(500, 350);
  await seite.mouse.down();
  await seite.mouse.move(430, 300, { steps: 5 });
  await seite.mouse.up();
  assert.notEqual(await lage(), nah);
  assert.equal(await stand(), vorher, 'Ziehen darf nichts umschalten');
  await seite.screenshot({ path: `${ordner}/kind-nah-${landschaft}.png` });
  // Mit der Tastatur erreichte Objekte kommen ins Bild
  const letztes = seite.locator('[data-kompetenz]').last();
  await letztes.focus();
  const k = await lageVon(letztes);
  assert.ok(k.x > -1 && k.y > -1 && k.x + k.width < 1025 && k.y + k.height < 769, JSON.stringify(k));
  await seite.getByRole('button', { name: 'Ganze Karte' }).tap();
  assert.ok(Math.abs((await breite(seite)) - ganz) < 0.01);

  await seite.reload();
  assert.equal(await stand(), vorher, 'Der Stand übersteht das Neuladen');
  for (const [name, b, h] of [['hochkant', 768, 1024], ['handy', 390, 780], ['rahmen', 1100, 520]]) {
    await seite.setViewportSize({ width: b, height: h });
    const kasten = async (w) => seite.locator(w).evaluate((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; });
    const [karte, leiste] = [await kasten('.kinderansicht > svg'), await kasten('.kinderknoepfe')];
    assert.ok(karte[2] <= leiste[0] + 1 || karte[3] <= leiste[1] + 1, `${name}: Knöpfe über der Karte ${karte} ${leiste}`);
    assert.ok(leiste[2] <= b && leiste[3] <= h, name);
    await seite.screenshot({ path: `${ordner}/kind-${name}-${landschaft}.png` });
  }
  assert.deepEqual([fremd, probleme], [[], []]);
}

async function lernplattform(pfad) {
  const inhalt = unzipSync(readFileSync(pfad));
  assert.deepEqual(Object.keys(inhalt).sort(), ['imsmanifest.xml', 'index.html']);
  writeFileSync(`${ordner}/imsmanifest.xml`, inhalt['imsmanifest.xml']);
  const { seite, probleme } = await seiteOhneNetz({ viewport: { width: 1100, height: 640 } });
  // Plattform wie Moodle: Die Schnittstelle liegt im umgebenden Fenster, das Paket in einem Rahmen
  const huelle = (api) => `<!doctype html><title>Kurs</title><script>
    window.daten = { 'cmi.core.lesson_status': 'not attempted', 'cmi.suspend_data': '' }; window.fest = {}; window.kaputt = false; window.offen = false;
    ${api ? `window.API = {
      LMSInitialize: () => (offen ? 'false' : ((offen = true), 'true')),
      LMSGetValue: (n) => (offen ? daten[n] ?? '' : ''),
      LMSSetValue: (n, w) => (offen && typeof w === 'string' && w.length <= 4096 ? ((daten[n] = w), 'true') : 'false'),
      LMSCommit: () => (offen && !kaputt ? ((fest = { ...daten }), 'true') : 'false'),
      LMSFinish: () => (offen ? ((fest = { ...daten }), (offen = false), 'true') : 'false'),
    };` : ''}
  </script><iframe src="/paket/index.html" style="width:1000px;height:560px"></iframe>`;
  await seite.route('http://lms.test/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/paket/index.html') return r.fulfill({ contentType: 'text/html', body: Buffer.from(inhalt['index.html']) });
    return p === '/favicon.ico' ? r.fulfill({ status: 204 }) : r.fulfill({ contentType: 'text/html', body: huelle(p !== '/ohne') });
  });
  const kurs = seite.frameLocator('iframe');
  const fest = () => seite.evaluate(() => window.fest);
  await seite.goto('http://lms.test/kurs');
  await tippe(objekt(kurs, 0));
  await tippe(objekt(kurs, 1));
  await tippe(objekt(kurs, 1));
  await seite.waitForFunction(() => window.fest['cmi.suspend_data']?.split(';').length === 3);
  assert.match((await fest())['cmi.suspend_data'], /^1;k\d+g;k\d+y$/);
  assert.equal((await fest())['cmi.core.lesson_status'], 'incomplete');
  assert.equal(await seite.evaluate(() => localStorage.length), 0, 'Mit Plattform bleibt nichts im Browser');

  // Verlassen und wieder öffnen
  const rahmen = seite.locator('iframe');
  await tippe(objekt(kurs, 2));
  await rahmen.evaluate((f) => (f.src = 'about:blank'));
  await seite.waitForFunction(() => !window.offen);
  assert.equal((await fest())['cmi.suspend_data'].split(';').length, 4, 'Schnelles Verlassen verliert nichts');
  await rahmen.evaluate((f) => (f.src = '/paket/index.html'));
  await objekt(kurs, 0).waitFor();
  assert.equal(await zeichen(objekt(kurs, 1)), 'gelb');
  assert.equal(await zeichen(objekt(kurs, 2)), 'gruen');

  const anzahl = await kurs.locator('[data-kompetenz]').count();
  for (let i = 3; i < anzahl; i++) await tippe(objekt(kurs, i));
  await seite.waitForFunction(() => window.fest['cmi.core.lesson_status'] === 'completed');
  await seite.evaluate(() => (window.kaputt = true));
  await tippe(objekt(kurs, 0));
  await kurs.getByText('Das wurde nicht gespeichert.').waitFor();
  await seite.screenshot({ path: `${ordner}/plattform.png` });
  await seite.evaluate(() => (window.kaputt = false));
  await tippe(objekt(kurs, 0));
  await kurs.getByText('Das wurde nicht gespeichert.').waitFor({ state: 'hidden' });

  // Ohne Schnittstelle: Hinweis und Browserspeicher
  await seite.goto('http://lms.test/ohne');
  await kurs.getByText('Die Lernplattform antwortet nicht.').waitFor();
  await tippe(objekt(kurs, 0));
  await seite.reload();
  await objekt(kurs, 0).waitFor();
  assert.equal(await zeichen(objekt(kurs, 0)), 'gruen');
  assert.deepEqual(probleme, []);
}

try {
  await Promise.all(['Dorf', 'Wald'].map(async (landschaft) => {
    const pfade = await erzeuge(landschaft);
    await Promise.all([einzeldatei(pfade.html, landschaft), landschaft === 'Dorf' && lernplattform(pfade.zip)]);
  }));
  console.log('Digitalprobe bestanden');
} finally {
  await beende();
  if (!bilder) rmSync(ordner, { recursive: true });
}
