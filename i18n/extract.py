#!/usr/bin/env python3
"""List the Japanese strings that need a translation, and which of them the dictionaries still lack.

usage: python3 i18n/extract.py            -> writes i18n/src_ui.json and i18n/src_data.json, prints what en/zh lack
  ui   = text in index.html (outside the 全体報告書 article), Japanese string literals in js/page/*.js and js/main.mjs,
         and the category values of the data that the scripts show through yfT (process, group, kind, scenario…)
  data = the free-text fields that js/i18n.mjs translates when the data is loaded
A string is looked up as the page does (yfT in js/i18n.mjs): 「where::日本語」 for the place that shows it, then the common key.
"""
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JP = re.compile(r'[\u3040-\u30ff\u4e00-\u9fff]')

DATA_FIELDS = {
    'lynas_events': ['title', 'detail', 'source', 'date_label', 'milestone_label'],
    'jp_events': ['title', 'detail', 'source', 'date_label', 'milestone_label', 'name', 'slip'],
    'policy_events': ['title', 'detail', 'source', 'date_label'],
    'jp_projects': ['name', 'region', 'japan', 'elements', 'stage', 'summary', 'detail', 'source', 'prod_ym', 'prod_note', 'jp_actors', 'prod_sub'],
    'capacity': ['basis', 'source', 'capacity'],
    'demand_jp': ['basis', 'source', 'year'],
    'forecast_assumptions': ['basis'],
}
# category values shown through yfT
CAT_FIELDS = {
    'lynas_events': ['process', 'site'],
    'jp_events': ['process', 'group'],
    'policy_events': ['kind'],
    'jp_projects': ['group'],
    'capacity': ['element', 'unit'],
    'forecast_assumptions': ['scenario', 'source'],
}
DATE = re.compile(r'^\d{4}年(\d{1,2}月(\d{1,2}日)?)?$')


class Texts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.skip += 1
        for k, v in attrs:
            if k in ('aria-label', 'title', 'placeholder', 'alt') and v and JP.search(v):
                self.out.append(v.strip())

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip -= 1

    def handle_data(self, d):
        if not self.skip and d.strip() and JP.search(d):
            self.out.append(d.strip())


def call_place(code, start, end):
    """the literal code[start:end] as the first argument of yfT / yfTf: (True, its place or None); otherwise (False, None)"""
    if not re.search(r'\byfTf?\(\s*$', code[max(0, start - 20):start]):
        return False, None
    if not re.match(r'\s*[,)]', code[end:]):
        return False, None  # part of an expression, such as a ? b : c
    depth, i = 1, end
    while i < len(code) and depth:
        if code[i] in "'\"`":
            q, i = code[i], i + 1
            while i < len(code) and code[i] != q:
                i += 2 if code[i] == '\\' else 1
        elif code[i] in '([{':
            depth += 1
        elif code[i] in ')]}':
            depth -= 1
        i += 1
    m = re.search(r",\s*'([\w-]+)'\s*\)$", code[end:i])
    return True, m.group(1) if m else None


def unique(pairs):
    return list(dict.fromkeys(pairs))


def ui_strings():
    # (places, text): the places whose translation the page would use for the text; none = only the common key
    s = (ROOT / 'index.html').read_text(encoding='utf-8')
    s = re.sub(r'<!-- report:start.*?<!-- report:end -->', '', s, flags=re.S)
    p = Texts()
    p.feed(s)
    out = [((), v) for v in p.out]
    lit = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`")
    for f in sorted((ROOT / 'js/page').glob('*.js')) + [ROOT / 'js/main.mjs']:
        code = f.read_text(encoding='utf-8')
        found, pos = [], 0
        for line in code.splitlines(keepends=True):
            if not line.strip().startswith('//'):
                for m in lit.finditer(line):
                    v = m.group(1) if m.group(1) is not None else m.group(2)
                    if v:
                        found.append((v, *call_place(code, pos + m.start(), pos + m.end())))
            pos += len(line)
        # a literal that reaches yfT through a variable or a table: any place that this file names
        here = tuple(sorted(set(re.findall(r"\byfTf?\([^\n]*?,\s*'([\w-]+)'\s*\)", code))))
        out += [(((where,) if where else ()) if direct else here, v)
                for v, direct, where in found if JP.search(v) and '${' not in v]
    for ds, fields in CAT_FIELDS.items():
        rows = json.loads((ROOT / 'data' / f'{ds}.json').read_text(encoding='utf-8'))
        for r in rows:
            for k in fields:
                v = r.get(k)
                if isinstance(v, str) and JP.search(v):
                    out.append(((), v))
                    if k == 'source':
                        out.append(((), v.replace('（日本向け）', '')))
    title = re.search(r'<title>(.*?)</title>', s).group(1)
    out.append(((), title))
    # names in Latin letters stay as they are, and js/i18n.mjs writes the dates
    return unique((w, v) for w, v in out if JP.search(v) and not DATE.match(v.strip()))


def nested(v, fields, on=False):
    # the free text of a dataset that names its fields in datasets.json ("texts"), at any depth
    if isinstance(v, str):
        return [v] if on and JP.search(v) else []
    if isinstance(v, list):
        return [s for x in v for s in nested(x, fields, on)]
    if isinstance(v, dict):
        return [s for k, x in v.items() for s in nested(x, fields, k in fields)]
    return []


def data_strings():
    # (places, text), as in ui_strings; the place of a dataset with "texts" is its id
    out = []
    man = json.loads((ROOT / 'data/datasets.json').read_text(encoding='utf-8'))
    for ds, m in man.items():
        if not m.get('internal'):
            out += [((), m.get('title', '')), ((), m.get('description', ''))]
        if m.get('texts'):
            out += [((ds,), v) for v in nested(json.loads((ROOT / m['file']).read_text(encoding='utf-8')), m['texts'])]
    for ds, fields in DATA_FIELDS.items():
        rows = json.loads((ROOT / 'data' / f'{ds}.json').read_text(encoding='utf-8'))
        for r in rows:
            for k in fields:
                v = r.get(k)
                if isinstance(v, str) and JP.search(v):
                    out.append(((), v))
    return unique((w, v) for w, v in out if v and not DATE.match(v.strip()))


def missing(src, have):
    return [(w, v) for w, v in src if not (any(f'{x}::{v}' in have for x in w) or v in have or v.strip() in have)]


def main():
    ui, data = ui_strings(), data_strings()
    for part, src in (('ui', ui), ('data', data)):
        texts = unique(v for _, v in src)
        (ROOT / f'i18n/src_{part}.json').write_text(json.dumps(texts, ensure_ascii=False, indent=0), encoding='utf-8')
        print(part, len(texts), 'chars', sum(map(len, texts)))
    for lang in ('en', 'zh'):
        have = {}  # the page looks in both files at once
        for part in ('ui', 'data'):
            f = ROOT / 'i18n' / lang / f'{part}.json'
            have.update(json.loads(f.read_text(encoding='utf-8')) if f.exists() else {})
        for part, src in (('ui', ui), ('data', data)):
            miss = missing(src, have)
            print(f'{lang}/{part}: {len(miss)} missing')
            for w, v in miss:
                print('   ', '|'.join(w) + '::' + v if w else v)


if __name__ == '__main__':
    main()
