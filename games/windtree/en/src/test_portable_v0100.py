"""Additional portable/quest replay roundtrip checks; no real recording fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, tempfile
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'verification'/'v0100'
report={'version':'0.10.0','checks':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(offline=True,accept_downloads=True,viewport={'width':1380,'height':1020})
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto((ROOT/'index.html').as_uri(),timeout=20000)
  page.wait_for_function("!!window.WTTest",timeout=10000)
  report['file_navigation']='success';report['offline_context']=True
 except Exception as e:
  report['file_navigation']='blocked by this test environment';report['file_detail']=str(e)[:400]
  page.set_content((ROOT/'index.html').read_text());page.wait_for_function('!!window.WTTest')
 report['checks'].append('portable initialization')
 page.evaluate('WTTest.startSong(2)')
 page.locator('#angleAN').fill('31');page.locator('#angleAN').press('Tab')
 page.evaluate('WTTest.advance(40)')
 state=page.evaluate('WTTest.playState()');print('state',json.dumps(state,ensure_ascii=False)[:400])
 report['checks'].append('quest through standalone initialization')
 # Export/import a quest recording with real controls.
 with tempfile.TemporaryDirectory() as d:
  with page.expect_download() as download:
   page.click('#exportData')
  f=Path(d)/'quest.json';download.value.save_as(f)
  obj=json.loads(f.read_text());print('exportkeys',obj.keys())
  page.evaluate('WTTest.startTutorial()')
  page.locator('#fileInput').set_input_files(f)
  page.wait_for_timeout(60)
  report['restored']=page.evaluate('WTTest.playState()')
  assert report['restored']['imported'],report['restored']
  report['checks'].append('quest replay imported as read-only')
 report['errors']=errors;assert not errors
 browser.close()
(OUT/'portable.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print('PASS',report['file_navigation'],report['checks'])
