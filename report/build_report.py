#!/usr/bin/env python3
"""Build the 全体報告書 tab from the manuscripts in this folder.

usage: python3 report/build_report.py            -> builds ja, en and zh in one go
       python3 report/build_report.py en         -> one language (ja / en / zh)
  ja: report/note_draft_v2.md (title and body) -> the part of index.html between
      <!-- report:start --> and <!-- report:end -->
  en / zh: body from report/note_article.<lang>.html, title from the "name" field of
      report/note_article.<lang>.json -> report/section.<lang>.html, which i18n/pages.py puts into <lang>/index.html
Figures 2-9 become live windows onto the other tabs (js/page/report.js); figure 1 is report/img/fig1-<lang>-<light|dark>.png.
"""
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# figure number -> (embed id or None, caption). Captions as given for the report figures.
LANGS = ('ja', 'en', 'zh')
if len(sys.argv) < 2 or sys.argv[1] == 'all':
    import subprocess
    for lg in LANGS:
        subprocess.run([sys.executable, __file__, lg], check=True)
    sys.exit(0)
LANG = sys.argv[1]
if LANG not in LANGS:
    sys.exit(__doc__)
# words of the tab itself, per language
UI = {
    'ja': {'eyebrow': '全体報告書', 'toc': '目次', 'open': 'このタブで開く →', 'refs': '注・出典'},
    'en': {'eyebrow': 'Full report', 'toc': 'Contents', 'open': 'Open this tab →', 'refs': 'Notes and sources'},
    'zh': {'eyebrow': '综合报告', 'toc': '目录', 'open': '在此标签页打开 →', 'refs': '注释・来源'},
}[LANG]
FIGS_T = {
    'en': {1: 'Figure 1: Yttrium oxide imports and domestic demand, and cumulative stock', 2: 'Figure 2: Timeline of projects under way in 2025–2032',
           3: 'Figure 3: Rare earth events in 2025–2032', 4: 'Figure 4: Project locations (2025–2032)',
           5: 'Figure 5: Planned supply capacity by element and current SOP dates', 6: 'Figure 6: Supply forecast by element, 2026–2032',
           7: 'Figure 7: Outlook for decoupling from China by element, 2026–2032',
           8: 'Figure 8: Supply forecast by element, 2026–2032 (excluding re-routed Chinese supply and projects with uncertain outlook)',
           9: 'Figure 9: Outlook for decoupling from China by element, 2026–2032 (excluding re-routed Chinese supply and projects with uncertain outlook)'},
    'zh': {1: '图1：氧化钇进口量与国内需求／累计库存的变化', 2: '图2：2025-2032年进行中的项目时间线', 3: '图3：2025-2032年稀土相关事件整理',
           4: '图4：项目所在地一览（2025-2032）', 5: '图5：各元素的规划供应能力及目前的供应开始时间', 6: '图6：各元素供应预测结果 2026-2032',
           7: '图7：各元素实现去中国化的前景 2026-2032', 8: '图8：各元素供应预测结果 2026-2032（不含中国迂回／前景未定项目）',
           9: '图9：各元素实现去中国化的前景 2026-2032（不含中国迂回／前景未定项目）'},
}
FIGS = {
    1: (None, '図1: 酸化イットリウムの輸入量と国内需要／累積在庫の推移'),
    2: ('fig2', '図2: 2025-2032年の間に進行中の案件タイムライン'),
    3: ('fig3', '図3: 2025-2032年の間のレアアース関係のイベント整理'),
    4: ('fig4', '図4: 案件の場所一覧（2025-2032）'),
    5: ('fig5', '図5: 元素ごとの計画供給能力と現段階の供給開始時期'),
    6: ('fig6', '図6: 元素ごとの供給予測結果 2026-2032'),
    7: ('fig7', '図7: 元素ごとに脱中国が実現する見通し 2026-2032'),
    8: ('fig8', '図8: 元素ごとの供給予測結果 2026-2032（中国迂回/見通し未確定案件を除く）'),
    9: ('fig9', '図9: 元素ごとに脱中国が実現する見通し 2026-2032（中国迂回/見通し未確定案件を除く）'),
}


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs or []), parent, []


class P(HTMLParser):
    VOID = {'br', 'img', 'hr'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('root')
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in self.VOID:
            self.cur = n

    def handle_endtag(self, tag):
        c = self.cur
        while c is not self.root and c.tag != tag:
            c = c.parent
        if c is not self.root:
            self.cur = c.parent

    def handle_data(self, data):
        self.cur.kids.append(data)


def text_of(n):
    return ''.join(k if isinstance(k, str) else text_of(k) for k in n.kids)


CITE = re.compile(r'\[(\d+)\](?:〜\[(\d+)\])?')


def cite(s):
    """escape text and turn [n] / [n]〜[m] into links to the reference list"""
    out, pos = [], 0
    for m in CITE.finditer(s):
        out.append(html.escape(s[pos:m.start()], quote=False))
        a = m.group(1)
        link = f'<a class="yf-cite" href="#rep-ref-{a}">[{a}]</a>'
        if m.group(2):
            b = m.group(2)
            link += f'〜<a class="yf-cite" href="#rep-ref-{b}">[{b}]</a>'
        out.append(link)
        pos = m.end()
    out.append(html.escape(s[pos:], quote=False))
    return ''.join(out)


def inline(n, cites=True):
    out = []
    for k in n.kids:
        if isinstance(k, str):
            out.append(cite(k) if cites else html.escape(k, quote=False))
            continue
        t = k.tag
        if t in ('strong', 'b'):
            out.append('<strong>' + inline(k, cites) + '</strong>')
        elif t in ('em', 'i'):
            out.append('<em>' + inline(k, cites) + '</em>')
        elif t == 'a':
            href = k.attrs.get('href', '')
            out.append(f'<a href="{html.escape(href)}" target="_blank" rel="noopener">{html.escape(text_of(k), quote=False)}</a>')
        elif t == 'br':
            out.append('<br>')
        else:
            out.append(inline(k, cites))
    return ''.join(out)


def li_html(li):
    parts = [k for k in li.kids if not isinstance(k, str) or k.strip()]
    if len(parts) == 1 and not isinstance(parts[0], str) and parts[0].tag == 'p':
        return inline(parts[0])
    return inline(li)


def ref_li(li):
    """a 注・出典 item: [n] label URL — the URL becomes one link"""
    t = text_of(li).strip()
    m = re.match(r'\[(\d+)\]\s*(.*)$', t, re.S)
    if not m:
        return f'<li>{html.escape(t, quote=False)}</li>'
    num, rest = m.group(1), m.group(2)
    hrefs = []

    def walk(n):
        for k in n.kids:
            if not isinstance(k, str):
                if k.tag == 'a' and k.attrs.get('href'):
                    hrefs.append(k.attrs['href'])
                walk(k)
    walk(li)
    label = rest
    link = ''
    if hrefs:
        href = hrefs[0]
        idx = rest.find(href[:30])
        label = rest[:idx].rstrip() if idx >= 0 else rest
        link = f' <a href="{html.escape(href)}" target="_blank" rel="noopener">{html.escape(href, quote=False)}</a>'
    return f'<li id="rep-ref-{num}"><span class="n">[{num}]</span> {html.escape(label, quote=False)}{link}</li>'


def build(body):
    p = P()
    p.feed(body)
    blocks = [k for k in p.root.kids if not isinstance(k, str)]
    out, toc = [], []
    fig_no = 0
    in_refs = False
    h2_no = 0
    for b in blocks:
        t = b.tag
        if t == 'h2':
            h2_no += 1
            title = text_of(b).strip()
            hid = f'rep-s{h2_no}'
            in_refs = title.startswith(('注・出典', UI['refs']))
            toc.append((hid, title.rstrip(':：')))
            out.append(f'<h2 id="{hid}">{html.escape(title.rstrip(":："), quote=False)}</h2>')
        elif t == 'h3':
            out.append(f'<h3>{inline(b)}</h3>')
        elif t == 'p':
            inner = inline(b).strip(" \n\t")
            if not inner or inner == '<br>':
                continue
            out.append(f'<p>{inner}</p>')
        elif t in ('ul', 'ol'):
            lis = [k for k in b.kids if not isinstance(k, str) and k.tag == 'li']
            if in_refs:
                out.append('<ol class="yf-rrefs">' + ''.join(ref_li(li) for li in lis) + '</ol>')
            else:
                cls = ' class="yf-rtake"' if h2_no == 1 else ''
                out.append(f'<{t}{cls}>' + ''.join(f'<li>{li_html(li)}</li>' for li in lis) + f'</{t}>')
        elif t == 'figure':
            imgs = []

            def find_img(n):
                for k in n.kids:
                    if not isinstance(k, str):
                        if k.tag == 'img':
                            imgs.append(k.attrs.get('src'))
                        find_img(k)
            find_img(b)
            if not imgs:  # a quote block: the supply formula
                out.append(f'<div class="yf-formula">{cite(text_of(b).strip())}</div>')
                continue
            fig_no += 1
            embed, cap = FIGS[fig_no]
            if LANG in FIGS_T:
                cap = FIGS_T[LANG][fig_no]
            capd = cite(cap)
            if embed is None:
                # figure 1: our own image per language and theme (report/img/fig1-<lang>-<light|dark>.png) when present,
                # otherwise the image in the article
                alt = html.escape(cap)
                local = [f'report/img/fig{fig_no}-{LANG}-{th}.png' for th in ('light', 'dark')]
                if all((ROOT / x).exists() for x in local):
                    imgtag = (f'<img class="yf-th-light" src="{local[0]}" alt="{alt}" loading="lazy">'
                              f'<img class="yf-th-dark" src="{local[1]}" alt="{alt}" loading="lazy">')
                else:
                    imgtag = f'<img src="{html.escape(imgs[0])}" alt="{alt}" loading="lazy">'
                out.append(
                    f'<figure class="yf-rfig" id="rep-fig{fig_no}"><div class="yf-rimg">{imgtag}</div>'
                    f'<figcaption>{capd}</figcaption></figure>')
            else:
                out.append(
                    f'<figure class="yf-rfig yf-rembed" id="rep-fig{fig_no}">'
                    f'<div class="yf-rframe dash-skeleton"><iframe title="{html.escape(cap)}" data-src="index.html?embed={embed}" scrolling="no"></iframe></div>'
                    f'<figcaption><span class="c">{capd}</span><button type="button" class="yf-ropen" data-open="{embed}">{UI['open']}</button></figcaption></figure>')
        else:
            out.append(inline(b))
    return out, toc


def md_to_html(md):
    """the Japanese manuscript (markdown) -> HTML shaped like the en / zh manuscripts, so build() treats both alike.
    # title / ## / ### headings, blank-line paragraphs, - and 1. lists (an item's own line breaks are
    indented continuation lines), **bold**, ![alt](src) figures, > the formula box, bare URLs become links,
    <!-- comments --> are dropped."""
    md = re.sub(r'<!--.*?-->', '', md, flags=re.S).replace('\r\n', '\n')

    def inl(t):
        t = html.escape(t, quote=False)
        t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
        t = re.sub(r'https?://[^\s<>）)」]+', lambda m: f'<a href="{m.group(0)}">{m.group(0)}</a>', t)
        return t.replace('\n', '<br>')

    title, out = '', []
    lines = md.split('\n')
    i = 0
    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            i += 1
            continue
        if ln.startswith('# '):
            title = ln[2:].strip()
            i += 1
        elif ln.startswith('## ') or ln.startswith('### '):
            tag = 'h2' if ln.startswith('## ') else 'h3'
            out.append(f'<{tag}>{inl(ln.split(" ", 1)[1].strip())}</{tag}>')
            i += 1
        elif re.match(r'!\[[^\]]*\]\(([^)]+)\)\s*$', ln):
            src = re.match(r'!\[[^\]]*\]\(([^)]+)\)', ln).group(1)
            out.append(f'<figure><img src="{html.escape(src)}" alt=""><figcaption></figcaption></figure>')
            i += 1
        elif ln.startswith('>'):
            q = []
            while i < len(lines) and lines[i].startswith('>'):
                q.append(lines[i][1:].strip())
                i += 1
            out.append(f'<figure><blockquote><p>{inl(chr(10).join(q))}</p></blockquote><figcaption></figcaption></figure>')
        elif re.match(r'(- |\d+\. )', ln):
            tag = 'ul' if ln.startswith('- ') else 'ol'
            items = []
            while i < len(lines) and (re.match(r'(- |\d+\. )', lines[i]) or (items and lines[i].startswith('  ') and lines[i].strip())):
                if re.match(r'(- |\d+\. )', lines[i]):
                    items.append(re.sub(r'^(- |\d+\. )', '', lines[i]))
                else:
                    items[-1] += '\n' + lines[i].strip()
                i += 1
            out.append(f'<{tag}>' + ''.join(f'<li><p>{inl(x.strip())}</p></li>' for x in items) + f'</{tag}>')
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(r'(#{1,3} |- |\d+\. |>|!\[)', lines[i]):
                para.append(lines[i])
                i += 1
            out.append(f'<p>{inl(chr(10).join(para))}</p>')
    return title, ''.join(out)


def main():
    rep = ROOT / 'report'
    if LANG == 'ja':
        title, body = md_to_html((rep / 'note_draft_v2.md').read_text(encoding='utf-8'))
    else:
        title = json.loads((rep / f'note_article.{LANG}.json').read_text(encoding='utf-8'))['name']
        body = (rep / f'note_article.{LANG}.html').read_text(encoding='utf-8')
    body, toc = build(body)
    toc_html = ''.join(f'<li><a href="#{i}">{html.escape(t, quote=False)}</a></li>' for i, t in toc)
    inner = f'''<p class="yf-eyebrow">{UI['eyebrow']}</p>
<h1>{html.escape(title, quote=False)}</h1>
<div class="yf-report">
<nav class="yf-rtoc" aria-label="{UI['toc']}"><p class="hd">{UI['toc']}</p><ol>{toc_html}</ol></nav>
<article class="yf-rbody">
{chr(10).join(body)}
</article>
</div>'''
    if LANG != 'ja':
        (ROOT / 'report' / f'section.{LANG}.html').write_text(inner + '\n', encoding='utf-8')
    else:
        section = ('<!-- report:start (generated by report/build_report.py from report/note_draft_v2.md; edit there, not here. Text not under the MIT License: see report/LICENSE.md) -->\n'
                   '<section id="report" data-tab="report" role="tabpanel">\n' + inner + '\n</section>\n<!-- report:end -->')
        idx = ROOT / 'index.html'
        s = idx.read_text(encoding='utf-8')
        if '<!-- report:start' in s:
            s = re.sub(r'<!-- report:start.*?<!-- report:end -->', lambda m: section, s, flags=re.S)
        else:
            anchor = '<section id="timeline" data-tab="timeline" role="tabpanel">'
            assert s.count(anchor) == 1
            s = s.replace(anchor, section + '\n' + anchor.replace('role="tabpanel">', 'role="tabpanel" hidden>'))
        idx.write_text(s, encoding='utf-8')
    print(LANG, 'figures', sum(1 for x in body if x.startswith('<figure')), 'blocks', len(body), 'toc', len(toc))


if __name__ == '__main__':
    main()
    import subprocess
    subprocess.run([sys.executable, ROOT / 'i18n/pages.py'], check=True, stdout=subprocess.DEVNULL)  # en/index.html, zh/index.html
