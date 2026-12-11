import sys, os, re, subprocess, json
d = sys.argv[1]; out = []
for f in sorted(os.listdir(d)):
    if 'SANDIK_BAZINDA' not in f or not f.endswith('.pdf'): continue
    t = subprocess.run(['pdftotext', '-layout', os.path.join(d, f), '-'], capture_output=True, text=True).stdout
    il = re.search(r'\n\s*(\S.*?) İLÇESİ - BELEDİYE BAŞKANLIĞI', t)[1].strip()
    for blk in re.split(r'Sandık No\s*:', t)[1:]:
        g = lambda p: re.search(p, blk)
        no = int(re.match(r'\s*(\d+)', blk)[1])
        cev = re.search(r'Seçim Çevresi\s*:\s*(.+?)(?:\s{2,}|$)', blk, re.M)[1].strip()
        kay = int(g(r'Kayıtlı Seçmen Sayısı\s*:\s*([\d,.]+)')[1].replace(',', '').replace('.', ''))
        oy = int(g(r'Oy Kullanan Seçmen Sayısı\s*:\s*([\d,.]+)')[1].replace(',', '').replace('.', ''))
        gz = int(g(r'Geçersiz Oy Pusulası Sayısı\s*:\s*([\d,.]+)')[1].replace(',', '').replace('.', ''))
        gc = int(g(r'Geçerli Oy Toplamı\s*:\s*([\d,.]+)')[1].replace(',', '').replace('.', ''))
        cands = []
        for m in re.finditer(r'^\s*\d+\.\s+(.+?)\s{2,}(.+?)\s{2,}([\d,.]+)\s+%', blk, re.M):
            cands.append({'aday': m[1].strip(), 'parti': m[2].strip(), 'oy': int(m[3].replace(',', '').replace('.', ''))})
        out.append({'ilce': il, 'sandik': no, 'cevre': cev, 'kayitli': kay, 'oy_kullanan': oy, 'gecersiz': gz, 'gecerli': gc, 'adaylar': cands})
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
print(len(out))
