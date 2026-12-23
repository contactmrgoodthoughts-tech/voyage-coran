/* Voyage avec le Coran — tafsir en français, verset par verset
   Français : Al-Mukhtasar fi Tafsir al-Qur'an (Centre Tafsir, Riyad), explication abrégée aya par aya.
   Ibn Kathir : arabe intégral et anglais abrégé aya par aya ; la traduction française d'Ibn Kathir
   reste accessible en PDF par sourate. Tout ce qui a été ouvert est gardé pour le hors ligne. */
(function () {
  TAFSIR_SLUG.fr = 'french-mokhtasar';
  const st = document.createElement('style');
  st.textContent = `
.tf-tr{font-family:var(--font-read);font-size:16px;line-height:1.7;margin:0 0 12px;color:var(--ink)}
.tf-src{font-size:12.5px;color:var(--gold);font-weight:600;margin:0 0 10px}
.tf-extra{margin-top:18px;padding-top:12px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.tf-extra .switch{width:100%}
.tf-pdf{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2);color:var(--ink);text-decoration:none}
.tf-pdf svg{width:30px;height:30px;color:var(--gold);flex:none}
.tfi{margin:12px 0 0;border-inline-start:3px solid var(--gold);background:var(--surface-2);border-radius:10px;padding:8px 12px;max-width:68ch}
.tfi summary{cursor:pointer;font-size:13.5px;font-weight:600;color:var(--gold)}
.tfi div{font-family:var(--font-read);font-size:15.5px;line-height:1.75;margin-top:6px}
#sheetTitle{font-family:var(--font-ui),'Amiri Quran',serif;line-height:1.5}`;
  document.head.appendChild(st);
  const AR = () => S().lang === 'ar';
  const L = (fr, ar) => AR() ? ar : fr;
  const arName = n => sur(n).ar.replace('سُورَةُ ', '');
  const NAMES = { fr: 'Français', en: 'Ibn Kathir · EN', ar: 'ابن كثير' };
  const SRC = {
    fr: 'Al-Mukhtasar fi Tafsir al-Qur’an · Centre Tafsir (Riyad) · explication abrégée',
    en: 'Tafsir Ibn Kathir · version anglaise abrégée',
    ar: 'تفسير ابن كثير · النص العربي الكامل',
  };

  tafsirSheet = async function (s, a, lang) {
    tafState = { s, a, lang: lang || tafState.lang || S().tafsirLang || 'fr' };
    if (!NAMES[tafState.lang]) tafState.lang = 'fr';
    const lg = tafState.lang; S().tafsirLang = lg; save();
    const tabs = `<div class="seg" style="margin-bottom:14px">${['fr', 'en', 'ar'].map(k => `<button data-act="tflang" data-l="${k}" aria-pressed="${lg === k}">${NAMES[k]}</button>`).join('')}</div>`;
    const head = `<div class="tf-aya ${S().tajweed ? '' : 'no-tj'}">${tjHtml(ayaData(s, a)[0])} ${med(a, effStatus(key(s, a)))}</div>`;
    const trans = `<p class="tf-tr" dir="ltr">${esc(ayaData(s, a)[1])}</p>`;
    const foot = `<button class="btn" data-act="tfnav" data-d="1" ${a >= sur(s).a.length ? 'disabled' : ''}>${I.chevL}${L('Aya suivante', 'الآية التالية')}</button><button class="btn" data-act="tfnav" data-d="-1" ${a <= 1 ? 'disabled' : ''}>${L('Aya précédente', 'الآية السابقة')}${I.chevR}</button>`;
    const title = `${arName(s)} · ${sur(s).fr} · ${t('ayaWord')} ${a}`;
    const pdf = `<a class="tf-pdf" href="${PDF_BASE + encodeURIComponent(sur(s).pdf)}" target="_blank" rel="noopener">${I.pdf}<span><b>${L('Ibn Kathir en français', 'ابن كثير بالفرنسية')}</b><br><span class="small muted">${L('Toute la sourate en PDF (trad. Ahmad Harakat), en ligne', 'السورة كاملة PDF')}</span></span></a>`;
    const extra = `<div class="tf-extra">
      <label class="switch"><span>${L('Afficher le tafsir sous chaque verset', 'إظهار التفسير تحت كل آية')}</span><input type="checkbox" data-tfi ${S().tfInline ? 'checked' : ''}></label>
      <button class="btn sm" data-tfdl>${I.dl}${L('Garder tout le tafsir français hors ligne', 'حفظ التفسير الفرنسي كاملًا')}</button><span class="small muted" data-tfdltxt></span>
      ${lg === 'fr' ? pdf : ''}</div>`;
    openSheet(title, tabs + head + (lg !== 'ar' ? trans : '') + `<p class="muted">…</p>`, foot);
    const data = await getTafsir(lg, s);
    if (tafState.s !== s || tafState.a !== a || tafState.lang !== lg || !sheet.open) return;
    const src = `<p class="tf-src">${SRC[lg]}</p>`;
    if (!data) { $('#sheetBody').innerHTML = tabs + head + (lg !== 'ar' ? trans : '') + `<p class="tf-note">${t('tafsirOffline')}</p>` + extra; return; }
    const r = tafsirFor(data, a);
    $('#sheetBody').innerHTML = tabs + head + (lg !== 'ar' ? trans : '') + src
      + (r.lo !== r.hi ? `<div class="tf-note">${t('commonTafsir')} ${r.lo}–${r.hi}</div>` : '')
      + `<div class="tf-text ${lg === 'ar' ? 'ar' : ''}" ${lg === 'ar' ? 'lang="ar"' : `dir="ltr" lang="${lg}"`}>${tafsirHtml(r.text, lg === 'ar') || '<p class="muted">—</p>'}</div>` + extra;
  };

  /* ---------- Tout le tafsir français hors ligne ---------- */
  let dlBusy = false;
  async function downloadAll() {
    if (dlBusy) return; if (!navigator.onLine) { toast(L('Pas de connexion', 'لا يوجد اتصال')); return; }
    dlBusy = true; let done = 0, fail = 0;
    const set = () => $$('[data-tfdltxt]').forEach(e => e.textContent = `${done}/114`);
    const queue = Array.from({ length: 114 }, (_, i) => i + 1);
    const worker = async () => { while (queue.length) { const n = queue.shift(); const d = await getTafsir('fr', n).catch(() => null); if (!d) fail++; done++; set(); } };
    await Promise.all([worker(), worker(), worker(), worker()]);
    dlBusy = false;
    $$('[data-tfdltxt]').forEach(e => e.textContent = fail ? `${fail} en échec` : '✓');
    toast(fail ? L(`${fail} sourate(s) en échec, relance.`, 'فشل بعض التنزيلات') : L('Tafsir français disponible hors ligne', 'التفسير متاح دون اتصال'));
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-tfdl]')) downloadAll(); });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-tfi]')) { S().tfInline = e.target.checked; save(); const y = scrollY; render(); scrollTo(0, y); }
  });

  /* ---------- Tafsir sous chaque verset (repliable) ---------- */
  const baseRead = readView;
  readView = function () {
    let h = baseRead();
    const n = currentSurah();
    getTafsir('fr', n).then(d => { if (d && S().tfInline && S().view === 'read' && currentSurah() === n && !document.querySelector('.tfi')) { const y = scrollY; render(); scrollTo(0, y); } }).catch(() => { });
    if (!S().tfInline || S().readMode === 'page') return h;
    const data = tafMem.get('fr' + n); if (!data) return h;
    return h.replace(/(<li class="aya[^"]*" id="a-(\d+)-(\d+)"[\s\S]*?<\/p>)(\s*<div class="acts">)/g, (m, before, s, a, acts) => {
      const r = tafsirFor(data, +a); if (!r.text) return m;
      const shared = r.lo !== r.hi ? `<span class="small muted">${t('commonTafsir')} ${r.lo}–${r.hi}</span><br>` : '';
      return `${before}<details class="tfi"><summary>${L('Tafsir', 'التفسير')}</summary><div dir="ltr" lang="fr">${shared}${esc(r.text)}</div></details>${acts}`;
    });
  };
})();
