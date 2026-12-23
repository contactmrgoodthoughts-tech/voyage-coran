"""Projette le marquage tajwid (AlQuran.cloud) sur le texte uthmani de référence (Tanzil).
Le texte affiché devient exactement le texte uthmani ; les couleurs couvrent des lettres entières."""
import re, difflib, unicodedata
BASM = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ '
TAG = re.compile(r'\[([a-z])(?::\d+)?\[([^\]]*)\]')
def is_mark(c): return unicodedata.category(c) in ('Mn', 'Me') or c in '\u0640\u200c\u200d'
def parse(t):
    plain, spans, pos = [], [], 0
    for m in TAG.finditer(t):
        plain.append(t[pos:m.start()]); s = sum(map(len, plain)); plain.append(m.group(2))
        spans.append([s, s + len(m.group(2)), m.group(1)]); pos = m.end()
    plain.append(t[pos:]); return ''.join(plain), spans
def project(tj, ref):
    src, spans = parse(tj)
    sm = difflib.SequenceMatcher(None, src, ref, autojunk=False)
    mp = [None] * (len(src) + 1)
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        for i in range(i1, i2):
            if op == 'equal': mp[i] = j1 + (i - i1)
            elif op == 'replace': mp[i] = min(j1 + (i - i1), j2 - 1)
    out = []
    for s, e, k in spans:
        js = [mp[i] for i in range(s, e) if mp[i] is not None and not ref[mp[i]].isspace()]
        if not js: continue
        a, b = min(js), max(js) + 1
        while a > 0 and is_mark(ref[a]): a -= 1          # inclure la lettre de base
        while b < len(ref) and is_mark(ref[b]): b += 1   # inclure ses signes
        out.append([a, b, k])
    out.sort()
    res, last = [], 0
    for a, b, k in out:
        if a < last: a = last
        while a < b and is_mark(ref[a]): a += 1
        if a >= b: continue
        res.append([a, b, k]); last = b
    t, p = [], 0
    for a, b, k in res:
        t.append(ref[p:a]); t.append(f'[{k}[{ref[a:b]}]'); p = b
    t.append(ref[p:]); return ''.join(t)
def reference(text, surah, aya):
    text = text.lstrip('\ufeff')
    if aya == 1 and surah not in (1, 9):
        w = text.split(' ')
        if len(w) > 4 and w[0].startswith('ب') and w[1].startswith('ٱلل') and w[3].startswith('ٱلر'): text = ' '.join(w[4:])
    return text
