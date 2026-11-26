const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(__dirname+'/Browser.js','utf8');
const flush=()=>new Promise(r=>setImmediate(r));
class Element{constructor(tag){this.tag=tag;this.style={};this.children=[];this.attrs={};this.value='';}append(...x){this.children.push(...x);}add(x){this.children.push(x);}setAttribute(k,v){this.attrs[k]=v;}replaceChildren(){this.children=[];}remove(){this.removed=true;}blur(){}getBoundingClientRect(){return {left:parseFloat(this.style.left)||500,top:parseFloat(this.style.top)||142,width:252,height:400};}setPointerCapture(id){this.capture=id;}hasPointerCapture(id){return this.capture===id;}releasePointerCapture(){this.capture=null;}}
function harness(storage=new Map()){
 const elements=[],timers=new Map(),events={},requests=[];let clock=0;
 const native=id=>({path:[0,id],guid:'guid-'+id,signature:'sig-'+id,sourceKey:'source-A',externalId:'uid-'+id,name:'Element '+id,category:'Identity',property:'UniqueId',identifier:false});
 const server={online:true,doc:'doc-A',revision:'rev-A',binding:'binding-A',lease:null,leaseNo:0,selected:[native(1)],duplicates:false};
 const model={getData:()=>({urn:'acc-version-A'}),getUnitString:()=> 'm',getGlobalOffset:()=>({x:0,y:0,z:0}),getProperties:(id,ok)=>ok({externalId:'uid-'+id}),getExternalIdMapping:ok=>ok({'uid-1':1,'uid-2':2})};
 let vp={eye:[1,2,3],target:[4,5,6],up:[0,0,1],fieldOfView:50,isOrthographic:false},accSelection=[1];
 const viewer={navigation:{},container:{isConnected:true},model,getAllModels:()=>[model],getState:()=>({viewport:structuredClone(vp)}),restoreState:s=>{vp=structuredClone(s.viewport);return true;},getCutPlanes:()=>[],setCutPlanes(){},getAggregateSelection:()=>[{model,selectionSet:accSelection}],setAggregateSelection:groups=>{accSelection=groups.flatMap(g=>g.ids);}};
 const ctx={window:{NOP_VIEWER:viewer,innerWidth:1000,innerHeight:700,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},THREE:{Vector4:class{constructor(x,y,z,w){Object.assign(this,{x,y,z,w});}}}},document:{hidden:false,createElement:t=>{const e=new Element(t);elements.push(e);return e;},createTextNode:x=>x,body:new Element('body'),addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]},location:{origin:'https://acc.autodesk.com',pathname:'/docs/test',search:'?model=one'},Option:class{constructor(text,value){Object.assign(this,{text,value});}},setTimeout:(f,ms)=>{timers.set(++clock,{f,ms});return clock;},clearTimeout:id=>timers.delete(id),AbortSignal,structuredClone,alert:m=>{throw Error(m);}};
 ctx.window.addEventListener=(n,f)=>events[n]=f;ctx.window.removeEventListener=n=>delete events[n];
 ctx.fetch=async(url,opts)=>{requests.push({url,opts});if(!server.online)throw new TypeError('Failed to fetch');const path=new URL(url).pathname,port=new URL(url).port,body=opts.body?JSON.parse(opts.body):null;let value={ok:true},status=200;
  if(path==='/status')value={ready:port==='18762'||(server.duplicates&&port==='18763'),documentKey:server.doc,revision:server.revision,binding:server.binding,navisVersion:2027,name:'model',process:port==='18762'?1:2,selectionTransfer:true,sectionTransfer:true,liveSync:true,liveSectionToggle:true,orthographic:true,syncActive:!!server.lease};
  else if(path==='/sync/start'){server.lease='lease-'+(++server.leaseNo);value={id:server.lease};}
  else if(path==='/sync/stop'){if(body.id===server.lease)server.lease=null;}
  else if(path==='/sync/options'){server.lease='lease-'+(++server.leaseNo);value={id:server.lease};}
  else if(path==='/camera'){value={schema:'mht-acc-camera-1',eye:[1,2,3],target:[4,5,6],up:[0,0,1],orthographic:false,fov:50,section:{planes:[]}};}
  else if(path==='/selection/find'){value={items:body.items.map(q=>native(Number(q.externalId.split('-')[1]))),revision:server.revision};}
  else if(path==='/selection'){if(opts.method==='POST')server.selected=body.items;else value={items:server.selected,revision:server.revision};}
  return {ok:status===200,status,json:async()=>value};
 };
 vm.runInNewContext(code,ctx);
 const byText=t=>elements.find(e=>e.textContent===t),byId=id=>elements.find(e=>e.id===id);
 return {ctx,elements,server,model,viewer,events,timers,requests,native,byId,byText,storage,get selected(){return accSelection;},set selected(v){accSelection=v;},click:async t=>{await byText(t).onclick();await flush();},sync:async mode=>{const e=byId('mm-acc-sync');e.value=mode;await e.onchange();await flush();},tick:async()=>{const entry=timers.entries().next().value;assert(entry,'expected timer');timers.delete(entry[0]);await entry[1].f();await flush();}};
}
(async()=>{
 const storage=new Map(),h=harness(storage);await flush();
 const pin=h.elements.find(e=>e.className==='mht-pin');pin.onclick();const handle=h.elements.find(e=>e.title==='Drag to move'),event=(x,y)=>({button:0,pointerId:1,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});handle.onpointerdown(event(510,152));handle.onpointermove(event(210,110));handle.onpointerup(event(210,110));
 const section=h.elements.find(e=>e.type==='checkbox');section.checked=false;await section.onchange();await h.click('Remember model link');
 await h.click('Link selected pair');h.server.selected=[h.native(2)];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[2]);
 h.selected=[2];await h.click('Selection ACC → Navis');assert.strictEqual(h.server.selected[0].guid,'guid-2');
 h.server.selected=[{...h.native(3),sourceKey:'unlinked'}];h.selected=[2];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[2],'unmapped selection must not clear destination');
 h.server.selected=[];await h.click('Selection Navis → ACC');assert.deepStrictEqual(h.selected,[],'empty source clears selection');
 h.ctx.window.__mmAccViewLink.remove();await flush();
 const restored=harness(storage);await flush();assert.strictEqual(restored.byId('mm-acc-view-link').className,'mht-pinned');assert.strictEqual(restored.byId('mm-acc-view-link').style.left,'200px');assert.strictEqual(restored.elements.find(e=>e.type==='checkbox').checked,false);assert.strictEqual(restored.byId('mm-acc-session').value,'0');assert.strictEqual(restored.byId('mm-acc-sync').value,'off','saved preference must not auto-start on reopen');
 // A delayed selection result must not overwrite the new controller's selection.
 restored.byId('mm-acc-selection').checked=true;restored.byId('mm-acc-selection').onchange();restored.server.selected=[restored.native(2)];let releaseMap;restored.model.getExternalIdMapping=done=>{releaseMap=()=>done({'uid-1':1,'uid-2':2});};
 await restored.sync('navis');const delayedSelection=restored.tick();await flush();await restored.sync('acc');restored.selected=[1];releaseMap();await delayedSelection;assert.deepStrictEqual(restored.selected,[1],'late selection must not overwrite a switched controller');await restored.sync('off');restored.byId('mm-acc-selection').checked=false;restored.byId('mm-acc-selection').onchange();
 restored.byId('mm-acc-auto-resume').checked=true;restored.byId('mm-acc-auto-resume').onchange();await restored.sync('navis');restored.server.online=false;await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'off');restored.server.online=true;restored.server.lease=null;restored.server.binding='binding-restarted';await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'navis','same revision should resume when opted in');
 restored.ctx.document.hidden=true;restored.events.visibilitychange();await flush();assert.strictEqual(restored.timers.size,0);restored.ctx.document.hidden=false;restored.events.visibilitychange();await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'navis');
 restored.server.online=false;await restored.tick();restored.server.online=true;restored.server.lease=null;restored.server.revision='new-revision';await restored.tick();assert.strictEqual(restored.byId('mm-acc-sync').value,'off','changed revision must not resume');
 await restored.sync('off');assert.strictEqual(restored.timers.size,0,'Stop cancels reconnect');restored.ctx.window.__mmAccViewLink.remove();await flush();
 const wrong=harness(storage);wrong.server.doc='another-model';await flush();assert.strictEqual(wrong.byId('mm-acc-session').value,'','saved model missing must not choose a lone unrelated session');wrong.ctx.window.__mmAccViewLink.remove();await flush();
 const duplicate=harness(storage);duplicate.server.duplicates=true;await flush();assert.strictEqual(duplicate.byId('mm-acc-session').value,'','ambiguous sessions require explicit choice');duplicate.ctx.window.__mmAccViewLink.remove();await flush();
 const denied=harness();denied.ctx.window.localStorage.setItem=()=>{throw Error('storage blocked');};await flush();await denied.click('Remember model link');denied.ctx.window.__mmAccViewLink.remove();await flush();
 console.log('PASS: preferences/position/pin restore; saved model matching; stale and ambiguous model rejection; selection pair/shared-ID transfer both ways; unresolved selection atomicity; clear selection; reconnect and optional resume; tab pause/resume; explicit stop cancellation; storage denial.');
})().catch(e=>{console.error(e);process.exit(1);});
