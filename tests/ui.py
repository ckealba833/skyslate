# moving around in the app on the PC, for the tests that need it
def start(pg,url,folder='/tmp/ms/Files'):
    pg.goto(url); pg.wait_for_selector('#dlg .wd, .ac button'); pg.wait_for_timeout(500)
    pg.evaluate("async d=>{await api('path',{path:d});await api('pilot',{sb:'',wt:''})}",folder); pg.reload(); pg.wait_for_timeout(1300)
def ac(pg,v): pg.locator(f'.ac [data-v="{v}"]').click(); pg.wait_for_timeout(250)
def go(pg,n):
    if n in('Help','Settings'): pg.locator('.tl').get_by_text(n).click()
    else: ac(pg,'777'); pg.locator('.fl').get_by_text(n).click()
    pg.wait_for_timeout(250)
def big(pg,v): ac(pg,v); pg.locator('.in .big').click()
