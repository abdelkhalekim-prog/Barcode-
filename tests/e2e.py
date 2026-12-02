#!/usr/bin/env python3
"""End-to-end tests for the dev version against the live version.
Usage: python3 tests/e2e.py <live copy folder> <new copy folder> [tests...]
Tests: perf offline typing camera version clear compat   (default: all)
Writes a JSON summary to /tmp/e2e_results.json
"""
import asyncio, subprocess, json, sys, os, shutil, gzip, hashlib, time
import psutil
from playwright.async_api import async_playwright

ORIG, NEW = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:]) or {'perf', 'offline', 'typing', 'camera', 'version', 'clear', 'compat'}
CHROME = '/usr/bin/google-chrome'
PROFILES = {'mid': (4, 9e6 / 8), 'low': (6, 1.6e6 / 8)}  # CPU slowdown, bytes/s
QUERIES = ['panadol', 'بانادول', 'بانادول اكسترا', 'vitamin d 1000', 'unifres', 'سوم باي مي', 'omega 3', 'بندول', 'huggies 4',
           '8809647390282', '101914733', 'بنادول', 'xyzqq', 'كريم', 'نيفيا', 'omega']
LT = "window.__lt=0;window.__ltn=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__lt=Math.max(window.__lt,e.duration);window.__ltn++;}}).observe({type:'longtask',buffered:true});}catch(e){}"
R = {}
PORT = [8900]


SERVER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'serve.py')


def serve(d, rate=0, lat=0):
    PORT[0] += 1
    p = subprocess.Popen(['python3', SERVER, str(PORT[0]), d, str(rate), str(lat)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.6)
    return p, f'http://localhost:{PORT[0]}/'


async def ready(pg, timeout=240000):
    await pg.wait_for_selector('#loader', state='detached', timeout=timeout)


def renderer_mb():
    best = 0
    for p in psutil.process_iter(['cmdline', 'memory_info']):
        try:
            c = ' '.join(p.info['cmdline'] or [])
            if '--type=renderer' in c and 'extension' not in c:
                best = max(best, p.info['memory_info'].rss)
        except Exception:
            pass
    return round(best / 1e6)


async def throttle(ctx, pg, prof, net=True):
    cdp = await ctx.new_cdp_session(pg)
    cpu, bw = PROFILES[prof]
    await cdp.send('Emulation.setCPUThrottlingRate', {'rate': cpu})
    if net:
        await cdp.send('Network.enable')
        await cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 150, 'downloadThroughput': bw, 'uploadThroughput': bw / 2})
    return cdp


class Slow:
    """Slows the whole browser by a factor: every Chrome process runs 20 ms, then is paused (factor-1)*20 ms.
    DevTools CPU throttling only slows the page, not its Web Worker, so it would favour the new version."""
    def __init__(self, factor):
        self.f = factor; self.on = True; self.t = None
    def procs(self):
        return [q for q in psutil.Process().children(recursive=True) if 'chrom' in (q.name() or '').lower()]
    async def loop(self):
        while self.on:
            ps = self.procs()
            await asyncio.sleep(0.02)
            for q in ps:
                try: q.suspend()
                except Exception: pass
            await asyncio.sleep(0.02 * (self.f - 1))
            for q in ps:
                try: q.resume()
                except Exception: pass
    def start(self):
        self.t = asyncio.create_task(self.loop()); return self
    async def stop(self):
        self.on = False
        await asyncio.sleep(0.05)
        for q in self.procs():
            try: q.resume()
            except Exception: pass


SEARCH_JS = """async q=>{const m=document.querySelector('#main'),inp=document.querySelector('#q');
 return await new Promise(ok=>{const t=performance.now();const ob=new MutationObserver(()=>{ob.disconnect();ok(performance.now()-t)});
 ob.observe(m,{childList:true,subtree:true});inp.value=q;inp.dispatchEvent(new Event('input'));});}"""


async def idb_saved(pg):
    return await pg.evaluate("""()=>new Promise(ok=>{const r=indexedDB.open('items-db');r.onsuccess=()=>{const d=r.result;
      if(!d.objectStoreNames.contains('prepared')){d.close();return ok(null);}
      const g=d.transaction('prepared').objectStore('prepared').get('current');g.onsuccess=()=>{d.close();ok(g.result?g.result.ver:null)};g.onerror=()=>ok(null)};r.onerror=()=>ok(null)})""")


async def wait_idb(pg, secs=180):
    for _ in range(secs):
        v = await idb_saved(pg)
        if v:
            return v
        await pg.wait_for_timeout(1000)
    return None


# ---------- 1+2: performance on emulated mid / low phones, first visit on slow network ----------
async def t_perf(p):
    out = {}
    for prof in PROFILES:
        for tag, d in [('live', ORIG), ('new', NEW)]:
            cpu, bw = PROFILES[prof]
            srv, url = serve(d, bw, 150)
            try:
                b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
                ctx = await b.new_context(viewport={'width': 412, 'height': 900})
                await ctx.add_init_script(LT)
                pg = await ctx.new_page()
                slow = Slow(cpu).start()
                t = time.time(); await pg.goto(url); await ready(pg); first = (time.time() - t) * 1000 - 350
                first_lt = await pg.evaluate('window.__lt')
                if tag == 'new':
                    await wait_idb(pg)
                else:
                    await pg.wait_for_timeout(3000)
                await pg.evaluate("navigator.serviceWorker.ready")
                await pg.wait_for_timeout(1500)
                t = time.time(); await pg.reload(); await ready(pg); second = (time.time() - t) * 1000 - 350
                second_lt = await pg.evaluate('window.__lt')
                await pg.wait_for_timeout(8000)  # let garbage collection settle before reading memory
                mem = renderer_mb()
                s = {}
                for q in QUERIES[:9]:
                    s[q] = round(await pg.evaluate(SEARCH_JS, q) - 90)
                    await pg.wait_for_timeout(150)
                await slow.stop()
                out[f'{prof}/{tag}'] = {'first_open_ms': round(first), 'first_frozen_ms': round(first_lt),
                                        'later_open_ms': round(second), 'later_frozen_ms': round(second_lt),
                                        'renderer_MB': mem, 'search_ms': s}
                print(prof, tag, out[f'{prof}/{tag}'], flush=True)
                await b.close()
            finally:
                srv.terminate()
    R['perf'] = out


# ---------- 3: offline after install ----------
async def t_offline(p):
    srv, url = serve(NEW)
    try:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(); pg = await ctx.new_page()
        await pg.goto(url); await ready(pg); await pg.evaluate("navigator.serviceWorker.ready"); ver = await wait_idb(pg)
        await pg.wait_for_timeout(2000)
        await ctx.set_offline(True)
        res = {}
        await pg.reload(); await ready(pg, 60000)
        await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(600)
        res['search_offline'] = await pg.inner_text('.count')
        await pg.click('.card[data-idx]'); await pg.wait_for_timeout(500)
        res['qr_offline'] = await pg.evaluate("document.querySelector('#bcView svg')!==null")
        await pg.go_back()
        await pg.fill('#q', '8809647390282'); await pg.press('#q', 'Enter'); await pg.wait_for_timeout(800)
        res['barcode_offline_opens_item'] = await pg.evaluate("document.querySelector('#modal').classList.contains('show')")
        res['net_badge'] = await pg.inner_text('#net')
        res['idb_version'] = ver
        # a new tab while offline (app opened from the home screen)
        pg2 = await ctx.new_page(); await pg2.goto(url); await ready(pg2, 60000)
        await pg2.fill('#q', 'بانادول'); await pg2.wait_for_timeout(600)
        res['new_tab_offline'] = await pg2.inner_text('.count')
        R['offline'] = res; print('offline', res, flush=True)
        await b.close()
    finally:
        srv.terminate()


# ---------- 4: fast repeated typing while images load, many results ----------
async def t_typing(p):
    out = {}
    exp = {}
    for tag, d in [('live', ORIG), ('new', NEW)]:
        srv, url = serve(d)
        try:
            b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
            ctx = await b.new_context(viewport={'width': 412, 'height': 900}); await ctx.add_init_script(LT)
            pg = await ctx.new_page(); await throttle(ctx, pg, 'mid', net=False)
            await pg.goto(url); await ready(pg); await pg.wait_for_timeout(2500)
            await pg.evaluate("window.__lt=0;window.__ltn=0")
            res = {}
            for final in ['panadol extra', 'سوم باي مي', 'a', 'vit']:
                await pg.fill('#q', '')
                await pg.type('#q', final, delay=35)  # one letter every 35 ms
                await pg.wait_for_timeout(2500)
                res[final] = await pg.evaluate("()=>[(document.querySelector('.count')||{}).innerText||'',[...document.querySelectorAll('.card[data-idx]')].slice(0,15).map(c=>c.querySelector('.code').textContent)]")
            # many results: scroll to load more pages while images load
            await pg.fill('#q', 'a'); await pg.wait_for_timeout(1500)
            for _ in range(8):
                await pg.mouse.wheel(0, 4000); await pg.wait_for_timeout(300)
            res['cards_after_scroll'] = await pg.evaluate("document.querySelectorAll('.card[data-idx]').length")
            res['frozen_max_ms'] = round(await pg.evaluate('window.__lt'))
            res['frozen_count'] = await pg.evaluate('window.__ltn')
            out[tag] = res
            await b.close()
        finally:
            srv.terminate()
    same = all(out['live'][k] == out['new'][k] for k in ['panadol extra', 'سوم باي مي', 'a', 'vit'])
    R['typing'] = {'same_final_results': same, **out}
    print('typing', json.dumps(R['typing'], ensure_ascii=False)[:600], flush=True)


# ---------- 5: camera barcode scan (fake camera showing a printed barcode) ----------
async def t_camera(p):
    code = '8809647390282'
    srv, url = serve(NEW)
    try:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(); await pg.goto(url + 'jsbarcode.min.js')
        await pg.set_content(f"<canvas id=c></canvas><script>{open(os.path.join(NEW, 'jsbarcode.min.js')).read()}</script>")
        png = await pg.evaluate(f"()=>{{const c=document.getElementById('c');JsBarcode(c,'{code}',{{format:'EAN13',width:4,height:160,margin:40,background:'#fff'}});return c.toDataURL('image/png')}}")
        await b.close()
        import base64
        open('/tmp/bc.png', 'wb').write(base64.b64decode(png.split(',')[1]))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-i', '/tmp/bc.png', '-vf', 'pad=1280:720:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p', '-t', '6', '-r', '15', '/tmp/bc.y4m'], check=True)
        res = {}
        for tag, srcdir in [('live', ORIG), ('new', NEW)]:
            srv2, url2 = serve(srcdir)
            for prof in ['none', 'low']:
                b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/tmp/bc.y4m'])
                ctx = await b.new_context(permissions=['camera']); pg = await ctx.new_page()
                logs = []; pg.on('console', lambda m: logs.append(m.text[:150]) if m.type in ('error', 'warning') else None)
                # Headless Chrome on Linux has no barcode decoder that reads the fake camera, so the camera stream is real
                # (fake device) and the decoder is replaced by one that reports this barcode after 1 s. The decoder code itself
                # (BarcodeDetector / zxing) is not changed by this version; what is tested is everything after the read.
                await ctx.add_init_script("window.BarcodeDetector=class{constructor(){this.t=Date.now()}async detect(v){return Date.now()-this.t>1000&&v.videoWidth?[{rawValue:'%s'}]:[]}}" % code)
                if prof != 'none':
                    await throttle(ctx, pg, prof, net=False)
                await pg.goto(url2); await ready(pg)
                det = await pg.evaluate("'BarcodeDetector' in window")
                t = time.time(); await pg.click('#scan')
                try:
                    await pg.wait_for_function("document.querySelector('#modal').classList.contains('show')", timeout=30000)
                    ok = await pg.inner_text('#bcNum'); took = round((time.time() - t) * 1000)
                except Exception:
                    ok = None; took = None
                res[f'{tag}/{prof}'] = {'opened_item_barcode': ok, 'ms_to_item': took, 'native_BarcodeDetector': det,
                                        'qr_drawn': await pg.evaluate("document.querySelector('#bcView svg')!==null"),
                                        'hint': await pg.inner_text('#scanHint'), 'logs': logs[:3]}
                await b.close()
            srv2.terminate()
        R['camera'] = res; print('camera', res, flush=True)
    finally:
        srv.terminate()


# ---------- 6: data version update — never mixed ----------
def make_version_dir(src, dst):
    if os.path.exists(dst):
        shutil.rmtree(dst)
    shutil.copytree(src, dst)


def changed_pack(src_pack, dst_pack):
    b = json.loads(gzip.open(src_pack).read())
    it = [x for x in b['items'] if x[0] == '101914733'][0]
    it[3] = '77'  # store price before VAT -> 88.55 with VAT
    it[1] = it[1] + ' Zqversion'  # a word that only exists in the new version
    b['built'] = '2099-01-01'
    with gzip.open(dst_pack, 'wt', encoding='utf-8') as f:
        json.dump(b, f, ensure_ascii=False, separators=(',', ':'))


async def t_version(p):
    d = '/tmp/e2e_ver'; make_version_dir(NEW, d)
    srv, url = serve(d)
    res = {}
    try:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(); pg = await ctx.new_page()
        await pg.goto(url); await ready(pg); await pg.evaluate("navigator.serviceWorker.ready"); v1 = await wait_idb(pg)
        res['v1'] = v1
        # publish a new version exactly as GitHub Actions does: new data.pack + new cache name in sw.js
        changed_pack(os.path.join(NEW, 'data.pack'), os.path.join(d, 'data.pack'))
        s = open(os.path.join(d, 'sw.js')).read()
        import re
        s = re.sub(r"const CACHE='[^']*';", "const CACHE='asnaf-v7-test-v2';", s); open(os.path.join(d, 'sw.js'), 'w').write(s)
        sha = hashlib.sha256(open(os.path.join(d, 'data.pack'), 'rb').read()).hexdigest()[:16]
        res['v2_expected'] = sha
        seen = []
        for i in range(4):  # the app may need a reload or two to pick up the new Service Worker
            await pg.reload(); await ready(pg)
            await pg.fill('#q', '101914733'); await pg.wait_for_timeout(700)
            price = await pg.evaluate("(document.querySelector('.card .price')||{}).innerText||''")
            await pg.fill('#q', 'zqversion'); await pg.wait_for_timeout(700)
            found = await pg.evaluate("[...document.querySelectorAll('.card[data-idx] .code')].some(x=>x.innerText==='101914733')")
            built = await pg.evaluate("window.BUILT")
            seen.append({'reload': i + 1, 'price': price.replace('\n', ' '), 'new_word_found': found, 'built': built})
            await pg.wait_for_timeout(1500)
        res['after_publish'] = seen
        res['idb_after'] = await wait_idb(pg)
        # mixed = price from one version while the index or date is from the other
        mixed = [s for s in seen if len({'88.55' in s['price'], s['built'] == '2099-01-01', bool(s['new_word_found'])}) > 1]
        res['mixed_states'] = mixed
        R['version'] = res; print('version', json.dumps(res, ensure_ascii=False), flush=True)
        await b.close()
    finally:
        srv.terminate()


# ---------- 7: clear cache and storage, reopen ----------
async def t_clear(p):
    srv, url = serve(NEW)
    res = {}
    try:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(); pg = await ctx.new_page()
        await pg.goto(url); await ready(pg); await pg.evaluate("navigator.serviceWorker.ready"); await wait_idb(pg)
        cdp = await ctx.new_cdp_session(pg)
        origin = url.rstrip('/')
        # a) only the prepared data (IndexedDB) is cleared
        await cdp.send('Storage.clearDataForOrigin', {'origin': origin, 'storageTypes': 'indexeddb'})
        await pg.reload(); await ready(pg); await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(600)
        res['idb_cleared_reopen'] = await pg.inner_text('.count'); res['idb_rebuilt'] = bool(await wait_idb(pg))
        # b) everything cleared (cache, service worker, storage), online
        await cdp.send('Storage.clearDataForOrigin', {'origin': origin, 'storageTypes': 'all'})
        await pg.reload(); await ready(pg); await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(600)
        res['all_cleared_online_reopen'] = await pg.inner_text('.count')
        # c) everything cleared and offline: nothing to show, the app must say so clearly
        await cdp.send('Storage.clearDataForOrigin', {'origin': origin, 'storageTypes': 'all'})
        await pg.wait_for_timeout(500)
        await ctx.set_offline(True)
        try:
            await pg.reload(timeout=15000)
            await pg.wait_for_timeout(3000)
            res['all_cleared_offline'] = await pg.evaluate("(document.querySelector('#ltxt')||{}).innerText||document.title")
        except Exception as e:
            res['all_cleared_offline'] = 'browser offline page (expected: nothing cached)'
        R['clear'] = res; print('clear', res, flush=True)
        await b.close()
    finally:
        srv.terminate()


# ---------- 8: browser compatibility ----------
async def t_compat(p):
    out = {}
    srv, url = serve(NEW)
    srv0, url0 = serve(ORIG)
    try:
        for name in ['chromium', 'firefox', 'webkit']:
            bt = getattr(p, name)
            res = {}
            try:
                b = await (bt.launch(executable_path=CHROME, args=['--no-sandbox']) if name == 'chromium' else bt.launch())
                ctx = await b.new_context(viewport={'width': 412, 'height': 900}); pg = await ctx.new_page()
                errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
                res['features'] = await pg.evaluate("""()=>({worker:typeof Worker!=='undefined',indexedDB:!!self.indexedDB,
                   serviceWorker:'serviceWorker' in navigator,DecompressionStream:typeof DecompressionStream!=='undefined',cryptoSubtle:!!(self.crypto&&crypto.subtle)})""")
                await pg.goto(url); await ready(pg, 180000)
                got = []
                for q in QUERIES:
                    await pg.fill('#q', q); await pg.wait_for_timeout(1500)
                    got.append(await pg.evaluate("[...document.querySelectorAll('.card[data-idx] .code')].slice(0,20).map(x=>x.textContent).join(',')"))
                # same queries on the live version in the same browser
                pg0 = await ctx.new_page(); await pg0.goto(url0); await ready(pg0, 180000)
                exp = []
                for q in QUERIES:
                    await pg0.fill('#q', q); await pg0.wait_for_timeout(1500)
                    exp.append(await pg0.evaluate("[...document.querySelectorAll('.card[data-idx] .code')].slice(0,20).map(x=>x.textContent).join(',')"))
                res['same_results_as_live'] = got == exp
                await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(500); await pg.click('.card[data-idx]'); await pg.wait_for_timeout(500)
                res['qr'] = await pg.evaluate("document.querySelector('#bcView svg')!==null")
                await pg.click('#tg1D'); await pg.wait_for_timeout(300)
                res['barcode_1d'] = await pg.evaluate("document.querySelector('#bcView').innerHTML.length>200")
                await pg.click('#tgQR')
                res['idb_saved'] = bool(await wait_idb(pg, 120))
                try:
                    res['sw_active'] = await pg.evaluate("navigator.serviceWorker?navigator.serviceWorker.ready.then(r=>!!r.active):false")
                except Exception as e:
                    res['sw_active'] = 'n/a: ' + str(e)[:80]
                t = time.time(); await pg.reload(); await ready(pg, 180000); res['reopen_ms'] = round((time.time() - t) * 1000)
                try:
                    await ctx.set_offline(True); await pg.reload(); await ready(pg, 60000)
                    await pg.fill('#q', 'panadol'); await pg.wait_for_timeout(600)
                    res['offline_search'] = await pg.inner_text('.count')
                except Exception as e:
                    res['offline_search'] = 'failed: ' + str(e)[:120]
                try:
                    await pg0.reload(); await ready(pg0, 60000)
                    await pg0.fill('#q', 'panadol'); await pg0.wait_for_timeout(1500)
                    res['live_offline_search'] = await pg0.inner_text('.count')
                except Exception as e:
                    res['live_offline_search'] = 'failed: ' + str(e)[:80]
                res['errors'] = errs
                await b.close()
            except Exception as e:
                res['failed'] = str(e)[:300]
            out[name] = res; print('compat', name, res, flush=True)
    finally:
        srv.terminate(); srv0.terminate()
    R['compat'] = out


async def main():
    async with async_playwright() as p:
        for name, fn in [('offline', t_offline), ('typing', t_typing), ('camera', t_camera), ('version', t_version),
                         ('clear', t_clear), ('compat', t_compat), ('perf', t_perf)]:
            if name in ONLY:
                try:
                    await fn(p)
                except Exception as e:
                    R[name] = {'failed': str(e)[:500]}; print(name, 'FAILED', e, flush=True)
                json.dump(R, open('/tmp/e2e_results.json', 'w'), ensure_ascii=False, indent=1)

asyncio.run(main())
