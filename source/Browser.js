(function () {
  'use strict';
  if (!['https://acc.autodesk.com', 'https://model.acc.autodesk.com'].includes(location.origin)) {
    alert('Open your ACC 3D model, then click ACC View Link in Favorites.'); return;
  }
  function findViewer() { return [window.viewerDirectAccess?.viewer, window.NOP_VIEWER].find(v=>v?.navigation && v.model && v.container?.isConnected); }
  const viewer = findViewer();
  if (!viewer?.navigation) { alert('Open the ACC 3D viewer and wait for the model to load.'); return; }
  window.__mhtAccTransfer?.remove();
  window.__mmAccViewLink?.remove();
  const token = '__PAIRING_TOKEN__', page = location.pathname + location.search, initialModels = viewer.getAllModels().slice();
  const storageKey='mm-acc-view-link-v2';
  function loadSettings(){try{const x=JSON.parse(window.localStorage?.getItem(storageKey)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
  const settings=loadSettings(),modelScope=location.origin+page;
  settings.links=settings.links&&typeof settings.links==='object'?settings.links:{};
  let savedLink=settings.links[modelScope]||null,reconnectTimer=null,reconnectAttempts=0,recovery=null,connectionGeneration=0;
  function saveSettings(){try{const keys=Object.keys(settings.links);while(keys.length>30)delete settings.links[keys.shift()];window.localStorage?.setItem(storageKey,JSON.stringify(settings));}catch{}}
  function savePanel(){settings.pinned=pinned;settings.position={left:parseFloat(root.style.left),top:parseFloat(root.style.top)};saveSettings();}
  let current = null, previous = null, busy = false, removed = false;
  let live=null,liveTimer=null,liveGeneration=0,liveWork=Promise.resolve();
  const root = document.createElement('div');
  root.id = 'mm-acc-view-link';
  root.tabIndex=0;root.setAttribute('role','region');root.setAttribute('aria-label','ACC View Link controls');root.title='ACC View Link 1.4.0';
  const style=document.createElement('style');style.textContent=`
#mm-acc-view-link{position:fixed;right:18px;top:142px;z-index:2147483647;width:224px;max-width:calc(100vw - 16px);padding:11px 12px;box-sizing:border-box;border:1px solid #8cd2df99;border-radius:14px;background:rgba(26,86,108,.82);color:white;opacity:.82;font:12px Segoe UI,Arial;box-shadow:0 3px 12px #0003;transition:opacity .18s,background .18s,box-shadow .18s}
#mm-acc-view-link:hover,#mm-acc-view-link:focus-within,#mm-acc-view-link.mht-pinned,#mm-acc-view-link.mht-dragging{width:252px;opacity:1;background:rgba(20,44,61,.94);box-shadow:0 8px 28px #0004;border-color:#7196aa88;backdrop-filter:blur(8px)}
#mm-acc-view-link .mht-body{display:none;margin-top:13px;max-height:calc(100vh - 220px);overflow:auto;overscroll-behavior:contain}
#mm-acc-view-link:hover .mht-body,#mm-acc-view-link:focus-within .mht-body,#mm-acc-view-link.mht-pinned .mht-body{display:block}
#mm-acc-view-link .mht-pin[aria-pressed="true"]{background:#23869c!important;color:white!important}
#mm-acc-view-link:focus-visible,#mm-acc-view-link button:focus-visible,#mm-acc-view-link select:focus-visible{outline:2px solid #85dce8;outline-offset:3px}
#mm-acc-view-link .mht-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px}
#mm-acc-view-link .mht-actions button:first-child{grid-column:1 / -1}
@media(hover:none){#mm-acc-view-link{width:252px;opacity:1;background:rgba(20,44,61,.94)}#mm-acc-view-link .mht-body,#mm-acc-view-link .mht-close{display:block}}
@media(prefers-reduced-motion:reduce){#mm-acc-view-link{transition:none}}
`;root.append(style);
  const panel=document.createElement('div');panel.className='mht-body';
  const title = document.createElement('div'); title.textContent = '↔  ACC View Link';
  title.title='Drag to move';title.style.cssText = 'font-size:13px;font-weight:600;margin:0;padding:3px 0;width:140px;white-space:nowrap;cursor:grab;touch-action:none;user-select:none'; root.append(title);
  let pinned=settings.pinned===true,drag=null;
  const pin=document.createElement('button');pin.className='mht-pin';pin.textContent='Pin';pin.title=pinned?'Unpin panel':'Keep panel open';pin.setAttribute('aria-label','Keep panel open');pin.setAttribute('aria-pressed',String(pinned));
  pin.style.cssText='position:absolute;right:34px;top:9px;width:34px;height:25px;border:1px solid #99c9d366;border-radius:5px;background:transparent;color:white;font:11px Segoe UI;cursor:pointer';root.append(pin);
  function panelClass(){root.className=drag?'mht-dragging':pinned?'mht-pinned':'';}
  function keepOnScreen(){
    const r=root.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
    root.style.left=Math.max(8,Math.min(r.left,w-r.width-8))+'px';root.style.top=Math.max(8,Math.min(r.top,h-r.height-8))+'px';root.style.right='auto';
  }
  pin.onclick=()=>{pinned=!pinned;pin.setAttribute('aria-pressed',String(pinned));pin.title=pinned?'Unpin panel':'Keep panel open';panelClass();if(!pinned)pin.blur();keepOnScreen();savePanel();};
  title.onpointerdown=e=>{
    if(e.button!==0)return;e.preventDefault();e.stopPropagation();
    const r=root.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};panelClass();title.setPointerCapture(e.pointerId);title.style.cursor='grabbing';
  };
  title.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();root.style.left=(e.clientX-drag.x)+'px';root.style.top=(e.clientY-drag.y)+'px';root.style.right='auto';keepOnScreen();};
  function endDrag(e){if(!drag||drag.id!==e.pointerId)return;drag=null;panelClass();title.style.cursor='grab';if(title.hasPointerCapture(e.pointerId))title.releasePointerCapture(e.pointerId);keepOnScreen();savePanel();}
  title.onpointerup=endDrag;title.onpointercancel=endDrag;title.onlostpointercapture=endDrag;
  window.addEventListener?.('resize',keepOnScreen);
  const panelObserver=window.ResizeObserver?new window.ResizeObserver(()=>keepOnScreen()):null;panelObserver?.observe(root);
  const close = document.createElement('button');close.className='mht-close'; close.textContent = '×';
  close.setAttribute('aria-label', 'Close ACC View Link'); close.title = 'Close; reopen from Favorites';
  close.style.cssText = 'position:absolute;right:8px;top:7px;width:28px;height:28px;border:0;background:transparent;color:white;font:24px Arial;cursor:pointer';
  close.onclick = remove; root.append(close);root.append(panel);
  const label = document.createElement('label'); label.textContent = 'Navisworks model'; label.style.cssText = 'display:block;font-size:12px;margin-bottom:5px'; panel.append(label);
  const select = document.createElement('select'); select.setAttribute('aria-label', 'Navisworks session');
  select.style.cssText = 'width:100%;padding:7px;border-radius:5px;color:#142c3d;background:white;border:0;margin-bottom:5px'; panel.append(select);
  label.htmlFor = select.id = 'mm-acc-session';
  const sectionLabel=document.createElement('label');sectionLabel.style.cssText='display:block;margin:10px 0;font-size:12px';
  const includeSection=document.createElement('input');includeSection.type='checkbox';includeSection.checked=settings.includeSection!==false;includeSection.style.marginRight='7px';
  sectionLabel.append(includeSection,document.createTextNode('Include Section Box'));panel.append(sectionLabel);
  includeSection.onchange=()=>{settings.includeSection=includeSection.checked;saveSettings();return updateLiveSection();};
  const syncLabel=document.createElement('label');syncLabel.textContent='Live sync · Controller';syncLabel.style.cssText='display:block;font-size:12px;margin:10px 0 5px';panel.append(syncLabel);
  const syncSelect=document.createElement('select');syncSelect.id='mm-acc-sync';syncLabel.htmlFor=syncSelect.id;
  syncSelect.setAttribute('aria-label','Live sync controller');syncSelect.style.cssText=select.style.cssText;
  [['Off — manual transfer','off'],['Navis controls ACC','navis'],['ACC controls Navis','acc']].forEach(([text,value])=>syncSelect.add(new Option(text,value)));
  syncSelect.value='off';panel.append(syncSelect);syncSelect.onchange=()=>changeSync(syncSelect.value);
  const stopButton=document.createElement('button');stopButton.textContent='Stop sync';stopButton.hidden=true;stopButton.style.cssText='width:100%;padding:7px;background:#893b36;color:white;border:0;border-radius:5px';stopButton.onclick=()=>changeSync('off');panel.append(stopButton);
  const selectionLabel=document.createElement('label');selectionLabel.style.cssText='display:block;margin:10px 0;font-size:12px';
  const includeSelection=document.createElement('input');includeSelection.type='checkbox';includeSelection.id='mm-acc-selection';includeSelection.checked=settings.includeSelection===true;let selectionGeneration=0;
  includeSelection.onchange=()=>{++selectionGeneration;settings.includeSelection=includeSelection.checked;saveSettings();if(live)live.selectionStamp=null;};selectionLabel.append(includeSelection,document.createTextNode(' Include selection in live sync'));panel.append(selectionLabel);
  const resumeLabel=document.createElement('label');resumeLabel.style.cssText='display:block;margin:10px 0;font-size:12px';
  const autoResume=document.createElement('input');autoResume.type='checkbox';autoResume.id='mm-acc-auto-resume';autoResume.checked=settings.autoResume===true;autoResume.onchange=()=>{settings.autoResume=autoResume.checked;saveSettings();};resumeLabel.append(autoResume,document.createTextNode(' Resume sync after reconnect'));panel.append(resumeLabel);
  const connectionStatus=document.createElement('div');connectionStatus.setAttribute('role','status');connectionStatus.style.cssText='font-size:11px;color:#9bdae6;margin-top:8px';panel.append(connectionStatus);
  const status = document.createElement('div'); status.setAttribute('role', 'status');
  status.style.cssText = 'margin-top:10px;font-size:12px;line-height:1.5;overflow-wrap:anywhere';
  const buttons = [];const actions=document.createElement('div');actions.className='mht-actions';panel.append(actions);
  function remove() { removed = true;++connectionGeneration;clearTimeout(reconnectTimer);reconnectTimer=null;recovery=null;changeSync('off');document.removeEventListener?.('visibilitychange',visibilityChanged);window.removeEventListener?.('pagehide',pageLeaving);window.removeEventListener?.('resize',keepOnScreen);panelObserver?.disconnect();root.remove(); }
  function say(message) { if (!removed) status.textContent = message; }
  function validate() {
    if (location.pathname + location.search !== page || findViewer() !== viewer) throw Error('ACC model changed. Close this panel and reopen it from Favorites.');
    const models = viewer.getAllModels();
    if (!models.length) throw Error('Wait for the ACC model to finish loading.');
    if(models.length!==initialModels.length||models.some((m,i)=>m!==initialModels[i]))throw Error('ACC model changed. Reopen ACC View Link from Favorites.');
    const scale=unitScale();
    if (models.some(m => scaleFor(m) !== scale)) throw Error('ACC models have different display units.');
    const o = viewer.model.getGlobalOffset();
    if (models.some(m => { const x = m.getGlobalOffset(); return Math.hypot(x.x-o.x,x.y-o.y,x.z-o.z)>1e-6; })) throw Error('ACC models have different coordinate offsets.');
  }
  function offset() { const o = viewer.model.getGlobalOffset(); return [o.x, o.y, o.z]; }
  function scaleFor(m){const s={m:1,ft:0.3048,mm:0.001,cm:0.01,in:0.0254}[m.getUnitString()];if(!s)throw Error('Unsupported ACC display units: '+m.getUnitString());return s;}
  function unitScale(){return scaleFor(viewer.model);}
  function sectionReady(){if(includeSection.checked&&!current?.sectionTransfer)throw Error('Section transfer needs Navisworks ACC View Link 1.1. Restart Navisworks after updating.');}
  function smartSection(){return viewer.getExtension?.('Autodesk.SmartSection');}
  function effectivePlanes(){
    // Docs FloorSelector keeps two inactive planes at -1e20 even with no floor selected.
    const floor=viewer.impl?.getCutPlaneSet?.('Autodesk.AEC.FloorSelector')||[];
    const inactive=p=>floor.some(q=>q.x===p.x&&q.y===p.y&&q.z===p.z&&q.w===p.w&&q.w<-1e19);
    const planes=(viewer.getCutPlanes()||[]).filter(p=>!inactive(p));
    return planes.filter((p,i)=>!planes.slice(0,i).some(q=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z,p.w-q.w)<1e-8));
  }
  function readSection(){const o=offset(),s=unitScale();const packet={planes:effectivePlanes().map(p=>[p.x,p.y,p.z,(p.w-p.x*o[0]-p.y*o[1]-p.z*o[2])*s])};checkedPlanes(packet);return packet;}
  function checkedPlanes(section){if(!section||!Array.isArray(section.planes)||section.planes.length>6)throw Error('Invalid Section Box.');return section.planes.map(p=>{if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite))throw Error('Invalid section plane.');const l=Math.hypot(...p.slice(0,3));if(l<1e-10)throw Error('Invalid section normal.');return p.map(x=>x/l);});}
  function smartBox(planes,T){
    if(planes.length!==6||!T.Matrix4||!T.Quaternion||!T.Vector3)return null;
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],used=new Set(),axes=[],half=[],mid=[];
    for(let i=0;i<6;i++)if(!used.has(i)){
      const j=planes.findIndex((p,k)=>k>i&&!used.has(k)&&dot(planes[i],p)<-1+1e-8);
      if(j<0||axes.some(a=>Math.abs(dot(a,planes[i]))>1e-7))return null;
      const h=(-planes[i][3]-planes[j][3])/2;if(h<=1e-8)return null;
      axes.push(planes[i].slice(0,3));half.push(h);mid.push((planes[j][3]-planes[i][3])/2);used.add(i);used.add(j);
    }
    if(axes.length!==3)return null;
    const a=axes.map(a=>new T.Vector3(...a));if(a[0].clone().cross(a[1]).dot(a[2])<0){a[2].negate();mid[2]*=-1;}
    const center=new T.Vector3();a.forEach((v,i)=>center.addScaledVector(v,mid[i]));
    const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(...a));
    return {boxes:[{min:center.toArray().map((x,i)=>x-half[i]),max:center.toArray().map((x,i)=>x+half[i]),rotation:rotation.toArray()}]};
  }
  function applySection(section){
    const o=offset(),s=unitScale(),T=window.THREE||window.Autodesk?.Viewing?.Private?.THREE;if(!T?.Vector4)throw Error('Viewer section vectors are unavailable.');
    const local=checkedPlanes(section).map(p=>[p[0],p[1],p[2],p[3]/s+p[0]*o[0]+p[1]*o[1]+p[2]*o[2]]),smart=smartSection();
    if(smart){
      if(typeof smart.restoreToolState!=='function')throw Error('This Docs section version is not supported.');
      const floor=viewer.impl?.getCutPlaneSet?.('Autodesk.AEC.FloorSelector')||[];
      if(floor.some(p=>p.w>=-1e19))throw Error('Clear the Docs floor selection before transferring a Section Box.');
      viewer.setCutPlanes([]);
      smart.restoreToolState(smartBox(local,T)||{planes:local.map(plane=>({plane}))},'1.0.0');
    }else viewer.setCutPlanes(local.map(p=>new T.Vector4(...p)));
    const actual=checkedPlanes(readSection()),expected=checkedPlanes(section),anchor=viewer.getState({viewport:true}).viewport.target.map((x,i)=>(Number(x)+o[i])*s);
    const same=(p,q)=>p.slice(0,3).every((x,i)=>Math.abs(x-q[i])<1e-7)&&Math.abs(p[3]-q[3]+p.slice(0,3).reduce((sum,x,i)=>sum+(x-q[i])*anchor[i],0))<1e-5;
    if(actual.length!==expected.length||expected.some(p=>!actual.some(q=>same(p,q))))throw Error('Viewer did not apply the requested section. Previous view restored.');
  }
  function snapshot(withSection){
    const result={state:viewer.getState({viewport:true}),section:withSection?readSection():null},smart=smartSection();
    if(withSection&&smart){const state={};smart.getToolState(state,'1.0.0');result.smartState=structuredClone(state[smart.TOOL_SCHEMA]||null);}
    return result;
  }
  function restore(saved){
    if(viewer.restoreState(saved.state,{viewport:true},true)===false)throw Error('ACC could not restore this view.');
    if(Object.prototype.hasOwnProperty.call(saved,'smartState')){viewer.setCutPlanes([]);smartSection().restoreToolState(saved.smartState,'1.0.0');}
    else if(saved.section)applySection(saved.section);
  }
  async function call(session, path, data,liveId) {
    const r = await fetch('http://localhost:' + session.port + path, {
      method: data === undefined ? 'GET' : 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'X-MHT-Token': token, 'X-MHT-Binding': session.binding || '', ...(liveId?{'X-MHT-Sync':liveId}:{}), ...(data === undefined ? {} : {'Content-Type':'application/json'}) },
      body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(path === '/status' ? 2200 : 12000)
    });
    const value = await r.json(); if (!r.ok){const e=Error(value.error || 'Transfer failed');e.status=r.status;throw e;} return value;
  }
  function sessionMatches(s,link){return !!link&&!!s.documentKey&&s.documentKey===link.documentKey&&s.revision===link.revision&&s.navisVersion===link.navisVersion&&(!link.accRevision||link.accRevision===accRevision());}
  function rememberCurrent(){
    if(!current?.documentKey)throw Error('Update the Navisworks plugin to save a model link.');
    savedLink={accRevision:accRevision(),documentKey:current.documentKey,revision:current.revision,navisVersion:current.navisVersion,elements:[],sourceLinks:[]};settings.links[modelScope]=savedLink;saveSettings();say('Model link saved for this exact model revision.');
  }
  async function sessions(){return (await Promise.all([18762,18763,18764,18765,18766].map(async port=>{try{const s=await call({port},'/status');return s.ready?{...s,port}:null;}catch{return null;}}))).filter(Boolean);}
  function populate(found,chosen){
    select.replaceChildren();select.add(new Option('Choose matching Navisworks model',''));
    found.forEach((s,i)=>select.add(new Option(s.name+(s.navisVersion?' · Manage '+s.navisVersion:'')+' · '+s.process,String(i))));
    current=chosen||null;select.value=current?String(found.indexOf(current)):'';
    select.onchange=async()=>{await changeSync('off',false);current=select.value===''?null:found[Number(select.value)];previous=null;connectionStatus.textContent=current?'Connected · link the matching models once':'Choose a model';say(current?'Connected · check the model, then choose Remember model link.':'Choose the matching model.');};
  }
  async function discover(){
    const epoch=++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;await changeSync('off',false);
    say('Finding Navisworks sessions…');const found=await sessions();if(removed||epoch!==connectionGeneration)return;
    const matches=found.filter(s=>sessionMatches(s,savedLink));
    // Never silently substitute a different model when a saved link is missing or outdated.
    const chosen=matches.length===1?matches[0]:!savedLink&&found.length===1?found[0]:null;
    populate(found,chosen);connectionStatus.textContent=chosen?'Connected · Manual mode':savedLink?'Saved model unavailable, changed or open twice':'Disconnected';
    say(chosen?(matches.length===1?'Saved model matched · Manual mode':'Connected · verify the model and remember the link'):found.length?'Choose the matching model; changed revisions need a new link.':'Open ACC View Link in Navisworks, then Refresh sessions.');
  }
  function recoverable(e){return (!e.status&&(/network|fetch|timed out|timeout|tab hidden|connection/i.test(e.message)||e.name==='TypeError'||e.name==='TimeoutError'))||[408,429,503].includes(e.status)||(e.status===409&&/model or session changed/i.test(e.message));}
  function scheduleReconnect(){
    if(removed||!recovery||document.hidden)return;clearTimeout(reconnectTimer);
    if(reconnectAttempts>=8){connectionStatus.textContent='Disconnected · retry limit reached';say('Open Navisworks and click Reconnect.');return;}
    reconnectTimer=setTimeout(reconnect,Math.min(30000,1000*Math.pow(2,reconnectAttempts++)));
  }
  async function suspendConnection(owner,error){
    const candidate=current,retry=!!candidate&&recoverable(error),epoch=++connectionGeneration;
    clearTimeout(reconnectTimer);recovery=retry?{session:candidate,mode:owner?.mode||'off'}:null;reconnectAttempts=0;
    ++liveGeneration;clearTimeout(liveTimer);live=null;syncSelect.value='off';liveUI();
    if(owner)try{await call(owner.session,'/sync/stop',{id:owner.id});}catch{}
    if(removed||epoch!==connectionGeneration)return;
    connectionStatus.textContent=retry?(document.hidden?'Paused · tab hidden':'Disconnected · reconnecting'):'Sync stopped';say(error.message);if(retry)scheduleReconnect();
  }
  async function reconnect(){
    reconnectTimer=null;const pending=recovery,epoch=connectionGeneration;if(!pending||removed||document.hidden)return;
    try{validate();}catch(e){recovery=null;connectionStatus.textContent='Model changed · reopen the panel';say(e.message);return;}
    const found=await sessions();if(removed||pending!==recovery||epoch!==connectionGeneration)return;
    const matches=found.filter(s=>pending.session.documentKey?sessionMatches(s,pending.session):s.binding===pending.session.binding&&s.process===pending.session.process);
    if(matches.length!==1){connectionStatus.textContent=matches.length>1?'Ambiguous sessions · choose manually':'Waiting for the same model revision';scheduleReconnect();return;}
    const chosen=matches[0];if(chosen.syncActive){connectionStatus.textContent='Another session owns sync · waiting';scheduleReconnect();return;}
    populate(found,chosen);recovery=null;reconnectAttempts=0;connectionStatus.textContent='Reconnected · Manual mode';
    if(autoResume.checked&&!busy&&pending.mode!=='off')await changeSync(pending.mode);else say('Connection restored. Choose a controller to resume.');
  }
  const externalMaps=new Map();
  function accKey(model){const data=model.getData?.()||{},node=model.getDocumentNode?.();const urn=data.urn||node?.getRootNode?.()?.urn?.()||'',guid=node?.data?.guid||data.guid||'';if(!urn&&!guid)throw Error('ACC model identity is unavailable. Wait for loading to finish.');return JSON.stringify([urn,guid]);}
  function accRevision(){return JSON.stringify(initialModels.map(accKey).sort());}
  function nativeKey(item){return JSON.stringify([item.sourceKey,item.path,item.guid,item.signature]);}
  function selectionReady(){validate();if(!current?.selectionTransfer)throw Error('Selection transfer requires the updated Navisworks plugin.');if(!sessionMatches(current,savedLink))throw Error('Remember the matching model link before transferring selection.');}
  function selectedACC(){const items=(viewer.getAggregateSelection?.()||[{model:viewer.model,selectionSet:viewer.getSelection?.()||[]}]).flatMap(group=>(group.selectionSet||[]).map(id=>({model:group.model,id})));if(items.length>64)throw Error('Select no more than 64 elements.');return items;}
  function externalId(item){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('ACC properties timed out.')),8000);item.model.getProperties(item.id,p=>{clearTimeout(timer);p.externalId?resolve(String(p.externalId)):reject(Error('This ACC element has no external identity.'));},e=>{clearTimeout(timer);reject(Error('ACC element properties unavailable.'));});});}
  function externalMap(model){if(!externalMaps.has(model)){const promise=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('ACC identity map timed out.')),10000);const done=v=>{clearTimeout(timer);resolve(v);},fail=()=>{clearTimeout(timer);reject(Error('ACC identity map unavailable.'));};if(model.getExternalIdMappingAsync)model.getExternalIdMappingAsync().then(done,fail);else if(model.getExternalIdMapping)model.getExternalIdMapping(done,fail);else fail();}).catch(e=>{externalMaps.delete(model);throw e;});externalMaps.set(model,promise);}return externalMaps.get(model);}
  async function linkSelectedPair(){
    selectionReady();const session=current,link=savedLink,selected=selectedACC();if(selected.length!==1)throw Error('Select exactly one corresponding element in each application.');
    const packet=await call(session,'/selection');if(packet.items?.length!==1)throw Error('Select exactly one corresponding element in Navisworks.');if(packet.revision!==link.revision)throw Error('Model revision changed; remember the model again.');
    const native=packet.items[0],acc=selected[0],external=await externalId(acc),modelKey=accKey(acc.model);validate();if(current!==session||savedLink!==link||removed)return;if(initialModels.filter(m=>accKey(m)===modelKey).length!==1)throw Error('ACC source identity is ambiguous.');
    const other=(link.sourceLinks||[]).find(x=>(x.nativeSourceKey===native.sourceKey&&x.accModelKey!==modelKey)||(x.accModelKey===modelKey&&x.nativeSourceKey!==native.sourceKey));if(other)throw Error('A source model is already linked differently. Forget the model link before remapping.');
    link.elements=(link.elements||[]).filter(x=>nativeKey(x.native)!==nativeKey(native)&&!(x.accModelKey===modelKey&&x.externalId===external));link.elements.push({native,accModelKey:modelKey,externalId:external});
    if(link.elements.length>500)link.elements.shift();
    link.sourceLinks=(link.sourceLinks||[]).filter(x=>x.nativeSourceKey!==native.sourceKey);link.sourceLinks.push({nativeSourceKey:native.sourceKey,accModelKey:modelKey,automatic:native.externalId===external&&!!native.category,category:native.category,property:native.property,identifier:native.identifier});
    saveSettings();say(native.externalId===external&&!!native.category?'Pair linked · shared identities enabled for this source model.':'Pair linked · identities differ; other elements need explicit pairs.');
  }
  async function transferSelection(direction,owner){
    selectionReady();const session=current,link=savedLink,generation=liveGeneration,option=selectionGeneration;
    const valid=()=>{validate();return !removed&&current===session&&savedLink===link&&(!owner||(live===owner&&generation===liveGeneration&&option===selectionGeneration&&includeSelection.checked));};
    if(direction==='navis'){
      const packet=await call(session,'/selection',undefined,owner?.id);if(!valid())return;if(packet.revision!==link.revision)throw Error('Model revision changed. Remember the model again.');
      const stamp=JSON.stringify(packet.items.map(nativeKey));if(owner&&owner.selectionStamp===stamp)return;
      const groups=new Map();
      for(const native of packet.items){const explicit=(link.elements||[]).find(x=>nativeKey(x.native)===nativeKey(native)),source=(link.sourceLinks||[]).find(x=>x.nativeSourceKey===native.sourceKey);const modelKey=explicit?.accModelKey||source?.accModelKey,id=explicit?.externalId||(source?.automatic?native.externalId:null);
       const candidates=initialModels.filter(m=>accKey(m)===modelKey);if(!id||candidates.length!==1)throw Error('Selected element is not linked. Select its counterpart and use Link selected pair.');const model=candidates[0],map=await externalMap(model);if(!valid())return;const dbId=map[id];if(!Number.isInteger(dbId))throw Error('Linked ACC element is missing in this revision.');if(!groups.has(model))groups.set(model,[]);groups.get(model).push(dbId);
      }
      if(!valid())return;
      const target=initialModels.map(model=>({model,ids:groups.get(model)||[]}));
      if(viewer.setAggregateSelection){
       const before=initialModels.map(model=>({model,ids:(viewer.getAggregateSelection?.()||[]).find(g=>g.model===model)?.selectionSet||[]}));
       try{viewer.setAggregateSelection(target,true);if(viewer.getAggregateSelection){const actual=viewer.getAggregateSelection();if(target.some(t=>JSON.stringify([...t.ids].sort((a,b)=>a-b))!==JSON.stringify([...(actual.find(g=>g.model===t.model)?.selectionSet||[])].sort((a,b)=>a-b))))throw Error('ACC could not select all requested elements (selection may be locked).');}}catch(e){viewer.setAggregateSelection(before,true);throw e;}
      }else if(initialModels.length===1&&viewer.select)viewer.select(target[0].ids,initialModels[0]);else throw Error('This ACC viewer cannot apply multi-model selection.');
      if(owner)owner.selectionStamp=stamp;
    }else{
      const selected=selectedACC(),stamp=JSON.stringify(selected.map(x=>[accKey(x.model),x.id]));if(owner&&owner.selectionStamp===stamp)return;const items=[];
      for(const item of selected){const modelKey=accKey(item.model),id=await externalId(item);if(!valid())return;const explicit=(link.elements||[]).find(x=>x.accModelKey===modelKey&&x.externalId===id);
       if(explicit)items.push(explicit.native);else{const source=(link.sourceLinks||[]).find(x=>x.accModelKey===modelKey&&x.automatic);if(!source)throw Error('Selected element is not linked. Use Link selected pair first.');const found=await call(session,'/selection/find',{items:[{sourceKey:source.nativeSourceKey,externalId:id,category:source.category,property:source.property,identifier:source.identifier}]},owner?.id);if(!valid())return;if(found.revision!==link.revision)throw Error('Model revision changed. Remember the model again.');items.push(found.items[0]);}
      }
      if(!valid())return;await call(session,'/selection',{items,revision:link.revision},owner?.id);if(owner&&valid())owner.selectionStamp=stamp;
    }
  }
  function read() {
    validate(); const s = viewer.getState({viewport:true}).viewport, o = offset();
    if(s.isOrthographic&&!current?.orthographic)throw Error('Orthographic needs ACC View Link 1.2 in Navisworks.');
    const scale=unitScale();return {schema:'mht-acc-camera-1',eye:s.eye.map((x,i)=>(Number(x)+o[i])*scale),target:s.target.map((x,i)=>(Number(x)+o[i])*scale),up:s.up.map(Number),orthographic:!!s.isOrthographic,height:s.isOrthographic?Number(s.orthographicHeight)*scale:0,fov:s.isOrthographic?45:Number(s.fieldOfView),source:'ACC',...(includeSection.checked?{section:readSection()}:{})};
  }
  function apply(p,keepUndo=false) {
    validate();
    if (p.schema !== 'mht-acc-camera-1') throw Error('Invalid camera packet.');
    for (const key of ['eye','target','up']) if (!Array.isArray(p[key]) || p[key].length!==3 || !p[key].every(Number.isFinite)) throw Error('Invalid camera data.');
    if(p.orthographic){if(!(p.height>1e-8&&p.height<1e12))throw Error('Invalid orthographic height.');}
    else if (!(p.fov > .01 && p.fov < 179)) throw Error('Invalid field of view.');
    if(includeSection.checked&&!p.section)throw Error('Navisworks did not provide section data.');
    if(p.section)checkedPlanes(p.section);
    const o=offset(),scale=unitScale(),before=snapshot(!!p.section),vp=structuredClone(before.state.viewport);
    Object.assign(vp,{eye:p.eye.map((x,i)=>x/scale-o[i]),target:p.target.map((x,i)=>x/scale-o[i]),up:p.up.slice(),projection:p.orthographic?'orthographic':'perspective',isOrthographic:!!p.orthographic,worldUpVector:[0,0,1]});
    if(p.orthographic){vp.orthographicHeight=p.height/scale;delete vp.fieldOfView;}else{vp.fieldOfView=p.fov;delete vp.orthographicHeight;}
    vp.pivotPoint=vp.target.slice();vp.distanceToOrbit=Math.hypot(...p.target.map((x,i)=>x-p.eye[i]))/scale;
    try{restore({state:{viewport:vp},section:p.section});if(!keepUndo)previous=before;else if(p.section&&previous&&!previous.section){previous.section=before.section;if(Object.prototype.hasOwnProperty.call(before,'smartState'))previous.smartState=before.smartState;}}catch(e){restore(before);throw e;}
  }
  function equivalent(a,b){
    const near=(x,y,t)=>Array.isArray(x)&&Array.isArray(y)&&x.length===y.length&&x.every((v,i)=>Math.abs(v-y[i])<t);
    if(a.orthographic!==b.orthographic||!near(a.target,b.target,1e-5)||!near(a.up,b.up,1e-7))return false;
    if(a.orthographic){const dir=p=>{const d=p.target.map((x,i)=>x-p.eye[i]),n=Math.hypot(...d);return d.map(x=>x/n);};if(Math.abs(a.height-b.height)>Math.max(1e-6,a.height*1e-8)||!near(dir(a),dir(b),1e-7))return false;}
    else if(Math.abs(a.fov-b.fov)>1e-6||!near(a.eye,b.eye,1e-5))return false;
    if(!a.section)return true;if(!b.section)return false;
    const ap=checkedPlanes(a.section),bp=checkedPlanes(b.section);return ap.length===bp.length&&ap.every(p=>bp.some(q=>near(p.slice(0,3),q.slice(0,3),1e-7)&&Math.abs(p[3]-q[3]+p.slice(0,3).reduce((sum,x,i)=>sum+(x-q[i])*a.target[i],0))<1e-5));
  }
  function liveUI(){select.disabled=busy||!!live;includeSection.disabled=busy;stopButton.hidden=syncSelect.value==='off';}
  function updateLiveSection(){
    if(!live)return Promise.resolve();
    const owner=live,enabled=includeSection.checked,generation=++liveGeneration;clearTimeout(liveTimer);liveTimer=null;
    liveWork=liveWork.then(async()=>{
      if(live!==owner)return;
      if(!owner.session.liveSectionToggle)throw Error('Live section changes need ACC View Link 1.2.1 in Navisworks.');
      const result=await call(owner.session,'/sync/options',{id:owner.id,includeSection:enabled});
      owner.id=result.id;owner.generation=generation;
      if(generation!==liveGeneration||removed)return;
      say((owner.mode==='navis'?'LIVE · Navis controls ACC':'LIVE · ACC controls Navis')+(enabled?' · Section ON':' · Section OFF'));
      liveTimer=setTimeout(()=>tick(owner),0);
    }).catch(async e=>{if(live===owner&&!removed)await suspendConnection(owner,e);});
    return liveWork;
  }
  function changeSync(mode,announce=true){
    if(announce){++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;}
    const generation=++liveGeneration;clearTimeout(liveTimer);liveTimer=null;syncSelect.value=mode;liveUI();
    liveWork=liveWork.then(async()=>{
      const old=live;live=null;liveUI();if(old)try{await call(old.session,'/sync/stop',{id:old.id});}catch(e){if(!recoverable(e))throw e;}
      if(generation!==liveGeneration)return;
      if(mode==='off'||removed){syncSelect.value='off';connectionStatus.textContent=current?'Connected · Manual mode':'Disconnected';if(announce)say('Live sync stopped · Manual mode');return;}
      if(busy)throw Error('Wait for the current transfer to finish.');
      validate();sectionReady();if(!current?.liveSync)throw Error('Live sync needs ACC View Link 1.2 in Navisworks.');
      if(document.hidden)throw Error('Keep the ACC tab visible to start live sync.');
      const session=current,result=await call(session,'/sync/start',{direction:mode,includeSection:includeSection.checked});
      if(generation!==liveGeneration||removed){await call(session,'/sync/stop',{id:result.id});return;}
      live={session,id:result.id,mode,generation,baseline:false};settings.lastController=mode;saveSettings();connectionStatus.textContent='Connected · Live';liveUI();say(mode==='navis'?'LIVE · Navis controls ACC':'LIVE · ACC controls Navis');liveTimer=setTimeout(()=>tick(live),0);
    }).catch(e=>{if(generation===liveGeneration){live=null;syncSelect.value='off';liveUI();connectionStatus.textContent='Sync unavailable';say('Sync stopped · '+e.message);}});
    return liveWork;
  }
  async function tick(owner){
    if(!owner||live!==owner||owner.generation!==liveGeneration)return;
    const generation=owner.generation;
    try{
      validate();if(document.hidden)throw Error('ACC tab is hidden. Start sync again when visible.');
      if(owner.mode==='navis'){
        const p=await call(owner.session,'/camera',undefined,owner.id);
        if(live!==owner||generation!==liveGeneration||removed)return;
        validate();if(!equivalent(p,read())){apply(p,owner.baseline);owner.baseline=true;}
      }else await call(owner.session,'/camera',read(),owner.id);
      if(includeSelection.checked&&live===owner&&generation===liveGeneration)await transferSelection(owner.mode,owner);
      if(live===owner&&generation===liveGeneration)liveTimer=setTimeout(()=>tick(owner),300);
    }catch(e){if(live===owner&&generation===liveGeneration){await suspendConnection(owner,e);}}
  }
  function visibilityChanged(){if(document.hidden){if(live)suspendConnection(live,Error('ACC tab hidden; updates paused.'));}else if(recovery)scheduleReconnect();}
  function pageLeaving(){clearTimeout(reconnectTimer);recovery=null;const owner=live;++liveGeneration;clearTimeout(liveTimer);live=null;if(owner)fetch('http://localhost:'+owner.session.port+'/sync/stop',{method:'POST',keepalive:true,headers:{'X-MHT-Token':token,'X-MHT-Binding':owner.session.binding,'Content-Type':'application/json'},body:JSON.stringify({id:owner.id})}).catch(()=>{});}
  document.addEventListener?.('visibilitychange',visibilityChanged);window.addEventListener?.('pagehide',pageLeaving);
  function button(text, action, needsSession=true, secondary=false) {
    const b=document.createElement('button'); b.textContent=text;
    b.style.cssText='display:block;width:100%;margin:0;padding:8px 4px;border:1px solid '+(secondary?'#638297':'#d7ecf6')+';border-radius:6px;background:'+(secondary?'#213e51':'#e7f4fa')+';color:'+(secondary?'white':'#123244')+';cursor:pointer;font:600 13px Segoe UI';
    b.onclick=async()=>{
      if(busy)return; if(needsSession&&!current){say('Choose a Navisworks model first.');return;}
      if(text!=='Reconnect'){++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;}
      busy=true;buttons.forEach(x=>x.disabled=true);select.disabled=true;includeSection.disabled=true;
      try {await changeSync('off',false);if(needsSession)validate();const result=await action();if(result)say(result);} catch(e) {if(e.name==='TypeError'||e.name==='TimeoutError'||e.status===503)await suspendConnection(null,e);else say(e.message);}
      finally{busy=false;buttons.forEach(x=>x.disabled=false);liveUI();}
    }; buttons.push(b);actions.append(b);
  }
  button('Refresh sessions',discover,false,true);
  button('Remember model link',async()=>rememberCurrent(),true,true);
  button('Forget model link',async()=>{delete settings.links[modelScope];savedLink=null;saveSettings();say('Saved model and element links removed.');},false,true);
  button('Reconnect',async()=>{if(!recovery&&current)recovery={session:current,mode:'off'};reconnectAttempts=0;if(recovery)await reconnect();else await discover();},false,true);
  button('Navis → ACC',async()=>{sectionReady();const s=current;const p=await call(s,'/camera'+(includeSection.checked?'?includeSection=1':''));if(removed)return;apply(p);return 'Done · Navis → ACC'+(includeSection.checked?' · Section included':'');});
  button('ACC → Navis',async()=>{sectionReady();await call(current,'/camera',read());return 'Done · ACC → Navis'+(includeSection.checked?' · Section included':'');});
  button('Link selected pair',linkSelectedPair,true,true);
  button('Selection Navis → ACC',async()=>{await transferSelection('navis');return 'Selection transferred to ACC';});
  button('Selection ACC → Navis',async()=>{await transferSelection('acc');return 'Selection transferred to Navisworks';});
  button('Undo ACC view',async()=>{if(!previous)throw Error('No transferred ACC view to undo.');const now=snapshot(!!previous.section);try{restore(previous);}catch(e){restore(now);throw e;}previous=now;return 'Previous ACC view restored';},true,true);
  button('Undo Navis view',async()=>{await call(current,'/undo',{});return 'Previous Navisworks view restored';},true,true);
  panel.append(status);document.body.append(root);panelClass();
  if(settings.position&&Number.isFinite(settings.position.left)&&Number.isFinite(settings.position.top)){root.style.left=settings.position.left+'px';root.style.top=settings.position.top+'px';root.style.right='auto';if(root.getBoundingClientRect)keepOnScreen();}
  window.__mmAccViewLink={remove};discover();
})()
