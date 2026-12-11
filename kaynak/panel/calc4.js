// Otomatik bulgular: yalnızca veriden hesaplanan cümleler
dash.calc('bulgular', {
  inputs: ['alan', 'mv_parti_alan', 'mv_mahalle', 'bb_belediye', 'muhtar_alan', 'mv_aday_alan', 'bmu_parti_alan'], title: 'Öne çıkanlar',
  description: 'Seçili alan için veriden hesaplanan öne çıkan sonuçlar.',
  fn: (alan, mvp, mvm, bbb, mua, mva, bmup) => {
    const out = []; const a = alan && alan[0]; if (!a) return out;
    const add = (tur, baslik, deger, aciklama) => out.push({ tur, baslik, deger, aciklama });
    add('katilim', 'Katılım', SE.p(a.katilim), `${SE.n(a.kayitli)} kayıtlı seçmenden ${SE.n(a.oy_kullanan)} kişi milletvekilliği seçiminde oy kullandı.`);
    const pp = (mvp || []).filter((r) => r.parti !== 'BAĞIMSIZ');
    if (pp.length) {
      const [p1, p2] = pp;
      add('mv', 'Milletvekilliğinde birinci parti', `${p1.parti} ${SE.p(p1.oran)}`, p2 ? `İkinci sıradaki ${p2.parti} (${SE.p(p2.oran)}) ile arasında ${SE.pp(Math.round((p1.oran - p2.oran) * 10) / 10)} puan fark var.` : '');
    }
    if (mvm && mvm.length > 1) {
      const c = d3.rollup(mvm, (v) => v.length, (r) => r.birinci); const s = [...c].sort((x, y) => y[1] - x[1]);
      add('hakimiyet', 'Mahalle/köy hâkimiyeti', `${s[0][0]}: ${SE.n(s[0][1])} / ${SE.n(mvm.length)}`, `Milletvekilliğinde ${s[0][0]} ${SE.n(mvm.length)} mahalle/köyün ${SE.n(s[0][1])} tanesinde birinci` + (s[1] ? `; ${s[1][0]} ${SE.n(s[1][1])} tanesinde.` : '.'));
      const ok = mvm.filter((r) => r.katilim != null && r.katilim <= 100);
      if (ok.length > 1) {
        const hi = ok.reduce((x, y) => (y.katilim > x.katilim ? y : x)), lo = ok.reduce((x, y) => (y.katilim < x.katilim ? y : x));
        add('katilim-hi', 'En yüksek katılım', SE.p(hi.katilim), `${hi.bolge} (${SE.n(hi.kayitli)} kayıtlı seçmen).`);
        add('katilim-lo', 'En düşük katılım', SE.p(lo.katilim), `${lo.bolge} (${SE.n(lo.kayitli)} kayıtlı seçmen).`);
      }
    }
    if (bbb && bbb.length) {
      if (bbb.length === 1) { const b = bbb[0]; add('bb', `${b.belediye} Belediye Başkanı`, `${b.kazanan}`, `${b.parti} adayı; oy oranı ${SE.p(b.oran)}. İkinci ${b.ikinci} ile fark ${SE.pp(b.fark)} puan.`); }
      else { const b = bbb[0]; add('bb', 'En çekişmeli başkanlık yarışı', `${b.belediye}`, `${b.kazanan} (${b.parti}) ${SE.pp(b.fark)} puan farkla kazandı; ikinci ${b.ikinci}.`); }
    }
    if (mua && mua.length) {
      const m = mua[0]; add('muhtar', mua.length === 1 ? 'Muhtarlık' : 'En çekişmeli muhtarlık', m.muhtarlik, `${m.onde} ${SE.p(m.oran)} ile önde` + (m.ikinci && m.ikinci !== '—' ? `; ${m.ikinci} ile fark ${SE.pp(m.fark)} puan.` : '; tek aday.'));
    }
    const t = (mva || []).find((r) => r.parti !== 'BAĞIMSIZ');
    if (t) add('aday', 'En çok tercih alan milletvekili adayı', t.aday, `${t.parti}, ${t.liste} listesi. Bu alanda ${SE.n(t.tercih)} tercih oyu; tercih oranı ${SE.p(t.tercih_orani)}.`);
    const bm = (bmup || []).filter((r) => r.parti !== 'BAĞIMSIZ');
    if (bm.length) add('bmu', 'Belediye meclisinde birinci parti', `${bm[0].parti} ${SE.p(bm[0].oran)}`, bm[1] ? `İkinci ${bm[1].parti} ${SE.p(bm[1].oran)}.` : '');
    return out;
  },
});
