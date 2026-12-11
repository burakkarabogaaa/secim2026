// Çoklu alan seçimi, alan kıyası ve aday kıyaslama ekranları
(function () {
  const P = () => dash.params();
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  SE.COLC = ['#5b9dff', '#ffb547', '#34d1b0', '#ff6b8b', '#b28dff', '#e8e05c', '#5fd0ff', '#ff9a62', '#9be36b', '#f57fd8'];
  const colColor = (i, c) => (c && c.toplam ? '#ffffff' : SE.COLC[i % SE.COLC.length]);

  // ---------- Çoklu alan seçici ----------
  const ctx = { ilce: '', bel: '', mah: '' };
  dash.draw('secim', (el) => {
    const d = dash.data('sandiklar'); el.replaceChildren(); if (d.status !== 'ok') { el.textContent = 'Yükleniyor…'; return; }
    const S = d.data; const us = P().secim || [];
    const chips = h('div', 'sel-chips');
    if (!us.length) chips.append(h('span', 'sel-empty', 'Tüm ülke gösteriliyor. Kıyaslamak için aşağıdan ya da aramadan alan ekleyin.'));
    us.forEach((u, i) => {
      const c = h('span', 'sel-chip'); const dot = h('i', 'sel-dot'); dot.style.background = colColor(i);
      const t = h('span', 'sel-ct', SE.unitType(u)); const l = h('span', 'sel-cl', SE.unitLabel(u));
      const x = h('button', 'sel-x', '×'); x.type = 'button'; x.setAttribute('aria-label', SE.unitLabel(u) + ' seçimini kaldır'); x.onclick = () => SE.toggleUnit(u);
      c.append(dot, t, l, x); chips.append(c);
    });
    if (us.length) { const clr = h('button', 'sel-clear', 'Temizle'); clr.type = 'button'; clr.onclick = () => dash.setParams({ secim: [] }); chips.append(clr); }
    const add = h('div', 'sel-add');
    const mk = (label, opts, val, onPick, unit) => {
      const w = h('div', 'sel-f'); const lab = h('label', 'sel-fl', label); const row = h('div', 'sel-fr');
      const s = h('select', 'sel-s'); s.setAttribute('aria-label', label);
      s.append(new Option(opts.length ? 'Seçin…' : '—', ''), ...opts.map(([v, t]) => new Option(t, v))); s.value = val;
      s.onchange = () => onPick(s.value);
      const b = h('button', 'sel-add-b', '+ Ekle'); b.type = 'button'; b.disabled = !val; b.onclick = () => { if (val && !us.includes(unit(val))) SE.toggleUnit(unit(val)); };
      row.append(s, b); w.append(lab, row); return w;
    };
    const ilceler = [...new Set(S.map((x) => x.ilce))].sort(SE.trs);
    const bels = [...new Set(S.filter((x) => !ctx.ilce || x.ilce === ctx.ilce).map((x) => x.belediye))].sort(SE.trs);
    if (ctx.bel && !bels.includes(ctx.bel)) ctx.bel = '';
    const mahs = [...new Set(S.filter((x) => (!ctx.ilce || x.ilce === ctx.ilce) && (!ctx.bel || x.belediye === ctx.bel)).map(SE.bolge))].sort(SE.trs);
    if (ctx.mah && !mahs.includes(ctx.mah)) ctx.mah = '';
    const sands = S.filter((x) => (!ctx.ilce || x.ilce === ctx.ilce) && (!ctx.bel || x.belediye === ctx.bel) && (!ctx.mah || SE.bolge(x) === ctx.mah));
    const redraw = () => dash.draw('secim');
    add.append(
      mk('İlçe', ilceler.map((x) => [x, x]), ctx.ilce, (v) => { ctx.ilce = v; ctx.bel = ''; ctx.mah = ''; redraw(); }, (v) => 'ilce:' + v),
      mk('Belediye', bels.map((x) => [x, x]), ctx.bel, (v) => { ctx.bel = v; ctx.mah = ''; redraw(); }, (v) => 'belediye:' + v),
      mk('Mahalle / köy', mahs.map((x) => [x, ctx.bel ? x.split(' / ')[1] : x]), ctx.mah, (v) => { ctx.mah = v; redraw(); }, (v) => 'mahalle:' + v),
      mk('Sandık', (sands.length > 400 ? [] : sands).map((x) => [x.sid, `${x.ilce} ${x.sandik}. sandık — ${x.mahalle}`]), '', (v) => { if (v) SE.toggleUnit('sandik:' + v); }, (v) => 'sandik:' + v),
    );
    if (sands.length > 400) add.lastChild.querySelector('select').options[0].text = 'Önce ilçe, belediye ya da mahalle seçin';
    el.append(chips, add);
  });

  // ---------- Alan kıyası ----------
  const cellBar = (oran, max, color, sub, lead) => {
    const td = h('td', 'kc' + (lead ? ' lead' : ''));
    if (oran == null) { td.append(h('span', 'kc-na', '—')); return td; }
    const bar = h('div', 'kc-bar'); const fill = h('i'); fill.style.width = Math.max(2, (100 * oran) / (max || 1)) + '%'; fill.style.background = color; bar.append(fill);
    const v = h('div', 'kc-v'); v.append(h('b', null, SE.p(oran))); if (sub) v.append(h('small', null, sub));
    td.append(v, bar); return td;
  };
  const tableHead = (cols, first) => {
    const thead = h('thead'); const tr = h('tr'); tr.append(h('th', 'kh-first', first));
    cols.forEach((c, i) => { const th = h('th', 'kh' + (c.toplam ? ' kh-top' : '')); const dot = h('i', 'sel-dot'); dot.style.background = colColor(i, c); const l = h('div', 'kh-l'); l.append(dot, h('span', null, c.label)); th.append(l, h('div', 'kh-t', c.tip)); tr.append(th); });
    thead.append(tr); return thead;
  };
  const block = (title, sub) => { const sec = h('section', 'kb'); const hd = h('div', 'kb-h'); hd.append(h('h3', null, title)); if (sub) hd.append(h('p', null, sub)); sec.append(hd); return sec; };
  const partyTable = (cols, key, note) => {
    const partiler = [...new Set(cols.flatMap((c) => [...c[key].keys()]))];
    const ref = cols[cols.length - 1][key]; partiler.sort((a, b) => (ref.get(b)?.oy || 0) - (ref.get(a)?.oy || 0));
    const max = d3.max(cols.flatMap((c) => [...c[key].values()].map((v) => v.oran))) || 1;
    const leaders = cols.map((c) => { let b = null; for (const [p, v] of c[key]) if (!b || v.oy > c[key].get(b).oy) b = p; return b; });
    const t = h('table', 'kt'); t.append(tableHead(cols, 'Parti')); const tb = h('tbody');
    for (const p of partiler) {
      const tr = h('tr'); const th = h('th', 'kr-l'); const sw = h('i', 'sw'); sw.style.background = SE.color(p); th.append(sw, h('span', null, p)); tr.append(th);
      cols.forEach((c, i) => { const v = c[key].get(p); tr.append(cellBar(v ? v.oran : null, max, SE.color(p), v ? (p === 'BAĞIMSIZ' ? SE.n(v.oy) + ' oy' : SE.n(v.pusula) + ' pusula') : '', leaders[i] === p)); });
      tb.append(tr);
    }
    t.append(tb); const w = h('div', 'kt-w'); w.append(t); return w;
  };
  const raceTable = (cols, key, groupOf, nameOf, partyOf, addKod, limit, emptyMsg) => {
    const groups = new Map();
    for (const c of cols) for (const [k, v] of c[key]) { const g = groupOf(v); if (!groups.has(g)) groups.set(g, new Map()); const m = groups.get(g); m.set(k, (m.get(k) || 0) + v.oy); }
    let gl = [...groups].map(([g, m]) => [g, [...m].sort((a, b) => b[1] - a[1]), d3.sum([...m.values()])]).sort((a, b) => b[2] - a[2]);
    const totalGroups = gl.length; if (limit && gl.length > limit) gl = gl.slice(0, limit);
    if (!gl.length) { const p = h('p', 'kb-empty', emptyMsg); return p; }
    const t = h('table', 'kt'); t.append(tableHead(cols, 'Aday')); const tb = h('tbody');
    for (const [g, cands] of gl) {
      const gr = h('tr', 'kg'); const gth = h('th', null, g); gth.colSpan = cols.length + 1; gr.append(gth); tb.append(gr);
      const leaders = cols.map((c) => { let best = null; for (const [k] of cands) { const v = c[key].get(k); if (v && (!best || v.oy > best.oy)) best = { k, oy: v.oy }; } return best?.k; });
      for (const [k] of cands) {
        const any = cols.map((c) => c[key].get(k)).find(Boolean); const tr = h('tr');
        const th = h('th', 'kr-l'); const pt = partyOf(any); const sw = h('i', 'sw'); sw.style.background = pt ? SE.color(pt) : '#7d8799'; th.append(sw, h('span', null, nameOf(any)));
        if (pt) th.append(h('em', 'kr-p', pt));
        const ab = h('button', 'kr-add', '+'); ab.type = 'button'; ab.title = 'Aday kıyaslamaya ekle'; ab.setAttribute('aria-label', nameOf(any) + ' adayını kıyaslamaya ekle'); ab.onclick = () => { SE.addAday(addKod(any)); SE.tab('akiyas'); };
        th.append(ab); if (SE.raporBtn) th.append(SE.raporBtn(addKod(any))); tr.append(th);
        cols.forEach((c, i) => { const v = c[key].get(k); tr.append(cellBar(v ? v.oran : null, 100, pt ? SE.color(pt) : '#8b97ad', v ? SE.n(v.oy) + ' oy' : '', leaders[i] === k)); });
        tb.append(tr);
      }
    }
    t.append(tb); const w = h('div', 'kt-w'); w.append(t);
    if (limit && totalGroups > limit) w.append(h('p', 'kb-note', `En çok oy kullanılan ${limit} yarış gösteriliyor (toplam ${totalGroups}). Ayrıntı için daha küçük bir alan seçin.`));
    return w;
  };
  dash.draw('kiyas-view', (el) => {
    const d = dash.data('kiyas'); el.replaceChildren();
    if (d.status !== 'ok') { el.append(h('p', 'kb-empty', d.status === 'error' ? 'Kıyas hesaplanamadı.' : 'Yükleniyor…')); return; }
    const cols = d.data;
    // Genel
    const g = block('Genel tablo', 'Milletvekilliği seçimine göre seçmen ve katılım.');
    const gt = h('table', 'kt'); gt.append(tableHead(cols, '')); const gb = h('tbody');
    const rows = [['Sandık', 'sandik', SE.n], ['Mahalle / köy', 'mahalle', SE.n], ['Kayıtlı seçmen', 'kayitli', SE.n], ['Oy kullanan', 'oy_kullanan', SE.n], ['Katılım', 'katilim', SE.p], ['Oy kullanmayan', 'oy_kullanmayan', SE.n], ['Geçersiz oy', 'gecersiz_oran', SE.p]];
    for (const [lab, f, fmt] of rows) { const tr = h('tr'); tr.append(h('th', 'kr-l', lab)); cols.forEach((c) => { const td = h('td', 'kc kc-num'); td.append(h('b', null, fmt(c.genel[f]))); tr.append(td); }); gb.append(tr); }
    gt.append(gb); const gw = h('div', 'kt-w'); gw.append(gt); g.append(gw);
    const mv = block('Milletvekilliği', 'Partilerin oy oranı (Yüksek Mahkeme hesabı). Altta partiye mühür basılan pusula sayısı. Her sütunda birinci parti vurgulu.'); mv.append(partyTable(cols, 'mv'));
    const bb = block('Belediye başkanlığı', 'Adayların oy oranı, belediyesinin bu alandaki geçerli oyuna göre. + ile adayı kıyaslamaya ekleyin.');
    bb.append(raceTable(cols, 'bb', (v) => v.belediye + ' Belediyesi', (v) => v.aday, (v) => v.parti, (v) => `bb|${v.belediye} | ${v.aday}`, 0, 'Seçili alanda belediye başkanlığı sonucu yok.'));
    const bmu = block('Belediye meclisi', 'Partilerin meclis oy oranı. Birden fazla belediye içeren sütunlarda oran meclis büyüklüğüne göre ağırlıklıdır.'); bmu.append(partyTable(cols, 'bmu'));
    const mu = block('Muhtarlık', 'Adayların oy oranı, muhtarlıktaki geçerli oya göre. + ile adayı kıyaslamaya ekleyin.');
    mu.append(raceTable(cols, 'mu', (v) => v.cevre, (v) => v.aday, () => null, (v) => `muhtar|${v.cevre} | ${v.aday}`, 25, 'Seçili alanda muhtarlık sonucu yok.'));
    el.append(g, mv, bb, bmu, mu);
  });

  // ---------- Aday kıyaslama ----------
  const akInput = () => document.querySelector('[data-ak-ara]');
  let akT = null;
  document.querySelectorAll('[data-ak-ara]').forEach((i) => { i.addEventListener('input', () => { clearTimeout(akT); akT = setTimeout(() => dash.draw('ak-ara'), 150); }); i.addEventListener('keydown', (e) => { if (e.key === 'Escape') { i.value = ''; dash.draw('ak-ara'); } }); });
  dash.draw('ak-ara', (ul) => {
    ul.replaceChildren(); const q = SE.norm((akInput()?.value || '').trim()); if (q.length < 2) return;
    const d = dash.data('arama_dizin'); if (d.status !== 'ok') { ul.append(h('li', 'se-rmsg', 'Yükleniyor…')); return; }
    const terms = q.split(/\s+/); const have = new Set(P().kiyasAday || []);
    const hits = d.data.filter((r) => r.krtur && terms.every((t) => r.ara.includes(t))).sort((a, b) => SE.trs(a.etiket, b.etiket));
    if (!hits.length) { ul.append(h('li', 'se-rmsg', 'Aday bulunamadı.')); return; }
    for (const r of hits.slice(0, 20)) {
      const li = h('li', 'se-rit'); li.tabIndex = 0; const tx = h('div', 'se-rtxt'); tx.append(h('span', 'se-rname', r.etiket), h('span', 'se-rsub', `${r.tur} · ${r.alt}`)); li.append(tx);
      li.append(h('span', 'se-rbtn' + (have.has(r.kod) ? ' on' : ''), have.has(r.kod) ? '✓ Eklendi' : '+ Ekle'));
      const go = () => { SE.addAday(r.kod); const i = akInput(); if (i) i.value = ''; dash.draw('ak-ara'); };
      li.onclick = go; li.onkeydown = (e) => { if (e.key === 'Enter') go(); }; ul.append(li);
    }
  });
  const removeAday = (kod) => dash.setParams({ kiyasAday: (P().kiyasAday || []).filter((k) => k !== kod) });
  document.querySelectorAll('[data-ak-clear]').forEach((b) => b.addEventListener('click', () => dash.setParams({ kiyasAday: [] })));
  document.querySelectorAll('[data-kr-ekle]').forEach((b) => b.addEventListener('click', () => { const p = P(); if (p.kraday) { SE.addAday(`${p.krtur || 'mv'}|${p.kraday}`); SE.tab('akiyas'); } }));
  dash.draw('ak-view', (el) => {
    const d = dash.data('aday_kiyas'); el.replaceChildren();
    if (d.status !== 'ok') { el.append(h('p', 'kb-empty', 'Yükleniyor…')); return; }
    const { cands, bolgeler } = d.data;
    document.querySelectorAll('[data-ak-clear]').forEach((b) => { b.hidden = !cands.length; });
    if (!cands.length) { el.append(h('p', 'kb-empty', 'Henüz aday eklenmedi. Yukarıdaki kutudan ya da diğer sekmelerdeki + düğmeleriyle en fazla 8 aday ekleyin; milletvekili, başkan, meclis üyesi, muhtar ve ihtiyar heyeti adayları karışık olabilir.')); return; }
    const colorOf = (c, i) => (c.parti ? SE.color(c.parti, i) : SE.COLC[i % SE.COLC.length]);
    // Kartlar
    const grid = h('div', 'ak-cards');
    cands.forEach((c, i) => {
      const card = h('article', 'ak-card'); card.style.setProperty('--ac', colorOf(c, i));
      const x = h('button', 'ak-x', '×'); x.type = 'button'; x.setAttribute('aria-label', c.aday + ' adayını çıkar'); x.onclick = () => removeAday(c.kod);
      const top = h('div', 'ak-top'); top.append(h('span', 'ak-tur', c.turAd)); if (c.durum) top.append(h('span', 'ak-badge ' + (c.durum === 'Seçildi' || c.durum === 'Kazandı' ? 'ok' : 'no'), c.durum));
      const nm = h('h4', 'ak-name', c.aday); const meta = h('div', 'ak-meta', [c.parti, c.birim].filter(Boolean).join(' · '));
      const big = h('div', 'ak-big'); big.append(h('b', null, SE.n(c.toplam)), h('span', null, 'toplam oy'));
      const st = h('div', 'ak-stats');
      const stat = (l, v) => { const s = h('div', 'ak-st'); s.append(h('span', null, l), h('b', null, v)); return s; };
      st.append(stat(c.oranAd, SE.p(c.oran)), stat('Sıra', c.sira ? `${c.sira}.` : '—'));
      const rb = SE.raporBtn ? SE.raporBtn(c.kod, 'Raporu aç') : null; if (rb) rb.className = 'ak-rapor';
      card.append(x, top, nm, meta, big, st); if (rb) card.append(rb); grid.append(card);
    });
    // Metrik tablosu
    const mt = block('Yan yana', 'Genel sonuçlar tüm seçimden; “seçili alanda” satırları üstteki alan seçimine göre.');
    const t = h('table', 'kt'); const thead = h('thead'); const hr = h('tr'); hr.append(h('th', 'kh-first', ''));
    cands.forEach((c, i) => { const th = h('th', 'kh'); const l = h('div', 'kh-l'); const dot = h('i', 'sel-dot'); dot.style.background = colorOf(c, i); l.append(dot, h('span', null, c.aday)); th.append(l, h('div', 'kh-t', c.turAd)); hr.append(th); });
    thead.append(hr); t.append(thead); const tb = h('tbody');
    const mrows = [['Seçim', (c) => c.turAd], ['Birim', (c) => c.birim || '—'], ['Parti', (c) => c.parti || '—'], ['Toplam oy', (c) => SE.n(c.toplam)], ['Oran', (c) => `${SE.p(c.oran)} (${c.oranAd.toLowerCase()})`],
      ['Sıra', (c) => (c.sira ? `${c.sira}. — ${c.rakip}` : '—')], ['Durum', (c) => c.durum || '—'], ['Seçili alanda oy', (c) => SE.n(c.alanOy)], ['Seçili alanda oran', (c) => SE.p(c.alanOran)],
      ['En güçlü mahalle/köy', (c) => c.enIyi || '—'], ['En zayıf mahalle/köy', (c) => c.enZayif || '—']];
    for (const [lab, fn] of mrows) { const tr = h('tr'); tr.append(h('th', 'kr-l', lab)); cands.forEach((c) => tr.append(h('td', 'kc kc-txt', fn(c)))); tb.append(tr); }
    t.append(tb); const tw = h('div', 'kt-w'); tw.append(t); mt.append(tw);
    // Mahalle bazında
    const mb = block('Mahalle / köy bazında', 'Her adayın oranı (milletvekili ve meclis üyesinde tercih oranı; diğerlerinde oy oranı). Her satırda en yüksek oran vurgulu. “—”: aday o yerde pusulada değil.');
    if (!bolgeler.length) mb.append(h('p', 'kb-empty', 'Seçili alanda bu adaylardan hiçbiri pusulada değil.'));
    else {
      const t2 = h('table', 'kt'); const th2 = h('thead'); const r2 = h('tr'); r2.append(h('th', 'kh-first', 'Mahalle / köy'));
      cands.forEach((c, i) => { const th = h('th', 'kh'); const l = h('div', 'kh-l'); const dot = h('i', 'sel-dot'); dot.style.background = colorOf(c, i); l.append(dot, h('span', null, c.aday)); th.append(l); r2.append(th); });
      th2.append(r2); t2.append(th2); const b2 = h('tbody');
      for (const row of bolgeler.slice(0, 300)) {
        const tr = h('tr'); tr.append(h('th', 'kr-l', row.bolge)); const best = d3.max(row.vals, (v) => (v ? v.oran : null));
        row.vals.forEach((v, i) => tr.append(cellBar(v ? v.oran : null, 100, colorOf(cands[i], i), v ? SE.n(v.oy) + ' oy' : '', v && v.oran != null && v.oran === best && row.vals.filter(Boolean).length > 1)));
        b2.append(tr);
      }
      t2.append(b2); const w2 = h('div', 'kt-w kt-tall'); w2.append(t2); mb.append(w2);
      if (bolgeler.length > 300) mb.append(h('p', 'kb-note', `İlk 300 mahalle/köy gösteriliyor (toplam ${SE.n(bolgeler.length)}).`));
    }
    el.append(grid, mt, mb);
  });
  dash.onData(() => { const n = (P().kiyasAday || []).length; document.querySelectorAll('[data-ak-count]').forEach((e) => { e.textContent = n ? String(n) : ''; e.hidden = !n; }); });
})();
