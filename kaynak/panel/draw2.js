(function () {
  const P = () => dash.params();

  // ---------- Arama ----------
  const input = () => document.querySelector('[data-se-ara]');
  SE.unitOfEntry = (r) => (r.sid ? 'sandik:' + r.sid : r.bolge && !r.krtur ? 'mahalle:' + r.bolge : r.belediye && !r.krtur ? 'belediye:' + r.belediye : r.krtur ? null : 'ilce:' + r.ilce);
  SE.toggleUnit = (u) => { const cur = (P().secim || []).slice(); const i = cur.indexOf(u); if (i >= 0) cur.splice(i, 1); else cur.push(u); dash.setParams({ secim: cur }); };
  SE.addAday = (kod) => { const cur = (P().kiyasAday || []).slice(); if (!cur.includes(kod)) { if (cur.length >= 8) cur.shift(); cur.push(kod); } dash.setParams({ kiyasAday: cur }); };
  const pick = (r) => {
    const i = input(); if (i) i.value = '';
    if (r.krtur) {
      // Yerel aday seçili alanda pusulada değilse, alanı adayın kendi birimine çevir
      const own = r.krtur === 'mv' ? null : r.bolge ? 'mahalle:' + r.bolge : 'belediye:' + r.belediye;
      const S = dash.data('sandiklar').data || []; const sel = SE.sel(S, P());
      const covers = !own || sel.some((s) => (r.bolge ? SE.bolge(s) === r.bolge : s.belediye === r.belediye));
      dash.setParams({ ...(covers ? {} : { secim: [own] }), krtur: r.krtur, kraday: r.kraday }); SE.tab('karne');
    } else SE.toggleUnit(SE.unitOfEntry(r));
    dash.draw('ara');
  };
  let timer = null;
  document.querySelectorAll('[data-se-ara]').forEach((el) => {
    el.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => dash.draw('ara'), 150); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { el.value = ''; dash.draw('ara'); } });
  });
  dash.draw('ara', (ul) => {
    const q = SE.norm((input()?.value || '').trim()); ul.replaceChildren();
    if (q.length < 2) return;
    const d = dash.data('arama_dizin');
    const li = (t, cls) => { const e = document.createElement('li'); e.className = cls; e.textContent = t; return e; };
    if (d.status === 'loading') return ul.append(li('Yükleniyor…', 'se-rmsg'));
    if (d.status !== 'ok') return ul.append(li('Arama listesi yüklenemedi.', 'se-rmsg'));
    const terms = q.split(/\s+/);
    const hits = d.data.filter((r) => terms.every((t) => r.ara.includes(t)));
    if (!hits.length) return ul.append(li('Sonuç yok.', 'se-rmsg'));
    const rank = (r) => (r.no && terms.includes(r.no) ? -1 : SE.norm(r.etiket).startsWith(q) ? 0 : 1);
    hits.sort((a, b) => rank(a) - rank(b) || SE.trs(a.etiket, b.etiket));
    for (const r of hits.slice(0, 25)) {
      const e = document.createElement('li'); e.className = 'se-rit'; e.tabIndex = 0;
      const a = document.createElement('span'); a.className = 'se-rname'; a.textContent = r.etiket;
      const b = document.createElement('span'); b.className = 'se-rsub'; b.textContent = `${r.tur} · ${r.alt}`;
      const txt = document.createElement('div'); txt.className = 'se-rtxt'; txt.append(a, b); e.append(txt);
      const u = SE.unitOfEntry(r);
      if (u) { const on = (P().secim || []).includes(u); const btn = document.createElement('span'); btn.className = 'se-rbtn' + (on ? ' on' : ''); btn.textContent = on ? '✓ Seçili' : '+ Ekle'; e.append(btn); }
      else { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'se-rbtn'; btn.textContent = '+ Kıyasla';
        btn.onclick = (ev) => { ev.stopPropagation(); SE.addAday(r.kod); const i = input(); if (i) i.value = ''; dash.draw('ara'); SE.tab('akiyas'); }; e.append(btn);
        if (SE.raporBtn) { const rb = SE.raporBtn(r.kod); rb.className = 'se-rbtn'; e.append(rb); } }
      e.onclick = () => pick(r); e.onkeydown = (ev) => { if (ev.key === 'Enter') pick(r); };
      ul.append(e);
    }
    if (hits.length > 25) ul.append(li(`İlk 25 sonuç gösteriliyor (toplam ${SE.n(hits.length)}). Daha fazla harf yazın.`, 'se-rmsg'));
  });

  // ---------- Başkan adayı ile partisi ----------
  const cols = [{ f: 'aday' }, { f: 'parti' }, { f: 'aday_orani', num: 1, fmt: SE.p }, { f: 'parti_orani', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: SE.sg, cls: (r) => (r.fark > 0 ? 'se-pos' : r.fark < 0 ? 'se-neg' : '') }];
  dash.draw('bbp-ozet', (tb) => SE.fill(tb, 'bb_parti_ozet', [{ f: 'grup' }, ...cols], { key: 'kod', click: (r) => SE.setBel(r.belediye), rapor: { f: 'aday', kod: (r) => `bb|${r.belediye} | ${r.aday}` } }));
  dash.draw('bbp-mah', (tb) => SE.fill(tb, 'bb_parti_mah', [{ f: 'grup' }, ...cols], { key: 'kod', click: (r) => SE.setArea(r.grup), rapor: { f: 'aday', kod: (r) => `bb|${r.belediye} | ${r.aday}` } }));

  // ---------- Hedef mahalleler ----------
  document.querySelectorAll('[data-se-hparti]').forEach((s) => s.addEventListener('change', () => dash.setParams({ hparti: s.value || null })));
  document.querySelectorAll('[data-se-hsira]').forEach((s) => s.addEventListener('change', () => dash.setParams({ hsira: s.value })));
  dash.onData(() => {
    const p = P();
    document.querySelectorAll('[data-se-hparti]').forEach((s) => { if (document.activeElement !== s) s.value = p.hparti || ''; });
    document.querySelectorAll('[data-se-hsira]').forEach((s) => { if (document.activeElement !== s) s.value = p.hsira || 'bb_fark'; });
    document.querySelectorAll('[data-hint="h-parti"]').forEach((e) => { e.hidden = !!p.hparti; });
    document.querySelectorAll('[data-hint="r-mah"]').forEach((e) => { e.hidden = (p.secim || []).length === 1; });
  });
  const fk = (r, f) => (r[f] > 0 ? 'se-pos' : r[f] < 0 ? 'se-neg' : '');
  dash.draw('h-tbl', (tb) => SE.fill(tb, 'hedef', [
    { f: 'bolge' }, { f: 'kayitli', num: 1, fmt: SE.n }, { f: 'katilim', num: 1, fmt: SE.p }, { f: 'oy_kullanmayan', num: 1, fmt: SE.n }, { f: 'gecersiz_oran', num: 1, fmt: SE.p },
    { f: 'mv_oran', num: 1, fmt: SE.p }, { f: 'mv_fark', num: 1, fmt: SE.sg, cls: (r) => fk(r, 'mv_fark') }, { f: 'bb_oran', num: 1, fmt: SE.p }, { f: 'bb_fark', num: 1, fmt: SE.sg, cls: (r) => fk(r, 'bb_fark') }, { f: 'etiket' },
  ], { key: 'bolge', empty: P().hparti ? 'Seçili alanda veri yok.' : 'Yukarıdan bir parti seçin.', click: (r) => SE.setArea(r.bolge) }));

  // ---------- Seçilmeye en yakın ----------
  const ycols = [{ f: 'birim' }, { f: 'parti' }, { f: 'aday' }, { f: 'parti_sira', num: 1 }, { f: 'toplam', num: 1, fmt: SE.n }, { f: 'son_secilen', num: 1, fmt: SE.n }, { f: 'fark', num: 1, fmt: SE.n }];
  dash.draw('y-mv', (tb) => SE.fill(tb, 'yakin', ycols, { key: 'kod', limit: 100, filter: (r) => r.tur === 'Milletvekili' }));
  dash.draw('y-bmu', (tb) => SE.fill(tb, 'yakin', ycols, { key: 'kod', limit: 100, filter: (r) => r.tur === 'Meclis üyesi' }));

  // ---------- Alan raporu ----------
  dash.draw('r-mvaday', (tb) => SE.fill(tb, 'mv_aday_alan', [{ f: 'aday' }, { f: 'parti' }, { f: 'liste' }, { f: 'tercih', num: 1, fmt: SE.n }, { f: 'tercih_orani', num: 1, fmt: SE.p }], { key: 'kod', limit: 10 }));
  dash.draw('r-bmuaday', (tb) => SE.fill(tb, 'bmu_aday_alan', [{ f: 'belediye' }, { f: 'aday' }, { f: 'parti' }, { f: 'tercih', num: 1, fmt: SE.n }, { f: 'tercih_orani', num: 1, fmt: SE.p }], { key: 'kod', limit: 10 }));
  dash.draw('r-sec', (tb) => SE.fill(tb, 'secilen_alan', [{ f: 'tur' }, { f: 'birim' }, { f: 'parti' }, { f: 'aday' }, { f: 'oy', num: 1, fmt: SE.n }], { key: 'kod', limit: 60, filter: (r) => r.tur === 'Belediye başkanı' || r.tur === 'Muhtar' }));
})();
