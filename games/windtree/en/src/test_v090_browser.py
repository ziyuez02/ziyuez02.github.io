"""0.9 browser integration. xvfb-run -a python src/test_v090_browser.py.
file:// loading was attempted separately and blocked by the sandbox policy.
This test executes the exact standalone HTML via set_content, with no web assets.
The optional audio-import fixture is a generated sine wave, NOT a real instrument.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, math, struct, wave, tempfile
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'verification'/'v090';OUT.mkdir(parents=True,exist_ok=True)
report={'version':'0.9.0','loading':'standalone HTML via page.set_content; sandbox forbids file URL navigation','audio_fixture':'synthetic sine only, not distributed as real recording'}
with tempfile.TemporaryDirectory() as td:
 wav=Path(td)/'TEST_SYNTHETIC_SINE.wav'
 with wave.open(str(wav),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(b''.join(struct.pack('<h',int(9000*math.sin(2*math.pi*261.625565*i/22050)*math.exp(-i/11025))) for i in range(22050)))
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=False,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1460,'height':1180},device_scale_factor=1)
  errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
  page.set_content((ROOT/'index.html').read_text());page.wait_for_timeout(100)
  page.evaluate('WTTest.advance(4)');start=page.evaluate('WTTest.getState().A.t')
  page.click('[data-view=construction]');assert page.evaluate('WTTest.getState().A.t')==start
  assert page.locator('#buildSetting').is_visible()
  page.locator('#buildSetting summary').click();assert 'β = 2π − α' in page.locator('#buildSetting').inner_text();page.locator('#buildSetting summary').click()
  page.click('#buildMovie');report['states']=[]
  for shape,g in [('rectangle',5),('lshape',6),('cross',9)]:
   page.select_option('#shape',shape)
   for q in [0,.2,.4,.6,.8,1]:
    page.evaluate(f'WTTest.sewProgress({q})');page.wait_for_timeout(35);a=page.evaluate('WTTest.sewing()');assert a['renderer']=='webgl',a;assert a['genus']==g;assert a['progress']==q
    report['states'].append({'shape':shape,**a})
   page.locator('.canvases').screenshot(path=str(OUT/f'{shape}_finished.png'))
   page.evaluate('WTTest.sewProgress(.6)');page.wait_for_timeout(80);page.locator('.canvases').screenshot(path=str(OUT/f'{shape}_four_tori.png'))
   page.evaluate('WTTest.sewProgress(.33)');page.wait_for_timeout(70);page.locator('.canvases').screenshot(path=str(OUT/f'{shape}_rolling.png'))
  # Animation moves while the physics clock stays fixed. Pause and rewind work.
  page.evaluate('WTTest.sewProgress(.45)');t=page.evaluate('WTTest.getState().A.t');page.click('#sewPlay');page.wait_for_timeout(450);progress=page.evaluate('WTTest.sewing().progress');assert progress>.45
  page.click('#sewPlay');hold=page.evaluate('WTTest.sewing().progress');page.wait_for_timeout(120);assert page.evaluate('WTTest.sewing().progress')==hold;assert page.evaluate('WTTest.getState().A.t')==t
  # Pointer rotation + wheel, then compatibility renderer on same geometry.
  box=page.locator('#sewGL').bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);page.mouse.down();page.mouse.move(box['x']+box['width']/2+75,box['y']+box['height']/2+30);page.mouse.up();page.mouse.wheel(0,-90);page.wait_for_timeout(80)
  page.click('#sewSoftware');page.wait_for_timeout(100);assert page.evaluate('WTTest.sewing().renderer')=='cpu'
  page.locator('.canvases').screenshot(path=str(OUT/'compatibility.png'));page.click('#sewSoftware');page.wait_for_timeout(100);assert page.evaluate('WTTest.sewing().renderer')=='webgl'
  page.evaluate('WTTest.sewProgress(1)');before=page.evaluate('WTTest.flowPoint().p');page.click('#sewToFlow');page.wait_for_timeout(100);assert page.evaluate('WTTest.flowPoint().p')==before;assert page.evaluate('WTTest.rendererInfo().mode')=='webgl'
  report['animation_pause_rewind_renderer_and_same_live_mesh']=True
  # Six original panels remain interactive and annotated; no PDF required to decode symbols.
  page.click('[data-view=construction]');page.click('#buildGuide')
  for k in range(6):
   page.click(f'[data-build-step="{k}"]');assert page.locator('#buildStepNotation').inner_text().startswith('本步：')
  page.click('#buildExplain');assert '换了地图，没有换那条轨道' in page.locator('#explainDialog').inner_text();page.click('#closeExplain')
  # Original game and real trajectory views remain linked.
  page.click('[data-view=billiard]');page.select_option('#shape','rectangle');page.fill('#angleAN','95.7');page.locator('#angleAN').press('Tab');page.evaluate('WTTest.advance(20)');assert page.evaluate('WTTest.getState().A.n')>3
  audio=page.evaluate('WTTest.sound()');assert audio['patterns']['A']['pattern']=='horizontal',audio
  report['muted_real_events_drive_sound']=audio
  t=page.evaluate('WTTest.getState().A.t')
  for view in ['unfold','surface','construction','billiard']:
   page.click(f'[data-view={view}]');assert page.evaluate('WTTest.getState().A.t')==t
  # Three distinct audio profiles exposed in controlled test sequence.
  samples=[]
  for bid,kind in [('listenV','qin'),('listenH','bamboo'),('listenAlt','bell')]:
   page.click('#'+bid);page.wait_for_timeout(160);a=page.evaluate('WTTest.sound()');assert a['enabled'];assert a['log'][-1]['kind']==kind,(bid,a);a['test_button']=bid;samples.append(a);page.wait_for_timeout(2300)
  page.wait_for_timeout(2600);assert page.evaluate('WTTest.sound().voices')==0
  report['sound_profiles']=samples
  # Recorded-audio playback path checked using explicitly synthetic test fixture.
  page.click('#sampleTools summary');page.locator('#sampleCredit').fill('Synthetic software-test fixture. Not a guzheng recording.');page.locator('#sampleFile').set_input_files(wav);page.wait_for_timeout(150)
  assert page.evaluate('Object.keys(WTTest.sound().banks).length')==1
  page.click('#samplePreview');page.wait_for_timeout(120);assert page.evaluate("WTTest.sound().log.some(e=>e.type==='sample')")
  page.check('#samplePermission')
  with page.expect_download() as item:page.click('#exportSampleGame')
  target=Path(td)/'with_samples.html';item.value.save_as(target)
  new=browser.new_page();new.set_content(target.read_text());assert new.evaluate('Object.keys(WTTest.sound().banks).length')==1;new.click('#sound');new.wait_for_timeout(100);assert new.evaluate("WTTest.sound().log.some(e=>e.type==='sample')");new.close()
  report['sample_import_decode_playback_standalone_export']=True
  # No sample fixture should leak into the user game or package.
  page.select_option('#sampleSlot','default');page.click('#sampleRemove');assert page.evaluate('Object.keys(WTTest.sound().banks).length')==0
  # Equal-angle duel must be a tie (not symbolic letter ordering).
  page.click('[data-view=duel]');page.select_option('#rule','impacts');page.fill('#angleAN','53.8');page.locator('#angleAN').press('Tab');page.fill('#angleBN','53.8');page.locator('#angleBN').press('Tab');page.evaluate('WTTest.advance(180)');assert page.evaluate('WTTest.getState().state.result')=='平局'
  report['same_angle_duel_tie']=True
  # Narrow layout has no horizontal overflow, glyph legend remains available.
  page.set_viewport_size({'width':390,'height':850});page.click('[data-view=construction]');page.click('#buildMovie');page.wait_for_timeout(100);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  report['mobile_layout_no_horizontal_overflow']=True
  report['page_errors']=errors;report['external_requests']=requests;assert not errors,errors;assert not requests,requests
  browser.close()
(OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('PASS browser integration; states:',len(report['states']))
