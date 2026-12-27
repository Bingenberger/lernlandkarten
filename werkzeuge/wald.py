#!/usr/bin/env python3
"""Zeichnet alle Grafiken des Waldes und das Übersichtsblatt: python3 werkzeuge/wald.py"""
import json, math, random, re
from pathlib import Path

import uebersicht
import zeichnen
from zeichnen import aus_muster, auge, bein, boegen, einschaetzung, flaeche, form, linie, oval, p, rund, tanne, textfeld

WURZEL = Path(__file__).resolve().parent.parent
WALD = WURZEL / 'src/szenarien/wald'


def datei(name, b, h, *teile):
    zeichnen.datei(WALD, name, b, h, teile)


# ---------------------------------------------------------------- Bäume
# Auf allen Bäumen gleich, damit die Schrift einheitlich bleibt; so groß, dass kein Text an eine Frucht stößt
FELD = textfeld(18.5, 14.5, 63, 42)



def rundum(n, a, b, mitte, start, streuung=0.14):
    """n Winkel in etwa gleichem Abstand auf dem Umriss, nicht gleichem Winkel: Sonst werden die Büschel oben zu lang."""
    z = random.Random(start)
    dicht = [oval(2 * math.pi * i / 720, a, b, mitte) for i in range(721)]
    laenge = [0]
    for q, u in zip(dicht, dicht[1:]):
        laenge.append(laenge[-1] + math.hypot(u[0] - q[0], u[1] - q[1]))
    def bei(anteil):
        ziel = (anteil % 1) * laenge[-1]
        return 2 * math.pi * next(i for i, l in enumerate(laenge) if l >= ziel) / 720
    return lambda i: bei((i + (z.uniform(-streuung, streuung) if i == int(i) else 0)) / n)


def bogenkrone(n, a, b, mitte, tiefe, start):
    """Krone aus runden Büscheln, die an kleinen Kerben zusammenstoßen."""
    z = random.Random(start)
    winkel = rundum(n, a, b, mitte, start)
    kerben = [oval(winkel(i), a, b, mitte) for i in range(n)]
    d = 'M' + p(*kerben[0])
    for i in range(n):
        v, u = kerben[i], kerben[(i + 1) % n]
        t = tiefe * z.uniform(0.85, 1.2)
        raus = lambda q: (q[0] - mitte[0], q[1] - mitte[1])
        def griff(q, zu):
            x, y = raus(q)
            l = math.hypot(x, y)
            return q[0] + x / l * t * 1.35 + (zu[0] - q[0]) * 0.1, q[1] + y / l * t * 1.35 + (zu[1] - q[1]) * 0.1
        d += 'C' + ' '.join([p(*griff(v, u)), p(*griff(u, v)), p(*u)])
    return d + 'Z'


def spitzkrone(n, a, b, mitte, tiefe, start):
    """Krone aus Nadelbüscheln: außen Spitzen, dazwischen runde Kehlen."""
    z = random.Random(start)
    winkel = rundum(n, a, b, mitte, start, 0.1)
    spitzen = [oval(winkel(i), a + tiefe * f, b + tiefe * f, mitte) for i in range(n) for f in [z.uniform(0.85, 1.15)]]
    d = 'M' + p(*spitzen[0])
    for i in range(n):
        d += 'Q' + p(*oval(winkel(i + 0.5), a - tiefe * 0.75, b - tiefe * 0.75, mitte)) + ' ' + p(*spitzen[(i + 1) % n])
    return d + 'Z'


def obstbaum():
    """Der Baum vom Musterblatt. Die oberen Früchte rücken nach außen und eine Linie wird kürzer, damit der Text frei steht."""
    baum = re.sub(r'\n *<rect data-rolle="textfeld"[^>]*>', '', aus_muster('baum', akzent='dach')[0])
    baum = baum.replace('C18.4 15.4 18.2 17 18.6 18.8', 'C18.5 14.6 18 15.6 17.4 16.4')
    for anfang, dx in (('M16.8 23.9', -2.4), ('M92.8 22.5', 2)):
        alt = re.search(re.escape(anfang) + '[^"]*', baum).group()
        neu = re.sub(r'([\d.]+) ([\d.]+)', lambda t: p(float(t[1]) + dx, float(t[2])), alt)
        baum = baum.replace(alt, neu)
    return baum


datei('baum-1', 100, 92, obstbaum(), FELD)


def eichel(x, y, dreh, start):
    c, s = math.cos(dreh), math.sin(dreh)
    q = lambda u, v, *e: (x + u * c - v * s, y + u * s + v * c, *e)
    return [form('frucht', 'dach', q(-4.4, -0.6), q(-4.3, 4.6), q(0, 9.6), q(4.4, 4.4), q(4.4, -0.6)),
            form('hut', 'stamm', q(-5.4, 0.2), q(-3.8, -3.6), q(0, -4.8), q(4, -3.6), q(5.4, 0.2), q(0, 1))]


# Eiche: dicker Stamm mit Wurzeln, viele Büschel, Eicheln
datei('baum-2', 100, 92,
      form('stamm', 'stamm', (38, 58), (39.4, 72), (36, 82), (28.6, 88.6, 1), (36.4, 88), (42.4, 90.2), (50, 88.4), (57.4, 90.4), (63.6, 88), (71.6, 88.8, 1), (63.8, 81.4), (60.6, 72), (62, 58)),
      linie([(44.6, 74), (45.2, 78), (43.8, 82.4)], [(55.2, 75.4), (54.8, 79), (56, 83)], [(50, 71.4), (50.4, 74.6)]),
      einschaetzung('krone', bogenkrone(14, 44, 30.4, (50, 36.6), 5.2, 5), 'krone'),
      *eichel(8.6, 21, 0.25, 1), *eichel(91.4, 24, -0.2, 2), *eichel(11.4, 55.4, 0.1, 3), *eichel(88.8, 56, -0.15, 4), *eichel(38, 64, 0.15, 5), *eichel(62.6, 64.4, -0.1, 6),
      FELD)


def bluete(x, y, r, start, farbe='dach'):
    """Fünf Blütenblätter als eine Fläche: So bleibt auch klein genug Farbe sichtbar."""
    dreh = random.Random(start).uniform(0, 1.2)
    ort = lambda i, q: (x + q * math.cos(dreh + 2 * math.pi * i / 5), y + q * math.sin(dreh + 2 * math.pi * i / 5))
    d = 'M' + p(*ort(0, r * 0.68))
    for i in range(5):
        d += 'C' + ' '.join([p(*ort(i + 0.04, r * 1.42)), p(*ort(i + 0.96, r * 1.42)), p(*ort(i + 1, r * 0.68))])
    return [flaeche('bluete', d + 'Z', farbe), rund('mitte', x, y, r * 0.24, 'sonne', start + 7)]


# Blütenbaum: geteilter Stamm, wenige große Büschel
datei('baum-3', 100, 92,
      form('stamm', 'stamm', (30, 56, 1), (41, 69), (45, 78), (42.4, 85), (37.4, 89.4, 1), (45, 88.6), (51, 90.2), (57.6, 88.8), (64.4, 89.6, 1), (58.8, 84), (56.6, 77), (60.4, 69), (70, 57, 1), (61, 57), (52.6, 66.6), (50, 72, 1), (47, 66), (40, 56.6)),
      linie([(49.6, 78.6), (50.2, 82), (49.4, 84.6)]),
      einschaetzung('krone', bogenkrone(9, 42.4, 29.4, (50, 36.8), 8.4, 14), 'krone'),
      *bluete(9.8, 15.6, 6.3, 20), *bluete(90.2, 17, 6.3, 30), *bluete(9, 51, 6.3, 40), *bluete(91, 52, 6.3, 50), *bluete(35, 66.4, 6.3, 70), *bluete(67, 66.6, 6.3, 80),
      FELD)


def zapfen(x, y, start):
    z = random.Random(start)
    j = lambda: z.uniform(-0.3, 0.3)
    return [linie([(x, y - 6.4), (x + 0.4, y - 9)]),
            form('zapfen', 'dach', (x + j(), y - 6.8), (x + 4.9, y - 2.6 + j()), (x + 4.6, y + 3.2), (x + j(), y + 8.8), (x - 4.6, y + 3.2 + j()), (x - 4.9, y - 2.6)),
            linie([(x - 4.4, y - 0.8), (x, y + 1.6), (x + 4.4, y - 0.8)])]


# Kiefer: schlanker Stamm mit Aststummel, Nadelbüschel, Zapfen
datei('baum-4', 100, 92,
      form('stamm', 'stamm', (45, 58), (45.8, 70), (44.6, 80), (40.4, 88.8, 1), (47, 88), (51.6, 90), (56.4, 88.2), (62, 89, 1), (57.4, 80.4), (56.4, 75.4, 1), (62.8, 71.6, 1), (61.4, 68.4, 1), (55.8, 70.4, 1), (55.6, 58)),
      linie([(50.4, 72), (51, 75.4), (50.2, 78.8)], [(49, 82.4), (49.2, 85)]),
      einschaetzung('krone', spitzkrone(19, 43, 30.6, (50, 36.4), 4.8, 9), 'krone'),
      *zapfen(9.6, 23, 1), *zapfen(90.4, 21.6, 2), *zapfen(12, 53.6, 3), *zapfen(88.4, 54, 4), *zapfen(35.4, 66.6, 5), *zapfen(68.6, 66, 6),
      FELD)

# ---------------------------------------------------------------- Schild, Start, Ziel
# Rohes Brett mit gesplitterten Enden
datei('schild', 92, 28,
      form('schild', 'dach', (5.6, 2.6, 1), (30, 1.8), (60, 3.4), (85.4, 2, 1), (88.2, 8.6, 1), (85.8, 12.4, 1), (90.2, 18.2, 1), (87, 25.6, 1), (60, 26.4), (30, 25), (4.2, 26.2, 1), (1.8, 19.6, 1), (5, 15.4, 1), (2, 9.4, 1)),
      linie([(6.2, 6.8), (8.2, 6.6)], [(6, 21.6), (7.8, 21.9)], [(84.6, 6.2), (83, 6.4)], [(85.4, 22), (83.6, 21.7)]),
      textfeld(9, 4, 74, 20))


def pilz(x, unten, g, farbe='ziegel', start=1):
    """Fliegenpilz; g ist die Hutbreite."""
    q = lambda u, v, *e: (x + u * g, unten + v * g, *e)
    return [form('stiel', 'schild', q(-0.15, -0.52), q(0.14, -0.52), q(0.14, -0.2), q(0.24, 0, 1), q(-0.24, 0.01, 1), q(-0.14, -0.2)),
            form('hut', farbe, q(-0.5, -0.46), q(-0.42, -0.74), q(-0.2, -0.94), q(0.08, -0.97), q(0.34, -0.8), q(0.49, -0.48), q(0.26, -0.41), q(0, -0.45), q(-0.26, -0.4))]


datei('start', 52, 52,
      form('pfosten', 'stamm', (22.8, 22, 1), (23.4, 36), (22.4, 50, 1), (29.6, 50.2, 1), (28.8, 44.4, 1), (33.4, 40.4, 1), (31.4, 38, 1), (28.6, 40, 1), (29, 22, 1)),
      *pilz(14, 50.2, 13),
      form('schild', 'schild', (4, 6.4, 1), (18, 5.6), (34, 7.4), (47.8, 6, 1), (49.6, 11.6, 1), (47.4, 16, 1), (50.2, 21.6, 1), (47.8, 28.4, 1), (32, 27.4), (18, 29), (3.6, 28, 1), (1.8, 22.4, 1), (4.6, 18, 1), (2.2, 12, 1)),
      textfeld(6, 9.5, 40, 16))
datei('ziel', 52, 52,
      form('fahne', 'schild', (10, 4.4, 1), (20, 3), (31, 5.8), (40, 3.8), (50, 4.8, 1), (43, 16.2, 1), (50.2, 27.2, 1), (41, 26), (31, 28.4), (20, 25.6), (10, 27.4, 1)),
      form('pfosten', 'holz', (6.6, 2.8, 1), (7.2, 20), (6.4, 40, 1), (11, 40, 1), (10.6, 20), (11.2, 3, 1)),
      form('stumpf', 'stamm', (2.4, 39.6), (2.8, 45), (0.8, 50.4, 1), (9, 49.6), (18.8, 50.6, 1), (16, 45), (16.4, 39.6)),
      rund('schnitt', 9.4, 39.4, 7, 'holz', 4, 2.8),
      linie([(8.8, 36), (8.6, 39.2)]),
      textfeld(12, 8, 29, 16))

# ---------------------------------------------------------------- Dekoration
DEKO = []


def deko(name, titel, b, h, *teile):
    DEKO.append({'id': name, 'name': titel, 'grafik': f'deko-{name}'})
    datei(f'deko-{name}', b, h, *teile)



deko('tannen', 'Tannen', 82, 90, *tanne(28, 88.4, 1.02, 'tanne'), *tanne(61, 88.6, 0.68, 'laub'))
deko('pilze', 'Fliegenpilze', 66, 56,
     *pilz(27, 52.8, 47), rund('tupfen', 17, 20.6, 3, 'schild', 2), rund('tupfen', 28.4, 12.6, 3.2, 'schild', 5), rund('tupfen', 39, 21.6, 3, 'schild', 8), rund('tupfen', 27.4, 24.8, 2.4, 'schild', 9),
     *pilz(52.4, 53.4, 22),
     form('gras', 'laub', (4, 54), (4.4, 47, 1), (9, 50.4), (10.6, 44, 1), (14.4, 50), (18.4, 46.4, 1), (20, 54)))
deko('stumpf', 'Baumstumpf', 78, 52,
     form('stumpf', 'stamm', (13, 13), (14, 28), (11, 40), (2.4, 49.4, 1), (14, 47), (25, 50.2), (38, 48), (51, 50.4), (63, 47.4), (75.4, 49.6, 1), (66, 39), (64, 27), (65, 13)),
     rund('schnitt', 39, 13.4, 26.6, 'holz', 3, 10),
     linie([(24, 13.6), (30, 9), (42, 8.4), (52, 11.4), (53, 15.4), (44, 18.4), (33, 18)], [(33, 13.8), (38, 11.6), (44.6, 12.8), (43, 15)], [(25, 29), (26, 34), (24.8, 39)], [(37.4, 31.6), (38, 36.6)], [(52, 28.6), (51.4, 34), (53, 39.4)]),
     linie([(68.6, 45), (69, 38), (67.4, 32)]), form('blatt', 'laub', (67.6, 34, 1), (60.6, 32), (57.6, 25.4, 1), (65, 26.4)), form('blatt', 'laub', (68, 32.6, 1), (69.6, 25.6), (76, 22.4, 1), (75, 29.8)))


def stamm_ende(x, y, r, start):
    z = random.Random(start)
    ring = [(x + r * 0.5 * z.uniform(0.92, 1.08) * math.cos(w), y + r * 0.5 * z.uniform(0.92, 1.08) * math.sin(w)) for w in (0.4, 1.3, 2.2, 3.1, 4, 4.9, 5.7)]
    return [rund('stamm', x, y, r, 'holz', start), linie(ring), linie([(x, y)])]


deko('holz', 'Holzstapel', 88, 62, *[t for i, (x, y) in enumerate([(16.4, 46), (43.6, 46.4), (71, 46), (30.2, 24), (57.4, 23.6)]) for t in stamm_ende(x, y, 13.2, i + 2)],
     form('blatt', 'laub', (55, 10.8, 1), (48.4, 9.6), (46, 3, 1), (53.4, 3.6)), linie([(50, 6.4), (56, 11.4)]))
deko('felsen', 'Felsen', 84, 50,
     form('fels', 'mauer', (3, 47.6, 1), (5.4, 30), (16, 14), (31, 5), (44, 9), (54, 24), (58, 47.4, 1), (30, 46.4)),
     form('moos', 'laub', (12, 19.6), (20, 9), (32, 3), (43, 7), (48.6, 14), (44, 18.4), (40, 13.6), (35, 20.4), (29.4, 14), (24, 22), (18.6, 16.6)),
     form('fels', 'mauer', (45, 47.8, 1), (48, 34), (58, 26.6), (70, 28), (78, 36), (81.4, 47.4, 1), (62, 48.6)),
     linie([(16, 32), (20.4, 35), (19.4, 40)], [(38, 30), (35.6, 34.4)], [(62, 37), (66.4, 39.4)]))



def wedel(start, spitze, bauch, breite, farbe):
    """Farnwedel: schlanke Blattform mit gebuchtetem Rand und Mittelrippe."""
    ort = lambda t: tuple((1 - t) ** 2 * start[k] + 2 * t * (1 - t) * bauch[k] + t * t * spitze[k] for k in (0, 1))
    n = 6
    def rand(seite):
        punkte = []
        for i in range(n):
            t = i / n
            (x, y), (x2, y2) = ort(t), ort(t + 0.02)
            l = math.hypot(x2 - x, y2 - y)
            w = breite * (0.25, 0.75, 0.95, 0.85, 0.65, 0.4)[i] * seite
            punkte.append((x - (y2 - y) / l * w, y + (x2 - x) / l * w))
        return punkte
    links, rechts = rand(1), rand(-1)
    d = 'M' + p(*links[0])
    for zug in (links + [spitze], [spitze] + rechts[::-1]):
        for q, u in zip(zug, zug[1:]):
            d += boegen([q, u], 2.6, ort(min(range(21), key=lambda k: math.dist(ort(k / 20), q)) / 20))
    return [flaeche('farn', d + 'Z', farbe), linie([ort(0.04), ort(0.3), ort(0.6), ort(0.86)])]


deko('farn', 'Farn', 96, 64,
     *wedel((43, 60), (4, 38), (17, 20), 6.4, 'tanne'), *wedel((52, 60), (92, 39), (78, 20), 6.4, 'tanne'),
     *wedel((45, 60), (20, 6), (30, 26), 6.8, 'laub'), *wedel((50, 60), (76, 7), (66, 26), 6.8, 'laub'), *wedel((47.6, 61), (48.6, 3), (46.6, 30), 7, 'tanne'))


def beeren(x, y, start):
    return [rund('beere', x + dx, y + dy, 3.9, 'bluete', start + i) for i, (dx, dy) in enumerate([(-4, 0), (3.8, 0.6), (0, 5.8)])]


deko('beeren', 'Beerenstrauch', 84, 60,
     flaeche('busch', 'M10 57.4' + boegen([(10, 57.4), (6.6, 40), (12, 24), (27, 13), (45, 9.4), (62, 14.6), (73.4, 27), (77, 42), (73.4, 57.6)], 6.4, (42, 44)) + 'C52 58.8 31 56.8 10 57.4Z', 'tanne'),
     *beeren(20.6, 33, 1), *beeren(42, 18, 5), *beeren(62.4, 31.6, 9), *beeren(33, 45, 13), *beeren(54.6, 46, 17))
deko('bruecke', 'Holzbrücke', 126, 66,
     form('bach', 'himmel', (34, 46), (48, 42), (78, 42), (92, 46), (98, 56), (90, 63.4), (62, 62), (36, 63.6), (28, 56)),
     linie([(42, 55), (47, 53.4), (52, 55)], [(70, 57.6), (75, 56), (80, 57.6)]),
     *[form('pfosten', 'stamm', (x - 2.6, o, 1), (x + 2.6, o + 0.4, 1), (x + 2.2, u, 1), (x - 2.4, u, 1)) for x, o, u in [(10, 22, 52), (36.4, 11.6, 42), (63, 7.4, 38), (89.6, 11.4, 42), (116, 22, 52)]],
     form('gelaender', 'holz', (4, 26.8, 1), (34, 15.6), (63, 11.4), (92, 15.4), (122, 26.4, 1), (122, 31.4, 1), (92, 20.6), (63, 16.4), (34, 20.8), (4.4, 31.8, 1)),
     form('steg', 'holz', (2, 48.4, 1), (32, 37), (63, 32.8), (94, 37), (124, 48, 1), (123.6, 56.6, 1), (94, 45.8), (63, 41.6), (32, 45.8), (2.6, 57, 1)),
     linie([(18, 42.6), (18.4, 50.4)], [(33, 37.4), (33.4, 45)], [(48, 34), (48.2, 42)], [(63.4, 33), (63.2, 41)], [(78.4, 34.2), (78, 42)], [(93.4, 37.4), (93, 45)], [(108.4, 42.4), (108, 50.4)]))
# ---------------- Tiere: einfache Formen, ein Punkt als Auge



deko('reh', 'Reh', 86, 94,
     bein(40, 58, 91.4, 3.8, 'stamm'), bein(66, 56, 91.6, 4.2, 'stamm'),
     form('schwanz', 'schild', (74, 42), (80, 40), (82.4, 46), (79, 52), (74.4, 50)),
     form('koerper', 'fell', (6, 29), (7.4, 23.6), (15, 18.6), (24, 14.8), (31, 18), (34, 27), (38.6, 37), (52, 40), (66, 38.4), (76, 43), (77.4, 54), (71, 62.4), (56, 61.4), (42, 64), (31, 60), (26.6, 50), (24, 36), (17, 33.4), (9.4, 33.4)),
     bein(33.6, 57, 92, 4, 'fell'), bein(72, 54, 92, 4.6, 'fell'),
     linie([(29.8, 60), (32, 62.6)], [(67, 59), (68, 62)]),
     form('ohr', 'fell', (26, 17, 1), (31, 8.6), (41, 5.4, 1), (39.4, 14), (31, 20, 1)),
     linie([(23, 15), (22, 8.6), (24.4, 2.6)], [(22, 9.4), (18, 6)]),
     auge(18.6, 24.6, 1.5), rund('nase', 7, 27, 2, 'kontur', 5),
     linie([(48, 46.4)], [(56, 45)], [(64, 46)], [(52, 52)], [(60.6, 51.4)]))
deko('fuchs', 'Fuchs', 82, 78,
     form('schwanz', 'fuchs', (46, 74), (60, 74.6), (72, 66), (77, 51), (72, 36), (64, 27, 1), (60, 38), (59, 49), (53, 58), (44, 64)),
     form('spitze', 'schild', (64, 27, 1), (72, 36), (75.4, 43.4, 1), (70, 41.8), (67, 45, 1), (63.6, 42.6), (59.4, 45, 1), (60, 38)),
     form('koerper', 'fuchs', (21, 42), (38, 41), (49, 52), (53, 66), (50, 75.6, 1), (18, 75.6, 1), (18.6, 60)),
     form('brust', 'schild', (22, 44), (36, 44), (36.4, 54), (30, 63), (23, 55)),
     form('kopf', 'fuchs', (10.6, 4, 1), (16, 9), (21.6, 14.4, 1), (29, 13), (36.6, 14.2, 1), (42, 9), (47.8, 4.2, 1), (48.6, 18), (52, 30, 1), (42, 38), (29.4, 47.4, 1), (16.6, 38), (6.4, 29.6, 1), (10, 18)),
     form('wange', 'schild', (6.4, 29.6, 1), (15, 28.6), (23, 33), (29.4, 41, 1), (29.4, 47.4, 1), (16.6, 38)),
     form('wange', 'schild', (52, 30, 1), (43.4, 28.8), (35.6, 33), (29.4, 41, 1), (29.4, 47.4, 1), (42, 38)),
     auge(20.4, 26, 1.7), auge(38.4, 26.2, 1.7), rund('nase', 29.4, 45, 3, 'kontur', 7),
     linie([(29, 75), (29.4, 68.6)], [(40, 75), (40.6, 68)]))
deko('hase', 'Hase', 64, 78,
     rund('schwanz', 55, 62, 6.4, 'schild', 4),
     form('koerper', 'hase', (22, 42), (36, 41), (49, 50), (56, 64), (52, 75, 1), (12.6, 75.4, 1), (15, 69), (19, 62), (18, 52)),
     form('ohr', 'hase', (26, 24, 1), (27, 10), (34, 2), (38.6, 8), (36, 20), (31, 28, 1)),
     form('ohr', 'hase', (15, 24, 1), (11, 11), (14, 2), (20.6, 5), (23.6, 16), (23, 26, 1)),
     form('kopf', 'hase', (4.6, 35), (8.4, 26), (18, 21), (29, 23), (35, 32), (32, 42), (22, 46.4), (10, 43.6)),
     auge(16.4, 31.6, 1.7), rund('nase', 5.4, 35.4, 1.9, 'kontur', 2),
     linie([(31, 73), (30, 65), (36, 58), (45, 60)], [(18, 17), (17, 9.6)], [(9, 40), (12.6, 40.4)], [(21, 75), (21.4, 70)]))


def stacheln(mitte, a, b, von, bis, n, tiefe, start):
    z = random.Random(start)
    punkte = []
    for i in range(n + 1):
        w = math.radians(von + (bis - von) * i / n)
        punkte.append((mitte[0] + a * math.cos(w), mitte[1] - b * math.sin(w), 1))
        if i < n:
            w = math.radians(von + (bis - von) * (i + 0.62) / n)
            t = tiefe * z.uniform(0.85, 1.15)
            punkte.append((mitte[0] + (a + t) * math.cos(w), mitte[1] - (b + t) * math.sin(w), 1))
    return punkte


deko('igel', 'Igel', 72, 46,
     form('fuss', 'haut', (19, 38), (27, 38), (28, 43.6), (16.6, 43.6)), form('fuss', 'haut', (47, 38), (55, 38), (56, 43.6), (44.6, 43.6)),
     form('kopf', 'haut', (3, 34.6), (11, 26), (20, 18.6), (31, 20), (34, 40, 1), (18, 41.4), (7, 38.6)),
     form('stacheln', 'stamm', *stacheln((41, 40), 24.6, 28, 0, 138, 13, 6, 3), (25, 28), (28, 40.6, 1), (46, 42)),
     linie([(33, 24), (36, 20)], [(44, 21), (47, 16.6)], [(54, 26), (58, 23)], [(38, 33), (41, 29)], [(49, 33), (52.6, 30)], [(59, 36), (62, 34)]),
     auge(15.4, 29.6, 1.6), rund('nase', 4.4, 34.4, 2.4, 'kontur', 8), linie([(10, 38), (13.4, 37.6)]))
deko('eule', 'Eule', 72, 82,
     form('ast', 'stamm', (2, 67, 1), (20, 65), (44, 67.4), (69, 63.6, 1), (70, 69, 1), (46, 74), (22, 72), (2.6, 73.6, 1)),
     form('blatt', 'laub', (62, 65.4, 1), (60, 58), (65, 51.4, 1), (69.4, 58.4)),
     form('koerper', 'holz', (17, 8, 1), (26, 12.4), (36, 12), (45, 12.6), (54.4, 8.4, 1), (55.4, 22), (56, 42), (50, 58), (36, 66.6), (22, 58), (15.6, 42), (16, 22)),
     form('bauch', 'schild', (26, 40), (36, 37.6), (46, 40), (46, 52), (36, 61), (26, 52)),
     form('fluegel', 'stamm', (15.8, 34, 1), (23.4, 40), (25.4, 50), (22, 58.4, 1), (16.6, 50)), form('fluegel', 'stamm', (56, 34, 1), (48.4, 40), (46.6, 50), (50, 58.4, 1), (55.4, 50)),
     rund('auge', 26.8, 25.4, 8.6, 'schild', 2), rund('auge', 45, 25.6, 8.6, 'schild', 6), rund('pupille', 27.8, 26, 3.2, 'kontur', 3), rund('pupille', 44, 26.2, 3.2, 'kontur', 4),
     form('schnabel', 'sonne', (32.6, 30, 1), (36, 28.8), (39.4, 30.2, 1), (36, 38, 1)),
     linie([(31, 45), (33, 47.4), (35.4, 45)], [(37.6, 45), (39.8, 47.4), (42, 45)], [(34, 52), (36, 54.4), (38.4, 52)], [(30, 65), (30, 69)], [(42, 65.4), (42, 69.4)]))
deko('falter', 'Schmetterling', 56, 46,
     form('fluegel', 'sonne', (27, 21, 1), (20, 8), (8, 3.4), (2.6, 11), (8, 22), (20, 25.6)), form('fluegel', 'sonne', (29, 21, 1), (36, 8), (48, 3.6), (53.4, 11.4), (48, 22), (36, 25.6)),
     form('fluegel', 'bluete', (27, 24, 1), (15, 25), (9.6, 33), (14, 41), (22.6, 38)), form('fluegel', 'bluete', (29, 24, 1), (41, 25), (46.4, 33), (42, 41), (33.4, 38)),
     rund('tupfen', 11.6, 13, 3, 'schild', 3), rund('tupfen', 44.6, 13.2, 3, 'schild', 5),
     form('leib', 'stamm', (28, 12), (30.4, 18), (30, 32), (28, 39), (26, 32), (25.6, 18)),
     linie([(27, 12.6), (25, 7), (21.4, 3.6)], [(29, 12.6), (31, 7), (34.6, 3.8)]))

KONFIGURATION = {
    'name': 'Wald', 'reihenfolge': 2, 'objektname': 'einen Baum', 'hintergrund': '#e4efd3',
    'objekte': [f'baum-{i}' for i in range(1, 5)], 'schild': 'schild', 'start': 'start', 'ziel': 'ziel',
    'farben': {'krone': '#cfe4ae', 'stamm': '#a87b52', 'holz': '#d9b07c', 'laub': '#7fae62', 'tanne': '#5e9168', 'mauer': '#c4bcb3', 'ziegel': '#c65a4e', 'bluete': '#e58a8f',
               'himmel': '#a9d3e4', 'sonne': '#f6cf5b', 'schild': '#fffdf8', 'fell': '#c79566', 'fuchs': '#dd8447', 'hase': '#cdbba6', 'haut': '#efd9b8'},
    'wegarten': [{'id': 'waldweg', 'name': 'Waldweg', 'fuellung': '#cfad7f', 'rand': '#efe0bd', 'muster': {'art': 'steine', 'farbe': '#a98a5e'}}],
    'deko': DEKO,
}
(WALD / 'szenario.json').write_text(json.dumps(KONFIGURATION, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
uebersicht.schreibe(WALD, KONFIGURATION, ['Ich kann', 'kurze Wörter', 'lesen.'])
