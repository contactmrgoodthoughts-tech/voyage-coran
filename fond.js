/* Voyage avec le Coran — lecture écran verrouillé + noms de sourate en arabe d'abord
   Chargé en dernier. Les ayas s'enchaînent sans pause du système : la suivante démarre
   dans l'événement « fin » de la précédente, déjà préchargée, et les pauses entre
   répétitions sont jouées comme du silence pour que l'iPhone garde la lecture active. */
(function () {
  const AR = () => S().lang === 'ar';
  const L = (fr, ar) => AR() ? ar : fr;
  const arName = n => sur(n).ar.replace('سُورَةُ ', '');

  /* ---------- Cache audio plus grand (moins de rechargements pendant les répétitions) ---------- */
  try {
    const realSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size').get;
    Object.defineProperty(urlCache, 'size', { get() { return realSize.call(urlCache) > 160 ? 41 : 0; } });
  } catch (e) { }

  /* ---------- Silences (pauses entre répétitions) ---------- */
  const silCache = new Map();
  function silence(sec) {
    sec = Math.max(0.3, Math.min(60, Math.round(sec * 2) / 2));
    if (silCache.has(sec)) return silCache.get(sec);
    const rate = 8000, n = Math.round(sec * rate), b = new ArrayBuffer(44 + n), v = new DataView(b);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
    new Uint8Array(b, 44).fill(128);
    const u = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); silCache.set(sec, u); return u;
  }
  const baseBuild = buildQueue;
  buildQueue = function (cfg, s, startAya) {
    const q = baseBuild(cfg, s, startAya);
    const g = cfg.gap;
    if (!g || g === '0') return q;
    cfg.gap = 0;
    const out = [];
    q.forEach(it => { out.push(it); if (!it.basm) out.push({ ...it, sil: g }); });
    return out;
  };

  /* ---------- Préchargement ---------- */
  function prefetch() {
    const seen = new Set();
    for (let j = PL.i + 1, c = 0; j < PL.queue.length && c < 8; j++) {
      const it = PL.queue[j]; if (it.sil) continue;
      const k = audioKey(it.s, it.a); if (seen.has(k)) continue; seen.add(k); c++;
      if (!urlCache.has(k)) getSrc(it.s, it.a).catch(() => { });
    }
    const left = PL.queue.length - PL.i;
    if (PL.cfg && PL.cfg.mode === 'read' && S().readChain !== false && PL.s < 114 && left < 8) {
      const n = PL.s + 1;
      if (S().basmala && n !== 9) getSrc(1, 1).catch(() => { });
      for (let a = 1; a <= Math.min(3, sur(n).a.length); a++) if (!urlCache.has(audioKey(n, a))) getSrc(n, a).catch(() => { });
    }
  }

  /* ---------- Lecture : démarrage immédiat, sans attente ---------- */
  let lastDur = 3;
  audio.addEventListener('loadedmetadata', () => { const it = PL.queue[PL.i]; if (it && !it.sil && audio.duration && isFinite(audio.duration)) lastDur = audio.duration; });
  playCurrent = function () {
    clearTimeout(PL.gapT);
    const it = PL.queue[PL.i]; if (!it) return stopPlayback(true);
    if (!it.sil) highlight(it.basm ? null : it);
    drawDock(!!it.sil);
    const go = src => {
      if (PL.queue[PL.i] !== it || !PL.playing) return;
      PL.curSrc = src; audio.src = src;
      const r = it.sil ? 1 : S().speed; audio.playbackRate = r; audio.defaultPlaybackRate = r;
      const p = audio.play();
      if (p) p.then(() => { if (!it.sil) setMediaSession(it); }).catch(e => {
        if (e && e.name === 'AbortError') return;
        PL.playing = false; drawDock();
        if (e && e.name !== 'NotAllowedError') toast('Lecture impossible : ' + (e.message || e));
      });
      prefetch();
    };
    if (it.sil) return go(silence(it.sil === 'echo' ? lastDur / (S().speed || 1) : +it.sil));
    const k = audioKey(it.s, it.a);
    if (urlCache.has(k)) return go(urlCache.get(k));
    getSrc(it.s, it.a).then(go).catch(e => {
      if (PL.queue[PL.i] !== it) return;
      toast(e && e.message === 'offline' ? t('offlineAudio') : 'Lecture impossible : ' + ((e && e.message) || e));
      PL.playing = false; drawDock();
    });
  };
  // Passe à la suite dans l'événement « fin » lui-même (sans minuterie, qui est gelée écran verrouillé)
  audio.addEventListener('ended', () => {
    if (!PL.playing || audio.src !== PL.curSrc) return;
    clearTimeout(PL.gapT);
    advance();
  });

  /* ---------- Noms de sourate : arabe d'abord, français dessous ---------- */
  const baseMedia = setMediaSession;
  setMediaSession = function (it) {
    baseMedia(it);
    if (!('mediaSession' in navigator)) return;
    const n = it.basm ? it.real : it.s, x = sur(n);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${arName(n)} · ${it.basm ? 'البسملة' : 'آية ' + toAr(it.a)}`,
      artist: `${x.fr} · ${it.basm ? 'Basmala' : 'aya ' + it.a} · ${RECITER.name}`,
      album: t('appName'),
      artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
  };
  const baseDock = drawDock;
  drawDock = function (gap) {
    baseDock(gap);
    const it = PL.queue[PL.i]; if (!it) return;
    const n = it.basm ? it.real : it.s;
    $('#dockTitle').innerHTML = `<span class="dk-ar">${arName(n)}</span>`;
    const sub = $('#dockSub'); sub.textContent = sur(n).fr + ' · ' + sub.textContent;
  };
  const baseRead = readView;
  readView = function () {
    let h = baseRead();
    const n = currentSurah(), s = sur(n), page = S().readMode === 'page';
    let inner;
    if (page) { const p = S().page, f = PAGES[p][0][0]; inner = `<b class="ttl-ar">${arName(f)}</b><span>${esc(sur(f).fr)} · ${t('page')} ${p}</span>`; }
    else inner = `<b class="ttl-ar">${arName(n)}</b><span>${n}. ${esc(s.fr)} · ${s.a.length} ${t('ayasWord')}</span>`;
    h = h.replace(/<div class="ttl">[\s\S]*?<\/span><\/div>/, `<div class="ttl">${inner}</div>`);
    // Basmala écrite comme dans le texte uthmani de référence
    h = h.split('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ').join('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ');
    // Navigation dans le sens de lecture du Coran : sourate suivante à gauche, précédente à droite
    if (!page) {
      const card = (m, side) => `<button class="spg spg-${side}" data-act="open" data-s="${m}">
        <span class="spg-dir">${side === 'next' ? I.chevL + L('Sourate suivante', 'السورة التالية') : L('Sourate précédente', 'السورة السابقة') + I.chevR}</span>
        <span class="spg-ar">${arName(m)}</span>
        <span class="spg-fr">${m}. ${esc(sur(m).fr)}</span></button>`;
      h = h.replace(/<div class="pager">[\s\S]*<\/div>\s*$/, `<div class="pager spager">${n < 114 ? card(n + 1, 'next') : '<span></span>'}${n > 1 ? card(n - 1, 'prev') : '<span></span>'}</div>`);
    }
    return h;
  };
  const baseHome = homeView;
  homeView = function () {
    const last = S().last, n = last ? last.s : 1;
    const sub = last ? `${esc(sur(n).fr)} · ${t('ayaWord')} ${last.a}` : esc(sur(1).fr);
    return baseHome()
      .replace(/<span class="v">[^<]*<\/span>/, `<span class="v v-ar">${arName(n)}</span><br><span class="k">${sub}</span>`)
      .replace(/<span class="a">[^<]*<\/span>/, '');
  };
  const baseSheet = openSheet;
  openSheet = function (title, body, foot) {
    const n = (typeof tafState !== 'undefined' && title.includes(sur(tafState.s).fr)) ? tafState.s : currentSurah();
    const fr = sur(n).fr;
    if (title.includes(fr) && !title.includes(arName(n))) title = title.replace(fr, `${arName(n)} · ${fr}`);
    return baseSheet(title, body, foot);
  };
})();
