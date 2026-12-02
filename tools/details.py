#!/usr/bin/env python3
"""Product details (description, how to use, ingredients, warnings, features, facts) from the
Nahdi Online product page, in Arabic and English, saved to details/<first 5 digits>.json.
The app loads one of these small files only when a product is opened.
Usage: details.py master.pack online.jsonl productmix.json smartlist.json [workers] [minutes]
Resumable: products already saved are skipped (re-read after 30 days)."""
import sys, os, json, gzip, time, glob, urllib.request, concurrent.futures as cf, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pdp_details import extract

pack, onl, pmf, slf = sys.argv[1:5]
workers = int(sys.argv[5]) if len(sys.argv) > 5 else 6
budget = float(sys.argv[6]) * 60 if len(sys.argv) > 6 else 1e12
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'details')
os.makedirs(OUT, exist_ok=True)
today = time.strftime('%Y-%m-%d')

d = json.loads(gzip.open(pack).read())
codes = [x[0] for x in d['items']]
on = {}
for line in open(onl, encoding='utf-8'):
    r = json.loads(line); on[r['s']] = r
pm = json.load(open(pmf)) if os.path.exists(pmf) else {}
sl = json.load(open(slf)) if os.path.exists(slf) else {}

files = {}
for f in glob.glob(os.path.join(OUT, '*.json')):
    files[os.path.basename(f)[:-5]] = json.load(open(f, encoding='utf-8'))
def have(s):
    r = files.get(s[:5], {}).get(s)
    if not r: return False
    try: return (time.time() - time.mktime(time.strptime(r.get('u', '2000-01-01'), '%Y-%m-%d'))) < 30 * 86400
    except Exception: return False

# products that exist on Nahdi Online; Express first (the user's priority), then best sellers, Smart List, the rest
live = [s for s in codes if s in on and 'x' not in on[s] and not have(s)]
live.sort(key=lambda s: (0 if on[s].get('g', '').lower() == 'express' else 1, -(pm.get(s) or 0), 0 if s in sl else 1))
print('to read', len(live), 'express', sum(1 for s in live if on[s].get('g', '').lower() == 'express'), flush=True)

UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
lock = threading.Lock(); t0 = time.time(); n = [0, 0]

def page(sku, lang):
    url = f'https://www.nahdionline.com/{lang}/x/pdp/{sku}'
    for a in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get('Content-Encoding') == 'gzip': raw = gzip.decompress(raw)
            return raw.decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(2 + 3 * a)
        except Exception:
            time.sleep(2 + 3 * a)
    return None

def save():
    for k, v in files.items():
        with open(os.path.join(OUT, k + '.json'), 'w', encoding='utf-8') as f:
            json.dump(v, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)

def push():
    # publish what is ready so far (the preview shows it without waiting for the whole run)
    import subprocess
    b = os.environ.get('GITHUB_REF_NAME', 'dev')
    sh = lambda *c: subprocess.run(list(c), capture_output=True)
    sh('git', 'add', 'details')
    if sh('git', 'diff', '--cached', '--quiet').returncode == 0: return
    sh('git', 'commit', '-m', f'تفاصيل المنتجات (دفعة {n[0]})')
    for _ in range(3):
        if sh('git', 'pull', '--rebase', '-X', 'theirs', 'origin', b).returncode == 0 and sh('git', 'push', 'origin', 'HEAD:' + b).returncode == 0:
            print('pushed', n[0], flush=True); return
        time.sleep(5)

def work(sku):
    if time.time() - t0 > budget: return
    rec = {'u': today, 'src': f'https://www.nahdionline.com/ar-sa/x/pdp/{sku}'}
    for lang, key in (('ar-sa', 'ar'), ('en-sa', 'en')):
        h = page(sku, lang)
        x = extract(h) if h else None
        if x: rec[key] = x
    with lock:
        n[0] += 1
        if 'ar' in rec or 'en' in rec: n[1] += 1
        files.setdefault(sku[:5], {})[sku] = rec  # saved even when empty, so it is not read again for 30 days
        if n[0] % 500 == 0:
            save(); print(n[0], 'read', n[1], 'with text', round((time.time() - t0) / 60), 'min', flush=True)
        if os.environ.get('PUSH_EVERY') and n[0] % int(os.environ['PUSH_EVERY']) == 0:
            push()

with cf.ThreadPoolExecutor(workers) as ex:
    list(ex.map(work, live))
save()
print('done: read', n[0], 'with text', n[1], flush=True)
