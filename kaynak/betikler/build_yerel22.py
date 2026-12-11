"""2022 yerel seçim (25 Aralık 2022) başkanlık ve belediye meclisi verisini 2026 mahalle yapısına eşleyip panel için JSON üretir.
Kaynak: YSK'nin yayımladığı Yüksek Mahkeme sonuç dosyaları (sandık bazında PDF + Excel).
Eşleşmeyen 7 sandık (Lapta'da mahallesi boş 1, İplikpazarı 1, Cevizli 3, Kuruova 1, Taşlıca 1) mahalle kıyasından çıkarıldı
(kullanıcı kararı); belediye toplamlarında resmi sonuçlar olduğu gibi kullanılır."""
import json, sys, glob, re, collections, openpyxl, subprocess, os
BB22, XLS_DIR, PDF_BMU_DIR, OUT = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
B = json.load(open(BB22))
S26 = json.load(open(f'{OUT}/sandiklar.json'))
BM = {'D.MENLİK - AKINCILAR': 'DEĞİRMENLİK - AKINCILAR', 'ERENKÖY - KARPAZ': 'ERENKÖY - KARPAZ', 'GEÇİTKALE-SERDARLI': 'GEÇİTKALE - SERDARLI', 'GÖNYELİ-ALAYKÖY': 'GÖNYELİ - ALAYKÖY',
      'LAPTA-ALS.-ÇAMLIBEL': 'LAPTA-ALSANCAK-ÇAMLIBEL', 'MEHMETÇİK-B.KONUK': 'MEHMETÇİK - BÜYÜKKONUK', 'ÇATALKÖY-ESENTEPE': 'ÇATALKÖY - ESENTEPE'}
b26 = lambda b: BM.get(b, b)
P = lambda p: 'BAĞIMSIZ' if p.startswith('BAĞ') else p
num = lambda s: int(str(s).replace(',', '').replace('.', ''))

# sandık (ilçe, no) -> 2026 bölge anahtarı ve belediye
s2k, s2b = {}, {}
for x in B:
    s2b[(x['ilce'], x['sandik'])] = x['b26']
    if x.get('m26'): s2k[(x['ilce'], x['sandik'])] = f"{x['b26']} / {x['m26']}"
bolge26 = {f"{s['belediye']} / {s['mahalle']}" for s in S26}
assert all(k in bolge26 for k in s2k.values()), [k for k in s2k.values() if k not in bolge26][:5]

out = {'belediye': {}, 'birim': {}, 'bmu_aday': [], 'eslesmedi': []}
bel = out['belediye']; bir = out['birim']
def gb(b): return bel.setdefault(b, {'kayitli': 0, 'oy': 0, 'gecersiz': 0, 'gecerli': 0, 'sandik': 0, 'bb': collections.Counter(), 'bbp': {}, 'bmu': collections.Counter(), 'bmu_muhur': collections.Counter()})
def gk(k, b): return bir.setdefault(k, {'b': b, 'kayitli': 0, 'oy': 0, 'gecersiz': 0, 'gecerli': 0, 'sandik': 0, 'bb': collections.Counter(), 'bmu': collections.Counter(), 'bmu_muhur': collections.Counter()})
for x in B:
    b = x['b26']; tgt = [gb(b)]; k = s2k.get((x['ilce'], x['sandik']))
    if k: tgt.append(gk(k, b))
    else: out['eslesmedi'].append(f"{x['ilce']} {x['sandik']}. sandık ({x['m22'] or 'mahalle adı boş'})")
    for t in tgt:
        t['kayitli'] += x['kayitli']; t['oy'] += x['oy_kullanan']; t['gecersiz'] += x['gecersiz']; t['gecerli'] += x['gecerli']; t['sandik'] += 1
        for c in x['adaylar']: t['bb'][c['aday']] += c['oy']
    for c in x['adaylar']: gb(b)['bbp'][c['aday']] = P(c['parti'])

# belediye meclisi (Excel): OY = mühür, parti oyu = Σ(mühür + karma)
def xls(word):
    f = [x for x in glob.glob(f'{XLS_DIR}/*/*.xlsx') if word in x.encode('utf-8', 'surrogateescape').decode('cp857')][0]
    return list(openpyxl.load_workbook(f, read_only=True).worksheets[0].iter_rows(values_only=True))[1:]
cand = {}
for r in xls('Meclis'):
    if not r[0]: continue
    il, b, no, ad, soy, pt, oy, ka, te = r[:9]; oy, ka, te = num(oy), num(ka), num(te)
    b = b26(b); key = (il, no); assert s2b.get(key) == b, (key, b, s2b.get(key))
    pt = P(pt); k = s2k.get(key); name = f'{ad} {soy}'.strip()
    for t in [gb(b)] + ([gk(k, b)] if k else []): t['bmu'][pt] += oy + ka
    c = cand.setdefault((b, name, pt), {'muhur': 0, 'karma': 0, 'tercih': 0, 'k': collections.defaultdict(lambda: [0, 0])})
    c['muhur'] += oy; c['karma'] += ka; c['tercih'] += te
    if k: c['k'][k][0] += te; c['k'][k][1] += ka
    # partinin sandıktaki mühürlü pusulası (her aday için aynı) -> bir kez say
    for t in [gb(b)] + ([gk(k, b)] if k else []):
        mk = (pt, il, no)
        t.setdefault('_seen', set())
        if mk not in t['_seen']: t['_seen'].add(mk); t['bmu_muhur'][pt] += oy

# resmi BMU parti toplamlarıyla doğrulama (bölme 1 = parti oyu)
off = {}
for f in os.listdir(PDF_BMU_DIR):
    if not f.endswith('BMU_SECIM_SONUCLARI.pdf'): continue
    t = subprocess.run(['pdftotext', '-layout', os.path.join(PDF_BMU_DIR, f), '-'], capture_output=True, text=True).stdout
    m = re.search(r'\n\s*(\S.*?) BELEDİYESİ\s*\n', t); bn = b26(m[1].strip())
    blk = t[t.index('PARTİLERE GÖRE BÖLMELER'):]
    hdr = blk.splitlines()[2:6]; hdr = [l for l in blk.splitlines()[1:8] if l.strip() and not re.match(r'^\s*\d', l)][0]
    names = hdr.split(); row1 = re.search(r'^\s*1\s+(.+)$', blk, re.M)[1].split()
    off[bn] = {n: round(float(v.replace(',', ''))) for n, v in zip(names, row1)}
bad = []
for bn, d in off.items():
    mine = {P(k): v for k, v in gb(bn)['bmu'].items()}
    for n, v in d.items():
        if mine.get(P(n), 0) != v and not n.startswith('BAĞ'): bad.append((bn, n, v, mine.get(P(n))))
print('BMU resmi parti toplamı kontrolü:', len(off), 'belediye,', sum(len(v) for v in off.values()), 'parti; fark:', bad[:5])

for t in list(bel.values()) + list(bir.values()):
    t.pop('_seen', None)
    for f in ('bb', 'bmu', 'bmu_muhur'): t[f] = dict(t[f])
# iki seçimde de meclis adayı olanlar (aynı belediye + aynı ad)
A26 = json.load(open(f'{OUT}/bmu_aday.json'))
n26 = {(a['belediye'], a['aday']): a for a in A26}
for (b, name, pt), c in cand.items():
    a = n26.get((b, name))
    if not a: continue
    out['bmu_aday'].append({'b': b, 'aday': name, 'parti22': pt, 'parti26': a['parti'], 'kod26': f"{a['belediye']} | {a['parti']} | {a['sira']}", 'muhur22': c['muhur'], 'karma22': c['karma'], 'tercih22': c['tercih'],
                            'k': {k: v for k, v in c['k'].items()}})
# aynı belediyede 2022'de aynı adla iki aday varsa: partisi 2026 ile aynı olan alınır
by = collections.defaultdict(list)
for a in out['bmu_aday']: by[a['kod26']].append(a)
out['bmu_aday'] = [ (l[0] if len(l) == 1 else next(x for x in l if x['parti22'] == x['parti26'])) for l in by.values()]
out['ayni_ad'] = [f"{l[0]['b']} / {l[0]['aday']}" for l in by.values() if len(l) > 1]
json.dump(out, open(f'{OUT}/yerel2022.json', 'w'), ensure_ascii=False)
print('belediye', len(bel), 'birim', len(bir), 'iki kez meclis adayı', len(out['bmu_aday']), 'eşleşmeyen', out['eslesmedi'])
