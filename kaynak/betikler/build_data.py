"""Build the dashboard's JSON data files from the parsed PDF data."""
import json, collections, os, sys
D = sys.argv[1]; OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
M = json.load(open(os.path.join(D, 'mv_raw.json')))
L = json.load(open(os.path.join(D, 'local_raw.json')))

SHORT = {'DEMOKRAT PARTİ': 'DP', 'TOPLUMSAL ADALET VE MÜCADELE PARTİSİ': 'TAM PARTİ', 'CUMHURİYETÇİ TÜRK PARTİSİ': 'CTP',
         'ULUSAL BİRLİK PARTİSİ': 'UBP', 'BAĞIMSIZLIK YOLU': 'BY', 'HALKIN PARTİSİ': 'HP', 'YENİDEN DOĞUŞ PARTİSİ': 'YDP',
         'TOPLUMCU DEMOKRASİ PARTİSİ': 'TDP', 'BAĞIMSIZ': 'BAĞIMSIZ'}
sh = lambda p: SHORT.get(p, p)
sid = lambda ilce, n: f'{ilce}-{n}'

# ---- sandıklar (master) ----
cevre = {}
for src in ('ih_s', 'mu_s', 'bb_s'):
    for s in L[src]: cevre[(s['ilce'], s['sandik'])] = s['cevre']
bmu = {(s['ilce'], s['sandik']): s for s in L['bmu_s']}
bb = {(s['ilce'], s['sandik']): s for s in L['bb_s']}
belediyeler = sorted({s['belediye'] for s in L['bmu_s']}, key=len, reverse=True)
def split_cevre(c):
    for b in belediyeler:
        if c.startswith(b + ' - '): return b, c[len(b) + 3:]
        if c.startswith(b + ' -'): return b, c[len(b) + 2:].strip()
    return None, c
order = sorted(M['sandiklar'], key=lambda s: (s['ilce'], s['sandik']))
sand = []
for s in order:
    k = (s['ilce'], s['sandik']); b = bmu.get(k); c = cevre.get(k)
    bel = b['belediye'] if b else None
    mah = None
    if c:
        cb, mah = split_cevre(c)
        if bel and cb and cb != bel: print('WARN belediye mismatch', k, bel, cb)
        bel = bel or cb
    sand.append(dict(sid=sid(*k), ilce=s['ilce'], belediye=bel or 'Yerel seçim yapılmayan sandık', mahalle=mah or 'Mahalle belirtilmemiş',
                     sandik=s['sandik'], kayitli=s['kayitli'], mv_oy_kullanan=s['oy_kullanan'], mv_gecerli_pusula=s['gecerli_pusula'],
                     mv_gecersiz_pusula=s['gecersiz_pusula'],
                     yerel_oy_kullanan=b['oy_kullanan'] if b else None,
                     bb_gecerli=bb[k]['gecerli_oy'] if k in bb else None, bb_gecersiz=bb[k]['gecersiz_pusula'] if k in bb else None,
                     bmu_gecerli_pusula=b['gecerli_pusula'] if b else None, bmu_gecersiz_pusula=b['gecersiz_pusula'] if b else None))
idx = {x['sid']: i for i, x in enumerate(sand)}

# ---- MV party per sandık ----
listsize = collections.Counter()
seen = set()
for r in M['rows']:
    if (r['parti'], r['liste'], r['sira']) not in seen: seen.add((r['parti'], r['liste'], r['sira'])); listsize[r['parti']] += 1
mvp = {}
for r in M['rows']:
    k = (sid(r['ilce'], r['sandik']), sh(r['parti']))
    if r['parti'] == 'BAĞIMSIZ':
        mvp.setdefault(k, dict(sid=k[0], parti='BAĞIMSIZ', pusula=0, oy=0)); mvp[k]['oy'] += r['toplam']
    else:
        if k not in mvp: mvp[k] = dict(sid=k[0], parti=k[1], pusula=r['muhur'], oy=0)
        mvp[k]['oy'] += r['muhur']          # official party vote = mühür x list size, summed
mv_parti = sorted(mvp.values(), key=lambda x: (idx[x['sid']], x['parti']))

# ---- MV candidates ----
el_mv = {(e['parti'], e['aday']) for e in L['mv_el']}
cand = collections.OrderedDict()
for r in M['rows']:
    k = (r['parti'], r['liste'], r['sira'], r['aday'])
    c = cand.setdefault(k, dict(aday=r['aday'], parti=sh(r['parti']), liste=r['liste'], sira=r['sira'], toplam=0, tercih=0, mühür=0, t=[0] * len(sand)))
    c['toplam'] += r['toplam']; c['tercih'] += r['tercih']; c['mühür'] += r['muhur']
    c['t'][idx[sid(r['ilce'], r['sandik'])]] = r['tercih'] if r['parti'] != 'BAĞIMSIZ' else r['toplam']
mv_aday = []
for c in cand.values():
    c['secildi'] = (c['parti'], c['aday']) in el_mv
    c['muhur'] = c.pop('mühür')
    c['t'] = ','.join(map(str, c['t']))
    mv_aday.append(c)
assert sum(1 for c in mv_aday if c['secildi']) == 50, sum(1 for c in mv_aday if c['secildi'])

# ---- BB ----
bb_rows = [dict(sid=sid(r['ilce'], r['sandik']), sira=r['sira'], aday=r['aday'], parti=r['parti'], oy=r['oy']) for r in L['bb_r']]

# ---- BMU ----
bp = {}
for r in L['bmu_r']:
    k = (sid(r['ilce'], r['sandik']), sh(r['parti']))
    if r['parti'] == 'BAĞIMSIZ':
        bp.setdefault(k, dict(sid=k[0], parti='BAĞIMSIZ', pusula=0, oy=0)); bp[k]['oy'] += r['toplam']
    else:
        if k not in bp: bp[k] = dict(sid=k[0], parti=k[1], pusula=r['muhur'], oy=0)
        bp[k]['oy'] += r['muhur']
bmu_parti = sorted(bp.values(), key=lambda x: (idx[x['sid']], x['parti']))
el_bmu = {(e['birim'], e['parti'], e['aday']) for e in L['bmu_el']}
bel_sids = collections.defaultdict(list)
for x in sand: bel_sids[x['belediye']].append(x['sid'])
bc = collections.OrderedDict()
for r in L['bmu_r']:
    k = (r['belediye'], r['parti'], r['sira'], r['aday'])
    c = bc.setdefault(k, dict(belediye=r['belediye'], aday=r['aday'], parti=sh(r['parti']), sira=r['sira'], toplam=0, tercih=0, muhur=0, _t={}))
    c['toplam'] += r['toplam']; c['tercih'] += r['tercih']; c['muhur'] += r['muhur']
    c['_t'][sid(r['ilce'], r['sandik'])] = r['tercih'] if r['parti'] != 'BAĞIMSIZ' else r['toplam']
bmu_aday = []
for c in bc.values():
    c['t'] = ','.join(str(c['_t'].get(s, 0)) for s in bel_sids[c['belediye']]); del c['_t']
    c['secildi'] = any(e['birim'] == c['belediye'] and e['parti'] == c['parti'] and e['toplam'] == c['toplam'] and c['aday'].startswith(e['aday']) for e in L['bmu_el'])
    bmu_aday.append(c)
print('BMU elected matched', sum(c['secildi'] for c in bmu_aday), 'of', len(L['bmu_el']))

# ---- Muhtarlık / İhtiyar heyeti ----
mu_rows = [dict(sid=sid(r['ilce'], r['sandik']), cevre=r['cevre'], sira=r['sira'], aday=r['aday'], oy=r['oy']) for r in L['mu_r']]
ih_rows = [dict(sid=sid(r['ilce'], r['sandik']), cevre=r['cevre'], sira=r['sira'], aday=r['aday'], oy=r['oy']) for r in L['ih_r']]

# ---- Seçilenler (from the official result lists) ----
num = lambda s: int(str(s).replace(',', ''))
sec = []
for e in L['mv_el']: sec.append(dict(tur='Milletvekili', birim=e['birim'], parti=e['parti'], aday=e['aday'], oy=e['toplam']))
for c in bmu_aday:
    if c['secildi']: sec.append(dict(tur='Belediye meclis üyesi', birim=c['belediye'], parti=c['parti'], aday=c['aday'], oy=c['toplam']))
for w in L['bb_win']: sec.append(dict(tur='Belediye başkanı', birim=w[1], parti=w[3], aday=w[2], oy=num(w[4])))
for w in L['mu_win']: sec.append(dict(tur='Muhtar', birim=w[1], parti='', aday=w[2], oy=num(w[3])))

files = dict(sandiklar=sand, mv_parti=mv_parti, mv_aday=mv_aday, bb=bb_rows, bmu_parti=bmu_parti, bmu_aday=bmu_aday,
             muhtar=mu_rows, ihtiyar=ih_rows, secilenler=sec)
for name, rows in files.items():
    p = os.path.join(OUT, name + '.json')
    json.dump(rows, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(name, len(rows), os.path.getsize(p) // 1024, 'KB')
print('belediyeler', collections.Counter(x['belediye'] for x in sand))
print('no mahalle', [x['sid'] for x in sand if x['mahalle'] == 'Mahalle belirtilmemiş'])
