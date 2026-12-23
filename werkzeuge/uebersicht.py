"""Schreibt das Übersichtsblatt einer Landschaft nach muster/<name>.html: farbig und zum Anmalen."""
import base64, re

KONTUR = '#33272a'
AKZENTE = ['#c65a4e', '#5d9fb8', '#d9a441', '#9a82bd']


def masse(ordner, name):
    roh = (ordner / f'{name}.svg').read_text(encoding='utf8')
    b, h = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', roh).groups())
    return re.sub(r'^<svg[^>]*>|</svg>\s*$', '', roh), b, h


def setze(ordner, name, x, y, farben, faktor=1.0, satz=None):
    inhalt, b, h = masse(ordner, name)
    text = ''
    if satz:
        tx, ty, tb, th = map(float, re.search(r'textfeld" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"', inhalt).groups())
        g = 8.6 if len(satz) > 1 else 12
        text = ''.join(f'<text x="{tx + tb / 2}" y="{ty + th / 2 + (i - (len(satz) - 1) / 2) * g * 1.2 + g * 0.34:.1f}" font-size="{g}" text-anchor="middle" fill="{KONTUR}">{z}</text>' for i, z in enumerate(satz))
    stil = ';'.join(f'--farbe-{k}:{v}' for k, v in farben.items())
    return f'<g transform="translate({x - b * faktor / 2:.1f} {y - h * faktor:.1f}) scale({faktor})" style="{stil}">{inhalt}{text}</g>'


def blatt(ordner, k, satz, farbig):
    weiss = {n: '#ffffff' for n in k['farben']} | {'kontur': KONTUR, 'wand': '#ffffff', 'dach': '#ffffff'}
    f = lambda i=0: ({'wand': '#fffdf8'} | k['farben'] | {'kontur': KONTUR, 'dach': AKZENTE[i]}) if farbig else weiss
    teile = [setze(ordner, name, 62 + i * 112, 104, f(i), satz=satz) for i, name in enumerate(k['objekte'])]
    teile += [setze(ordner, 'schild', 510, 50, f(1), satz=['Lesen']), setze(ordner, 'start', 484, 106, f(), satz=['Start']), setze(ordner, 'ziel', 544, 106, f(), satz=['Ziel'])]
    reihen = [[]]
    for d in k['deko']:
        _, b, h = masse(ordner, d['grafik'])
        if sum(r[1] + 16 for r in reihen[-1]) + b > 566:
            reihen.append([])
        reihen[-1].append((d['grafik'], b, h))
    y = 104
    for reihe in reihen:
        x, y = 14, y + 18 + max(r[2] for r in reihe)
        for name, b, _ in reihe:
            teile.append(setze(ordner, name, x + b / 2, y, f()))
            x += b + 16
    return f'<svg viewBox="0 0 590 {y + 14}" role="img"><rect width="590" height="{y + 14}" fill="{k["hintergrund"] if farbig else "#ffffff"}"/>{"".join(teile)}</svg>'


def schreibe(ordner, k, satz):
    wurzel = ordner.parent.parent.parent
    schrift = base64.b64encode((wurzel / 'src/schriften/gruschudru-basic-400.woff2').read_bytes()).decode()
    (wurzel / f'muster/{ordner.name}.html').write_text(f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{k['name']}</title>
<style>
@font-face {{ font-family: Gruschudru; src: url(data:font/woff2;base64,{schrift}) format('woff2'); }}
body {{ margin: 0 auto; max-width: 1200px; padding: 2rem 1.5rem 4rem; font: 18px/1.5 Gruschudru, sans-serif; color: {KONTUR}; background: #fff; }}
h1, h2 {{ font-weight: 400; margin: 0 0 .8rem; }} h2 {{ margin-top: 2rem; }}
svg {{ display: block; width: 100%; height: auto; font-family: Gruschudru, sans-serif; border: 2px solid {KONTUR}; }}
</style></head><body><h1>{k['name']}</h1>{blatt(ordner, k, satz, True)}<h2>Zum Anmalen</h2>{blatt(ordner, k, satz, False)}</body></html>
''', encoding='utf8')
