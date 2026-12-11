// Alan / ülke raporu: premium kapak, içindekiler ve ek bölümler
(function () {
  const R = SE.RP; const { h, section, sub, kpis, bars, table, sg, pos } = R;
  const GREEN = '#2f9e6f', RED = '#c0504d', GOLD = '#c8962e', NAVY = '#2c4a86';
  const barsK = (rows, opt) => { const b = bars(rows, opt); if (rows.length <= 25) b.classList.add('rp-keep'); return b; };
  const raw = (id) => dash.data(id).data || [];
  const cols = (bins) => {
    const w = h('div', 'rp-cols'); const max = d3.max(bins, (b) => b.value) || 1;
    for (const b of bins) { const c = h('div', 'rp-col'); const bar = h('i'); bar.style.height = Math.max(b.value ? 2 : 0, (100 * b.value) / max) + '%'; bar.style.background = b.color || NAVY; const box = h('div', 'rp-colb'); box.append(h('b', null, b.value ? SE.n(b.value) : ''), bar); c.append(box, h('span', null, b.label)); w.append(c); }
    return w;
  };
  const hist = (vals, step, lo = 0) => {
    const mx = d3.max(vals) || 0; const nb = Math.max(1, Math.min(14, Math.floor((mx - lo) / step) + 1));
    const bins = d3.range(nb).map((i) => ({ label: i === nb - 1 ? `${lo + i * step}+` : `${lo + i * step}–${lo + (i + 1) * step}`, value: 0 }));
    for (const v of vals) bins[Math.max(0, Math.min(nb - 1, Math.floor((v - lo) / step)))].value++;
    return bins;
  };
  const kisa = (b) => b; // mahalle etiketi: "BELEDİYE / MAHALLE"

  const base = SE.alanRaporu;
  SE.alanRaporu = () => {
    const root = base(); const p = dash.params(); const us = p.secim || [];
    const S = SE.sel(raw('sandiklar'), p); const ids = new Set(S.map((d) => d.sid)); const bySid = new Map(S.map((d) => [d.sid, d]));
    const a = (dash.data('alan').data || [])[0] || {};
    const ad = us.length ? us.map(SE.unitLabel).join(', ') : 'Kuzey Kıbrıs geneli';

    // ---------- premium kapak ----------
    const old = root.querySelector('.rp-cover');
    const cv = h('section', 'rp-cover rp-cv2'); cv.style.setProperty('--pc', GOLD);
    const top = h('div', 'rp-cv-top'); top.append(h('span', 'rp-cv-eyebrow', us.length ? 'Bölgesel seçim analiz raporu' : 'Ülke geneli seçim analiz raporu'), h('span', 'rp-cv-tag', '6 Aralık 2026 seçimleri'));
    const mid = h('div', 'rp-cv-mid'); const chips = h('div', 'rp-cv-chips');
    for (const t of us.length ? [...new Set(us.map(SE.unitType))] : ['Tüm sandıklar']) chips.append(h('span', 'rp-chip', t));
    chips.append(h('span', 'rp-chip', 'Milletvekilliği ve yerel seçimler'));
    mid.append(chips, h('h1', 'rp-cv-title', ad), h('p', 'rp-cv-sub', 'Milletvekilliği, belediye başkanlığı, belediye meclisi, muhtarlık ve ihtiyar heyeti sonuçlarının sandık bazında analizi'));
    const g = h('div', 'rp-cv-kpis'); for (const [l, v] of [['Kayıtlı seçmen', SE.n(a.kayitli)], ['Katılım', SE.p(a.katilim)], ['Sandık', SE.n(a.sandik)], ['Mahalle / köy', SE.n(a.mahalle)]]) { const d = h('div'); d.append(h('span', null, l), h('b', null, v)); g.append(d); } mid.append(g);
    const bot = h('div', 'rp-cv-bot'); bot.append(h('b', null, R.HAZIRLAYAN), h('span', null, `Rapor tarihi: ${R.bugun()} · Kaynak: Yüksek Mahkeme Bilgi İşlem Merkezi sonuç belgeleri`));
    cv.append(top, mid, bot); old.replaceWith(cv);
    const tocSec = h('section', 'rp-sec rp-toc'); cv.after(tocSec);
    const s1 = tocSec.nextElementSibling; if (s1) s1.classList.add('rp-break');

    const yon = root.lastElementChild; // yöntem
    let no = Math.max(...[...root.querySelectorAll('.rp-no')].map((e) => parseInt(e.textContent, 10)).filter((x) => !isNaN(x)));
    const sec = (baslik, lead) => { no++; return section(String(no).padStart(2, '0'), baslik, lead); };
    const add = (s) => root.insertBefore(s, yon);

    // ---------- sandık / mahalle verisi ----------
    const PV = new Map(); // sid -> Map parti -> {pusula, oy}
    for (const r of raw('mv_parti')) if (ids.has(r.sid) && r.parti !== 'BAĞIMSIZ') { const m = PV.get(r.sid) || new Map(); m.set(r.parti, { pusula: r.pusula, oy: r.oy }); PV.set(r.sid, m); }
    const partiler = [...new Set([...PV.values()].flatMap((m) => [...m.keys()]))];
    const mahG = d3.groups(S, SE.bolge).map(([b, xs]) => {
      const kay = d3.sum(xs, (d) => d.kayitli), oy = d3.sum(xs, (d) => d.mv_oy_kullanan), gec = d3.sum(xs, (d) => d.mv_gecersiz_pusula);
      const po = new Map(); let tot = 0; for (const d of xs) for (const [pt, v] of PV.get(d.sid) || []) { po.set(pt, (po.get(pt) || 0) + v.oy); tot += v.oy; }
      const or = new Map([...po].map(([pt, v]) => [pt, SE.pct(v, tot)])); const srt = [...or].sort((x, y) => y[1] - x[1]);
      return { bolge: b, sandik: xs.length, kayitli: kay, oy, kullanmayan: kay - oy, katilim: SE.pct(oy, kay), gecersiz: SE.pct(gec, oy), or, birinci: srt[0]?.[0], birinciO: srt[0]?.[1], fark: srt.length > 1 ? Math.round((srt[0][1] - srt[1][1]) * 10) / 10 : null };
    }).filter((r) => r.kayitli > 0);

    // ---------- 2022 yerel seçimiyle karşılaştırma ----------
    const Y22 = (dash.data('yerel2022') || {}).data;
    if (Y22) {
      const Sa = raw('sandiklar'); const bel = SE.y22belediye(Sa, raw('bb'), Y22, p);
      if (bel.length) {
        const s = sec('2022 yerel seçimiyle karşılaştırma', '25 Aralık 2022 yerel seçimi ile 2026 karşılaştırması. Belediye toplamları resmi sonuçlardır; mahalle karşılaştırması iki seçimde de bulunan mahalle/köyler üzerindendir.');
        s.append(sub('Belediye başkanlığı', 'Kazananın partisi değişen belediyeler vurgulu.'));
        s.append(table([{ l: 'Belediye', f: 'belediye' }, { l: 'Kazanan 2022', f: (r) => `${r.kazanan22} (${r.parti22})` }, { l: 'Oran', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Kazanan 2026', f: (r) => (r.parti26 ? `${r.kazanan26} (${r.parti26})` : r.kazanan26) }, { l: 'Oran', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Katılım 22', f: 'kat22', num: 1, fmt: SE.p }, { l: 'Katılım 26', f: 'kat26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'kat_fark', num: 1, fmt: sg, cls: pos('kat_fark') }], bel, { rowCls: (r) => (r.partiDegisti ? 'me' : '') }));
        const ad = SE.y22bbAday(Sa, raw('bb'), Y22, p);
        if (ad.length) { s.append(sub('İki seçimde de başkan adayı olanlar')); s.append(table([{ l: 'Aday', f: 'aday' }, { l: 'Belediye', f: 'belediye' }, { l: 'Parti', f: 'parti' }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Sonuç 22', f: 'sonuc22' }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Sonuç 26', f: 'sonuc26' }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], ad)); }
        const bm = SE.y22bmu(Sa, raw('bmu_parti'), Y22, p);
        const kb = h('div', 'rp-keep'); kb.append(sub('Belediye meclisi: parti oranları', '2022: parti oyu = mühür + karma; 2026: mühür × aday sayısı (Yüksek Mahkeme hesabı).'));
        kb.append(table([{ l: 'Parti', f: 'parti' }, { l: '2022', f: 'o22', num: 1, fmt: SE.p }, { l: '2026', f: 'o26', num: 1, fmt: SE.p }, { l: 'Değişim (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], bm.partiler)); s.append(kb);
        const mh = SE.y22mahalle(Sa, raw('bb'), Y22, p).sort((x, y) => SE.trs(x.k, y.k));
        if (mh.length) { s.append(sub('Belediye başkanlığı: mahalle / köy bazında', 'Parti sütunları başkanlık oylarında partilerin oranının 2022’ye göre puan değişimidir. Birinci adayın partisi değişen yerler vurgulu.')); s.append(table([{ l: 'Mahalle / köy', f: 'k' }, { l: 'Birinci 2022', f: 'bp22' }, { l: 'Birinci 2026', f: 'bp26' }, { l: 'Katılım değ.', f: 'kat_fark', num: 1, fmt: sg, cls: pos('kat_fark') }, ...['CTP', 'UBP', 'TDP', 'DP', 'BAĞIMSIZ'].map((x) => ({ l: x === 'BAĞIMSIZ' ? 'Bağ.' : x, f: 'd_' + x, num: 1, fmt: sg, cls: pos('d_' + x) }))], mh, { rowCls: (r) => (r.degisti ? 'me' : '') })); }
        add(s);
      }
    }

    // ---------- Katılım analizi ----------
    {
      const s = sec('Katılım analizi', 'Katılım = milletvekilliği seçiminde oy kullanan ÷ kayıtlı seçmen. Oy kullanmayan = kayıtlı seçmen − oy kullanan.');
      const kay = d3.sum(S, (d) => d.kayitli), oy = d3.sum(S, (d) => d.mv_oy_kullanan);
      const yerel = d3.sum(S, (d) => d.yerel_oy_kullanan || 0), yerelKay = d3.sum(S.filter((d) => d.yerel_oy_kullanan != null), (d) => d.kayitli);
      s.append(kpis([['Kayıtlı seçmen', SE.n(kay)], ['Oy kullanan', SE.n(oy)], ['Oy kullanmayan', SE.n(kay - oy)], ['Katılım (MV)', SE.p(SE.pct(oy, kay))], ['Katılım (yerel)', yerelKay ? SE.p(SE.pct(yerel, yerelKay)) : '—']]));
      if (mahG.length > 1) {
        const srt = mahG.slice().sort((x, y) => x.katilim - y.katilim);
        const n = Math.min(10, Math.floor(srt.length / 2) || 1);
        const kb1 = h('div', 'rp-keep'); kb1.append(sub(`En düşük katılımlı ${n} mahalle / köy`), bars(srt.slice(0, n).map((r) => ({ label: kisa(r.bolge), value: r.katilim, text: SE.p(r.katilim), sub: `${SE.n(r.kullanmayan)} kişi oy kullanmadı`, color: RED })), { max: 100 })); s.append(kb1);
        const kb2 = h('div', 'rp-keep'); kb2.append(sub(`En yüksek katılımlı ${n} mahalle / köy`), bars(srt.slice(-n).reverse().map((r) => ({ label: kisa(r.bolge), value: r.katilim, text: SE.p(r.katilim), sub: `${SE.n(r.oy)} / ${SE.n(r.kayitli)}`, color: GREEN })), { max: 100 })); s.append(kb2);
        const kb3 = h('div', 'rp-keep'); kb3.append(sub('En çok seçmenin oy kullanmadığı 10 yer', 'Sayı olarak; büyük yerlerde katılımdaki küçük artış çok sayıda oy demektir.'), barsK(mahG.slice().sort((x, y) => y.kullanmayan - x.kullanmayan).slice(0, 10).map((r) => ({ label: kisa(r.bolge), value: r.kullanmayan, text: SE.n(r.kullanmayan), sub: `katılım ${SE.p(r.katilim)}`, color: GOLD })))); s.append(kb3);
      }
      const ks = S.filter((d) => d.kayitli > 0).map((d) => SE.pct(d.mv_oy_kullanan, d.kayitli));
      if (ks.length > 3) { const lo = Math.max(0, Math.floor((d3.min(ks) || 0) / 5) * 5); const kb = h('div', 'rp-keep'); kb.append(sub('Sandıkların katılım dağılımı', `Kaç sandığın hangi katılım aralığında (%) olduğu. Toplam ${ks.length} sandık.`), cols(hist(ks, 5, lo))); s.append(kb); }
      add(s);
    }

    // ---------- Parti karneleri ----------
    {
      const tot = new Map(); let T = 0; for (const m of PV.values()) for (const [pt, v] of m) { const t = tot.get(pt) || { oy: 0, pusula: 0 }; t.oy += v.oy; t.pusula += v.pusula; tot.set(pt, t); T += v.oy; }
      const list = [...tot].filter(([, v]) => v.oy > 0).sort((x, y) => y[1].oy - x[1].oy);
      const s = sec('Parti karneleri (milletvekilliği)', 'Her parti için seçili alandaki oranı, birinci olduğu yerler, en güçlü ve en zayıf mahalle/köyleri. Oranlar Yüksek Mahkeme hesabıyladır.');
      list.forEach(([pt, v], i) => {
        const box = h('div', 'rp-karne' + (i ? ' rp-pbreak' : '')); box.style.setProperty('--pc', SE.color(pt, i));
        box.append(h('h3', 'rp-karne-h', pt));
        const birinci = mahG.filter((r) => r.birinci === pt);
        const ws = mahG.filter((r) => r.or.has(pt)).sort((x, y) => y.or.get(pt) - x.or.get(pt));
        box.append(kpis([['Oran', SE.p(SE.pct(v.oy, T))], ['Mühürlü pusula', SE.n(v.pusula)], ['Sıra', `${i + 1} / ${list.length}`], ['Birinci olduğu yer', `${birinci.length} / ${mahG.length}`]]));
        if (ws.length > 1) {
          const n = Math.min(8, Math.ceil(ws.length / 2));
          box.append(sub(`En güçlü ${n} yer`), barsK(ws.slice(0, n).map((r) => ({ label: kisa(r.bolge), value: r.or.get(pt), text: SE.p(r.or.get(pt)), sub: r.birinci === pt ? 'birinci' : `birinci: ${r.birinci}`, color: GREEN })), { max: 100 }));
          box.append(sub(`En zayıf ${n} yer`), barsK(ws.slice(-n).reverse().map((r) => ({ label: kisa(r.bolge), value: r.or.get(pt), text: SE.p(r.or.get(pt)), sub: `birinci: ${r.birinci}`, color: RED })), { max: 100 }));
        }
        const yakin = mahG.filter((r) => r.birinci !== pt && r.or.has(pt) && r.birinciO - r.or.get(pt) < 5).sort((x, y) => (x.birinciO - x.or.get(pt)) - (y.birinciO - y.or.get(pt)));
        if (yakin.length) { box.append(sub('Birinciliğe 5 puandan az uzak olduğu yerler')); box.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Birinci', f: 'birinci' }, { l: 'Birinci oranı', f: 'birinciO', num: 1, fmt: SE.p }, { l: pt, f: (r) => r.or.get(pt), num: 1, fmt: SE.p }, { l: 'Fark (puan)', f: (r) => Math.round((r.birinciO - r.or.get(pt)) * 10) / 10, num: 1, fmt: SE.pp }], yakin)); }
        s.append(box);
      });
      add(s);
    }

    // ---------- Başkan adayları detayı ----------
    {
      const bb = raw('bb').filter((r) => ids.has(r.sid)); const bels = [...new Set(bb.map((r) => bySid.get(r.sid).belediye))].sort(SE.trs);
      if (bels.length) {
        const s = sec('Belediye başkan adayları detayı', 'Her belediyede adayların seçili alandaki mahalle/köy bazında oy oranları ve partisine göre farkları. Partisine göre fark: adayın oy oranı − partisinin aynı sandıklardaki milletvekilliği oranı.');
        const vsAll = SE.bbVsParti(raw('sandiklar'), raw('bb'), raw('mv_parti'), p, SE.bolge);
        bels.forEach((b, bi) => {
          const rows = bb.filter((r) => bySid.get(r.sid).belediye === b);
          const cand = d3.rollups(rows, (v) => ({ oy: d3.sum(v, (r) => r.oy), parti: v[0].parti }), (r) => r.aday).sort((x, y) => y[1].oy - x[1].oy);
          const T = d3.sum(cand, (c) => c[1].oy);
          const box = h('div', bi ? 'rp-pbreak' : ''); box.append(h('h3', 'rp-karne-h', b));
          box.append(barsK(cand.map(([n, v], i) => ({ label: n, value: SE.pct(v.oy, T), text: SE.p(SE.pct(v.oy, T)), sub: `${SE.n(v.oy)} oy${v.parti ? ' · ' + v.parti : ''}`, color: SE.color(v.parti, i) })), { max: 100 }));
          const mg = d3.groups(rows, (r) => SE.bolge(bySid.get(r.sid))).map(([k, v]) => { const t = d3.sum(v, (r) => r.oy); const o = { bolge: k, t }; for (const [n] of cand) o[n] = SE.pct(d3.sum(v.filter((r) => r.aday === n), (r) => r.oy), t); return o; }).sort((x, y) => SE.trs(x.bolge, y.bolge));
          if (mg.length > 1) { box.append(sub('Mahalle / köy bazında oy oranları', 'Her satırda en yüksek oran vurgulu.')); const cn = cand.map(([n]) => n); box.append(table([{ l: 'Mahalle / köy', f: (r) => r.bolge.split(' / ').pop() }, { l: 'Geçerli', f: 't', num: 1, fmt: SE.n }, ...cn.map((n) => ({ l: n, f: n, num: 1, fmt: SE.p, cls: (r) => (cn.every((x) => (r[x] ?? -1) <= (r[n] ?? -1)) ? 'lead' : '') }))], mg)); }
          const vs = vsAll.filter((r) => cand.some(([n]) => n === r.aday) && r.grup.startsWith(b + ' / '));
          if (vs.length) { box.append(sub('Adayın partisine göre farkı')); box.append(table([{ l: 'Mahalle / köy', f: (r) => r.grup.split(' / ').pop() }, { l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Aday oranı', f: 'aday_orani', num: 1, fmt: SE.p }, { l: 'Parti (MV)', f: 'parti_orani', num: 1, fmt: SE.p }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], vs.slice().sort((x, y) => SE.trs(x.grup, y.grup) || SE.trs(x.aday, y.aday)))); }
          s.append(box);
        });
        add(s);
      }
    }

    // ---------- Aday sıralamaları ----------
    {
      const s = sec('Aday sıralamaları', 'Seçili alandaki sandıklarda alınan tercihlere göre. Tercih oranı = tercih ÷ partisinin bu sandıklardaki mühürlü pusulası.');
      const all = raw('sandiklar'); const idx = []; all.forEach((d, i) => { if (ids.has(d.sid)) idx.push(i); });
      const pus = {}; for (const r of raw('mv_parti')) if (ids.has(r.sid)) pus[r.parti] = (pus[r.parti] || 0) + r.pusula;
      const mv = raw('mv_aday').map((c) => { const t = c.t.split(','); let tr = 0; for (const i of idx) tr += +t[i]; const pp = c.parti === 'BAĞIMSIZ' ? 0 : pus[c.parti] || 0; return { aday: c.aday, parti: c.parti, liste: c.liste, tercih: tr, oran: c.parti === 'BAĞIMSIZ' ? null : SE.pct(tr, pp), durum: c.secildi ? 'Seçildi' : '' }; }).filter((r) => r.tercih > 0).sort((x, y) => y.tercih - x.tercih);
      s.append(sub(`Milletvekili adayları (${mv.length})`, 'Bu alanda en az bir tercih alan tüm adaylar.'));
      s.append(table([{ l: 'Sıra', f: (r) => mv.indexOf(r) + 1, num: 1 }, { l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Liste', f: 'liste' }, { l: 'Tercih', f: 'tercih', num: 1, fmt: SE.n }, { l: 'Tercih oranı', f: 'oran', num: 1, fmt: SE.p }, { l: 'Durum', f: 'durum' }], mv));
      const belS = new Map(); all.forEach((d) => { if (!belS.has(d.belediye)) belS.set(d.belediye, []); belS.get(d.belediye).push(d); });
      const bpus = {}; for (const r of raw('bmu_parti')) if (ids.has(r.sid)) { const k = bySid.get(r.sid).belediye + '|' + r.parti; bpus[k] = (bpus[k] || 0) + r.pusula; }
      const bmu = raw('bmu_aday').map((c) => { const sc = belS.get(c.belediye) || []; const t = c.t.split(','); let tr = 0; sc.forEach((d, i) => { if (ids.has(d.sid)) tr += +t[i] || 0; }); const pp = c.parti === 'BAĞIMSIZ' ? 0 : bpus[c.belediye + '|' + c.parti] || 0; return { belediye: c.belediye, aday: c.aday, parti: c.parti, tercih: tr, oran: c.parti === 'BAĞIMSIZ' ? null : SE.pct(tr, pp), durum: c.secildi ? 'Seçildi' : '' }; }).filter((r) => r.tercih > 0);
      for (const [b, xs] of d3.groups(bmu, (r) => r.belediye).sort((x, y) => SE.trs(x[0], y[0]))) {
        xs.sort((x, y) => y.tercih - x.tercih); const box = h('div', 'rp-pbreak');
        box.append(sub(`${b}: belediye meclisi adayları (${xs.length})`)); box.append(table([{ l: 'Sıra', f: (r) => xs.indexOf(r) + 1, num: 1 }, { l: 'Aday', f: 'aday' }, { l: 'Parti', f: 'parti' }, { l: 'Tercih', f: 'tercih', num: 1, fmt: SE.n }, { l: 'Tercih oranı', f: 'oran', num: 1, fmt: SE.p }, { l: 'Durum', f: 'durum' }], xs));
        s.append(box);
      }
      add(s);
    }

    // ---------- Sandık bazında döküm ----------
    {
      const s = sec('Sandık bazında döküm', 'Her sandıkta kayıtlı seçmen, katılım, geçersiz oy oranı ve milletvekilliğinde birinci parti ile oranı.');
      const leg = h('div', 'rp-sdr rp-sdr6 rp-sdl'); for (const t of ['No', 'Kayıtlı', 'Katılım', 'Geçersiz', 'Birinci', 'Oran']) leg.append(h('span', null, t));
      const sd = h('div', 'rp-sd');
      const gs = d3.groups(S.slice().sort((x, y) => SE.trs(SE.bolge(x), SE.bolge(y)) || x.sandik - y.sandik), SE.bolge);
      for (const [b, xs] of gs) {
        const gdiv = h('div', 'rp-sdg' + (xs.length <= 12 ? ' rp-keep' : '')); gdiv.append(h('div', 'rp-sdh', b));
        for (const d of xs) {
          const m = PV.get(d.sid) || new Map(); const t = d3.sum([...m.values()], (v) => v.oy); const top = [...m].sort((x, y) => y[1].oy - x[1].oy)[0];
          const r = h('div', 'rp-sdr rp-sdr6'); r.append(h('span', null, String(d.sandik)), h('span', null, SE.n(d.kayitli)), h('span', null, SE.p(SE.pct(d.mv_oy_kullanan, d.kayitli))), h('span', null, SE.p(SE.pct(d.mv_gecersiz_pusula, d.mv_oy_kullanan))), h('span', null, top && top[1].oy ? top[0] : '—'), h('span', null, top && t ? SE.p(SE.pct(top[1].oy, t)) : '—'));
          gdiv.append(r);
        }
        sd.append(gdiv);
      }
      s.append(leg, sd); add(s);
    }

    if (Y22) { const ul = yon.querySelector('.rp-ul'); if (ul) ul.insertBefore(h('li', null, '2022 yerel seçim verisi: Yüksek Seçim Kurulu’nun yayımladığı Yüksek Mahkeme sandık bazında sonuç dosyalarıdır (25 Aralık 2022). Mahalle eşleşmesi yapılamayan 7 sandık (Lapta’da mahalle adı boş 1, İplikpazarı 1, Cevizli 3, Kuruova 1, Taşlıca 1) mahalle kıyasına alınmamıştır; belediye toplamlarında resmi sonuçlar kullanılmıştır.'), ul.lastElementChild); }
    // ---------- içindekiler + işaretler ----------
    const pg = SE.tocPages || {};
    const hd = h('header', 'rp-sh'); hd.append(h('span', 'rp-no', ''), h('h2', null, 'İçindekiler')); tocSec.append(hd);
    const ol = h('div', 'rp-tocl');
    for (const sh of root.querySelectorAll('section .rp-sh')) {
      if (sh.parentElement === tocSec) continue;
      const id = sh.querySelector('.rp-no').textContent; const key = id === '—' ? 'Y' : id;
      sh.append(h('span', 'rp-mk', `§S${key}§`));
      const r = h('div', 'rp-tocr'); r.append(h('span', 'rp-tocn', id), h('span', 'rp-toct', sh.querySelector('h2').textContent), h('i'), h('b', null, pg[key] ? String(pg[key]) : '')); ol.append(r);
    }
    tocSec.append(ol);
    const ab = h('div', 'rp-about'); ab.append(h('h3', null, 'Bu rapor hakkında'), h('p', null, `${ad} için hazırlanan bu rapor, 6 Aralık 2026 seçimlerinin sandık bazındaki resmi sonuçlarından hesaplanmıştır. Raporda tüm seçimlerin sonuçları, katılım analizi, parti karneleri, başkan adaylarının mahalle bazında sonuçları, aday sıralamaları, çekişmeli yerler, 2022 karşılaştırması ve sandık bazında döküm yer alır.`)); tocSec.append(ab);
    return root;
  };
})();
