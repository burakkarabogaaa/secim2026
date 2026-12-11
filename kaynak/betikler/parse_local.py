"""Parse local-election (BB, muhtarlık, ihtiyar heyeti, BMU) sandık files + elected lists."""
import re, sys, json, glob, os, collections

TXT, OUT = sys.argv[1], sys.argv[2]
num = lambda s: int(s.replace(',', ''))
problems = []; problems_fixed = []

def hdr(line, h):
    for key, rx in (('sandik', r'Sandık No\s*:\s*(\d+)'), ('kayitli', r'Kayıtlı Seçmen Sayısı\s*:\s*([\d,]+)'),
                    ('oy_kullanan', r'Oy Kullanan Seçmen Sayısı\s*:\s*([\d,]+)'),
                    ('gecerli_pusula', r'Geçerli Oy Pusulası Sayısı\s*:\s*([\d,]+)'),
                    ('gecersiz_pusula', r'Geçersiz Oy Pusulası Sayısı\s*:\s*([\d,]+)'),
                    ('gecerli_oy', r'Geçerli Oy Toplamı\s*:\s*([\d,]+)')):
        m = re.search(rx, line)
        if m: h[key] = num(m.group(1))

ILCE_FROM_FILE = lambda p: re.search(r'__(GAZIMAGUSA|GIRNE|GUZELYURT|ISKELE|LEFKOSA|LEFKE)_', os.path.basename(p)).group(1)
ILCE_TR = {'GAZIMAGUSA': 'GAZİMAĞUSA', 'GIRNE': 'GİRNE', 'GUZELYURT': 'GÜZELYURT', 'ISKELE': 'İSKELE', 'LEFKOSA': 'LEFKOŞA', 'LEFKE': 'LEFKE'}

def parse_pusula_sandik(pattern, kind):
    """BB / MUHTARLIK / IHTIYAR sandık files: one page per sandık."""
    sandiklar, rows = [], []
    for path in sorted(glob.glob(os.path.join(TXT, pattern))):
        ilce = ILCE_TR[ILCE_FROM_FILE(path)]
        cur = None; in_cevre = False
        for ln, line in enumerate(open(path, encoding='utf-8')):
            line = line.rstrip('\n'); s = line.strip()
            if s.startswith('Sandık No'):
                cur = {'ilce': ilce, 'cevre': ''}; sandiklar.append(cur)
            if cur is None: continue
            if s.startswith('Seçim Çevresi'):
                cur['cevre'] = re.split(r'\s{2,}|Geçerli Oy', line.split(':', 1)[1].strip())[0].strip(); in_cevre = True
            elif in_cevre:
                if s.startswith('Kayıtlı') or s.startswith('Oy Kullanan'): in_cevre = False
                elif s and line.startswith(' ' * 20):
                    cur['cevre'] = (cur['cevre'] + ' ' + re.split(r'\s{2,}|Geçerli Oy', s)[0]).strip()
            hdr(line, cur)
            m = re.match(r'^(\d+)\.\s*(.+?)$', s)
            if m and 'ARALIK' not in s:
                body = m.group(2)
                if kind == 'BB':
                    mm = re.match(r'^(.+?)\s{2,}(.+?)\s{2,}([\d,]+)\s+%\s*([\d.]+)$', body)
                    if mm: rows.append(dict(ilce=ilce, sandik=cur['sandik'], cevre=None, sira=int(m.group(1)), aday=mm.group(1), parti=mm.group(2), oy=num(mm.group(3)), _path=(path, cur['sandik']))); continue
                elif kind == 'MUHTAR':
                    mm = re.match(r'^(.+?)\s{2,}([\d,]+)\s+%\s*([\d.]+)$', body)
                    if mm: rows.append(dict(ilce=ilce, sandik=cur['sandik'], sira=int(m.group(1)), aday=mm.group(1), oy=num(mm.group(2)), _path=(path, cur['sandik']))); continue
                else:
                    mm = re.match(r'^(.+?)\s{2,}([\d,]+)$', body)
                    if mm: rows.append(dict(ilce=ilce, sandik=cur['sandik'], sira=int(m.group(1)), aday=mm.group(1), oy=num(mm.group(2)), _path=(path, cur['sandik']))); continue
                problems.append(f'{kind} {os.path.basename(path)}:{ln} {s}')
            elif rows and rows[-1].get('_path') == (path, cur.get('sandik')) and re.match(r'^[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ .\'-]*$', s) and not in_cevre and not s.startswith(('YÜKSEK', 'ADAYLARIN', 'GENEL', 'KURULUŞ', 'SANDIK')) and 'İLÇESİ' not in s:
                rows[-1]['aday'] += ' ' + s; problems_fixed.append(rows[-1]['aday'])
            elif re.match(r'^[A-ZÇĞİÖŞÜ]', s) and not re.match(r'^(Sandık|Seçim|Kayıtlı|Oy Kullanan|Aday Adı|YÜKSEK|ADAYLARIN|KURULUŞ|SANDIK|GENEL|Powered|[A-ZÇĞİÖŞÜ ]+ İLÇESİ)', s) and not in_cevre:
                problems.append(f'{kind}? {os.path.basename(path)}:{ln} {s}')
    # attach cevre
    cev = {(x['ilce'], x['sandik']): x['cevre'] for x in sandiklar}
    for r in rows: r['cevre'] = cev[(r['ilce'], r['sandik'])]; r.pop('_path', None)
    return sandiklar, rows

bb_s, bb_r = parse_pusula_sandik('Yerel Seçimler__Belediye Başkanlığı__*_SANDIK_BAZINDA_*.txt', 'BB')
mu_s, mu_r = parse_pusula_sandik('Yerel Seçimler__Muhtarlık__*_SANDIK_BAZINDA_*.txt', 'MUHTAR')
ih_s, ih_r = parse_pusula_sandik('Yerel Seçimler__İhtiyar Heyeti Üyeliği__*_SANDIK_BAZINDA_*.txt', 'IH')

# BMU sandık
bmu_s, bmu_r = {}, []
re_c = re.compile(r'^(\d+)\s+(\S.*?\S)\s{2,}(\d+)\s+(\d+)\s+(\d+)\s*$')
re_i = re.compile(r'^(\d+)\s+(\S.*?\S)\s{2,}(\d+)\s*$')
for path in sorted(glob.glob(os.path.join(TXT, 'Yerel Seçimler__Belediye Meclis Üyeliği__BMU_SANDIK_BAZINDA_*.txt'))):
    ilce = ILCE_TR[re.search(r'BAZINDA_(\w+)\.txt', path).group(1)]
    bel = None; sno = None; party = None; expect = False
    for ln, line in enumerate(open(path, encoding='utf-8')):
        line = line.rstrip('\n'); s = line.strip()
        m = re.match(r'^(.+?) BELEDİYESİ$', s)
        if m and line.startswith('   '): bel = m.group(1)
        m = re.search(r'Sandık No\s*:\s*(\d+)', line)
        if m:
            sno = int(m.group(1)); h = bmu_s.setdefault((ilce, sno), {'ilce': ilce, 'sandik': sno, 'belediye': bel})
        if sno is not None:
            h = {}; hdr(line, h); h.pop('sandik', None)
            for k, v in h.items():
                old = bmu_s[(ilce, sno)].get(k)
                if old is not None and old != v: problems.append(f'BMU hdr mismatch {path}:{ln}')
                bmu_s[(ilce, sno)][k] = v
        if 'ADAYLARA GÖRE PUSULA SIRALI OY DAĞILIMI' in s: expect = True; continue
        if expect and s:
            expect = False
            if not s.startswith('Aday Adı'): party = s; continue
        if not s or s.startswith(('Aday Adı', 'TOPLAM', 'GENEL TOPLAM')) or 'YÜKSEK MAHKEME' in s or '6 ARALIK' in s: continue
        m = re_c.match(s)
        if m:
            bmu_r.append(dict(ilce=ilce, belediye=bel, sandik=sno, parti=party, sira=int(m.group(1)), aday=m.group(2), muhur=int(m.group(3)), tercih=int(m.group(4)), toplam=int(m.group(5)))); continue
        m = re_i.match(s)
        if m:
            bmu_r.append(dict(ilce=ilce, belediye=bel, sandik=sno, parti=party, sira=int(m.group(1)), aday=m.group(2), muhur=0, tercih=int(m.group(3)), toplam=int(m.group(3)))); continue
        if re.match(r'^\d+\s', s): problems.append(f'BMU {os.path.basename(path)}:{ln} {s}')

# Elected lists (MV district files, BMU belediye files)
def elected(pattern, title):
    out = []
    for path in sorted(glob.glob(os.path.join(TXT, pattern))):
        on = False; unit = None
        for line in open(path, encoding='utf-8'):
            s = line.strip()
            m = re.match(r'^(.+?) (İLÇESİ|BELEDİYESİ)$', s)
            if m and not on: unit = m.group(1)
            if title in s: on = True; continue
            if on:
                m = re.match(r'^(\S+(?: \d+)?)\s{2,}(\S.*?\S)\s{2,}([\d,]+)\s+([\d,]+)\s+([\d,]+)$', s)
                if m: out.append(dict(birim=unit, parti=m.group(1), aday=m.group(2), muhur=num(m.group(3)), tercih=num(m.group(4)), toplam=num(m.group(5))))
    return out

mv_el = elected('Milletvekilliği__*_ILCESI_MILLETVEKILLIGI_SECIM_SONUCLARI*.txt', 'PARTİLERE GÖRE MİLLETVEKİLİ DAĞILIMI')
bmu_el = elected('Yerel Seçimler__Belediye Meclis Üyeliği__*_BELEDIYESI_BMU_SECIM_SONUCLARI*.txt', 'PARTİLERE GÖRE BELEDİYE MECLİS ÜYESİ DAĞILIMI')

def winners(pattern, cols):
    out = []
    for path in sorted(glob.glob(os.path.join(TXT, pattern))):
        ilce = ILCE_TR[ILCE_FROM_FILE(path)]
        for line in open(path, encoding='utf-8'):
            s = line.strip(); parts = re.split(r'\s{2,}', s)
            if len(parts) == cols and re.match(r'^[\d,]+$', parts[-1]):
                out.append([ilce] + parts)
    return out
bb_win = winners('Yerel Seçimler__Belediye Başkanlığı__*KAZANAN*.txt', 4)
mu_win = winners('Yerel Seçimler__Muhtarlık__*KAZANAN*.txt', 3)

json.dump(dict(bb_s=bb_s, bb_r=bb_r, mu_s=mu_s, mu_r=mu_r, ih_s=ih_s, ih_r=ih_r, bmu_s=list(bmu_s.values()), bmu_r=bmu_r,
               mv_el=mv_el, bmu_el=bmu_el, bb_win=bb_win, mu_win=mu_win), open(OUT, 'w'), ensure_ascii=False)
for k, v in dict(bb_s=bb_s, bb_r=bb_r, mu_s=mu_s, mu_r=mu_r, ih_s=ih_s, ih_r=ih_r, bmu_s=bmu_s, bmu_r=bmu_r, mv_el=mv_el, bmu_el=bmu_el, bb_win=bb_win, mu_win=mu_win).items():
    print(k, len(v))
print('problems', len(problems), 'wrapped names joined', problems_fixed)
for p in problems[:40]: print(p)
