from pathlib import Path
from playwright.sync_api import sync_playwright
import json, tempfile
R=Path(__file__).resolve().parents[1];OUT=R/'verification/v0110'
checks=[];errors=[]
def ck(name,value):
 assert value,name
 checks.append(name);print('PASS',name,flush=True)
with sync_playwright() as pw, tempfile.TemporaryDirectory() as td:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1300,'height':1000},accept_downloads=True);p.on('pageerror',lambda e:errors.append(str(e)))
 # This context is opaque: localStorage is genuinely inaccessible here, not mocked.
 p.set_content((R/'index.html').read_text());p.wait_for_timeout(100)
 p.evaluate('WTTest.startSong(0);WTTest.advance(15)')
 ck('play remains usable without Web Storage',len(p.evaluate('WTTest.cabinet.entries()'))==1)
 ck('native storage failure explained', '未允许保存' in p.locator('#journalStorage').text_content())
 p.locator('.notebookTools summary').click();p.uncheck('#rememberJournal')
 # Disabled persistence must still cap in-memory records and full histories.
 p.evaluate('''()=>{for(let i=0;i<90;i++){WTTest.reset();WTTest.advance(8);}}''')
 records=p.evaluate('WTTest.cabinet.entries()')
 ck('max 80 summaries even when persistence off',len(records)==80)
 ck('max 10 replay histories even when persistence off',sum('replay' in e for e in records)<=10)
 ck('show more allows access beyond last eight',p.locator('#journalMore').is_visible())
 p.click('#journalMore');ck('more old records are accessible',p.locator('.attempt').count()==24)
 p.set_viewport_size({'width':320,'height':800});p.wait_for_timeout(100)
 ck('320px page no horizontal overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'))
 # Export intentionally hostile text. It must remain text, including $&.
 p.set_viewport_size({'width':1300,'height':1000});p.click('#openCreator')
 title='</script><script>window._hacked=1</script>'
 note='测试 $& <tag> 文本，不是代码。'
 p.fill('#cardTitle',title);p.fill('#cardNote',note);p.click('#buildCard')
 ck('hostile text is accepted as inert data',p.evaluate('WTTest.cabinet.lastCard().title')==title)
 with p.expect_download() as d:p.click('#cardHTML')
 f=Path(td)/'challenge.html';d.value.save_as(f)
 peer=b.new_page(viewport={'width':1200,'height':900});peer.on('pageerror',lambda e:errors.append(str(e)));peer.set_content(f.read_text());peer.wait_for_timeout(100)
 ck('exported closing script does not execute',peer.evaluate('typeof _hacked')=='undefined')
 ck('literal user title survives export',peer.locator('#questTitle').inner_text()==title)
 ck('literal replacement metacharacters survive export',peer.evaluate('WTTest.friendCard().note')==note)
 ck('public embedded card excludes source witness',not any(k in peer.evaluate('WTTest.friendCard()') for k in ('angle','witness','verification','segments')))
 ck('no browser errors',not errors)
 b.close()
(OUT/'release_edgecases.json').write_text(json.dumps({'version':'0.11.0','count':len(checks),'checks':checks,'errors':errors,'scope':'Chromium standalone via set_content; native opaque-origin storage failure branch; no Mac/iPhone or production hosting test'},ensure_ascii=False,indent=2))
