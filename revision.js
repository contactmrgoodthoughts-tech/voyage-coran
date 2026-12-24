/* Voyage avec le Coran — onglet Révision
   Un mode à part, fait pour mémoriser : on choisit quoi réviser (sourate, plage de versets,
   plusieurs sourates, versets à revoir), la méthode, le rythme, la vitesse et l'affichage,
   puis un lecteur dédié enchaîne tout de façon fluide (même moteur audio que le reste de l'app,
   lecture écran verrouillé comprise). */
(function () {
  const AR = () => S().lang === 'ar';
  const L = (fr, ar) => AR() ? ar : fr;
  const arName = n => sur(n).ar.replace('سُورَةُ ', '');
  const N = n => sur(n).a.length;
  const RV = () => {
    const s = S();
    if (!s.rev) s.rev = { what: 'surah', s: currentSurah(), from: 1, to: Math.min(7, N(currentSurah())), s2: Math.min(114, currentSurah() + 2), method: 'aya', n: 3, m: 1, loop: false, gap: 0, show: 'show', tr: false };
    return s.rev;
  };
  const SVG = {
    rev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M21 3v6h-6"/><path d="M12 8v4l3 2"/></svg>',
    ear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2.5" y="14" width="5" height="7" rx="2"/><rect x="16.5" y="14" width="5" height="7" rx="2"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12l8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10v10H7z"/></svg>',
    again: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/></svg>',
  };

  /* ---------- Ce qu'on révise ---------- */
  function group(list) { // [[s,a],...] → [[s,from,to],...] (versets consécutifs regroupés)
    const out = [];
    list.forEach(([s, a]) => { const l = out[out.length - 1]; if (l && l[0] === s && l[2] === a - 1) l[2] = a; else out.push([s, a, a]); });
    return out;
  }
  function segments(c) {
    if (c.what === 'range') { const f = Math.min(c.from, c.to), t = Math.max(c.from, c.to); return [[c.s, f, t]]; }
    if (c.what === 'surahs') { const a = Math.min(c.s, c.s2), b = Math.max(c.s, c.s2), o = []; for (let n = a; n <= b; n++) o.push([n, 1, N(n)]); return o; }
    if (c.what === 'due') return group(dueList());
    if (c.what === 'todo') { const l = []; for (let a = 1; a <= N(c.s); a++) if (effStatus(key(c.s, a)) < 2) l.push([c.s, a]); return group(l); }
    return [[c.s, 1, N(c.s)]];
  }
  function plan(c) {
    const segs = segments(c), list = [];
    segs.forEach(([s, f, t]) => { for (let a = f; a <= t; a++) list.push([s, a]); });
    let q = [];
    segs.forEach(([s, f, t]) => {
      const cfg = c.method === 'prog'
        ? { mode: 'prog', from: f, to: t, n: c.n, m: c.m, gap: c.gap, inf: false, adv: false }
        : { mode: 'serie', from: f, to: t, n: c.method === 'flow' ? 1 : c.n, m: 1, gap: c.gap, inf: false, adv: false };
      q = q.concat(buildQueue(cfg, s, f));
    });
    if (c.method !== 'prog' && c.m > 1) { const base = q.slice(); q = []; for (let l = 1; l <= c.m; l++) q = q.concat(base.map(x => x.basm ? x : { ...x, l, m: c.m })); }
    return { q, list, segs };
  }

  /* ---------- Session ---------- */
  const R = { on: false, list: [], idx: new Map(), shown: '', reveal: false, done: false, due: [] };
  function start() {
    const c = RV(), p = plan(c);
    if (!p.q.length) { toast(c.what === 'due' ? L('Aucun verset à revoir aujourd’hui', 'لا آيات للمراجعة اليوم') : L('Rien à réviser dans cette sélection', 'لا شيء للمراجعة')); return; }
    unlockAudio(); if (window.LSN) LSN.pause();
    R.on = true; R.list = p.list; R.idx = new Map(p.list.map(([s, a], i) => [s + ':' + a, i])); R.shown = ''; R.reveal = false; R.done = false;
    R.due = p.list.filter(([s, a]) => effStatus(key(s, a)) === 3);
    PL.cfg = { mode: c.method === 'prog' ? 'prog' : 'serie', n: c.n, m: c.m, gap: 0, inf: !!c.loop, rev: true };
    PL.queue = p.q; PL.i = 0; PL.playing = true; PL.finished = false; PL.s = p.q[0].basm ? p.q[0].real : p.q[0].s;
    S().last = { s: p.list[0][0], a: p.list[0][1] }; save();
    $('#dock').hidden = false; setDockH();
    playCurrent();
    render(); scrollTo({ top: 0, behavior: 'smooth' });
  }
  const active = () => R.on && PL.cfg && PL.cfg.rev && PL.queue.length;
  function curReal() { // l'aya en cours (pendant une pause « écho », celle qu'on vient d'entendre)
    let i = PL.i; while (i > 0 && PL.queue[i] && (PL.queue[i].sil)) i--;
    const it = PL.queue[i]; if (!it) return null;
    if (it.basm) { const nx = PL.queue[i + 1]; return nx ? { ...nx, basmNow: true } : null; }
    return it;
  }
  function replayAya() {
    const it = curReal(); if (!it) return;
    let i = PL.i; while (i > 0 && PL.queue[i - 1].s === it.s && PL.queue[i - 1].a === it.a && !PL.queue[i - 1].block === !it.block) i--;
    PL.i = i; PL.playing = true; PL.finished = false; playCurrent();
  }
  function setSpeed(v) { S().speed = v; save(); audio.playbackRate = v; audio.defaultPlaybackRate = v; $$('[data-rvspeed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rvspeed === v))); }

  /* ---------- Vue ---------- */
  const stp = (k, v, min, max) => `<div class="stepper"><button data-rvstep="${k}" data-d="-1" data-min="${min}" data-max="${max}" aria-label="−1">−</button><output>${v}</output><button data-rvstep="${k}" data-d="1" data-min="${min}" data-max="${max}" aria-label="+1">+</button></div>`;
  const seg = (k, opts, cur) => `<div class="seg rv-seg">${opts.map(([v, lbl]) => `<button data-rvset="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${lbl}</button>`).join('')}</div>`;
  const surOpts = sel => Q.map(x => `<option value="${x.n}" ${x.n === sel ? 'selected' : ''}>${x.n}. ${arName(x.n)} — ${esc(x.fr)}</option>`).join('');
  const ayaOpts = (n, sel) => Array.from({ length: N(n) }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? 'selected' : ''}>${i + 1}</option>`).join('');

  function summary(c) {
    const p = plan(c), v = p.list.length, e = p.q.filter(x => !x.sil && !x.basm).length;
    return v ? `${v} ${L(v > 1 ? 'versets' : 'verset', 'آية')} · ${e} ${L('écoutes', 'استماع')}${c.loop ? ' · ' + L('en boucle', 'بلا توقف') : ''}` : L('Aucun verset dans cette sélection', 'لا آيات');
  }
  function setupHtml() {
    const c = RV(), due = dueList().length;
    const what = seg('what', [['surah', L('Sourate', 'سورة')], ['range', L('Versets', 'آيات')], ['surahs', L('Plusieurs', 'عدة سور')], ['due', L(`À revoir${due ? ' · ' + due : ''}`, 'للمراجعة')]], c.what === 'todo' ? 'surah' : c.what);
    let pick = '';
    if (c.what === 'surah' || c.what === 'todo') pick = `<div class="field"><label>${L('Sourate', 'السورة')}</label><select class="input" data-rvsel="s">${surOpts(c.s)}</select></div>
      <label class="switch"><span>${L('Seulement les versets pas encore validés', 'الآيات غير المحفوظة فقط')}</span><input type="checkbox" data-rvbool="todo" ${c.what === 'todo' ? 'checked' : ''}></label>`;
    else if (c.what === 'range') pick = `<div class="field"><label>${L('Sourate', 'السورة')}</label><select class="input" data-rvsel="s">${surOpts(c.s)}</select></div>
      <div class="grid2 rv-g"><div class="field"><label>${L('Du verset', 'من الآية')}</label><select class="input" data-rvsel="from">${ayaOpts(c.s, c.from)}</select></div><div class="field"><label>${L('Au verset', 'إلى الآية')}</label><select class="input" data-rvsel="to">${ayaOpts(c.s, c.to)}</select></div></div>`;
    else if (c.what === 'surahs') pick = `<div class="grid2 rv-g"><div class="field"><label>${L('De la sourate', 'من سورة')}</label><select class="input" data-rvsel="s">${surOpts(c.s)}</select></div><div class="field"><label>${L('À la sourate', 'إلى سورة')}</label><select class="input" data-rvsel="s2">${surOpts(c.s2)}</select></div></div>
      <div class="rv-presets"><button class="chip" data-rvpre="78-114">${L('Juz ʿAmma', 'جزء عم')}</button><button class="chip" data-rvpre="67-77">${L('Juz Tabārak', 'جزء تبارك')}</button><button class="chip" data-rvpre="105-114">${L('10 dernières', 'آخر ١٠')}</button></div>`;
    else pick = `<p class="small muted" style="margin:4px 0 0">${due ? L(`Les ${due} versets dont la date de révision est arrivée, dans l’ordre du Coran. Ils seront marqués « révisés » à la fin.`, 'الآيات التي حان وقت مراجعتها') : L('Aucun verset à revoir aujourd’hui : valide des versets pour qu’ils reviennent ici aux bonnes dates.', 'لا آيات للمراجعة اليوم')}</p>`;
    const meth = { aya: L('Chaque verset est répété, puis on passe au suivant.', 'تكرار كل آية ثم التالية'), prog: L('Verset 1, verset 2, puis 1+2 ensemble, verset 3, puis 1+2+3… idéal pour souder les versets entre eux.', 'تراكمي'), flow: L('Tout le passage d’une traite, sans répétition par verset : parfait pour vérifier qu’on le tient.', 'متتابعة') }[c.method];
    return `<div class="rv-card">
      <h3>${L('1. Quoi réviser', '١. ماذا أراجع')}</h3>${what}<div class="rv-pick">${pick}</div>
      <h3>${L('2. Méthode', '٢. الطريقة')}</h3>${seg('method', [['aya', L('Verset par verset', 'آية آية')], ['prog', L('Progressive', 'تراكمي')], ['flow', L('Enchaînée', 'متتابعة')]], c.method)}
      <p class="small muted rv-desc">${meth}</p>
      ${c.method !== 'flow' ? `<div class="optrow"><div class="l"><b>${L('Répétitions de chaque verset', 'تكرار كل آية')}</b></div>${stp('n', c.n, 1, 30)}</div>` : ''}
      <div class="optrow"><div class="l"><b>${c.method === 'prog' ? L('Répétitions de chaque bloc', 'تكرار كل مجموعة') : L('Tours du passage complet', 'تكرار المقطع كاملًا')}</b></div>${stp('m', c.m, 1, 30)}</div>
      <label class="switch"><span>${L('En boucle, jusqu’à ce que j’arrête', 'تكرار بلا توقف')}</span><input type="checkbox" data-rvbool="loop" ${c.loop ? 'checked' : ''}></label>
      <h3>${L('3. Rythme', '٣. الإيقاع')}</h3>
      <div class="rv-lab">${L('Pause après chaque écoute', 'مهلة بعد كل استماع')}</div>
      ${seg('gap', [[0, L('Aucune · fluide', 'بدون')], ['echo', L('Écho · je répète', 'وقت للتسميع')], [2, '2 s'], [5, '5 s']], c.gap)}
      <div class="rv-lab">${L('Vitesse', 'السرعة')}</div>
      <div class="rv-speeds">${[0.75, 1, 1.25, 1.5, 1.75, 2].map(v => `<button class="chip" data-rvspeed="${v}" aria-pressed="${S().speed === v}">×${String(v).replace('.', ',')}</button>`).join('')}</div>
      <h3>${L('4. Affichage', '٤. العرض')}</h3>
      ${seg('show', [['show', L('Verset visible', 'الآية ظاهرة')], ['hide', L('Verset caché · je récite', 'الآية مخفية')]], c.show)}
      <label class="switch"><span>${L('Afficher la traduction', 'إظهار الترجمة')}</span><input type="checkbox" data-rvbool="tr" ${c.tr ? 'checked' : ''}></label>
      <div class="rv-sum" id="rvSum">${summary(c)}</div>
      <button class="btn primary rv-go" data-rvgo>${SVG.play}${active() ? L('Relancer avec ces réglages', 'إعادة التشغيل') : L('Démarrer la révision', 'ابدأ المراجعة')}</button>
    </div>`;
  }
  function playerHtml() {
    return `<div class="rv-player" id="rvp">
      <div class="rv-top"><span class="rv-badge">${L('Révision', 'مراجعة')}</span><span id="rvPos"></span></div>
      <div class="rv-title" id="rvTitle"></div>
      <div class="rv-aya" id="rvAya"></div>
      <p class="rv-tr" id="rvTr" dir="ltr" hidden></p>
      <div class="rv-state" id="rvState"></div>
      <div class="rv-bar"><i id="rvBar"></i></div>
      <div class="rv-ctrl">
        <button class="rv-b" data-rvc="prev" aria-label="${L('Verset précédent', 'الآية السابقة')}">${SVG.prev}</button>
        <button class="rv-b" data-rvc="again" aria-label="${L('Rejouer ce verset', 'إعادة الآية')}">${SVG.again}</button>
        <button class="rv-play" data-rvc="toggle" id="rvPlay" aria-label="${L('Lecture / pause', 'تشغيل / إيقاف')}"></button>
        <button class="rv-b" data-rvc="next" aria-label="${L('Verset suivant', 'الآية التالية')}">${SVG.next}</button>
        <button class="rv-b" data-rvc="stop" aria-label="${L('Arrêter', 'إيقاف')}">${SVG.stop}</button>
      </div>
      <div class="rv-speeds rv-speeds-p">${[0.75, 1, 1.25, 1.5, 2].map(v => `<button class="chip" data-rvspeed="${v}" aria-pressed="${S().speed === v}">×${String(v).replace('.', ',')}</button>`).join('')}</div>
      <div class="rv-acts">
        <button class="btn sm" data-rvc="know">${I.check}${L('Je le connais', 'أحفظها')}</button>
        <button class="btn sm" data-rvc="work">${L('À retravailler', 'أعيد حفظها')}</button>
        <button class="btn sm" data-rvc="tafsir">${I.book}${L('Tafsir', 'التفسير')}</button>
      </div>
    </div>`;
  }
  function reviewView() {
    const head = `<div class="rv-head"><h2>${L('Révision', 'المراجعة')}</h2><p class="small muted">${L('Choisis tes versets et ton rythme : l’audio enchaîne tout, même écran verrouillé.', 'اختر الآيات والإيقاع')}</p></div>`;
    if (active()) return head + playerHtml() + `<details class="rv-more"><summary>${L('Modifier les réglages', 'تعديل الإعدادات')}</summary>${setupHtml()}</details>`;
    return head + setupHtml();
  }

  /* ---------- Mise à jour du lecteur (sans tout redessiner) ---------- */
  function upd() {
    const box = document.getElementById('rvp'); if (!box) return;
    const c = RV(), it = curReal(), raw = PL.queue[PL.i];
    $('#rvPlay').innerHTML = PL.playing ? SVG.pause : SVG.play;
    $('#rvBar').style.width = (PL.finished ? 100 : PL.i / Math.max(1, PL.queue.length) * 100) + '%';
    if (PL.finished) {
      $('#rvTitle').innerHTML = `<span class="rv-ar">${L('Session terminée', 'انتهت المراجعة')}</span>`;
      $('#rvPos').textContent = `${R.list.length} ${L('versets révisés', 'آيات')}`;
      $('#rvState').textContent = R.due.length ? L(`${R.due.length} verset(s) à revoir marqués « révisés » ✓`, 'تمت المراجعة ✓') : L('Bravo ! Relance, ou change de passage.', 'أحسنت!');
      $('#rvAya').innerHTML = ''; R.shown = ''; $('#rvTr').hidden = true; return;
    }
    if (!it) return;
    const k = it.s + ':' + it.a, i = R.idx.has(k) ? R.idx.get(k) : 0;
    $('#rvPos').textContent = `${L('Verset', 'آية')} ${i + 1} / ${R.list.length}`;
    $('#rvTitle').innerHTML = `<span class="rv-ar">${arName(it.s)}</span> <span class="rv-ref">${it.s}:${it.a} · ${esc(sur(it.s).fr)}</span>`;
    if (R.shown !== k) {
      R.shown = k; R.reveal = false;
      const crop = window.MUSHAF && MUSHAF.crop(it.s, it.a);
      $('#rvAya').innerHTML = `<div class="rv-crop">${crop || `<div class="rv-txt">${tjHtml(ayaData(it.s, it.a)[0])}</div>`}<button class="rv-mask" data-rvc="reveal">${L('Récite… puis touche pour vérifier', 'اقرأ ثم المس للتحقق')}</button></div>`;
      const tr = $('#rvTr'); tr.textContent = ayaData(it.s, it.a)[1]; tr.hidden = !c.tr;
    }
    $('#rvAya').classList.toggle('hid', c.show === 'hide' && !R.reveal);
    let st = '';
    if (raw && raw.basm) st = L('Basmala', 'البسملة');
    else if (raw && raw.sil) st = '🎙 ' + L('À toi : récite le verset', 'دورك: اقرأ الآية');
    else if (it.block) st = `${L('Bloc', 'مجموعة')} ${it.block[0]}–${it.block[1]} · ${it.k}/${it.n}`;
    else st = (it.n > 1 ? `${L('Répétition', 'تكرار')} ${it.k}/${it.n}` : L('Lecture', 'قراءة')) + (it.m > 1 ? ` · ${L('Tour', 'جولة')} ${it.l}/${it.m}` : '');
    if (PL.cfg.inf) st += ' · ∞';
    if (!PL.playing) st += ' · ' + L('en pause', 'متوقف');
    $('#rvState').textContent = st;
  }

  /* ---------- Branchements ---------- */
  const baseDock = drawDock;
  drawDock = function (gap) {
    baseDock(gap);
    if (PL.cfg && PL.cfg.rev) {
      const r = $('#dockRep'); if (r) r.innerHTML = I.rep + '<span>' + L('Révision', 'مراجعة') + '</span>';
      if (PL.finished && R.on && !R.done) { R.done = true; R.due.forEach(([s, a]) => markReviewed(s, a)); }
    } else if (R.on && PL.queue.length) R.on = false;
    if (S().view === 'review') upd();
  };
  const baseStop = stopPlayback;
  stopPlayback = function (finished) { const r = baseStop(finished); if (!finished && R.on) { R.on = false; if (S().view === 'review') render(); } return r; };

  const baseNav = navHtml;
  navHtml = function () {
    const v = S().view, due = dueList().length;
    const it = (id, ic, lbl, badge) => `<button data-act="nav" data-v="${id}" ${v === id ? 'aria-current="page"' : ''}>${ic}<span>${lbl}${badge ? ' <span class="badge">' + badge + '</span>' : ''}</span></button>`;
    return it('home', I.home, t('home')) + it('read', I.read, t('read')) + it('listen', SVG.ear, L('Audio', 'استماع')) + it('review', SVG.rev, L('Révision', 'مراجعة'), due) + it('stats', I.stats, t('stats')) + it('settings', I.gear, t('settings'));
  };
  const baseSettings = settingsView;
  settingsView = function () { return S().view === 'review' ? reviewView() : baseSettings(); };
  const baseRender = render;
  render = function () {
    baseRender();
    document.body.classList.toggle('revview', S().view === 'review');
    if (S().view === 'review') upd();
    const g = document.getElementById('topGear'); if (g) g.setAttribute('aria-current', S().view === 'settings' ? 'page' : 'false');
  };
  // Réglages : roue dentée en haut (la barre du bas garde 5 onglets)
  const tb = document.querySelector('.topbar');
  if (tb && !document.getElementById('topGear')) {
    const b = document.createElement('button'); b.id = 'topGear'; b.className = 'icon-btn top-gear'; b.dataset.act = 'nav'; b.dataset.v = 'settings';
    b.setAttribute('aria-label', 'Réglages'); b.innerHTML = I.gear; tb.appendChild(b);
  }

  /* Ouvrir la révision depuis la lecture (page ou sourate) */
  window.REVISION = {
    open(s, from, to) {
      const c = RV(); Object.assign(c, { what: from ? 'range' : 'surah', s, from: from || 1, to: to || N(s) });
      save(); S().view = 'review'; render(); scrollTo(0, 0);
    },
  };

  /* ---------- Événements ---------- */
  const refresh = () => { const y = scrollY; render(); scrollTo(0, y); };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-rvset],[data-rvstep],[data-rvspeed],[data-rvgo],[data-rvc],[data-rvpre]'); if (!el) return;
    const c = RV(), d = el.dataset;
    if (d.rvset) {
      let v = d.v; if (d.rvset === 'gap' && v !== 'echo') v = +v;
      if (d.rvset === 'what' && v === 'surah' && c.what === 'todo') return;
      c[d.rvset] = v; if (d.rvset === 'method' && v === 'flow' && c.m < 1) c.m = 1;
      save();
      if (d.rvset === 'show' && active()) { upd(); }
      refresh();
    } else if (d.rvstep) {
      const k = d.rvstep; c[k] = clamp(c[k] + +d.d, +d.min, +d.max); save();
      el.parentElement.querySelector('output').textContent = c[k];
      const s = document.getElementById('rvSum'); if (s) s.textContent = summary(c);
    } else if (d.rvspeed) setSpeed(+d.rvspeed);
    else if ('rvgo' in d) start();
    else if (d.rvpre) { const [a, b] = d.rvpre.split('-').map(Number); c.s = a; c.s2 = b; save(); refresh(); }
    else if (d.rvc) {
      const it = curReal();
      switch (d.rvc) {
        case 'toggle': if (PL.finished) { PL.finished = false; R.done = false; PL.i = 0; PL.playing = true; playCurrent(); } else togglePlay(); break;
        case 'prev': jump(-1); break;
        case 'next': jump(1); break;
        case 'again': replayAya(); break;
        case 'stop': stopPlayback(); break;
        case 'reveal': R.reveal = true; upd(); break;
        case 'know': if (it) { if (effStatus(key(it.s, it.a)) >= 2) markReviewed(it.s, it.a); else setStatus(it.s, it.a, 2); toast(L(`Verset ${it.s}:${it.a} validé ✓`, 'تم ✓'), 1400); } break;
        case 'work': if (it) { setStatus(it.s, it.a, 1); toast(L(`Verset ${it.s}:${it.a} à retravailler`, 'للمراجعة'), 1400); } break;
        case 'tafsir': if (it) tafsirSheet(it.s, it.a); break;
      }
    }
  });
  document.addEventListener('change', e => {
    const el = e.target, c = RV();
    if (el.dataset.rvsel) {
      const k = el.dataset.rvsel, v = +el.value; c[k] = v;
      if (k === 's') { c.from = 1; c.to = Math.min(N(v), 7); if (c.s2 < v) c.s2 = v; }
      if (k === 'from' && c.to < v) c.to = v;
      if (k === 'to' && c.from > v) c.from = v;
      save(); refresh();
    } else if (el.dataset.rvbool) {
      const k = el.dataset.rvbool;
      if (k === 'todo') c.what = el.checked ? 'todo' : 'surah'; else c[k] = el.checked;
      save();
      if (k === 'tr' && active()) { const tr = $('#rvTr'); if (tr) tr.hidden = !c.tr; }
      if (k === 'loop' && active()) PL.cfg.inf = c.loop;
      refresh();
    }
  });

  /* ---------- Styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.tabbar{grid-template-columns:repeat(5,1fr)}
.tabbar [data-v="settings"]{display:none}
.top-gear{margin-inline-start:6px}
@media (min-width:1000px){.top-gear{display:none}}
body.revview .dock{display:none}
.rv-head{padding:10px 2px 4px}.rv-head h2{margin:0 0 2px;font-size:24px}
.rv-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:6px 16px 18px;margin:10px 0 24px}
.rv-card h3{font-size:15px;margin:18px 0 10px;color:var(--primary)}
.rv-seg{grid-auto-flow:row;grid-template-columns:repeat(auto-fit,minmax(110px,1fr))}
.rv-pick{margin-top:12px;display:flex;flex-direction:column;gap:10px}
.rv-g{gap:10px}
.rv-presets,.rv-speeds{display:flex;flex-wrap:wrap;gap:8px}
.rv-speeds .chip[aria-pressed="true"],.rv-presets .chip:active{background:var(--primary);color:var(--primary-ink);border-color:var(--primary)}
.rv-desc{margin:8px 0 4px}
.rv-lab{font-size:13px;font-weight:600;color:var(--muted);margin:12px 0 8px}
.rv-sum{margin:18px 0 10px;text-align:center;font-size:14px;color:var(--muted)}
.rv-go{width:100%;min-height:54px;font-size:17px;gap:8px}
.rv-go svg{width:22px;height:22px}
.rv-player{background:var(--primary);color:var(--primary-ink);border-radius:24px;padding:16px 16px 18px;margin:10px 0 14px;box-shadow:0 10px 30px rgba(0,0,0,.14)}
.rv-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;opacity:.9}
.rv-badge{background:var(--gold);color:#fff;border-radius:99px;padding:2px 10px;font-weight:600;font-size:12px}
.rv-title{text-align:center;margin:8px 0 10px;line-height:1.4}
.rv-ar{font-family:var(--font-quran);font-size:30px;display:block;line-height:1.6}
.rv-ref{font-size:13px;opacity:.85}
.rv-aya{position:relative}
.rv-crop{position:relative;border-radius:12px;overflow:hidden;background:#fff}
.rv-crop .mcrop{border-radius:0;box-shadow:none}
.rv-txt{direction:rtl;text-align:center;font-family:var(--font-quran);font-size:26px;line-height:2.3;color:#222;padding:8px 12px}
.rv-mask{display:none}
.rv-aya.hid .rv-crop>*:not(.rv-mask){filter:blur(14px);opacity:.25}
.rv-aya.hid .rv-mask{display:flex;position:absolute;inset:0;align-items:center;justify-content:center;background:rgba(255,253,246,.55);color:#7A5A16;font-weight:600;font-size:15px;border:0;width:100%;cursor:pointer}
.rv-tr{font-family:var(--font-read);font-size:15px;line-height:1.55;margin:10px 2px 0;opacity:.92}
.rv-state{text-align:center;margin:12px 0 8px;font-size:14px;font-weight:600;min-height:20px}
.rv-bar{height:4px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}
.rv-bar i{display:block;height:100%;width:0;background:var(--gold);transition:width .3s}
.rv-ctrl{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px}
.rv-b{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;color:var(--primary-ink);background:rgba(255,255,255,.12)}
.rv-b svg{width:26px;height:26px}
.rv-play{width:78px;height:78px;border-radius:50%;display:grid;place-items:center;background:var(--primary-ink);color:var(--primary);box-shadow:0 6px 18px rgba(0,0,0,.22)}
.rv-play svg{width:40px;height:40px}
.rv-speeds-p{justify-content:center;margin-top:14px}
.rv-speeds-p .chip{background:rgba(255,255,255,.1);color:var(--primary-ink);border-color:rgba(255,255,255,.25)}
.rv-speeds-p .chip[aria-pressed="true"]{background:var(--gold);border-color:var(--gold);color:#fff}
.rv-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}
.rv-acts .btn{background:rgba(255,255,255,.1);color:var(--primary-ink);border-color:rgba(255,255,255,.25)}
.rv-more{margin:0 0 24px}.rv-more summary{cursor:pointer;font-weight:600;padding:8px 2px;color:var(--primary)}
@media (max-width:380px){.rv-b{width:46px;height:46px}.rv-play{width:68px;height:68px}}`;
  document.head.appendChild(st);
})();
