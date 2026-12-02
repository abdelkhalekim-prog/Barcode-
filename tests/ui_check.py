#!/usr/bin/env python3
"""Checks the new interface features on a built copy: python3 tests/ui_check.py <folder>"""
import asyncio, subprocess, sys, time, os
from playwright.async_api import async_playwright
D = sys.argv[1]; SERVE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve.py')
R = {}
def ok(k, v): R[k] = v; print(('PASS ' if v else 'FAIL ') + k, flush=True)
async def main():
    s = subprocess.Popen(['python3', SERVE, '8999', D]); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            U = 'http://localhost:8999/'
            await pg.goto(U); await pg.wait_for_selector('#loader', state='detached', timeout=90000)
            ok('home: banners, categories, Nahdi sections, Smart List, Product Mix', await pg.evaluate("!!document.querySelector('#hero .slide') && document.querySelectorAll('.cat').length>5 && document.querySelectorAll('.sec .hscroll .mini').length>20"))
            ok('bottom navigation (5 tabs)', await pg.locator('.tab').count() == 5)
            await pg.click('.tab[data-tab="cats"]'); await pg.wait_for_timeout(400)
            ok('categories tab', await pg.locator('.cgrid .cat').count() > 20)
            await pg.locator('[data-go^="ourcat:"]').first.click(); await pg.wait_for_timeout(600)
            ok('our category list', await pg.locator('.card[data-idx]').count() > 3)
            await pg.go_back(); await pg.wait_for_timeout(300)
            ok('back returns to categories', await pg.locator('.cgrid').count() > 0)
            await pg.click('.tab[data-tab="home"]'); await pg.wait_for_timeout(400)
            await pg.locator('.sec [data-go^="col:"]').nth(1).click(); await pg.wait_for_timeout(600)
            ok('Nahdi collection list', await pg.locator('.card[data-idx]').count() > 3)
            await pg.click('.tab[data-tab="more"]'); await pg.wait_for_timeout(400)
            ok('more tab', await pg.locator('.mitem').count() >= 8)
            await pg.click('.tab[data-tab="home"]'); await pg.wait_for_timeout(300)
            # language
            await pg.click('#langBtn'); await pg.wait_for_timeout(300)
            ok('english LTR', await pg.evaluate("document.documentElement.dir==='ltr' && document.querySelector('#q').placeholder.startsWith('Product')"))
            await pg.reload(); await pg.wait_for_selector('#loader', state='detached', timeout=90000)
            ok('language remembered', await pg.evaluate("document.documentElement.lang==='en'"))
            await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(700)
            ok('english names on cards', (await pg.locator('.card .nm').first.text_content()).lower().startswith('panadol'))
            await pg.click('#langBtn'); await pg.wait_for_timeout(300)
            ok('back to arabic RTL', await pg.evaluate("document.documentElement.dir==='rtl'"))
            # theme
            t0 = await pg.evaluate("document.documentElement.dataset.theme"); await pg.click('#themeBtn')
            t1 = await pg.evaluate("document.documentElement.dataset.theme"); await pg.reload(); await pg.wait_for_selector('#loader', state='detached', timeout=90000)
            ok('dark mode toggles and is remembered', t0 != t1 and await pg.evaluate("document.documentElement.dataset.theme") == t1)
            # filters
            for f in ['express', 'global', 'sl', 'pm']:
                await pg.fill('#q', 'vitamin'); await pg.wait_for_timeout(500); await pg.click(f'.chip[data-f="{f}"]'); await pg.wait_for_timeout(500)
                n = await pg.locator('.card[data-idx]').count()
                ok(f'filter {f} gives results', n > 0)
            await pg.click('.chip[data-f="all"]')
            await pg.fill('#q', ''); await pg.wait_for_timeout(300); await pg.click('.tab[data-tab="more"]'); await pg.click('[data-go="sl"]'); await pg.wait_for_timeout(800)
            ok('Smart List list without a query', await pg.locator('.card[data-idx]').count() > 10)
            await pg.click('.tab[data-tab="home"]'); await pg.wait_for_timeout(300)
            # favourites + recent + quick QR + sheet
            await pg.fill('#q', '101914733'); await pg.wait_for_timeout(600)
            await pg.click('.card [data-star]'); await pg.click('.tab[data-tab="fav"]'); await pg.wait_for_timeout(400)
            ok('favorite added', await pg.locator('.card[data-idx]').count() == 1)
            await pg.click('.card [data-qr]'); await pg.wait_for_timeout(400)
            ok('quick QR opens', await pg.evaluate("document.querySelector('#qpop').classList.contains('show') && !!document.querySelector('#qView svg')"))
            await pg.click('#qOpen'); await pg.wait_for_timeout(600)
            ok('details open from quick QR', await pg.evaluate("document.querySelector('#modal').classList.contains('show')"))
            ok('QR smaller than before (<=140px)', await pg.evaluate("document.querySelector('#bcView').getBoundingClientRect().width<=140"))
            await pg.click('#tgBig'); await pg.wait_for_timeout(300)
            ok('QR can be enlarged', await pg.evaluate("document.querySelector('#bcView').getBoundingClientRect().width>=250"))
            await pg.click('#tg1D'); await pg.wait_for_timeout(200)
            ok('linear barcode', await pg.evaluate("document.querySelector('#bcView svg rect')!==null"))
            await pg.click('#tgQR'); await pg.click('#tgBig')
            await pg.wait_for_timeout(1500)
            ok('product information section shown', await pg.evaluate("!!document.querySelector('#mIntel .intel')&&!document.querySelector('#mIntel .intel').textContent.includes('جاري')"))
            ok('related / recommended products', await pg.locator('#mIntel .mini').count() > 0)
            await pg.locator('#mIntel .mini').first.click(); await pg.wait_for_timeout(500)
            ok('open a related product', await pg.evaluate("document.querySelector('#modal').classList.contains('show')"))
            await pg.go_back(); await pg.wait_for_timeout(400)
            await pg.fill('#q', ''); await pg.click('.tab[data-tab="home"]'); await pg.wait_for_timeout(500)
            ok('recently viewed on home', await pg.locator('[data-go="recent"]').count() > 0)
            await pg.click('.tab[data-tab="recent"]'); await pg.wait_for_timeout(400)
            ok('recent list', await pg.locator('.card[data-idx]').count() > 0)
            # not found list + export
            await pg.fill('#q', '9999999999999'); await pg.wait_for_timeout(600); await pg.click('#recMiss')
            await pg.fill('#q', ''); await pg.wait_for_timeout(300); await pg.click('.tab[data-tab="more"]'); await pg.wait_for_timeout(300)
            await pg.click('[data-go="missing"]'); await pg.wait_for_timeout(400)
            ok('not-found list', await pg.locator('.mrow').count() == 1)
            async with pg.expect_download() as dl:
                await pg.click('#exportMissing')
            ok('export CSV', (await dl.value).suggested_filename.endswith('.csv'))
            await pg.click('[data-del]'); await pg.wait_for_timeout(300)
            ok('delete from list', await pg.locator('.mrow').count() == 0)
            # offers
            await pg.click('.tab[data-tab="more"]'); await pg.wait_for_timeout(300); await pg.click('[data-go="offers"]'); await pg.wait_for_timeout(600)
            ok('offers list', await pg.locator('.card .off').count() > 5)
            # Enter on a barcode opens the item directly
            await pg.fill('#q', '8809647390282'); await pg.press('#q', 'Enter'); await pg.wait_for_timeout(800)
            ok('barcode + Enter opens the product', await pg.evaluate("document.querySelector('#modal').classList.contains('show') && document.querySelector('#bcNum').textContent==='8809647390282'"))
            ok('no page errors', not errs); print(errs[:3])
            await b.close()
    finally:
        s.terminate()
    print('PASSED', sum(R.values()), 'of', len(R))
asyncio.run(main())
