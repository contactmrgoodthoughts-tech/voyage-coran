/* Voyage avec le Coran — mode Mushaf (pages tajwid Dar Al-Maarifa, comme l'application Ayat)
   Images des pages : projet Ayat, Université du Roi Saoud (quran.ksu.edu.sa).
   Positions des versets : mêmes données qu'Ayat (fin de chaque aya sur la page). */
(function () {
  const IMG = p => `https://quran.ksu.edu.sa/tajweed_png/${p}.png`;
  const IW = 456, IH = 707, MCACHE = 'vac-mushaf-v1';
  const AR = () => S().lang === 'ar';
  const L = (fr, ar) => AR() ? ar : fr;
  const arName = n => sur(n).ar.replace('سُورَةُ ', '');
  const isM = () => S().readMode === 'mushaf';
  let MH = null, sel = null;

  T.fr.modePage = 'Mushaf (pages tajwid)'; T.fr.modeList = 'Mode texte';
  T.ar.modePage = 'المصحف'; T.ar.modeList = 'عرض النص';

  function init() {
    if (!Q.length) return false;
    if (!S().mushafInit) { S().mushafInit = 1; S().readMode = 'mushaf'; const l = S().last; S().page = l ? ayaData(l.s, l.a)[3] : ayaData(currentSurah(), 1)[3]; save(); }
    if (S().readMode === 'page') { S().readMode = 'mushaf'; save(); }
    return true;
  }
  let ready = init();

  // Positions : 4 caractères par aya (x puis y de la fin du verset), dans l'ordre du Coran
  let RAW = null;
  const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  function decode() {
    if (MH || !RAW || PAGES.length < 605) return MH;
    const v = i => B64.indexOf(RAW[i]) * 64 + B64.indexOf(RAW[i + 1]); let k = 0; const out = [null];
    for (let p = 1; p <= 604; p++) out[p] = PAGES[p].map(([s, a]) => { const r = [s, a, v(k), v(k + 2)]; k += 4; return r; });
    return (MH = out);
  }
  fetch('mushaf.json').then(r => r.json()).then(j => { RAW = j.d; if (decode() && isM() && S().view === 'read') redraw(); }).catch(() => { });
  const redraw = () => { const y = scrollY; render(); scrollTo(0, y); };
  const pageOf = (s, a) => ayaData(s, a || 1)[3];

  /* ---------- Zones des versets (même calcul qu'Ayat) ---------- */
  const M = { h: 40, mg: 25, tw: 427, ow: 17, oh: 20, fs: 140, pt: 30, pst: 80 };
  const FP = { ...M, h: 30, mg: 100, tw: 350, ow: 10, oh: 15 };
  const RC = {};
  function rects(p) {
    if (RC[p]) return RC[p];
    decode(); if (!MH || !MH[p]) return [];
    const m = p <= 2 ? FP : M, H = m.h, out = [];
    let pt = 0, pl = 0;
    MH[p].forEach(([s, a, x, y], i) => {
      const top = y - m.oh, left = x - m.ow;
      if (i === 0) { pl = m.tw; pt = p <= 2 ? 270 : (a === 1 ? m.pst : m.pt); }
      else if (a === 1) { pt += m.fs; pl = m.tw; }
      const diff = top - pt; let R;
      if (diff > H * 1.6) R = [[m.mg, pt, pl - m.mg, H], [left, top, m.tw - left, H], [m.mg, pt + H, m.tw - m.mg, diff - H]];
      else if (diff > H * 0.6) R = [[m.mg, pt, pl - m.mg, H], [left, top, m.tw - left, H]];
      else R = [[left, top, pl - left, H]];
      out.push({ s, a, x, y, R: R.filter(r => r[2] > 0 && r[3] > 0) });
      pt = top; pl = left;
    });
    return (RC[p] = out);
  }
  const pc = (v, t) => (v / t * 100).toFixed(3) + '%';

  /* ---------- Vue ---------- */
  function mushafView() {
    const p = clamp(S().page || 1, 1, 604), items = PAGES[p], f = items[0];
    const surs = [...new Set(items.map(x => x[0]))];
    const juz = ayaData(f[0], f[1])[2];
    const head = `<div class="rhead">
      <button class="icon-btn" data-act="nav" data-v="home" aria-label="${t('home')}">${I.back}</button>
      <div class="ttl mttl"><b class="ttl-ar">${surs.map(arName).join(' · ')}</b><span>${surs.length > 1 ? `${surs[0]}–${surs[surs.length - 1]}` : `${surs[0]}. ${esc(sur(surs[0]).fr)}`} · ${t('page')} ${p} · ${t('juz')} ${juz}</span></div>
      <button class="icon-btn" data-act="toggle" data-k="readMode" aria-pressed="true" title="${t('modeList')}">${I.list}</button>
      <button class="icon-btn" data-act="toggle" data-k="hide" aria-pressed="${S().hide}" title="${t('hide')}">${S().hide ? I.eyeoff : I.eye}</button>
      <button class="icon-btn" data-act="toggle" data-k="trans" aria-pressed="${S().trans}" title="${t('translation')}">${I.trans}</button>
    </div>`;
    const zones = rects(p).map(z => {
      const st = effStatus(key(z.s, z.a));
      return z.R.map(([x, y, w, h], i) => `<a class="mr" data-mk="${z.s}:${z.a}" style="left:${pc(x, IW)};top:${pc(y, IH)};width:${pc(w, IW)};height:${pc(h, IH)}">${i === 0 ? `<i>${toAr(z.a)}</i>` : ''}</a>`).join('')
        + (st >= 2 ? `<span class="mst ${st === 3 ? 'due' : ''}" style="left:${pc(z.x + 6, IW)};top:${pc(z.y - 14, IH)}"></span>` : '');
    }).join('');
    const pager = `<div class="mpager">
      <button class="btn" data-mp="1" ${p >= 604 ? 'disabled' : ''}>${I.chevL}${L('Page suivante', 'الصفحة التالية')}</button>
      <label class="mpn"><input class="input" type="number" inputmode="numeric" min="1" max="604" value="${p}" data-mpgo aria-label="${t('page')}"><span>/ 604</span></label>
      <button class="btn" data-mp="-1" ${p <= 1 ? 'disabled' : ''}>${L('Page précédente', 'الصفحة السابقة')}${I.chevR}</button>
    </div>`;
    const tr = S().trans && S().mFollow === false ? `<ul class="mtr">${items.map(([s, a]) => {
      const x = ayaData(s, a), st = effStatus(key(s, a));
      return `<li id="mt-${s}-${a}" data-mt="${s}:${a}">
        <div class="mtt" dir="ltr">${med(a, st)}<span>${esc(x[1])}</span></div>
        <div class="mta"><span class="small muted">${s}:${a}</span>
          <button class="icon-btn" data-act="playfrom" data-s="${s}" data-a="${a}" aria-label="${t('playFrom')}">${I.play}</button>
          <button class="icon-btn" data-act="quick" data-s="${s}" data-a="${a}" aria-pressed="${st >= 2}" aria-label="${t('markLearned')}">${I.check}</button>
          <button class="icon-btn" data-act="tafsir" data-s="${s}" data-a="${a}" aria-label="${t('tafsir')}">${I.book}</button></div></li>`;
    }).join('')}</ul>` : '';
    return head + `<div class="mwrap">
      <div class="mtools">
        <button class="btn sm gold" data-mx="readpage">${I.play}${L('Écouter la page', 'استماع الصفحة')}</button>
        <button class="btn primary sm" data-act="repsheet">${I.rep}${t('repetition')}</button>
        <button class="btn sm" data-mx="follow" aria-pressed="${S().mFollow !== false}">${I.book}${L('Tafsir en direct', 'التفسير المباشر')}</button>
        <button class="btn sm" data-mx="offline">${I.dl}${L('Hors ligne', 'دون اتصال')}</button>
      </div>
      <div class="mpage ${S().hide ? 'hidem' : ''}" id="mpage" data-p="${p}">
        <img src="${IMG(p)}" alt="${t('page')} ${p}" width="${IW}" height="${IH}" draggable="false" decoding="async">
        <div class="mov">${zones}</div>
        <div class="merr" hidden><p>${L('Cette page n’est pas encore enregistrée pour le hors ligne.', 'هذه الصفحة غير محفوظة')}</p><button class="btn sm" data-act="toggle" data-k="readMode">${L('Lire en mode texte', 'عرض النص')}</button></div>
      </div>
      ${S().mFollow !== false ? '<div class="mfol" id="mfol"></div>' : ''}
      <div class="small muted mjz">${t('juz')} ${juz} · ${t('page')} ${toAr(p)} · ${p}</div>
      ${pager}${tr}
      ${S().hide ? `<p class="small muted mhint">${L('Mode mémorisation : touche un verset caché pour le révéler, puis touche-le pour voir son tafsir ; l’audio peut tourner en même temps.', 'وضع الحفظ: المس الآية لإظهارها')}</p>` : ''}
    </div>`;
  }

  function markCur() {
    $$('.mr.cur,.mtr li.cur').forEach(e => e.classList.remove('cur'));
    const it = PL.queue[PL.i];
    if (it && !it.basm && PL.queue.length && !PL.finished) {
      $$(`.mr[data-mk="${it.s}:${it.a}"]`).forEach(e => e.classList.add('cur'));
      const li = document.getElementById(`mt-${it.s}-${it.a}`); if (li) li.classList.add('cur');
    }
    $$('.mr.sel').forEach(e => e.classList.remove('sel'));
    if (sel) $$(`.mr[data-mk="${sel}"]`).forEach(e => e.classList.add('sel'));
    follow();
  }
  /* Panneau « verset en cours » : traduction + tafsir qui suivent l'audio ou le verset touché */
  let folKey = '';
  function curAya() {
    const it = PL.queue[PL.i], onPage = it && !it.basm && !PL.finished && PAGES[S().page].some(x => x[0] === it.s && x[1] === it.a);
    if (onPage && PL.playing) return [it.s, it.a];
    if (sel) return sel.split(':').map(Number);
    if (onPage) return [it.s, it.a];
    const l = S().last; if (l && PAGES[S().page].some(x => x[0] === l.s && x[1] === l.a)) return [l.s, l.a];
    return PAGES[S().page][0];
  }
  async function follow(force) {
    const box = document.getElementById('mfol'); if (!box) return;
    const [s, a] = curAya(), k = s + ':' + a; if (k === folKey && !force && box.dataset.ok) return; folKey = k; box.dataset.ok = '';
    const playing = PL.playing && PL.queue[PL.i] && PL.queue[PL.i].s === s && PL.queue[PL.i].a === a;
    const st = effStatus(key(s, a));
    const top = `<div class="mfh">${med(a, st)}<b><span class="ttl-ar">${arName(s)}</span> · ${s}:${a}</b>${playing ? `<span class="mlive">${L('en lecture', 'يتلى الآن')}</span>` : ''}
      <button class="icon-btn" data-act="quick" data-s="${s}" data-a="${a}" aria-pressed="${st >= 2}" aria-label="${t('markLearned')}">${I.check}</button>
      <button class="icon-btn" data-act="playfrom" data-s="${s}" data-a="${a}" aria-label="${t('playFrom')}">${I.play}</button></div>
      <p class="mftr" dir="ltr">${esc(ayaData(s, a)[1])}</p>`;
    box.innerHTML = top + `<p class="small muted">…</p>`;
    const d = await getTafsir('fr', s).catch(() => null);
    if (folKey !== k || !document.getElementById('mfol')) return;
    const r = d ? tafsirFor(d, a) : null;
    box.innerHTML = top + (r && r.text
      ? `<div class="mfta" dir="ltr"><span class="mfsrc">${L('Tafsir', 'التفسير')}${r.lo !== r.hi ? ` · ${t('commonTafsir')} ${r.lo}–${r.hi}` : ''}</span>${tafsirHtml(r.text, false)}</div>`
      : `<p class="small muted">${t('tafsirOffline')}</p>`);
    box.dataset.ok = '1';
  }

  function afterRender() {
    const img = document.querySelector('#mpage img'); if (!img) return;
    img.onerror = () => { const e = document.querySelector('#mpage .merr'); if (e) e.hidden = false; };
    folKey = ''; follow();
    const p = S().page; [p + 1, p - 1, p + 2].forEach(q => { if (q >= 1 && q <= 604) { const i = new Image(); i.src = IMG(q); } });
    markCur();
  }

  /* Safari (iPhone/iPad/Mac) coupe les lettres quand une couleur change au milieu d'un mot :
     en mode texte, le tajwid coloré y est désactivé par défaut (les couleurs restent dans le mushaf). */
  const ua = navigator.userAgent, APPLE = /iP(hone|ad|od)/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|Android/.test(ua));
  if (APPLE && !S().tjApple) { S().tjApple = 1; S().tajweed = false; save(); }
  const baseRead = readView;
  readView = function () {
    if (!ready) ready = init();
    if (isM()) return mushafView();
    const h = baseRead();
    return S().tajweed ? h : h.replace(/<span class="tj tj-[a-z]">([^<]*)<\/span>/g, '$1');
  };
  const baseRender = render;
  render = function () { baseRender(); if (isM() && S().view === 'read') afterRender(); };

  const baseOpen = openSurah;
  openSurah = function (n, a) {
    if (isM()) { S().page = pageOf(n, a); sel = a ? `${n}:${a}` : null; }
    return baseOpen(n, a);
  };

  const baseRefresh = refreshAya;
  refreshAya = function (s, a) { if (isM() && S().view === 'read') { RC[S().page] = null; redraw(); } else baseRefresh(s, a); };

  const baseHl = highlight;
  highlight = function (it) {
    baseHl(it);
    if (!isM() || S().view !== 'read' || !it) return;
    const p = pageOf(it.s, it.a);
    if (PL.playing) sel = null;
    if (p !== S().page) { S().page = p; S().surah = it.s; save(); render(); scrollTo(0, 0); return; }
    markCur();
  };

  function goPage(p) {
    p = clamp(p, 1, 604); if (p === S().page) return;
    S().page = p; S().surah = PAGES[p][0][0]; sel = null; save(); render();
    const el = document.getElementById('mpage'); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }

  /* Passer du mushaf au mode texte (et inversement) */
  window.addEventListener('click', e => {
    const tg = e.target.closest('[data-act="toggle"][data-k="readMode"]'); if (!tg) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (isM()) {
      const it = PL.queue[PL.i], last = S().last;
      const s = it && !it.basm ? it.s : (sel ? +sel.split(':')[0] : PAGES[S().page][0][0]);
      const a = it && !it.basm ? it.a : (sel ? +sel.split(':')[1] : PAGES[S().page].find(x => x[0] === s)[1]);
      S().readMode = 'list'; save(); openSurah(s, a > 1 ? a : undefined);
    } else {
      const n = currentSurah(), l = S().last && S().last.s === n ? S().last.a : 1;
      S().readMode = 'mushaf'; S().page = pageOf(n, l); save(); render(); scrollTo(0, 0);
    }
  }, true);

  function startRead(s, a) {
    unlockAudio(); if (window.LSN) LSN.pause();
    const cfg = { ...S().rep, mode: 'read' };
    PL.cfg = cfg; PL.queue = buildQueue(cfg, s, a); PL.i = 0; PL.playing = true; PL.finished = false; PL.s = s;
    if (!PL.queue.length) return;
    S().surah = s; S().last = { s, a }; save();
    $('#dock').hidden = false; setDockH(); playCurrent();
  }

  document.addEventListener('click', e => {
    const z = e.target.closest('.mr');
    if (z) {
      const [s, a] = z.dataset.mk.split(':').map(Number);
      if (S().hide && !z.classList.contains('rev')) { $$(`.mr[data-mk="${s}:${a}"]`).forEach(x => x.classList.add('rev')); return; }
      const again = sel === `${s}:${a}`;
      sel = `${s}:${a}`; S().surah = s; S().last = { s, a }; save(); markCur();
      if (again || S().mFollow === false) ayaSheet(s, a);
      else { const b = document.getElementById('mfol'); if (b && b.getBoundingClientRect().top > innerHeight - 140) toast(L('Tafsir sous la page · touche encore le verset pour ses options', 'التفسير أسفل الصفحة'), 2200); }
      return;
    }
    const li = e.target.closest('[data-mt]');
    if (li && !e.target.closest('button')) { const [s, a] = li.dataset.mt.split(':').map(Number); sel = `${s}:${a}`; S().surah = s; markCur(); ayaSheet(s, a); return; }
    const mp = e.target.closest('[data-mp]'); if (mp) { goPage(S().page + +mp.dataset.mp); return; }
    const mx = e.target.closest('[data-mx]'); if (!mx) return;
    if (mx.dataset.mx === 'readpage') { const [s, a] = PAGES[S().page][0]; startRead(s, a); }
    else if (mx.dataset.mx === 'offline') offlineSheet();
    else if (mx.dataset.mx === 'follow') { S().mFollow = S().mFollow === false; save(); redraw(); }
    else if (mx.dataset.mx === 'dlsur') dl(pagesOfSurah(currentSurah()));
    else if (mx.dataset.mx === 'dlall') dl(Array.from({ length: 604 }, (_, i) => i + 1));
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-mpgo]')) goPage(+e.target.value || 1); });

  /* Glisser le doigt pour tourner les pages (sens du Coran : vers la droite = page suivante) */
  let tx = 0, ty = 0, tt = 0;
  document.addEventListener('touchstart', e => { if (!e.target.closest('#mpage')) return; const t0 = e.touches[0]; tx = t0.clientX; ty = t0.clientY; tt = Date.now(); }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!tt || !e.target.closest('#mpage')) return;
    const t1 = e.changedTouches[0], dx = t1.clientX - tx, dy = t1.clientY - ty; tt = 0;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 60) goPage(S().page + (dx > 0 ? 1 : -1));
  }, { passive: true });
  document.addEventListener('keydown', e => {
    if (!isM() || S().view !== 'read' || e.target.closest('input,textarea') || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') goPage(S().page + 1); else if (e.key === 'ArrowRight') goPage(S().page - 1);
  });

  /* ---------- Fenêtres verset / tafsir : le verset découpé dans la page imprimée ---------- */
  let SA = null;
  function cropHtml(s, a) {
    const p = pageOf(s, a), zs = rects(p), z = zs.find(o => o.s === s && o.a === a);
    if (!z || !z.R.length) return null;
    const x0 = 22, x1 = 436, y0 = Math.max(0, Math.min(...z.R.map(r => r[1])) - 4), y1 = Math.min(IH, Math.max(...z.R.map(r => r[1] + r[3])) + 6);
    const w = x1 - x0, h = y1 - y0;
    let masks = '';
    zs.forEach(o => { if (o === z) return; o.R.forEach(([x, y, ww, hh]) => {
      const a0 = Math.max(y, y0), a1 = Math.min(y + hh, y1); if (a1 - a0 < 6) return;
      const b0 = Math.max(x, x0), b1 = Math.min(x + ww, x1); if (b1 <= b0) return;
      masks += `<i class="mcm" style="left:${pc(b0 - x0, w)};top:${pc(a0 - y0, h)};width:${pc(b1 - b0, w)};height:${pc(a1 - a0, h)}"></i>`;
    }); });
    return `<div class="mcrop" style="aspect-ratio:${w}/${h}"><img src="${IMG(p)}" alt="" draggable="false" style="width:${(IW / w * 100).toFixed(3)}%;left:${(-x0 / w * 100).toFixed(3)}%;top:${(-y0 / h * 100).toFixed(3)}%" onerror="this.parentNode.hidden=true;this.parentNode.nextElementSibling.hidden=false">${masks}</div>`;
  }
  const baseAS = ayaSheet;
  ayaSheet = function (s, a) { SA = [s, a]; return baseAS(s, a); };
  const baseTS = tafsirSheet;
  tafsirSheet = function (s, a, l) { SA = [s, a]; return baseTS(s, a, l); };
  new MutationObserver(() => {
    const el = document.querySelector('#sheetBody .tf-aya:not([data-mc])'); if (!el || !SA) return;
    const h = cropHtml(SA[0], SA[1]); el.dataset.mc = '1'; if (!h) return;
    el.classList.add('mcw'); el.innerHTML = h + `<div class="mcfb" hidden>${el.innerHTML}</div>`;
  }).observe(document.getElementById('sheetBody'), { childList: true, subtree: true });

  /* ---------- Hors ligne : enregistrer les pages ---------- */
  const pagesOfSurah = n => { const a = pageOf(n, 1), b = pageOf(n, sur(n).a.length); return Array.from({ length: b - a + 1 }, (_, i) => a + i); };
  async function countCached() { try { const c = await caches.open(MCACHE); return (await c.keys()).length; } catch (e) { return 0; } }
  async function offlineSheet() {
    const n = currentSurah(), ps = pagesOfSurah(n), have = await countCached();
    openSheet(L('Mushaf hors ligne', 'المصحف دون اتصال'), `
      <p class="small muted" style="margin:0 0 14px">${L('Les pages que tu ouvres sont gardées automatiquement. Tu peux aussi les enregistrer à l’avance pour lire sans réseau (voiture, avion…).', 'الصفحات التي تفتحها تحفظ تلقائيًا.')}</p>
      <div class="stack">
        <button class="btn" style="width:100%" data-mx="dlsur">${I.dl}${L(`Pages de ${arName(n)} (${ps.length} page${ps.length > 1 ? 's' : ''})`, `صفحات ${arName(n)}`)}</button>
        <button class="btn" style="width:100%" data-mx="dlall">${I.dl}${L('Tout le mushaf (604 pages, environ 80 Mo)', 'المصحف كاملًا')}</button>
      </div>
      <p class="small muted" style="margin:14px 0 0" data-mdl>${have} / 604 ${L('pages enregistrées', 'صفحة محفوظة')}</p>
      <div class="dlbar" data-mbar hidden><i></i></div>`);
  }
  let busy = false;
  async function dl(list) {
    if (busy) return; if (!navigator.onLine) { toast(L('Pas de connexion', 'لا يوجد اتصال')); return; }
    busy = true; const c = await caches.open(MCACHE); let done = 0, fail = 0; const q = [...list];
    const bar = document.querySelector('[data-mbar]'); if (bar) bar.hidden = false;
    const upd = () => { const tx = document.querySelector('[data-mdl]'); if (tx) tx.textContent = `${done} / ${list.length}…`; const b = document.querySelector('[data-mbar] i'); if (b) b.style.width = (done / list.length * 100) + '%'; };
    const w = async () => { while (q.length) { const p = q.shift(); try { if (!(await c.match(IMG(p)))) { const r = await fetch(IMG(p), { mode: 'no-cors' }); await c.put(IMG(p), r); } } catch (e) { fail++; } done++; upd(); } };
    await Promise.all([w(), w(), w(), w()]);
    busy = false; const have = await countCached();
    const tx = document.querySelector('[data-mdl]'); if (tx) tx.textContent = `${have} / 604 ${L('pages enregistrées', 'صفحة محفوظة')}${fail ? ` · ${fail} ${L('en échec, relance', 'فشل')}` : ' ✓'}`;
    toast(fail ? L(`${fail} page(s) en échec`, 'فشل بعض الصفحات') : L('Pages enregistrées pour le hors ligne', 'تم الحفظ'));
  }

  /* ---------- Styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.mwrap{max-width:580px;margin:0 auto;padding:4px 2px 24px}
.mtools{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:6px 0 12px}
.mpage{position:relative;width:100%;aspect-ratio:${IW}/${IH};background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 14px rgba(0,0,0,.12);touch-action:pan-y;-webkit-user-select:none;user-select:none}
.mpage img{position:absolute;inset:0;width:100%;height:100%;display:block;-webkit-user-drag:none;-webkit-touch-callout:none;image-rendering:auto}
.mov{position:absolute;inset:0}
.mr{position:absolute;border-radius:5px;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s}
.mr i{display:none}
@media (hover:hover){.mr:hover{background:rgba(70,140,220,.10)}}
.mr.sel{background:rgba(70,140,220,.20)}
.mr.cur{background:rgba(255,190,40,.33)}
.hidem .mr{background:#FFFDF6;box-shadow:inset 0 0 0 1px #E3DAC1}
.hidem .mr i{display:flex;position:absolute;inset:0;align-items:center;justify-content:center;font-family:var(--font-quran);font-style:normal;font-size:clamp(12px,3.4vw,18px);color:#B99A55}
.hidem .mr.rev{background:transparent;box-shadow:none}.hidem .mr.rev i{display:none}
.hidem .mr.cur:not(.rev){background:#FFF3CF}
.mst{position:absolute;width:2.4%;aspect-ratio:1;border-radius:50%;background:#1E9E5A;border:1.5px solid #fff;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.08)}
.mst.due{background:#D99A1E}
.merr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;background:rgba(255,255,255,.94);color:#333}
.merr[hidden]{display:none}
.mjz{text-align:center;margin:8px 0 2px}
.mpager{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 6px}
.mpager .btn{flex:1 1 0;min-width:0;padding-inline:8px;font-size:14px}
.mpn{display:flex;align-items:center;gap:4px;font-size:13px;color:var(--muted)}
.mpn .input{width:64px;text-align:center;padding:6px}
.mtr{list-style:none;margin:12px 0 0;padding:0;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.mtr li{padding:10px 12px;border-bottom:1px solid var(--line);background:var(--surface);cursor:pointer}
.mtr li:last-child{border-bottom:0}
.mtr li:nth-child(even){background:var(--surface-2)}
.mtr li.cur{background:var(--gold-soft)}
.mtt{display:flex;gap:10px;align-items:flex-start;font-family:var(--font-read);font-size:16px;line-height:1.6}
.mtt .med{flex:none;font-size:22px}
.mta{display:flex;align-items:center;gap:2px;justify-content:flex-end;margin-top:2px}
.mta .small{margin-inline-end:auto}
.mhint{text-align:center;margin-top:10px}
.mttl{min-width:0}.mttl .ttl-ar,.mttl span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mfol{margin:12px 0 4px;padding:12px 14px;border:1px solid var(--line);border-inline-start:4px solid var(--gold);border-radius:14px;background:var(--surface)}
.mfh{display:flex;align-items:center;gap:8px}
.mfh .med{font-size:22px;flex:none}
.mfh b{flex:1;min-width:0;font-size:14px}
.mfh .ttl-ar{font-family:var(--font-quran);font-size:20px;font-weight:400}
.mlive{font-size:11px;font-weight:600;color:#fff;background:#C0392B;border-radius:99px;padding:2px 8px;white-space:nowrap}
.mftr{font-family:var(--font-read);font-size:16px;line-height:1.6;margin:6px 0 8px}
.mfta{font-family:var(--font-read);font-size:15px;line-height:1.7;border-top:1px dashed var(--line);padding-top:8px}
.mfta p{margin:0 0 6px}
.mfsrc{display:block;font-family:var(--font-ui);font-size:12px;font-weight:600;color:var(--gold);margin-bottom:4px}
.tf-aya.mcw{padding:0;border:0;background:none;line-height:normal;word-spacing:0}
.mcrop{position:relative;overflow:hidden;border-radius:10px;background:#fff;box-shadow:inset 0 0 0 1px var(--line)}
.mcrop img{position:absolute;max-width:none;height:auto;-webkit-user-drag:none}
.mcm{position:absolute;background:rgba(255,255,255,.86)}
.aya .q{line-height:2.7;word-spacing:9px}
.tf-aya,.page-body{word-spacing:7px;line-height:2.5}`;
  document.head.appendChild(st);
  setTimeout(() => { try { if (!ready) ready = init(); if (ready && S().view === 'read' && isM()) redraw(); } catch (e) { } }, 0);
})();
