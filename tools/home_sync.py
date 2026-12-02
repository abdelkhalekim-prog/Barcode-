#!/usr/bin/env python3
"""Nahdi Online homepage -> home.json for the app's homepage (banners, category icons, product collections).
Runs in GitHub Actions with a headless browser (the homepage is built in the browser).
Each collection (a slider's "see all" page, a banner's page, a category icon's page) is opened and its
product codes are read in the order Nahdi shows them. The app shows only products that exist in our data,
with our prices (which come from Nahdi Online too). If this run finds too little, the previous home.json is kept.
Usage: home_sync.py out.json [max_collections]"""
import asyncio, json, re, sys, time, urllib.parse as U
from playwright.async_api import async_playwright

OUT = sys.argv[1]
MAXC = int(sys.argv[2]) if len(sys.argv) > 2 else 40
BASE = 'https://www.nahdionline.com'
UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'

HOME_JS = r"""() => {
  const main = document.querySelector('main') || document.body;
  const out = {links: [], sliders: []};
  const seen = new Set();
  for (const a of main.querySelectorAll('a[href*="/plp/"], a[href*="/clp/"]')) {
    if (a.closest('footer, nav, header, [role=dialog]')) continue;
    const img = a.querySelector('img'); if (!img) continue;
    const src = img.currentSrc || img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) continue;
    const r = img.getBoundingClientRect();
    const key = a.getAttribute('href') + '|' + src;
    if (seen.has(key)) continue; seen.add(key);
    out.links.push({href: a.getAttribute('href'), img: src, alt: img.getAttribute('alt') || '', text: (a.innerText || '').trim().slice(0, 60), w: Math.round(r.width), h: Math.round(r.height)});
  }
  for (const h of main.querySelectorAll('h2, h3')) {
    const box = h.closest('section, div');
    let a = null, el = h;
    for (let i = 0; i < 4 && el && !a; i++) { el = el.parentElement; a = el && el.querySelector('a[href*="/plp/"], a[href*="/clp/"]'); }
    if (!a || h.closest('footer, nav, header')) continue;
    out.sliders.push({title: h.innerText.trim(), href: a.getAttribute('href')});
  }
  return out;
}"""
PLP_JS = r"""() => [...document.querySelectorAll('a[href*="/pdp/"]')].map(a => (a.getAttribute('href').match(/\/pdp\/(\d{6,})/) || [])[1]).filter(Boolean)"""


def key_of(href):
    p = U.urlparse(href).path
    m = re.search(r'/(plp|clp)/([^/?#]+)', p)
    return f'{m.group(1)}/{U.unquote(m.group(2))}' if m else None


def kind(link):
    s = (link['img'] + ' ' + link['alt']).lower()
    if 'main_banner' in s or 'hero' in s: return 'hero'
    if 'icon' in s or (0 < link['w'] <= 120 and abs(link['w'] - link['h']) < 12): return 'cat'
    return 'promo'


async def scroll(pg, n, step=900, wait=600):
    for _ in range(n):
        await pg.mouse.wheel(0, step); await pg.wait_for_timeout(wait)


async def home(pg, lang):
    await pg.goto(f'{BASE}/{lang}', wait_until='domcontentloaded', timeout=90000)
    await pg.wait_for_timeout(5000)
    await scroll(pg, 25)
    await pg.wait_for_timeout(2500)
    return await pg.evaluate(HOME_JS)


async def collection(pg, lang, key):
    url = f'{BASE}/{lang}/{key}'
    try:
        await pg.goto(url, wait_until='domcontentloaded', timeout=60000)
        await pg.wait_for_timeout(4000)
        await scroll(pg, 6, 1200, 700)
        skus = await pg.evaluate(PLP_JS)
    except Exception as e:
        print('collection failed', key, e, flush=True); return []
    out = []
    for s in skus:
        if s not in out: out.append(s)
    return out[:30]


async def main():
    t0 = time.time()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, user_agent=UA, device_scale_factor=2)
        pg = await ctx.new_page()
        H = {l: await home(pg, l) for l in ('ar-sa', 'en-sa')}
        print('links', {l: len(H[l]['links']) for l in H}, 'sliders', {l: len(H[l]['sliders']) for l in H}, flush=True)
        # merge the two languages by collection key (same pages in both)
        items = {}
        order = []
        for l in ('ar-sa', 'en-sa'):
            for ln in H[l]['links']:
                k = key_of(ln['href'])
                if not k: continue
                kk = (kind(ln), k)
                if kk not in items: items[kk] = {'kind': kk[0], 'key': k}; order.append(kk)
                lg = l[:2]
                items[kk].setdefault('img_' + lg, ln['img'])
                items[kk].setdefault('t_' + lg, ln['alt'] or ln['text'])
        sliders = []
        for l in ('ar-sa', 'en-sa'):
            for i, s in enumerate(H[l]['sliders']):
                k = key_of(s['href'])
                if not k: continue
                hit = next((x for x in sliders if x['key'] == k), None)
                if not hit: hit = {'key': k}; sliders.append(hit)
                hit['t_' + l[:2]] = s['title']
        hero = [items[k] for k in order if k[0] == 'hero']
        cats = [items[k] for k in order if k[0] == 'cat']
        promos = [items[k] for k in order if k[0] == 'promo']
        # product codes of each collection (sliders first: they are Nahdi's product rows)
        want = []
        for x in sliders + hero + promos + cats:
            if x['key'] not in want: want.append(x['key'])
        cols = {}
        for k in want[:MAXC]:
            s = await collection(pg, 'ar-sa', k)
            if s: cols[k] = s
            print(k, len(s), flush=True)
        await b.close()
    n_products = sum(len(v) for v in cols.values())
    res = {'updated': time.strftime('%Y-%m-%d %H:%M', time.gmtime(time.time() + 3 * 3600)), 'source': BASE,
           'hero': hero[:8], 'cats': cats[:24], 'promos': promos[:12],
           'sections': [s for s in sliders if s['key'] in cols][:8], 'cols': cols}
    print('hero', len(hero), 'cats', len(cats), 'promos', len(promos), 'sections', len(res['sections']), 'collections', len(cols), 'products', n_products, round(time.time() - t0), 's')
    if n_products < 20 or not (hero or cats):
        print('too little content found: keeping the previous home.json'); return
    json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

asyncio.run(main())
