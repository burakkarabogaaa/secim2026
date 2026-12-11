// 2022 ile kıyas sekmesi
(function () {
  const P = () => dash.params();
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sg = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + SE.pp(v));
  const sgn = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + SE.n(v));
  const K = () => { const d = dash.data('k22'); return d.status === 'ok' ? d.data : null; };

  dash.draw('k22-kapsam', (el) => {
    const k = K(); el.replaceChildren(); if (!k) return;
    const c = k.kapsam; const parts = [];
    parts.push(c.full ? 'Karşılaştırma seçili ilçelerin tamamı üzerinden yapılıyor (2022’de 763 sandığın hepsi).' : `Karşılaştırma ${SE.n(c.birim)} mahalle/köy birimi üzerinden yapılıyor; sandık numaraları iki seçimde farklı olduğu için en küçük ortak birim mahalle/köydür.`);
    if (c.genisletildi) parts.push('Seçiminizde mahallenin yalnız bir kısmı (ör. tek sandık) olduğundan, kıyas o mahallenin tamamı için yapıldı.');
    if (c.disarida.length) parts.push(`2022 karşılığı onaylanmadığı için dışarıda kalan: ${c.disarida.join(', ')}.`);
    el.textContent = parts.join(' ');
  });
  dash.draw('k22-kpi', (el) => {
    const k = K(); el.replaceChildren(); if (!k) { el.textContent = 'Yükleniyor…'; return; }
    const o = k.ozet;
    const card = (l, a, b, d, cls) => { const c = h('div', 'k22c'); c.append(h('span', 'k22c-l', l)); const r = h('div', 'k22c-r'); r.append(h('small', null, '2022'), h('b', null, a), h('i', null, '→'), h('small', null, '2026'), h('b', null, b)); c.append(r, h('em', 'k22c-d ' + (cls || ''), d)); return c; };
    el.append(
      card('Kayıtlı seçmen', SE.n(o.secmen22), SE.n(o.secmen26), `${sgn(o.secmen_fark)} kişi (${sg(o.secmen_oran)}%)`, o.secmen_fark >= 0 ? 'up' : 'down'),
      card('Katılım', SE.p(o.kat22), SE.p(o.kat26), `${sg(o.kat_fark)} puan`, o.kat_fark >= 0 ? 'up' : 'down'),
      card('Geçersiz oy', SE.p(o.gec22), SE.p(o.gec26), `${sg(o.gec26 != null && o.gec22 != null ? Math.round((o.gec26 - o.gec22) * 10) / 10 : null)} puan`, ''),
    );
  });
  dash.draw('k22-parti', (el) => {
    const k = K(); el.replaceChildren(); if (!k) return;
    const max = d3.max(k.partiler, (r) => Math.max(r.o22 || 0, r.o26 || 0)) || 1; const dmax = d3.max(k.partiler, (r) => Math.abs(r.fark || 0)) || 1;
    const t = h('table', 'kt'); const th = h('thead'); const tr = h('tr');
    for (const [l, c] of [['Parti', 'kh-first'], ['2022', 'kh'], ['2026', 'kh'], ['Değişim (puan)', 'kh']]) tr.append(h('th', c, l)); th.append(tr); t.append(th);
    const tb = h('tbody');
    k.partiler.forEach((r, i) => {
      const row = h('tr'); const l = h('th', 'kr-l'); const sw = h('i', 'sw'); sw.style.background = SE.color(r.parti, i); l.append(sw, h('span', null, r.parti)); row.append(l);
      for (const v of [r.o22, r.o26]) { const td = h('td', 'kc'); if (v == null) td.append(h('span', 'kc-na', 'aday yok')); else { const vv = h('div', 'kc-v'); vv.append(h('b', null, SE.p(v))); const bar = h('div', 'kc-bar'); const f = h('i'); f.style.width = (100 * v) / max + '%'; f.style.background = SE.color(r.parti, i); bar.append(f); td.append(vv, bar); } row.append(td); }
      const td = h('td', 'kc'); if (r.fark == null) td.append(h('span', 'kc-na', '—')); else { const dv = h('div', 'dv'); const neg = h('div', 'dv-n'), pos = h('div', 'dv-p'); const f = h('i'); f.style.width = (100 * Math.abs(r.fark)) / dmax + '%'; (r.fark < 0 ? neg : pos).append(f); dv.append(neg, pos); td.append(h('b', r.fark > 0 ? 'up' : r.fark < 0 ? 'down' : '', sg(r.fark)), dv); }
      row.append(td); tb.append(row);
    });
    t.append(tb); const w = h('div', 'kt-w'); w.append(t); el.append(w);
  });
  const ycls = (f) => (r) => (r[f] > 0 ? 'se-pos' : r[f] < 0 ? 'se-neg' : '');
  dash.draw('k22-mah', (tb) => {
    const d = dash.data('k22'); const rows = d.status === 'ok' ? d.data.mahalleler : [];
    const fake = { ...d, data: rows };
    SE.fill(tb, '__k22mah', [{ f: 'k' }, { f: 'secmen22', num: 1, fmt: SE.n }, { f: 'secmen26', num: 1, fmt: SE.n }, { f: 'secmen_oran', num: 1, fmt: sg, cls: ycls('secmen_oran') }, { f: 'kat22', num: 1, fmt: SE.p }, { f: 'kat26', num: 1, fmt: SE.p }, { f: 'birinci22' }, { f: 'birinci26', cls: (r) => (r.degisti ? 'se-top' : '') },
      ...['CTP', 'UBP', 'TDP', 'YDP', 'DP', 'HP'].map((x) => ({ f: 'd_' + x, num: 1, fmt: sg, cls: ycls('d_' + x) }))], { key: 'k', limit: 400, data: fake });
  });
  dash.draw('k22-aday', (tb) => SE.fill(tb, 'k22aday', [{ f: 'aday' }, { f: 'parti' }, { f: 'liste' }, { f: 'tercih22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'tercih26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }, { f: 'secildi26' }],
    { key: 'kod', click: (r) => dash.setParams({ k22aday: r.kod }), empty: 'Bu filtrede iki seçimde de aday olan yok.', rapor: { f: 'aday', kod: (r) => 'mv|' + r.kod } }));
  dash.draw('k22-detay-ad', (el) => {
    const p = P(); const a = (dash.data('k22aday').data || []).find((r) => r.kod === p.k22aday) || null;
    el.textContent = a ? `${a.aday} · ${a.parti}` : '—';
    document.querySelectorAll('[data-hint="k22-sec"]').forEach((e) => { e.hidden = !!p.k22aday; });
  });
  dash.draw('k22-detay', (tb) => SE.fill(tb, 'k22detay', [{ f: 'k' }, { f: 'tercih22', num: 1, fmt: SE.n }, { f: 'oran22', num: 1, fmt: SE.p }, { f: 'tercih26', num: 1, fmt: SE.n }, { f: 'oran26', num: 1, fmt: SE.p }, { f: 'fark', num: 1, fmt: sg, cls: ycls('fark') }], { key: 'k', empty: P().k22aday ? 'Seçili alanda veri yok.' : 'Yukarıdaki listeden bir aday seçin.' }));
  document.querySelectorAll('[data-k22-sira]').forEach((s) => s.addEventListener('change', () => dash.setParams({ k22sira: s.value })));
  document.querySelectorAll('[data-k22-parti]').forEach((s) => s.addEventListener('change', () => dash.setParams({ k22parti: s.value || null })));
  dash.onData(() => { const p = P(); document.querySelectorAll('[data-k22-sira]').forEach((s) => { if (document.activeElement !== s) s.value = p.k22sira || 'secmen26'; }); document.querySelectorAll('[data-k22-parti]').forEach((s) => { if (document.activeElement !== s) s.value = p.k22parti || ''; }); });
})();
