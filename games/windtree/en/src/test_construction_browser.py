"""Regression tests of the six construction panels using the bundled HTML.
Load with set_content so a restrictive local-file policy doesn't block testing.
On Linux: xvfb-run -a python src/test_construction_browser.py
"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'verification'/'construction-screens';OUT.mkdir(parents=True,exist_ok=True)
report={'version':'0.8.0','loading':'embedded HTML via page.set_content; not OS-level file open'}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=False,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1460,'height':1180},device_scale_factor=1)
    errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.set_content((ROOT/'index.html').read_text())
    page.evaluate('WTTest.advance(4)')
    before=page.evaluate('()=>({t:WTTest.getState().A.t,x:WTTest.getState().A.x,y:WTTest.getState().A.y})')
    page.locator('[data-view="construction"]').click()
    assert not page.evaluate('WTTest.getState().state.running')
    after=page.evaluate('()=>({t:WTTest.getState().A.t,x:WTTest.getState().A.x,y:WTTest.getState().A.y})')
    assert before==after
    report['entry_preserves_orbit']=True
    report['shapes']=[]
    for shape,g,c,r in [('rectangle',5,4,0),('lshape',6,5,1),('cross',9,8,4)]:
        page.locator('#shape').select_option(shape)
        info=page.evaluate('WTTest.construction()')
        assert (info['data']['genus'],info['data']['c'],info['data']['r'])==(g,c,r)
        for step in range(6):
            page.locator(f'[data-build-step="{step}"]').click()
            assert page.evaluate('WTTest.construction().step')==step
            page.wait_for_timeout(40)
        page.locator('[data-build-step="3"]').click()
        index=next((v['index'] for v in info['data']['corners'] if not v['convex']),0)
        page.locator('#buildCorner').select_option(str(index))
        page.locator('#buildMerge').click();page.wait_for_timeout(500)
        assert page.evaluate('WTTest.construction().progress')>.05
        page.locator('#buildProgress').fill('100');page.locator('#buildProgress').dispatch_event('input')
        assert page.evaluate('WTTest.construction().progress')==1
        page.wait_for_timeout(100)
        page.locator('.canvases').screenshot(path=str(OUT/f'{shape}_merge.png'))
        page.locator('[data-build-step="4"]').click();page.locator('#buildGuess').fill(str(g));page.locator('#buildCheck').click()
        assert page.locator('#buildQuizResult').inner_text().startswith('正确')
        page.wait_for_timeout(100)
        page.locator('.canvases').screenshot(path=str(OUT/f'{shape}_genus.png'))
        report['shapes'].append({'shape':shape,'genus':g,'convex':c,'concave':r,'selected_corner':index,'six_panels':True,'merge_slider':True,'quiz':True})
    # A construction view is not a second physical simulator.
    page.locator('[data-build-step="5"]').click()
    page.locator('#buildFlow').click();page.wait_for_timeout(650);page.locator('#buildFlow').click()
    sample=page.evaluate('()=>({t:WTTest.getState().A.t,point:WTTest.flowPoint().p})')
    assert sample['t']>0
    for target in ['buildToAtlas','buildTo3D','buildToUnfold']:
        page.locator('[data-view="construction"]').click();page.locator('[data-build-step="5"]').click();page.locator('#'+target).click()
        assert page.evaluate('WTTest.getState().A.t')==sample['t']
        assert page.evaluate('WTTest.flowPoint().p')==sample['point']
    report['live_and_view_switch_preserve_point']=True
    # Tutorial auto-play stops on leaving the panel.
    page.locator('[data-view="construction"]').click();page.locator('#buildAuto').click();page.wait_for_timeout(5450)
    assert page.evaluate('WTTest.construction().step')>=1
    page.locator('#buildAuto').click();s=page.evaluate('WTTest.construction().step');page.wait_for_timeout(150)
    assert page.evaluate('WTTest.construction().step')==s
    report['auto_play_pause']=True
    # Manual illustrations: L-mirror sheets and convex angle ledger.
    page.locator('#shape').select_option('lshape');page.locator('[data-build-step="1"]').click();page.wait_for_timeout(100)
    page.locator('.canvases').screenshot(path=str(OUT/'lshape_four_mirrors.png'))
    page.locator('[data-build-step="3"]').click();page.locator('#buildCorner').select_option('0');page.locator('#buildProgress').fill('100');page.locator('#buildProgress').dispatch_event('input');page.wait_for_timeout(100)
    page.locator('.canvases').screenshot(path=str(OUT/'lshape_convex_6pi.png'))
    page.screenshot(path=str(OUT/'desktop_construction.png'))
    for width in [390,768]:
        page.set_viewport_size({'width':width,'height':920});page.wait_for_timeout(100)
        widths=page.evaluate('({body:document.documentElement.scrollWidth,view:innerWidth})')
        assert widths['body']<=widths['view']+1,widths
    report['no_horizontal_page_overflow_at_widths']=[390,768]
    assert not errors,errors
    assert not requests,requests
    report.update(page_errors=errors,external_requests=requests,passed=True)
    browser.close()
(ROOT/'verification'/'construction_browser_0.8.0.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
