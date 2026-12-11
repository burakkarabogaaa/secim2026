window.SE = window.SE || {};
(function () {
  const loc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ''] });
  const fi = loc.format(',d'), f1 = loc.format(',.1f');
  SE.n = (v) => (v == null || isNaN(v) ? '—' : fi(v));
  SE.p = (v) => (v == null || isNaN(v) ? '—' : '%' + f1(v));
  SE.pp = (v) => (v == null || isNaN(v) ? '—' : f1(v));
  SE.pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
  SE.bolge = (d) => d.belediye + ' / ' + d.mahalle;
  SE.unitOf = (u) => { const i = u.indexOf(':'); return [u.slice(0, i), u.slice(i + 1)]; };
  SE.inUnit = (s, u) => { const [t, k] = SE.unitOf(u); return t === 'ilce' ? s.ilce === k : t === 'belediye' ? s.belediye === k : t === 'mahalle' ? SE.bolge(s) === k : t === 'sandik' ? s.sid === k : false; };
  SE.unitLabel = (u) => { const [t, k] = SE.unitOf(u); return t === 'ilce' ? k + ' ilçesi' : t === 'belediye' ? k + ' Belediyesi' : t === 'sandik' ? k.replace(/-(\d+)$/, ' $1. sandık') : k; };
  SE.unitType = (u) => ({ ilce: 'İlçe', belediye: 'Belediye', mahalle: 'Mahalle / köy', sandik: 'Sandık' }[SE.unitOf(u)[0]]);
  // Seçim: p.secim = ['ilce:GİRNE', 'mahalle:DİKMEN / PINARBAŞI', 'sandik:GİRNE-57', ...]; boşsa tüm ülke, doluysa birleşimi
  SE.sel = (S, p) => { const us = Array.isArray(p.secim) ? p.secim : []; if (!us.length) return S; return S.filter((s) => us.some((u) => SE.inUnit(s, u))); };
  SE.PARTI = ['CTP', 'UBP', 'TDP', 'YDP', 'DP', 'HP', 'TAM PARTİ', 'BY', 'BAĞIMSIZ'];
  SE.MVCOL = [['CTP', 'CTP'], ['UBP', 'UBP'], ['TDP', 'TDP'], ['YDP', 'YDP'], ['DP', 'DP'], ['HP', 'HP'], ['TAM PARTİ', 'TAM'], ['BY', 'BY']];
  SE.trs = (a, b) => String(a).localeCompare(String(b), 'tr');
  // Groups vote rows into races: unit -> {t: total, c: [[candidate, votes], ...] sorted}
  SE.yaris = (rows, unitOf, candOf, voteOf) => {
    const g = new Map();
    for (const r of rows) {
      const u = unitOf(r); if (u == null) continue;
      const a = g.get(u) || { t: 0, c: new Map() };
      const k = candOf(r), v = voteOf(r);
      a.c.set(k, (a.c.get(k) || 0) + v); a.t += v; g.set(u, a);
    }
    for (const a of g.values()) a.c = [...a.c].sort((x, y) => y[1] - x[1]);
    return g;
  };
})();

dash.calc('alan', {
  inputs: ['sandiklar'], title: 'Seçili alanın özeti',
  description: 'Filtredeki sandıkların toplamı. Katılım = milletvekilliği seçiminde oy kullanan ÷ kayıtlı seçmen.',
  fn: (sandiklar) => {
    const p = dash.params(); const s = SE.sel(sandiklar, p);
    const kayitli = d3.sum(s, (d) => d.kayitli), oy = d3.sum(s, (d) => d.mv_oy_kullanan), gecersiz = d3.sum(s, (d) => d.mv_gecersiz_pusula);
    const us = Array.isArray(p.secim) ? p.secim : [];
    const alan = !us.length ? 'Ülke' : us.length === 1 ? SE.unitLabel(us[0]) : `${us.length} seçili alan (toplam)`;
    return [{ alan, sandik: s.length, mahalle: new Set(s.map(SE.bolge)).size, kayitli, oy_kullanan: oy, katilim: SE.pct(oy, kayitli), gecersiz, gecersiz_oran: SE.pct(gecersiz, oy) }];
  },
});

dash.calc('mv_parti_alan', {
  inputs: ['sandiklar', 'mv_parti'], title: 'Milletvekilliği: partilerin oyu (seçili alan)',
  description: 'Pusula = partiye mühür basılan geçerli pusula. Oy ve oran Yüksek Mahkeme hesabıyla: mühür × aday sayısı, bağımsızlar kendi oyuyla.',
  fn: (sandiklar, mv_parti) => {
    const ids = new Set(SE.sel(sandiklar, dash.params()).map((d) => d.sid)); const m = new Map();
    for (const r of mv_parti) if (ids.has(r.sid)) { const a = m.get(r.parti) || { parti: r.parti, pusula: 0, oy: 0 }; a.pusula += r.pusula; a.oy += r.oy; m.set(r.parti, a); }
    const tot = d3.sum([...m.values()], (d) => d.oy);
    return [...m.values()].map((d) => ({ ...d, oran: SE.pct(d.oy, tot) })).sort((a, b) => b.oy - a.oy);
  },
});

dash.calc('mv_mahalle', {
  inputs: ['sandiklar', 'mv_parti'], title: 'Milletvekilliği: mahalle/köy bazında parti oranları',
  description: 'Her mahalle/köy için partilerin oy oranı ve katılım; sıralama seçilen sütuna göre.',
  fn: (sandiklar, mv_parti) => {
    const p = dash.params(); const s = SE.sel(sandiklar, p); const by = new Map(s.map((d) => [d.sid, d])); const g = new Map();
    for (const d of s) { const k = SE.bolge(d); const a = g.get(k) || { bolge: k, ilce: d.ilce, sandik: 0, kayitli: 0, oy_kullanan: 0, oy: {}, t: 0 }; a.sandik++; a.kayitli += d.kayitli; a.oy_kullanan += d.mv_oy_kullanan; g.set(k, a); }
    for (const r of mv_parti) { const d = by.get(r.sid); if (!d) continue; const a = g.get(SE.bolge(d)); a.oy[r.parti] = (a.oy[r.parti] || 0) + r.oy; a.t += r.oy; }
    const out = [...g.values()].map((a) => {
      const o = { bolge: a.bolge, ilce: a.ilce, sandik: a.sandik, kayitli: a.kayitli, katilim: SE.pct(a.oy_kullanan, a.kayitli) };
      for (const [k, c] of SE.MVCOL) o[c] = SE.pct(a.oy[k] || 0, a.t);
      let best = null; for (const k in a.oy) if (!best || a.oy[k] > a.oy[best]) best = k;
      o.birinci = best; return o;
    });
    const srt = p.mvsira || 'kayitli';
    return out.sort((x, y) => (y[srt] ?? -1) - (x[srt] ?? -1));
  },
});

dash.calc('mv_aday_alan', {
  inputs: ['sandiklar', 'mv_parti', 'mv_aday'], title: 'Milletvekilliği: adayların seçili alandaki oyu',
  description: 'Tercih = adaya konan tercih işareti. Toplam = partinin mühürlü pusulası + tercih. Tercih oranı = tercih ÷ partinin mühürlü pusulası.',
  fn: (sandiklar, mv_parti, mv_aday) => {
    const p = dash.params(); const ids = new Set(SE.sel(sandiklar, p).map((d) => d.sid));
    const idx = []; sandiklar.forEach((d, i) => { if (ids.has(d.sid)) idx.push(i); });
    const pus = {}; for (const r of mv_parti) if (ids.has(r.sid)) pus[r.parti] = (pus[r.parti] || 0) + r.pusula;
    const out = [];
    for (const c of mv_aday) {
      if (p.mvparti && c.parti !== p.mvparti) continue;
      const t = c.t.split(','); let tr = 0; for (const i of idx) tr += +t[i];
      const pp = c.parti === 'BAĞIMSIZ' ? 0 : pus[c.parti] || 0;
      out.push({ kod: `${c.parti} | ${c.liste} | ${c.sira}`, aday: c.aday, parti: c.parti, liste: c.liste, secildi: c.secildi ? 'Seçildi' : '', tercih: tr, toplam: pp + tr, tercih_orani: c.parti === 'BAĞIMSIZ' ? null : SE.pct(tr, pp) });
    }
    return out.sort((a, b) => b.tercih - a.tercih);
  },
});

dash.calc('secilen_alan', {
  inputs: ['sandiklar', 'secilenler'], title: 'Seçilenler (seçili alan)',
  description: 'Resmi listelerdeki seçilenler: milletvekilleri seçildikleri ilçe listesine, meclis üyeleri ve başkanlar belediyeye, muhtarlar mahalle/köye göre süzülür.',
  fn: (sandiklar, secilenler) => {
    const s = SE.sel(sandiklar, dash.params());
    const ilce = new Set(s.map((d) => d.ilce)), bel = new Set(s.map((d) => d.belediye)), cev = new Set(s.map((d) => d.belediye + ' - ' + d.mahalle));
    return secilenler.filter((r) => (r.tur === 'Milletvekili' ? ilce.has(r.birim) : r.tur === 'Muhtar' ? cev.has(r.birim) : bel.has(r.birim)))
      .map((r) => ({ kod: `${r.tur} | ${r.birim} | ${r.aday}`, ...r }));
  },
});

dash.calc('bb_belediye', {
  inputs: ['sandiklar', 'bb'], title: 'Belediye başkanlığı: belediye sonuçları',
  description: 'Her belediyede birinci ve ikinci aday, aralarındaki fark (puan) ve katılım. En çekişmeli yarış en üstte.',
  fn: (sandiklar, bb) => {
    const p = dash.params(); const bels = new Set(SE.sel(sandiklar, p).map((d) => d.belediye)); const s = sandiklar.filter((d) => bels.has(d.belediye)); const by = new Map(s.map((d) => [d.sid, d]));
    const g = SE.yaris(bb, (r) => by.get(r.sid)?.belediye, (r) => r.aday + ' (' + r.parti + ')', (r) => r.oy);
    const kat = d3.rollup(s.filter((d) => d.bb_gecerli != null), (v) => [d3.sum(v, (d) => d.kayitli), d3.sum(v, (d) => d.yerel_oy_kullanan)], (d) => d.belediye);
    const ilceOf = new Map(s.map((d) => [d.belediye, d.ilce]));
    return [...g].map(([b, a]) => {
      const [k1, v1] = a.c[0], [k2, v2] = a.c[1] || ['—', 0]; const kk = kat.get(b) || [0, 0];
      const m = k1.match(/^(.*) \((.*)\)$/);
      return { belediye: b, ilce: ilceOf.get(b), kazanan: m[1], parti: m[2], oy: v1, oran: SE.pct(v1, a.t), ikinci: k2, fark: SE.pct(v1 - v2, a.t), katilim: SE.pct(kk[1], kk[0]) };
    }).sort((x, y) => x.fark - y.fark);
  },
});

dash.calc('bb_alan', {
  inputs: ['sandiklar', 'bb'], title: 'Belediye başkanlığı: adayların seçili alandaki oyu',
  description: 'Seçili alandaki sandıklarda adayların oyu; oran o belediyenin seçili alandaki geçerli oyuna göre.',
  fn: (sandiklar, bb) => {
    const by = new Map(SE.sel(sandiklar, dash.params()).map((d) => [d.sid, d]));
    const g = SE.yaris(bb, (r) => by.get(r.sid)?.belediye, (r) => r.aday + '\u0001' + r.parti, (r) => r.oy);
    const out = [];
    for (const [b, a] of g) for (const [k, v] of a.c) { const [aday, parti] = k.split('\u0001'); out.push({ kod: `${b} | ${aday}`, belediye: b, aday, parti, oy: v, oran: SE.pct(v, a.t) }); }
    return out;
  },
});

dash.calc('bb_mahalle', {
  inputs: ['sandiklar', 'bb'], title: 'Belediye başkanlığı: mahalle/köy bazında önde olan',
  description: 'Her mahalle/köyde en çok oy alan aday, oranı ve ikinciyle farkı (puan).',
  fn: (sandiklar, bb) => {
    const by = new Map(SE.sel(sandiklar, dash.params()).map((d) => [d.sid, d]));
    const g = SE.yaris(bb, (r) => (by.get(r.sid) ? SE.bolge(by.get(r.sid)) : null), (r) => r.aday + ' (' + r.parti + ')', (r) => r.oy);
    return [...g].map(([b, a]) => { const [k1, v1] = a.c[0], [k2, v2] = a.c[1] || ['—', 0]; return { bolge: b, onde: k1, oy: v1, oran: SE.pct(v1, a.t), ikinci: k2, fark: SE.pct(v1 - v2, a.t) }; })
      .sort((x, y) => SE.trs(x.bolge, y.bolge));
  },
});

dash.calc('bmu_parti_alan', {
  inputs: ['sandiklar', 'bmu_parti'], title: 'Belediye meclisi: partilerin oyu (seçili alan)',
  description: 'Pusula = partiye mühür basılan geçerli pusula. Oy = mühür × aday sayısı (Yüksek Mahkeme hesabı); oran bu oya göre.',
  fn: (sandiklar, bmu_parti) => {
    const ids = new Set(SE.sel(sandiklar, dash.params()).map((d) => d.sid)); const m = new Map();
    for (const r of bmu_parti) if (ids.has(r.sid)) { const a = m.get(r.parti) || { parti: r.parti, pusula: 0, oy: 0 }; a.pusula += r.pusula; a.oy += r.oy; m.set(r.parti, a); }
    const tot = d3.sum([...m.values()], (d) => d.oy);
    return [...m.values()].map((d) => ({ ...d, oran: SE.pct(d.oy, tot) })).sort((a, b) => b.oy - a.oy);
  },
});

dash.calc('bmu_aday_alan', {
  inputs: ['sandiklar', 'bmu_parti', 'bmu_aday'], title: 'Belediye meclisi: adayların seçili alandaki oyu',
  description: 'Tercih = adaya konan tercih işareti. Toplam = partinin mühürlü pusulası + tercih. Tercih oranı = tercih ÷ partinin mühürlü pusulası.',
  fn: (sandiklar, bmu_parti, bmu_aday) => {
    const ids = new Set(SE.sel(sandiklar, dash.params()).map((d) => d.sid)); const pos = new Map(); const belOf = new Map();
    for (const d of sandiklar) { const a = pos.get(d.belediye) || []; a.push(ids.has(d.sid)); pos.set(d.belediye, a); belOf.set(d.sid, d.belediye); }
    const pus = {}; for (const r of bmu_parti) if (ids.has(r.sid)) { const k = belOf.get(r.sid) + '|' + r.parti; pus[k] = (pus[k] || 0) + r.pusula; }
    const out = [];
    for (const c of bmu_aday) {
      const m = pos.get(c.belediye); if (!m || !m.some(Boolean)) continue;
      const t = c.t.split(','); let tr = 0; m.forEach((on, i) => { if (on) tr += +t[i]; });
      const pp = c.parti === 'BAĞIMSIZ' ? 0 : pus[c.belediye + '|' + c.parti] || 0;
      out.push({ kod: `${c.belediye} | ${c.parti} | ${c.sira}`, belediye: c.belediye, aday: c.aday, parti: c.parti, secildi: c.secildi ? 'Seçildi' : '', tercih: tr, toplam: pp + tr, tercih_orani: c.parti === 'BAĞIMSIZ' ? null : SE.pct(tr, pp) });
    }
    return out.sort((a, b) => b.tercih - a.tercih);
  },
});

dash.calc('muhtar_alan', {
  inputs: ['sandiklar', 'muhtar'], title: 'Muhtarlık: mahalle/köy sonuçları',
  description: 'Her muhtarlıkta seçili sandıklardaki en çok oy alan aday, oranı ve ikinciyle farkı (puan). En çekişmeli yarış en üstte.',
  fn: (sandiklar, muhtar) => {
    const by = new Map(SE.sel(sandiklar, dash.params()).map((d) => [d.sid, d]));
    const g = SE.yaris(muhtar, (r) => (by.has(r.sid) ? r.cevre : null), (r) => r.aday, (r) => r.oy);
    const bol = new Map(); for (const r of muhtar) if (by.has(r.sid)) bol.set(r.cevre, SE.bolge(by.get(r.sid)));
    return [...g].map(([c, a]) => { const [k1, v1] = a.c[0], [k2, v2] = a.c[1] || ['—', 0]; return { muhtarlik: c, bolge: bol.get(c), onde: k1, oy: v1, oran: SE.pct(v1, a.t), ikinci: k2, fark: SE.pct(v1 - v2, a.t), aday_sayisi: a.c.length }; })
      .sort((x, y) => x.fark - y.fark);
  },
});

dash.calc('muhtar_aday', {
  inputs: ['sandiklar', 'muhtar'], title: 'Muhtarlık: adayların oyu (seçili alan)',
  description: 'Seçili sandıklarda her muhtar adayının oyu ve muhtarlıktaki geçerli oya oranı.',
  fn: (sandiklar, muhtar) => {
    const ids = new Set(SE.sel(sandiklar, dash.params()).map((d) => d.sid));
    const g = SE.yaris(muhtar, (r) => (ids.has(r.sid) ? r.cevre : null), (r) => r.aday, (r) => r.oy);
    const out = []; for (const [c, a] of g) a.c.forEach(([k, v], i) => out.push({ kod: `${c} | ${k}`, muhtarlik: c, sira: i + 1, aday: k, oy: v, oran: SE.pct(v, a.t) }));
    return out.sort((x, y) => SE.trs(x.muhtarlik, y.muhtarlik) || x.sira - y.sira);
  },
});

dash.calc('ih_alan', {
  inputs: ['sandiklar', 'ihtiyar'], title: 'İhtiyar heyeti: adayların oyu (seçili alan)',
  description: 'Seçili sandıklarda her ihtiyar heyeti adayının oyu ve mahalle/köy içindeki sırası (çok oylu seçim).',
  fn: (sandiklar, ihtiyar) => {
    const ids = new Set(SE.sel(sandiklar, dash.params()).map((d) => d.sid));
    const g = SE.yaris(ihtiyar, (r) => (ids.has(r.sid) ? r.cevre : null), (r) => r.aday, (r) => r.oy);
    const out = []; for (const [c, a] of g) a.c.forEach(([k, v], i) => out.push({ kod: `${c} | ${k}`, muhtarlik: c, sira: i + 1, aday: k, oy: v }));
    return out.sort((x, y) => SE.trs(x.muhtarlik, y.muhtarlik) || x.sira - y.sira);
  },
});

dash.calc('karne_secenek', {
  inputs: ['sandiklar', 'mv_aday', 'bb', 'bmu_aday', 'muhtar', 'ihtiyar'], title: 'Aday karnesi: aday listesi',
  description: 'Seçilen seçim türünde, seçili alanda oy pusulasında yer alan adaylar.',
  fn: (sandiklar, mv_aday, bb, bmu_aday, muhtar, ihtiyar) => {
    const p = dash.params(); const tur = p.krtur || 'mv'; const s = SE.sel(sandiklar, p); const ids = new Set(s.map((d) => d.sid)); const bel = new Set(s.map((d) => d.belediye));
    const out = new Map();
    if (tur === 'mv') for (const c of mv_aday) out.set(`${c.parti} | ${c.liste} | ${c.sira}`, `${c.aday} (${c.parti}, ${c.liste} listesi)`);
    if (tur === 'bmu') for (const c of bmu_aday) if (bel.has(c.belediye)) out.set(`${c.belediye} | ${c.parti} | ${c.sira}`, `${c.aday} (${c.parti}, ${c.belediye})`);
    const belOf = new Map(s.map((d) => [d.sid, d.belediye]));
    if (tur === 'bb') for (const r of bb) if (ids.has(r.sid)) { const b = belOf.get(r.sid); out.set(`${b} | ${r.aday}`, `${r.aday} (${r.parti}, ${b})`); }
    for (const [t, rows] of [['muhtar', muhtar], ['ih', ihtiyar]]) if (tur === t) for (const r of rows) if (ids.has(r.sid)) out.set(`${r.cevre} | ${r.aday}`, `${r.aday} (${r.cevre})`);
    return [...out].map(([kod, etiket]) => ({ kod, etiket })).sort((a, b) => SE.trs(a.etiket, b.etiket));
  },
});

dash.calc('karne', {
  inputs: ['sandiklar', 'mv_parti', 'mv_aday', 'bb', 'bmu_parti', 'bmu_aday', 'muhtar', 'ihtiyar'], title: 'Aday karnesi',
  description: 'Seçilen adayın mahalle/köy ya da sandık bazında oyu. Milletvekili ve meclis üyesinde oran = tercih ÷ partinin mühürlü pusulası; diğerlerinde oran = adayın oyu ÷ o yarıştaki geçerli oy.',
  fn: (sandiklar, mv_parti, mv_aday, bb, bmu_parti, bmu_aday, muhtar, ihtiyar) => {
    const p = dash.params(); const tur = p.krtur || 'mv', kod = p.kraday; if (!kod) return [];
    const s = SE.sel(sandiklar, p); const sel = new Map(s.map((d) => [d.sid, d]));
    const grp = (d) => (p.krgrup === 'sandik' ? `${d.ilce} ${d.sandik}. sandık — ${d.mahalle}` : SE.bolge(d));
    const g = new Map();
    const add = (d, oy, tercih, taban) => { const k = grp(d); const a = g.get(k) || { birim: k, sandik: 0, oy: 0, tercih: tercih == null ? null : 0, taban: 0 }; a.sandik++; a.oy += oy; if (tercih != null) a.tercih += tercih; a.taban += taban; g.set(k, a); };
    if (tur === 'mv' || tur === 'bmu') {
      const list = tur === 'mv' ? mv_aday : bmu_aday; const partiRows = tur === 'mv' ? mv_parti : bmu_parti;
      const c = list.find((x) => (tur === 'mv' ? `${x.parti} | ${x.liste} | ${x.sira}` : `${x.belediye} | ${x.parti} | ${x.sira}`) === kod); if (!c) return [];
      const pus = new Map(); for (const r of partiRows) if (r.parti === c.parti && sel.has(r.sid)) pus.set(r.sid, r.pusula);
      const scope = tur === 'mv' ? sandiklar : sandiklar.filter((d) => d.belediye === c.belediye);
      const t = c.t.split(',');
      scope.forEach((d, i) => { if (!sel.has(d.sid)) return; const tr = +t[i]; const pp = c.parti === 'BAĞIMSIZ' ? 0 : pus.get(d.sid) || 0; add(d, pp + tr, tr, pp); });
    } else {
      const rows = tur === 'bb' ? bb : tur === 'muhtar' ? muhtar : ihtiyar;
      const [unit, aday] = kod.split(' | ');
      const inRace = (r) => (tur === 'bb' ? sel.get(r.sid)?.belediye === unit : r.cevre === unit);
      const tot = new Map(), mine = new Map();
      for (const r of rows) if (sel.has(r.sid) && inRace(r)) { tot.set(r.sid, (tot.get(r.sid) || 0) + r.oy); if (r.aday === aday) mine.set(r.sid, (mine.get(r.sid) || 0) + r.oy); }
      for (const [sid, t] of tot) add(sel.get(sid), mine.get(sid) || 0, null, t);
    }
    return [...g.values()].map((a) => ({ ...a, oran: SE.pct(a.tercih != null ? a.tercih : a.oy, a.taban) })).sort((x, y) => (y.oran ?? -1) - (x.oran ?? -1));
  },
});

dash.calc('karne_ozet', {
  inputs: ['karne'], title: 'Aday karnesi özeti', description: 'Karnedeki satırların toplamı; en yüksek ve en düşük oranlı birim.',
  fn: (karne) => {
    if (!karne || !karne.length) return [];
    const tr = karne[0].tercih != null; const oy = d3.sum(karne, (d) => d.oy), te = tr ? d3.sum(karne, (d) => d.tercih) : null, tb = d3.sum(karne, (d) => d.taban);
    return [{ oy, tercih: te, taban: tb, oran: SE.pct(tr ? te : oy, tb), en_iyi: karne[0].birim, en_zayif: karne[karne.length - 1].birim, birim_sayisi: karne.length }];
  },
});

dash.calc('uyarilar', {
  inputs: ['sandiklar'], title: 'Kaynakta dikkat çeken sandıklar',
  description: 'Milletvekilliği seçiminde oy kullanan sayısı kayıtlı seçmenden fazla görünen sandıklar (kaynaktaki haliyle).',
  fn: (sandiklar) => sandiklar.filter((d) => d.mv_oy_kullanan > d.kayitli).map((d) => ({ sid: d.sid, bolge: SE.bolge(d), kayitli: d.kayitli, mv_oy_kullanan: d.mv_oy_kullanan, katilim: SE.pct(d.mv_oy_kullanan, d.kayitli) })),
});

dash.calc('bb_eksik', {
  inputs: ['sandiklar', 'bb'], title: 'Başkanlık sonucu olmayan belediyeler',
  description: 'Sandık listesinde olup belediye başkanlığı sonuç dosyasında hiç oyu bulunmayan belediyeler.',
  fn: (sandiklar, bb) => {
    const has = new Set(bb.map((r) => r.sid)); const m = new Map();
    for (const d of sandiklar) { if (d.belediye === 'Yerel seçim yapılmayan sandık') continue; const a = m.get(d.belediye) || { belediye: d.belediye, sandik: 0, sonuclu: 0 }; a.sandik++; if (has.has(d.sid)) a.sonuclu++; m.set(d.belediye, a); }
    return [...m.values()].filter((a) => a.sonuclu === 0);
  },
});
