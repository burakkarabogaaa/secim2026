"""Build one self-contained HTML file of the panel: page + scripts + d3 + data + a small stand-in for the dashboard runtime."""
import json, os, sys
PAGE, OUT_DATA, D3, OUT = sys.argv[1:5]
SCRIPTS = sys.argv[5].split(",")
EXTRA_CSS = open(sys.argv[6]).read() if len(sys.argv) > 6 else ""
rd = lambda p: open(p, encoding='utf-8').read()
import re
safe = lambda s: re.sub(r'</(script)', r'<\\/\1', s, flags=re.I)

body = rd(os.path.join(PAGE, 'index.html'))
for f in SCRIPTS:
    tag = f'<script src="{f}"></script>'
    assert body.count(tag) == 1, f
    body = body.replace(tag, '')
body = body.replace('<meta name="dash-one-writer">\n', '').replace('<meta name="dash-form" content="dashboard">\n', '')

params = {"ilce": "", "belediye": "", "mahalle": "", "sandik": "", "mvsira": "kayitli", "mvparti": "", "krtur": "mv",
          "kraday": "", "krgrup": "bolge", "hparti": "", "hsira": "bb_fark", "secim": [], "kiyasAday": [], "k22sira": "secmen26", "k22parti": "", "k22aday": "", "y22sira": "secmen26", "y22parti": "", "y22bb": "", "y22bmu": ""}
datasets = ['sandiklar', 'mv_parti', 'mv_aday', 'bb', 'bmu_parti', 'bmu_aday', 'muhtar', 'ihtiyar', 'secilenler', 'kiyas2022', 'yerel2022']
data_tags = '\n'.join(f'<script type="application/json" data-ds="{d}">{safe(rd(os.path.join(OUT_DATA, d + ".json")))}</script>' for d in datasets)

base_css = """
:root{--color-fg:#1f1e1d;--color-fg-muted:#6b6966;--color-bg:#ffffff;--color-panel:#f7f6f3;--color-border-line:#e3e0da;--color-ok:#2e8b57;--color-warn:#c98a00;--color-bad:#c0392b;
--font-anthropic-sans:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;--font-anthropic-serif:Georgia,"Times New Roman",serif;
--cds-font-size-caption:12px;--cds-font-size-body:14px;--cds-font-size-heading:17px;--cds-font-size-title:26px;--cds-font-weight-medium:600;
--cds-gap-xs:4px;--cds-gap-sm:8px;--cds-gap-md:12px;--cds-gap-lg:16px;--cds-gap-xl:24px;--cds-pad-xs:4px;--cds-pad-sm:8px;--cds-pad-md:12px;--cds-pad-lg:16px;--cds-pad-xl:24px;--cds-radius:8px;
--cds-text-secondary:#6b6966;--cds-surface-popover:#ffffff;--cds-border:#d8d5cf;--cds-shadow-popover:0 4px 16px rgba(0,0,0,.12);color-scheme:light}
@media (prefers-color-scheme:dark){:root{--color-fg:#ecebe8;--color-fg-muted:#a3a19c;--color-bg:#1c1b1a;--color-panel:#262523;--color-border-line:#3a3936;--color-ok:#5cc98d;--color-bad:#ef7a6c;
--cds-text-secondary:#a3a19c;--cds-surface-popover:#2b2a28;--cds-border:#45433f;--cds-shadow-popover:0 4px 16px rgba(0,0,0,.5);color-scheme:dark}}
html,body{margin:0;background:var(--color-bg);color:var(--color-fg)}
#dash-root{max-width:1280px;margin:0 auto;padding:16px;box-sizing:border-box}
.dash-select{font:inherit;font-size:var(--cds-font-size-body);padding:7px 30px 7px 10px;border:1px solid var(--color-border-line);border-radius:var(--cds-radius);background-color:var(--color-bg);color:var(--color-fg);
-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 15px) 50%,calc(100% - 10px) 50%;background-size:5px 5px;background-repeat:no-repeat}
.se-foot{margin-top:24px;font-size:12px;color:var(--color-fg-muted)}
@media print{#dash-root{max-width:none}}
"""

runtime = """
(function () {
  const RAW = {};
  document.querySelectorAll('script[type="application/json"][data-ds]').forEach((el) => { RAW[el.dataset.ds] = JSON.parse(el.textContent); });
  const DEF = %s;
  const KEEP = ['secim', 'kiyasAday', 'hparti', 'hsira', 'mvsira'];
  let params = { ...DEF };
  try { const sv = JSON.parse(localStorage.getItem('secim-paneli-2026') || '{}'); for (const k of KEEP) if (k in sv && typeof sv[k] === typeof DEF[k]) params[k] = sv[k]; } catch (e) {}
  const save = () => { try { const o = {}; for (const k of KEEP) o[k] = params[k]; localStorage.setItem('secim-paneli-2026', JSON.stringify(o)); } catch (e) {} };
  const calcs = {}, cache = new Map(), draws = {}, ons = [];
  let started = false, pending = false;
  const data = (id) => {
    if (RAW[id]) return { status: 'ok', data: RAW[id] };
    const c = calcs[id]; if (!c) return { status: 'missing', data: [] };
    if (!cache.has(id)) {
      try { cache.set(id, { status: 'ok', data: c.fn(...c.inputs.map((i) => data(i).data)) }); }
      catch (e) { console.error(id, e); cache.set(id, { status: 'error', data: [], message: String(e) }); }
    }
    return cache.get(id);
  };
  const runDraw = (n) => { const fn = draws[n]; if (!fn) return; document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => { if (el.closest('[hidden]')) return; try { fn(el); } catch (e) { console.error(n, e); } }); };
  const all = () => { ons.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); Object.keys(draws).forEach(runDraw); };
  const schedule = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; all(); }); };
  window.__seAll = all; window.__seSchedule = schedule; window.__seStart = () => { started = true; all(); };
  window.dash = {
    calc: (id, o) => { calcs[id] = o; }, loader: () => {}, data, refresh: () => {},
    params: () => ({ ...params }),
    setParams: (o) => { for (const k in o) params[k] = o[k] == null ? (Array.isArray(DEF[k]) ? [] : '') : o[k]; cache.clear(); save(); schedule(); },
    resetParams: () => { params = { ...DEF }; cache.clear(); schedule(); },
    draw: (n, fn) => { if (fn) { draws[n] = fn; if (started) runDraw(n); } else runDraw(n); },
    onData: (fn) => { ons.push(fn); try { fn(); } catch (e) { console.error(e); } },
    setLink: (id) => { try { history.replaceState(null, '', '#' + id); } catch (e) {} },
    colors: window.__SE_COLORS || ['#3b6fd4', '#d4553b', '#2f9e74', '#c9922a', '#8a5bd1', '#d0679f', '#3fa4c4', '#8d7152', '#7d7d7d', '#5f8f2f', '#b04a6e', '#4a5fa8'],
  };
})();
""" % json.dumps(params, ensure_ascii=False)

start = """
(function () {
  const t = SE.tab; SE.tab = (id) => { t(id); window.__seSchedule(); };
  window.addEventListener('beforeprint', () => window.__seAll());
  let rt = null; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => window.__seAll(), 150); });
  window.__seStart();
})();
"""

COLORS = rd(os.path.join(PAGE, 'colors.js')) if os.path.exists(os.path.join(PAGE, 'colors.js')) else ''
scripts = [rd(D3), COLORS + runtime] + [rd(os.path.join(PAGE, f)) for f in SCRIPTS] + [start]
html = f"""<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>6 Aralık 2026 Seçim Sonuçları Analiz Paneli</title>
<style>{EXTRA_CSS or base_css}</style>
</head>
<body>
<div id="dash-root">
{body}
<p class="se-foot">Seçimleriniz bu tarayıcıda saklanır. Kaynak: Yüksek Mahkeme Bilgi İşlem Merkezi, 6 Aralık 2026 seçim sonuç PDF'leri (sandık bazında). Veriler dosyanın içindedir; internet bağlantısı gerekmez.</p>
</div>
{data_tags}
{''.join(f'<script>{safe(s)}</script>' + chr(10) for s in scripts)}
</body>
</html>
"""
open(OUT, 'w', encoding='utf-8').write(html)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')
