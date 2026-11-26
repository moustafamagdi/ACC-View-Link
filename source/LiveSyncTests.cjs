const vm=require('vm'),fs=require('fs'),assert=require('assert');
class Element{constructor(t){this.tag=t;this.style={};this.children=[];}append(...x){this.children.push(...x);}add(x){this.children.push(x);}setAttribute(){}replaceChildren(){this.children=[];}remove(){}}
async function run(){
 const elements=[],timers=new Map(),events={},requests=[];let timerId=0,lease=null,leaseSeq=0,hold=null,release=null,fail=false;
 let vp={eye:[1,2,3],target:[4,5,6],up:[0,0,1],fieldOfView:50,isOrthographic:false},nav={schema:'mht-acc-camera-1',eye:[10,20,30],target:[40,50,60],up:[0,0,1],fov:60,orthographic:false,height:0},restores=0;
 const model={getUnitString:()=> 'm',getGlobalOffset:()=>({x:0,y:0,z:0})};
 const viewer={container:{isConnected:true},model,navigation:{},getAllModels:()=>[model],getState:()=>({viewport:structuredClone(vp)}),restoreState:s=>{vp=structuredClone(s.viewport);restores++;return true;},getCutPlanes:()=>[],setCutPlanes(){}};
 const ctx={document:{hidden:false,createElement:t=>{const e=new Element(t);elements.push(e);return e;},createTextNode:x=>x,body:new Element('body'),addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]},window:{NOP_VIEWER:viewer,THREE:{Vector4:class{constructor(x,y,z,w){Object.assign(this,{x,y,z,w});}}},addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]},location:{origin:'https://acc.autodesk.com',pathname:'/docs/model',search:'a'},Option:class{constructor(text,value){Object.assign(this,{text,value});}},AbortSignal,structuredClone,setTimeout:f=>{timers.set(++timerId,f);return timerId;},clearTimeout:id=>timers.delete(id),alert:m=>{throw Error(m);}};
 ctx.fetch=async(url,opts)=>{const path=new URL(url).pathname;requests.push({path,opts});if(path==='/status')return {ok:true,json:async()=>({ready:url.includes(':18762'),binding:'b',name:'test',orthographic:true,liveSync:true,sectionTransfer:true,liveSectionToggle:true})};
  if(fail)throw Error('network failed');let value={ok:true};const body=opts.body?JSON.parse(opts.body):null;
  if(path==='/sync/start'){assert(!lease,'overlapping owners');lease=String(++leaseSeq);value={id:lease};}
  if(path==='/sync/options'){assert.strictEqual(body.id,lease);lease=String(++leaseSeq);value={id:lease};}
  if(path==='/sync/stop'){if(body.id===lease)lease=null;}
  if(path==='/camera'){
   if(opts.headers['X-MHT-Sync'])assert.strictEqual(opts.headers['X-MHT-Sync'],lease);
   if(opts.method==='GET'){value=structuredClone(nav);if(elements.find(e=>e.type==='checkbox').checked)value.section={planes:[]};else delete value.section;if(hold){hold=false;await new Promise(r=>release=r);}}
   else nav=structuredClone(body);
  }
  return {ok:true,json:async()=>value};
 };
 vm.runInNewContext(fs.readFileSync(__dirname+'/Browser.js','utf8'),ctx);await new Promise(r=>setImmediate(r));
 const select=elements.find(e=>e.id==='mm-acc-sync');const set=async mode=>{select.value=mode;await select.onchange();};
 const tick=async()=>{const next=timers.entries().next().value;assert(next,'expected scheduled tick');timers.delete(next[0]);await next[1]();};
 await set('navis');await tick();assert.deepStrictEqual(vp.eye,nav.eye);const n=restores;await tick();assert.strictEqual(restores,n,'stationary source must not reset viewer');
 const checkbox=elements.find(e=>e.type==='checkbox');assert(!checkbox.disabled);const starts=requests.filter(r=>r.path==='/sync/start').length;
 checkbox.checked=false;await checkbox.onchange();await tick();assert.strictEqual(select.value,'navis');assert.strictEqual(requests.filter(r=>r.path==='/sync/start').length,starts);
 checkbox.checked=true;await checkbox.onchange();await tick();assert.strictEqual(select.value,'navis');
 hold=true;nav.eye[0]+=2;const togglePending=tick();await new Promise(r=>setImmediate(r));const beforeToggle=vp.eye.slice();checkbox.checked=false;await checkbox.onchange();release();await togglePending;assert.deepStrictEqual(vp.eye,beforeToggle,'late section response applied after toggle');await tick();assert.strictEqual(select.value,'navis');checkbox.checked=true;await checkbox.onchange();
 const baseline=vp.eye.slice();nav.eye[0]+=3;await tick();assert.strictEqual(vp.eye[0],nav.eye[0]);
 hold=true;const pending=tick();await new Promise(r=>setImmediate(r));const before=vp.eye.slice();await set('acc');vp.eye[0]=700;release();await pending;assert.strictEqual(vp.eye[0],700,'stale GET overwrote new controller');
 await tick();assert.strictEqual(nav.eye[0],700);await set('off');assert.strictEqual(lease,null);assert.strictEqual(timers.size,0);
 await set('navis');ctx.document.hidden=true;events.visibilitychange();await new Promise(r=>setImmediate(r));assert.strictEqual(lease,null);assert.strictEqual(select.value,'off');ctx.document.hidden=false;
 await set('acc');ctx.location.search='other';await tick();assert.strictEqual(lease,null);ctx.location.search='a';
 await set('navis');fail=true;await tick();assert.strictEqual(select.value,'off');fail=false;lease=null;
 await set('acc');ctx.window.__mmAccViewLink.remove();await new Promise(r=>setImmediate(r));assert.strictEqual(lease,null);assert.strictEqual(timers.size,0);
 console.log('PASS: live section toggle without restarting, delayed-response rejection during toggle, both live directions, stationary suppression, controller switch with delayed response, stop, hidden-tab stop, document-change stop, network failure and close cleanup.');
}
run().catch(e=>{console.error(e);process.exit(1);});
