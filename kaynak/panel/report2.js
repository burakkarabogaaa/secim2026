// Tek aday için ayrıntılı (premium) rapor
(function () {
  const R = SE.RP; const { h, section, sub, kpis, bars, table, findings, sg, pos } = R;
  const sgn = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + SE.n(v));
  const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  const GREEN = '#2f9e6f', RED = '#c0504d', GOLD = '#c8962e', GREY = '#7d8aa3';

  // ---------- model ----------
  SE.adayModel = (c, DS, all) => {
    const k = c.kod.split('|').slice(1).join('|');
    const isList = c.tur === 'mv' || c.tur === 'bmu';
    const m = { c, isList, sandik: [], mahalle: [], members: [], me: null };
    if (isList) {
      const me = SE.adayDokum(c.tur, k, DS, all).c; m.meRow = me;
      const scope = (c.tur === 'mv' ? DS.sandiklar : DS.sandiklar.filter((d) => d.belediye === me.belediye)).map((d, i) => [d, i]);
      const indep = me.parti === 'BAĞIMSIZ'; m.indep = indep;
      let mem = indep ? [me] : (c.tur === 'mv' ? DS.mv_aday.filter((x) => x.liste === me.liste && x.parti === me.parti) : DS.bmu_aday.filter((x) => x.belediye === me.belediye && x.parti === me.parti));
      mem = mem.slice().sort((a, b) => b.toplam - a.toplam);
      const TT = new Map(mem.map((x) => [x, x.t.split(',').map(Number)]));
      const pus = new Map(); for (const r of (c.tur === 'mv' ? DS.mv_parti : DS.bmu_parti)) if (r.parti === me.parti) pus.set(r.sid, r.pusula);
      const mi = mem.indexOf(me);
      m.members = mem.map((x) => ({ aday: x.aday, toplam: x.toplam, tercih: x.tercih, secildi: x.secildi, parti: x.parti })); m.me = mi;
      for (const [d, i] of scope) {
        const pp = indep ? 0 : pus.get(d.sid) || 0; const mt = mem.map((x) => TT.get(x)[i] || 0); const my = mt[mi];
        m.sandik.push({ sid: d.sid, ilce: d.ilce, bolge: SE.bolge(d), taban: pp, oy: pp + my, deger: my, mt, sira: 1 + mt.filter((v) => v > my).length });
      }
    } else {
      const rows = c.tur === 'bb' ? DS.bb : c.tur === 'muhtar' ? DS.muhtar : DS.ihtiyar; const [unit, aday] = k.split(' | ');
      const per = new Map(), tot = new Map(), part = new Map();
      for (const r of rows) {
        const d = all.get(r.sid); if (c.tur === 'bb' ? d.belediye !== unit : r.cevre !== unit) continue;
        const s = per.get(r.sid) || new Map(); s.set(r.aday, (s.get(r.aday) || 0) + r.oy); per.set(r.sid, s);
        tot.set(r.aday, (tot.get(r.aday) || 0) + r.oy); if (r.parti) part.set(r.aday, r.parti);
      }
      const mem = [...tot].sort((a, b) => b[1] - a[1]).map(([a, t]) => ({ aday: a, toplam: t, parti: part.get(a) || '' }));
      const mi = mem.findIndex((x) => x.aday === aday); m.members = mem; m.me = mi;
      for (const d of DS.sandiklar) {
        const s = per.get(d.sid); if (!s) continue; const mt = mem.map((x) => s.get(x.aday) || 0); const my = mt[mi]; const tb = d3.sum(mt);
        m.sandik.push({ sid: d.sid, ilce: d.ilce, bolge: SE.bolge(d), taban: tb, oy: my, deger: my, mt, sira: 1 + mt.filter((v) => v > my).length });
      }
    }
    const n = m.members.length; const g = new Map();
    for (const s of m.sandik) {
      const a = g.get(s.bolge) || { bolge: s.bolge, sandik: 0, taban: 0, oy: 0, deger: 0, mt: new Array(n).fill(0) };
      a.sandik++; a.taban += s.taban; a.oy += s.oy; a.deger += s.deger; s.mt.forEach((v, j) => (a.mt[j] += v)); g.set(s.bolge, a);
    }
    for (const s of m.sandik) s.oran = SE.pct(s.deger, s.taban);
    m.mahalle = [...g.values()].map((a) => {
      const o = { ...a, oran: SE.pct(a.deger, a.taban) };
      if (m.isList && !m.indep && n > 0) { const avg = d3.sum(a.mt) / n; o.ortT = avg; o.ort = SE.pct(avg, a.taban); o.fark = o.oran != null && o.ort != null ? r1(o.oran - o.ort) : null; o.pot = Math.max(0, Math.round(avg - a.deger)); }
      o.sira = 1 + a.mt.filter((v) => v > a.deger).length;
      return o;
    });
    // başkan adayı: partisinin MV oranına göre
    if (c.tur === 'bb' && c.parti && SE.PARTI.includes(c.parti) && c.parti !== 'BAĞIMSIZ') {
      const vs = SE.bbVsParti(DS.sandiklar, DS.bb, DS.mv_parti, { secim: ['belediye:' + c.birim] }, SE.bolge).filter((r) => r.aday === c.aday);
      const vm = new Map(vs.map((r) => [r.grup, r]));
      for (const o of m.mahalle) { const v = vm.get(o.bolge); if (!v) continue; o.ort = v.parti_orani; o.fark = v.fark; o.pot = v.parti_orani != null && v.aday_orani != null ? Math.max(0, Math.round(((v.parti_orani - v.aday_orani) / 100) * o.taban)) : 0; }
      m.partiKiyas = vs.length > 0;
    }
    m.partiKiyas = m.partiKiyas || (m.isList && !m.indep && n > 1);
    // rakipler: sıralamada hemen üstü ve altı
    const mi = m.me; const rv = [];
    if (mi > 0) rv.push(mi - 1); if (mi + 1 < n) rv.push(mi + 1); if (rv.length < 2 && mi + 2 < n) rv.push(mi + 2); if (rv.length < 2 && mi - 2 >= 0) rv.unshift(mi - 2);
    m.rivals = m.indep ? [] : rv;
    // seçilme farkı
    if (m.isList && !m.indep) {
      const seats = m.members.filter((x) => x.secildi).length; m.seats = seats; const me = m.members[mi];
      if (seats === 0) m.secim = { tip: 'yok' };
      else if (me.secildi) { const nx = m.members[seats]; m.secim = { tip: 'secildi', diger: nx, fark: nx ? me.toplam - nx.toplam : null }; }
      else { const ls = m.members[seats - 1]; m.secim = { tip: 'secilemedi', diger: ls, fark: ls.toplam - me.toplam }; }
    } else if (c.tur === 'bb' || c.tur === 'muhtar') {
      const T = d3.sum(m.members, (x) => x.toplam); const me = m.members[mi];
      if (mi === 0) { const nx = m.members[1]; m.secim = { tip: 'kazandi', diger: nx, fark: nx ? me.toplam - nx.toplam : null, puan: nx ? r1(SE.pct(me.toplam - nx.toplam, T)) : null }; }
      else { const w = m.members[0]; m.secim = { tip: 'kaybetti', diger: w, fark: w.toplam - me.toplam, puan: r1(SE.pct(w.toplam - me.toplam, T)) }; }
      m.T = T;
    }
    return m;
  };

  // ---------- yapı taşları ----------
  const cols = (bins, opt = {}) => {
    const w = h('div', 'rp-cols'); const max = d3.max(bins, (b) => b.value) || 1;
    for (const b of bins) { const c = h('div', 'rp-col'); const bar = h('i'); bar.style.height = Math.max(b.value ? 2 : 0, (100 * b.value) / max) + '%'; bar.style.background = b.color || '#2c4a86'; const v = h('b', null, b.value ? SE.n(b.value) : ''); const box = h('div', 'rp-colb'); box.append(v, bar); c.append(box, h('span', null, b.label)); w.append(c); }
    if (opt.note) { const f = h('div', 'rp-colwrap'); f.append(w, h('p', 'rp-note', opt.note)); return f; }
    return w;
  };
  const barsK = (rows, opt) => { const b = bars(rows, opt); if (rows.length <= 25) b.classList.add('rp-keep'); return b; };
  const mk = (no) => h('span', 'rp-mk', `§S${no}§`);
  const coverAday = (c, m, items) => {
    const cv = h('section', 'rp-cover rp-cv2'); const col = SE.color(c.parti || 'BAĞIMSIZ'); cv.style.setProperty('--pc', col);
    const top = h('div', 'rp-cv-top'); top.append(h('span', 'rp-cv-eyebrow', 'Kişiye özel aday analiz raporu'), h('span', 'rp-cv-tag', '6 Aralık 2026 seçimleri'));
    const mid = h('div', 'rp-cv-mid');
    const chip = h('div', 'rp-cv-chips'); chip.append(h('span', 'rp-chip', c.turAd)); if (c.parti) { const pc = h('span', 'rp-chip rp-chip-p', c.parti); chip.append(pc); } chip.append(h('span', 'rp-chip', c.birim));
    mid.append(chip, h('h1', 'rp-cv-title', c.aday), h('p', 'rp-cv-sub', c.durum ? `${c.durum} · ${c.rakip ? c.sira + '. sıra, ' + c.rakip : ''}` : ''));
    const g = h('div', 'rp-cv-kpis'); for (const [l, v] of items) { const d = h('div'); d.append(h('span', null, l), h('b', null, v)); g.append(d); } mid.append(g);
    const bot = h('div', 'rp-cv-bot'); bot.append(h('b', null, R.HAZIRLAYAN), h('span', null, `Rapor tarihi: ${R.bugun()} · Kaynak: Yüksek Mahkeme Bilgi İşlem Merkezi sonuç belgeleri`));
    cv.append(top, mid, bot); return cv;
  };

  // ---------- rapor ----------
  SE.adayPremium = (c, DS, all) => {
    const m = SE.adayModel(c, DS, all); const L = m.isList; const me = m.members[m.me] || {};
    const root = h('div', 'rp'); const toc = []; let no = 0;
    const sec = (baslik, lead) => { no++; const id = String(no).padStart(2, '0'); toc.push([id, baslik]); const s = section(id, baslik, lead); s.querySelector('.rp-sh').append(mk(id)); return s; };
    const birimAd = L ? (c.tur === 'mv' ? c.birim : c.birim + ' belediyesi') : c.birim;
    const oranAd = c.oranAd; const degerAd = L ? 'Tercih' : 'Oy';
    const lbl = (r) => (c.tur === 'mv' ? r.bolge : r.bolge.split(' / ').pop());
    const mah = m.mahalle.filter((r) => r.taban > 0 && r.oran != null);
    const srt = mah.slice().sort((a, b) => b.oran - a.oran);
    const K22 = c.tur === 'mv' ? (() => { const K = dash.data('kiyas2022').data; const kod26 = c.kod.split('|').slice(1).join('|'); const a = K && K.adaylar.find((x) => x.kod26 === kod26); return a ? { K, kod26, a } : null; })() : null;

    // kapak
    const cvK = [['Toplam oy', SE.n(c.toplam)]]; if (L) cvK.push(['Tercih', SE.n(c.tercih)]); cvK.push([oranAd, SE.p(c.oran)]); cvK.push(['Sıra', c.sira ? `${c.sira} / ${m.members.length}` : '—']);
    root.append(coverAday(c, m, cvK));
    const tocSec = h('section', 'rp-sec rp-toc'); root.append(tocSec);

    // 01 Yönetici özeti
    const s1 = sec('Yönetici özeti', 'Bu sayfa adayın sonucunu ve raporun öne çıkan bulgularını özetler. Tüm rakamlar Yüksek Mahkeme’nin sandık bazındaki sonuç belgelerinden hesaplanmıştır.');
    const kk = [['Toplam oy', SE.n(c.toplam)]]; if (L) kk.push(['Tercih', SE.n(c.tercih)]); kk.push([oranAd, SE.p(c.oran)], [L ? 'Liste içi sıra' : 'Sıra', c.sira ? `${c.sira} / ${m.members.length}` : '—']);
    if (c.durum) kk.push(['Durum', c.durum]);
    if (m.secim && m.secim.fark != null) kk.push([m.secim.tip === 'secildi' || m.secim.tip === 'kazandi' ? 'Öndeki fark' : 'Eksik kalan oy', SE.n(m.secim.fark)]);
    kk.push(['Mahalle / köy', SE.n(mah.length)], ['Sandık', SE.n(m.sandik.length)]);
    s1.append(kpis(kk));
    const F = [];
    if (m.secim) {
      const sx = m.secim;
      if (sx.tip === 'secildi') F.push({ baslik: 'Seçilme durumu', deger: sx.diger ? `${SE.n(sx.fark)} oy önde` : 'Seçildi', aciklama: sx.diger ? `Partisi bu listeden ${m.seats} sandalye kazandı. Seçilemeyen ilk aday ${sx.diger.aday} (${SE.n(sx.diger.toplam)} oy).` : `Partisi bu listeden ${m.seats} sandalye kazandı; listedeki tüm adaylar seçildi.` });
      if (sx.tip === 'secilemedi') F.push({ baslik: 'Seçilme durumu', deger: `${SE.n(sx.fark)} oy eksik`, aciklama: `Partisi bu listeden ${m.seats} sandalye kazandı. Son seçilen aday ${sx.diger.aday} (${SE.n(sx.diger.toplam)} oy). Aynı listede mühür oyu herkes için aynı olduğundan fark tamamen tercih farkıdır.` });
      if (sx.tip === 'yok') F.push({ baslik: 'Seçilme durumu', deger: 'Partisi sandalye kazanamadı', aciklama: `Partisi ${birimAd} için sandalye kazanamadığı için listeden kimse seçilemedi.` });
      if (sx.tip === 'kazandi') F.push({ baslik: 'Seçim sonucu', deger: sx.diger ? `${SE.n(sx.fark)} oy önde` : 'Kazandı', aciklama: sx.diger ? `İkinci aday ${sx.diger.aday}; fark geçerli oyların ${SE.pp(sx.puan)} puanı.` : 'Yarışta tek aday.' });
      if (sx.tip === 'kaybetti') F.push({ baslik: 'Seçim sonucu', deger: `${SE.n(sx.fark)} oy geride`, aciklama: `Kazanan ${sx.diger.aday} (${SE.n(sx.diger.toplam)} oy); fark geçerli oyların ${SE.pp(sx.puan)} puanı.` });
    }
    if (srt.length > 1) {
      F.push({ baslik: 'En güçlü mahalle / köy', deger: `${lbl(srt[0])} · ${SE.p(srt[0].oran)}`, aciklama: `${SE.n(srt[0].deger)} ${degerAd.toLowerCase()}, ${srt[0].sandik} sandık.` });
      const z = srt[srt.length - 1]; F.push({ baslik: 'En zayıf mahalle / köy', deger: `${lbl(z)} · ${SE.p(z.oran)}`, aciklama: `${SE.n(z.deger)} ${degerAd.toLowerCase()}, ${z.sandik} sandık.` });
      const top3 = mah.slice().sort((a, b) => b.deger - a.deger).slice(0, 3); const tot = d3.sum(mah, (r) => r.deger);
      if (tot > 0) F.push({ baslik: `${degerAd}lerin geldiği yerler`, deger: `İlk 3 yer: ${SE.p(SE.pct(d3.sum(top3, (r) => r.deger), tot))}`, aciklama: top3.map((r) => `${lbl(r)} ${SE.n(r.deger)}`).join(', ') + '.' });
    }
    const ilceD = (() => { if (c.tur !== 'mv') return null; const g = new Map(); for (const x of m.sandik) { const a = g.get(x.ilce) || { ilce: x.ilce, deger: 0, taban: 0, sandik: 0 }; a.deger += x.deger; a.taban += x.taban; a.sandik++; g.set(x.ilce, a); } return [...g.values()].map((a) => ({ ...a, oran: SE.pct(a.deger, a.taban) })).sort((a, b) => b.deger - a.deger); })();
    if (ilceD && m.meRow && c.tercih) { const own = ilceD.find((a) => a.ilce === m.meRow.liste); const ow = own ? own.deger : 0; F.push({ baslik: 'Tercihlerin ilçelere göre kaynağı', deger: `Kendi ilçesi dışından: ${SE.p(SE.pct(c.tercih - ow, c.tercih))}`, aciklama: `${SE.n(c.tercih)} tercihin ${SE.n(ow)} tanesi ${m.meRow.liste} ilçesindeki sandıklardan, ${SE.n(c.tercih - ow)} tanesi diğer ilçelerden geldi.` }); }
    if (m.partiKiyas) {
      const w = mah.filter((r) => r.fark != null); const up = w.filter((r) => r.fark > 0).length; const pot = d3.sum(w, (r) => r.pot || 0);
      if (w.length) F.push({ baslik: L ? 'Liste ortalamasına göre' : 'Partisine göre', deger: `${up} / ${w.length} yerde üstünde`, aciklama: L ? `Adayın tercih oranı ${w.length} mahalle/köyün ${up} tanesinde partisinin bu listedeki aday ortalamasının üstünde.` : `Adayın oy oranı ${w.length} mahalle/köyün ${up} tanesinde partisinin aynı sandıklardaki milletvekilliği oranının üstünde.` });
      if (pot > 0) { const best = w.slice().sort((a, b) => b.pot - a.pot)[0]; F.push({ baslik: 'Ulaşılabilir ek oy', deger: `${SE.n(pot)} ${L ? 'tercih' : 'oy'}`, aciklama: `Ortalamanın altında kalınan her yerde ortalamaya ulaşılsaydı alınacak ek ${L ? 'tercih' : 'oy'}. En büyük pay: ${lbl(best)} (${SE.n(best.pot)}).` }); }
    }
    if (m.rivals.length) {
      const rj = m.rivals[0]; const rv = m.members[rj]; const onde = mah.filter((r) => r.mt[m.me] > r.mt[rj]).length, geri = mah.filter((r) => r.mt[m.me] < r.mt[rj]).length;
      F.push({ baslik: 'En yakın rakip', deger: `${rv.aday}`, aciklama: `Toplam fark ${sgn(me.toplam - rv.toplam)} oy. Aday ${onde} mahalle/köyde önde, ${geri} yerde geride.` });
    }
    if (K22) F.push({ baslik: '2022 ile kıyas', deger: `Tercih ${sgn(K22.a.tercih26 - K22.a.tercih22)}`, aciklama: `2022’de ${K22.a.parti22} ${K22.a.liste22} listesinden ${SE.n(K22.a.tercih22)} tercih; 2026’da ${SE.n(K22.a.tercih26)}.` });
    s1.append(sub('Öne çıkan bulgular'), findings(F)); root.append(s1);

    // 02 Sonuç ve seçilme farkı
    const s2 = sec(L ? 'Sonuç ve seçilme farkı' : 'Sonuç ve yarıştaki yeri', L ? 'Parti listesindeki sıra toplam oya (mühür + tercih) göredir. Partinin kazandığı sandalye sayısı kadar aday, en çok oy alandan başlayarak seçilir.' : 'Yarıştaki tüm adayların toplam oyu ve oranı.');
    if (L && m.secim && m.secim.tip !== 'yok' && !m.indep) {
      const sx = m.secim; s2.append(kpis([['Partinin sandalyesi', SE.n(m.seats)], [sx.tip === 'secildi' ? 'Seçilemeyen ilk aday' : 'Son seçilen aday', sx.diger ? sx.diger.aday : '—'], ['Onun oyu', sx.diger ? SE.n(sx.diger.toplam) : '—'], [sx.tip === 'secildi' ? 'Öndeki fark' : 'Eksik kalan oy', sx.fark != null ? SE.n(sx.fark) : '—']]));
    }
    if (!L && m.secim) s2.append(kpis([['Toplam geçerli oy', SE.n(m.T)], [m.secim.tip === 'kazandi' ? 'İkinci aday' : 'Kazanan', m.secim.diger ? m.secim.diger.aday : '—'], ['Fark (oy)', m.secim.fark != null ? SE.n(m.secim.fark) : '—'], ['Fark (puan)', m.secim.puan != null ? SE.pp(m.secim.puan) : '—']]));
    if (L) {
      s2.append(sub('Parti listesindeki tüm adaylar', 'Tercih oranı = tercih ÷ partinin bu listedeki mühürlü pusulası.'));
      const T = d3.sum(m.sandik, (s) => s.taban);
      s2.append(barsK(m.members.map((x, i) => ({ label: `${i + 1}. ${x.aday}`, value: SE.pct(x.tercih, T) || 0, text: SE.p(SE.pct(x.tercih, T)), sub: `${SE.n(x.tercih)} tercih · ${SE.n(x.toplam)} toplam${x.secildi ? ' · seçildi' : ''}`, color: i === m.me ? GOLD : x.secildi ? '#2c4a86' : GREY }))));
    } else {
      const T = m.T || d3.sum(m.members, (x) => x.toplam);
      s2.append(barsK(m.members.map((x, i) => ({ label: `${i + 1}. ${x.aday}`, value: SE.pct(x.toplam, T), text: SE.p(SE.pct(x.toplam, T)), sub: SE.n(x.toplam) + ' oy' + (x.parti ? ' · ' + x.parti : ''), color: i === m.me ? GOLD : GREY })), { max: 100 }));
    }
    root.append(s2);

    // 03 Rakip kıyası
    if (m.rivals.length && mah.length) {
      const s3 = sec('Rakip kıyası', L ? 'Parti listesinde sıralamada hemen önündeki ve arkasındaki adaylarla mahalle/köy bazında karşılaştırma. Aynı listede mühür oyu herkes için aynı olduğundan aradaki fark tamamen tercih farkıdır.' : 'Sıralamada en yakın adaylarla mahalle/köy bazında karşılaştırma.');
      for (const rj of m.rivals) { const rv = m.members[rj]; const onde = mah.filter((r) => r.mt[m.me] > r.mt[rj]).length; s3.append(kpis([[`Rakip (${rj + 1}. sıra)`, rv.aday], ['Rakibin toplamı', SE.n(rv.toplam)], ['Fark', sgn(me.toplam - rv.toplam)], ['Önde olunan yer', `${onde} / ${mah.length}`]])); }
      const rcols = m.rivals.flatMap((rj) => [{ l: m.members[rj].aday, f: (r) => r.mt[rj], num: 1, fmt: SE.n }, { l: 'Fark', f: (r) => r.mt[m.me] - r.mt[rj], num: 1, fmt: sgn, cls: (r) => (r.mt[m.me] - r.mt[rj] > 0 ? 'pos' : r.mt[m.me] - r.mt[rj] < 0 ? 'neg' : '') }]);
      s3.append(sub(`Mahalle / köy bazında ${degerAd.toLowerCase()} karşılaştırması`, `Sütunlar adayın ve rakiplerin ${degerAd.toLowerCase()} sayısıdır; fark = aday − rakip.`));
      s3.append(table([{ l: 'Mahalle / köy', f: lbl }, { l: 'Aday', f: (r) => r.mt[m.me], num: 1, fmt: SE.n }, ...rcols], mah.filter((r) => r.mt[m.me] > 0 || m.rivals.some((j) => r.mt[j] > 0)).sort((a, b) => SE.trs(a.bolge, b.bolge))));
      const rj = m.rivals[0]; const diffs = mah.map((r) => ({ bolge: r.bolge, d: r.mt[m.me] - r.mt[rj] })).sort((a, b) => b.d - a.d);
      const pl = diffs.filter((x) => x.d > 0).slice(0, 8), mi = diffs.filter((x) => x.d < 0).reverse().slice(0, 8);
      const kb = h('div', 'rp-keep'); s3.append(kb); kb.append(sub(`${m.members[rj].aday} ile farkın kaynağı`, 'Farkın en çok açıldığı (yeşil) ve kapandığı (kırmızı) yerler.'));
      const mx = d3.max(diffs, (x) => Math.abs(x.d)) || 1;
      kb.append(barsK([...pl.map((x) => ({ label: lbl(x), value: x.d, text: sgn(x.d), color: GREEN })), ...mi.map((x) => ({ label: lbl(x), value: -x.d, text: sgn(x.d), color: RED }))], { max: mx }));
      root.append(s3);
    }

    // 04 Partiye göre performans ve hedef mahalleler
    if (m.partiKiyas && mah.some((r) => r.fark != null)) {
      const s4 = sec(L ? 'Liste ortalamasına göre performans' : 'Partisine göre performans', L ? 'Her mahalle/köyde adayın tercih oranı, partisinin bu listedeki adaylarının ortalama tercih oranıyla karşılaştırılır. Ek tercih: adayın ortalamaya ulaşması için o yerde gereken tercih sayısı.' : 'Adayın oy oranı, partisinin aynı sandıklardaki milletvekilliği oranıyla karşılaştırılır. Ek oy: adayın partisinin oranına ulaşması için o yerde gereken oy sayısı.');
      const w = mah.filter((r) => r.fark != null); const pot = d3.sum(w, (r) => r.pot || 0);
      s4.append(kpis([['Ortalamanın üstünde', `${w.filter((r) => r.fark > 0).length} yer`], ['Ortalamanın altında', `${w.filter((r) => r.fark < 0).length} yer`], [L ? 'Ulaşılabilir ek tercih' : 'Ulaşılabilir ek oy', SE.n(pot)]]));
      const hedef = w.filter((r) => r.pot > 0).sort((a, b) => b.pot - a.pot).slice(0, 10);
      if (hedef.length) { s4.append(sub('Hedef mahalleler / köyler', `Ortalamaya ulaşıldığında en çok ek ${L ? 'tercih' : 'oy'} getirecek 10 yer.`)); s4.append(barsK(hedef.map((r) => ({ label: lbl(r), value: r.pot, text: '+' + SE.n(r.pot), sub: `aday ${SE.p(r.oran)} · ortalama ${SE.p(r.ort)}`, color: GOLD })))); }
      s4.append(sub('Tüm mahalle / köyler', 'Farka göre sıralı; artı fark: aday ortalamanın üstünde.'));
      s4.append(table([{ l: 'Mahalle / köy', f: lbl }, { l: L ? 'Parti pusulası' : 'Geçerli oy', f: 'taban', num: 1, fmt: SE.n }, { l: 'Aday', f: 'oran', num: 1, fmt: SE.p }, { l: L ? 'Liste ort.' : 'Parti (MV)', f: 'ort', num: 1, fmt: SE.p }, { l: 'Fark (puan)', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }, { l: L ? 'Ek tercih' : 'Ek oy', f: 'pot', num: 1, fmt: (v) => (v ? '+' + SE.n(v) : '—') }], w.slice().sort((a, b) => b.fark - a.fark)));
      root.append(s4);
    }

    // 05 Grafikler
    if (mah.length > 1) {
      const s5 = sec('Grafiklerle sonuçlar', null);
      s5.append(sub(`Mahalle / köy sıralaması (${oranAd.toLowerCase()})`, m.partiKiyas ? 'Yeşil: ortalamanın üstü, kırmızı: altı.' : null));
      const rk = srt.length > 40 ? [...srt.slice(0, 20), ...srt.slice(-10)] : srt; if (srt.length > 40) s5.lastChild.append(h('p', null, `${srt.length} yerin en yüksek 20 ve en düşük 10 tanesi; tamamı mahalle/köy tablosundadır.`));
      s5.append(barsK(rk.map((r) => ({ label: lbl(r), value: r.oran, text: SE.p(r.oran), sub: SE.n(r.deger) + ' ' + degerAd.toLowerCase(), color: r.fark == null ? '#2c4a86' : r.fark >= 0 ? GREEN : RED })), { max: Math.max(...srt.map((r) => r.oran), 1) }));
      if (ilceD) { s5.append(sub('Tercihlerin ilçelere dağılımı', 'Oran = o ilçedeki tercih ÷ partinin o ilçedeki mühürlü pusulası.')); s5.append(barsK(ilceD.map((a) => ({ label: a.ilce, value: SE.pct(a.deger, c.tercih) || 0, text: SE.p(SE.pct(a.deger, c.tercih)), sub: `${SE.n(a.deger)} tercih · oran ${SE.p(a.oran)}`, color: a.ilce === m.meRow.liste ? GOLD : '#2c4a86' })))); }
      const tot = d3.sum(mah, (r) => r.deger);
      if (tot > 0) { const tp = mah.slice().sort((a, b) => b.deger - a.deger).slice(0, 12); s5.append(sub(`${degerAd}lerin mahalle / köylere dağılımı`, `Adayın toplam ${degerAd.toLowerCase()} sayısının yüzde kaçının nereden geldiği (ilk 12).`)); s5.append(barsK(tp.map((r) => ({ label: lbl(r), value: SE.pct(r.deger, tot), text: SE.p(SE.pct(r.deger, tot)), sub: SE.n(r.deger), color: '#2c4a86' })))); }
      const ss = m.sandik.filter((s) => s.taban > 0 && s.oran != null);
      if (ss.length > 3) {
        const mxo = d3.max(ss, (s) => s.oran); const step = mxo > 60 ? 10 : mxo > 25 ? 5 : mxo > 10 ? 2 : 1; const nb = Math.min(12, Math.floor(mxo / step) + 1);
        const bins = d3.range(nb).map((i) => ({ label: i === nb - 1 ? `${i * step}+` : `${i * step}–${(i + 1) * step}`, value: 0 }));
        for (const s of ss) bins[Math.min(nb - 1, Math.floor(s.oran / step))].value++;
        s5.append(sub('Sandıkların dağılımı', `Kaç sandıkta hangi ${oranAd.toLowerCase()} aralığında (%) olunduğu. Toplam ${ss.length} sandık.`)); s5.append(cols(bins));
      }
      root.append(s5);
    }

    // 2022
    if (K22) {
      const s6 = sec('2022 seçimiyle karşılaştırma', `2022’de ${K22.a.parti22} ${K22.a.liste22} listesinden aday. Tercih oranı = tercih ÷ partisinin mühürlü pusulası; karşılaştırma mahalle/köy düzeyindedir.`);
      const det = SE.k22adayDetay(DS.sandiklar, DS.mv_parti, DS.mv_aday, K22.K, { secim: [] }, K22.kod26).filter((r) => r.tercih22 || r.tercih26);
      s6.append(kpis([['Toplam oy 2022', SE.n(K22.a.toplam22)], ['Toplam oy 2026', SE.n(K22.a.toplam26)], ['Tercih 2022', SE.n(K22.a.tercih22)], ['Tercih 2026', SE.n(K22.a.tercih26)]]));
      s6.append(table([{ l: 'Mahalle / köy', f: 'k' }, { l: 'Tercih 22', f: 'tercih22', num: 1, fmt: SE.n }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Tercih 26', f: 'tercih26', num: 1, fmt: SE.n }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], det));
      root.append(s6);
    }

    // 2022 yerel seçim (başkan ve meclis adayları)
    const Y22 = (dash.data('yerel2022') || {}).data; let y22var = false;
    if (Y22 && c.tur === 'bb') {
      const row = SE.y22bbAday(DS.sandiklar, DS.bb, Y22, { secim: ['belediye:' + c.birim] }).find((r) => r.aday === c.aday);
      if (row) {
        y22var = true;
        const sy = sec('2022 belediye başkanlığı seçimiyle karşılaştırma', `Aday 25 Aralık 2022 yerel seçiminde de ${c.birim} belediye başkanlığına aday oldu. Oran = adayın oyu ÷ başkanlıkta geçerli oy; karşılaştırma mahalle/köy düzeyindedir.`);
        sy.append(kpis([['Oy 2022', SE.n(row.oy22)], ['Oran 2022', SE.p(row.oran22)], ['Sonuç 2022', row.sonuc22], ['Oy 2026', SE.n(row.oy26)], ['Oran 2026', SE.p(row.oran26)], ['Değişim', sg(row.fark) + ' puan']]));
        if (row.parti.includes('→')) sy.append(h('p', 'rp-lead', `Parti: ${row.parti}.`));
        const det = SE.y22bbDetay(DS.sandiklar, DS.bb, Y22, { secim: [] }, `${c.birim} | ${c.aday}`);
        if (det.length) { sy.append(sub('Mahalle / köy bazında')); sy.append(table([{ l: 'Mahalle / köy', f: lbl }, { l: 'Oy 22', f: 'oy22', num: 1, fmt: SE.n }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Oy 26', f: 'oy26', num: 1, fmt: SE.n }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], det.map((r) => ({ ...r, bolge: r.k })))); }
        root.append(sy);
      }
    }
    if (Y22 && c.tur === 'bmu') {
      const kod26 = c.kod.split('|').slice(1).join('|');
      const row = SE.y22bmuAday(DS.sandiklar, DS.bmu_parti, DS.bmu_aday, Y22, { secim: ['belediye:' + m.meRow.belediye] }, kod26)[0];
      if (row) {
        y22var = true;
        const sy = sec('2022 belediye meclisi seçimiyle karşılaştırma', `Aday 25 Aralık 2022 yerel seçiminde de ${m.meRow.belediye} belediye meclisine aday oldu. Tercih oranı = tercih ÷ partisinin mühürlü pusulası; karşılaştırma mahalle/köy düzeyindedir.`);
        sy.append(kpis([['Tercih 2022', SE.n(row.tercih22)], ['Oran 2022', SE.p(row.oran22)], ['Tercih 2026', SE.n(row.tercih26)], ['Oran 2026', SE.p(row.oran26)], ['Değişim', sg(row.fark) + ' puan']]));
        if (row.parti.includes('→')) sy.append(h('p', 'rp-lead', `Parti: ${row.parti}.`));
        const det = SE.y22bmuDetay(DS.sandiklar, DS.bmu_parti, DS.bmu_aday, Y22, { secim: [] }, kod26);
        if (det.length) { sy.append(sub('Mahalle / köy bazında')); sy.append(table([{ l: 'Mahalle / köy', f: lbl }, { l: 'Tercih 22', f: 'tercih22', num: 1, fmt: SE.n }, { l: 'Oran 22', f: 'oran22', num: 1, fmt: SE.p }, { l: 'Tercih 26', f: 'tercih26', num: 1, fmt: SE.n }, { l: 'Oran 26', f: 'oran26', num: 1, fmt: SE.p }, { l: 'Değişim', f: 'fark', num: 1, fmt: sg, cls: pos('fark') }], det.map((r) => ({ ...r, bolge: r.k })))); }
        root.append(sy);
      }
    }

    // mahalle tablosu
    const s7 = sec('Mahalle / köy bazında tüm sonuçlar', L ? 'Oran = tercih ÷ partisinin mühürlü pusulası. Sıra: adayın o yerde parti listesi içindeki tercih sırası.' : 'Oran = adayın oyu ÷ o yerde bu yarışta kullanılan geçerli oy. Sıra: adayın o yerdeki sırası.');
    s7.append(table([{ l: 'Mahalle / köy', f: 'bolge' }, { l: 'Sandık', f: 'sandik', num: 1 }, ...(L ? [{ l: 'Parti pusulası', f: 'taban', num: 1, fmt: SE.n }, { l: 'Tercih', f: 'deger', num: 1, fmt: SE.n }] : [{ l: 'Geçerli oy', f: 'taban', num: 1, fmt: SE.n }, { l: 'Oy', f: 'deger', num: 1, fmt: SE.n }]), { l: 'Oran', f: 'oran', num: 1, fmt: SE.p }, { l: 'Sıra', f: (r) => `${r.sira}/${m.members.length}`, num: 1 }], m.mahalle.slice().sort((a, b) => SE.trs(a.bolge, b.bolge))));
    root.append(s7);

    // sandık dökümü
    const s8 = sec('Sandık bazında döküm', L ? 'Her sandıkta partinin mühürlü pusulası, adayın tercihi, tercih oranı ve parti listesi içindeki sırası. Vurgulu satırlar: adayın listede birinci olduğu sandıklar.' : 'Her sandıkta bu yarıştaki geçerli oy, adayın oyu, oranı ve sırası. Vurgulu satırlar: adayın birinci olduğu sandıklar.');
    const sd = h('div', 'rp-sd'); const leg = h('div', 'rp-sdr rp-sdl'); for (const t of ['Sandık no', L ? 'Pusula' : 'Geçerli', degerAd, 'Oran', 'Sıra']) leg.append(h('span', null, t));
    const gs = d3.groups(m.sandik.slice().sort((a, b) => SE.trs(a.bolge, b.bolge) || (+a.sid.split('-').pop() - +b.sid.split('-').pop())), (x) => x.bolge);
    for (const [b, xs] of gs) { const g = h('div', 'rp-sdg' + (xs.length <= 12 ? ' rp-keep' : '')); g.append(h('div', 'rp-sdh', lbl({ bolge: b }))); for (const x of xs) { const r = h('div', 'rp-sdr' + (x.sira === 1 && x.deger > 0 ? ' me' : '')); r.append(h('span', null, x.sid.split('-').pop()), h('span', null, SE.n(x.taban)), h('span', null, SE.n(x.deger)), h('span', null, SE.p(x.oran)), h('span', null, `${x.sira}/${m.members.length}`)); g.append(r); } sd.append(g); }
    s8.append(leg, sd);
    root.append(s8);

    const ek = [...(y22var ? ['2022 yerel seçim verisi: Yüksek Seçim Kurulu’nun yayımladığı Yüksek Mahkeme sandık bazında sonuç dosyalarıdır (25 Aralık 2022). Mahalle eşleşmesi yapılamayan 7 sandık (Lapta’da mahalle adı boş 1, İplikpazarı 1, Cevizli 3, Kuruova 1, Taşlıca 1) mahalle kıyasına alınmamıştır.'] : []), 'Seçilme farkı: aynı parti listesinde son seçilen ile seçilemeyen ilk aday arasındaki toplam oy farkıdır. Başkanlık ve muhtarlıkta kazanan ile ikinci arasındaki farktır.',
      'Liste ortalaması: bir mahalle/köyde partinin o listedeki tüm adaylarının aldığı tercihlerin aday sayısına bölümüdür; oranı partinin mühürlü pusulasına göredir.',
      'Ulaşılabilir ek oy/tercih: adayın ortalamanın altında kaldığı her yerde, ortalamaya ulaşması için gereken sayıların toplamıdır; bir hesaplamadır, tahmin değildir.',
      'Başkan adayında “partisine göre” karşılaştırma, partisinin aynı sandıklardaki milletvekilliği oy oranıyladır (Yüksek Mahkeme hesabı).'];
    const ys = R.yontem(ek); ys.querySelector('.rp-sh').append(mk('Y')); root.append(ys);
    toc.push(['—', 'Yöntem ve kaynak']);
    // içindekiler
    const hd = h('header', 'rp-sh'); hd.append(h('span', 'rp-no', ''), h('h2', null, 'İçindekiler')); tocSec.append(hd);
    const ol = h('div', 'rp-tocl'); const pg = SE.tocPages || {};
    for (const [id, t] of toc) { const r = h('div', 'rp-tocr'); r.append(h('span', 'rp-tocn', id), h('span', 'rp-toct', t), h('i'), h('b', null, pg[id === '—' ? 'Y' : id] ? String(pg[id === '—' ? 'Y' : id]) : '')); ol.append(r); }
    tocSec.append(ol);
    const ab = h('div', 'rp-about'); ab.append(h('h3', null, 'Bu rapor hakkında'), h('p', null, `${c.aday} için hazırlanan bu rapor, 6 Aralık 2026 seçiminin sandık bazındaki resmi sonuçlarından hesaplanmıştır. Adayın ${birimAd} genelindeki sonucu, ${L ? 'parti listesi içindeki yeri, seçilme farkı, rakipleriyle ve liste ortalamasıyla karşılaştırması' : 'yarıştaki yeri, rakipleriyle karşılaştırması'}, mahalle/köy ve sandık bazında tüm sonuçları yer alır.`)); tocSec.append(ab);
    return root;
  };
})();
