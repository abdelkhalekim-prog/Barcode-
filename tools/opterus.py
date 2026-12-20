#!/usr/bin/env python3
"""Refresh Smart List and Product Mix from the Opterus Power BI exports.
Usage: opterus.py master.pack online.jsonl smartlist.json productmix.json SmartList.xlsx ProductMix.xlsx

- smartlist.json: code -> [brand, division, category, subcategory] for every Smart List item.
  Items that left the Smart List keep their classification with a 5th value 0 (not Smart List),
  so they keep their brand and category in the site.
  New Smart List items get their division from the Opterus department (no category yet).
- productmix.json: code -> level only (3 = multiplier >= 10, 2 = >= 8, 1 = the rest),
  from the Brick and Mortar multiplier.
- pmfactor.json: code -> [Brick and Mortar factor, Home Delivery factor], shown on the cards.
- master.pack: Smart List / Product Mix items that are not in it are added (name only, no price),
  except items that Nahdi Online sells only as Global (same rule as the Sep 2026 Smart List).
"""
import os, sys, json, gzip, openpyxl

master, onl, slf, pmfile, slx, pmx = sys.argv[1:7]

DEPT_DIV = {
    'ACUTE MEDICATIONS': 'MEDICINE', 'SELF MEDICATIONS': 'MEDICINE', 'CHRONIC MEDICATIONS': 'MEDICINE', 'SPECIALTY': 'MEDICINE',
    'NUTRACEUTICALS AND NUTRITION': 'WELLNESS', 'HOME HEALTH CARE': 'WELLNESS',
    'SKIN CARE': 'BEAUTY', 'COSMETIC': 'BEAUTY', 'HAIR CARE': 'BEAUTY',
    'BATH AND BODY CARE': 'PERSONAL CARE', 'ORAL CARE': 'PERSONAL CARE', 'LADY CARE': 'PERSONAL CARE',
    'MEN CARE': 'PERSONAL CARE', 'HOUSEHOLD CARE': 'PERSONAL CARE',
    'MOM AND BABY ACCESSORIES': 'MOM AND BABY', 'BABY TOILETRIES AND WIPES': 'MOM AND BABY',
    'BABY NUTRITION': 'MOM AND BABY', 'BABY DIAPERS AND PANTS': 'MOM AND BABY',
}

def rows(path):
    ws = openpyxl.load_workbook(path, read_only=True).worksheets[0]
    it = ws.iter_rows(values_only=True)
    head = [str(h or '').strip().upper() for h in next(it)]
    for r in it:
        if r and r[0] is not None:
            yield dict(zip(head, r))

def s(v):
    return str(v).strip() if v is not None else ''

def code(r):
    c = s(r.get('ORPOS_ITEM_ID') or r.get('ITEM'))
    return c[:-2] if c.endswith('.0') else c

def tier(x):
    try: x = float(x)
    except (TypeError, ValueError): return 1
    return 3 if x >= 10 else 2 if x >= 8 else 1

old = json.load(open(slf, encoding='utf-8'))
on = {}
for line in open(onl, encoding='utf-8'):
    r = json.loads(line); on[r['s']] = r

SL = list(rows(slx)); PM = list(rows(pmx))
sl = {}
for r in SL:
    c = code(r)
    if c in old:
        b, div, cat, sub = old[c][:4]
        sl[c] = [b or s(r.get('BRAND')), div, cat, sub]
    else:
        sl[c] = [s(r.get('BRAND')), DEPT_DIV.get(s(r.get('ITEM_DEPARTMENT')).upper(), ''), '', '']
left = 0
for c, v in old.items():
    if c not in sl:
        sl[c] = v[:4] + [0]; left += 1
pm = {code(r): tier(r.get('BRICK AND MORTER MULTIPLIER')) for r in PM}

def fnum(x):
    try: x = float(x)
    except (TypeError, ValueError): return None
    return int(x) if x == int(x) else x
# the multiply factors themselves, shown on each card (the user asked for them, Dec 20 2026):
# [Brick and Mortar, Guest Created Home Delivery]
pmf = {code(r): [fnum(r.get('BRICK AND MORTER MULTIPLIER')), fnum(r.get('GUEST CREATED HOME DELIVERY MULTIPLIER'))] for r in PM}

d = json.loads(gzip.open(master).read())
have = {it[0] for it in d['items']}
added = skipped = 0
for r in SL + PM:
    c = code(r)
    if c in have: continue
    have.add(c)
    if on.get(c, {}).get('g', '').lower() == 'global':
        skipped += 1; continue
    d['items'].append([c, s(r.get('ENG_DESC')), s(r.get('ARA_DESC')), ''])
    added += 1

json.dump(sl, open(slf, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(pm, open(pmfile, 'w'), separators=(',', ':'))
json.dump(pmf, open(os.path.join(os.path.dirname(pmfile) or '.', 'pmfactor.json'), 'w'), separators=(',', ':'))
with gzip.open(master, 'wt', encoding='utf-8', compresslevel=9) as f:
    json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
print('smart list', len(SL), 'kept as classification only', left, '| product mix', len(PM),
      '| master +', added, 'new items, skipped Global-only', skipped)
