const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(__dirname+'/Browser.js','utf8');
class Element{constructor(tag){this.tag=tag;this.children=[];this.style={};this.value='';this.checked=false;}append(...x){this.children.push(...x);}setAttribute(){}replaceChildren(){this.children=[];}add(x){this.children.push(x);}remove(){this.removed=true;}}
const near=(a,b)=>assert(Math.max(...a.map((x,i)=>Math.abs(x-b[i])))<1e-7,JSON.stringify([a,b]));
async function run(docs,scale,unit){
 const elements=[],o=[2441138,9075929,1932],model={getGlobalOffset:()=>({x:o[0],y:o[1],z:o[2]}),getUnitString:()=>unit};
 let viewport={eye:[20,30,40],target:[25,35,45],up:[0,0,1],fieldOfView:55,isOrthographic:false},cuts=[{x:1,y:0,z:0,w:-15}],posted,fail=false;
 const viewer={container:{isConnected:true},navigation:{},model,getAllModels:()=>[model],getState:()=>({viewport:structuredClone(viewport)}),getCutPlanes:()=>cuts,setCutPlanes:p=>{if(fail){fail=false;throw Error('cut failed');}cuts=p;},restoreState:s=>{viewport=structuredClone(s.viewport);return true;}};
 const packet={schema:'mht-acc-camera-1',eye:o.map((x,i)=>(x+50+i)*scale),target:o.map((x,i)=>(x+60+i)*scale),up:[0,0,1],orthographic:false,fov:60,section:{planes:[[1,0,0,-(o[0]+18)*scale]]}};
 const context={document:{createElement:t=>{const e=new Element(t);elements.push(e);return e;},createTextNode:x=>x,body:new Element('body')},window:docs?{NOP_VIEWER:viewer}:{viewerDirectAccess:{viewer}},location:{origin:'https://acc.autodesk.com',pathname:docs?'/docs/files/projects/test':'/model/viewer/projects/test',search:'?entityId=a'},alert:m=>{throw Error(m);},Option:class extends Element{constructor(t,v){super('option');this.textContent=t;this.value=v;}},AbortSignal,structuredClone,console,setTimeout,clearTimeout};
 context.window.THREE={Vector4:class{constructor(x,y,z,w){Object.assign(this,{x,y,z,w});}}};
 context.fetch=async(url,options)=>{if(url.includes('/status')){if(!url.includes(':18762'))throw Error('No session');return {ok:true,json:async()=>({ready:true,binding:'b',name:'model',sectionTransfer:true,orthographic:true,liveSync:true})};}if(options.method==='POST'){posted=JSON.parse(options.body);return {ok:true,json:async()=>({ok:true})};}const p=structuredClone(packet);if(!url.includes('includeSection'))delete p.section;return {ok:true,json:async()=>p};};
 vm.runInNewContext(code,context);await new Promise(r=>setImmediate(r));
 // Exercise floating controls without changing the camera or starting live sync.
 const root=elements.find(e=>e.id==='mm-acc-view-link'),pin=elements.find(e=>e.className==='mht-pin'),handle=elements.find(e=>e.title==='Drag to move');
 context.window.innerWidth=1000;context.window.innerHeight=700;
 root.getBoundingClientRect=()=>({left:parseFloat(root.style.left)||700,top:parseFloat(root.style.top)||142,width:252,height:400});
 pin.blur=()=>{};let capture=null;handle.setPointerCapture=id=>capture=id;handle.hasPointerCapture=id=>capture===id;handle.releasePointerCapture=()=>capture=null;
 pin.onclick();assert(root.className==='mht-pinned');pin.onclick();assert(root.className==='');
 const evt=(x,y)=>({button:0,pointerId:7,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
 handle.onpointerdown(evt(710,152));handle.onpointermove(evt(2000,2000));assert(root.style.left==='740px'&&root.style.top==='292px');
 handle.onpointercancel(evt(2000,2000));assert(root.className===''&&capture===null);
 pin.onclick();handle.onpointerdown(evt(750,302));handle.onpointermove(evt(-100,-100));handle.onpointerup(evt(-100,-100));assert(root.style.left==='8px'&&root.style.top==='8px'&&root.className==='mht-pinned');pin.onclick();
 const click=async name=>{await elements.find(e=>e.id==='mm-mode-manual').onclick();await elements.find(e=>e.id==='mm-direction-'+(name==='Navis → ACC'?'navis':'acc')).onclick();await elements.find(e=>e.id==='mm-content-view').onclick();await elements.find(e=>e.id==='mm-acc-transfer').onclick();};const checkbox=elements.find(e=>e.type==='checkbox'),status=elements.find(e=>e.tag==='div'&&e.style.cssText?.includes('overflow-wrap'));
 checkbox.checked=false;await click('ACC → Navis');near(posted.eye,[20,30,40].map((x,i)=>(x+o[i])*scale));assert(!posted.section);
 checkbox.checked=true;await click('ACC → Navis');near(posted.section.planes[0],[1,0,0,(-15-o[0])*scale]);
 const old=structuredClone(viewport),oldCuts=structuredClone(cuts);await click('Navis → ACC');near(viewport.eye,[50,51,52]);near([cuts[0].x,cuts[0].y,cuts[0].z,cuts[0].w],[1,0,0,-18]);
 viewport=structuredClone(old);cuts=structuredClone(oldCuts);
 fail=true;await click('Navis → ACC');assert(status.textContent==='cut failed');near(viewport.eye,old.eye);near([cuts[0].w],[oldCuts[0].w]);
 checkbox.checked=false;await click('Navis → ACC');near([cuts[0].w],[oldCuts[0].w]);cuts=[{x:0,y:1,z:0,w:-99}];
 checkbox.checked=true;packet.section.planes=[];await click('Navis → ACC');assert(cuts.length===0);cuts=[{x:0,y:1,z:0,w:-99}];
 packet.section.planes=[[0,0,0,1]];await click('Navis → ACC');assert(status.textContent==='Invalid section normal.');assert(cuts[0].w===-99);
 // C02/C03: six rotated clipping planes, both manual directions, then clipping off.
 const angle=Math.PI/5,a=[Math.cos(angle),Math.sin(angle),0],b=[-Math.sin(angle),Math.cos(angle),0];
 const local=[...a,-10,...a.map(x=>-x),-8,...b,-9,...b.map(x=>-x),-7,0,0,1,-6,0,0,-1,-5];
 const planes=Array.from({length:6},(_,i)=>local.slice(i*4,i*4+4));
 packet.section.planes=planes.map(p=>[...p.slice(0,3),(p[3]-p.slice(0,3).reduce((sum,x,i)=>sum+x*o[i],0))*scale]);
 await click('Navis → ACC');assert.strictEqual(cuts.length,6);cuts.forEach((p,i)=>near([p.x,p.y,p.z,p.w],planes[i]));
 await click('ACC → Navis');posted.section.planes.forEach((p,i)=>near(p,packet.section.planes[i]));
 // Active floor bounds can coexist with a box (8 raw planes). Preserve the
 // intersection, whether the floor lies outside or trims the existing box.
 const box=structuredClone(cuts);
 const outside=[{x:0,y:0,z:-1,w:-87},{x:0,y:0,z:1,w:-12}];
 viewer.impl={getCutPlaneSet:()=>outside};cuts=[...structuredClone(box),...outside];
 await click('ACC → Navis');assert.strictEqual(posted.section.planes.length,6);posted.section.planes.forEach((p,i)=>near(p,packet.section.planes[i]));
 const inside=[{x:0,y:0,z:-2,w:-4},{x:0,y:0,z:3,w:-9}];
 viewer.impl={getCutPlaneSet:()=>inside};cuts=[...structuredClone(box),...inside];
 await click('ACC → Navis');assert.strictEqual(posted.section.planes.length,6);
 near(posted.section.planes.find(p=>p[2]===1),[0,0,1,(-3-o[2])*scale]);
 near(posted.section.planes.find(p=>p[2]===-1),[0,0,-1,(-2+o[2])*scale]);
 // Independent extra planes cannot be silently removed to meet the limit.
 cuts=[...structuredClone(box),{x:1,y:0,z:1,w:-7}];const previousPost=posted;
 await click('ACC → Navis');assert.strictEqual(posted,previousPost);assert(status.textContent.includes('independent clipping planes'));
 // Inactive floor sentinels remain excluded; source vectors are not mutated.
 const inactive=[{x:0,y:0,z:-1,w:-1e20},{x:0,y:0,z:1,w:-1e20}];
 viewer.impl={getCutPlaneSet:()=>inactive};cuts=[...structuredClone(box),...inactive];const originalCuts=JSON.stringify(cuts);
 await click('ACC → Navis');assert.strictEqual(posted.section.planes.length,6);assert.strictEqual(JSON.stringify(cuts),originalCuts);
 delete viewer.impl;
 // Navis → ACC with a separate classic section set, plus an active level.
 const classic='Autodesk.Viewing.Extension.Section.SectionTool',floor='Autodesk.AEC.FloorSelector';
 const sets=new Map([[classic,[{x:0,y:0,z:1,w:-1}]],[floor,outside]]);
 const oldGet=viewer.getCutPlanes,oldSet=viewer.setCutPlanes;
 viewer.impl={getCutPlaneSets:()=>Array.from(sets.keys()),getCutPlaneSet:k=>sets.get(k),
   setCutPlaneSet:(k,v)=>v?sets.set(k,v):sets.delete(k)};
 viewer.getCutPlanes=()=>Array.from(sets.values()).flat();
 viewer.setCutPlanes=p=>sets.set('default',p);
 await click('Navis → ACC');assert(status.textContent.startsWith('Done'),status.textContent);
 assert(!sets.has(classic));assert.strictEqual(sets.get(floor),outside);assert.strictEqual(sets.get('default').length,6);
 // A level tightening the requested box or preventing clear must stop before camera changes.
 sets.set(floor,inside);const savedVp=structuredClone(viewport),savedBox=packet.section.planes;
 packet.eye[0]+=scale;await click('Navis → ACC');assert(status.textContent.includes('floor selection'));near(viewport.eye,savedVp.eye);
 packet.section.planes=[];await click('Navis → ACC');assert(status.textContent.includes('floor selection'));assert.strictEqual(sets.get('default').length,6);
 packet.section.planes=savedBox;sets.set(floor,outside);sets.delete('default');sets.set(classic,structuredClone(box));
 viewer.setCutPlanes=p=>sets.set('default',p.slice(0,2));
 await click('Navis → ACC');assert(status.textContent.includes('clipping differs'),status.textContent);
 assert(!sets.has('default'));assert.strictEqual(sets.get(classic).length,6);near(viewport.eye,savedVp.eye);
 viewer.setCutPlanes=p=>sets.set('default',p);packet.section.planes=[];sets.set(floor,inactive);
 await click('Navis → ACC');assert(status.textContent.startsWith('Done'));assert(!sets.has(classic));assert.strictEqual(sets.get('default').length,0);
 viewer.getCutPlanes=oldGet;viewer.setCutPlanes=oldSet;delete viewer.impl;packet.eye[0]-=scale;
 if(docs){
   // SmartSection may accept a box state but leave the wrong clipping.
   // Emulate that readback and verify the explicit-plane fallback.
   const T=context.window.THREE;
   T.Vector3=class{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}clone(){return new T.Vector3(this.x,this.y,this.z);}
     cross(v){return new T.Vector3(this.y*v.z-this.z*v.y,this.z*v.x-this.x*v.z,this.x*v.y-this.y*v.x);}
     dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;}toArray(){return [this.x,this.y,this.z];}};
   T.Quaternion=class{setFromRotationMatrix(){return this;}toArray(){return [0,0,0,1];}};
   T.Matrix4=class{makeBasis(){return this;}};
   const attempts=[];cuts=[];packet.section.planes=savedBox;
   viewer.getExtension=()=>({TOOL_SCHEMA:'test',getToolState:s=>{s.test={planes:[]};},restoreToolState:state=>{
     attempts.push(state.boxes?'box':'planes');cuts=state.boxes?[]:state.planes.map(x=>new T.Vector4(...x.plane));
   }});
   await click('Navis → ACC');assert.deepStrictEqual(attempts,['box','planes']);assert(status.textContent.startsWith('Done'),status.textContent);
   assert.strictEqual(cuts.length,6);delete viewer.getExtension;
 }
 packet.section.planes=[];await click('Navis → ACC');assert.strictEqual(cuts.length,0);await click('ACC → Navis');assert.strictEqual(posted.section.planes.length,0);
 packet.section.planes=[];packet.orthographic=true;packet.height=23;await click('Navis → ACC');assert(viewport.isOrthographic);near([viewport.orthographicHeight],[23/scale]);await click('ACC → Navis');assert(posted.orthographic);near([posted.height],[23]);
 context.location.search='?entityId=b';await click('ACC → Navis');assert(status.textContent.includes('model changed'));
 return `${docs?'Docs':'Coordination'} ${unit}: unit/offset conversion, section transfer/off, rollback, invalid data, document change PASS`;
}
(async()=>{for(const [d,s,u] of [[false,1,'m'],[true,.3048,'ft'],[true,.001,'mm'],[true,.01,'cm'],[true,.0254,'in']])console.log(await run(d,s,u));})().catch(e=>{console.error(e);process.exit(1);});
