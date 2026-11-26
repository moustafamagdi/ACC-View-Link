const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(__dirname+'/Browser.js','utf8');
const flush=()=>new Promise(r=>setImmediate(r));
class Element{constructor(tag){this.tag=tag;this.style={};this.children=[];this.attrs={};this.value='';}append(...x){this.children.push(...x);}add(x){this.children.push(x);}setAttribute(k,v){this.attrs[k]=v;}replaceChildren(){this.children=[];}remove(){this.removed=true;}blur(){}getBoundingClientRect(){return {left:parseFloat(this.style.left)||500,top:parseFloat(this.style.top)||142,width:252,height:400};}setPointerCapture(id){this.capture=id;}hasPointerCapture(id){return this.capture===id;}releasePointerCapture(){this.capture=null;}}
function harness(storage=new Map(),selectionField='selection',duplicateIdentity=false){
 const elements=[],timers=new Map(),events={},requests=[];let clock=0;
 const native=id=>({path:[0,id],guid:'guid-'+id,signature:'sig-'+id,sourceKey:'source-A',externalId:'uid-'+id,identities:['ifc:'+'a'.repeat(20)+id],name:'Element '+id,category:'Identity',property:'UniqueId',identifier:false});
 const server={online:true,doc:'doc-A',revision:'rev-A',binding:'binding-A',lease:null,leaseNo:0,selected:[native(1)],duplicates:false};
 const model={getData:()=>({urn:'acc-version-A'}),getUnitString:()=> 'm',getGlobalOffset:()=>({x:0,y:0,z:0}),getProperties:(id,ok)=>ok({externalId:'uid-'+id,properties:[{displayName:'IfcGUID',displayValue:'a'.repeat(20)+id}]}),getBulkProperties:(ids,opts,ok)=>ok(ids.map(dbId=>({dbId,properties:[{displayName:'IfcGUID',displayValue:'a'.repeat(20)+dbId}]}))),getExternalIdMapping:ok=>ok({'uid-1':1,'uid-2':2})};
 const otherModel={...model,getData:()=>({urn:'acc-version-B'})};
 let vp={eye:[1,2,3],target:[4,5,6],up:[0,0,1],fieldOfView:50,isOrthographic:false},accSelection=[1];
 const viewer={navigation:{},container:{isConnected:true},model,getAllModels:()=>duplicateIdentity?[model,otherModel]:[model],getState:()=>({viewport:structuredClone(vp)}),restoreState:s=>{vp=structuredClone(s.viewport);return true;},getCutPlanes:()=>[],setCutPlanes(){},getAggregateSelection:()=>[{model,[selectionField]:accSelection}],setAggregateSelection:groups=>{accSelection=groups.flatMap(g=>g.ids);}};
 const ctx={window:{NOP_VIEWER:viewer,innerWidth:1000,innerHeight:700,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},THREE:{Vector4:class{constructor(x,y,z,w){Object.assign(this,{x,y,z,w});}}}},document:{hidden:false,createElement:t=>{const e=new Element(t);elements.push(e);return e;},createTextNode:x=>x,body:new Element('body'),addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]},location:{origin:'https://acc.autodesk.com',pathname:'/docs/test',search:'?model=one'},Option:class{constructor(text,value){Object.assign(this,{text,value});}},setTimeout:(f,ms)=>{timers.set(++clock,{f,ms});return clock;},clearTimeout:id=>timers.delete(id),AbortSignal,structuredClone,alert:m=>{throw Error(m);}};
 ctx.window.addEventListener=(n,f)=>events[n]=f;ctx.window.removeEventListener=n=>delete events[n];
 ctx.fetch=async(url,opts)=>{requests.push({url,opts});if(!server.online)throw new TypeError('Failed to fetch');const path=new URL(url).pathname,port=new URL(url).port,body=opts.body?JSON.parse(opts.body):null;let value={ok:true},status=200;
  if(path==='/status')value={ready:port==='18762'||(server.duplicates&&port==='18763'),documentKey:server.doc,revision:server.revision,binding:server.binding,navisVersion:2027,name:'model',process:port==='18762'?1:2,selectionTransfer:true,automaticSelection:true,sectionTransfer:true,liveSync:true,liveSectionToggle:true,orthographic:true,syncActive:!!server.lease};
  else if(path==='/sync/start'){server.lease='lease-'+(++server.leaseNo);value={id:server.lease};}
  else if(path==='/sync/stop'){if(body.id===server.lease)server.lease=null;}
  else if(path==='/sync/heartbeat'){if(body.id!==server.lease){status=409;value={error:'Sync ownership changed.'};}}
  else if(path==='/sync/options'){server.lease='lease-'+(++server.leaseNo);value={id:server.lease};}
  else if(path==='/camera'){value={schema:'mht-acc-camera-1',eye:[1,2,3],target:[4,5,6],up:[0,0,1],orthographic:false,fov:50,section:{planes:[]}};}
  else if(path==='/selection/find'&&server.lookupError){status=400;value={error:server.lookupError};}
  else if(path==='/selection/find'){value={items:body.items.map(q=>native(Number(q.identities[0].slice(-1)))),revision:server.revision};}
  else if(path==='/selection'){if(opts.method==='POST')server.selected=body.items;else value={items:server.selected,revision:server.revision};}
  return {ok:status===200,status,json:async()=>value};
 };
 vm.runInNewContext(code,ctx);
 const byText=t=>elements.find(e=>e.textContent===t),byId=id=>elements.find(e=>e.id===id);
 return {ctx,elements,server,model,viewer,events,timers,requests,native,byId,byText,storage,get selected(){return accSelection;},set selected(v){accSelection=v;},click:async t=>{if(/^(Selection )?(Navis → ACC|ACC → Navis)$/.test(t)){await byId('mm-mode-manual').onclick();await byId('mm-direction-'+(t.includes('Navis → ACC')?'navis':'acc')).onclick();await byId('mm-content-'+(t.startsWith('Selection ')?'selection':'view')).onclick();await byId('mm-acc-transfer').onclick();}else await byText(t).onclick();await flush();},sync:async mode=>{const e=byId('mm-acc-sync');e.value=mode;await e.onchange();await flush();},tick:async()=>{const entry=timers.entries().next().value;assert(entry,'expected timer');timers.delete(entry[0]);await entry[1].f();await flush();}};
}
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
