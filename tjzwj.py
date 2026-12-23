# Liant invisible (ZWJ) aux changements de couleur : garde les lettres attachées dans Safari
import re
DUAL=set('بتثجحخسشصضطظعغفقكلمنهيئىـٮڡںیک')
LET=re.compile(r'[\u0621-\u064A\u0671-\u06D3\u06FA-\u06FC]')
MARK=re.compile(r'[\u064B-\u065F\u0670\u06D6-\u06ED]')
TOK=re.compile(r'\[[a-z]\[|\]')
def zwj(t):
    out=[];i=0;n=len(t)
    while i<n:
        m=TOK.match(t,i)
        if not m: out.append(t[i]); i+=1; continue
        j=i
        while True:
            m=TOK.match(t,j)
            if not m: break
            j=m.end()
        run=t[i:j]
        # previous base char
        k=len(out)-1
        while k>=0 and MARK.match(out[k]): k-=1
        prev=out[k] if k>=0 else ''
        nxt=t[j] if j<n else ''
        if prev in DUAL and LET.match(nxt or ' ') and not (prev == 'ل' and nxt in 'اأإآٱ'):
            out.append('\u200d'+run+'\u200d')
        else: out.append(run)
        i=j
    return ''.join(out)
