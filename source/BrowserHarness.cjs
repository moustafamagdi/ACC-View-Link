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
  else if(path==='/selection/find'){value={items:body.items.map(q=>native(Number(q.identities[0].match(/\d+$/)[0]))),revision:server.revision};}
  else if(path==='/selection'){if(opts.method==='POST')server.selected=body.items;else value={items:server.selected,revision:server.revision};}
  return {ok:status===200,status,json:async()=>value};
 };
 vm.runInNewContext(code,ctx);
 const byText=t=>elements.find(e=>e.textContent===t),byId=id=>elements.find(e=>e.id===id);
 return {ctx,elements,server,model,viewer,events,timers,requests,native,byId,byText,storage,get selected(){return accSelection;},set selected(v){accSelection=v;},click:async t=>{if(/^(Selection )?(Navis → ACC|ACC → Navis)$/.test(t)){await byId('mm-mode-manual').onclick();await byId('mm-direction-'+(t.includes('Navis → ACC')?'navis':'acc')).onclick();await byId('mm-content-'+(t.startsWith('Selection ')?'selection':'view')).onclick();await byId('mm-acc-transfer').onclick();}else await byText(t).onclick();await flush();},sync:async mode=>{const e=byId('mm-acc-sync');e.value=mode;await e.onchange();await flush();},tick:async()=>{const entry=timers.entries().next().value;assert(entry,'expected timer');timers.delete(entry[0]);await entry[1].f();await flush();}};
}

module.exports={harness,flush};
