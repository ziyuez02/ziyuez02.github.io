from pathlib import Path
from playwright.sync_api import sync_playwright
import json, time
root=Path(__file__).resolve().parents[1];out=root/'verification'/'browser-screens';out.mkdir(parents=True,exist_ok=True);html=(root/'index.html').read_text();report={}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=False,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1510,'height':1070},device_scale_factor=1)
 errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
 page.set_content(html);page.locator('[data-view="surface"]').click();page.locator('#solidButton').click();page.wait_for_timeout(100)
 assert page.evaluate('WTTest.rendererInfo().mode')=='webgl',page.evaluate('WTTest.rendererInfo()')
 report['cases']=[]
 for shape,deg in [('rectangle',53.8),('rectangle',95.7),('cross',53.8),('lshape',101.05)]:
  page.locator('#shape').select_option(shape)
  page.locator('#angleAN').fill(str(deg));page.locator('#angleAN').dispatch_event('change')
  page.evaluate('WTTest.advance(20)');page.wait_for_timeout(100)
  data=page.evaluate('()=>({angle:WTTest.getState().A.deg,t:WTTest.getState().A.t,n:WTTest.getState().A.n,point:WTTest.flowPoint().p,pieces:WTTest.flowHistory().length,renderer:WTTest.rendererInfo()})')
  assert data['pieces']>20
  name=f'{shape}_{str(deg).replace(".","_")}'
  page.screenshot(path=str(out/f'{name}.png'))
  page.locator('.canvases').screenshot(path=str(out/f'{name}_canvas.png'))
  data['shape']=shape;report['cases'].append(data)
 # live animation head genuinely changes, not just canvas re-rendering
 before=page.evaluate('WTTest.flowPoint().p');page.locator('#run').click();page.wait_for_timeout(800);page.locator('#run').click();after=page.evaluate('WTTest.flowPoint().p');assert before!=after
 report['live_head_moves']={'before':before,'after':after}
 # switching to atlas and back does not reset simulation time or point
 t=page.evaluate('WTTest.getState().A.t');head=page.evaluate('WTTest.flowPoint().p')
 page.locator('#atlasButton').click();page.wait_for_timeout(100);page.locator('#solidButton').click();assert page.evaluate('WTTest.getState().A.t')==t;assert page.evaluate('WTTest.flowPoint().p')==head
 # Topological object has NO generated orbit.
 page.locator('#topologyButton').click();assert page.locator('#liveSurfaceOptions').is_hidden();assert page.evaluate('WTTest.rendererInfo().surfaceKind')=='topology';page.screenshot(path=str(out/'topology_only.png'))
 # CPU fallback must use the same source data and map
 page.locator('#solidButton').click();page.locator('#softwareButton').click();page.wait_for_timeout(150)
 assert page.evaluate('WTTest.rendererInfo().mode')=='software';assert page.evaluate('WTTest.flowPoint().p')==head
 page.screenshot(path=str(out/'compatible_same_mapping.png'))
 # Rotation and zoom
 canvas=page.locator('#softGL');box=canvas.bounding_box();x=box['x']+.55*box['width'];y=box['y']+.5*box['height'];yaw=page.evaluate('WTTest.getState().state.yaw')
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+70,y-30,steps=5);page.mouse.up();page.mouse.wheel(0,-80);page.wait_for_timeout(100);assert page.evaluate('WTTest.getState().state.yaw')!=yaw
 # Return to original billiard and unfold without script failures
 page.locator('[data-view="billiard"]').click();page.screenshot(path=str(out/'billiard_preserved.png'))
 page.locator('[data-view="unfold"]').click();page.screenshot(path=str(out/'unfold_preserved.png'))
 # Fair duel: identical angles must draw under all three rules.
 report['duels']=[]
 for rule in ['escape','impacts','return']:
  page.evaluate("(rule)=>WTTest.importConfig({config:{shape:'rectangle',angleA:31,angleB:31,duel:true,rule}})",rule)
  page.evaluate('WTTest.advance(180)');result=page.locator('#winner').inner_text();assert result=='平局', (rule,result);report['duels'].append({'rule':rule,'result':result})
 assert not errors,errors;report['page_errors']=errors;report['network_requests']=requests;report['renderer']=page.evaluate('WTTest.rendererInfo()')
 # browser audio capability initialization survives UI changes
 page.locator('#sound').click();page.wait_for_timeout(150);assert page.locator('#sound').inner_text()=='关闭声音';page.locator('#sound').click()
 b.close()
 (root/'verification/browser_0.8.0.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print(json.dumps(report,ensure_ascii=False,indent=2))
