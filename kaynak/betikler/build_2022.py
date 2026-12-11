"""2022 milletvekilliği verisini 2026 mahalle/sandık yapısına eşleyip panel için JSON üretir.
Onaylanan eşleşmeler: 221 otomatik (ilçe + mahalle adı), 10 kısaltma farkı, Yukarı Girne -> 2026'daki 3 mahallenin toplamı,
Pile / Kuruova / Taşlıca -> 2026'daki adsız sandıklar (yalnız 2022 kıyasında). Malatya, İplikpazarı, Cevizli: eşleştirilmedi (kullanıcı emin değil)."""
import pandas as pd, json, unicodedata, re, sys, collections
S22, OUT, DST = sys.argv[1], sys.argv[2], sys.argv[3]
d = pd.read_csv(S22)
S26 = pd.DataFrame(json.load(open(f'{OUT}/sandiklar.json')))
A26 = json.load(open(f'{OUT}/mv_aday.json'))

def norm(x):
    x = str(x).upper().replace('İ', 'I').replace('ı', 'I')
    x = unicodedata.normalize('NFD', x); x = ''.join(c for c in x if unicodedata.category(c) != 'Mn')
    x = re.sub(r'\bMAH(ALLESI)?\b\.?', '', x); x = re.sub(r'[^A-Z0-9 ]', ' ', x); return ' '.join(x.split())

# ---- 2026 tarafı: sandık -> kıyas birimi
S26['n'] = S26.mahalle.map(norm)
S26['bolge'] = S26.belediye + ' / ' + S26.mahalle
YG = {'YUKARI GIRNE DEGIRMENTASI', 'YUKARI GIRNE ESKI TURK', 'YUKARI GIRNE CIFTLIKLER'}
sid2k, kname = {}, {}
for _, s in S26.iterrows():
    if s.ilce == 'GİRNE' and s.n in YG: k = 'GİRNE / YUKARI GİRNE (3 mahallenin toplamı)'
    elif s.sid in ('GAZİMAĞUSA-1', 'GAZİMAĞUSA-2'): k = 'GAZİMAĞUSA / PİLE (2026: 1–2. sandık)'
    elif s.sid == 'İSKELE-15': k = 'İSKELE / KURUOVA (2026: 15. sandık)'
    elif s.sid == 'İSKELE-24': k = 'İSKELE / TAŞLICA (2026: 24. sandık)'
    else: k = s.bolge
    sid2k[s.sid] = k
key26 = {}  # (ilce, norm) -> kkey for normal mahalle
for _, s in S26.iterrows():
    k = sid2k[s.sid]
    if k == s.bolge: key26[(s.ilce, s.n)] = k

# ---- 2022 tarafı: (ilçe, mahalle) -> kıyas birimi
MANUEL = {('GAZİMAĞUSA', 'Yeni Boğaziçi'): 'YENIBOGAZICI', ('GÜZELYURT', 'Aş.Bostancı Mah'): 'ASAGI BOSTANCI', ('GÜZELYURT', 'Y.Bostancı Mah'): 'YUKARI BOSTANCI',
          ('GÜZELYURT', 'Lala M.Paşa Mah Güz'): 'LALA MUSTAFA PASA GUZ', ('GİRNE', 'Cağlayan Mah Asanca'): 'CAGLAYAN ALS', ('GİRNE', 'Aş.Dikmen Mah'): 'ASAGI DIKMEN',
          ('GİRNE', 'Y.Dikmen Mah'): 'YUKARI DIKMEN', ('GİRNE', 'Aş.Taşkent'): 'ASAGI TASKENT', ('GİRNE', 'Y.Taşkent'): 'YUKARI TASKENT', ('GİRNE', 'Aş.Girne Mah'): 'ASAGI GIRNE'}
OZEL = {('GİRNE', 'Yukarı Girne Mah'): 'GİRNE / YUKARI GİRNE (3 mahallenin toplamı)', ('GAZİMAĞUSA', 'Pile'): 'GAZİMAĞUSA / PİLE (2026: 1–2. sandık)',
        ('İSKELE', 'Kuruova'): 'İSKELE / KURUOVA (2026: 15. sandık)', ('İSKELE', 'Taşlıca'): 'İSKELE / TAŞLICA (2026: 24. sandık)'}
ESLESMEDI = {('GİRNE', 'Malatya'), ('LEFKOŞA', 'İplikpazarı'), ('İSKELE', 'Cevizli Mah')}
m22 = d.drop_duplicates(['İlçe', 'Mahalle/Köy'])[['İlçe', 'Mahalle/Köy']]
k22 = {}
for il, m in zip(m22['İlçe'], m22['Mahalle/Köy']):
    if (il, m) in OZEL: k22[(il, m)] = OZEL[(il, m)]
    elif (il, m) in ESLESMEDI: k22[(il, m)] = None
    elif (il, m) in MANUEL: k22[(il, m)] = key26[(il, MANUEL[(il, m)])]
    else: k22[(il, m)] = key26.get((il, norm(m)))
missing = [k for k, v in k22.items() if v is None and k not in ESLESMEDI]
assert not missing, missing
d['kkey'] = [k22[(a, b)] for a, b in zip(d['İlçe'], d['Mahalle/Köy'])]

# ---- 2022 sandık ve parti toplamları
sand = d.drop_duplicates(['İlçe', 'Sandık No'])
pm = d.drop_duplicates(['İlçe', 'Sandık No', 'PARTİ'])[['İlçe', 'Sandık No', 'kkey', 'PARTİ', 'muhur']]
pk = d.groupby(['İlçe', 'Sandık No', 'PARTİ']).karma.sum().reset_index()
pm = pm.merge(pk, on=['İlçe', 'Sandık No', 'PARTİ'])
pm['esdeger'] = pm.muhur.fillna(0) + pm.karma / 50
def agg(group_cols):
    s = sand.groupby(group_cols).agg(sandik=('Sandık No', 'count'), secmen=('Seçmen Sayısı', 'sum'), kullanilan=('Kullanılan Oy', 'sum'), gecerli=('Geçerli Oy', 'sum')).reset_index()
    p = pm.groupby(group_cols + ['PARTİ']).agg(esdeger=('esdeger', 'sum'), muhur=('muhur', 'sum'), karma=('karma', 'sum')).reset_index()
    return s, p
out = {'birim': [], 'ilce': [], 'sid2k': sid2k, 'eslesmedi': [f'{a} / {b}' for a, b in sorted(ESLESMEDI)], 'adaylar': []}
s, p = agg(['kkey'])
for _, r in s.iterrows():
    pp = p[p.kkey == r.kkey]
    out['birim'].append({'k': r.kkey, 'sandik': int(r.sandik), 'secmen': int(r.secmen), 'kullanilan': int(r.kullanilan), 'gecerli': int(r.gecerli),
                         'p': {x.PARTİ: round(float(x.esdeger), 2) for x in pp.itertuples()}, 'mu': {x.PARTİ: int(x.muhur or 0) for x in pp.itertuples()}})
s, p = agg(['İlçe'])
for _, r in s.iterrows():
    pp = p[p['İlçe'] == r['İlçe']]
    out['ilce'].append({'ilce': r['İlçe'], 'sandik': int(r.sandik), 'secmen': int(r.secmen), 'kullanilan': int(r.kullanilan), 'gecerli': int(r.gecerli), 'p': {x.PARTİ: round(float(x.esdeger), 2) for x in pp.itertuples()}})

# ---- iki seçimde de aday olanlar
def nname(x): return norm(x)
a26 = collections.defaultdict(list)
for c in A26: a26[nname(c['aday'])].append(c)
SH = {'UBP': 'UBP', 'CTP': 'CTP', 'DP': 'DP', 'YDP': 'YDP', 'HP': 'HP', 'TDP': 'TDP', 'BY': 'BY', 'TKP': 'TKP'}
cand = d.groupby(['ADAY', 'PARTİ', 'ADAYIN İLÇESİ']).agg(toplam=('Toplam', 'sum'), tercih=('tercih', 'sum'), karma=('karma', 'sum')).reset_index()
amb = []
for r in cand.itertuples():
    m = a26.get(nname(r.ADAY), [])
    if len(m) != 1:
        if len(m) > 1: amb.append(r.ADAY)
        continue
    c = m[0]
    rows = d[d.ADAY == r.ADAY]
    t = rows.groupby('kkey').agg(tercih=('tercih', 'sum'), karma=('karma', 'sum')).reset_index()
    out['adaylar'].append({'ad22': r.ADAY, 'parti22': r.PARTİ, 'liste22': r._3, 'toplam22': int(r.toplam), 'tercih22': int(r.tercih), 'karma22': int(r.karma),
                           'kod26': f"{c['parti']} | {c['liste']} | {c['sira']}", 'ad26': c['aday'], 'parti26': c['parti'], 'liste26': c['liste'], 'toplam26': c['toplam'], 'tercih26': c['tercih'], 'secildi26': c['secildi'],
                           'k': {x.kkey: [int(x.tercih), int(x.karma)] for x in t.itertuples() if x.kkey}})
json.dump(out, open(DST, 'w'), ensure_ascii=False, separators=(',', ':'))
nat = pm.groupby('PARTİ').esdeger.sum(); print('ulusal pay', (100 * nat / nat.sum()).round(2).sort_values(ascending=False).head(6).to_dict())
print('birim', len(out['birim']), 'ilce', len(out['ilce']), 'iki seçimde aday', len(out['adaylar']), 'belirsiz isim', amb)
cov = sand[sand.kkey.notna()]['Seçmen Sayısı'].sum() / sand['Seçmen Sayısı'].sum(); print('2022 seçmen kapsamı', round(100 * cov, 2))
print('2026 birim sayısı', len(set(sid2k.values())), 'eşleşen 2026 birim', len(set(sid2k.values()) & set(b['k'] for b in out['birim'])))
