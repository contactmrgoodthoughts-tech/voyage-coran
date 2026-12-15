/* Voyage avec le Coran — enchaînement fluide des ayas
   Quand aucune pause n'est demandée entre les écoutes, l'app joue le fichier de la sourate
   entière (Saad Al-Ghamidi, mp3quran.net) et se sert des repères de temps de chaque aya :
   les ayas consécutives s'enchaînent sans aucune coupure, une répétition revient simplement
   au début de l'aya dans le même fichier. Hors ligne, la sourate téléchargée dans l'onglet
   Écoute est utilisée ; sinon l'app revient à la lecture aya par aya. */
(function () {
  const FULL = n => 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1/' + pad3(n) + '.mp3';
  const TURL = n => 'https://www.mp3quran.net/api/v3/ayat_timing?surah=' + n + '&read=30';

  /* ---------- Repères de temps (gardés pour le hors ligne) ---------- */
  const TM = new Map(), loadingT = new Map();
  function loadTiming(n) {
    if (TM.has(n)) return Promise.resolve(TM.get(n));
    if (loadingT.has(n)) return loadingT.get(n);
    const p = (async () => {
      let data = null;
      try {
        const c = await caches.open('vac-timing-v1');
        let r = await c.match(TURL(n));
        if (!r && navigator.onLine) { const rr = await fetch(TURL(n)); if (rr.ok) { await c.put(TURL(n), rr.clone()); r = rr; } }
        if (r) data = await r.json();
      } catch (e) { try { if (navigator.onLine) data = await (await fetch(TURL(n))).json(); } catch (_) { } }
      if (!Array.isArray(data)) return null;
      const N = sur(n).a.length, T = [];
      data.forEach(x => { if (x.ayah >= 1 && x.ayah <= N && x.end_time > x.start_time) T[x.ayah] = [x.start_time / 1000, x.end_time / 1000]; });
      for (let a = 1; a <= N; a++) if (!T[a]) return null;
      TM.set(n, T); return T;
    })().finally(() => loadingT.delete(n));
    loadingT.set(n, p); return p;
  }

  /* ---------- Fichier de la sourate : téléchargé (onglet Écoute) ou en ligne ---------- */
  let sdb = null;
  const sdbReady = new Promise(res => { try { const r = indexedDB.open('vac-surahs', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => { sdb = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } });
  const blobUrls = new Map();
  async function localSrc(n) {
    if (blobUrls.has(n)) return blobUrls.get(n);
    await sdbReady; if (!sdb) return null;
    const b = await new Promise(res => { try { const q = sdb.transaction('s').objectStore('s').get(n); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } });
    if (!b) return null;
    const u = URL.createObjectURL(b); blobUrls.set(n, u); return u;
  }
  const READY = new Map(), prepping = new Map();
  function prepare(n) {
    if (!n || n < 1 || n > 114) return Promise.resolve(null);
    if (prepping.has(n)) return prepping.get(n);
    const p = (async () => {
      const T = await loadTiming(n); if (!T) return null;
      const local = await localSrc(n);
      const r = { T, src: local || FULL(n), local: !!local }; READY.set(n, r); return r;
    })().catch(() => null).finally(() => prepping.delete(n));
    prepping.set(n, p); return p;
  }

  /* ---------- Moteur fluide ---------- */
  const F = { on: false, it: null, start: 0, end: 0, fired: false, base: '', seek: null };
  function fluidFor(it) {
    if (!it || it.sil) return null;
    if (PL.queue.some(x => x.sil)) return null;
    const n = it.basm ? it.real : it.s, r = READY.get(n);
    if (!r) { prepare(n); return null; }
    if (!r.local && !navigator.onLine) return null;
    return r;
  }
  function prepNext() {
    const it = PL.queue[PL.i]; if (!it) return;
    const n = it.basm ? it.real : it.s;
    if (PL.cfg && PL.cfg.mode === 'read' && S().readChain !== false && n < 114 && PL.queue.length - PL.i < 10) prepare(n + 1);
  }
  const basePlay = playCurrent;
  playCurrent = function () {
    const it = PL.queue[PL.i];
    const r = fluidFor(it);
    if (!r) { F.on = false; return basePlay(); }
    clearTimeout(PL.gapT);
    const T = r.T, seg = it.basm ? [0, T[1][0]] : T[it.a];
    highlight(it.basm ? null : it); drawDock(false);
    F.on = true; F.it = it; F.start = seg[0]; F.end = seg[1]; F.fired = false;
    PL.curSrc = 'fluid';
    if (F.base !== r.src || (audio.src || '').split('#')[0] !== r.src) {
      F.base = r.src; F.seek = seg[0];
      audio.src = r.local ? r.src : r.src + '#t=' + seg[0].toFixed(2);
    } else if (audio.ended || Math.abs(audio.currentTime - seg[0]) > 0.35) {
      audio.currentTime = seg[0];
    }
    const rate = S().speed; audio.playbackRate = rate; audio.defaultPlaybackRate = rate;
    if (audio.paused) {
      const p = audio.play();
      if (p) p.then(() => setMediaSession(it)).catch(e => { if (e && e.name === 'AbortError') return; F.on = false; PL.playing = false; drawDock(); });
    } else setMediaSession(it);
    prepNext();
  };
  audio.addEventListener('loadedmetadata', () => {
    if (F.on && F.seek != null) { if (Math.abs(audio.currentTime - F.seek) > 0.3) audio.currentTime = F.seek; F.seek = null; }
    const rate = S().speed; audio.playbackRate = rate;
  });
  audio.addEventListener('error', () => {
    if (!F.on) return;
    const n = F.it && (F.it.basm ? F.it.real : F.it.s); if (n) READY.delete(n);
    F.on = false; if (PL.playing) basePlay();
  });
  function check(thr) {
    if (!F.on || !PL.playing || F.fired || audio.paused || F.seek != null) return;
    if (audio.currentTime >= F.end - thr) { F.fired = true; advance(); }
  }
  audio.addEventListener('timeupdate', () => {
    check(document.visibilityState === 'visible' ? 0.03 : 0.12);
    if (F.on) { const b = $('#dockBar'); if (b) b.style.width = Math.max(0, Math.min(100, (audio.currentTime - F.start) / (F.end - F.start) * 100)) + '%'; }
  });
  (function loop() { check(0.03); requestAnimationFrame(loop); })();
  audio.addEventListener('ended', () => { if (F.on && PL.playing && !F.fired) { F.fired = true; advance(); } });
  const baseStop = stopPlayback;
  stopPlayback = function (finished) { if (!finished) F.on = false; return baseStop(finished); };

  /* ---------- Préparation dès qu'une sourate est ouverte ---------- */
  const baseRead = readView;
  readView = function () { const h = baseRead(); prepare(currentSurah()); return h; };
  const baseStart = startPlayback;
  startPlayback = function (s, a) { prepare(s); return baseStart(s, a); };
  if (typeof S === 'function') setTimeout(() => { try { if (Q.length) prepare(currentSurah()); } catch (e) { } }, 1500);
})();
