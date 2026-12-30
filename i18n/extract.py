#!/usr/bin/env python3
"""List the Japanese strings that need a translation, and which of them the dictionaries still lack.

usage: python3 i18n/extract.py            -> writes i18n/src_ui.json and i18n/src_data.json, prints what en/zh lack
  ui   = text in index.html (outside the 全体報告書 article), Japanese string literals in js/page/*.js and js/main.mjs,
         and the category values of the data that the scripts show through yfT (process, group, kind, scenario…)
  data = the free-text fields that js/i18n.mjs translates when the data is loaded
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


def ui_strings():
    s = (ROOT / 'index.html').read_text(encoding='utf-8')
    s = re.sub(r'<!-- report:start.*?<!-- report:end -->', '', s, flags=re.S)
    p = Texts()
    p.feed(s)
    out = list(p.out)
    lit = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`")
    for f in sorted((ROOT / 'js/page').glob('*.js')) + [ROOT / 'js/main.mjs']:
        for line in f.read_text(encoding='utf-8').splitlines():
            code = line.split('//')[0] if not line.strip().startswith('//') else ''
            if line.strip().startswith('//'):
                continue
            for m in lit.finditer(line):
                v = m.group(1) if m.group(1) is not None else m.group(2)
                if v and JP.search(v) and '${' not in v:
                    out.append(v)
    for ds, fields in CAT_FIELDS.items():
        rows = json.loads((ROOT / 'data' / f'{ds}.json').read_text(encoding='utf-8'))
        for r in rows:
            for k in fields:
                v = r.get(k)
                if isinstance(v, str) and JP.search(v):
                    out.append(v)
                    if k == 'source':
                        out.append(v.replace('（日本向け）', ''))
    title = re.search(r'<title>(.*?)</title>', s).group(1)
    out.append(title)
    seen, res = set(), []
    for v in out:
        if v not in seen:
            seen.add(v)
            res.append(v)
    return res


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
    out = []
    man = json.loads((ROOT / 'data/datasets.json').read_text(encoding='utf-8'))
    for m in man.values():
        if not m.get('internal'):
            out += [m.get('title', ''), m.get('description', '')]
        if m.get('texts'):
            out += nested(json.loads((ROOT / m['file']).read_text(encoding='utf-8')), m['texts'])
    for ds, fields in DATA_FIELDS.items():
        rows = json.loads((ROOT / 'data' / f'{ds}.json').read_text(encoding='utf-8'))
        for r in rows:
            for k in fields:
                v = r.get(k)
                if isinstance(v, str) and JP.search(v):
                    out.append(v)
    seen, res = set(), []
    for v in out:
        if v and v not in seen and not DATE.match(v.strip()):
            seen.add(v)
            res.append(v)
    return res


def main():
    ui, data = ui_strings(), data_strings()
    (ROOT / 'i18n/src_ui.json').write_text(json.dumps(ui, ensure_ascii=False, indent=0), encoding='utf-8')
    (ROOT / 'i18n/src_data.json').write_text(json.dumps(data, ensure_ascii=False, indent=0), encoding='utf-8')
    print('ui', len(ui), 'chars', sum(map(len, ui)), '| data', len(data), 'chars', sum(map(len, data)))
    for lang in ('en', 'zh'):
        for part, src in (('ui', ui), ('data', data)):
            f = ROOT / 'i18n' / lang / f'{part}.json'
            have = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
            placed = {k.split('::', 1)[1] for k in have if '::' in k}  # 「where::日本語」: another translation in one place
            miss = [v for v in src if v not in have and v.strip() not in have and v not in placed]
            print(f'{lang}/{part}: {len(miss)} missing')


if __name__ == '__main__':
    main()
