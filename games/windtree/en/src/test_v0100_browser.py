"""Run: xvfb-run -a python src/test_v0100_browser.py. Chromium/SwiftShader.
Test the actual offline HTML; no re-integration during replay; no audio files
are distributed by these tests. Real recorded instruments remain optional.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,tempfile,math
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'verification/v0100';OUT.mkdir(parents=True,exist_ok=True)
report={'version':'0.10.0','checks':[],'screenshots':[]};html=(ROOT/'index.html').read_text()
with tempfile.TemporaryDirectory() as td,sync_playwright() as pl:
 browser=pl.chromium.launch(executable_path='/usr/bin/chromium',headless=False,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1460,'height':1250},device_scale_factor=1)
 errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.set_content(html);page.wait_for_timeout(160)
 def check(name,condition=True):
  assert condition,name;report['checks'].append({'name':name,'passed':True});print('PASS',name,flush=True)
 def shot(name):
  page.screenshot(path=str(OUT/name),full_page=True);report['screenshots'].append(name)
 def angle(w,v):
  page.fill('#angle'+w+'N',str(v));page.locator('#angle'+w+'N').press('Tab')
 def ev(js):return page.evaluate(js)
 check('standalone initialization',ev('typeof WTTest')=='object' and not errors);shot('01_welcome.png')
 page.click('#firstGame');check('first-game angle window',page.locator('#angleA').get_attribute('min')=='28')
 angle('A',31);page.click('#run');page.wait_for_timeout(150);page.click('#run');ev('WTTest.advance(15)')
 check('first-game earned success',ev('WTTest.playState().won') and ev('WTTest.getState().A.n')>=4 and ev('WTTest.playState().attempts')==1);shot('02_first_win.png')
 live=ev('JSON.stringify(WTTest.getState().A)');result=ev('WTTest.getState().state.result')
 for t in [0,.5,2,3.1,5.1]:
  ev(f'WTTest.seekReplay({t})')
  for view in ['billiard','unfold','surface','construction']:
   page.click('[data-view='+view+']');check(f'shared time {t} {view}',abs(ev('WTTest.shown("A").t')-t)<1e-8);assert ev('JSON.stringify(WTTest.getState().A)')==live
  page.click('[data-view=surface]');page.click('#solidButton');page.wait_for_timeout(50);m=ev('WTTest.flowPoint()');end=ev('WTTest.flowHistory().slice(-1)')
  if end:assert math.dist(m['p'],end[-1]['b']['p'])<1e-7
 check('replay retains winner',ev('WTTest.getState().state.result')==result)
 page.click('[data-view=unfold]');shot('03_synchronized_replay.png')
 page.click('[data-view=surface]');page.click('#solidButton');check('WebGL compiled',ev('WTTest.rendererInfo().mode')=='webgl');shot('04_surface_replay.png')
 page.click('#softwareButton');check('software renderer',ev('WTTest.rendererInfo().mode')=='software');page.click('#softwareButton')
 ev('WTTest.seekReplay(.5)');ev('window._advance=WTEngine.advance;window._calls=0;WTEngine.advance=function(...args){window._calls++;return window._advance(...args)};true')
 page.click('#playReplay');page.wait_for_timeout(350);page.click('#playReplay');check('replay never calls integrator',ev('_calls')==0 and ev('WTTest.shown("A").t')>.5);ev('WTEngine.advance=window._advance;true');check('playback source immutable',ev('JSON.stringify(WTTest.getState().A)')==live)
 page.click('#openSong')
 for i in range(5):
  page.select_option('#songLevel',str(i));w=ev(f'WT_QUESTS.songs[{i}].witness');angle('A',w);page.click('#run');page.wait_for_timeout(50);page.click('#run');ev('WTTest.advance(40)');check(f'song {i+1} playable solution',ev('WTTest.getState().A.stop')=='word-match' and ev('WTTest.playState().won'))
  if i==2:shot('05_song_win.png')
 page.click('#revealGoal');check('ear-only mode can reveal',page.locator('#songWord').inner_text().replace('\n','').strip()==ev('WT_QUESTS.songs[4].word'))
 page.click('#listenGoal');page.wait_for_timeout(120);check('target word audition',ev('WTTest.sound().enabled') and len(ev('WTTest.sound().log'))>0)
 page.click('#listenAttempt');page.wait_for_timeout(100);check('attempt audition',ev('WTTest.getState().A.stop')=='word-match');page.click('#sound')
 page.click('#exitQuest');page.click('[data-view=duel]');page.select_option('#shape','rectangle')
 for rule in ['target','escape','impacts','return']:
  page.select_option('#rule',rule);angle('A',31);angle('B',31);ev('WTTest.advance(180)');check(rule+' equal-angle tie',ev('WTTest.getState().state.result')=='平局')
 page.select_option('#rule','target');angle('A',0);angle('B',31);ev('WTTest.advance(65)');check('corridor cannot beat qualified target',ev('WTTest.getState().state.result')=='蓝 B 胜' and ev('WTTest.getState().A.n')==0);check('stop both at first terminal time',abs(ev('WTTest.getState().A.t-WTTest.getState().B.t'))<1e-9)
 angle('A',31);angle('B',0);ev('WTTest.advance(65)');check('swapped players swap winner',ev('WTTest.getState().state.result')=='红 A 胜')
 page.select_option('#rule','impacts');angle('A',31);angle('B',31.25);ev('WTTest.advance(24)');check('real recorded split',ev('WTTest.divergence().full.index')==9)
 frozen=ev('JSON.stringify([WTTest.getState().A,WTTest.getState().B])');page.click('#compareImpacts');check('different-time comparison labelled',ev('WTTest.playState().inspect') and abs(ev('WTTest.shown("A").t-WTTest.shown("B").t'))>.1 and '不是同一时刻' in page.locator('#alignmentNote').inner_text());shot('06_split_comparison.png')
 page.click('#sameTime');check('same-time restored',abs(ev('WTTest.shown("A").t-WTTest.shown("B").t'))<1e-8);page.click('#watchSplit');page.wait_for_timeout(200);page.click('#playReplay');check('split playback source immutable',ev('JSON.stringify([WTTest.getState().A,WTTest.getState().B])')==frozen)
 page.click('[data-view=billiard]');check('tab switch retains duel recording',ev('WTTest.getState().state.duel'))
 with page.expect_download() as dl:page.click('#exportData')
 record=Path(td)/'replay.json';dl.value.save_as(record);data=json.loads(record.read_text());check('export versioned history',data['format']=='windtree-replay-1' and data['engineVersion']=='0.10.0')
 page.locator('#fileInput').set_input_files(record);page.wait_for_timeout(120);check('import restores history at t0',ev('WTTest.playState().imported') and ev('WTTest.shown("A").t')==0 and abs(ev('WTTest.getState().A.t')-data['A']['t'])<1e-9)
 ev('WTTest.seekReplay(5.4)');page.click('[data-view=surface]');page.click('#solidButton');page.wait_for_timeout(100);check('import maps into same surface',abs(ev('WTTest.shown("A").t')-5.4)<1e-9)
 bad=json.loads(record.read_text());bad['A']['segments'][0]['x1']+=.1;badpath=Path(td)/'bad.json';badpath.write_text(json.dumps(bad));before=ev('WTTest.getState().A.t');page.locator('#fileInput').set_input_files(badpath);page.wait_for_timeout(80);check('malformed record rejected without state loss','读取失败' in page.locator('#status').inner_text() and ev('WTTest.getState().A.t')==before)
 page.click('[data-view=construction]');page.click('#buildMovie')
 for shape,g in [('rectangle',5),('lshape',6),('cross',9)]:
  page.select_option('#shape',shape);ev('WTTest.sewProgress(.6)');assert ev('WTTest.sewing().genus')==g;ev('WTTest.sewProgress(1)');page.wait_for_timeout(50);check(shape+' gluing still works',ev('WTTest.sewing().renderer')=='webgl')
 for view in ['billiard','duel','unfold','construction']:
  page.set_viewport_size({'width':390,'height':850});page.click('[data-view='+view+']');page.wait_for_timeout(60);check(view+' phone no horizontal overflow',ev('document.documentElement.scrollWidth<=innerWidth+2'))
 page.click('#openSong');page.wait_for_timeout(70);check('song phone no horizontal overflow',ev('document.documentElement.scrollWidth<=innerWidth+2'));shot('07_mobile_song.png')
 report['browserErrors']=errors;report['requests']=requests;check('no uncaught exception',not errors);check('no external resource requests',not requests);report['recordBytes']=record.stat().st_size;report['loading']='exact standalone HTML via set_content in Chromium + SwiftShader';browser.close()
(OUT/'browser.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print('TOTAL',len(report['checks']),flush=True)
