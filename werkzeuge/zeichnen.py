"""Gemeinsame Bausteine der Zeichenskripte. Regeln: STILRAHMEN.md"""
import json, math, random, re
from pathlib import Path

K = 'stroke="var(--farbe-kontur)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'


def flaeche(rolle, d, farbe):
    return f'  <path data-rolle="{rolle}" d="{d}" fill="var(--farbe-{farbe})" {K}/>'


def strich(d):
    return f'  <path data-rolle="strich" d="{d}" fill="none" {K}/>'


def textfeld(x, y, b, h):
    return f'  <rect data-rolle="textfeld" x="{x}" y="{y}" width="{b}" height="{h}" fill="none"/>'


def einschaetzung(rolle, d, farbe):
    return f'  <path data-rolle="{rolle} einschaetzung" d="{d}" fill="var(--farbe-einschaetzung, var(--farbe-{farbe}))" {K}/>'


def datei(ordner, name, b, h, teile):
    inhalt = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {b} {h}">\n' + '\n'.join(teile) + '\n</svg>\n'
    (ordner / f'{name}.svg').write_text(inhalt, encoding='utf8')


def p(x, y):
    return f'{x:.1f} {y:.1f}'


def glatt(punkte):
    """Weiche geschlossene Kurve durch alle Punkte."""
    m = len(punkte)
    d = 'M' + p(*punkte[0])
    for i in range(m):
        p0, p1, p2, p3 = (punkte[(i + j) % m] for j in (-1, 0, 1, 2))
        a = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        b = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += 'C' + ' '.join([p(*a), p(*b), p(*p2)])
    return d + 'Z'


def band(mitte, breite, start, zugabe=0.0, wackeln=0.7):
    """Umriss eines Weges: beide Kanten schwanken unabhängig voneinander."""
    z = random.Random(start)
    links, rechts = [], []
    for i, (x, y) in enumerate(mitte):
        x0, y0 = mitte[max(0, i - 1)]
        x1, y1 = mitte[min(len(mitte) - 1, i + 1)]
        l = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / l, (x1 - x0) / l
        a, b = (breite / 2 + zugabe + z.uniform(-wackeln, wackeln) for _ in range(2))
        links.append((x + nx * a, y + ny * a))
        rechts.append((x - nx * b, y - ny * b))
    def ende(i, j):
        dx, dy = mitte[i][0] - mitte[j][0], mitte[i][1] - mitte[j][1]
        l = math.hypot(dx, dy)
        r = breite * 0.45 + zugabe
        return (mitte[i][0] + dx / l * r, mitte[i][1] + dy / l * r)
    return glatt(links + [ende(-1, -2)] + rechts[::-1] + [ende(0, 1)])


def rund(rolle, x, y, r, farbe, start=1, ry=None):
    z = random.Random(start)
    ry = ry or r
    return flaeche(rolle, glatt([(x + r * z.uniform(0.94, 1.06) * math.cos(w), y + ry * z.uniform(0.94, 1.06) * math.sin(w)) for w in (0.3, 1.1, 1.9, 2.7, 3.5, 4.3, 5.1, 5.8)]), farbe)


def _bezier(punkte, geschlossen):
    """Punkte (x, y) laufen weich durch, Punkte (x, y, 1) sind Ecken."""
    m = len(punkte)
    hole = lambda i: punkte[i % m] if geschlossen else punkte[max(0, min(m - 1, i))]
    ecke = lambda q: len(q) > 2
    d = 'M' + p(*punkte[0][:2])
    for i in range(m if geschlossen else m - 1):
        p0, p1, p2, p3 = (hole(i + j) for j in (-1, 0, 1, 2))
        a = [p1[k] + ((p2[k] - p1[k]) / 3 if ecke(p1) else (p2[k] - p0[k]) / 6) for k in (0, 1)]
        b = [p2[k] - ((p2[k] - p1[k]) / 3 if ecke(p2) else (p3[k] - p1[k]) / 6) for k in (0, 1)]
        d += 'C' + ' '.join([p(*a), p(*b), p(*p2[:2])])
    return d


def form(rolle, farbe, *punkte):
    return flaeche(rolle, _bezier(punkte, True) + 'Z', farbe)


def umrissform(*punkte):
    return _bezier(punkte, True) + 'Z'


def linie(*zuege):
    """Zierlinien; jeder Zug ist eine Liste von Punkten, ein einzelner Punkt wird ein Tupfen."""
    return strich(''.join(f'M{p(*z[0])}L{z[0][0] + 0.1:.1f} {z[0][1] + 0.1:.1f}' if len(z) == 1 else _bezier(z, False) for z in zuege))


def aus_muster(name, **farben):
    """Übernimmt eine abgenommene Grafik vom Musterblatt."""
    roh = (Path(__file__).resolve().parent.parent / f'muster/{name}.svg').read_text(encoding='utf8')
    roh = re.sub(r'^<svg[^>]*>\n|\n</svg>\s*$', '', roh)
    for alt, neu in farben.items():
        roh = roh.replace(f'--farbe-{alt})', f'--farbe-{neu})')
    return [roh]


def auge(x, y, r=1.1):
    return rund('auge', x, y, r, 'kontur', 3)


def tanne(x, unten, g, farbe):
    q = lambda u, v, *e: (x + u * g, unten + v * g, *e)
    stufe = lambda oben, u, b: form('nadeln', farbe, q(0, oben, 1), q(b * 0.42, (oben + u * 1.3) / 2.3), q(b, u, 1), q(b * 0.62, u + 1), q(b * 0.34, u - 1.6, 1), q(0, u + 1.8), q(-b * 0.36, u - 1.4, 1), q(-b * 0.66, u + 1.2), q(-b, u + 0.4, 1), q(-b * 0.44, (oben + u * 1.3) / 2.3))
    return [form('stamm', 'stamm', q(-4, -18, 1), q(4, -18, 1), q(4.4, 0, 1), q(-4.4, 0, 1)), stufe(-52, -14, 25), stufe(-69, -34, 20), stufe(-84, -54, 14.5)]


def boegen(punkte, tiefe, mitte):
    """Runde Büschel von Punkt zu Punkt, nach außen gewölbt (von mitte weg)."""
    d = ''
    for q, u in zip(punkte, punkte[1:]):
        nx, ny = u[1] - q[1], q[0] - u[0]
        l = math.hypot(nx, ny)
        if nx * ((q[0] + u[0]) / 2 - mitte[0]) + ny * ((q[1] + u[1]) / 2 - mitte[1]) < 0:
            l = -l
        nx, ny = nx / l * tiefe, ny / l * tiefe
        d += 'C' + ' '.join([p(q[0] + nx - (u[0] - q[0]) * 0.08, q[1] + ny - (u[1] - q[1]) * 0.08), p(u[0] + nx + (u[0] - q[0]) * 0.08, u[1] + ny + (u[1] - q[1]) * 0.08), p(*u)])
    return d


def bein(x, oben, unten, b, farbe):
    return form('bein', farbe, (x - b, oben), (x + b, oben), (x + b * 0.62, (oben + unten) / 2 + 2), (x + b * 0.7, unten, 1), (x - b * 0.8, unten, 1), (x - b * 0.55, (oben + unten) / 2 + 2))


def oval(w, a, b, mitte, eckig=2.7):
    """Punkt auf einem rundlichen Rechteck: So passt das Textfeld hinein, ohne dass die Form breiter wird."""
    c, s = math.cos(w), math.sin(w)
    r = (abs(c) ** eckig + abs(s) ** eckig) ** (-1 / eckig)
    return mitte[0] + a * r * c, mitte[1] + b * r * s


def symm(rolle, farbe, x, *halb, w=0.4):
    """Form aus der rechten Hälfte (Abstand von x, Höhe), von oben nach unten. Links steht sie leicht versetzt noch einmal."""
    z = random.Random(int(x * 10) + len(halb))
    j = lambda: z.uniform(-w, w)
    rechts = [(x + h[0] + j(), h[1] + j(), *h[2:]) for h in halb]
    links = [(x - h[0] + j(), h[1] + j(), *h[2:]) for h in reversed(halb) if h[0]]
    return form(rolle, farbe, *rechts, *links)


def kiste(rolle, farbe, x, y, b, h, start=1, w=0.6):
    """Leicht schiefes Rechteck ab der linken oberen Ecke."""
    z = random.Random(start)
    j = lambda: z.uniform(-w, w)
    return form(rolle, farbe, (x + j(), y + j(), 1), (x + b / 2, y + j()), (x + b + j(), y + j(), 1), (x + b + j(), y + h / 2), (x + b + j(), y + h + j(), 1), (x + b / 2, y + h + j()), (x + j(), y + h + j(), 1), (x + j(), y + h / 2))


def blatt(rolle, farbe, start, spitze, bauch, breite):
    """Schmales Blatt, Feder oder Flosse entlang eines Bogens."""
    ort = lambda t: tuple((1 - t) ** 2 * start[k] + 2 * t * (1 - t) * bauch[k] + t * t * spitze[k] for k in (0, 1))
    def neben(t, seite, f):
        (x, y), (x2, y2) = ort(t), ort(t + 0.02)
        l = math.hypot(x2 - x, y2 - y)
        return x - (y2 - y) / l * breite * f * seite, y + (x2 - x) / l * breite * f * seite
    return form(rolle, farbe, (*start, 1), neben(0.3, 1, 0.45), neben(0.65, 1, 0.42), (*spitze, 1), neben(0.65, -1, 0.42), neben(0.3, -1, 0.45))


def stern(rolle, farbe, x, y, r, zacken=5, innen=0.46, dreh=-math.pi / 2, start=1, ecke=True):
    z = random.Random(start)
    punkte = []
    for i in range(zacken * 2):
        w = dreh + math.pi * i / zacken
        q = r * (innen if i % 2 else 1) * z.uniform(0.95, 1.05)
        punkte.append((x + q * math.cos(w), y + q * math.sin(w), *([1] if ecke else [])))
    return form(rolle, farbe, *punkte)


def _flach(teile):
    for t in teile:
        if isinstance(t, str):
            yield t
        else:
            yield from _flach(t)


class Landschaft:
    """Sammelt die Grafiken eines Szenarios und schreibt sie samt szenario.json und Übersicht."""
    def __init__(self, name):
        self.ordner = Path(__file__).resolve().parent.parent / 'src/szenarien' / name
        self.ordner.mkdir(exist_ok=True)
        self.dekos = []

    def datei(self, name, b, h, *teile):
        datei(self.ordner, name, b, h, list(_flach(teile)))

    def deko(self, name, titel, b, h, *teile):
        self.dekos.append({'id': name, 'name': titel, 'grafik': f'deko-{name}'})
        self.datei(f'deko-{name}', b, h, *teile)

    def fertig(self, objekte, **konfiguration):
        import uebersicht
        k = konfiguration | {'objekte': objekte, 'schild': 'schild', 'start': 'start', 'ziel': 'ziel', 'deko': self.dekos}
        (self.ordner / 'szenario.json').write_text(json.dumps(k, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
        uebersicht.schreibe(self.ordner, k, ['Ich kann', 'kurze Wörter', 'lesen.'])
