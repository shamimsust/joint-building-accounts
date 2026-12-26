from playwright.sync_api import sync_playwright
import os, pathlib
APP = (pathlib.Path(__file__).resolve().parent.parent / 'index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
    pg.goto(APP); pg.wait_for_selector('.kpi')
    pg.screenshot(path='/tmp/m.png', full_page=True)
    w=lambda: pg.evaluate('document.documentElement.scrollWidth')
    print('kpis',pg.locator('.kpi').count(),'width',w())
    for i in range(12):
        pg.locator('.kpi').nth(i).click(); 
        if pg.locator('.overlay').count(): pg.keyboard.press('Escape')
        else: pg.goto(APP+'#dashboard'); pg.wait_for_selector('.kpi')
    for v in ['members','decisions','monthly','matrix','categories','penalties','collections']:
        pg.goto(APP+'#'+v); pg.wait_for_selector('table'); print(v, pg.locator('tbody tr').count(), w())
    pg.goto(APP+'#members'); pg.locator('tr[data-go]').nth(2).click(); pg.screenshot(path='/tmp/s.png'); pg.keyboard.press('Escape')
    pg.click('#login'); pg.fill('[name=u]','admin'); pg.fill('[name=p]','x'); pg.click('.dialog button.primary'); print('bad login:',pg.inner_text('.err'))
    pg.fill('[name=p]','admin123'); pg.click('.dialog button.primary'); pg.wait_for_selector('#logout')
    pg.goto(APP+'#admin'); pg.wait_for_selector('[data-act="new:principal"]')
    n=lambda: pg.evaluate("App.store.state.payments.length")
    def add(receipt, amt):
        pg.click('[data-act="new:principal"]'); pg.select_option('[name=memberId]','M-03'); pg.fill('[name=amount]',amt); pg.fill('[name=receiptNo]',receipt); pg.click('.dialog button.primary')
    a=n(); add('MR-101','500'); print('dup:',pg.inner_text('.err')[:40], n()==a); pg.check('[name=dupok]'); pg.click('.dialog button.primary'); print('added', n()-a)
    pg.click('[data-act="new:penalty"]'); pg.select_option('[name=memberId]','M-01'); pg.fill('[name=amount]','100'); pg.fill('[name=receiptNo]','Z1'); pg.click('.dialog button.primary'); print('overpay:',pg.inner_text('.err')); pg.keyboard.press('Escape')
    pg.click('[data-act="new:expense"]'); pg.select_option('[name=categoryId]','C-01'); pg.fill('[name=desc]','<img src=x onerror=alert(1)>'); pg.fill('[name=qty]','2'); pg.fill('[name=rate]','1500'); print('auto',pg.input_value('[name=amount]')); pg.click('.dialog button.primary')
    pg.click('[data-go="ledger:expense"]'); pg.locator('.drawer [data-edit]').first.click(); pg.fill('[name=why]','দর ভুল'); pg.fill('[name=rate]','1600'); pg.click('.dialog button.primary')
    pg.locator('.drawer [data-void]').first.click(); pg.fill('[name=why]','পরীক্ষা'); pg.click('.dialog button.primary'); pg.wait_for_timeout(200)
    print('voided expenses', pg.evaluate("App.store.state.expenses.filter(e=>e.void).length"), 'img injected', pg.locator('.drawer img').count()); pg.keyboard.press('Escape')
    for k in ['json','xlsx','csv']:
        try:
            with pg.expect_download(timeout=5000) as d: pg.click(f'[data-act="exp:{k}"]')
            d.value.save_as('/tmp/bk.'+k); print(k, os.path.getsize('/tmp/bk.'+k))
        except Exception as e: print(k,'FAIL',str(e)[:80])
    for f in ['/tmp/bk.json','/tmp/bk.xlsx']:
        if not os.path.exists(f): continue
        before=pg.evaluate("JSON.stringify(Engine.summary(App.store.state,App.today()).cash)")
        pg.set_input_files('#imp',f); pg.wait_for_timeout(600); print('toast:',pg.inner_text('#toast')); pg.click('.dialog button.primary', timeout=3000); pg.wait_for_timeout(300)
        print('restore',f, before==pg.evaluate("JSON.stringify(Engine.summary(App.store.state,App.today()).cash)"), pg.inner_text('#toast'))
    pg.click('[data-act="clear"]'); pg.click('.dialog button.primary'); pg.wait_for_timeout(200); print('cleared', n())
    pg.click('#logout'); pg.wait_for_selector('.kpi'); print('after logout admin buttons', pg.locator('[data-act]').count())
    pg.set_viewport_size({'width':1200,'height':900}); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('.kpi'); pg.screenshot(path='/tmp/d.png', full_page=True)
    print(errs); b.close()
