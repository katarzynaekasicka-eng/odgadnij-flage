#!/usr/bin/env python3
"""Synchronise readable translations with the offline JavaScript dictionary."""
from pathlib import Path
import argparse,json,re
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
translations=json.loads((root/'translations.json').read_text(encoding='utf-8'))
assert set(translations)=={'pl','en'} and set(translations['pl'])==set(translations['en']), 'Incomplete language dictionary'
assert all(isinstance(v,str) and v for d in translations.values() for v in d.values())
p=root/'i18n.js';old=p.read_text(encoding='utf-8');start=old.index('const TRANSLATIONS = ');end=old.index(';\nconst COUNTRY_NAMES',start)
updated=old[:start]+'const TRANSLATIONS = '+json.dumps(translations,ensure_ascii=False,indent=2)+old[end:]
if args.check:
 assert old==updated, 'Run python scripts/sync_i18n.py and commit the updated i18n.js'
else:p.write_text(updated,encoding='utf-8')
print('PL / EN dictionaries are complete and synchronised')
