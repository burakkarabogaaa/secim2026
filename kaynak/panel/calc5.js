// 2022 ↔ 2026 karşılaştırma hesapları
(function () {
  SE.P22 = ['UBP', 'CTP', 'DP', 'YDP', 'HP', 'TDP', 'BY', 'TKP'];
  // Seçime göre kıyas kapsamı: tam ilçe(ler) mi, eşleşen mahalle birimleri mi
  SE.k22scope = (S, K, p) => {
    const us = Array.isArray(p.secim) ? p.secim : [];
    const B = K._B || (K._B = new Map(K.birim.map((b) => [b.k, b])));
    const full = !us.length || us.every((u) => SE.unitOf(u)[0] === 'ilce');
    if (full) {
      const ilces = us.length ? us.map((u) => SE.unitOf(u)[1]) : [...new Set(S.map((s) => s.ilce))];
      const sids = new Set(S.filter((s) => ilces.includes(s.ilce)).map((s) => s.sid));
      const keys = new Set([...sids].map((sid) => K.sid2k[sid]).filter((k) => B.has(k)));
      return { full: true, ilces, sids, keys, B, genisletildi: false, disarida: [] };
    }
    const sel = SE.sel(S, p); const keys = new Set(); const disarida = new Set();
    for (const s of sel) { const k = K.sid2k[s.sid]; if (B.has(k)) keys.add(k); else disarida.add(SE.bolge(s)); }
    const sids = new Set(S.filter((s) => keys.has(K.sid2k[s.sid])).map((s) => s.sid));
    const genisletildi = sids.size !== sel.filter((s) => keys.has(K.sid2k[s.sid])).length;
    return { full: false, sids, keys, B, genisletildi, disarida: [...disarida] };
  };
  SE.pay = (m) => { const t = d3.sum(Object.values(m)); const o = {}; for (const k in m) o[k] = t ? Math.round((1000 * m[k]) / t) / 10 : null; return o; };
  SE.birinci = (m) => { let b = null; for (const k in m) if (k !== 'BAĞIMSIZ' && !k.startsWith('BAĞ') && (!b || m[k] > m[b])) b = k; return b; };
})();

dash.calc('k22', {
  inputs: ['sandiklar', 'mv_parti', 'kiyas2022'], title: '2022 ile karşılaştırma',
  description: '2022 milletvekilliği seçimi (eşdeğer mühür: mühür + karma ÷ 50) ile 2026 (Yüksek Mahkeme hesabı) parti oranları, seçmen ve katılım; eşleşen mahalle birimleri üzerinden.',
  fn: (S, mvp, K) => {
    const p = dash.params(); const sc = SE.k22scope(S, K, p); const bySid = new Map(S.map((s) => [s.sid, s]));
    // 2026
    const u26 = new Map(); const get26 = (k) => { let a = u26.get(k); if (!a) { a = { kayitli: 0, oy: 0, gec: 0, p: {} }; u26.set(k, a); } return a; };
    const t26 = { kayitli: 0, oy: 0, gec: 0, p: {} };
    for (const sid of sc.sids) { const s = bySid.get(sid); const a = get26(K.sid2k[sid]); for (const o of [a, t26]) { o.kayitli += s.kayitli; o.oy += s.mv_oy_kullanan; o.gec += s.mv_gecersiz_pusula; } }
    for (const r of mvp) { if (!sc.sids.has(r.sid)) continue; const a = get26(K.sid2k[r.sid]); a.p[r.parti] = (a.p[r.parti] || 0) + r.oy; t26.p[r.parti] = (t26.p[r.parti] || 0) + r.oy; }
    // 2022
    const t22 = { secmen: 0, kullanilan: 0, gecerli: 0, p: {} };
    const src22 = sc.full ? K.ilce.filter((r) => sc.ilces.includes(r.ilce)) : [...sc.keys].map((k) => sc.B.get(k));
    for (const b of src22) { t22.secmen += b.secmen; t22.kullanilan += b.kullanilan; t22.gecerli += b.gecerli; for (const k in b.p) t22.p[k] = (t22.p[k] || 0) + b.p[k]; }
    const p22 = SE.pay(t22.p), p26 = SE.pay(t26.p);
    const partiler = [...new Set([...Object.keys(p22), ...Object.keys(p26)])].filter((x) => !x.startsWith('BAĞ'))
      .map((x) => ({ parti: x, o22: p22[x] ?? null, o26: p26[x] ?? null, fark: p22[x] != null && p26[x] != null ? Math.round((p26[x] - p22[x]) * 10) / 10 : null }))
      .sort((a, b) => (b.o26 ?? -1) - (a.o26 ?? -1));
    const ozet = { secmen22: t22.secmen, secmen26: t26.kayitli, secmen_fark: t26.kayitli - t22.secmen, secmen_oran: SE.pct(t26.kayitli - t22.secmen, t22.secmen),
      kat22: SE.pct(t22.kullanilan, t22.secmen), kat26: SE.pct(t26.oy, t26.kayitli), gec22: SE.pct(t22.kullanilan - t22.gecerli, t22.kullanilan), gec26: SE.pct(t26.gec, t26.oy) };
    ozet.kat_fark = ozet.kat22 != null && ozet.kat26 != null ? Math.round((ozet.kat26 - ozet.kat22) * 10) / 10 : null;
    // mahalle birimleri
    const mahalleler = [...sc.keys].map((k) => {
      const b = sc.B.get(k), a = u26.get(k) || { kayitli: 0, oy: 0, p: {} }; const q22 = SE.pay(b.p), q26 = SE.pay(a.p);
      const r = { k, secmen22: b.secmen, secmen26: a.kayitli, secmen_oran: SE.pct(a.kayitli - b.secmen, b.secmen), kat22: SE.pct(b.kullanilan, b.secmen), kat26: SE.pct(a.oy, a.kayitli), birinci22: SE.birinci(b.p), birinci26: SE.birinci(a.p) };
      r.kat_fark = r.kat22 != null && r.kat26 != null ? Math.round((r.kat26 - r.kat22) * 10) / 10 : null;
      for (const x of SE.P22) { r['o22_' + x] = q22[x] ?? null; r['o26_' + x] = q26[x] ?? null; r['d_' + x] = q22[x] != null && q26[x] != null ? Math.round((q26[x] - q22[x]) * 10) / 10 : null; }
      r.degisti = r.birinci22 !== r.birinci26; return r;
    });
    const srt = p.k22sira || 'secmen26';
    mahalleler.sort((x, y) => (srt === 'k' ? SE.trs(x.k, y.k) : (y[srt] ?? -1e9) - (x[srt] ?? -1e9)));
    return { ozet, partiler, mahalleler, kapsam: { full: sc.full, genisletildi: sc.genisletildi, disarida: sc.disarida, birim: sc.keys.size } };
  },
});

dash.calc('k22aday', {
  inputs: ['sandiklar', 'mv_parti', 'mv_aday', 'kiyas2022'], title: 'İki seçimde de aday olanlar',
  description: '2022 ve 2026 milletvekilliği seçimlerinin ikisinde de aday olanların seçili alandaki tercih oyu ve tercih oranı (tercih ÷ partisinin mühürlü pusulası). Eşleşme ada göredir.',
  fn: (S, mvp, mva, K) => {
    const p = dash.params(); const sc = SE.k22scope(S, K, p);
    const idx = []; S.forEach((s, i) => { if (sc.sids.has(s.sid)) idx.push(i); });
    const pus26 = {}; for (const r of mvp) if (sc.sids.has(r.sid)) pus26[r.parti] = (pus26[r.parti] || 0) + r.pusula;
    const byKod = new Map(mva.map((c) => [`${c.parti} | ${c.liste} | ${c.sira}`, c]));
    const out = [];
    for (const a of K.adaylar) {
      if (p.k22parti && a.parti26 !== p.k22parti && a.parti22 !== p.k22parti) continue;
      let t22 = 0, k22 = 0, m22 = 0; for (const k of sc.keys) { const v = a.k[k]; if (v) { t22 += v[0]; k22 += v[1]; } m22 += sc.B.get(k).mu[a.parti22] || 0; }
      const c = byKod.get(a.kod26); const t = c.t.split(','); let t26 = 0; for (const i of idx) t26 += +t[i];
      const o22 = SE.pct(t22, m22), o26 = SE.pct(t26, pus26[a.parti26] || 0);
      out.push({ kod: a.kod26, aday: a.ad26, parti: a.parti22 === a.parti26 ? a.parti26 : `${a.parti22} → ${a.parti26}`, parti26: a.parti26, liste: a.liste22 === a.liste26 ? a.liste26 : `${a.liste22} → ${a.liste26}`,
        tercih22: t22, karma22: k22, oran22: o22, tercih26: t26, oran26: o26, fark: o22 != null && o26 != null ? Math.round((o26 - o22) * 10) / 10 : null, secildi26: a.secildi26 ? 'Seçildi' : '' });
    }
    return out.sort((x, y) => y.tercih26 - x.tercih26);
  },
});

dash.calc('k22detay', {
  inputs: ['sandiklar', 'mv_parti', 'mv_aday', 'kiyas2022'], title: 'Adayın mahalle bazında 2022–2026 karşılaştırması',
  description: 'Seçilen adayın her mahalle biriminde 2022 ve 2026 tercih oyu ve tercih oranı.',
  fn: (S, mvp, mva, K) => SE.k22adayDetay(S, mvp, mva, K, dash.params(), dash.params().k22aday),
});

SE.k22adayDetay = (S, mvp, mva, K, p, kod) => {
  if (!kod) return [];
  const a = K.adaylar.find((x) => x.kod26 === kod); if (!a) return [];
  const sc = SE.k22scope(S, K, p); const c = mva.find((x) => `${x.parti} | ${x.liste} | ${x.sira}` === kod); const t = c.t.split(',');
  const g = new Map();
  S.forEach((s, i) => { if (!sc.sids.has(s.sid)) return; const k = K.sid2k[s.sid]; const o = g.get(k) || { t26: 0, p26: 0 }; o.t26 += +t[i]; g.set(k, o); });
  for (const r of mvp) if (r.parti === a.parti26 && sc.sids.has(r.sid)) { const o = g.get(K.sid2k[r.sid]); if (o) o.p26 += r.pusula; }
  return [...sc.keys].map((k) => {
    const b = sc.B.get(k), v = a.k[k] || [0, 0], o = g.get(k) || { t26: 0, p26: 0 };
    const o22 = SE.pct(v[0], b.mu[a.parti22] || 0), o26 = SE.pct(o.t26, o.p26);
    return { k, tercih22: v[0], oran22: o22, tercih26: o.t26, oran26: o26, fark: o22 != null && o26 != null ? Math.round((o26 - o22) * 10) / 10 : null };
  }).sort((x, y) => SE.trs(x.k, y.k));
};
