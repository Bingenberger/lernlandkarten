#!/usr/bin/env python3
"""Zeichnet die Mustergrafiken und das Musterblatt: python3 werkzeuge/muster.py

Haus, Baum, Brunnen und Bank sind von Hand gesetzte Pfade. Der Weg und die Äpfel werden aus
Stützpunkten mit festem Startwert berechnet; das Wackeln steht danach fest in der Geometrie.
"""
import base64, math, random, re
from pathlib import Path

from zeichnen import band, einschaetzung, flaeche, glatt, strich, textfeld
import zeichnen

WURZEL = Path(__file__).resolve().parent.parent
MUSTER = WURZEL / 'muster'


def datei(name, b, h, teile):
    zeichnen.datei(MUSTER, name, b, h, teile)


def haus():
    ziegel = ['M20 15.4C21.2 17.6 24.4 17.9 26 15.7', 'M27.6 23.4C29 25.7 32.3 25.6 33.8 23.2', 'M16.4 24.2C17.8 26.1 20.4 26.3 22 24.1',
              'M65.4 22.8C66.9 25 70 25.2 71.6 22.9', 'M74.2 15.1C75.6 17.3 78.6 17.2 80.2 14.9', 'M78.8 23.9C80.2 25.9 83.2 26 84.6 23.6']
    datei('haus', 100, 92, [
        flaeche('schornstein', 'M68.7 16C69.4 11.4 68.5 7.2 69 2.7C72.3 2 75.7 3 79.2 2.3C79.9 7.4 79 12.6 79.7 18Z', 'dach'),
        einschaetzung('wand', 'M10.4 31C9.2 49 11 68 9.8 87C36 88.8 64 86.4 90.3 87.8C91.4 70 89.4 51 90.7 31Z', 'wand'),
        flaeche('sockel', 'M8.3 82.3C35 80.8 64 83.5 91.8 81.9C92.4 84.6 91.5 87 92.2 89.6C64 91 36 88.6 7.8 90C8.6 87.4 7.7 84.8 8.3 82.3Z', 'sockel'),
        flaeche('dach', 'M3.4 32.8C8.2 24.6 12.2 16.4 16.8 8C38 6.4 61 8.9 83 7.3C87.2 15.4 91.6 23.8 96.7 31.9C66 34.2 34 31.5 3.4 32.8Z', 'dach'),
        *map(strich, ziegel),
        flaeche('fenster', 'M43.2 27.4C42.4 22.6 42.8 18.4 44.4 15.6C46.6 12.5 53 12.3 55.4 15.3C57.3 18.2 57.5 22.7 56.8 27.3C52.4 28.1 47.8 27.8 43.2 27.4Z', 'fenster'),
        strich('M49.9 13.6C50.4 18 49.7 22.6 50.2 27.3M43.4 21C47.8 20.4 52.4 21.4 56.8 20.7'),
        flaeche('busch', 'M1.7 90C-0.2 86.6 1 82.6 3.9 82.4C3.4 78.2 8.2 76.3 10 79.6C12.8 78.9 14.6 81.8 13.4 84.1C15.6 85.6 15.4 89 13.4 90.1C9.6 90.9 5.4 90.6 1.7 90Z', 'laub'),
        flaeche('busch', 'M86.4 90.1C84.2 88.4 84.6 85 86.9 84.3C86 81.4 88.6 79.1 91 80.4C92.6 77 97 78.5 96.7 82.2C99.4 83 99.8 87.4 98 89.9C94.2 90.8 90 90.8 86.4 90.1Z', 'laub'),
        textfeld(14, 36, 72, 43),
    ])


def baum():
    def apfel(x, y, r, start):
        z = random.Random(start)
        return flaeche('frucht', glatt([(x + r * z.uniform(0.92, 1.08) * math.cos(w), y + r * z.uniform(0.92, 1.08) * math.sin(w)) for w in (0.3, 1.3, 2.4, 3.5, 4.5, 5.5)]), 'akzent')
    datei('baum', 100, 92, [
        flaeche('stamm', 'M40.8 60C43.6 70 42.2 79.6 35.4 88.4C39.4 91 44.4 87.6 48.6 90.3C52.8 87.8 58.6 91 64.6 88C58.4 79.6 57 70 59.6 60Z', 'stamm'),
        strich('M46.6 77.4C47.4 80.4 47 83 45.6 85.4M53.4 76C52.8 78.6 53.4 81 54.6 83.2'),
        einschaetzung('krone', 'M13.6 60.4C5.4 60.8 0.8 53.6 3.6 47.2C-0.4 41.4 0.8 33 6.4 29.8C4.4 20.6 10.8 12.8 19.4 13.4C22.6 5.4 32.4 2.4 39.4 6.6C45.6 0.6 56.8 0.8 62 6.8C69.8 2.6 79.6 6 82 13.8C90.6 13.6 96.4 21.4 94 29.6C99.6 33.6 100 42 96 47.2C98.6 54.2 93.4 61 86 60.4C82.4 67.6 73 70.4 66.4 66.4C60.4 72.4 49.8 72.6 44 67.2C36.8 71.6 26 70 22.4 64.2C19.4 64.6 15.8 63.2 13.6 60.4Z', 'krone'),
        strich('M19.4 13.4C18.4 15.4 18.2 17 18.6 18.8M62 6.8C63.4 8 64.2 9.4 64.6 11M94 29.6C92.8 31.4 91.4 32.4 89.8 33M6.4 29.8C7.2 31.6 8.4 32.8 9.8 33.6'),
        apfel(12.6, 22.4, 4.7, 1), apfel(88, 21, 4.7, 2), apfel(9.6, 53, 4.7, 3), apfel(90.6, 53.4, 4.7, 4), apfel(50.4, 6.6, 4.5, 5), apfel(34.6, 65.4, 4.5, 6), apfel(66.8, 64.6, 4.5, 7),
        textfeld(16.5, 14.5, 67, 44),
    ])


def weg():
    """Wegstück mit Abzweigung im Maßstab der anderen Grafiken: 1 Einheit = 1 Einheit am Haus."""
    y = lambda x: 78 + 9 * math.sin(x / 48)
    haupt = [(x, y(x)) for x in range(-14, 435, 14)]
    ast = [(212 + 4 * math.sin(t / 14), t) for t in range(68, -15, -12)]
    teile = []
    for zugabe, rolle, farbe in [(2.0, 'kontur', 'kontur'), (0.0, 'rand', 'wegrand'), (-3.2, 'weg', 'weg')]:
        # Gleicher Startwert: Kontur, Rand und Fahrbahn wackeln gemeinsam
        for mitte, breite, start in [(ast, 20, 3), (haupt, 30, 8)]:
            teile.append(f'  <path data-rolle="{rolle}" d="{band(mitte, breite, start, zugabe, 0.8)}" fill="var(--farbe-{farbe})"/>')
    z = random.Random(4)
    for _ in range(46):
        x = z.uniform(4, 416)
        sx, sy, r = x, y(x) + z.uniform(-8.5, 8.5), z.uniform(0.9, 1.9)
        teile.append(f'  <path data-rolle="stein" d="{glatt([(sx + r * z.uniform(0.9, 1.4) * math.cos(w), sy + r * z.uniform(0.6, 0.9) * math.sin(w)) for w in (0.2, 1.4, 2.7, 3.9, 5.2)])}" fill="var(--farbe-stein)"/>')
    datei('weg', 420, 110, teile)


def brunnen():
    datei('brunnen', 60, 66, [
        flaeche('pfosten', 'M12.6 20C13.2 28 12.2 36 12.8 44.4C14.6 45 16.2 44.2 17.9 44.7C17.3 36 18.4 28 17.7 20Z', 'stamm'),
        flaeche('pfosten', 'M42.4 20C41.8 28 42.9 36 42.2 44.6C44 45.1 45.6 44.3 47.4 44.8C46.8 36 47.9 28 47.2 20Z', 'stamm'),
        strich('M30.1 21C29.7 24.6 30.5 28 30 31.4'),
        flaeche('eimer', 'M25.4 31.4C28.4 30.7 31.6 31.9 34.7 31.2C34.5 34.4 33.7 37.2 33.3 40.2C31 40.9 28.8 40.1 26.7 40.6C26.4 37.4 25.5 34.5 25.4 31.4Z', 'stamm'),
        flaeche('dach', 'M3.6 21.4C9.4 14.6 14.6 8.8 20.6 2.9C26.8 2 33 3.4 39.6 2.4C45.4 8.4 50.8 14.4 56.6 20.8C39 22.8 21 20.2 3.6 21.4Z', 'dach'),
        strich('M17.6 11.4C18.6 13.3 21.4 13.5 22.8 11.6M28.4 15C29.6 16.9 32.4 16.9 33.7 14.8M38.2 10.6C39.4 12.4 41.9 12.4 43.2 10.4'),
        flaeche('mauer', 'M7.4 45.2C8.6 51 7.6 56.6 9.4 62C22.6 64.8 37.6 64.6 50.8 61.8C52.4 56.4 51.6 50.8 52.7 45Z', 'stein'),
        strich('M8.6 53.4C22 56 38 55.8 51.8 53.2M20.4 46.4C19.9 49.2 20.6 52 20.2 55M39.6 46.2C40.2 49.4 39.5 52 40 55M14.2 54.8C14.7 57.8 14 60.4 14.4 62.6M30 55.6C29.6 58.4 30.4 61 30 63.8M45.8 54.6C45.4 57.4 46.2 60 45.7 62.6'),
        flaeche('rand', 'M5.4 43C5 40.7 6 39.6 8.2 39.8C22.6 38.4 38 41 51.8 39.4C54.2 39.3 55 40.6 54.5 42.8C54.8 45.2 53.8 46.4 51.6 46.2C37 47.8 23 45.6 8.4 46.6C6.2 46.6 5 45.4 5.4 43Z', 'stein'),
    ])


def bank():
    datei('bank', 72, 44, [
        flaeche('bein', 'M12.4 27C12 32 11 36.6 9.2 41.4C11.2 42.3 13 41.5 14.8 42C16.4 37 17.2 32 17.6 27Z', 'stamm'),
        flaeche('bein', 'M54.6 27C55.2 32 56 37 57.6 41.8C59.4 42.3 61.2 41.3 63.1 41.7C61.2 36.6 60.2 32 59.8 27Z', 'stamm'),
        flaeche('bein', 'M14.4 4C15 11 14 18.4 14.6 26C16.2 26.5 17.6 25.8 19.2 26.2C18.6 18.6 19.7 11 19.1 3.6C17.4 3.2 16 4.2 14.4 4Z', 'stamm'),
        flaeche('bein', 'M53 3.8C53.6 11 52.6 18.6 53.2 26C54.8 26.4 56.2 25.7 57.8 26.1C57.2 18.6 58.2 11 57.6 3.9C56 4.3 54.6 3.4 53 3.8Z', 'stamm'),
        flaeche('brett', 'M5.4 6.6C26 5 46 8 66.4 6.2C67.6 8.2 66.6 10.4 67 12.6C46 14.4 26 11.8 5.8 13.2C4.6 11 5.8 8.8 5.4 6.6Z', 'holz'),
        flaeche('brett', 'M6 15.8C26 14.6 46 17 66.8 15.6C67.4 17.6 66.4 19.6 67 21.8C46 23.2 26 21 5.6 22.2C6.2 20 5.2 18 6 15.8Z', 'holz'),
        flaeche('sitz', 'M2.8 25.4C25 24 47 26.8 69 25.2C70.2 27.4 69.2 29.6 69.7 31.9C47 33.6 25 30.9 2.6 32.3C3.4 30 2 27.6 2.8 25.4Z', 'holz'),
        strich('M12 9.6C15 9.2 18 10 21 9.6M43 19C46.6 18.7 50 19.4 53.4 19M24 28.6C28.4 28.2 32.6 29.2 37 28.8'),
    ])


MUSTER.mkdir(exist_ok=True)
for zeichne in (haus, baum, weg, brunnen, bank):
    zeichne()

# ---------------------------------------------------------------- Musterblatt
GRAFIK = {}
for name in ('haus', 'baum', 'weg', 'brunnen', 'bank'):
    roh = (MUSTER / f'{name}.svg').read_text(encoding='utf8')
    b, h = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', roh).groups())
    GRAFIK[name] = (re.sub(r'^<svg[^>]*>|</svg>\s*$', '', roh), b, h)

BASIS = {'kontur': '#33272a', 'wand': '#fffdf8', 'dach': '#c65a4e', 'sockel': '#d9d2c7', 'fenster': '#cfe6ee', 'laub': '#7fae62', 'stamm': '#a87b52',
         'krone': '#cfe4ae', 'akzent': '#c65a4e', 'weg': '#dcc7a0', 'wegrand': '#f7efdc', 'stein': '#c4bcb3', 'holz': '#cfa06c'}
WEISS = {k: '#ffffff' for k in BASIS} | {'kontur': '#33272a'}
AKZENTE = ['#c65a4e', '#5d9fb8', '#d9a441', '#9a82bd']


def stil(farben):
    return ';'.join(f'--farbe-{k}:{v}' for k, v in farben.items())


def setze(name, x, y, breite, farben=None, satz=None):
    """Stellt eine Grafik mit der Mitte unten auf (x, y)."""
    inhalt, b, h = GRAFIK[name]
    f = breite / b
    text = ''
    if satz:
        tx, ty, tb, th = map(float, re.search(r'textfeld" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"', inhalt).groups())
        g = 8.6
        text = ''.join(f'<text x="{tx + tb / 2}" y="{ty + th / 2 + (i - (len(satz) - 1) / 2) * g * 1.2 + g * 0.34:.1f}" font-size="{g}" text-anchor="middle" fill="#33272a">{z}</text>' for i, z in enumerate(satz))
    return f'<g transform="translate({x - breite / 2:.1f} {y - h * f:.1f}) scale({f:.3f})" style="{stil(BASIS | (farben or {}))}">{inhalt}{text}</g>'


def bild(b, h, inhalt, grund='#e4efd3', klasse=''):
    return f'<svg class="{klasse}" viewBox="0 0 {b} {h}" role="img"><rect width="{b}" height="{h}" fill="{grund}"/>{inhalt}</svg>'


LESEN = ['Ich kann', 'kurze Wörter', 'lesen.']
SCHREIBEN = ['Ich schreibe', 'meinen Namen.']
szene = bild(420, 232, ''.join([
    setze('weg', 210, 180, 420),
    setze('baum', 58, 96, 84, {'akzent': AKZENTE[2]}, SCHREIBEN),
    setze('haus', 157, 96, 84, None, LESEN),
    setze('haus', 279, 96, 84, {'dach': AKZENTE[1]}, ['Ich erzähle', 'verständlich.']),
    setze('brunnen', 370, 98, 50, {'dach': AKZENTE[0]}),
    setze('bank', 110, 218, 62),
]))


def reihe(farben, grund='#ffffff'):
    teile = [('haus', 60, 92, LESEN), ('baum', 170, 92, SCHREIBEN), ('brunnen', 262, 56, None), ('bank', 340, 66, None)]
    return bild(400, 110, ''.join(setze(n, x, 101, b, farben, t) for n, x, b, t in teile), grund)


einschaetzungen = ''.join(
    setze('haus', 55 + i * 100, 101, 88, {'einschaetzung': c}, LESEN) if i < 3 else '' for i, c in enumerate(['#8fd07a', '#ffe169', '#ffb066']))
einschaetzungen += setze('baum', 355, 101, 88, {'einschaetzung': '#8fd07a'}, SCHREIBEN)
dachfarben = ''.join(setze('haus' if i % 2 == 0 else 'baum', 55 + i * 100, 101, 88, {'dach': c, 'akzent': c}, LESEN if i % 2 == 0 else SCHREIBEN) for i, c in enumerate(AKZENTE))

schrift = base64.b64encode((WURZEL / 'src/schriften/gruschudru-basic-400.woff2').read_bytes()).decode()
(MUSTER / 'musterblatt.html').write_text(f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Musterblatt Lernlandkarten</title>
<style>
@font-face {{ font-family: Gruschudru; src: url(data:font/woff2;base64,{schrift}) format('woff2'); }}
body {{ margin: 0 auto; max-width: 1100px; padding: 2rem 1.5rem 4rem; font: 18px/1.5 Gruschudru, sans-serif; color: #33272a; background: #fff; }}
h1, h2 {{ font-weight: 400; }} h1 {{ margin: 0 0 1rem; }} h2 {{ margin: 2.4rem 0 .2rem; font-size: 1.35rem; }} p {{ margin: 0 0 .8rem; max-width: 65ch; }}
svg {{ display: block; width: 100%; height: auto; font-family: Gruschudru, sans-serif; border: 2px solid #33272a; }}
.klein {{ width: 105mm; }}
</style></head><body>
<h1>Musterblatt</h1>
{szene}
<h2>Farben je Bereich</h2><p>Beim Haus wechselt das Dach, beim Baum die Äpfel.</p>
{bild(410, 110, dachfarben)}
<h2>Zum Anmalen</h2><p>Dieselben Dateien, alle Flächen weiß.</p>
{reihe(WEISS)}
{bild(420, 110, setze('weg', 210, 110, 420, WEISS), '#ffffff')}
<h2>Selbsteinschätzung</h2><p>Eingefärbt wird beim Haus die Wand, beim Baum die Krone.</p>
{bild(410, 110, einschaetzungen)}
<h2>Kleinste Größe</h2><p>So groß erscheinen die Zeichnungen auf einer vollen A4-Karte.</p>
{bild(420, 110, ''.join([setze('haus', 60, 101, 92, None, LESEN), setze('baum', 170, 101, 92, None, SCHREIBEN), setze('brunnen', 262, 101, 56), setze('bank', 340, 101, 66)]), klasse='klein')}
</body></html>
''', encoding='utf8')
