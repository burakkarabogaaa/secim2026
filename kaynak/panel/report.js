// Yazdırılabilir / PDF raporlar: alan raporu ve aday raporu
(function () {
  const P = () => dash.params();
  const D = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; };
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const HAZIRLAYAN = 'Hazırlayan: Burak Karaboğa';
  const bugun = () => new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

  // ---------- yapı taşları ----------
  const cover = (ust, baslik, alt, satirlar) => {
    const c = h('section', 'rp-cover');
    const top = h('div', 'rp-cv-top'); top.append(h('span', 'rp-cv-eyebrow', ust));
    const mid = h('div', 'rp-cv-mid'); mid.append(h('h1', 'rp-cv-title', baslik), h('p', 'rp-cv-sub', alt));
    const info = h('div', 'rp-cv-info'); for (const [k, v] of satirlar) { const r = h('div'); r.append(h('span', null, k), h('b', null, v)); info.append(r); }
    mid.append(info);
    const bot = h('div', 'rp-cv-bot'); bot.append(h('b', null, HAZIRLAYAN), h('span', null, `Rapor tarihi: ${bugun()} · Kaynak: Yüksek Mahkeme Bilgi İşlem Merkezi sonuç belgeleri`));
    c.append(top, mid, bot); return c;
  };
  const section = (no, baslik, lead, newPage = true) => { const s = h('section', 'rp-sec' + (newPage ? ' rp-break' : '')); const hd = h('header', 'rp-sh'); hd.append(h('span', 'rp-no', no), h('h2', null, baslik)); s.append(hd); if (lead) s.append(h('p', 'rp-lead', lead)); return s; };
  const sub = (t, note) => { const f = h('div', 'rp-subh'); f.append(h('h3', null, t)); if (note) f.append(h('p', null, note)); return f; };
  const kpis = (items) => { const g = h('div', 'rp-kpis'); for (const [l, v] of items) { const k = h('div', 'rp-kpi'); k.append(h('span', null, l), h('b', null, v)); g.append(k); } return g; };
  const bars = (rows, opt = {}) => {
    const w = h('div', 'rp-bars'); const max = opt.max || d3.max(rows, (r) => r.value) || 1;
    for (const r of rows) {
      const row = h('div', 'rp-bar'); row.append(h('span', 'rp-bl', r.label));
      const track = h('div', 'rp-bt'); const fill = h('i'); fill.style.width = Math.max(1, (100 * (r.value || 0)) / max) + '%'; fill.style.background = r.color || '#2c4a86'; track.append(fill);
      row.append(track, h('b', 'rp-bv', r.text)); if (r.sub) row.append(h('small', 'rp-bs', r.sub)); w.append(row);
    }
    return w;
  };
  const table = (cols, rows, opt = {}) => {
    if (!rows.length) return h('p', 'rp-empty', opt.empty || 'Bu alanda veri yok.');
    const t = h('table', 'rp-t'); const thead = h('thead'); const tr = h('tr');
    for (const c of cols) tr.append(h('th', c.num ? 'n' : null, c.l)); thead.append(tr); t.append(thead);
    const tb = h('tbody');
    for (const r of rows) {
      const row = h('tr'); if (opt.rowCls) { const k = opt.rowCls(r); if (k) row.className = k; }
      for (const c of cols) { const v = typeof c.f === 'function' ? c.f(r) : r[c.f]; const td = h('td', c.num ? 'n' : null, c.fmt ? c.fmt(v, r) : v == null || v === '' ? '—' : v); if (c.cls) { const k = c.cls(r); if (k) td.classList.add(k); } row.append(td); }
      tb.append(row);
    }
    t.append(tb); return t;
  };
  const findings = (list) => { const g = h('div', 'rp-find'); for (const f of list) { const c = h('div', 'rp-fc'); c.append(h('span', null, f.baslik), h('b', null, f.deger), h('p', null, f.aciklama)); g.append(c); } return g; };
  const sg = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + SE.pp(v));
  const pos = (f) => (r) => (r[f] > 0 ? 'pos' : r[f] < 0 ? 'neg' : '');
  const pcol = (p, i) => SE.color(p, i);

  // ---------- ALAN RAPORU ----------
  SE.alanRaporu = () => {
    const root = h('div', 'rp'); const p = P(); const us = p.secim || [];
    const a = D('alan')[0] || {}; const ad = us.length ? (us.length === 1 ? SE.unitLabel(us[0]) : us.map(SE.unitLabel).join(', ')) : 'Kuzey Kıbrıs geneli';
    root.append(cover('Seçim Analiz Raporu', ad, '6 Aralık 2026 Milletvekilliği Erken Genel Seçimi ve Yerel Seçimler', [
      ['Kapsam', us.length ? us.map((u) => `${SE.unitType(u)}: ${SE.unitLabel(u)}`).join(' · ') : 'Tüm sandıklar'],
      ['Sandık', SE.n(a.sandik)], ['Mahalle / köy', SE.n(a.mahalle)], ['Kayıtlı seçmen', SE.n(a.kayitli)]]));

    // 1 Özet
    const s1 = section('01', 'Yönetici özeti', 'Bu sayfa raporun en önemli sonuçlarını özetler. Tüm rakamlar Yüksek Mahkeme’nin sandık bazındaki sonuç belgelerinden hesaplanmıştır.', false);
    s1.append(kpis([['Sandık', SE.n(a.sandik)], ['Mahalle / köy', SE.n(a.mahalle)], ['Kayıtlı seçmen', SE.n(a.kayitli)], ['Oy kullanan', SE.n(a.oy_kullanan)], ['Katılım', SE.p(a.katilim)], ['Geçersiz oy', SE.p(a.gecersiz_oran)]]));
    s1.append(sub('Öne çıkanlar')); s1.append(findings(D('bulgular')));
    root.append(s1);

    // Çoklu alan kıyası
    if (us.length > 1) {
      const k = D('kiyas'); const sk = section('01b', 'Seçilen alanların karşılaştırması', 'Her alan ayrı sütunda; son sütun seçilen alanların toplamıdır.');
      const gen = [['Kayıtlı seçmen', 'kayitli', SE.n], ['Oy kullanan', 'oy_kullanan', SE.n], ['Katılım', 'katilim', SE.p], ['Geçersiz oy', 'gecersiz_oran', SE.p]];
      sk.append(table([{ l: '', f: 'l' }, ...k.map((c, i) => ({ l: c.label, f: (r) => r.v[i], num: 1 }))], gen.map(([l, f, fmt]) => ({ l, v: k.map((c) => fmt(c.genel[f])) }))));
      const partiler = [...new Set(k.flatMap((c) => [...c.mv.keys()]))].filter((x) => x !== 'BAĞIMSIZ').sort((x, y) => (k[k.length - 1].mv.get(y)?.oy || 0) - (k[k.length - 1].mv.get(x)?.oy || 0));
      sk.append(sub('Milletvekilliği: parti oranları'));
      sk.append(table([{ l: 'Parti', f: 'p' }, ...k.map((c, i) => ({ l: c.label, f: (r) => r.v[i], num: 1 }))], partiler.map((pt) => ({ p: pt, v: k.map((c) => SE.p(c.mv.get(pt)?.oran)) }))));
      sk.append(sub('Belediye meclisi: parti oranları'));
      const bp = [...new Set(k.flatMap((c) => [...c.bmu.keys()]))].filter((x) => x !== 'BAĞIMSIZ').sort((x, y) => (k[k.length - 1].bmu.get(y)?.oy || 0) - (k[k.length - 1].bmu.get(x)?.oy || 0));
      sk.append(table([{ l: 'Parti', f: 'p' }, ...k.map((c, i) => ({ l: c.label, f: (r) => r.v[i], num: 1 }))], bp.map((pt) => ({ p: pt, v: k.map((c) => SE.p(c.bmu.get(pt)?.oran)) }))));
      root.append(sk);
    }

    // 2 Milletvekilliği
    const mvp = D('mv_parti_alan'); const s2 = section('02', 'Milletvekilliği seçimi', 'Parti oranları Yüksek Mahkeme hesabıyla verilmiştir: partiye mühür basılan her pusula listedeki aday sayısı kadar oy sayılır. “Pusula” sütunu partiye mühür basılan geçerli pusula sayısıdır.');
    s2.append(bars(mvp.filter((r) => r.parti !== 'BAĞIMSIZ').map((r, i) => ({ label: r.parti, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.pusula) + ' pusula', color: pcol(r.parti, i) }))));
    const top4 = mvp.filter((r) => r.parti !== 'BAĞIMSIZ').slice(0, 4).map((r) => r.parti);
    const colKey = (pt) => (SE.MVCOL.find(([k]) => k === pt) || [pt, pt])[1];
    const mah = D('mv_mahalle').slice().sort((x, y) => SE.trs(x.bolge, y.bolge));
    if (mah.length > 1) {
      s2.append(sub('Mahalle / köy bazında', 'İlk dört partinin oranı ve birinci parti. Katılım = oy kullanan ÷ kayıtlı seçmen.'));
      s2.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Kayıtlı', f: 'kayitli', num: 1, fmt: SE.n }, { l: 'Katılım', f: 'katilim', num: 1, fmt: SE.p }, ...top4.map((pt) => ({ l: pt, f: colKey(pt), num: 1, fmt: SE.p, cls: (r) => (r.birinci === pt ? 'lead' : '') })), { l: 'Birinci', f: 'birinci' }], mah));
    }
    const mvs = D('secilen_alan').filter((r) => r.tur === 'Milletvekili');
    s2.append(sub('Seçilen milletvekilleri', 'Seçili alanın bağlı olduğu ilçe listelerinden seçilenler (resmi liste).'));
    s2.append(table([{ l: 'Liste', f: 'birim' }, { l: 'Parti', f: 'parti' }, { l: 'Milletvekili', f: 'aday' }, { l: 'Toplam oy', f: 'oy', num: 1, fmt: SE.n }], mvs));
    s2.append(sub('Bu alanda en çok tercih alan 15 aday', 'Tercih oranı: adayın partisine mühür basan seçmenlerin yüzde kaçının bu adayı işaretlediği.'));
    s2.append(table([{ l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Liste', f: 'liste' }, { l: 'Tercih', f: 'tercih', num: 1, fmt: SE.n }, { l: 'Tercih oranı', f: 'tercih_orani', num: 1, fmt: SE.p }, { l: 'Durum', f: 'secildi' }], D('mv_aday_alan').slice(0, 15)));
    root.append(s2);

    // 3 Belediye başkanlığı
    const s3 = section('03', 'Belediye başkanlığı seçimi', 'Kazanan, ikinci ve aradaki fark (puan) belediyenin tamamına göredir. Mahalle tablosu seçili alandaki sandıkları gösterir.');
    const bbb = D('bb_belediye');
    s3.append(table([{ l: 'Belediye', f: 'belediye' }, { l: 'Kazanan', f: 'kazanan' }, { l: 'Parti', f: 'parti' }, { l: 'Oy', f: 'oy', num: 1, fmt: SE.n }, { l: 'Oran', f: 'oran', num: 1, fmt: SE.p }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }, { l: 'Katılım', f: 'katilim', num: 1, fmt: SE.p }], bbb, { empty: 'Seçili alanda belediye başkanlığı sonucu yok.' }));
    const bba = D('bb_alan'); const bels = [...new Set(bba.map((r) => r.belediye))];
    if (bels.length && bels.length <= 4) for (const b of bels) { s3.append(sub(`${b}: adayların seçili alandaki oy oranı`)); s3.append(bars(bba.filter((r) => r.belediye === b).sort((x, y) => y.oy - x.oy).map((r, i) => ({ label: r.aday, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.oy) + ' oy · ' + r.parti, color: pcol(r.parti, i) })), { max: 100 })); }
    const bbm = D('bb_mahalle');
    if (bbm.length > 1) { s3.append(sub('Mahalle / köy bazında önde olan aday')); s3.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Önde olan', f: 'onde' }, { l: 'Oy', f: 'oy', num: 1, fmt: SE.n }, { l: 'Oran', f: 'oran', num: 1, fmt: SE.p }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }], bbm, { rowCls: (r) => (r.fark < 5 ? 'close' : '') })); }
    const bpo = D('bb_parti_ozet');
    if (bpo.length) { s3.append(sub('Aday partisinin önünde mi?', 'Adayın başkanlık oy oranı ile partisinin aynı sandıklardaki milletvekilliği oranı. Artı fark: aday partisinden fazla oy almış.')); s3.append(table([{ l: 'Belediye', f: 'grup' }, { l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Aday oranı', f: 'aday_orani', num: 1, fmt: SE.p }, { l: 'Parti (MV) oranı', f: 'parti_orani', num: 1, fmt: SE.p }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], bpo)); }
    root.append(s3);

    // 4 Belediye meclisi
    const s4 = section('04', 'Belediye meclisi seçimi', 'Parti oranları Yüksek Mahkeme hesabıyla. Birden fazla belediye içeren alanlarda oranlar meclis büyüklüğüne göre ağırlıklıdır.');
    s4.append(bars(D('bmu_parti_alan').filter((r) => r.parti !== 'BAĞIMSIZ').map((r, i) => ({ label: r.parti, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.pusula) + ' pusula', color: pcol(r.parti, i) }))));
    s4.append(sub('Seçilen meclis üyeleri'));
    s4.append(table([{ l: 'Belediye', f: 'birim' }, { l: 'Parti', f: 'parti' }, { l: 'Meclis üyesi', f: 'aday' }, { l: 'Toplam oy', f: 'oy', num: 1, fmt: SE.n }], D('secilen_alan').filter((r) => r.tur === 'Belediye meclis üyesi')));
    s4.append(sub('Seçilmeye en yakın 15 aday', 'Sandalye kazanan partilerde seçilemeyen adaylar; fark, aynı partiden son seçilen adayın oyuna ulaşmak için gereken oydur.'));
    s4.append(table([{ l: 'Belediye', f: 'birim' }, { l: 'Parti', f: 'parti' }, { l: 'Aday', f: 'aday' }, { l: 'Toplam oy', f: 'toplam', num: 1, fmt: SE.n }, { l: 'Fark (oy)', f: 'fark', num: 1, fmt: SE.n }], D('yakin').filter((r) => r.tur === 'Meclis üyesi').slice(0, 15)));
    root.append(s4);

    // 5 Muhtarlık
    const s5 = section('05', 'Muhtarlık seçimleri', 'Her muhtarlıkta seçili sandıklardaki birinci aday, oranı ve ikinciyle farkı. En çekişmeli yarış en üstte; farkı 5 puandan az olanlar işaretlidir.');
    s5.append(table([{ l: 'Muhtarlık', f: 'muhtarlik' }, { l: 'Önde olan', f: 'onde' }, { l: 'Oy', f: 'oy', num: 1, fmt: SE.n }, { l: 'Oran', f: 'oran', num: 1, fmt: SE.p }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }, { l: 'Aday', f: 'aday_sayisi', num: 1 }], D('muhtar_alan'), { rowCls: (r) => (r.aday_sayisi > 1 && r.fark < 5 ? 'close' : ''), empty: 'Seçili alanda muhtarlık sonucu yok.' }));
    root.append(s5);

    // 6 İhtiyar heyeti
    const s6 = section('06', 'İhtiyar heyeti seçimleri', 'Her seçmen birden fazla aday işaretleyebildiği için mahalle/köy içindeki sıra ve oy sayısı verilmiştir.');
    s6.append(table([{ l: 'Mahalle / köy', f: 'muhtarlik' }, { l: 'Sıra', f: 'sira', num: 1 }, { l: 'Aday', f: 'aday' }, { l: 'Oy', f: 'oy', num: 1, fmt: SE.n }], D('ih_alan'), { empty: 'Seçili alanda ihtiyar heyeti sonucu yok.' }));
    root.append(s6);

    // 7 Fırsatlar
    const s7 = section('07', 'Çekişmeli yerler', 'İki aday ya da parti arasındaki farkın 5 puandan az olduğu yerler. Bir sonraki seçimde sonucu en kolay değişebilecek yerlerdir.');
    const mvClose = mah.map((r) => { const vals = SE.MVCOL.map(([k, c]) => [k, r[c] || 0]).sort((x, y) => y[1] - x[1]); return { bolge: r.bolge, birinci: vals[0][0], ikinci: vals[1][0], fark: Math.round((vals[0][1] - vals[1][1]) * 10) / 10, kayitli: r.kayitli }; }).filter((r) => r.fark < 5).sort((x, y) => x.fark - y.fark);
    s7.append(sub('Milletvekilliği: iki parti arasındaki fark 5 puandan az'));
    s7.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Birinci', f: 'birinci' }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }, { l: 'Kayıtlı', f: 'kayitli', num: 1, fmt: SE.n }], mvClose, { empty: 'Bu alanda yok.' }));
    s7.append(sub('Belediye başkanlığı: mahallede fark 5 puandan az'));
    s7.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Önde olan', f: 'onde' }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }], bbm.filter((r) => r.fark < 5).sort((x, y) => x.fark - y.fark), { empty: 'Bu alanda yok.' }));
    s7.append(sub('Muhtarlık: fark 5 puandan az'));
    s7.append(table([{ l: 'Muhtarlık', f: 'muhtarlik' }, { l: 'Önde olan', f: 'onde' }, { l: 'İkinci', f: 'ikinci' }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: SE.pp }], D('muhtar_alan').filter((r) => r.aday_sayisi > 1 && r.fark < 5), { empty: 'Bu alanda yok.' }));
    root.append(s7);

    // 8 2022 ile karşılaştırma
    const k = D('k22');
    if (k && k.ozet) {
      const s8 = section('08', '2022 seçimine göre değişim', '2022 milletvekilliği seçimiyle karşılaştırma. 2022 oranları eşdeğer mühür yöntemiyle (mühür + karma ÷ 50) hesaplanmıştır ve Yüksek Seçim Kurulu’nun açıkladığı oranlarla aynıdır. Sandık numaraları iki seçimde farklı olduğundan karşılaştırma mahalle/köy düzeyindedir.');
      const o = k.ozet;
      s8.append(kpis([['Kayıtlı seçmen 2022', SE.n(o.secmen22)], ['Kayıtlı seçmen 2026', SE.n(o.secmen26)], ['Seçmen değişimi', (o.secmen_fark > 0 ? '+' : '') + SE.n(o.secmen_fark)], ['Katılım 2022', SE.p(o.kat22)], ['Katılım 2026', SE.p(o.kat26)], ['Katılım değişimi', sg(o.kat_fark) + ' puan']]));
      if (k.kapsam.disarida.length) s8.append(h('p', 'rp-lead', 'Karşılaştırma dışında kalan (2022 karşılığı onaylanmadı): ' + k.kapsam.disarida.join(', ') + '.'));
      s8.append(sub('Parti oranları'));
      s8.append(table([{ l: 'Parti', f: 'parti' }, { l: '2022', f: 'o22', num: 1, fmt: SE.p }, { l: '2026', f: 'o26', num: 1, fmt: SE.p }, { l: 'Değişim (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], k.partiler));
      if (k.mahalleler.length > 1) {
        const top2 = k.partiler.filter((r) => SE.P22.includes(r.parti)).slice(0, 2).map((r) => r.parti);
        s8.append(sub('Mahalle / köy bazında', 'Birinci partinin değiştiği yerler vurgulu. Son sütunlar 2026’da ilk iki partinin 2022’ye göre puan değişimidir.'));
        s8.append(table([{ l: 'Mahalle / köy', f: 'k' }, { l: 'Seçmen 22', f: 'secmen22', num: 1, fmt: SE.n }, { l: 'Seçmen 26', f: 'secmen26', num: 1, fmt: SE.n }, { l: 'Katılım 22', f: 'kat22', num: 1, fmt: SE.p }, { l: 'Katılım 26', f: 'kat26', num: 1, fmt: SE.p }, { l: 'Birinci 22', f: 'birinci22' }, { l: 'Birinci 26', f: 'birinci26' }, ...top2.map((x) => ({ l: x + ' Δ', f: 'd_' + x, num: 1, fmt: sg, cls: pos('d_' + x) }))],
          k.mahalleler.slice().sort((x, y) => SE.trs(x.k, y.k)), { rowCls: (r) => (r.degisti ? 'close' : '') }));
      }
      const ka = D('k22aday').slice(0, 15);
      if (ka.length) { s8.append(sub('İki seçimde de aday olanlar (bu alanda en çok tercih alan 15)', 'Tercih oranı = tercih ÷ partisinin mühürlü pusulası.')); s8.append(table([{ l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Tercih 22', f: 'tercih22', num: 1, fmt: SE.n }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Tercih 26', f: 'tercih26', num: 1, fmt: SE.n }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], ka)); }
      root.append(s8);
    }

    root.append(yontem());
    return root;
  };

  const yontem = (ek = []) => {
    const s = section('—', 'Yöntem ve kaynak', null); const ul = h('ul', 'rp-ul');
    for (const t of ['Kaynak: Yüksek Mahkeme Bilgi İşlem Merkezi’nin 6 Aralık 2026 seçim sonuç belgeleri (sandık bazında). Sandık toplamları ilçe ve belediye özet belgeleriyle karşılaştırılmış, tüm aday ve sandık sayılarının birebir tuttuğu doğrulanmıştır.',
      'Mahalle/köy bilgisi yerel seçim belgelerindeki “Seçim Çevresi” alanından alınmış ve aynı numaralı milletvekilliği sandığına eşlenmiştir.',
      'Parti oyu ve oranı Yüksek Mahkeme hesabıyladır: partiye mühür basılan her pusula listedeki aday sayısı kadar oy sayılır; bağımsız adaylar kendi oylarıyla girer.',
      'Tercih oranı: adayın partisine mühür basan seçmenlerin yüzde kaçının bu adaya tercih işareti koyduğudur.',
      'Katılım: milletvekilliği seçiminde oy kullanan ÷ kayıtlı seçmen. Kaynakta iki sandıkta (Lefke 1, Girne 57) oy kullanan sayısı kayıtlı seçmenden fazladır; veri kaynaktaki haliyle kullanılmıştır.',
      '2022 karşılaştırması: 2022 milletvekilliği seçiminin sandık bazındaki verisiyle yapılmıştır; 2022 oranları eşdeğer mühür yöntemiyle hesaplanmış ve Yüksek Seçim Kurulu’nun açıkladığı oranlarla birebir tutmuştur. 238 mahallenin 235’i eşleştirilmiştir; Malatya, İplikpazarı ve Cevizli karşılaştırma dışındadır. 2026 belgelerinde karma oy yer almaz.',
      ...ek, 'Bu raporda yorum ya da tahmin yer almaz; tüm cümleler veriden hesaplanmıştır.']) ul.append(h('li', null, t));
    s.append(ul); return s;
  };

  SE.RP = { h, cover, section, sub, kpis, bars, table, findings, sg, pos, yontem, HAZIRLAYAN, bugun };
  // ---------- ADAY RAPORU ----------
  SE.adayRaporu = (kods) => {
    const raw = (id) => dash.data(id).data || [];
    const root = h('div', 'rp'); const lst = kods || P().kiyasAday || [];
    const cands = SE.adayKiyasHesap(lst, P(), raw('sandiklar'), raw('mv_parti'), raw('mv_aday'), raw('bb'), raw('bmu_parti'), raw('bmu_aday'), raw('muhtar'), raw('ihtiyar'), dash.data('arama_dizin').data || []).cands;
    const S = raw('sandiklar'); const all = new Map(S.map((d) => [d.sid, d]));
    const DS = { sandiklar: S, mv_parti: raw('mv_parti'), mv_aday: raw('mv_aday'), bb: raw('bb'), bmu_parti: raw('bmu_parti'), bmu_aday: raw('bmu_aday'), muhtar: raw('muhtar'), ihtiyar: raw('ihtiyar') };
    if (cands.length === 1 && SE.adayPremium) return SE.adayPremium(cands[0], DS, all);
    root.append(cover('Aday Analiz Raporu', cands.length === 1 ? cands[0].aday : `${cands.length} adayın karşılaştırması`, '6 Aralık 2026 Milletvekilliği Erken Genel Seçimi ve Yerel Seçimler',
      cands.slice(0, 8).map((c) => [c.turAd, `${c.aday}${c.parti ? ' · ' + c.parti : ''} · ${c.birim}`])));
    if (cands.length > 1) {
      const s = section('01', 'Adaylar yan yana', 'Genel sonuçlar her adayın kendi seçiminin tamamına göredir. Milletvekili ve meclis üyesinde oran tercih oranı, diğerlerinde oy oranıdır.', false);
      s.append(table([{ l: '', f: 'l' }, ...cands.map((c, i) => ({ l: c.aday, f: (r) => r.v[i] }))], [
        ['Seçim', (c) => c.turAd], ['Birim', (c) => c.birim], ['Parti', (c) => c.parti || '—'], ['Toplam oy', (c) => SE.n(c.toplam)], ['Oran', (c) => SE.p(c.oran)], ['Sıra', (c) => (c.sira ? `${c.sira}. (${c.rakip})` : '—')], ['Durum', (c) => c.durum || '—']].map(([l, fn]) => ({ l, v: cands.map(fn) }))));
      root.append(s);
    }
    cands.forEach((c, ci) => {
      const s = section(String(ci + (cands.length > 1 ? 2 : 1)).padStart(2, '0'), c.aday, `${c.turAd} · ${c.birim}${c.parti ? ' · ' + c.parti : ''}`, cands.length > 1 || ci > 0);
      s.append(kpis([['Toplam oy', SE.n(c.toplam)], [c.oranAd, SE.p(c.oran)], ['Sıra', c.sira ? `${c.sira}.` : '—'], ['Durum', c.durum || '—']]));
      // yarış bağlamı
      if (c.tur === 'mv' || c.tur === 'bmu') {
        const list = (c.tur === 'mv' ? DS.mv_aday.filter((x) => x.liste === c.birim.replace(' listesi', '') && x.parti === c.parti) : DS.bmu_aday.filter((x) => x.belediye === c.birim && x.parti === c.parti)).slice().sort((a, b) => b.toplam - a.toplam);
        s.append(sub('Parti listesindeki sırası', 'Parti içi sıralama toplam oya (mühür + tercih) göredir.'));
        s.append(table([{ l: 'Sıra', f: (r) => list.indexOf(r) + 1, num: 1 }, { l: 'Aday', f: 'aday' }, { l: 'Tercih', f: 'tercih', num: 1, fmt: SE.n }, { l: 'Toplam', f: 'toplam', num: 1, fmt: SE.n }, { l: 'Durum', f: (r) => (r.secildi ? 'Seçildi' : '') }], list, { rowCls: (r) => (r.aday === c.aday ? 'me' : '') }));
      } else {
        const rows = c.tur === 'bb' ? DS.bb : c.tur === 'muhtar' ? DS.muhtar : DS.ihtiyar; const unit = c.birim;
        const m = new Map(); let t = 0;
        for (const r of rows) { const inR = c.tur === 'bb' ? all.get(r.sid).belediye === unit : r.cevre === unit; if (!inR) continue; const a = m.get(r.aday) || { aday: r.aday, parti: r.parti || '', oy: 0 }; a.oy += r.oy; m.set(r.aday, a); t += r.oy; }
        const list = [...m.values()].sort((a, b) => b.oy - a.oy).map((r, i) => ({ ...r, sira: i + 1, oran: SE.pct(r.oy, t) }));
        s.append(sub('Yarıştaki tüm adaylar'));
        s.append(bars(list.map((r, i) => ({ label: r.aday, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.oy) + ' oy' + (r.parti ? ' · ' + r.parti : ''), color: r.aday === c.aday ? '#c8962e' : '#7d8aa3' })), { max: 100 }));
      }
      // mahalle dökümü (yarışın tamamı)
      const d = SE.adayDokum(c.tur, (c.kod.split('|').slice(1).join('|')), DS, all);
      const g = new Map(); for (const [sid, v] of d.out) { const b = SE.bolge(all.get(sid)); const a = g.get(b) || { bolge: b, sandik: 0, oy: 0, tercih: v.tercih == null ? null : 0, taban: 0 }; a.sandik++; a.oy += v.oy; if (v.tercih != null) a.tercih += v.tercih; a.taban += v.taban; g.set(b, a); }
      const rows = [...g.values()].map((a) => ({ ...a, oran: SE.pct(a.tercih != null ? a.tercih : a.oy, a.taban) })).sort((x, y) => (y.oran ?? -1) - (x.oran ?? -1));
      if (rows.length > 1) {
        const ok = rows.filter((r) => r.oran != null && r.taban > 0); const top = ok.slice(0, 5), low = ok.slice(-5).reverse();
        s.append(sub('En güçlü 5 mahalle/köy')); s.append(bars(top.map((r) => ({ label: r.bolge, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.oy) + ' oy', color: '#2f9e6f' })), { max: 100 }));
        s.append(sub('En zayıf 5 mahalle/köy')); s.append(bars(low.map((r) => ({ label: r.bolge, value: r.oran, text: SE.p(r.oran), sub: SE.n(r.oy) + ' oy', color: '#c0504d' })), { max: 100 }));
      }
      // başkan adayı için parti karşılaştırması
      if (c.tur === 'bb' && c.parti && SE.PARTI.includes(c.parti)) {
        const vs = SE.bbVsParti(S, DS.bb, DS.mv_parti, { secim: ['belediye:' + c.birim] }, SE.bolge).filter((r) => r.aday === c.aday);
        if (vs.length) { s.append(sub('Partisinin önünde mi?', 'Adayın oy oranı ile partisinin aynı sandıklardaki milletvekilliği oranı.')); s.append(table([{ l: 'Mahalle / köy', f: 'grup' }, { l: 'Aday oranı', f: 'aday_orani', num: 1, fmt: SE.p }, { l: 'Parti (MV) oranı', f: 'parti_orani', num: 1, fmt: SE.p }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], vs)); }
      }
      if (c.tur === 'mv') {
        const K = dash.data('kiyas2022').data; const kod26 = c.kod.split('|').slice(1).join('|'); const a = K && K.adaylar.find((x) => x.kod26 === kod26);
        if (a) {
          const det = SE.k22adayDetay(S, DS.mv_parti, DS.mv_aday, K, { secim: [] }, kod26).filter((r) => r.tercih22 || r.tercih26);
          s.append(sub('2022 seçimiyle karşılaştırma', `2022’de ${a.parti22} ${a.liste22} listesinden aday. Tercih oranı = tercih ÷ partisinin mühürlü pusulası; karşılaştırma mahalle/köy düzeyindedir.`));
          s.append(kpis([['Toplam oy 2022', SE.n(a.toplam22)], ['Toplam oy 2026', SE.n(a.toplam26)], ['Tercih 2022', SE.n(a.tercih22)], ['Tercih 2026', SE.n(a.tercih26)]]));
          s.append(table([{ l: 'Mahalle / köy', f: 'k' }, { l: 'Tercih 22', f: 'tercih22', num: 1, fmt: SE.n }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Tercih 26', f: 'tercih26', num: 1, fmt: SE.n }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], det));
        }
      }
      s.append(sub('Mahalle / köy bazında tüm sonuçlar', c.tur === 'mv' || c.tur === 'bmu' ? 'Oran = tercih ÷ partisinin mühürlü pusulası. Oy = partisinin mühürlü pusulası + tercih.' : 'Oran = adayın oyu ÷ o yerde bu yarışta kullanılan geçerli oy.'));
      s.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Sandık', f: 'sandik', num: 1 }, { l: 'Oy', f: 'oy', num: 1, fmt: SE.n }, ...(c.tur === 'mv' || c.tur === 'bmu' ? [{ l: 'Tercih', f: 'tercih', num: 1, fmt: SE.n }] : []), { l: c.tur === 'mv' || c.tur === 'bmu' ? 'Parti pusulası' : 'Geçerli oy', f: 'taban', num: 1, fmt: SE.n }, { l: 'Oran', f: 'oran', num: 1, fmt: SE.p }], rows.slice().sort((x, y) => SE.trs(x.bolge, y.bolge))));
      root.append(s);
    });
    root.append(yontem());
    return root;
  };

  // ---------- rapor görünümü ----------
  const view = () => document.getElementById('rapor-view');
  SE.openReport = (kind, kods) => {
    const v = view(); if (!v) return;
    const body = v.querySelector('[data-rp-body]'); body.replaceChildren(kind === 'aday' ? SE.adayRaporu(kods) : SE.alanRaporu());
    const foot = h('div', 'rp-runfoot', HAZIRLAYAN + ' · 6 Aralık 2026 seçim sonuçları'); body.append(foot);
    v.hidden = false; document.body.classList.add('rp-open'); window.scrollTo(0, 0);
    const m = document.getElementById('rapor-modal'); if (m) m.hidden = true;
  };
  SE.closeReport = () => { const v = view(); if (v) v.hidden = true; document.body.classList.remove('rp-open'); };
  document.querySelectorAll('[data-rapor-ac]').forEach((b) => b.addEventListener('click', () => { const m = document.getElementById('rapor-modal'); if (m) { m.hidden = false; dash.draw('rapor-secenek'); } }));
  document.querySelectorAll('[data-rapor-kapat]').forEach((b) => b.addEventListener('click', () => { document.getElementById('rapor-modal').hidden = true; }));
  document.querySelectorAll('[data-rp-geri]').forEach((b) => b.addEventListener('click', SE.closeReport));
  document.querySelectorAll('[data-rp-yazdir]').forEach((b) => b.addEventListener('click', () => window.print()));
  document.querySelectorAll('[data-aday-rapor]').forEach((b) => b.addEventListener('click', () => SE.openReport('aday')));
  // Tek adayın raporu: kod arama listesindeki biçimde ('mv|CTP | LEFKOŞA | 1', 'bb|LEFKE | AZİZ KAYA' ...)
  SE.adayRaporAc = (kod) => SE.openReport('aday', [kod]);
  SE.raporBtn = (kod, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rp-btn'; b.textContent = label || 'Rapor'; b.title = 'Bu adayın raporunu aç'; b.onclick = (e) => { e.stopPropagation(); SE.adayRaporAc(kod); }; return b; };
  document.querySelectorAll('[data-kr-rapor]').forEach((b) => b.addEventListener('click', () => { const p = P(); if (p.kraday) SE.adayRaporAc(`${p.krtur || 'mv'}|${p.kraday}`); }));
  dash.draw('rapor-secenek', (el) => {
    const p = P(); const us = p.secim || []; const n = (p.kiyasAday || []).length; el.replaceChildren();
    const card = (title, desc, meta, ok, go) => { const c = h('button', 'rm-card'); c.type = 'button'; c.disabled = !ok; c.append(h('b', null, title), h('span', null, desc), h('em', null, meta)); c.onclick = go; return c; };
    el.append(
      card('Alan raporu', 'Seçili alanların tüm seçim sonuçları: özet, milletvekilliği, başkanlık, meclis, muhtarlık, ihtiyar heyeti ve çekişmeli yerler.', us.length ? 'Kapsam: ' + us.map(SE.unitLabel).join(', ') : 'Kapsam: Kuzey Kıbrıs geneli (alan seçilmedi)', true, () => SE.openReport('alan')),
      card('Aday raporu', 'Kıyas listesindeki adaylar: genel sonuç, yarıştaki yeri, en güçlü ve en zayıf mahalleler, mahalle bazında tüm sonuçlar.', n ? `${n} aday seçili` : 'Önce Aday kıyaslama sekmesinden aday ekleyin', n > 0, () => SE.openReport('aday')),
    );
  });
})();

// Özet sekmesi: bulgu kartları
dash.draw('ozet-bulgu', (el) => {
  const d = dash.data('bulgular'); el.replaceChildren();
  if (d.status !== 'ok') { el.textContent = 'Yükleniyor…'; return; }
  for (const f of d.data) {
    const c = document.createElement('article'); c.className = 'oz-card oz-' + f.tur;
    const t = document.createElement('span'); t.className = 'oz-t'; t.textContent = f.baslik;
    const v = document.createElement('b'); v.className = 'oz-v'; v.textContent = f.deger;
    const p = document.createElement('p'); p.className = 'oz-p'; p.textContent = f.aciklama;
    c.append(t, v, p); el.append(c);
  }
});
