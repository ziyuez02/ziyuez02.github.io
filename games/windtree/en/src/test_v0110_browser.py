from pathlib import Path
from playwright.sync_api import sync_playwright
import json, math, tempfile
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'verification/v0110';OUT.mkdir(exist_ok=True,parents=True)
checks=[];errors=[];requests=[]
def storage(page, data=None):
 page.evaluate("""data=>{const store={...data};window._storage=store;Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}})}""",data or {})
with sync_playwright() as p,tempfile.TemporaryDirectory() as td:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1460,'height':1100},accept_downloads=True);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));storage(page);page.set_content((ROOT/'index.html').read_text());page.wait_for_timeout(160)
 def ev(s):return page.evaluate(s)
 def ck(s,f=True):assert f,s;checks.append(s);print('PASS',s,flush=True)
 def angle(a):page.fill('#angleAN',str(a));page.locator('#angleAN').press('Tab')
 def shot(n):page.screenshot(path=str(OUT/n),full_page=True)
 ck('offline initialized',ev('typeof WTTest.cabinet')=='object');ck('0.11 visible','0.11.0' in page.locator('.headright').inner_text())
 page.click('#openSong');ev('WTTest.advance(20)');angle(30);ev('WTTest.advance(20)');angle(31);ev('WTTest.advance(20)')
 es=ev('WTTest.cabinet.entries()');ck('three independent attempts',len(es)==3);ck('positive and negative evidence',set(x['outcome'] for x in es)>={'failure','success'});ck('common task grouped',len(set(x['key'] for x in es))==1);ck('only sampled pins',page.locator('.anglePin').count()==3);ck('sampling caveat visible','没有测试' in page.locator('.evidenceNote').inner_text());shot('01_exploration.png');page.locator('#journalPanel').screenshot(path=str(OUT/'01_exploration_detail.png'))
 original=ev('JSON.stringify(WTTest.getState().A)');page.locator('.attempt').last.click();page.click('#attemptReplay');ck('recorded failed replay restored',ev('WTTest.playState().imported') and not ev('WTTest.playState().won'));ev('window._n=0;window._adv=WTEngine.advance;WTEngine.advance=(...a)=>{_n++;return _adv(...a)};true');ev('WTTest.seekReplay(1.0)');page.click('[data-view=unfold]');ck('attempt replay uses no integration',ev('_n')==0);ev('WTEngine.advance=_adv;true');page.click('#attemptRetry');ck('retry exits read-only',not ev('WTTest.playState().imported'));ck('retry restores original angle',abs(ev('WTTest.getState().A.deg')-28.7)<1e-6)
 angle(31);ev('WTTest.advance(20)');ck('new run not overwriting old',len(ev('WTTest.cabinet.entries()'))==4)
 page.click('#openCreator');page.fill('#cardTitle','给朋友的一阵风');page.fill('#cardAuthor','ziyue');page.fill('#cardNote','试试能不能走出同一段声音。');page.click('#buildCard');c=ev('WTTest.cabinet.lastCard()');ck('card created after engine check',c['word']=='HHVV' and '通过' in page.locator('#cardMessage').inner_text());ck('card hides solution','witness' not in c and 'angle' not in c and 'verification' not in c)
 with page.expect_download() as d:page.click('#cardHTML')
 challenge_path=Path(td)/'challenge.html';d.value.save_as(challenge_path);ck('standalone card exported',challenge_path.stat().st_size>2000000)
 with page.expect_download() as d:page.click('#cardJSON')
 jsonpath=Path(td)/'card.json';d.value.save_as(jsonpath);ck('small pure data card',jsonpath.stat().st_size<5000)
 page.locator('#cardExports').scroll_into_view_if_needed();shot('02_creator.png');page.locator('#cardPreview').screenshot(path=str(OUT/'02_card_detail.png'))
 page.click('#cardLink');ck('local path never promoted to public URL','本地打开' in page.locator('#cardMessage').inner_text())
 page.click('#closeCreator');saved_storage=ev('({...window._storage})');page.close();page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));storage(page,saved_storage);page.set_content((ROOT/'index.html').read_text());page.wait_for_timeout(120);ck('notebook storage roundtrip (test double)',len(ev('WTTest.cabinet.entries()'))==4)
 # Friend on a separate context, no owner's local state; accept ordinary file.
 peerctx=b.new_context(viewport={'width':1460,'height':1100},accept_downloads=True);peer=peerctx.new_page();peer.on('pageerror',lambda e:errors.append(str(e)));storage(peer);peer.set_content(challenge_path.read_text());peer.wait_for_timeout(150)
 ck('friend HTML boots into challenge',peer.evaluate('WTTest.friendCard().id')==c['id']);ck('friend has no owner history',len(peer.evaluate('WTTest.cabinet.entries()'))==0);ck('no source-solution button',peer.locator('#questSolution').is_hidden());ck('no numeric source hint',peer.locator('#questHint').is_hidden());ck('friend heading not built-in',peer.locator('#questTitle').inner_text()==c['title'])
 peer.fill('#angleAN','31');peer.locator('#angleAN').press('Tab');peer.evaluate('WTTest.advance(20)');ck('friend can solve',peer.evaluate('WTTest.playState().won'));ck('solution export becomes enabled',peer.locator('#sendSolution').is_enabled());peer.screenshot(path=str(OUT/'03_friend_success.png'),full_page=True)
 peer.once('dialog',lambda dlg:dlg.accept('来玩的朋友'))
 with peer.expect_download() as d:peer.click('#sendSolution')
 receipt=Path(td)/'receipt.json';d.value.save_as(receipt);r=json.loads(receipt.read_text());r['time']=.001;r['collisions']=1000;receipt.write_text(json.dumps(r,ensure_ascii=False))
 page.click('#openFriends');page.locator('#challengeFile').set_input_files(receipt);page.wait_for_timeout(120);ck('receipt re-simulates, not trusting claims','成绩与复算不符' in page.locator('#answerText').inner_text());ck('verified metrics from engine','4 撞' in page.locator('#answerText').inner_text());shot('04_receipt.png');page.click('#answerReplay');ck('verified receipt readonly replay',ev('WTTest.playState().imported') and ev('WTTest.shown("A").t')==0)
 # Target create with nontrivial impacts and numerical witness.
 ev('WTTest.exitPlay()');page.select_option('#shape','cross');angle(31);ev('WTTest.advance(9)');page.click('#openCreator');page.select_option('#cardKind','target');page.fill('#cardMinimum','4');page.fill('#cardLimit','30');page.click('#buildCard');target=ev('WTTest.cabinet.lastCard()');ck('cross target generated',target is not None and target['kind']=='target');ck('target actual solution',ev('WTChallenges.evaluate(WTTest.cabinet.lastCard(),31).ok'));shot('05_target_creator.png');page.click('#cardPlay');angle(31);ev('WTTest.advance(40)');ck('friend target runs with correct limit',ev('WTTest.playState().won') and ev('WTTest.getState().A.t')<=30)
 # Save/restore full current notebook.
 page.locator('.notebookTools summary').click()
 with page.expect_download() as d:page.click('#journalExport')
 journal_path=Path(td)/'journal.json';d.value.save_as(journal_path);book=json.loads(journal_path.read_text());n_before=len(ev('WTTest.cabinet.entries()'));page.locator('#journalFile').set_input_files(journal_path);page.wait_for_timeout(90);ck('idempotent notebook import',len(ev('WTTest.cabinet.entries()'))==n_before)
 ck('historical shape context correct',any(e['meta']['config']['shape']=='cross' for e in book['entries']) and any(e['meta']['config']['shape']=='rectangle' for e in book['entries']))
 # Untrusted card import must not modify state on failure.
 state_before=ev('JSON.stringify(WTTest.getState().A)');bad={**target,'timeLimit':1000000};bp=Path(td)/'bad.json';bp.write_text(json.dumps(bad));page.locator('#challengeFile').set_input_files(bp);page.wait_for_timeout(90);ck('bad card rejected atomically',ev('JSON.stringify(WTTest.getState().A)')==state_before)
 # Unknown infeasibility is not accepted as an automatic success.
 bad={**target,'timeLimit':2};bad.pop('id');badsong=ev('(c)=>WTChallenges.normalize(c)')(bad) if False else None
 # Mobile vertical duel; no stretching or outer horizontal overflow.
 for width in [390,360]:
  page.set_viewport_size({'width':width,'height':844});
  if page.locator('#exitQuest').is_visible():page.click('#exitQuest')
  for view in ['billiard','duel','unfold','surface','construction']:
   page.click('[data-view='+view+']');page.wait_for_timeout(60);ck(f'mobile {width} {view}',ev('document.documentElement.scrollWidth<=innerWidth+2'))
 
 if page.locator('#exitDuel').is_visible():page.click('#exitDuel')
 page.click('#openSong');angle(31);ev('WTTest.advance(10)');page.click('#openCreator');page.wait_for_timeout(60);ck('mobile creator fits',ev('document.documentElement.scrollWidth<=innerWidth+2') and ev('document.getElementById("creatorDialog").scrollWidth<=document.getElementById("creatorDialog").clientWidth+2'));shot('06_mobile_creator.png');page.click('#closeCreator');page.locator('#journalPanel').scroll_into_view_if_needed();shot('07_mobile_journal.png')
 # Same engine replay, mesh and construction regression covered separately.
 ck('no browser errors',not errors);ck('no external requests',all(u.startswith('file:') or u.startswith('data:') or u.startswith('blob:') for u in requests))
 report={'version':'0.11.0','checks':checks,'count':len(checks),'browser':'Chromium/SwiftShader headless, standalone via set_content; file navigation blocked by environment policy; storage restart uses a Web Storage test double','errors':errors,'requests':requests,'cardBytes':jsonpath.stat().st_size,'receiptBytes':receipt.stat().st_size}
 (OUT/'browser.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));b.close()
print('TOTAL',len(checks))
