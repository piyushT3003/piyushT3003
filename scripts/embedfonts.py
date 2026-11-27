"""Subset and embed the brand fonts into SVGs so text renders identically everywhere.
Usage: python3 scripts/embedfonts.py assets/*.svg"""
import sys, re, html, base64, io, os
from fontTools import subset
from fontTools.ttLib import TTFont

D = os.path.join(os.path.dirname(__file__), 'fonts')
FACES = [  # family, weight, file, trigger
    ('PInter', 400, 'inter-latin-400-normal.woff2'),
    ('PInter', 500, 'inter-latin-500-normal.woff2'),
    ('PInter', 600, 'inter-latin-600-normal.woff2'),
    ('PInter', 700, 'inter-latin-700-normal.woff2'),
    ('PGrotesk', 700, 'space-grotesk-latin-700-normal.woff2'),
    ('PMono', 500, 'jetbrains-mono-latin-500-normal.woff2'),
    ('PMono', 700, 'jetbrains-mono-latin-700-normal.woff2'),
]

def sub(path, chars):
    f = TTFont(os.path.join(D, path))
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['kern', 'liga', 'calt']
    s = subset.Subsetter(opts); s.populate(text=chars); s.subset(f)
    b = io.BytesIO(); f.flavor = 'woff2'; f.save(b)
    return base64.b64encode(b.getvalue()).decode()

def chars_of(svg):
    out = set()
    for m in re.finditer(r'<text\b[^>]*>(.*?)</text>', svg, re.S):
        out |= set(html.unescape(re.sub(r'<[^>]+>', '', m.group(1))))
    return ''.join(sorted(out)) + ' '

for p in sys.argv[1:]:
    svg = open(p, encoding='utf-8').read()
    if '/*fonts*/' in svg:
        svg = re.sub(r'/\*fonts\*/.*?/\*endfonts\*/', '', svg, flags=re.S)
    ch = chars_of(svg)
    if not ch.strip():
        continue
    uses_mono = 'mono' in svg
    uses_disp = re.search(r'font-weight="(750|800)"', svg) is not None
    css = ''
    for fam, w, f in FACES:
        if fam == 'PMono' and not uses_mono: continue
        if fam == 'PGrotesk' and not uses_disp: continue
        rng = '100 900' if fam == 'PGrotesk' else str(w)
        css += "@font-face{font-family:'%s';font-weight:%s;src:url(data:font/woff2;base64,%s) format('woff2')}" % (fam, rng, sub(f, ch))
    svg = svg.replace('<style>', '<style>/*fonts*/' + css + '/*endfonts*/', 1)
    open(p, 'w', encoding='utf-8').write(svg)
    print(f'{os.path.basename(p):28s} +fonts -> {len(svg)/1024:.1f}KB')
