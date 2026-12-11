// Kıyas ekranı ve aday kıyaslama hesapları
(function () {
  // Bir adayın sandık bazında oyu (karne ile aynı tanımlar). sel: Map sid -> sandık
  SE.adayDokum = (tur, kod, D, sel) => {
    const out = new Map(); // sid -> {oy, tercih, taban}
    if (tur === 'mv' || tur === 'bmu') {
      const list = tur === 'mv' ? D.mv_aday : D.bmu_aday; const partiRows = tur === 'mv' ? D.mv_parti : D.bmu_parti;
      const c = list.find((x) => (tur === 'mv' ? `${x.parti} | ${x.liste} | ${x.sira}` : `${x.belediye} | ${x.parti} | ${x.sira}`) === kod); if (!c) return { c: null, out };
      const pus = new Map(); for (const r of partiRows) if (r.parti === c.parti && sel.has(r.sid)) pus.set(r.sid, r.pusula);
      const scope = tur === 'mv' ? D.sandiklar : D.sandiklar.filter((d) => d.belediye === c.belediye);
      const t = c.t.split(',');
      scope.forEach((d, i) => { if (!sel.has(d.sid)) return; const tr = +t[i]; const pp = c.parti === 'BAĞIMSIZ' ? 0 : pus.get(d.sid) || 0; out.set(d.sid, { oy: pp + tr, tercih: tr, taban: pp }); });
      return { c, out };
    }
    const rows = tur === 'bb' ? D.bb : tur === 'muhtar' ? D.muhtar : D.ihtiyar;
    const [unit, aday] = kod.split(' | ');
    const inRace = (r) => (tur === 'bb' ? sel.get(r.sid)?.belediye === unit : r.cevre === unit);
    for (const r of rows) if (sel.has(r.sid) && inRace(r)) { const a = out.get(r.sid) || { oy: 0, tercih: null, taban: 0 }; a.taban += r.oy; if (r.aday === aday) a.oy += r.oy; out.set(r.sid, a); }
    return { c: null, out };
  };
  SE.TURAD = { mv: 'Milletvekilliği', bb: 'Belediye başkanlığı', bmu: 'Belediye meclisi', muhtar: 'Muhtarlık', ih: 'İhtiyar heyeti' };
  SE.ORANAD = { mv: 'Tercih oranı', bmu: 'Tercih oranı', bb: 'Oy oranı', muhtar: 'Oy oranı', ih: 'Oyların payı' };
})();

dash.calc('kiyas', {
  inputs: ['sandiklar', 'mv_parti', 'bb', 'bmu_parti', 'muhtar'], title: 'Alan kıyası',
  description: 'Seçilen her alan için ayrı sütun, birden fazla alan seçiliyse toplam sütunu.',
  fn: (sandiklar, mv_parti, bb, bmu_parti, muhtar) => {
    const us = dash.params().secim || [];
    const cols = us.length ? us.map((u) => ({ id: u, label: SE.unitLabel(u), tip: SE.unitType(u), units: [u] })) : [{ id: 'ulke', label: 'Ülke geneli', tip: 'Tüm sandıklar', units: [] }];
    if (us.length > 1) cols.push({ id: 'toplam', label: 'Toplam', tip: `${us.length} alanın birleşimi`, units: us, toplam: true });
    const bySid = new Map(sandiklar.map((s) => [s.sid, s]));
    return cols.map((c) => {
      const S = c.units.length ? sandiklar.filter((s) => c.units.some((u) => SE.inUnit(s, u))) : sandiklar;
      const ids = new Set(S.map((s) => s.sid));
      const kay = d3.sum(S, (s) => s.kayitli), oy = d3.sum(S, (s) => s.mv_oy_kullanan), gec = d3.sum(S, (s) => s.mv_gecersiz_pusula);
      const genel = { sandik: S.length, mahalle: new Set(S.map(SE.bolge)).size, kayitli: kay, oy_kullanan: oy, katilim: SE.pct(oy, kay), gecersiz_oran: SE.pct(gec, oy), oy_kullanmayan: kay - oy };
      const agg = (rows) => { const m = new Map(); let t = 0; for (const r of rows) if (ids.has(r.sid)) { const a = m.get(r.parti) || { pusula: 0, oy: 0 }; a.pusula += r.pusula; a.oy += r.oy; m.set(r.parti, a); t += r.oy; } for (const a of m.values()) a.oran = SE.pct(a.oy, t); return m; };
      const bbT = new Map(), bbC = new Map();
      for (const r of bb) if (ids.has(r.sid)) { const b = bySid.get(r.sid).belediye; bbT.set(b, (bbT.get(b) || 0) + r.oy); const k = b + ' | ' + r.aday; const a = bbC.get(k) || { belediye: b, aday: r.aday, parti: r.parti, oy: 0 }; a.oy += r.oy; bbC.set(k, a); }
      for (const a of bbC.values()) a.oran = SE.pct(a.oy, bbT.get(a.belediye));
      const muT = new Map(), muC = new Map();
      for (const r of muhtar) if (ids.has(r.sid)) { muT.set(r.cevre, (muT.get(r.cevre) || 0) + r.oy); const k = r.cevre + ' | ' + r.aday; const a = muC.get(k) || { cevre: r.cevre, aday: r.aday, oy: 0 }; a.oy += r.oy; muC.set(k, a); }
      for (const a of muC.values()) a.oran = SE.pct(a.oy, muT.get(a.cevre));
      return { ...c, genel, mv: agg(mv_parti), bmu: agg(bmu_parti), bb: bbC, mu: muC };
    });
  },
});

dash.calc('aday_kiyas', {
  inputs: ['sandiklar', 'mv_parti', 'mv_aday', 'bb', 'bmu_parti', 'bmu_aday', 'muhtar', 'ihtiyar', 'arama_dizin'], title: 'Aday kıyaslama',
  description: 'Eklenen adayların genel sonuçları ve seçili alandaki mahalle/köy bazında oranları.',
  fn: (sandiklar, mv_parti, mv_aday, bb, bmu_parti, bmu_aday, muhtar, ihtiyar, arama_dizin) => SE.adayKiyasHesap(dash.params().kiyasAday || [], dash.params(), sandiklar, mv_parti, mv_aday, bb, bmu_parti, bmu_aday, muhtar, ihtiyar, arama_dizin),
});

SE.adayKiyasHesap = (kods, p, sandiklar, mv_parti, mv_aday, bb, bmu_parti, bmu_aday, muhtar, ihtiyar, arama_dizin) => {
    if (!kods.length) return { cands: [], bolgeler: [] };
    const D = { sandiklar, mv_parti, mv_aday, bb, bmu_parti, bmu_aday, muhtar, ihtiyar };
    const idx = new Map(arama_dizin.map((r) => [r.kod, r]));
    const all = new Map(sandiklar.map((d) => [d.sid, d]));
    const selS = SE.sel(sandiklar, p); const sel = new Map(selS.map((d) => [d.sid, d]));
    const cands = [];
    for (const kod of kods) {
      const e = idx.get(kod); if (!e) continue;
      const tur = e.krtur, k = e.kraday;
      const genel = SE.adayDokum(tur, k, D, all);
      let toplam = 0, taban = 0, tercih = 0, sira = null, rakip = null, durum = '', birim = '', parti = '';
      for (const v of genel.out.values()) { toplam += v.oy; taban += v.taban; if (v.tercih != null) tercih += v.tercih; }
      if (tur === 'mv' || tur === 'bmu') {
        const c = genel.c; parti = c.parti; birim = tur === 'mv' ? c.liste + ' listesi' : c.belediye;
        toplam = c.toplam;
        const same = (tur === 'mv' ? mv_aday.filter((x) => x.liste === c.liste && x.parti === c.parti) : bmu_aday.filter((x) => x.belediye === c.belediye && x.parti === c.parti)).sort((a, b) => b.toplam - a.toplam);
        sira = same.indexOf(c) + 1; rakip = `parti listesinde ${same.length} aday içinde`;
        durum = c.secildi ? 'Seçildi' : 'Seçilemedi';
      } else {
        const rows = tur === 'bb' ? bb : tur === 'muhtar' ? muhtar : ihtiyar; const [unit, aday] = k.split(' | ');
        const tot = new Map(); let partiAd = '';
        for (const r of rows) { const inR = tur === 'bb' ? all.get(r.sid).belediye === unit : r.cevre === unit; if (!inR) continue; tot.set(r.aday, (tot.get(r.aday) || 0) + r.oy); if (r.aday === aday && r.parti) partiAd = r.parti; }
        const sorted = [...tot].sort((a, b) => b[1] - a[1]); sira = sorted.findIndex((x) => x[0] === aday) + 1; rakip = `${sorted.length} aday içinde`;
        parti = partiAd; birim = unit;
        durum = tur === 'ih' ? '' : sira === 1 ? 'Kazandı' : 'Kaybetti';
      }
      const oran = SE.pct(tur === 'mv' || tur === 'bmu' ? tercih : toplam, taban);
      // seçili alanda mahalle/köy dökümü
      const d = SE.adayDokum(tur, k, D, sel); const g = new Map();
      for (const [sid, v] of d.out) { const b = SE.bolge(sel.get(sid)); const a = g.get(b) || { oy: 0, tercih: v.tercih == null ? null : 0, taban: 0 }; a.oy += v.oy; if (v.tercih != null) a.tercih += v.tercih; a.taban += v.taban; g.set(b, a); }
      for (const a of g.values()) a.oran = SE.pct(a.tercih != null ? a.tercih : a.oy, a.taban);
      const alanOy = d3.sum([...g.values()], (a) => a.oy), alanTaban = d3.sum([...g.values()], (a) => a.taban), alanTercih = d3.sum([...g.values()], (a) => a.tercih || 0);
      const srt = [...g].filter(([, a]) => a.oran != null).sort((a, b) => b[1].oran - a[1].oran);
      cands.push({ kod, tur, turAd: SE.TURAD[tur], oranAd: SE.ORANAD[tur], aday: e.etiket, parti, birim, toplam, tercih: tur === 'mv' || tur === 'bmu' ? tercih : null, taban, oran, sira, rakip, durum,
        alanOy, alanOran: SE.pct(tur === 'mv' || tur === 'bmu' ? alanTercih : alanOy, alanTaban), enIyi: srt[0]?.[0] || null, enZayif: srt.length ? srt[srt.length - 1][0] : null, g });
    }
    const bolgeler = [...new Set(cands.flatMap((c) => [...c.g.keys()]))].sort(SE.trs).map((b) => ({ bolge: b, vals: cands.map((c) => c.g.get(b) || null) }));
    return { cands, bolgeler };
};
