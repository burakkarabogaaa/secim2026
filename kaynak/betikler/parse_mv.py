"""Parse sandık-level MV text files (pdftotext -layout) into rows."""
import re, sys, json, glob, os

TXT = sys.argv[1]
OUT = sys.argv[2]

num = lambda s: int(s.replace(',', '').replace('.', ''))
re_sandik = re.compile(r'Sandık No\s*:\s*(\d+)')
re_kayitli = re.compile(r'Kayıtlı Seçmen Sayısı\s*:\s*([\d,]+)')
re_kullanan = re.compile(r'Oy Kullanan Seçmen Sayısı\s*:\s*([\d,]+)')
re_gecerli = re.compile(r'Geçerli Oy Pusulası Sayısı\s*:\s*([\d,]+)')
re_gecersiz = re.compile(r'Geçersiz Oy Pusulası Sayısı\s*:\s*([\d,]+)')
re_ilce = re.compile(r'^\s{20,}([A-ZÇĞİÖŞÜ]+) İLÇESİ\s*$')
re_cand = re.compile(r'^(\d+)\s+(\S.*?\S)\s{2,}(LEFKOŞA|GAZİMAĞUSA|GİRNE|GÜZELYURT|İSKELE|LEFKE)\s+(\d+)\s+(\d+)\s+(\d+)\s*$')
re_ind = re.compile(r'^(\d+)\s+(\S.*?\S)\s{2,}(LEFKOŞA|GAZİMAĞUSA|GİRNE|GÜZELYURT|İSKELE|LEFKE)\s+(\d+)\s*$')
re_tot = re.compile(r'^\s+(GENEL )?TOPLAM\s+')

sandiklar = {}   # (ilce, no) -> header
rows = []
problems = []
for path in sorted(glob.glob(os.path.join(TXT, 'Milletvekilliği__SANDIK_BAZINDA_MV_*.txt'))):
    ilce = None; sno = None; party = None; expect_party = False
    for ln, line in enumerate(open(path, encoding='utf-8')):
        line = line.rstrip('\n')
        m = re_ilce.match(line)
        if m: ilce = m.group(1)
        m = re_sandik.search(line)
        if m:
            sno = int(m.group(1)); h = sandiklar.setdefault((ilce, sno), {'ilce': ilce, 'sandik': sno})
        for key, rx in (('kayitli', re_kayitli), ('oy_kullanan', re_kullanan), ('gecerli_pusula', re_gecerli), ('gecersiz_pusula', re_gecersiz)):
            m = rx.search(line)
            if m:
                v = num(m.group(1)); h = sandiklar[(ilce, sno)]
                if key in h and h[key] != v: problems.append(f'{path}:{ln} header mismatch {key}')
                h[key] = v
        if 'ADAYLARA GÖRE PUSULA SIRALI OY DAĞILIMI' in line:
            expect_party = True; continue
        if expect_party and line.strip():
            expect_party = False
            if not line.strip().startswith('Aday Adı'):
                party = line.strip(); continue
        s = line.strip()
        if not s or s.startswith('Aday Adı') or re_tot.match(line) or 'YÜKSEK MAHKEME' in s: continue
        m = re_cand.match(s)
        if m:
            rows.append(dict(ilce=ilce, sandik=sno, parti=party, liste=m.group(3), sira=int(m.group(1)), aday=m.group(2),
                             muhur=int(m.group(4)), tercih=int(m.group(5)), toplam=int(m.group(6)))); continue
        m = re_ind.match(s)
        if m and party == 'BAĞIMSIZ':
            rows.append(dict(ilce=ilce, sandik=sno, parti=party, liste=m.group(3), sira=int(m.group(1)), aday=m.group(2),
                             muhur=0, tercih=int(m.group(4)), toplam=int(m.group(4)))); continue
        if re.match(r"^\d+\s", s) and "ARALIK" not in s:
            problems.append(f'{os.path.basename(path)}:{ln} UNPARSED {s}')

json.dump({'sandiklar': list(sandiklar.values()), 'rows': rows}, open(OUT, 'w'), ensure_ascii=False)
print('sandik', len(sandiklar), 'rows', len(rows), 'problems', len(problems))
for p in problems[:60]: print(p)
