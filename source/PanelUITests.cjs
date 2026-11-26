const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{const page=await browser.newPage({viewport:{width:1100,height:720}});const errors=[];page.on('pageerror',e=>errors.push(e.message));let lease=null;
 await page.route('https://acc.autodesk.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#e4ebef;font:15px Segoe UI;color:#637d8b}h2{margin:32px;font-weight:400}.grid{position:absolute;inset:100px 30px;background:repeating-linear-gradient(0deg,transparent 0 49px,#adbfca66 50px),repeating-linear-gradient(90deg,transparent 0 79px,#adbfca66 80px);transform:skewY(-6deg)}</style></head><body><h2>ACC View Link · UI verification fixture</h2><div class="grid"></div></body></html>'}));
 await page.route('http://localhost:*/**',async r=>{const u=new URL(r.request().url()),p=u.pathname,body=r.request().postDataJSON();let value={ok:true};if(p==='/status')value={ready:u.port==='18762',binding:'fixture',documentKey:'fixture',revision:'r1',process:1,name:'Sample_Coordination.nwf',navisVersion:2027,liveSync:true,liveSectionToggle:true,sectionTransfer:true,orthographic:true,selectionTransfer:true,automaticSelection:true};if(p==='/sync/start'){lease='test';value={id:lease}}if(p==='/sync/stop')lease=null;if(p==='/sync/options')value={id:'test'};if(p==='/selection')value={items:[],revision:'r1'};if(p==='/camera')value={schema:'mht-acc-camera-1',eye:[1,2,3],target:[4,5,6],up:[0,0,1],fov:50,section:{planes:[]}};await r.fulfill({json:value});});
 await page.goto('https://acc.autodesk.com/docs/test');
 await page.evaluate(()=>{const model={getData:()=>({urn:'fixture'}),getUnitString:()=> 'm',getGlobalOffset:()=>({x:0,y:0,z:0})};window.NOP_VIEWER={container:document.body,model,navigation:{},getAllModels:()=>[model],getState:()=>({viewport:{eye:[1,2,3],target:[4,5,6],up:[0,0,1],fieldOfView:50,isOrthographic:false}}),getCutPlanes:()=>[],getAggregateSelection:()=>[],setAggregateSelection(){}};});
 await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'Browser.js'),'utf8')});
 const root=page.locator('#mm-acc-view-link'),body=root.locator('.mht-body'),pin=root.locator('.mht-pin');
 await page.waitForFunction(()=>document.querySelector('#mm-acc-session').value==='0');
 assert(!(await body.isVisible()));assert.strictEqual(Math.round((await root.boundingBox()).width),204);
 const bg=await root.evaluate(e=>getComputedStyle(e).backgroundColor);assert(bg.includes('0.52'));
 await root.hover();await body.waitFor({state:'visible'});assert.strictEqual(Math.round((await root.boundingBox()).width),256);
 await page.waitForTimeout(220);await page.screenshot({path:path.join(__dirname,'../tests-runtime/UI-1.6.0-expanded.png')});
 await pin.click();await page.mouse.move(20,20);assert(await body.isVisible(),'Pin must retain expanded panel');
 await page.locator('#mm-mode-live').click();assert(await page.locator('#mm-acc-transfer').isVisible());assert(!(await page.getByRole('button',{name:'Stop sync',exact:true}).isVisible()));
 await page.locator('#mm-content-selection').click();assert(!(await page.locator('#mm-acc-section').isVisible()));
 await page.locator('#mm-acc-transfer').click();await page.getByRole('button',{name:'Stop sync',exact:true}).waitFor({state:'visible'});await page.getByRole('button',{name:'Stop sync',exact:true}).click();
 await page.locator('#mm-content-both').click();await page.locator('#mm-mode-manual').click();await page.getByRole('button',{name:'Connection settings',exact:true}).click();await page.getByRole('button',{name:'Refresh sessions',exact:true}).waitFor({state:'visible'});
 await pin.click();await page.mouse.move(20,20);await body.waitFor({state:'hidden'});await page.waitForTimeout(220);await page.screenshot({path:path.join(__dirname,'../tests-runtime/UI-1.6.0-collapsed.png')});
 await root.hover();await pin.click();await page.setViewportSize({width:320,height:480});await page.waitForFunction(()=>{const b=document.querySelector('#mm-acc-view-link').getBoundingClientRect();return b.right<=innerWidth&&b.bottom<=innerHeight;});const box=await root.boundingBox();assert(box.x>=0&&box.x+box.width<=320&&box.y>=0&&box.y+box.height<=480,'Panel must fit small viewport');
 assert.deepStrictEqual(errors,[]);console.log('PASS: real Edge DOM/CSS: hover expansion, 204px translucent collapse, 256px open, Pin/unpin, focus release on leave, settings, Live Start/Stop, selection-only visibility, small viewport bounds.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

