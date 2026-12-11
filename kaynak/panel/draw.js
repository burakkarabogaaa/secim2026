(function () {
  const enc = (s) => String(s).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
  const P = () => dash.params();

  // Fill a tbody from rows. cols: [{f, fmt?, num?, cls?(row)}]
  SE.fill = (tbody, src, cols, opt = {}) => {
    const d = opt.data || dash.data(src); const ncol = cols.length;
    const msg = (t) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = ncol; td.className = 'se-msg'; td.textContent = t; tr.append(td); tbody.replaceChildren(tr); };
    if (d.status === 'loading') return msg('Yükleniyor…');
    if (d.status === 'error') return msg('Bu tablo yüklenemedi.');
    if (d.status !== 'ok') return msg('—');
    let rows = d.data || [];
    if (opt.filter) rows = rows.filter(opt.filter);
    if (!rows.length) return msg(opt.empty || 'Seçili alanda veri yok.');
    const lim = opt.limit || 400; const shown = rows.slice(0, lim);
    tbody.replaceChildren(...shown.map((r) => {
      const tr = document.createElement('tr');
      if (opt.key) tr.dataset.key = enc(r[opt.key]);
      for (const c of cols) {
        const td = document.createElement('td'); const v = typeof c.f === 'function' ? c.f(r) : r[c.f];
        td.textContent = c.fmt ? c.fmt(v, r) : v == null || v === '' ? '—' : v;
        if (c.num) td.className = 'se-num';
        if (c.cls) { const k = c.cls(r); if (k) td.classList.add(k); }
        if (opt.rapor && opt.rapor.f === c.f && SE.raporBtn) { const kod = opt.rapor.kod(r); if (kod) td.append(SE.raporBtn(kod)); }
        tr.append(td);
      }
      if (opt.click) {
        tr.className = 'se-click'; tr.tabIndex = 0;
        tr.onclick = () => opt.click(r);
        tr.onkeydown = (e) => { if (e.key === 'Enter') opt.click(r); };
      }
      return tr;
    }));
    if (rows.length > lim) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = ncol; td.className = 'se-msg'; td.textContent = `İlk ${lim} satır gösteriliyor (toplam ${SE.n(rows.length)}). Daraltmak için yukarıdan alan seçin.`; tr.append(td); tbody.append(tr); }
  };

  SE.color = (p, i) => { const k = SE.PARTI.indexOf(p); const c = dash.colors; return c[(k < 0 ? (i ?? 0) + SE.PARTI.length : k) % c.length]; };

  // Horizontal bar chart with tooltip. rows: [{label, value, text, color, tip}]
  SE.bars = (el, rows, aria, empty) => {
    el.replaceChildren();
    if (!rows.length) { const p = document.createElement('p'); p.className = 'se-msg'; p.textContent = empty || 'Seçili alanda veri yok.'; el.append(p); return; }
    const W = Math.max(260, el.clientWidth || 600), rh = 28, lw = Math.min(190, W * 0.4), vw = 62;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.value) || 1]).range([0, Math.max(20, W - lw - vw - 6)]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rh + 4).attr('role', 'img').attr('aria-label', aria);
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * rh})`).attr('class', 'se-bar');
    const maxc = Math.floor((lw - 10) / 7);
    g.append('text').attr('x', lw - 8).attr('y', rh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').attr('class', 'se-blab').text((d) => (d.label.length > maxc ? d.label.slice(0, maxc - 1) + '…' : d.label));
    g.append('rect').attr('x', lw).attr('y', 5).attr('height', rh - 10).attr('rx', 3).attr('width', (d) => Math.max(2, x(d.value))).style('fill', (d) => d.color);
    g.append('text').attr('x', (d) => lw + Math.max(2, x(d.value)) + 6).attr('y', rh / 2).attr('dy', '0.35em').attr('class', 'se-bval').text((d) => d.text);
    g.append('rect').attr('x', 0).attr('y', 0).attr('width', W).attr('height', rh).style('fill', 'transparent');
    const tip = document.createElement('div'); tip.className = 'se-tip'; tip.hidden = true; el.append(tip);
    g.on('pointermove', (ev, d) => {
      tip.hidden = false; tip.textContent = d.tip; const r = el.getBoundingClientRect();
      let lx = ev.clientX - r.left + 14; const tw = tip.offsetWidth; if (lx + tw > r.width) lx = Math.max(0, ev.clientX - r.left - tw - 14);
      tip.style.left = lx + 'px'; tip.style.top = ev.clientY - r.top + 12 + 'px';
    }).on('pointerleave', () => { tip.hidden = true; });
  };

  const goKarne = (tur, kod) => { dash.setParams({ krtur: tur, kraday: kod }); SE.tab('karne'); };
  const setArea = (bolge) => dash.setParams({ secim: ['mahalle:' + bolge] });
  const setBel = (bel) => dash.setParams({ secim: ['belediye:' + bel] });
  SE.goKarne = goKarne; SE.setArea = setArea; SE.setBel = setBel;
  const hint = (name, show) => document.querySelectorAll(`[data-hint="${name}"]`).forEach((e) => { e.hidden = !show; });
  const one = (src, f, fmt) => (el) => { const d = dash.data(src); if (d.status === 'ok' && d.data && d.data[0]) el.textContent = fmt(d.data[0][f]); else el.textContent = '—'; if (d.status !== 'loading') el.classList.remove('dash-skeleton'); };

  // ---------- Tabs ----------
  SE.tab = (id) => {
    document.querySelectorAll('.se-sec').forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('.se-tab').forEach((b) => { b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'); });
    dash.setLink(id);
  };
  document.querySelectorAll('.se-tab').forEach((b) => b.addEventListener('click', () => SE.tab(b.dataset.tab)));
  const start = (location.hash || '').slice(1);
  if (start && document.getElementById(start)?.classList.contains('se-sec')) SE.tab(start);
  let printState = null;
  window.addEventListener('beforeprint', () => { if (printState) return; const r = document.getElementById('rapor'); if (r && !r.hidden) return; printState = [...document.querySelectorAll('.se-sec')].map((s) => s.hidden); document.querySelectorAll('.se-sec').forEach((s) => { s.hidden = false; }); });
  window.addEventListener('afterprint', () => { if (!printState) return; document.querySelectorAll('.se-sec').forEach((s, i) => { s.hidden = printState[i]; }); printState = null; });

  // ---------- Filters ----------
  document.querySelectorAll('[data-se-reset]').forEach((b) => b.addEventListener('click', () => dash.setParams({ secim: [] })));
  // ---------- KPIs & headline ----------
  const KF = { sandik: SE.n, mahalle: SE.n, kayitli: SE.n, oy_kullanan: SE.n, katilim: SE.p, gecersiz: SE.n, gecersiz_oran: SE.p };
  dash.draw('k', (el) => one('alan', el.dataset.field, KF[el.dataset.field])(el));
  dash.draw('tk-alan', (el) => one('alan', 'alan', (v) => v)(el));
  dash.draw('tk-katilim', one('alan', 'katilim', SE.p));
  dash.draw('tk-parti', one('mv_parti_alan', 'parti', (v) => v));
  dash.draw('tk-oran', one('mv_parti_alan', 'oran', SE.p));

  // ---------- Milletvekilliği ----------
  dash.draw('mv-bar', (el) => {
    const d = dash.data('mv_parti_alan'); if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Grafik yüklenemedi.' : '—'; return; }
    SE.bars(el, d.data.map((r, i) => ({ label: r.parti, value: r.oran || 0, text: SE.p(r.oran), color: SE.color(r.parti, i), tip: r.parti === 'BAĞIMSIZ' ? `Bağımsızlar: ${SE.n(r.oy)} oy, ${SE.p(r.oran)}` : `${r.parti}: ${SE.n(r.pusula)} mühürlü pusula · ${SE.p(r.oran)}` })), 'Milletvekilliği seçiminde partilerin seçili alandaki oy oranları');
  });
  dash.draw('mv-ptbl', (tb) => SE.fill(tb, 'mv_parti_alan', [{ f: 'parti' }, { f: 'pusula', num: 1, fmt: SE.n }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }], { key: 'parti' }));
  dash.draw('mv-mah', (tb) => SE.fill(tb, 'mv_mahalle', [
    { f: 'bolge' }, { f: 'sandik', num: 1, fmt: SE.n }, { f: 'kayitli', num: 1, fmt: SE.n }, { f: 'katilim', num: 1, fmt: SE.p },
    ...SE.MVCOL.map(([k, c]) => ({ f: c, num: 1, fmt: SE.p, cls: (r) => (r.birinci === k ? 'se-top' : '') })), { f: 'birinci' },
  ], { key: 'bolge', click: (r) => setArea(r.bolge) }));
  dash.draw('mv-aday', (tb) => SE.fill(tb, 'mv_aday_alan', [{ f: 'aday' }, { f: 'parti' }, { f: 'liste' }, { f: 'tercih', num: 1, fmt: SE.n }, { f: 'tercih_orani', num: 1, fmt: SE.p }, { f: 'toplam', num: 1, fmt: SE.n }, { f: 'secildi' }], { key: 'kod', click: (r) => goKarne('mv', r.kod), rapor: { f: 'aday', kod: (r) => 'mv|' + r.kod } }));
  dash.draw('mv-sec', (tb) => SE.fill(tb, 'secilen_alan', [{ f: 'birim' }, { f: 'parti' }, { f: 'aday' }, { f: 'oy', num: 1, fmt: SE.n }], { key: 'kod', filter: (r) => r.tur === 'Milletvekili' }));

  // ---------- Belediye başkanlığı ----------
  dash.draw('bb-bel', (tb) => SE.fill(tb, 'bb_belediye', [{ f: 'belediye' }, { f: 'kazanan' }, { f: 'parti' }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }, { f: 'ikinci' }, { f: 'fark', num: 1, fmt: SE.pp }, { f: 'katilim', num: 1, fmt: SE.p }], { key: 'belediye', click: (r) => setBel(r.belediye) }));
  dash.draw('bb-bar', (el) => {
    const d = dash.data('bb_alan'); const bels = d.status === 'ok' ? [...new Set(d.data.map((r) => r.belediye))] : [];
    const one = bels.length === 1; hint('bb-bel', false);
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    SE.bars(el, d.data.slice().sort((a, b) => SE.trs(a.belediye, b.belediye) || b.oy - a.oy).map((r, i) => ({ label: one ? r.aday : `${r.aday} · ${r.belediye}`, value: r.oran || 0, text: SE.p(r.oran), color: SE.color(r.parti, i), tip: `${r.aday} (${r.parti}): ${SE.n(r.oy)} oy · ${SE.p(r.oran)}` })), 'Belediye başkanı adaylarının seçili alandaki oy oranları', 'Bu belediyede başkanlık sonucu yok.');
  });
  dash.draw('bb-mah', (tb) => SE.fill(tb, 'bb_mahalle', [{ f: 'bolge' }, { f: 'onde' }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }, { f: 'ikinci' }, { f: 'fark', num: 1, fmt: SE.pp }], { key: 'bolge', click: (r) => setArea(r.bolge) }));

  // ---------- Belediye meclisi ----------
  dash.draw('bmu-bar', (el) => {
    const d = dash.data('bmu_parti_alan'); if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'Grafik yüklenemedi.' : '—'; return; }
    SE.bars(el, d.data.map((r, i) => ({ label: r.parti, value: r.oran || 0, text: SE.p(r.oran), color: SE.color(r.parti, i), tip: r.parti === 'BAĞIMSIZ' ? `Bağımsızlar: ${SE.n(r.oy)} oy` : `${r.parti}: ${SE.n(r.pusula)} mühürlü pusula · ${SE.p(r.oran)}` })), 'Belediye meclisi seçiminde partilerin seçili alandaki oy oranları');
  });
  dash.draw('bmu-aday', (tb) => SE.fill(tb, 'bmu_aday_alan', [{ f: 'belediye' }, { f: 'aday' }, { f: 'parti' }, { f: 'tercih', num: 1, fmt: SE.n }, { f: 'tercih_orani', num: 1, fmt: SE.p }, { f: 'toplam', num: 1, fmt: SE.n }, { f: 'secildi' }], { key: 'kod', limit: 300, click: (r) => goKarne('bmu', r.kod), rapor: { f: 'aday', kod: (r) => 'bmu|' + r.kod } }));
  dash.draw('bmu-sec', (tb) => SE.fill(tb, 'secilen_alan', [{ f: 'birim' }, { f: 'parti' }, { f: 'aday' }, { f: 'oy', num: 1, fmt: SE.n }], { key: 'kod', filter: (r) => r.tur === 'Belediye meclis üyesi' }));

  // ---------- Muhtarlık / İhtiyar heyeti ----------
  dash.draw('mu-tbl', (tb) => SE.fill(tb, 'muhtar_alan', [{ f: 'muhtarlik' }, { f: 'onde' }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }, { f: 'ikinci' }, { f: 'fark', num: 1, fmt: SE.pp }, { f: 'aday_sayisi', num: 1, fmt: SE.n }], { key: 'muhtarlik', click: (r) => r.bolge && setArea(r.bolge) }));
  dash.draw('mu-aday', (tb) => SE.fill(tb, 'muhtar_aday', [{ f: 'muhtarlik' }, { f: 'sira', num: 1 }, { f: 'aday' }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }], { key: 'kod', limit: 300, click: (r) => goKarne('muhtar', r.kod), rapor: { f: 'aday', kod: (r) => 'muhtar|' + r.kod } }));
  dash.draw('ih-tbl', (tb) => SE.fill(tb, 'ih_alan', [{ f: 'muhtarlik' }, { f: 'sira', num: 1 }, { f: 'aday' }, { f: 'oy', num: 1, fmt: SE.n }], { key: 'kod', limit: 300, click: (r) => goKarne('ih', r.kod), rapor: { f: 'aday', kod: (r) => 'ih|' + r.kod } }));

  // ---------- Aday karnesi ----------
  document.querySelectorAll('[data-se-krtur]').forEach((s) => s.addEventListener('change', () => dash.setParams({ krtur: s.value, kraday: null })));
  document.querySelectorAll('[data-se-krgrup]').forEach((s) => s.addEventListener('change', () => dash.setParams({ krgrup: s.value })));
  document.querySelectorAll('[data-se-mvsira]').forEach((s) => s.addEventListener('change', () => dash.setParams({ mvsira: s.value })));
  document.querySelectorAll('[data-se-mvparti]').forEach((s) => s.addEventListener('change', () => dash.setParams({ mvparti: s.value || null })));
  dash.onData(() => {
    const p = P();
    const set = (attr, v) => document.querySelectorAll(`[${attr}]`).forEach((s) => { if (document.activeElement !== s) s.value = v; });
    set('data-se-krtur', p.krtur || 'mv'); set('data-se-krgrup', p.krgrup || 'bolge'); set('data-se-mvsira', p.mvsira || 'kayitli'); set('data-se-mvparti', p.mvparti || '');
    const tur = p.krtur || 'mv';
    document.querySelectorAll('[data-krnot]').forEach((e) => { e.hidden = e.dataset.krnot !== (tur === 'mv' || tur === 'bmu' ? 'tercih' : 'oy'); });
    hint('kr-sec', !p.kraday);
    hint('mu-mah', !(p.secim || []).length);
  });
  dash.draw('kr-aday', (sel) => {
    const d = dash.data('karne_secenek'); const p = P(); const v = d.status === 'ok' ? d.data : [];
    sel.replaceChildren(new Option(d.status === 'loading' ? 'Yükleniyor…' : 'Aday seçin', ''), ...v.map((r) => new Option(r.etiket, r.kod)));
    sel.value = p.kraday || '';
    sel.onchange = () => dash.setParams({ kraday: sel.value || null });
  });
  const KR = { oy: SE.n, tercih: SE.n, taban: SE.n, oran: SE.p, en_iyi: (v) => v, en_zayif: (v) => v, birim_sayisi: SE.n };
  dash.draw('kr', (el) => one('karne_ozet', el.dataset.field, KR[el.dataset.field])(el));
  dash.draw('kr-tbl', (tb) => SE.fill(tb, 'karne', [{ f: 'birim' }, { f: 'sandik', num: 1, fmt: SE.n }, { f: 'oy', num: 1, fmt: SE.n }, { f: 'tercih', num: 1, fmt: SE.n }, { f: 'taban', num: 1, fmt: SE.n }, { f: 'oran', num: 1, fmt: SE.p }], { key: 'birim', empty: P().kraday ? 'Bu aday seçili alanda pusulada yok.' : 'Yukarıdan bir aday seçin.' }));

  // ---------- Notlar ----------
  dash.draw('uy-tbl', (tb) => SE.fill(tb, 'uyarilar', [{ f: 'sid' }, { f: 'bolge' }, { f: 'kayitli', num: 1, fmt: SE.n }, { f: 'mv_oy_kullanan', num: 1, fmt: SE.n }, { f: 'katilim', num: 1, fmt: SE.p }], { key: 'sid', empty: 'Yok.' }));
  dash.draw('bbe-tbl', (tb) => SE.fill(tb, 'bb_eksik', [{ f: 'belediye' }, { f: 'sandik', num: 1, fmt: SE.n }], { key: 'belediye', empty: 'Yok.' }));
})();
