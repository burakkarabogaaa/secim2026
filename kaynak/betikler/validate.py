"""Cross-check parsed sandık rows against the official summary PDFs."""
import re, json, glob, os, collections, sys
TXT = sys.argv[1]; D = sys.argv[2]
L = json.load(open(os.path.join(D, 'local_raw.json')))
M = json.load(open(os.path.join(D, 'mv_raw.json')))
num = lambda s: int(s.replace(',', ''))

def blocks(path):
    """Yield (unit_text, header dict, [(sira, name, votes)]) per page."""
    page = []
    for line in open(path, encoding='utf-8'):
        if '6 ARALIK 2026' in line and page:
            yield page; page = []
        page.append(line.rstrip('\n'))
    if page: yield page

def parse_block(page):
    unit = []; h = {}; cands = []; i = 0
    for k, line in enumerate(page):
        s = line.strip()
        if re.search(r'\d\d/\d\d/2026', s): break
        if k >= 2 and s and 'SEÇİM' not in s and 'KURULUŞ' not in s and 'İLÇESİ' not in s:
            unit.append(s)
    for line in page:
        s = line.strip()
        for key, rx in (('kayitli', r'Kayıtlı Seçmen Sayısı\s*:\s*([\d,]+)'), ('oy_kullanan', r'Oy Kullanan Seçmen Sayısı\s*:\s*([\d,]+)'),
                        ('gecerli_oy', r'Geçerli Oy Toplamı\s*:\s*([\d,]+)'), ('toplam_sandik', r'Toplam Sandık Sayısı\s*:\s*([\d,]+)')):
            m = re.search(rx, s)
            if m: h[key] = num(m.group(1))
        m = re.match(r'^(\d+)\.\s*(.+?)\s{2,}(?:(\S.*?)\s{2,})?([\d,]+)(?:\s+%\s*[\d.]+)?$', s)
        if m: cands.append([int(m.group(1)), m.group(2), num(m.group(4))])
        elif cands and re.match(r'^[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ .\'-]*$', s) and 'YÜKSEK' not in s:
            cands[-1][1] += ' ' + s
    return ' '.join(unit), h, cands

report = []
def compare(label, kind_rows, sandiklar, keyfn, files):
    agg = collections.defaultdict(lambda: collections.Counter()); hk = collections.defaultdict(collections.Counter)
    for r in kind_rows: agg[keyfn(r)][(r['sira'], r['aday'])] += r['oy']
    for s in sandiklar:
        for f in ('kayitli', 'oy_kullanan', 'gecerli_oy'): hk[keyfn(s)][f] += s.get(f, 0)
        hk[keyfn(s)]['n'] += 1
    ok = bad = 0; seen = set()
    for path in sorted(glob.glob(os.path.join(TXT, files))):
        for page in blocks(path):
            unit, h, cands = parse_block(page)
            if not cands: continue
            ilce = re.search(r'([A-ZÇĞİÖŞÜ]+) İLÇESİ', '\n'.join(page[:5]))
            key = keyfn({'cevre': unit, 'ilce': ilce.group(1) if ilce else None, 'unit': unit})
            seen.add(key)
            got = agg.get(key)
            if got is None: bad += 1; report.append(f'{label}: summary unit not in sandık data: {key}'); continue
            for sira, name, v in cands:
                if got.get((sira, name)) != v: bad += 1; report.append(f'{label} {key}: {sira}.{name} summary={v} sandık={got.get((sira, name))}')
                else: ok += 1
            for f in ('kayitli', 'oy_kullanan', 'gecerli_oy'):
                if f in h and hk[key][f] != h[f]: bad += 1; report.append(f'{label} {key}: {f} summary={h[f]} sandık-sum={hk[key][f]}')
            if 'toplam_sandik' in h and hk[key]['n'] != h['toplam_sandik']: report.append(f'{label} {key}: sandık count summary={h["toplam_sandik"]} parsed={hk[key]["n"]}')
    missing = set(agg) - seen
    for k in missing: report.append(f'{label}: sandık unit with no summary: {k}')
    print(f'{label}: candidate/header checks ok={ok} bad={bad} units={len(seen)} units_no_summary={len(missing)}')

compare('MUHTARLIK', L['mu_r'], L['mu_s'], lambda r: r['cevre'], 'Yerel Seçimler__Muhtarlık__*_PUSULA_SIRASI_NA_GORE_SECIM_SONUCU_muhtarlik.txt')
compare('IHTIYAR', L['ih_r'], L['ih_s'], lambda r: r['cevre'], 'Yerel Seçimler__İhtiyar Heyeti Üyeliği__*_PUSULA_SIRASI_NA_GORE_SECIM_SONUCU_ihtiyar_heyeti_uyeligi.txt')

# BB: belediye names from summary units ("LEFKE BELEDİYESİ")
bel_names = []
for path in glob.glob(os.path.join(TXT, 'Yerel Seçimler__Belediye Başkanlığı__*_ILCESI_PUSULA_*.txt')):
    for page in blocks(path):
        u, h, c = parse_block(page)
        if c: bel_names.append(re.sub(r' BELEDİYESİ$', '', u))
bel_names.sort(key=len, reverse=True)
def bel_of(cevre):
    for b in bel_names:
        if cevre == b or cevre.startswith(b + ' -') or cevre.startswith(b + ' '): return b
    return None
unm = collections.Counter(s['cevre'] for s in L['bb_s'] if bel_of(s['cevre']) is None)
print('BB belediyeler', len(bel_names), 'unmatched cevre', unm)
for r in L['bb_r'] + L['bb_s']: r['belediye'] = bel_of(r['cevre'])
compare('BB', L['bb_r'], L['bb_s'], lambda r: r.get('belediye') or re.sub(r' BELEDİYESİ$', '', r.get('unit', '')), 'Yerel Seçimler__Belediye Başkanlığı__*_ILCESI_PUSULA_*.txt')

# Muhtar winners vs computed
win = {(w[0], w[1]): (w[2], num(w[3])) for w in L['mu_win']}
agg = collections.defaultdict(collections.Counter)
for r in L['mu_r']: agg[(r['ilce'], r['cevre'])][r['aday']] += r['oy']
bad = 0
for k, (name, v) in win.items():
    c = agg.get(k)
    if not c: bad += 1; report.append(f'MUHTAR WIN no data {k}'); continue
    top = c.most_common()
    if top[0][0] != name or top[0][1] != v: bad += 1; report.append(f'MUHTAR WIN {k}: list={name} {v} computed={top[:2]}')
    if len(top) > 1 and top[0][1] == top[1][1]: report.append(f'MUHTAR TIE {k}: {top[:2]}')
print('muhtar winners', len(win), 'bad', bad, 'cevre with data', len(agg))
bbw = {(w[1]): (w[2], w[3], num(w[4])) for w in L['bb_win']}
agg = collections.defaultdict(collections.Counter)
for r in L['bb_r']: agg[r['belediye']][(r['aday'], r['parti'])] += r['oy']
bad = 0
for b, (name, p, v) in bbw.items():
    top = agg[b].most_common(1)[0]
    if top != ((name, p), v): bad += 1; report.append(f'BB WIN {b}: list={name} {p} {v} computed={top}')
print('bb winners', len(bbw), 'bad', bad)

# BMU: candidate totals vs belediye files (pusula sırası pages)
agg = collections.defaultdict(collections.Counter)
for r in L['bmu_r']: agg[r['belediye']][r['aday']] += r['toplam']
ok = bad = 0
for path in glob.glob(os.path.join(TXT, 'Yerel Seçimler__Belediye Meclis Üyeliği__*_BELEDIYESI_BMU_SECIM_SONUCLARI*.txt')):
    bel = None; sect = None
    for line in open(path, encoding='utf-8'):
        s = line.strip()
        m = re.match(r'^(.+?) BELEDİYESİ$', s)
        if m: bel = m.group(1)
        if 'ADAYLARIN PUSULA SIRASINA GÖRE SIRALAMASI' in s: sect = 'p'
        elif 'BÜYÜKTEN KÜÇÜĞE' in s or 'DAĞILIMI' in s or 'PARTİ İÇİ' in s: sect = None
        if sect == 'p':
            m = re.search(r'(\d+)\s+(\S.*?\S)\s{2,}([\d,]+)\s+([\d,]+)\s+([\d,]+)$', s) or re.search(r'(\d+)\s+(\S.*?\S)\s{2,}([\d,]+)$', s)
            if m and not s.startswith(('Toplam', 'Açılan', 'Kayıtlı', 'Oy Kullanan')):
                name = re.sub(r'^\S+(?: \d+)?\s{2,}[\d,]+\s{2,}', '', m.group(2)) if False else m.group(2)
                v = num(m.group(m.lastindex))
                # line may start with "PARTY  total  n NAME": strip leading party/total
                mm = re.match(r'^(?:.*?\s{2,}[\d,]+\s{2,})?(\d+)\s+(\S.*?\S)\s{2,}([\d,]+)(?:\s+([\d,]+)\s+([\d,]+))?$', s)
                if mm: name = mm.group(2); v = num(mm.group(5) or mm.group(3))
                if agg[bel].get(name) == v: ok += 1
                else: bad += 1; report.append(f'BMU {bel}: {name} summary={v} sandık={agg[bel].get(name)}')
print('BMU candidate checks ok', ok, 'bad', bad, 'belediyeler', len(agg))

# MV country totals
S = M['sandiklar']
print('MV kayitli', sum(s['kayitli'] for s in S), 'oy_kullanan', sum(s['oy_kullanan'] for s in S), 'gecerli_oy', sum(r['toplam'] for r in M['rows']))
over = [s for s in S if s['oy_kullanan'] > s['kayitli']]
print('MV sandık with turnout >100%:', len(over))
lo = [s for s in L['bb_s'] if s['oy_kullanan'] > s['kayitli']]
print('BB sandık with turnout >100%:', len(lo))
open(os.path.join(D, 'validation_report.txt'), 'w').write('\n'.join(report))
print('report lines', len(report))
for r in report[:40]: print(' ', r)
