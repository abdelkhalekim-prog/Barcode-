import asyncio, subprocess, json
import sys
ORIG,NEW=sys.argv[1],sys.argv[2]  # two folders: the live version and the new build
from playwright.async_api import async_playwright
QUERIES=['panadol','بانادول','بانادول اكسترا','vitamin d 1000','unifres','سوم باي مي','omega 3','بندول','huggies 4','8809647390282','101914733','بنادول','xyzqq','كريم','نيفيا','omega']
async def run(port,tag,pg):
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    await pg.goto(f'http://localhost:{port}/'); await pg.wait_for_selector('#loader',state='detached',timeout=60000)
    out={}
    await pg.screenshot(path=f'/tmp/{tag}_home.png')
    for q in QUERIES:
        await pg.fill('#q',q); await pg.wait_for_timeout(400)
        out[q]=await pg.evaluate("()=>({count:(document.querySelector('.count')||{}).innerText||'', cards:[...document.querySelectorAll('.card[data-idx]')].map(c=>c.innerText.replace(/\\s+/g,' ')).slice(0,40), nf:(document.querySelector('.notfound')||{}).innerText||'', modal:document.querySelector('#modal').classList.contains('show')})")
        if out[q]['modal']:
            out[q]['modalText']=await pg.inner_text('#sheet'); await pg.go_back(); await pg.wait_for_timeout(200)
    for f in ['express','global','pm','all']:
        await pg.fill('#q','vitamin'); await pg.wait_for_timeout(300)
        await pg.click(f'.chip[data-f="{f}"]'); await pg.wait_for_timeout(300)
        out['chip-'+f]=await pg.evaluate("()=>[(document.querySelector('.count')||{}).innerText||'',[...document.querySelectorAll('.card[data-idx]')].slice(0,10).map(c=>c.innerText.replace(/\\s+/g,' '))]")
    await pg.fill('#q','سوم باي مي'); await pg.wait_for_timeout(400)
    await pg.screenshot(path=f'/tmp/{tag}_search.png')
    await pg.click('.card[data-idx]'); await pg.wait_for_timeout(500)
    out['modal1']=await pg.inner_text('#sheet'); await pg.screenshot(path=f'/tmp/{tag}_modal.png')
    await pg.click('#tg1D'); await pg.wait_for_timeout(200); out['bc1d']=await pg.evaluate("()=>document.querySelector('#bcView').innerHTML.length>200")
    await pg.go_back(); await pg.wait_for_timeout(200)
    # favourite + filter fav
    await pg.click('.card[data-idx] .star'); await pg.click('.chip[data-f="fav"]'); await pg.wait_for_timeout(300)
    out['fav']=await pg.evaluate("()=>[...document.querySelectorAll('.card[data-idx]')].map(c=>c.innerText.replace(/\\s+/g,' '))")
    out['errors']=errs
    return out
async def main():
    s1=subprocess.Popen(['python3','-m','http.server','8781'],cwd=ORIG,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    s2=subprocess.Popen(['python3','-m','http.server','8782'],cwd=NEW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
            R={}
            for port,tag in [(8781,'orig'),(8782,'new')]:
                ctx=await b.new_context(viewport={'width':412,'height':900},device_scale_factor=2,service_workers='block'); pg=await ctx.new_page()
                R[tag]=await run(port,tag,pg); await ctx.close()
            await b.close()
    finally: s1.terminate(); s2.terminate()
    diff=[k for k in R['orig'] if R['orig'][k]!=R['new'].get(k)]
    print('DIFF KEYS:',diff); print('orig errors',R['orig']['errors']); print('new errors',R['new']['errors'])
    for k in diff[:5]: print(k,'\nORIG',json.dumps(R['orig'][k],ensure_ascii=False)[:400],'\nNEW ',json.dumps(R['new'].get(k),ensure_ascii=False)[:400])
    print('sample',json.dumps(R['new']['8809647390282'],ensure_ascii=False)[:300])
asyncio.run(main())
