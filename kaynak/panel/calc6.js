// 2022 yerel seçim (25 Aralık 2022) ↔ 2026 karşılaştırma hesapları
(function () {
  const PN = (p) => (!p || p.startsWith('BAĞ') ? 'BAĞIMSIZ' : p);
  const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  const df = (a, b) => (a != null && b != null ? r1(b - a) : null);
  SE.PN = PN;
  // Kapsam: seçili alanın belediyeleri ve mahalle birimleri
  SE.y22scope = (S, Y, p) => {
    const us = Array.isArray(p.secim) ? p.secim : [];
    const full = !us.length || us.every((u) => ['ilce', 'belediye'].includes(SE.unitOf(u)[0]));
    const sel = SE.sel(S, p).filter((s) => s.belediye !== 'Yerel seçim yapılmayan sandık');
    const bels = [...new Set(sel.map((s) => s.belediye))].filter((b) => Y.belediye[b]).sort(SE.trs);
    const keys = new Set(); const disarida = new Set();
    for (const s of sel) { const k = SE.bolge(s); if (Y.birim[k]) keys.add(k); else disarida.add(k); }
    const ksids = new Set(S.filter((s) => keys.has(SE.bolge(s))).map((s) => s.sid));
    const genisletildi = !full && ksids.size !== sel.filter((s) => keys.has(SE.bolge(s))).length;
    return { full, bels, keys, ksids, disarida: [...disarida], genisletildi };
  };
  // 2026 başkanlık toplamları (sandık kümesine göre)
  const bb26 = (bb, sids, bySid) => { const o = new Map(); for (const r of bb) { if (!sids.has(r.sid)) continue; const b = bySid.get(r.sid).belediye; const m = o.get(b) || new Map(); m.set(r.aday, { oy: ((m.get(r.aday) || {}).oy || 0) + r.oy, parti: PN(r.parti) }); o.set(b, m); } return o; };
  const ppay = (m) => { const t = d3.sum(Object.values(m)); const o = {}; for (const k in m) o[k] = t ? Math.round((1000 * m[k]) / t) / 10 : null; return o; };
  SE.y22 = { PN, r1, df, ppay };

  // ---- Belediye bazında başkanlık kıyası
  SE.y22belediye = (S, bb, Y, p) => {
    const sc = SE.y22scope(S, Y, p); const bySid = new Map(S.map((s) => [s.sid, s]));
    const all = new Set(S.filter((s) => sc.bels.includes(s.belediye)).map((s) => s.sid));
    const c26 = bb26(bb, all, bySid);
    return sc.bels.map((b) => {
      const y = Y.belediye[b]; const T22 = d3.sum(Object.values(y.bb));
      const l22 = Object.entries(y.bb).map(([a, v]) => ({ aday: a, parti: y.bbp[a], oy: v, oran: SE.pct(v, T22) })).sort((x, z) => z.oy - x.oy);
      const m26 = c26.get(b); const T26 = m26 ? d3.sum([...m26.values()], (v) => v.oy) : 0;
      const l26 = m26 ? [...m26].map(([a, v]) => ({ aday: a, parti: v.parti, oy: v.oy, oran: SE.pct(v.oy, T26) })).sort((x, z) => z.oy - x.oy) : [];
      const ss = S.filter((s) => s.belediye === b); const kay26 = d3.sum(ss, (s) => s.kayitli), oy26 = d3.sum(ss, (s) => s.yerel_oy_kullanan || 0);
      const k22 = SE.pct(y.oy, y.kayitli), k26 = l26.length ? SE.pct(oy26, kay26) : null;
      const w22 = l22[0], w26 = l26[0] || null;
      return { belediye: b, kazanan22: w22.aday, parti22: w22.parti, oran22: w22.oran, fark22: l22[1] ? r1(w22.oran - l22[1].oran) : null,
        kazanan26: w26 ? w26.aday : '— sonuç yok', parti26: w26 ? w26.parti : '', oran26: w26 ? w26.oran : null, fark26: w26 && l26[1] ? r1(w26.oran - l26[1].oran) : null,
        secmen22: y.kayitli, secmen26: kay26, kat22: k22, kat26: k26, kat_fark: df(k22, k26),
        degisti: w26 ? (w22.parti !== w26.parti || w22.aday !== w26.aday) : false, partiDegisti: w26 ? w22.parti !== w26.parti : false, l22, l26 };
    });
  };

  // ---- Mahalle bazında başkanlık kıyası (parti oranları)
  SE.y22mahalle = (S, bb, Y, p) => {
    const sc = SE.y22scope(S, Y, p); const bySid = new Map(S.map((s) => [s.sid, s]));
    const g = new Map();
    for (const s of S) { if (!sc.ksids.has(s.sid)) continue; const k = SE.bolge(s); const a = g.get(k) || { kay: 0, oy: 0, c: {}, p: {} }; a.kay += s.kayitli; a.oy += s.yerel_oy_kullanan || 0; g.set(k, a); }
    for (const r of bb) { if (!sc.ksids.has(r.sid)) continue; const a = g.get(SE.bolge(bySid.get(r.sid))); a.c[r.aday] = (a.c[r.aday] || 0) + r.oy; const pp = PN(r.parti); a.p[pp] = (a.p[pp] || 0) + r.oy; a.cp = a.cp || {}; a.cp[r.aday] = pp; }
    return [...sc.keys].map((k) => {
      const y = Y.birim[k], a = g.get(k) || { kay: 0, oy: 0, c: {}, p: {}, cp: {} }; const yb = Y.belediye[y.b];
      const p22 = {}; for (const [n, v] of Object.entries(y.bb)) { const pp = yb.bbp[n]; p22[pp] = (p22[pp] || 0) + v; }
      const q22 = ppay(p22), q26 = ppay(a.p);
      const top = (m) => Object.entries(m).sort((x, z) => z[1] - x[1])[0];
      const t22 = top(y.bb), t26 = top(a.c);
      const r = { k, secmen22: y.kayitli, secmen26: a.kay, kat22: SE.pct(y.oy, y.kayitli), kat26: a.oy ? SE.pct(a.oy, a.kay) : null,
        birinci22: t22 ? `${t22[0]} (${yb.bbp[t22[0]]})` : '—', birinci26: t26 ? `${t26[0]} (${(a.cp || {})[t26[0]]})` : '—', bp22: t22 ? yb.bbp[t22[0]] : null, bp26: t26 ? (a.cp || {})[t26[0]] : null };
      r.kat_fark = df(r.kat22, r.kat26); r.degisti = r.bp22 && r.bp26 ? r.bp22 !== r.bp26 : false;
      for (const x of ['CTP', 'UBP', 'TDP', 'DP', 'BAĞIMSIZ']) { r['o22_' + x] = q22[x] ?? null; r['o26_' + x] = q26[x] ?? null; r['d_' + x] = q22[x] != null || q26[x] != null ? df(q22[x] ?? 0, q26[x] ?? 0) : null; }
      return r;
    });
  };

  // ---- İki seçimde de başkan adayı olanlar
  SE.y22bbAday = (S, bb, Y, p) => {
    const rows = SE.y22belediye(S, bb, Y, p); const out = [];
    for (const r of rows) for (const c of r.l26) { const o = r.l22.find((x) => x.aday === c.aday); if (!o) continue;
      out.push({ kod: `${r.belediye} | ${c.aday}`, aday: c.aday, belediye: r.belediye, parti: o.parti === c.parti ? c.parti : `${o.parti} → ${c.parti}`, oy22: o.oy, oran22: o.oran, oy26: c.oy, oran26: c.oran, fark: df(o.oran, c.oran),
        sonuc22: r.l22[0].aday === c.aday ? 'Kazandı' : `${r.l22.indexOf(o) + 1}.`, sonuc26: r.l26[0].aday === c.aday ? 'Kazandı' : `${r.l26.indexOf(c) + 1}.` }); }
    return out.sort((x, z) => z.oy26 - x.oy26);
  };
  SE.y22bbDetay = (S, bb, Y, p, kod) => {
    if (!kod) return []; const [b, aday] = kod.split(' | '); const yb = Y.belediye[b]; if (!yb || !(aday in yb.bb)) return [];
    const sc = SE.y22scope(S, Y, { ...p, secim: (p.secim && p.secim.length ? p.secim : ['belediye:' + b]) }); const bySid = new Map(S.map((s) => [s.sid, s]));
    const g = new Map();
    for (const r of bb) { const s = bySid.get(r.sid); if (s.belediye !== b || !sc.ksids.has(r.sid)) continue; const k = SE.bolge(s); const a = g.get(k) || { t: 0, me: 0 }; a.t += r.oy; if (r.aday === aday) a.me += r.oy; g.set(k, a); }
    return [...sc.keys].filter((k) => Y.birim[k].b === b).map((k) => { const y = Y.birim[k]; const t22 = d3.sum(Object.values(y.bb)); const a = g.get(k) || { t: 0, me: 0 };
      const o22 = SE.pct(y.bb[aday] || 0, t22), o26 = SE.pct(a.me, a.t); return { k, oy22: y.bb[aday] || 0, oran22: o22, oy26: a.me, oran26: o26, fark: df(o22, o26) }; }).sort((x, z) => SE.trs(x.k, z.k));
  };

  // ---- Belediye meclisi: parti oranları (Yüksek Mahkeme hesabı; 2022: mühür + karma)
  SE.y22bmu = (S, bmup, Y, p) => {
    const sc = SE.y22scope(S, Y, p); const bySid = new Map(S.map((s) => [s.sid, s]));
    const t22 = {}, t26 = {};
    if (sc.full) { for (const b of sc.bels) for (const [k, v] of Object.entries(Y.belediye[b].bmu)) t22[k] = (t22[k] || 0) + v; }
    else for (const k of sc.keys) for (const [x, v] of Object.entries(Y.birim[k].bmu)) t22[x] = (t22[x] || 0) + v;
    const sids = sc.full ? new Set(S.filter((s) => sc.bels.includes(s.belediye)).map((s) => s.sid)) : sc.ksids;
    const g26 = new Map();
    for (const r of bmup) { if (!sids.has(r.sid)) continue; const pp = PN(r.parti); t26[pp] = (t26[pp] || 0) + r.oy; const k = SE.bolge(bySid.get(r.sid)); const a = g26.get(k) || {}; a[pp] = (a[pp] || 0) + r.oy; g26.set(k, a); }
    const p22 = ppay(t22), p26 = ppay(t26);
    const partiler = [...new Set([...Object.keys(p22), ...Object.keys(p26)])].filter((x) => x !== 'BAĞIMSIZ')
      .map((x) => ({ parti: x, o22: p22[x] ?? null, o26: p26[x] ?? null, fark: p22[x] != null && p26[x] != null ? df(p22[x], p26[x]) : null })).sort((a, b) => (b.o26 ?? -1) - (a.o26 ?? -1));
    const mahalleler = [...sc.keys].map((k) => { const q22 = ppay(Y.birim[k].bmu), q26 = ppay(g26.get(k) || {}); const r = { k };
      const top = (q) => Object.entries(q).filter(([x]) => x !== 'BAĞIMSIZ').sort((a, b) => b[1] - a[1])[0]?.[0] || null; r.birinci22 = top(q22); r.birinci26 = top(q26); r.degisti = r.birinci22 && r.birinci26 && r.birinci22 !== r.birinci26;
      for (const x of ['CTP', 'UBP', 'TDP', 'YDP', 'DP', 'HP']) { r['o22_' + x] = q22[x] ?? null; r['o26_' + x] = q26[x] ?? null; r['d_' + x] = q22[x] != null && q26[x] != null ? df(q22[x], q26[x]) : null; }
      return r; }).sort((a, b) => SE.trs(a.k, b.k));
    return { partiler, mahalleler, kapsam: { full: sc.full, bels: sc.bels, birim: sc.keys.size, disarida: sc.disarida, genisletildi: sc.genisletildi } };
  };
  // ---- İki seçimde de meclis adayı olanlar (tercih ve tercih oranı = tercih ÷ partisinin mühürlü pusulası)
  SE.y22bmuAday = (S, bmup, bmua, Y, p, only) => {
    const sc = SE.y22scope(S, Y, p); const belS = new Map(); S.forEach((s) => { if (!belS.has(s.belediye)) belS.set(s.belediye, []); belS.get(s.belediye).push(s); });
    const sids = sc.full ? new Set(S.filter((s) => sc.bels.includes(s.belediye)).map((s) => s.sid)) : sc.ksids;
    const bs = new Map(S.map((s) => [s.sid, s.belediye])); const pus26 = {}; for (const r of bmup) if (sids.has(r.sid)) { const b = bs.get(r.sid); pus26[b + '|' + r.parti] = (pus26[b + '|' + r.parti] || 0) + r.pusula; }
    const byKod = new Map(bmua.map((c) => [`${c.belediye} | ${c.parti} | ${c.sira}`, c]));
    const out = [];
    for (const a of Y.bmu_aday) {
      if (!sc.bels.includes(a.b)) continue; if (only && a.kod26 !== only) continue;
      let t22 = 0, m22 = 0;
      if (sc.full) { t22 = a.tercih22; m22 = Y.belediye[a.b].bmu_muhur[a.parti22] || 0; }
      else for (const k of sc.keys) { if (Y.birim[k].b !== a.b) continue; t22 += (a.k[k] || [0])[0]; m22 += Y.birim[k].bmu_muhur[a.parti22] || 0; }
      const c = byKod.get(a.kod26); if (!c) continue; const t = c.t.split(','); let t26 = 0; (belS.get(a.b) || []).forEach((s, i) => { if (sids.has(s.sid)) t26 += +t[i] || 0; });
      const o22 = SE.pct(t22, m22), o26 = SE.pct(t26, pus26[a.b + '|' + c.parti] || 0);
      out.push({ kod: a.kod26, aday: a.aday, belediye: a.b, parti: a.parti22 === a.parti26 ? a.parti26 : `${a.parti22} → ${a.parti26}`, parti26: a.parti26, tercih22: t22, oran22: o22, tercih26: t26, oran26: o26, fark: df(o22, o26), secildi26: c.secildi ? 'Seçildi' : '' });
    }
    return out.sort((x, z) => z.tercih26 - x.tercih26);
  };
  SE.y22bmuDetay = (S, bmup, bmua, Y, p, kod) => {
    if (!kod) return []; const a = Y.bmu_aday.find((x) => x.kod26 === kod); if (!a) return [];
    const c = bmua.find((x) => `${x.belediye} | ${x.parti} | ${x.sira}` === kod); const t = c.t.split(',');
    const ss = S.filter((s) => s.belediye === a.b); const g = new Map();
    ss.forEach((s, i) => { const k = SE.bolge(s); const o = g.get(k) || { t26: 0, p26: 0 }; o.t26 += +t[i] || 0; g.set(k, o); });
    const bel = new Map(ss.map((s) => [s.sid, SE.bolge(s)]));
    for (const r of bmup) if (r.parti === c.parti && bel.has(r.sid)) g.get(bel.get(r.sid)).p26 += r.pusula;
    const sc = SE.y22scope(S, Y, p);
    return Object.keys(Y.birim).filter((k) => Y.birim[k].b === a.b && (!p.secim || !p.secim.length || sc.keys.has(k))).map((k) => {
      const y = Y.birim[k]; const v = a.k[k] || [0, 0]; const o = g.get(k) || { t26: 0, p26: 0 };
      const o22 = SE.pct(v[0], y.bmu_muhur[a.parti22] || 0), o26 = SE.pct(o.t26, o.p26);
      return { k, tercih22: v[0], oran22: o22, tercih26: o.t26, oran26: o26, fark: df(o22, o26) };
    }).sort((x, z) => SE.trs(x.k, z.k));
  };
})();

dash.calc('y22bel', { inputs: ['sandiklar', 'bb', 'yerel2022'], title: '2022–2026 belediye başkanlığı (belediye bazında)', description: 'Her belediyede 2022 ve 2026 kazanan, oranı, ikinciyle farkı ve yerel seçime katılım. Belediye toplamları resmi sonuçlardır.', fn: (S, bb, Y) => SE.y22belediye(S, bb, Y, dash.params()) });
dash.calc('y22mah', { inputs: ['sandiklar', 'bb', 'yerel2022'], title: '2022–2026 belediye başkanlığı (mahalle bazında)', description: 'Mahalle/köy bazında başkanlık oylarının partilere göre oranı ve 2022’ye göre değişimi (puan).', fn: (S, bb, Y) => { const r = SE.y22mahalle(S, bb, Y, dash.params()); const s = dash.params().y22sira || 'secmen26'; return r.sort((x, y) => (s === 'k' ? SE.trs(x.k, y.k) : (y[s] ?? -1e9) - (x[s] ?? -1e9))); } });
dash.calc('y22bbaday', { inputs: ['sandiklar', 'bb', 'yerel2022'], title: 'İki seçimde de başkan adayı olanlar', description: 'Aynı belediyede 2022 ve 2026’da başkan adayı olanların oyu ve oranı. Eşleşme ada göredir.', fn: (S, bb, Y) => SE.y22bbAday(S, bb, Y, dash.params()) });
dash.calc('y22bbdetay', { inputs: ['sandiklar', 'bb', 'yerel2022'], title: 'Başkan adayının mahalle bazında 2022–2026 karşılaştırması', description: 'Seçilen adayın her mahallede 2022 ve 2026 oyu ve oranı.', fn: (S, bb, Y) => SE.y22bbDetay(S, bb, Y, dash.params(), dash.params().y22bb) });
dash.calc('y22bmu', { inputs: ['sandiklar', 'bmu_parti', 'yerel2022'], title: '2022–2026 belediye meclisi parti oranları', description: 'Yüksek Mahkeme hesabı: 2022’de parti oyu = adayların mühür + karma oyları toplamı; 2026’da mühür × aday sayısı.', fn: (S, bp, Y) => SE.y22bmu(S, bp, Y, dash.params()) });
dash.calc('y22bmuaday', { inputs: ['sandiklar', 'bmu_parti', 'bmu_aday', 'yerel2022'], title: 'İki seçimde de meclis adayı olanlar', description: 'Aynı belediyede 2022 ve 2026’da meclis adayı olanların tercihi ve tercih oranı (tercih ÷ partisinin mühürlü pusulası).', fn: (S, bp, ba, Y) => { const r = SE.y22bmuAday(S, bp, ba, Y, dash.params()); const f = dash.params().y22parti; return f ? r.filter((x) => x.parti26 === f || x.parti.startsWith(f + ' ')) : r; } });
dash.calc('y22bmudetay', { inputs: ['sandiklar', 'bmu_parti', 'bmu_aday', 'yerel2022'], title: 'Meclis adayının mahalle bazında 2022–2026 karşılaştırması', description: 'Seçilen adayın her mahallede 2022 ve 2026 tercihi ve tercih oranı.', fn: (S, bp, ba, Y) => SE.y22bmuDetay(S, bp, ba, Y, dash.params(), dash.params().y22bmu) });
