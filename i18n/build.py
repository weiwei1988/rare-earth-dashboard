#!/usr/bin/env python3
"""Split the translation work files into the dictionaries js/i18n.mjs loads.
   i18n/work/ui.json, i18n/work/data_*.json  ({"日本語": ["English", "中文"]})
-> i18n/en/ui.json, i18n/zh/ui.json, i18n/en/data.json, i18n/zh/data.json  ({"日本語": "訳"})
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent
def load(files):
    d = {}
    for f in files:
        d.update(json.loads(f.read_text(encoding='utf-8')))
    return d
for part, files in (('ui', [ROOT / 'work/ui.json']), ('data', sorted((ROOT / 'work').glob('data_*.json')))):
    d = load(files)
    for i, lang in enumerate(('en', 'zh')):
        out = ROOT / lang / f'{part}.json'
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps({k: v[i] for k, v in d.items()}, ensure_ascii=False, indent=0), encoding='utf-8')
    print(part, len(d))

import pages  # noqa: E402  (i18n/pages.py: en/index.html, zh/index.html)
pages.main()
