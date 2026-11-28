const assert=require('assert');const {harness,flush}=require('./BrowserHarness.cjs');
(async()=>{
 // Redesigned visible controls: selection-only must never transfer camera, even in live mode.
 const ui=harness();await flush();assert(!ui.byText('Undo ACC view'));assert(!ui.byText('Undo Navis view'));
 await ui.byId('mm-content-selection').onclick();await ui.byId('mm-direction-acc').onclick();
 const cameraCount=()=>ui.requests.filter(r=>r.url.includes('/camera')).length;
 const beforeManual=cameraCount();await ui.byId('mm-acc-transfer').onclick();assert.strictEqual(cameraCount(),beforeManual);
 await ui.byId('mm-mode-live').onclick();assert.strictEqual(ui.byId('mm-acc-sync').value,'off','selecting Live must wait for Start');
 await ui.byId('mm-acc-transfer').onclick();await ui.tick();assert.strictEqual(cameraCount(),beforeManual,'selection-only live must not move camera or section');assert(ui.requests.some(r=>r.url.endsWith('/sync/heartbeat')));
 await ui.byId('mm-content-both').onclick();await ui.tick();assert(cameraCount()>beforeManual,'Both must resume camera transfer');
 await ui.byId('mm-direction-navis').onclick();assert.strictEqual(ui.byId('mm-acc-sync').value,'navis');
 await ui.byId('mm-mode-manual').onclick();assert.strictEqual(ui.byId('mm-acc-sync').value,'off');assert.strictEqual(ui.byId('mm-acc-transfer').textContent,'Transfer →');assert(ui.byText('Stop sync').hidden);
 ui.ctx.window.__mmAccViewLink.remove();await flush();
 // Real ACC returns `selection`; retain compatibility with the legacy fixture shape.
 for(const field of ['selection','selectionSet']){
  const x=harness(new Map(),field);await flush();
  x.server.selected=[];await x.click('Selection ACC → Navis');assert.strictEqual(x.server.selected.length,1,field+': nonempty ACC must not clear Navis');
  x.selected=[];await x.click('Selection Navis → ACC');assert.deepStrictEqual(x.selected,[1],field+': forward apply/verification must agree');
  x.selected=[2];const apply=x.viewer.setAggregateSelection;let calls=0;
  x.viewer.setAggregateSelection=groups=>{if(++calls===1)x.selected=[];else apply(groups);};
  await x.click('Selection Navis → ACC');assert.strictEqual(calls,2);assert.deepStrictEqual(x.selected,[2],field+': failed apply must restore original selection');x.viewer.setAggregateSelection=apply;
  const read=x.viewer.getAggregateSelection;
  for(const malformed of [null,[{model:x.model}],[{model:x.model,selection:'bad'}]]){
   x.viewer.getAggregateSelection=()=>malformed;x.server.selected=[x.native(2)];const count=x.requests.filter(r=>r.url.endsWith('/selection')&&r.opts.method==='POST').length;
   await x.click('Selection ACC → Navis');assert.strictEqual(x.server.selected[0].guid,'guid-2');assert.strictEqual(x.requests.filter(r=>r.url.endsWith('/selection')&&r.opts.method==='POST').length,count,'unsupported data must never POST an empty selection');
  }
  x.viewer.getAggregateSelection=read;x.selected=[];await x.click('Selection ACC → Navis');assert.strictEqual(x.server.selected.length,0,'genuinely empty ACC still clears Navis');
  x.ctx.window.__mmAccViewLink.remove();await flush();
 }
 const ambiguous=harness(new Map(),'selection',true);await flush();ambiguous.selected=[2];await ambiguous.click('Selection Navis → ACC');assert.deepStrictEqual(ambiguous.selected,[2],'same IFC GUID in two models must not guess or clear selection');ambiguous.ctx.window.__mmAccViewLink.remove();await flush();
 const free=harness(new Map([['mm-acc-view-link-v2',JSON.stringify({links:{old:{documentKey:'unrelated'}}})]]));await flush();assert(!free.byText('Remember model link'));assert(!free.byText('Link selected pair'));assert.strictEqual(free.byId('mm-acc-session').value,'0');free.server.selected=[free.native(2)];await free.click('Selection Navis → ACC');assert.deepStrictEqual(free.selected,[2],'no view links or explicit pairs needed');free.selected=[1,2];await free.click('Selection ACC → Navis');assert.strictEqual(free.server.selected.length,2);free.ctx.window.__mmAccViewLink.remove();await flush();
 for(const direction of ['navis','acc']){
  const x=harness();await flush();x.byId('mm-acc-selection').checked=true;x.byId('mm-acc-selection').onchange();x.selected=[1];x.server.selected=[x.native(3)];if(direction==='acc')x.server.lookupError='Element has no matching IFC GUID or UniqueId in this Navisworks session.';
  await x.sync(direction);await x.tick();assert.strictEqual(x.byId('mm-acc-sync').value,direction,'matching failure must not stop camera sync');assert(x.server.lease);assert.deepStrictEqual(x.selected,[1],'unmatched selection must not clear ACC');
  const cameraBefore=x.requests.filter(r=>r.url.includes('/camera')).length,lookupBefore=x.requests.filter(r=>r.url.includes('/selection/find')).length;await x.tick();assert(x.requests.filter(r=>r.url.includes('/camera')).length>cameraBefore,'camera polling must continue after selection warning');assert.strictEqual(x.requests.filter(r=>r.url.includes('/selection/find')).length,lookupBefore,'same failed selection must not be searched repeatedly');
  x.server.lookupError=null;if(direction==='navis')x.server.selected=[x.native(2)];else x.selected=[2];await x.tick();assert.strictEqual(x.byId('mm-acc-sync').value,direction);if(direction==='navis')assert.deepStrictEqual(x.selected,[2]);else assert.strictEqual(x.server.selected[0].guid,'guid-2');
  x.server.online=false;await x.tick();assert.strictEqual(x.byId('mm-acc-sync').value,'off','network failure must still stop sync');x.ctx.window.__mmAccViewLink.remove();await flush();
 }
 const own=harness();await flush();const bulk=own.model.getBulkProperties;own.model.getBulkProperties=(ids,opts,ok)=>bulk(ids,opts,ps=>ok(ps.map(p=>({...p,properties:[...p.properties,{displayName:'IfcGUID',displayCategory:'Type Identity',displayValue:'a'.repeat(20)+'2'}]}))));own.selected=[];await own.click('Selection Navis → ACC');assert.deepStrictEqual(own.selected,[1],'type identity must not create false duplicate matches');own.ctx.window.__mmAccViewLink.remove();await flush();
 const storage=new Map(),h=harness(storage);await flush();
 const pin=h.elements.find(e=>e.className==='mht-pin');pin.onclick();const handle=h.elements.find(e=>e.title==='Drag to move'),event=(x,y)=>({button:0,pointerId:1,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});handle.onpointerdown(event(510,152));handle.onpointermove(event(210,110));handle.onpointerup(event(210,110));
 const section=h.elements.find(e=>e.type==='checkbox');section.checked=false;await section.onchange();
 h.server.selected=[h.native(2)];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[2]);
 h.selected=[2];await h.click('Selection ACC → Navis');assert.strictEqual(h.server.selected[0].guid,'guid-2');
 h.server.selected=[h.native(3)];h.selected=[2];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[2],'unmapped selection must not clear destination');
 h.server.selected=[];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[],'empty source clears selection');
 h.ctx.window.__mmAccViewLink.remove();await flush();
 const restored=harness(storage);await flush();assert.strictEqual(restored.byId('mm-acc-view-link').className,'mht-pinned');assert.strictEqual(restored.byId('mm-acc-view-link').style.left,'200px');assert.strictEqual(restored.elements.find(e=>e.type==='checkbox').checked,false);assert.strictEqual(restored.byId('mm-acc-session').value,'0');assert.strictEqual(restored.byId('mm-acc-sync').value,'off','saved preference must not auto-start on reopen');
 // A delayed selection result must not overwrite the new controller's selection.
 restored.byId('mm-acc-selection').checked=true;restored.byId('mm-acc-selection').onchange();restored.server.selected=[restored.native(2)];let releaseMap;restored.model.getExternalIdMapping=done=>{releaseMap=()=>done({'uid-1':1,'uid-2':2});};
 await restored.sync('navis');const delayedSelection=restored.tick();await flush();await restored.tick();assert(restored.requests.some(r=>r.url.endsWith('/sync/heartbeat')),'pending identity lookup must keep its owner alive');await restored.sync('acc');restored.selected=[1];releaseMap();await delayedSelection;assert.deepStrictEqual(restored.selected,[1],'late selection must not overwrite a switched controller');await restored.sync('off');restored.byId('mm-acc-selection').checked=false;restored.byId('mm-acc-selection').onchange();
 restored.byId('mm-acc-auto-resume').checked=true;restored.byId('mm-acc-auto-resume').onchange();await restored.sync('navis');restored.server.online=false;await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'off');restored.server.online=true;restored.server.lease=null;restored.server.binding='binding-restarted';await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'navis','same revision should resume when opted in');
 restored.ctx.document.hidden=true;restored.events.visibilitychange();await flush();assert.strictEqual(restored.timers.size,0);restored.ctx.document.hidden=false;restored.events.visibilitychange();await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'navis');
 restored.server.online=false;await restored.tick();restored.server.online=true;restored.server.lease=null;restored.server.revision='new-revision';await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'off','changed revision must not resume');
 await restored.sync('off');assert.strictEqual(restored.timers.size,0,'Stop cancels reconnect');restored.ctx.window.__mmAccViewLink.remove();await flush();
 const wrong=harness(storage);wrong.server.doc='another-model';await flush();assert.strictEqual(wrong.byId('mm-acc-session').value,'0','a different sole session can be chosen without saved view links');wrong.ctx.window.__mmAccViewLink.remove();await flush();
 const duplicate=harness(storage);duplicate.server.duplicates=true;await flush();assert.strictEqual(duplicate.byId('mm-acc-session').value,'','ambiguous sessions require explicit choice');duplicate.ctx.window.__mmAccViewLink.remove();await flush();
 const denied=harness();denied.ctx.window.localStorage.setItem=()=>{throw Error('storage blocked');};await flush();denied.ctx.window.__mmAccViewLink.remove();await flush();
 console.log('PASS: preferences/position/pin restore; free session selection; stale and ambiguous model rejection; automatic IFC identity transfer both ways without Remember; unresolved selection atomicity; clear selection; reconnect and optional resume; tab pause/resume; explicit stop cancellation; storage denial.');
})().catch(e=>{console.error(e);process.exit(1);});
