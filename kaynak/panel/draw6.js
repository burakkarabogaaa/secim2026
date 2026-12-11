// 2022 yerel seçim kıyası (2022 ile kıyas sekmesi, alt bölüm)
(function () {
  const P = () => dash.params();
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sg = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + SE.pp(v));
  const ycls = (f) => (r) => (r[f] > 0 ? 'se-pos' : r[f] < 0 ? 'se-neg' : '');
  dash.draw('y22-kapsam', (el) => {
    const d = dash.data('y22bmu'); el.replaceChildren(); if (d.status !== 'ok') return; const c = d.data.kapsam; const parts = [];
    parts.push(c.full ? `Karşılaştırma seçili alandaki ${c.bels.length} belediyenin tamamı üzerinden yapılıyor; belediye toplamları resmi sonuçlardır.` : `Karşılaştırma ${SE.n(c.birim)} mahalle/köy birimi üzerinden yapılıyor; sandık numaraları iki seçimde farklı olduğu için en küçük ortak birim mahalle/köydür.`);
    if (c.genisletildi) parts.push('Seçiminizde mahallenin yalnız bir kısmı olduğundan, kıyas o mahallenin tamamı için yapıldı.');
    if (c.disarida.length) parts.push(`2022 karşılığı olmadığı için dışarıda kalan: ${c.disarida.join(', ')}.`);
    parts.push('Mahalle kıyasına alınmayan 2022 sandıkları: Lapta’da mahalle adı boş 1, İplikpazarı 1, Cevizli 3, Kuruova 1, Taşlıca 1.');
    el.textContent = parts.join(' ');
  });
  dash.draw('y22-bel', (tb) => SE.fill(tb, 'y22bel', [{ f: 'belediye' }, { f: (r) => `${r.kazanan22} (${r.parti22})` }, { f: 'oran22', num: 1, fmt: SE.p }, { f: (r) => (r.parti26 ? `${r.kazanan26} (${r.parti26})` : r.kazanan26), cls: (r) => (r.partiDegisti ? 'se-top' : '') }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'kat22', num: 1, fmt: SE.p }, { f: 'kat26', num: 1, fmt: SE.p }, { f: 'kat_fark', num: 1, fmt: sg, cls: ycls('kat_fark') }], { key: 'belediye', empty: 'Seçili alanda belediye yok.' }));
  dash.draw('y22-mah', (tb) => SE.fill(tb, 'y22mah', [{ f: 'k' }, { f: 'secmen22', num: 1, fmt: SE.n }, { f: 'secmen26', num: 1, fmt: SE.n }, { f: 'kat22', num: 1, fmt: SE.p }, { f: 'kat26', num: 1, fmt: SE.p }, { f: 'birinci22' }, { f: 'birinci26', cls: (r) => (r.degisti ? 'se-top' : '') }, ...['CTP', 'UBP', 'TDP', 'DP', 'BAĞIMSIZ'].map((x) => ({ f: 'd_' + x, num: 1, fmt: sg, cls: ycls('d_' + x) }))], { key: 'k', limit: 400, empty: 'Seçili alanda karşılaştırılabilir mahalle yok.' }));
  dash.draw('y22-bbaday', (tb) => SE.fill(tb, 'y22bbaday', [{ f: 'aday' }, { f: 'belediye' }, { f: 'parti' }, { f: 'oy22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'sonuc22' }, { f: 'oy26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'sonuc26' }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }],
    { key: 'kod', click: (r) => dash.setParams({ y22bb: r.kod }), empty: 'Seçili alanda iki seçimde de başkan adayı olan yok.', rapor: { f: 'aday', kod: (r) => 'bb|' + r.kod } }));
  dash.draw('y22-bbdetay-ad', (el) => { const p = P(); const a = (dash.data('y22bbaday').data || []).find((r) => r.kod === p.y22bb); el.textContent = a ? `${a.aday} · ${a.belediye}` : '—'; document.querySelectorAll('[data-hint="y22bb-sec"]').forEach((e) => { e.hidden = !!a; }); });
  dash.draw('y22-bbdetay', (tb) => SE.fill(tb, 'y22bbdetay', [{ f: 'k' }, { f: 'oy22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'oy26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }], { key: 'k', empty: P().y22bb ? 'Seçili alanda veri yok.' : 'Yukarıdaki listeden bir aday seçin.' }));
  dash.draw('y22-bmuparti', (el) => {
    const d = dash.data('y22bmu'); el.replaceChildren(); if (d.status !== 'ok') return; const rows = d.data.partiler;
    const max = d3.max(rows, (r) => Math.max(r.o22 || 0, r.o26 || 0)) || 1; const dmax = d3.max(rows, (r) => Math.abs(r.fark || 0)) || 1;
    const t = h('table', 'kt'); const th = h('thead'); const tr = h('tr'); for (const [l, c] of [['Parti', 'kh-first'], ['2022', 'kh'], ['2026', 'kh'], ['Değişim (puan)', 'kh']]) tr.append(h('th', c, l)); th.append(tr); t.append(th);
    const tb = h('tbody');
    rows.forEach((r, i) => {
      const row = h('tr'); const l = h('th', 'kr-l'); const sw = h('i', 'sw'); sw.style.background = SE.color(r.parti, i); l.append(sw, h('span', null, r.parti)); row.append(l);
      for (const v of [r.o22, r.o26]) { const td = h('td', 'kc'); if (v == null) td.append(h('span', 'kc-na', 'aday yok')); else { const vv = h('div', 'kc-v'); vv.append(h('b', null, SE.p(v))); const bar = h('div', 'kc-bar'); const f = h('i'); f.style.width = (100 * v) / max + '%'; f.style.background = SE.color(r.parti, i); bar.append(f); td.append(vv, bar); } row.append(td); }
      const td = h('td', 'kc'); if (r.fark == null) td.append(h('span', 'kc-na', '—')); else { const dv = h('div', 'dv'); const neg = h('div', 'dv-n'), pos = h('div', 'dv-p'); const f = h('i'); f.style.width = (100 * Math.abs(r.fark)) / dmax + '%'; (r.fark < 0 ? neg : pos).append(f); dv.append(neg, pos); td.append(h('b', r.fark > 0 ? 'up' : r.fark < 0 ? 'down' : '', sg(r.fark)), dv); }
      row.append(td); tb.append(row);
    });
    t.append(tb); const w = h('div', 'kt-w'); w.append(t); el.append(w);
  });
  dash.draw('y22-bmumah', (tb) => { const d = dash.data('y22bmu'); SE.fill(tb, '__y22bmumah', [{ f: 'k' }, { f: 'birinci22' }, { f: 'birinci26', cls: (r) => (r.degisti ? 'se-top' : '') }, ...['CTP', 'UBP', 'TDP', 'YDP', 'DP', 'HP'].map((x) => ({ f: 'd_' + x, num: 1, fmt: sg, cls: ycls('d_' + x) }))], { key: 'k', limit: 400, data: { ...d, data: d.status === 'ok' ? d.data.mahalleler : [] }, empty: 'Seçili alanda karşılaştırılabilir mahalle yok.' }); });
  dash.draw('y22-bmuaday', (tb) => SE.fill(tb, 'y22bmuaday', [{ f: 'aday' }, { f: 'belediye' }, { f: 'parti' }, { f: 'tercih22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'tercih26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }, { f: 'secildi26' }],
    { key: 'kod', limit: 300, click: (r) => dash.setParams({ y22bmu: r.kod }), empty: 'Bu filtrede iki seçimde de meclis adayı olan yok.', rapor: { f: 'aday', kod: (r) => 'bmu|' + r.kod } }));
  dash.draw('y22-bmudetay-ad', (el) => { const p = P(); const a = (dash.data('y22bmuaday').data || []).find((r) => r.kod === p.y22bmu); el.textContent = a ? `${a.aday} · ${a.belediye} · ${a.parti}` : '—'; document.querySelectorAll('[data-hint="y22bmu-sec"]').forEach((e) => { e.hidden = !!a; }); });
  dash.draw('y22-bmudetay', (tb) => SE.fill(tb, 'y22bmudetay', [{ f: 'k' }, { f: 'tercih22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'tercih26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }], { key: 'k', empty: P().y22bmu ? 'Seçili alanda veri yok.' : 'Yukarıdaki listeden bir aday seçin.' }));
  document.querySelectorAll('[data-y22-sira]').forEach((s) => s.addEventListener('change', () => dash.setParams({ y22sira: s.value })));
  document.querySelectorAll('[data-y22-parti]').forEach((s) => s.addEventListener('change', () => dash.setParams({ y22parti: s.value || null })));
  dash.onData(() => { const p = P(); document.querySelectorAll('[data-y22-sira]').forEach((s) => { if (document.activeElement !== s) s.value = p.y22sira || 'secmen26'; }); document.querySelectorAll('[data-y22-parti]').forEach((s) => { if (document.activeElement !== s) s.value = p.y22parti || ''; }); });
})();
