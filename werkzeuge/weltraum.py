#!/usr/bin/env python3
"""Zeichnet alle Grafiken des Weltraums und das Übersichtsblatt: python3 werkzeuge/weltraum.py"""
import math, random

from zeichnen import Landschaft, auge, einschaetzung, form, kiste, linie, oval, rund, stern, symm, textfeld, umrissform

L = Landschaft('weltraum')
FELD = textfeld(18.5, 27, 63, 40)
MITTE = (50, 47)


def rand(w, f=1.0):
    """Punkt auf dem Rand des Planeten; Winkel in Grad, 90 ist unten"""
    return oval(math.radians(w), 41 * f, 38.4 * f, MITTE, 2.25)


def scheibe(start, tiefer=0):
    z = random.Random(start)
    return einschaetzung('planet', umrissform(*[(x, y + tiefer) for w in range(0, 360, 30) for x, y in [rand(w, z.uniform(0.985, 1.015))]]), 'planet')


def land(von, bis, *innen):
    """Fläche am Rand des Planeten: außen dem Umriss nach, innen über die angegebenen Punkte zurück"""
    n = 5
    bogen = [rand(von + (bis - von) * i / n) for i in range(n + 1)]
    return form('land', 'dach', (*bogen[0], 1), *bogen[1:-1], (*bogen[-1], 1), *innen)


def streifen(rechts_aussen, rechts_innen, aussen, innen):
    """Band quer über den Planeten; die linken Enden liegen den rechten gegenüber"""
    return form('streifen', 'dach', (*rand(rechts_aussen), 1), (*rand(rechts_innen), 1), *innen, (*rand(180 - rechts_innen), 1), (*rand(180 - rechts_aussen), 1), *aussen)


def krater(x, y, r, start):
    return [rund('krater', x, y, r, 'dach', start, r * 0.74), linie([(x - r * 0.5, y - r * 0.12), (x, y - r * 0.36), (x + r * 0.5, y - r * 0.14)])]


# Ringplanet: Der Ring läuft hinter dem Planeten durch und unter dem Text vorbei
ellipse = lambda b, winkel: [(50 + 48.4 * math.cos(math.radians(w)), 57 + b * math.sin(math.radians(w)) + 0.4 * math.sin(w)) for w in winkel]
L.datei('planet-1', 100, 92,
        form('ring', 'dach', *ellipse(20.5, range(0, 360, 30))),
        scheibe(1, 4),
        form('ring', 'dach', (*ellipse(20.5, [0])[0], 1), *ellipse(20.5, range(25, 160, 26)), (*ellipse(20.5, [180])[0], 1), *ellipse(13.4, range(155, 20, -26))),
        FELD)
# Kraterplanet
L.datei('planet-2', 100, 92, scheibe(5),
        krater(28, 18.6, 6.4, 2), krater(49, 15.4, 4.4, 4), krater(70, 18.6, 7, 6), krater(30, 74.6, 5.4, 3), krater(51, 77, 6.8, 8), krater(71, 74.4, 4.6, 5),
        FELD)
# Planet mit Kontinenten und zwei Monden
L.datei('planet-3', 100, 92, scheibe(9),
        land(196, 268, (45, 17), (40, 23), (32, 21), (25, 26), (17, 28), (14, 35)),
        land(12, 84, (56, 74), (63, 71), (69, 74), (76, 69), (83, 67)),
        rund('mond', 90, 13.4, 8.4, 'dach', 3), linie([(87.4, 11)], [(91.4, 15.4)], [(87.6, 16.6)]),
        rund('mond', 9.4, 80, 6.6, 'dach', 6), linie([(7.6, 78.4)], [(11, 81.6)]),
        FELD)
# Streifenplanet
L.datei('planet-4', 100, 92, scheibe(13),
        streifen(309, 330, [(38, 14.4), (50, 16), (62, 14)], [(66, 25), (50, 23.6), (34, 25.4)]),
        streifen(50, 30, [(38, 80), (50, 78.4), (62, 80)], [(66, 69.4), (50, 71), (34, 69.2)]),
        linie([(30, 20.4), (36, 19.4), (42, 20.4)], [(60, 19.4), (66, 18.6), (71, 20)], [(34, 74.6), (40, 75.6), (46, 74.6)], [(60, 75), (66, 74)]),
        FELD)

# ---------------------------------------------------------------- Schild (liegende Rakete), Start, Ziel (Mond)
L.datei('schild', 92, 28,
        form('flamme', 'sonne', (9, 8, 1), (1.4, 9.4, 1), (4.6, 12.4, 1), (0.8, 14.4, 1), (4.8, 16.6, 1), (1.6, 19.4, 1), (9, 20, 1)),
        form('schild', 'dach', (6.6, 1.6, 1), (13, 2.6), (19, 4.4, 1), (46, 2.6), (72, 3.4), (84, 7.4), (91, 14.2, 1), (84, 21), (72, 25), (46, 25.8), (19, 24, 1), (13, 25.6), (6.6, 26.6, 1), (8.4, 20), (8, 8)),
        linie([(83.6, 7.8), (81.8, 14), (83.6, 20.6)]),
        textfeld(13, 4.8, 66, 18))
L.datei('start', 52, 52,
        kiste('pfosten', 'metall', 23.4, 22, 5.4, 22, 4),
        form('fuss', 'metall', (16, 50.2, 1), (19, 44), (26, 41.6), (33, 44), (36.4, 50, 1), (26, 50.6)),
        linie([(26, 46)]),
        form('schild', 'schild', (6, 6.2), (18, 5.6), (34, 6.8), (46.4, 6), (49.6, 9.6), (49, 17.6), (49.8, 25), (46.4, 28.4), (32, 27.6), (18, 28.8), (5.6, 28.2), (2.4, 25), (3, 17), (2.2, 9.4)),
        textfeld(6, 9.5, 40, 16))
L.datei('ziel', 52, 52,
        form('fahne', 'schild', (12, 3.4, 1), (21, 2), (31, 4.8), (41, 2.8), (50.2, 4, 1), (49.4, 15), (50.4, 26, 1), (41, 24.8), (31, 27), (21, 24.4), (12, 26.2, 1)),
        kiste('pfosten', 'metall', 8.6, 1.8, 3.6, 40, 3),
        form('mond', 'mond', (1.4, 50.4, 1), (4, 43), (11, 38.6), (19, 40), (26, 45), (29.4, 50.4, 1), (15, 50.8)),
        linie([(16, 44.4), (18.4, 45.6), (20.6, 44.6)], [(6, 46.6), (8, 47.4)]),
        textfeld(13, 7, 30, 16))

# ---------------------------------------------------------------- Dekoration
deko = L.deko
deko('rakete', 'Rakete', 66, 112,
     form('flamme', 'fuchs', (23, 84, 1), (20, 94), (24, 101, 1), (28, 97, 1), (33, 109.6, 1), (38, 97, 1), (42, 101, 1), (46, 94), (43, 84, 1)),
     form('flamme', 'sonne', (28, 84, 1), (28, 91), (33, 99, 1), (38, 91), (38, 84, 1)),
     form('fluegel', 'ziegel', (17, 52, 1), (6, 62), (2.6, 84, 1), (12, 79), (21, 80, 1)), form('fluegel', 'ziegel', (49, 52, 1), (60, 62), (63.4, 84, 1), (54, 79), (45, 80, 1)),
     symm('rumpf', 'schild', 33, (0, 2.4, 1), (11, 15), (17.6, 34), (18, 56), (12.6, 85, 1), (0, 86.4)),
     form('spitze', 'ziegel', (33, 2.4, 1), (42, 12), (48, 26, 1), (33, 28.6), (18, 26, 1), (24, 12)),
     rund('fenster', 33, 44, 9.4, 'metall', 3), rund('scheibe', 33, 44, 5.6, 'himmel', 5), linie([(19, 72), (33, 74), (47, 72)]))
deko('ufo', 'Ufo', 104, 66,
     form('kuppel', 'himmel', (30, 30, 1), (34, 14), (44, 5.4), (60, 5.4), (70, 14), (74, 30, 1)),
     rund('kopf', 52, 22, 8.4, 'laub', 4), auge(49, 20.6, 1.6), auge(55.4, 20.6, 1.6), linie([(49, 25.4), (52, 27), (55, 25.4)]),
     form('teller', 'flieder', (2.6, 40), (12, 32), (30, 27.4), (52, 30), (74, 27.4), (92, 32), (101.4, 40), (90, 49), (70, 54), (52, 55), (34, 54), (14, 49)),
     [rund('licht', x, y, 3.8, 'sonne', i + 1) for i, (x, y) in enumerate([(18, 40.6), (35, 43.6), (52, 44.6), (69, 43.6), (86, 40.6)])],
     linie([(34, 57.4), (30, 63)], [(52, 58.6), (52, 64)], [(70, 57.4), (74, 63)]))
deko('astronaut', 'Raumfahrt-Anzug', 70, 92,
     kiste('rucksack', 'metall', 15, 36, 40, 30, 5, 1),
     form('bein', 'schild', (21, 62), (34, 64), (33, 78), (33, 88, 1), (17, 88, 1), (18, 79)), form('bein', 'schild', (49, 62), (36, 64), (37, 78), (37, 88, 1), (53, 88, 1), (52, 79)),
     form('arm', 'schild', (21, 40), (11, 46), (4.6, 58), (9, 64), (16, 61), (24, 54)), form('arm', 'schild', (49, 40), (58, 36), (62, 24), (68, 26), (67.4, 39), (60, 49), (48, 54)),
     symm('koerper', 'schild', 35, (0, 36), (14, 38), (17, 52), (15, 68), (0, 70)),
     rund('helm', 35, 22, 19, 'schild', 4), form('visier', 'himmel', (22, 21), (25, 13), (35, 11), (45, 13), (48, 21), (45, 29), (35, 31.6), (25, 29)), linie([(28, 19), (32, 15.4)]),
     kiste('tafel', 'sonne', 27, 46, 16, 11, 6), linie([(31.6, 51.6)], [(38, 51.4)]),
     linie([(17.6, 82), (33, 82)], [(37, 82), (52.6, 82)]))
deko('satellit', 'Satellit', 116, 60,
     kiste('arm', 'metall', 36, 27, 44, 5, 2),
     form('panel', 'enzian', (3, 15, 1), (20, 14), (37, 15.4, 1), (36.4, 30), (37, 45, 1), (20, 44), (3.4, 45.4, 1), (4, 30)), form('panel', 'enzian', (79, 15, 1), (96, 14), (113, 15.4, 1), (112.4, 30), (113, 45, 1), (96, 44), (79.4, 45.4, 1), (80, 30)),
     linie([(14.4, 14.6), (14.6, 45)], [(25.6, 14.6), (25.4, 44.8)], [(3.8, 30), (36.6, 30)], [(90.4, 14.6), (90.6, 45)], [(101.6, 14.6), (101.4, 44.8)], [(79.8, 30), (112.6, 30)]),
     kiste('koerper', 'sonne', 45, 15, 26, 30, 7),
     linie([(58, 15), (58, 8)]), form('schuessel', 'schild', (46, 3, 1), (52, 9), (58, 10.6), (64, 9), (70, 3, 1), (58, 5)),
     rund('linse', 58, 30, 6, 'himmel', 5))
deko('komet', 'Komet', 108, 62,
     form('schweif', 'sonne', (78, 18, 1), (52, 11), (24, 3.4, 1), (36, 12, 1), (6, 14, 1), (30, 25, 1), (2.6, 36, 1), (32, 38, 1), (16, 50, 1), (46, 47), (76, 56, 1)),
     rund('komet', 84, 37, 21, 'mauer', 6), rund('krater', 78, 30, 4.4, 'mauer', 3, 3.6), rund('krater', 92, 40, 5, 'mauer', 5, 4), rund('krater', 80, 47, 3.2, 'mauer', 8, 2.6),
     linie([(38, 26), (54, 28)], [(46, 38), (56, 38)], [(44, 18), (58, 20)]))
deko('mond', 'Mond', 66, 76,
     form('mond', 'sonne', (44, 3, 1), (24, 5), (8, 18), (3, 38), (9, 58), (26, 71), (48, 72, 1), (34, 62), (28, 48), (28, 28), (34, 12)),
     linie([(12, 34), (15, 37), (19, 35)], [(17, 54), (20, 56.6), (24, 55)], [(20, 17), (22.6, 18.6), (25.4, 17)]),
     stern('stern', 'schild', 52, 30, 9, 5, 0.48, -1.5, 3), stern('stern', 'schild', 44, 51, 6, 5, 0.5, -1.2, 5))
deko('sterne', 'Sterne', 84, 60, stern('stern', 'sonne', 25, 26, 22, 5, 0.5, -1.65, 2), stern('stern', 'sonne', 62, 18, 14, 5, 0.5, -1.4, 4), stern('stern', 'sonne', 61, 45, 11, 5, 0.5, -1.7, 6))
deko('sonne', 'Sonne', 86, 86, [form('strahl', 'sonne', *[(43 + q * math.cos(w + d), 43 + q * math.sin(w + d), 1) for q, d in ((27, -0.2), (40.4, 0), (27, 0.2))]) for w in [2 * math.pi * i / 12 for i in range(12)]],
     rund('sonne', 43, 43, 23, 'fuchs', 6))
deko('rover', 'Mondauto', 110, 76,
     linie([(80, 30), (80, 12)]), form('schuessel', 'schild', (69, 5, 1), (74, 12), (81, 13.4), (88, 10), (91, 3, 1), (80, 7)),
     form('sitz', 'ziegel', (23, 42, 1), (17, 19), (25, 16.4), (32, 34, 1), (47, 35, 1), (47, 43, 1)),
     form('rumpf', 'schild', (8, 40, 1), (30, 41.6), (74, 41), (80, 30, 1), (98, 32, 1), (103, 44), (100, 55, 1), (54, 56.4), (10, 55, 1)),
     linie([(62, 41), (56, 27)], [(51.6, 28), (60, 25.4)], [(18, 48), (44, 49)]), rund('lampe', 96, 41, 4, 'sonne', 3),
     [[rund('rad', x, 60, 13.4, 'metall', i), rund('nabe', x, 60, 5, 'schild', i + 4)] for i, x in enumerate((21, 55, 89))])
deko('teleskop', 'Fernrohr', 88, 92,
     linie([(44, 50), (22, 88)], [(44, 50), (66, 88)], [(44, 50), (45, 90)]),
     form('rohr', 'enzian', (8, 53, 1), (36, 38), (66, 21, 1), (73, 36, 1), (44, 52), (14, 66, 1)),
     form('rohr', 'metall', (63, 18, 1), (81, 6.4, 1), (85.6, 16), (85, 31, 1), (74, 39.4, 1), (70, 28)),
     form('okular', 'metall', (3, 57, 1), (8, 53, 1), (14, 66, 1), (8.4, 68.4, 1)), linie([(30, 41), (36, 56)], [(50, 30.4), (57, 45)]),
     rund('gelenk', 44, 51, 5.4, 'sonne', 4))
deko('asteroiden', 'Asteroiden', 88, 62,
     form('fels', 'mauer', (4, 36), (9, 20), (22, 11), (38, 14), (48, 26), (46, 43), (36, 53), (19, 54), (8, 48)),
     rund('krater', 21, 27, 5, 'mauer', 2, 4), rund('krater', 36, 37, 5.6, 'mauer', 4, 4.4), rund('krater', 20, 43, 3.4, 'mauer', 6, 2.6),
     form('fels', 'mond', (58, 20), (62, 9), (73, 5), (83, 11), (84, 23), (75, 30), (64, 29)), linie([(67, 15), (70, 17.4), (74, 16)], [(74, 23)]),
     form('fels', 'mauer', (58, 48), (64, 40), (74, 42), (77, 51), (70, 58), (61, 56)), linie([(66, 49), (69, 50.4)]))
deko('erde', 'Erde', 78, 78, rund('meer', 39, 39, 35, 'himmel', 4),
     form('land', 'laub', (13, 21), (22, 11), (33, 8), (41, 14), (36, 22), (39, 30), (30, 35), (26, 44), (17, 40), (11, 32)),
     form('land', 'laub', (45, 31), (56, 27), (65, 33), (69, 43), (61, 50), (57, 61), (49, 63), (47, 51), (41, 42)), form('land', 'laub', (22, 56), (31, 54), (35, 61), (29, 67), (22, 63)))
deko('raumstation', 'Raumstation', 112, 84,
     form('ring', 'metall', (4, 46), (16, 33), (36, 27), (56, 25.4), (76, 27), (96, 33), (108, 46), (96, 58), (76, 64), (56, 66), (36, 64), (16, 58)),
     form('loch', 'enzian', (18, 46), (28, 39), (56, 35), (84, 39), (94, 46), (84, 53), (56, 57), (28, 53)),
     symm('turm', 'schild', 56, (0, 10), (10, 15), (13, 30), (13, 62), (9, 75), (0, 78)),
     linie([(56, 10), (56, 2)], [(43.6, 30), (56, 32), (68.4, 30)], [(43.6, 61), (56, 63), (68.4, 61)]),
     [rund('fenster', x, y, 3.6, 'sonne', i + 2) for i, (x, y) in enumerate([(50, 42), (62, 42), (56, 52), (56, 21)])],
     [rund('licht', x, y, 2.6, 'sonne', i + 1) for i, (x, y) in enumerate([(12, 46), (30, 33.6), (82, 33.6), (100, 46), (82, 58.4), (30, 58.4)])])
deko('wesen', 'Weltraumwesen', 64, 82,
     linie([(22, 20), (17, 10), (12, 6)], [(42, 20), (47, 10), (52, 6)]), rund('fuehler', 11, 6, 3.6, 'sonne', 2), rund('fuehler', 53, 6, 3.6, 'sonne', 5),
     form('arm', 'laub', (17, 50), (7, 44), (3, 34), (8.4, 33), (13, 40), (20, 42)), form('arm', 'laub', (47, 50), (57, 54), (61, 64), (55.6, 65), (51, 58), (44, 58)),
     symm('koerper', 'laub', 32, (0, 14), (14, 18), (20, 32), (17, 50), (18, 68), (19, 78, 1), (8, 78, 1), (5, 70), (0, 69)),
     rund('auge', 23.6, 32, 6.4, 'schild', 3), rund('auge', 40.4, 32, 6.4, 'schild', 7), auge(24.4, 32.6, 2), auge(39.6, 32.6, 2),
     linie([(25, 44), (32, 48), (39, 44)], [(26, 58)], [(33, 61)], [(39, 57)]))

L.fertig([f'planet-{i}' for i in range(1, 5)], name='Weltraum', reihenfolge=5, objektname='einen Planeten', hintergrund='#d3d6f0',
         farben={'planet': '#fbf3dc', 'mond': '#dcd8d2', 'mauer': '#b9b1b5', 'metall': '#a3a4b0', 'schild': '#fffdf8', 'ziegel': '#c65a4e', 'fuchs': '#efa04e', 'sonne': '#f6cf5b', 'himmel': '#a9d3e4', 'enzian': '#7388c4',
                 'flieder': '#b79bd0', 'laub': '#8dbd72'},
         wegarten=[{'id': 'sternenstrasse', 'name': 'Sternenstraße', 'fuellung': '#8089c4', 'rand': '#eceafb', 'muster': {'art': 'sterne', 'farbe': '#fdf0b4'}}])
