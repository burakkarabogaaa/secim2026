import sys
p='/home/claude/secim/page/index.html'; s=open(p).read()
def rep(old,new):
    global s
    assert s.count(old)==1, old[:60]; s=s.replace(old,new)
rep("@media print{.se-tabs,.se-filters button{display:none}", """.se-search{display:flex;flex-direction:column;gap:4px}
.se-sl{display:flex;flex-direction:column;gap:4px;font-size:var(--cds-font-size-caption);color:var(--color-fg-muted)}
.se-input{font:inherit;font-size:var(--cds-font-size-body);padding:8px 10px;border:1px solid var(--color-border-line);border-radius:var(--cds-radius);background:var(--color-bg);color:var(--color-fg);width:100%;box-sizing:border-box}
.se-wrap .se-results{list-style:none;margin:0;padding:0;max-height:360px;overflow:auto;border-radius:var(--cds-radius)}
.se-results:not(:empty){border:1px solid var(--color-border-line);background:var(--color-panel)}
.se-wrap .se-rit{display:flex;flex-direction:column;gap:2px;margin:0;padding:8px 10px;cursor:pointer;border-bottom:1px solid var(--color-border-line)}
.se-rit:hover,.se-rit:focus{background:var(--color-bg)}
.se-rname{font-weight:var(--cds-font-weight-medium)}
.se-rsub,.se-rmsg{font-size:var(--cds-font-size-caption);color:var(--color-fg-muted)}
.se-wrap .se-rmsg{margin:0;padding:8px 10px}
.se-t td.se-pos{color:var(--color-ok)}
.se-t td.se-neg{color:var(--color-bad)}
.se-sub{margin-top:var(--cds-gap-md)}
@media print{.se-search{display:none}}
@media print{.se-tabs,.se-filters button{display:none}""")
rep("""  <div class="se-filters" id="filtreler">""", """  <div class="se-search" id="arama">
    <label class="se-sl">Ara<input type="search" class="se-input" data-se-ara placeholder="Aday, mahalle/köy, belediye ya da ilçe adı yazın" aria-label="Aday, mahalle, belediye ya da ilçe ara" autocomplete="off"></label>
    <ul class="se-results" data-draw="ara" data-source="arama_dizin" aria-label="Arama sonuçları"></ul>
  </div>

  <div class="se-filters" id="filtreler">""")
rep("""    <button type="button" class="se-tab" role="tab" data-tab="karne" aria-selected="false">Aday karnesi</button>""", """    <button type="button" class="se-tab" role="tab" data-tab="hedef" aria-selected="false">Hedef mahalleler</button>
    <button type="button" class="se-tab" role="tab" data-tab="karne" aria-selected="false">Aday karnesi</button>
    <button type="button" class="se-tab" role="tab" data-tab="rapor" aria-selected="false">Alan raporu</button>""")
rep("""  </section>

  <section class="se-sec" id="bb" hidden>""", open('/home/claude/secim/scripts/frag_mvyakin.html').read()+"""  </section>

  <section class="se-sec" id="bb" hidden>""")
rep("""  </section>

  <section class="se-sec" id="bmu" hidden>""", open('/home/claude/secim/scripts/frag_bbparti.html').read()+"""  </section>

  <section class="se-sec" id="bmu" hidden>""")
rep("""  </section>

  <section class="se-sec" id="muhtar" hidden>""", open('/home/claude/secim/scripts/frag_bmuyakin.html').read()+"""  </section>

  <section class="se-sec" id="muhtar" hidden>""")
rep("""  <section class="se-sec" id="notlar" hidden>""", open('/home/claude/secim/scripts/frag_hedef_rapor.html').read()+"""  <section class="se-sec" id="notlar" hidden>""")
rep('<script src="draw.js"></script>', '<script src="draw.js"></script>\n<script src="calc2.js"></script>\n<script src="draw2.js"></script>')
open(p,'w').write(s); print('ok', len(s))
