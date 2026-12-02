import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ['ar-sa', 'en-sa']:
            ctx = await b.new_context(viewport={'width': 412, 'height': 900}, user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', locale='ar-SA' if lang == 'ar-sa' else 'en-US')
            pg = await ctx.new_page()
            await pg.goto(f'https://www.nahdionline.com/{lang}', wait_until='domcontentloaded', timeout=90000)
            await pg.wait_for_timeout(6000)
            for i in range(25):
                await pg.mouse.wheel(0, 900); await pg.wait_for_timeout(700)
            await pg.wait_for_timeout(3000)
            open(f'out/rendered-{lang}.html', 'w', encoding='utf-8').write(await pg.content())
            await pg.screenshot(path=f'out/shot-{lang}.png', full_page=True)
            await ctx.close()
        await b.close()
asyncio.run(main())
