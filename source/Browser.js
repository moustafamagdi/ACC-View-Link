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
  const settings=loadSettings();
  delete settings.links; // Old view-specific links no longer control session selection.
  let reconnectTimer=null,reconnectAttempts=0,recovery=null,connectionGeneration=0;
  function saveSettings(){try{window.localStorage?.setItem(storageKey,JSON.stringify(settings));}catch{}}
  function savePanel(){settings.pinned=pinned;settings.position={left:parseFloat(root.style.left),top:parseFloat(root.style.top)};saveSettings();}
  let current = null, previous = null, busy = false, removed = false;
  let live=null,liveTimer=null,liveGeneration=0,liveWork=Promise.resolve();
  const root = document.createElement('div');
  root.id = 'mm-acc-view-link';
  root.tabIndex=0;root.setAttribute('role','region');root.setAttribute('aria-label','ACC View Link controls');root.title='ACC View Link 1.6.2';
  let uiMode='manual',direction=settings.lastController==='acc'?'acc':'navis',content=['view','selection','both'].includes(settings.content)?settings.content:settings.includeSelection?'both':'view';
  const viewEnabled=()=>content!=='selection',sectionEnabled=()=>viewEnabled()&&includeSection.checked;
  const style=document.createElement('style');style.textContent=`
#mm-acc-view-link{position:fixed;right:18px;top:142px;z-index:2147483647;width:204px;max-width:calc(100vw - 16px);padding:8px 10px;box-sizing:border-box;border:1px solid #83b6c455;border-radius:12px;background:rgba(28,52,67,.52);color:#edf6fa;font:12px Segoe UI,Arial;box-shadow:0 2px 9px #0002;transition:background .18s,box-shadow .18s;isolation:isolate}
#mm-acc-view-link:hover,#mm-acc-view-link:focus-within,#mm-acc-view-link.mht-pinned,#mm-acc-view-link.mht-dragging{width:256px;background:rgba(24,44,59,.96);box-shadow:0 8px 25px #0004;backdrop-filter:blur(10px)}
#mm-acc-view-link *{box-sizing:border-box}
#mm-acc-view-link [hidden]{display:none!important}
#mm-acc-view-link button,#mm-acc-view-link select{font:inherit;color:inherit;cursor:pointer}
#mm-acc-view-link button:disabled,#mm-acc-view-link select:disabled{opacity:.45;cursor:default}
#mm-acc-view-link .mht-body{display:none;margin-top:12px;max-height:calc(100vh - 78px);overflow:auto;overscroll-behavior:contain}
#mm-acc-view-link:hover .mht-body,#mm-acc-view-link:focus-within .mht-body,#mm-acc-view-link.mht-pinned .mht-body,#mm-acc-view-link.mht-dragging .mht-body{display:block}
#mm-acc-view-link .mht-title{display:none}
#mm-acc-view-link:hover .mht-title,#mm-acc-view-link:focus-within .mht-title,#mm-acc-view-link.mht-pinned .mht-title,#mm-acc-view-link.mht-dragging .mht-title{display:inline}
#mm-acc-view-link:hover .mht-summary,#mm-acc-view-link:focus-within .mht-summary,#mm-acc-view-link.mht-pinned .mht-summary,#mm-acc-view-link.mht-dragging .mht-summary{display:none}
#mm-acc-view-link .mht-pin,#mm-acc-view-link .mht-close{position:absolute;top:5px;width:27px;height:27px;border:0;border-radius:6px;background:transparent}
#mm-acc-view-link .mht-pin{right:32px;font-size:11px}#mm-acc-view-link .mht-close{right:5px;font-size:20px}
#mm-acc-view-link .mht-pin[aria-pressed="true"]{background:#008f93;color:white}
#mm-acc-view-link :focus-visible{outline:2px solid #7de1e4;outline-offset:2px}
#mm-acc-view-link .mht-segments{display:flex;border:1px solid #68818f;border-radius:7px;overflow:hidden;margin:6px 0 12px}
#mm-acc-view-link .mht-segments button{flex:1;min-width:0;padding:8px 2px;border:0;border-right:1px solid #68818f;background:#ffffff08;font-size:11px;white-space:nowrap}
#mm-acc-view-link .mht-segments button:last-child{border-right:0}
#mm-acc-view-link .mht-segments button[aria-pressed="true"]{background:#009d9f;color:white;font-weight:600}
#mm-acc-view-link .mht-caption{font-size:11px;color:#cbdde7}
#mm-acc-view-link .mht-primary{width:100%;padding:9px;border:1px solid #4bc7c7;border-radius:7px;background:#008f93;font-weight:600;margin:10px 0}
#mm-acc-view-link .mht-stop{background:#a5444c;border-color:#d47b81}
#mm-acc-view-link .mht-settings{border-top:1px solid #69879766;margin-top:8px;padding-top:8px}
#mm-acc-view-link .mht-settings button{display:block;width:100%;text-align:left;padding:8px;border:0;border-radius:5px;background:transparent}
#mm-acc-view-link .mht-settings button:hover{background:#ffffff12}
#mm-acc-view-link input{accent-color:#00b0ac;vertical-align:middle;margin:0 6px 0 0}
@media(hover:none){#mm-acc-view-link{width:256px;background:rgba(24,44,59,.96)}#mm-acc-view-link .mht-body{display:block}#mm-acc-view-link .mht-title{display:inline}#mm-acc-view-link .mht-summary{display:none}}
@media(prefers-reduced-motion:reduce){#mm-acc-view-link{transition:none}}
`;root.append(style);
  const panel=document.createElement('div');panel.className='mht-body';
  const title=document.createElement('div');title.title='Drag to move';title.style.cssText='font-weight:600;line-height:21px;padding-right:50px;white-space:nowrap;cursor:grab;touch-action:none;user-select:none';root.append(title);
  const fullTitle=document.createElement('span');fullTitle.className='mht-title';fullTitle.textContent='↔ ACC View Link';
  const compactTitle=document.createElement('span');compactTitle.className='mht-summary';title.append(fullTitle,compactTitle);
  let pinned=settings.pinned===true,drag=null;
  const pin=document.createElement('button');pin.className='mht-pin';pin.textContent='Pin';pin.title=pinned?'Unpin panel':'Keep panel open';pin.setAttribute('aria-label','Keep panel open');pin.setAttribute('aria-pressed',String(pinned));root.append(pin);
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

  const close=document.createElement('button');close.className='mht-close';close.textContent='×';close.title='Close; reopen from Favorites';close.setAttribute('aria-label','Close ACC View Link');close.onclick=remove;root.append(close,panel);
  const select=document.createElement('select');select.id='mm-acc-session';select.setAttribute('aria-label','Navisworks session');select.style.cssText='width:100%;padding:8px 6px;border:1px solid #68818f;border-radius:7px;background:#243e50;margin-bottom:10px;font-size:11px';panel.append(select);
  const uiButtons=[];
  function segments(id,values,choose){const group=document.createElement('div');group.className='mht-segments';group.setAttribute('role','group');group.setAttribute('aria-label',id);const entries=values.map(([value,text])=>{const b=document.createElement('button');b.id='mm-'+id+'-'+value;b.textContent=text;b.onclick=()=>choose(value);group.append(b);uiButtons.push(b);return {value,b};});panel.append(group);return value=>entries.forEach(x=>x.b.setAttribute('aria-pressed',String(x.value===value)));}
  const modeUI=segments('mode',[['manual','Manual'],['live','Live']],async mode=>{if(busy)return;if(mode==='manual')await changeSync('off');uiMode=mode;liveUI();});
  const directionCaption=document.createElement('div');directionCaption.className='mht-caption';panel.append(directionCaption);
  const directionUI=segments('direction',[['navis','Navis → ACC'],['acc','ACC → Navis']],async value=>{if(busy)return;direction=value;settings.lastController=value;saveSettings();if(live)await changeSync(value);liveUI();});
  const contentCaption=document.createElement('div');contentCaption.className='mht-caption';panel.append(contentCaption);
  const contentUI=segments('content',[['view','View'],['selection','Selection'],['both','Both']],async value=>{if(busy)return;content=value;settings.content=value;includeSelection.checked=value!=='view';includeSelection.onchange();liveUI();await updateLiveSection();});
  const sectionLabel=document.createElement('label');sectionLabel.style.cssText='display:block;font-size:12px;margin:3px 0';
  const includeSection=document.createElement('input');includeSection.id='mm-acc-section';includeSection.type='checkbox';includeSection.checked=settings.includeSection!==false;sectionLabel.append(includeSection,document.createTextNode('Include Section Box'));panel.append(sectionLabel);
  includeSection.onchange=()=>{settings.includeSection=includeSection.checked;saveSettings();return updateLiveSection();};
  const syncSelect=document.createElement('select');syncSelect.id='mm-acc-sync';syncSelect.hidden=true;[['Off','off'],['Navis controls ACC','navis'],['ACC controls Navis','acc']].forEach(([text,value])=>syncSelect.add(new Option(text,value)));syncSelect.value='off';syncSelect.onchange=()=>changeSync(syncSelect.value);panel.append(syncSelect);
  const includeSelection=document.createElement('input');includeSelection.type='checkbox';includeSelection.id='mm-acc-selection';includeSelection.hidden=true;includeSelection.checked=content!=='view';let selectionGeneration=0;panel.append(includeSelection);
  includeSelection.onchange=()=>{++selectionGeneration;settings.includeSelection=includeSelection.checked;saveSettings();if(live){live.selectionStamp=null;live.selectionErrorStamp=null;live.selectionRetryAt=0;live.selectionWarning=null;}};
  const primary=document.createElement('button');primary.id='mm-acc-transfer';primary.className='mht-primary';panel.append(primary);
  const stopButton=document.createElement('button');stopButton.textContent='Stop sync';stopButton.hidden=true;stopButton.className='mht-primary mht-stop';stopButton.onclick=()=>changeSync('off');panel.append(stopButton);
  const footer=document.createElement('div');footer.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:6px';panel.append(footer);
  const connectionStatus=document.createElement('div');connectionStatus.setAttribute('role','status');connectionStatus.style.cssText='font-size:11px;color:#8ddace';footer.append(connectionStatus);
  const gear=document.createElement('button');gear.textContent='⚙';gear.title='Connection settings';gear.setAttribute('aria-label','Connection settings');gear.setAttribute('aria-expanded','false');gear.style.cssText='border:0;background:transparent;padding:4px;font-size:18px';footer.append(gear);
  const actions=document.createElement('div');actions.className='mht-settings';actions.hidden=true;panel.append(actions);gear.onclick=()=>{actions.hidden=!actions.hidden;gear.setAttribute('aria-expanded',String(!actions.hidden));};
  root.onpointerleave=()=>{if(!pinned&&!drag){actions.hidden=true;gear.setAttribute('aria-expanded','false');if(root.contains?.(document.activeElement))document.activeElement.blur?.();}};
  const resumeLabel=document.createElement('label');resumeLabel.style.cssText='display:block;font-size:11px;padding:6px 0';const autoResume=document.createElement('input');autoResume.type='checkbox';autoResume.id='mm-acc-auto-resume';autoResume.checked=settings.autoResume===true;autoResume.onchange=()=>{settings.autoResume=autoResume.checked;saveSettings();};resumeLabel.append(autoResume,document.createTextNode('Resume after reconnect'));actions.append(resumeLabel);
  const status=document.createElement('div');status.setAttribute('role','status');status.style.cssText='margin-top:7px;font-size:11px;line-height:1.4;overflow-wrap:anywhere';status.hidden=true;
  const buttons=[];
  function remove() { removed = true;++connectionGeneration;clearTimeout(reconnectTimer);reconnectTimer=null;recovery=null;changeSync('off');document.removeEventListener?.('visibilitychange',visibilityChanged);window.removeEventListener?.('pagehide',pageLeaving);window.removeEventListener?.('resize',keepOnScreen);panelObserver?.disconnect();root.remove(); }
  function say(message) { if (!removed){status.textContent=message;status.hidden=/^(Connected|LIVE|Live sync stopped|Connection restored)/.test(message);compactTitle.textContent=(live?'● ':'↔ ')+(direction==='navis'?'Navis → ACC':'ACC → Navis');compactTitle.title=message;} }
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
  function sectionReady(){if(sectionEnabled()&&!current?.sectionTransfer)throw Error('Section transfer needs Navisworks ACC View Link 1.1. Restart Navisworks after updating.');}
  function smartSection(){return viewer.getExtension?.('Autodesk.SmartSection');}
  function effectivePlanes(){
    // Docs FloorSelector keeps two inactive planes at -1e20 even with no floor selected.
    const floor=viewer.impl?.getCutPlaneSet?.('Autodesk.AEC.FloorSelector')||[];
    const inactive=p=>floor.some(q=>q.x===p.x&&q.y===p.y&&q.z===p.z&&q.w===p.w&&q.w<-1e19);
    const planes=(viewer.getCutPlanes()||[]).filter(p=>!inactive(p));
    // Viewer clips n·x+w > 0. Same-facing parallel planes intersect at the
    // greatest normalized w: keep that bound, including an active floor bound.
    // Do not discard arbitrary extra planes or merge opposite-facing normals.
    const reduced=[];
    for(const p of planes){
      const length=Math.hypot(p.x,p.y,p.z);
      if(![p.x,p.y,p.z,p.w].every(Number.isFinite)||length<1e-10)throw Error('Invalid section plane.');
      const q={x:p.x/length,y:p.y/length,z:p.z/length,w:p.w/length};
      const same=reduced.find(r=>Math.hypot(q.x-r.x,q.y-r.y,q.z-r.z)<1e-12);
      if(same){if(q.w>same.w)Object.assign(same,q);}else reduced.push(q);
    }
    if(reduced.length>6)throw Error('More than 6 independent clipping planes. Clear the floor selection or extra section planes, then retry.');
    return reduced;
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
  const sectionSet='Autodesk.Viewing.Extension.Section.SectionTool';
  function activeFloor(){
    return (viewer.impl?.getCutPlaneSet?.('Autodesk.AEC.FloorSelector')||[]).filter(p=>p.w>=-1e19);
  }
  function namedCuts(){
    const impl=viewer.impl;
    if(!impl?.getCutPlaneSets||!impl.getCutPlaneSet||!impl.setCutPlaneSet)return null;
    const names=impl.getCutPlaneSets();
    if(!Array.isArray(names)||!names.every(n=>typeof n==='string'))return null;
    return new Map(names.map(n=>[n,(impl.getCutPlaneSet(n)||[]).map(p=>p.clone?.()||{...p})]));
  }
  function sectionMatches(section){
    const o=offset(),s=unitScale();
    const actual=checkedPlanes(readSection()),expected=checkedPlanes(section),anchor=viewer.getState({viewport:true}).viewport.target.map((x,i)=>(Number(x)+o[i])*s);
    const same=(p,q)=>p.slice(0,3).every((x,i)=>Math.abs(x-q[i])<1e-7)&&Math.abs(p[3]-q[3]+p.slice(0,3).reduce((sum,x,i)=>sum+(x-q[i])*anchor[i],0))<1e-5;
    return actual.length===expected.length&&expected.every(p=>actual.some(q=>same(p,q)));
  }
  function applySection(section){
    const o=offset(),s=unitScale(),T=window.THREE||window.Autodesk?.Viewing?.Private?.THREE;if(!T?.Vector4)throw Error('Viewer section vectors are unavailable.');
    const local=checkedPlanes(section).map(p=>[p[0],p[1],p[2],p[3]/s+p[0]*o[0]+p[1]*o[1]+p[2]*o[2]]),smart=smartSection();
    if(smart){
      if(typeof smart.restoreToolState!=='function')throw Error('This Docs section version is not supported.');
      viewer.setCutPlanes([]);
      const box=smartBox(local,T),planes={planes:local.map(plane=>({plane}))};
      smart.restoreToolState(box||planes,'1.0.0');
      if(box&&!sectionMatches(section))smart.restoreToolState(planes,'1.0.0');
    }else{
      // The classic Section tool owns a separate set. Updating only the
      // default set would intersect the new box with the previous one.
      const sets=namedCuts();
      if(sets?.get(sectionSet)?.length)viewer.impl.setCutPlaneSet(sectionSet,null);
      viewer.setCutPlanes(local.map(p=>new T.Vector4(...p)));
    }
    if(!sectionMatches(section))throw Error('ACC clipping differs from Navisworks. Clear the existing ACC section and retry.');
  }
  function snapshot(withSection){
    const result={state:viewer.getState({viewport:true}),section:withSection?readSection():null},smart=smartSection();
    if(withSection)result.sets=namedCuts();
    if(withSection&&smart){const state={};smart.getToolState(state,'1.0.0');result.smartState=structuredClone(state[smart.TOOL_SCHEMA]||null);}
    return result;
  }
  function restore(saved){
    if(viewer.restoreState(saved.state,{viewport:true},true)===false)throw Error('ACC could not restore this view.');
    if(Object.prototype.hasOwnProperty.call(saved,'smartState')){viewer.setCutPlanes([]);smartSection().restoreToolState(saved.smartState,'1.0.0');}
    if(saved.sets){
      const current=namedCuts();
      for(const name of current.keys())if(name!=='Autodesk.AEC.FloorSelector'&&!saved.sets.has(name))viewer.impl.setCutPlaneSet(name,null);
      for(const [name,planes] of saved.sets){
        if(name==='Autodesk.AEC.FloorSelector')continue;
        const now=current.get(name);
        if(!now||now.length!==planes.length||planes.some((p,i)=>['x','y','z','w'].some(k=>p[k]!==now[i][k])))viewer.impl.setCutPlaneSet(name,planes);
      }
    }else if(saved.section&&!Object.prototype.hasOwnProperty.call(saved,'smartState'))applySection(saved.section);
    if((saved.sets||Object.prototype.hasOwnProperty.call(saved,'smartState'))&&!sectionMatches(saved.section))throw Error('ACC could not restore the original clipping.');
  }
  async function call(session, path, data,liveId) {
    const r = await fetch('http://localhost:' + session.port + path, {
      method: data === undefined ? 'GET' : 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'X-MHT-Token': token, 'X-MHT-Binding': session.binding || '', ...(liveId?{'X-MHT-Sync':liveId}:{}), ...(data === undefined ? {} : {'Content-Type':'application/json'}) },
      body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(path === '/status' ? 2200 : path === '/selection/find' ? 60000 : 12000)
    });
    const value = await r.json(); if (!r.ok){const e=Error(value.error || 'Transfer failed');e.status=r.status;throw e;} return value;
  }
  function sessionMatches(s,link){return !!link&&!!s.documentKey&&s.documentKey===link.documentKey&&s.revision===link.revision&&s.navisVersion===link.navisVersion;}
  async function sessions(){return (await Promise.all([18762,18763,18764,18765,18766].map(async port=>{try{const s=await call({port},'/status');return s.ready?{...s,port}:null;}catch{return null;}}))).filter(Boolean);}
  function populate(found,chosen){
    select.replaceChildren();select.add(new Option('Choose matching Navisworks model',''));
    found.forEach((s,i)=>select.add(new Option(s.name+(s.navisVersion?' · Manage '+s.navisVersion:'')+' · '+s.process,String(i))));
    current=chosen||null;select.value=current?String(found.indexOf(current)):'';
    select.onchange=async()=>{await changeSync('off',false);current=select.value===''?null:found[Number(select.value)];previous=null;connectionStatus.textContent=current?'Connected · Manual mode':'Choose a model';say(current?'Connected · selection matches automatically by IFC GUID or UniqueId.':'Choose a Navisworks session.');};
  }
  async function discover(){
    const epoch=++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;await changeSync('off',false);
    say('Finding Navisworks sessions…');const found=await sessions();if(removed||epoch!==connectionGeneration)return;
    const matches=current?found.filter(s=>s.binding===current.binding&&s.process===current.process):[];
    const chosen=matches.length===1?matches[0]:found.length===1?found[0]:null;
    populate(found,chosen);connectionStatus.textContent=chosen?'Connected · Manual mode':'Choose a Navisworks session';
    say(chosen?'Connected · automatic element matching; no saved view link needed.':found.length?'Choose a Navisworks session.':'Open ACC View Link in Navisworks, then Refresh sessions.');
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
  function nativeKey(item){return JSON.stringify([item.sourceKey,item.path,item.guid,item.signature]);}
  function selectionReady(){validate();if(!current?.selectionTransfer)throw Error('Selection transfer requires the updated Navisworks plugin.');if(!current?.automaticSelection)throw Error('Update Navisworks ACC View Link to 1.6.2 for automatic selection.');}
  function accSelectionGroups(){
    const groups=typeof viewer.getAggregateSelection==='function'?viewer.getAggregateSelection():
      initialModels.length===1&&typeof viewer.getSelection==='function'?[{model:viewer.model,selection:viewer.getSelection()}]:null;
    if(!Array.isArray(groups))throw Error('ACC selection is unavailable. Destination selection was not changed.');
    return groups.map(group=>{
      const ids=group?.selection??group?.selectionSet;
      if(!group?.model||!initialModels.includes(group.model)||!Array.isArray(ids)||ids.some(id=>!Number.isInteger(id)||id<0))
        throw Error('ACC selection format is unsupported. Destination selection was not changed.');
      return {model:group.model,ids:ids.slice()};
    });
  }
  function selectedACC(){const items=accSelectionGroups().flatMap(group=>group.ids.map(id=>({model:group.model,id})));if(items.length>64)throw Error('Select no more than 64 elements.');return items;}
  function externalMap(model){if(!externalMaps.has(model)){const promise=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('ACC identity map timed out.')),10000);const done=v=>{clearTimeout(timer);resolve(v);},fail=()=>{clearTimeout(timer);reject(Error('ACC identity map unavailable.'));};if(model.getExternalIdMappingAsync)model.getExternalIdMappingAsync().then(done,fail);else if(model.getExternalIdMapping)model.getExternalIdMapping(done,fail);else fail();}).catch(e=>{externalMaps.delete(model);throw e;});externalMaps.set(model,promise);}return externalMaps.get(model);}
  function propertyIdentities(p){
    const keys=new Set();if(typeof p.externalId==='string'&&p.externalId.length>=20)keys.add('uid:'+p.externalId.trim().toLowerCase());
    for(const prop of p.properties||[]){const category=String(prop.displayCategory||'').toLowerCase();if(category.includes('type')||category.includes('symbol'))continue;const n=String(prop.displayName||prop.attributeName||'').replace(/[ _]/g,'').toLowerCase();const kind=n==='ifcguid'||n==='globalid'?'ifc:':n==='uniqueid'&&!p.externalId?'uid:':null;
      if(kind&&typeof prop.displayValue==='string'){const v=prop.displayValue.trim();if(v.length>=20&&v.length<=128)keys.add(kind+(kind==='uid:'?v.toLowerCase():v));}}
    return [...keys];
  }
  function properties(model,id){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('ACC properties timed out.')),12000);model.getProperties(id,p=>{clearTimeout(timer);resolve(p);},()=>{clearTimeout(timer);reject(Error('ACC properties unavailable.'));});});}
  let autoIndexPromise=null;
  function automaticIndex(){
    if(!autoIndexPromise)autoIndexPromise=(async()=>{
      const index=new Map(),add=(key,model,id)=>{if(!index.has(key))index.set(key,[]);const values=index.get(key);if(!values.some(x=>x.model===model&&x.id===id))values.push({model,id});};
      for(const model of initialModels){const map=await externalMap(model),ids=[...new Set(Object.values(map).filter(Number.isInteger))];
        for(const [key,id] of Object.entries(map))if(key.length>=20&&Number.isInteger(id))add('uid:'+key.toLowerCase(),model,id);
        if(typeof model.getBulkProperties!=='function')throw Error('ACC bulk properties unavailable; automatic identity matching cannot run.');
        for(let start=0;start<ids.length;start+=1000){if(removed)throw Error('Panel closed.');const batch=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('ACC identity properties timed out.')),12000);model.getBulkProperties(ids.slice(start,start+1000),{propFilter:['IfcGUID','IFC GUID','GlobalId','UniqueId','Unique ID']},p=>{clearTimeout(timer);resolve(p);},()=>{clearTimeout(timer);reject(Error('ACC identity properties unavailable.'));});});
          for(const p of batch)for(const key of propertyIdentities(p))add(key,model,p.dbId);
        }
      }return index;
    })().catch(e=>{autoIndexPromise=null;throw e;});return autoIndexPromise;
  }
  async function transferSelection(direction,owner){
    let finished=false,heartbeat=null;
    const beat=async()=>{if(finished||removed||live!==owner)return;try{await call(owner.session,'/sync/heartbeat',{id:owner.id});}catch(e){if(!finished&&live===owner)await suspendConnection(owner,e);return;}if(!finished&&live===owner)heartbeat=setTimeout(beat,2000);};
    if(owner)heartbeat=setTimeout(beat,2000);
    try{return await transferSelectionCore(direction,owner);}finally{finished=true;clearTimeout(heartbeat);}
  }
  async function transferSelectionCore(direction,owner){
    selectionReady();if(owner){owner.attemptSelectionStamp=null;if(Date.now()<(owner.selectionRetryAt||0))return;}const session=current,generation=liveGeneration,option=selectionGeneration;
    const valid=()=>{validate();return !removed&&current===session&&generation===liveGeneration&&(!owner||(live===owner&&option===selectionGeneration&&includeSelection.checked));};
    if(direction==='navis'){
      const packet=await call(session,'/selection',undefined,owner?.id);if(!valid())return;if(packet.revision!==session.revision)throw Error('Model revision changed. Refresh sessions.');
      const stamp=JSON.stringify(packet.items.map(nativeKey));if(owner){owner.attemptSelectionStamp=stamp;if(owner.selectionStamp===stamp||owner.selectionErrorStamp===stamp)return;}
      const groups=new Map(),index=packet.items.length?await automaticIndex():null;if(!valid())return;
      for(const native of packet.items){const matches=[];for(const key of native.identities||[])for(const item of index.get(key)||[])if(!matches.some(x=>x.model===item.model&&x.id===item.id))matches.push(item);
        if(matches.length!==1)throw Error(matches.length?'Element identity occurs more than once in ACC. Use a view with a unique counterpart.':'No matching IFC GUID or UniqueId in ACC. Destination selection was not changed.');
        const {model,id}=matches[0];if(!groups.has(model))groups.set(model,[]);if(!groups.get(model).includes(id))groups.get(model).push(id);
      }
      if(!valid())return;const latest=await call(session,'/status');if(!valid())return;if(latest.binding!==session.binding||latest.revision!==session.revision)throw Error('Navisworks model changed during matching. Refresh sessions.');
      const target=initialModels.map(model=>({model,ids:groups.get(model)||[]})),before=accSelectionGroups();
      if(typeof viewer.setAggregateSelection!=='function')throw Error('This ACC viewer cannot apply aggregate selection.');
      try{viewer.setAggregateSelection(target,true);const actual=accSelectionGroups();if(target.some(t=>JSON.stringify([...t.ids].sort((a,b)=>a-b))!==JSON.stringify(actual.filter(g=>g.model===t.model).flatMap(g=>g.ids).sort((a,b)=>a-b))))throw Error('ACC could not select all requested elements (selection may be locked).');}catch(e){viewer.setAggregateSelection(before,true);throw e;}
      if(owner)owner.selectionStamp=stamp;
    }else{
      const selected=selectedACC(),stamp=JSON.stringify(selected.map(x=>[accKey(x.model),x.id]));if(owner){owner.attemptSelectionStamp=stamp;if(owner.selectionStamp===stamp||owner.selectionErrorStamp===stamp)return;}
      const queries=[];for(const item of selected){const ids=propertyIdentities(await properties(item.model,item.id));if(!valid())return;if(!ids.length)throw Error('Selected ACC element has no supported shared identity.');queries.push({identities:ids});}
      const found={items:[],revision:session.revision};for(const query of queries){const part=await call(session,'/selection/find',{items:[query]},owner?.id);if(!valid())return;if(part.revision!==session.revision)throw Error('Model revision changed. Refresh sessions.');for(const item of part.items)if(!found.items.some(x=>nativeKey(x)===nativeKey(item)))found.items.push(item);}if(!valid())return;
      if(found.revision!==session.revision)throw Error('Model revision changed. Refresh sessions.');
      await call(session,'/selection',found,owner?.id);if(owner&&valid())owner.selectionStamp=stamp;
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
    if(p.section){
      const expected=checkedPlanes(p.section),floor=activeFloor();
      // A floor can remain enabled only if the requested box already
      // implies each floor bound. Never silently change the selected level.
      const origin=offset(),scale=unitScale();
      for(const f of floor){
        const length=Math.hypot(f.x,f.y,f.z),n=[f.x/length,f.y/length,f.z/length];
        const w=(f.w/length-n.reduce((sum,x,i)=>sum+x*origin[i],0))*scale;
        if(!expected.some(q=>Math.hypot(...n.map((x,i)=>x-q[i]))<1e-12&&q[3]>=w-1e-8))
          throw Error('ACC floor selection conflicts with the requested section. Clear the selected level in ACC and retry.');
      }
    }
    const o=offset(),scale=unitScale(),before=snapshot(!!p.section),vp=structuredClone(before.state.viewport);
    Object.assign(vp,{eye:p.eye.map((x,i)=>x/scale-o[i]),target:p.target.map((x,i)=>x/scale-o[i]),up:p.up.slice(),projection:p.orthographic?'orthographic':'perspective',isOrthographic:!!p.orthographic,worldUpVector:[0,0,1]});
    if(p.orthographic){vp.orthographicHeight=p.height/scale;delete vp.fieldOfView;}else{vp.fieldOfView=p.fov;delete vp.orthographicHeight;}
    vp.pivotPoint=vp.target.slice();vp.distanceToOrbit=Math.hypot(...p.target.map((x,i)=>x-p.eye[i]))/scale;
    try{restore({state:{viewport:vp},section:p.section});if(!keepUndo)previous=before;else if(p.section&&previous&&!previous.section){previous.section=before.section;if(Object.prototype.hasOwnProperty.call(before,'smartState'))previous.smartState=before.smartState;}}catch(e){
      try{restore(before);}catch(rollback){throw Error(e.message+' Restore failed: '+rollback.message);}
      throw e;
    }
  }
  function equivalent(a,b){
    const near=(x,y,t)=>Array.isArray(x)&&Array.isArray(y)&&x.length===y.length&&x.every((v,i)=>Math.abs(v-y[i])<t);
    if(a.orthographic!==b.orthographic||!near(a.target,b.target,1e-5)||!near(a.up,b.up,1e-7))return false;
    if(a.orthographic){const dir=p=>{const d=p.target.map((x,i)=>x-p.eye[i]),n=Math.hypot(...d);return d.map(x=>x/n);};if(Math.abs(a.height-b.height)>Math.max(1e-6,a.height*1e-8)||!near(dir(a),dir(b),1e-7))return false;}
    else if(Math.abs(a.fov-b.fov)>1e-6||!near(a.eye,b.eye,1e-5))return false;
    if(!a.section)return true;if(!b.section)return false;
    const ap=checkedPlanes(a.section),bp=checkedPlanes(b.section);return ap.length===bp.length&&ap.every(p=>bp.some(q=>near(p.slice(0,3),q.slice(0,3),1e-7)&&Math.abs(p[3]-q[3]+p.slice(0,3).reduce((sum,x,i)=>sum+(x-q[i])*a.target[i],0))<1e-5));
  }
  function liveUI(){select.disabled=busy||!!live;includeSection.disabled=busy||!viewEnabled();sectionLabel.hidden=!viewEnabled();uiButtons.forEach(b=>b.disabled=busy);if(live){uiMode='live';direction=live.mode;}modeUI(uiMode);directionUI(direction);contentUI(content);directionCaption.textContent=uiMode==='live'?'Controller':'Direction';contentCaption.textContent=uiMode==='live'?'Sync content':'Transfer content';stopButton.hidden=syncSelect.value==='off';primary.hidden=!stopButton.hidden;primary.disabled=busy;primary.textContent=uiMode==='live'?'Start sync':'Transfer →';compactTitle.textContent=(live?'● ':'↔ ')+(direction==='navis'?'Navis → ACC':'ACC → Navis');}
  function updateLiveSection(){
    if(!live)return Promise.resolve();
    const owner=live,enabled=sectionEnabled(),generation=++liveGeneration;clearTimeout(liveTimer);liveTimer=null;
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
    if(mode!=='off'){direction=mode;uiMode='live';}
    if(announce){++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;}
    const generation=++liveGeneration;clearTimeout(liveTimer);liveTimer=null;syncSelect.value=mode;liveUI();
    liveWork=liveWork.then(async()=>{
      const old=live;live=null;liveUI();if(old)try{await call(old.session,'/sync/stop',{id:old.id});}catch(e){if(!recoverable(e))throw e;}
      if(generation!==liveGeneration)return;
      if(mode==='off'||removed){syncSelect.value='off';connectionStatus.textContent=current?'Connected · Manual mode':'Disconnected';if(announce)say('Live sync stopped · Manual mode');return;}
      if(busy)throw Error('Wait for the current transfer to finish.');
      validate();sectionReady();if(!current?.liveSync)throw Error('Live sync needs ACC View Link 1.2 in Navisworks.');
      if(document.hidden)throw Error('Keep the ACC tab visible to start live sync.');
      const session=current,result=await call(session,'/sync/start',{direction:mode,includeSection:sectionEnabled()});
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
      if(!viewEnabled())await call(owner.session,'/sync/heartbeat',{id:owner.id});
      else if(owner.mode==='navis'){
        const p=await call(owner.session,'/camera',undefined,owner.id);
        if(live!==owner||generation!==liveGeneration||removed)return;
        validate();if(!equivalent(p,read())){apply(p,owner.baseline);owner.baseline=true;}
      }else await call(owner.session,'/camera',read(),owner.id);
      if(includeSelection.checked&&live===owner&&generation===liveGeneration){
        try{await transferSelection(owner.mode,owner);if(live===owner&&generation===liveGeneration&&owner.attemptSelectionStamp===owner.selectionStamp&&owner.selectionWarning){owner.selectionWarning=null;owner.selectionErrorStamp=null;connectionStatus.textContent='Connected · Live';say(owner.mode==='navis'?'LIVE · Navis controls ACC':'LIVE · ACC controls Navis');}}
        catch(e){
          if(live!==owner||generation!==liveGeneration)return;
          if(recoverable(e)||e.name==='TypeError'||e.name==='AbortError'||(e.status&&e.status!==400)||/model.*changed|revision.*changed|session.*changed|ownership|update navisworks/i.test(e.message))throw e;
          owner.selectionErrorStamp=owner.attemptSelectionStamp;owner.selectionRetryAt=owner.attemptSelectionStamp?0:Date.now()+3000;owner.selectionWarning=e.message;
          connectionStatus.textContent='Connected · Live · selection skipped';say('Selection skipped · '+e.message+' Other enabled sync continues. Choose another element or change the content option to retry.');
        }
      }
      if(live===owner&&generation===liveGeneration)liveTimer=setTimeout(()=>tick(owner),300);
    }catch(e){if(live===owner&&generation===liveGeneration){await suspendConnection(owner,e);}}
  }
  function visibilityChanged(){if(document.hidden){if(live)suspendConnection(live,Error('ACC tab hidden; updates paused.'));}else if(recovery)scheduleReconnect();}
  function pageLeaving(){clearTimeout(reconnectTimer);recovery=null;const owner=live;++liveGeneration;clearTimeout(liveTimer);live=null;if(owner)fetch('http://localhost:'+owner.session.port+'/sync/stop',{method:'POST',keepalive:true,headers:{'X-MHT-Token':token,'X-MHT-Binding':owner.session.binding,'Content-Type':'application/json'},body:JSON.stringify({id:owner.id})}).catch(()=>{});}
  document.addEventListener?.('visibilitychange',visibilityChanged);window.addEventListener?.('pagehide',pageLeaving);
  function button(text, action, needsSession=true, secondary=false) {
    const b=document.createElement('button'); b.textContent=text;
    b.onclick=async()=>{
      if(busy)return; if(needsSession&&!current){say('Choose a Navisworks model first.');return;}
      if(text!=='Reconnect'){++connectionGeneration;clearTimeout(reconnectTimer);recovery=null;}
      busy=true;buttons.forEach(x=>x.disabled=true);select.disabled=true;includeSection.disabled=true;
      try {await changeSync('off',false);if(needsSession)validate();const result=await action();if(result)say(result);} catch(e) {if(e.name==='TypeError'||e.name==='TimeoutError'||e.status===503)await suspendConnection(null,e);else say(e.message);}
      finally{busy=false;buttons.forEach(x=>x.disabled=false);liveUI();}
    }; buttons.push(b);actions.append(b);
  }
  button('Refresh sessions',discover,false,true);
  button('Reconnect',async()=>{if(!recovery&&current)recovery={session:current,mode:'off'};reconnectAttempts=0;if(recovery)await reconnect();else await discover();},false,true);
  primary.onclick=async()=>{
    if(busy)return;if(uiMode==='live')return changeSync(direction);
    if(!current){say('Choose a Navisworks model first.');return;}
    const target=direction,withView=viewEnabled(),withSelection=content!=='view';busy=true;liveUI();buttons.forEach(b=>b.disabled=true);
    try{await changeSync('off',false);validate();
      if(withView){sectionReady();if(target==='navis'){const p=await call(current,'/camera'+(includeSection.checked?'?includeSection=1':''));if(removed)return;apply(p);}else await call(current,'/camera',read());}
      if(withSelection)try{await transferSelection(target);}catch(e){if(withView&&!recoverable(e)){say('View transferred; selection failed: '+e.message);return;}throw e;}
      say('Done · '+(target==='navis'?'Navis → ACC':'ACC → Navis')+' · '+content);
    }catch(e){if(recoverable(e))await suspendConnection(null,e);else say(e.message);}
    finally{busy=false;buttons.forEach(b=>b.disabled=false);liveUI();}
  };
  panel.append(status);document.body.append(root);panelClass();liveUI();
  if(settings.position&&Number.isFinite(settings.position.left)&&Number.isFinite(settings.position.top)){root.style.left=settings.position.left+'px';root.style.top=settings.position.top+'px';root.style.right='auto';if(root.getBoundingClientRect)keepOnScreen();}
  window.__mmAccViewLink={remove};discover();
})()
