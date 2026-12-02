#!/usr/bin/env python3
"""Google-image fallback for items that have no photo on Nahdi Online.
Usage: gimg.py master.pack img.json online.jsonl gimg.json productmix.json [max_queries]
Needs the SERPER_KEY env var (serper.dev). Each item is searched once; results are cached in
gimg.json as "full_url|google_thumbnail" ("" = searched, nothing usable) so it is never paid twice.
"""
import sys, os, json, gzip, time, urllib.request, urllib.error

pack, imgf, onl, out, pmf = sys.argv[1:6]
cap = int(sys.argv[6]) if len(sys.argv) > 6 else 2500
key = os.environ.get('SERPER_KEY', '').strip()
if not key:
    print('no SERPER_KEY, skipping'); sys.exit(0)

d = json.loads(gzip.open(pack).read())
has = set(json.load(open(imgf)))
for line in open(onl, encoding='utf-8'):
    r = json.loads(line)
    if r.get('i'): has.add(r['s'])
try: cache = json.load(open(out, encoding='utf-8'))
except FileNotFoundError: cache = {}
pm = json.load(open(pmf)) if os.path.exists(pmf) else {}

def priced(x):
    try: return float(x[3] or 0) > 0
    except ValueError: return False

express = set()
for line in open(onl, encoding='utf-8'):
    r = json.loads(line)
    if r.get('g', '').lower() == 'express': express.add(r['s'])
todo = [x for x in d['items'] if x[0] not in has and x[0] not in cache and (x[1] or x[2])]
# Express items first (the user's priority), then best sellers, then items with a price, then the rest
todo.sort(key=lambda x: (0 if x[0] in express else 1, -(pm.get(x[0]) or 0), 0 if priced(x) else 1))
print('express without photo', sum(1 for x in todo if x[0] in express), flush=True)
print('no photo', len(todo), 'searching up to', cap, flush=True)

def search(q):
    body = json.dumps({'q': q, 'gl': 'sa', 'num': 10}).encode()
    req = urllib.request.Request('https://google.serper.dev/images', data=body,
                                 headers={'X-API-KEY': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read()).get('images', [])

n = found = 0
for x in todo[:cap]:
    q = x[1] or x[2]
    try:
        ims = search(q)
    except urllib.error.HTTPError as e:
        print('stop: HTTP', e.code, e.read()[:200], flush=True); break   # out of credits / bad key
    except Exception as e:
        time.sleep(3); continue
    n += 1
    pick = next((i for i in ims if i.get('imageUrl', '').startswith('https://') and
                 min(i.get('imageWidth', 0), i.get('imageHeight', 0)) >= 200), None) \
        or next((i for i in ims if i.get('thumbnailUrl')), None)
    if pick:
        cache[x[0]] = (pick.get('imageUrl', '') + '|' + pick.get('thumbnailUrl', '')); found += 1
    else:
        cache[x[0]] = ''
    if n % 200 == 0:
        json.dump(cache, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(n, 'searched', found, 'found', flush=True)
json.dump(cache, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('done: searched', n, 'found', found, 'cache', len(cache))
