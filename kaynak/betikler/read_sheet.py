import re, sys, csv
ss=[re.sub(r'<[^>]+>','',x) for x in re.findall(r'<si>(.*?)</si>',open('xl/sharedStrings.xml',encoding='utf-8').read(),re.S)]
src, out = sys.argv[1], sys.argv[2]
cre=re.compile(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)',re.S); vre=re.compile(r'<v>(.*?)</v>')
w=csv.writer(open(out,'w',newline='',encoding='utf-8')); n=0
buf=''
with open(src,encoding='utf-8') as f:
    while True:
        chunk=f.read(8_000_000)
        if not chunk: break
        buf+=chunk
        parts=buf.split('</row>'); buf=parts.pop()
        for r in parts:
            i=r.find('<row'); 
            if i<0: continue
            row={}
            for c in cre.finditer(r[i:]):
                v=vre.search(c.group(3) or '')
                if not v: continue
                row[c.group(1)]= ss[int(v.group(1))] if 't="s"' in c.group(2) else v.group(1)
            if row:
                cols=sorted(row, key=lambda k:(len(k),k)); w.writerow([row.get(k,'') for k in [chr(65+j) for j in range(15)]]); n+=1
print('rows',n)
