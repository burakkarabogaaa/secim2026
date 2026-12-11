(function () {
  const TR = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
  SE.norm = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => TR[c]).normalize('NFD').replace(/[̀-ͯ]/g, '');
  SE.sg = (v) => (v == null || isNaN(v) ? '—' : (v > 0 ? '+' : '') + SE.pp(v));
  // Başkan adayının oranı ile partisinin aynı sandıklardaki milletvekilliği oranı, grup bazında
  SE.bbVsParti = (sandiklar, bb, mv_parti, p, groupOf) => {
    const sel = new Map(SE.sel(sandiklar, p).map((d) => [d.sid, d]));
    const partiler = new Set(mv_parti.map((r) => r.parti)); partiler.delete('BAĞIMSIZ');
    const g = new Map(); const get = (k, d) => { let a = g.get(k); if (!a) { a = { grup: k, belediye: d.belediye, bt: 0, bc: new Map(), mt: 0, mp: {} }; g.set(k, a); } return a; };
    const bbSids = new Set();
    for (const r of bb) { const d = sel.get(r.sid); if (!d) continue; bbSids.add(r.sid); const a = get(groupOf(d), d); a.bt += r.oy; const k = r.aday + '\u0001' + r.parti; a.bc.set(k, (a.bc.get(k) || 0) + r.oy); }
    for (const r of mv_parti) { if (!bbSids.has(r.sid)) continue; const a = get(groupOf(sel.get(r.sid)), sel.get(r.sid)); a.mt += r.oy; a.mp[r.parti] = (a.mp[r.parti] || 0) + r.oy; }
    const out = [];
    for (const a of g.values()) for (const [k, v] of a.bc) {
      const [aday, parti] = k.split('\u0001'); if (!partiler.has(parti)) continue;
      const ao = SE.pct(v, a.bt), po = SE.pct(a.mp[parti] || 0, a.mt);
      out.push({ kod: `${a.grup} | ${aday}`, grup: a.grup, belediye: a.belediye, aday, parti, aday_orani: ao, parti_orani: po, fark: ao == null || po == null ? null : Math.round((ao - po) * 10) / 10 });
    }
    return out.sort((x, y) => (y.fark ?? -999) - (x.fark ?? -999));
  };
})();

dash.calc('arama_dizin', {
  inputs: ['sandiklar', 'mv_aday', 'bb', 'bmu_aday', 'muhtar', 'ihtiyar'], title: 'Arama listesi',
  description: 'Aranabilen ilçe, belediye, mahalle/köy ve tüm seçimlerdeki aday adları.',
  fn: (sandiklar, mv_aday, bb, bmu_aday, muhtar, ihtiyar) => {
    const out = []; const seen = new Set();
    const add = (r) => { if (seen.has(r.kod)) return; seen.add(r.kod); r.ara = SE.norm(r.etiket + ' ' + r.alt); out.push(r); };
    const bySid = new Map(sandiklar.map((d) => [d.sid, d]));
    const ilceN = d3.rollup(sandiklar, (v) => v.length, (d) => d.ilce);
    for (const [ilce, n] of ilceN) add({ kod: 'ilce|' + ilce, tur: 'İlçe', etiket: ilce, alt: `${n} sandık`, ilce });
    for (const d of sandiklar) {
      if (d.belediye !== 'Yerel seçim yapılmayan sandık') add({ kod: 'bel|' + d.belediye, tur: 'Belediye', etiket: d.belediye, alt: d.ilce + ' ilçesi', ilce: d.ilce, belediye: d.belediye });
      add({ kod: 'sandik|' + d.sid, tur: 'Sandık', etiket: `${d.ilce} ${d.sandik}. sandık`, alt: SE.bolge(d), no: String(d.sandik), ilce: d.ilce, belediye: d.belediye, bolge: SE.bolge(d), sid: d.sid });
      add({ kod: 'mah|' + SE.bolge(d), tur: 'Mahalle / köy', etiket: d.mahalle, alt: d.belediye, ilce: d.ilce, belediye: d.belediye, bolge: SE.bolge(d) });
    }
    for (const c of mv_aday) add({ kod: `mv|${c.parti} | ${c.liste} | ${c.sira}`, tur: 'Milletvekili adayı', etiket: c.aday, alt: `${c.parti}, ${c.liste} listesi`, krtur: 'mv', kraday: `${c.parti} | ${c.liste} | ${c.sira}` });
    for (const r of bb) { const d = bySid.get(r.sid); add({ kod: `bb|${d.belediye} | ${r.aday}`, tur: 'Belediye başkanı adayı', etiket: r.aday, alt: `${r.parti}, ${d.belediye}`, ilce: d.ilce, belediye: d.belediye, krtur: 'bb', kraday: `${d.belediye} | ${r.aday}` }); }
    const ilceOfBel = new Map(sandiklar.map((d) => [d.belediye, d.ilce]));
    for (const c of bmu_aday) add({ kod: `bmu|${c.belediye} | ${c.parti} | ${c.sira}`, tur: 'Meclis üyesi adayı', etiket: c.aday, alt: `${c.parti}, ${c.belediye}`, ilce: ilceOfBel.get(c.belediye), belediye: c.belediye, krtur: 'bmu', kraday: `${c.belediye} | ${c.parti} | ${c.sira}` });
    for (const [t, ad, rows] of [['muhtar', 'Muhtar adayı', muhtar], ['ih', 'İhtiyar heyeti adayı', ihtiyar]]) for (const r of rows) { const d = bySid.get(r.sid); add({ kod: `${t}|${r.cevre} | ${r.aday}`, tur: ad, etiket: r.aday, alt: r.cevre, ilce: d.ilce, belediye: d.belediye, bolge: SE.bolge(d), krtur: t, kraday: `${r.cevre} | ${r.aday}` }); }
    return out;
  },
});

dash.calc('bb_parti_ozet', {
  inputs: ['sandiklar', 'bb', 'mv_parti'], title: 'Başkan adayı ile partisi (belediye bazında)',
  description: 'Başkan adayının oy oranı ile partisinin aynı sandıklardaki milletvekilliği oy oranı. Fark (puan) artıysa aday partisinin önünde.',
  fn: (sandiklar, bb, mv_parti) => SE.bbVsParti(sandiklar, bb, mv_parti, dash.params(), (d) => d.belediye),
});

dash.calc('bb_parti_mah', {
  inputs: ['sandiklar', 'bb', 'mv_parti'], title: 'Başkan adayı ile partisi (mahalle/köy bazında)',
  description: 'Her mahalle/köyde başkan adayının oy oranı ile partisinin aynı sandıklardaki milletvekilliği oy oranı. Fark (puan) artıysa aday partisinin önünde.',
  fn: (sandiklar, bb, mv_parti) => SE.bbVsParti(sandiklar, bb, mv_parti, dash.params(), SE.bolge),
});

dash.calc('hedef', {
  inputs: ['sandiklar', 'mv_parti', 'bb'], title: 'Hedef mahalleler',
  description: 'Seçilen parti için her mahalle/köyde: katılım, oy kullanmayan seçmen, geçersiz oy, milletvekilliğinde ve başkanlıkta en yakın rakibe göre fark (puan; artı = önde). Etiket eşikleri: fark 0 ile −5 puan arası “kıl payı”, katılım alan ortalamasının 5 puan altı “düşük”, geçersiz oran alan ortalamasının 2 puan üstü “yüksek”.',
  fn: (sandiklar, mv_parti, bb) => {
    const p = dash.params(); const P = p.hparti; if (!P) return [];
    const s = SE.sel(sandiklar, p); const sel = new Map(s.map((d) => [d.sid, d]));
    const g = new Map();
    for (const d of s) { const k = SE.bolge(d); const a = g.get(k) || { bolge: k, sandik: 0, kayitli: 0, oy: 0, gec: 0, mv: {}, bb: new Map() }; a.sandik++; a.kayitli += d.kayitli; a.oy += d.mv_oy_kullanan; a.gec += d.mv_gecersiz_pusula; g.set(k, a); }
    for (const r of mv_parti) { const d = sel.get(r.sid); if (d) { const a = g.get(SE.bolge(d)); a.mv[r.parti] = (a.mv[r.parti] || 0) + r.oy; } }
    for (const r of bb) { const d = sel.get(r.sid); if (d) { const a = g.get(SE.bolge(d)); a.bb.set(r.parti, (a.bb.get(r.parti) || 0) + r.oy); } }
    const katOrt = SE.pct(d3.sum(s, (d) => d.mv_oy_kullanan), d3.sum(s, (d) => d.kayitli));
    const gecOrt = SE.pct(d3.sum(s, (d) => d.mv_gecersiz_pusula), d3.sum(s, (d) => d.mv_oy_kullanan));
    const fark = (m) => { const t = d3.sum([...m.values()]); if (!t || !m.has(P)) return [null, null]; const mine = SE.pct(m.get(P), t); let rakip = 0; for (const [k, v] of m) if (k !== P) rakip = Math.max(rakip, SE.pct(v, t)); return [mine, Math.round((mine - rakip) * 10) / 10]; };
    const out = [...g.values()].map((a) => {
      const [mvOran, mvFark] = fark(new Map(Object.entries(a.mv))); const [bbOran, bbFark] = fark(a.bb);
      const katilim = SE.pct(a.oy, a.kayitli), gecersiz_oran = SE.pct(a.gec, a.oy);
      const et = [];
      if (bbFark != null && bbFark < 0 && bbFark >= -5) et.push('Başkanlıkta kıl payı geride');
      if (mvFark != null && mvFark < 0 && mvFark >= -5) et.push('Milletvekilliğinde kıl payı geride');
      if (katilim != null && katOrt != null && katilim <= katOrt - 5) et.push('Düşük katılım');
      if (gecersiz_oran != null && gecOrt != null && gecersiz_oran >= gecOrt + 2) et.push('Yüksek geçersiz oy');
      return { bolge: a.bolge, sandik: a.sandik, kayitli: a.kayitli, katilim, oy_kullanmayan: a.kayitli - a.oy, gecersiz_oran, mv_oran: mvOran, mv_fark: mvFark, bb_oran: bbOran, bb_fark: bbFark, etiket: et.join(' · ') };
    });
    const srt = p.hsira || 'bb_fark';
    const yakin = (f) => (r) => (r[f] == null ? 1e9 : r[f] < 0 ? -r[f] : 1000 + r[f]);
    const key = { bb_fark: yakin('bb_fark'), mv_fark: yakin('mv_fark'), oy_kullanmayan: (r) => -r.oy_kullanmayan, katilim: (r) => r.katilim ?? 1e9, gecersiz_oran: (r) => -(r.gecersiz_oran ?? -1) }[srt] || yakin('bb_fark');
    return out.sort((x, y) => key(x) - key(y));
  },
});

dash.calc('yakin', {
  inputs: ['sandiklar', 'mv_aday', 'bmu_aday'], title: 'Seçilmeye en yakın adaylar',
  description: 'Sandalye kazanan partilerde seçilemeyen adaylar: parti içi sıra (toplam oya göre) ve son seçilen aynı parti adayına göre oy farkı. Milletvekilliğinde seçili alanın ilçe listeleri, meclis üyeliğinde belediyeleri.',
  fn: (sandiklar, mv_aday, bmu_aday) => {
    const s = SE.sel(sandiklar, dash.params()); const ilce = new Set(s.map((d) => d.ilce)), bel = new Set(s.map((d) => d.belediye));
    const out = [];
    const run = (tur, list, birimOf, keep) => {
      const g = d3.group(list.filter((c) => keep(birimOf(c)) && c.parti !== 'BAĞIMSIZ'), (c) => birimOf(c) + '|' + c.parti);
      for (const v of g.values()) {
        const el = v.filter((c) => c.secildi); if (!el.length) continue;
        const son = d3.min(el, (c) => c.toplam); const sirali = [...v].sort((a, b) => b.toplam - a.toplam);
        sirali.forEach((c, i) => { if (!c.secildi) out.push({ kod: `${tur} | ${birimOf(c)} | ${c.parti} | ${c.aday}`, tur, birim: birimOf(c), parti: c.parti, aday: c.aday, parti_sira: i + 1, sandalye: el.length, toplam: c.toplam, son_secilen: son, fark: son - c.toplam }); });
      }
    };
    run('Milletvekili', mv_aday, (c) => c.liste, (b) => ilce.has(b));
    run('Meclis üyesi', bmu_aday, (c) => c.belediye, (b) => bel.has(b));
    return out.sort((a, b) => a.fark - b.fark);
  },
});
