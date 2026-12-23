"""Wandelt die Webschriften für PDF, PNG und SVG in TTF um. Zeichenvorrat und Formen bleiben unverändert.
Aufruf: python3 werkzeuge/schriften.py (braucht fonttools und brotli)"""
from pathlib import Path
from fontTools.ttLib import TTFont

ordner = Path(__file__).parent.parent / 'src/schriften'
(ordner / 'druck').mkdir(exist_ok=True)
for quelle, ziel in [('gruschudru-basic-400', 'gruschudru'), ('andika-latin-400-normal', 'andika'), ('andika-latin-ext-400-normal', 'andika-erweitert')]:
    f = TTFont(ordner / f'{quelle}.woff2')
    f.flavor = None
    f.save(ordner / f'druck/{ziel}.ttf')
    cmap = f.getBestCmap()
    print(ziel, len(cmap), 'Zeichen', sorted(t for t in f.keys()), 'nbsp' if 0xA0 in cmap else 'ohne nbsp', [hex(t.format) + f'/{t.platformID}.{t.platEncID}' for t in f['cmap'].tables])
