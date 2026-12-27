"""Bereitet die Schriften vor. Aufruf: python3 werkzeuge/schriften.py [Ordner] (braucht fonttools und brotli)

Mit Ordner: übernimmt die Webschriften aus den dort entpackten Paketen @fontsource/<Name>.
Immer: wandelt die Webschriften für PDF, PNG und SVG in TTF um, Zeichenvorrat und Formen bleiben unverändert."""
import shutil
import sys
from pathlib import Path
from fontTools.ttLib import TTFont

ordner = Path(__file__).parent.parent / 'src/schriften'
(ordner / 'druck').mkdir(exist_ok=True)

# Paket, Datei, Ziel, Verkleinerung. None: unverändert übernehmen (bei ABeeZee ist der Name geschützt).
PAKETE = [
    ('playwrite-de-grund', 'playwrite-de-grund-latin-400-normal', 'grundschrift-400', 0.8),
    ('abeezee', 'abeezee-latin-400-normal', 'abeezee-400', None),
    ('patrick-hand', 'patrick-hand-latin-400-normal', 'patrick-hand-400', 1),
    ('atkinson-hyperlegible', 'atkinson-hyperlegible-latin-400-normal', 'atkinson-400', None),
    ('fredoka', 'fredoka-latin-500-normal', 'fredoka-500', 1),
    ('grandstander', 'grandstander-latin-500-normal', 'grandstander-500', 1),
]
if len(sys.argv) > 1:
    for paket, datei, ziel, faktor in PAKETE:
        quelle = Path(sys.argv[1]) / paket / 'files' / f'{datei}.woff2'
        if faktor is None:
            shutil.copyfile(quelle, ordner / f'{ziel}.woff2')
            continue
        f = TTFont(quelle)
        # Ohne Ligaturen und Ersatzformen: Das PDF kennt sie nicht und sähe sonst anders aus als die Vorschau.
        if 'GSUB' in f:
            del f['GSUB']
        # Ein größeres Geviert macht alle Zeichen kleiner, ohne eine Form anzufassen.
        f['head'].unitsPerEm = round(f['head'].unitsPerEm / faktor)
        f.flavor = 'woff2'
        f.save(ordner / f'{ziel}.woff2')

DRUCK = [('gruschudru-basic-400', 'gruschudru'), ('andika-latin-400-normal', 'andika'), ('andika-latin-ext-400-normal', 'andika-erweitert')]
for quelle, ziel in DRUCK + [(z, z.rsplit('-', 1)[0]) for _, _, z, _ in PAKETE]:
    f = TTFont(ordner / f'{quelle}.woff2', recalcTimestamp=False)
    f.flavor = None
    f.save(ordner / f'druck/{ziel}.ttf')
    cmap = f.getBestCmap()
    print(ziel, len(cmap), 'Zeichen', sorted(t for t in f.keys()), 'nbsp' if 0xA0 in cmap else 'ohne nbsp', [hex(t.format) + f'/{t.platformID}.{t.platEncID}' for t in f['cmap'].tables])
