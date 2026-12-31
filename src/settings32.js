import {padGuide32} from './gamepad32.js'
import {createConfigStore} from './engine-platform.js'
const key='aegis.settings.32'
const configStore=createConfigStore(key)
const levels=['low','medium','high','ultra','rt4k']
const presetValues={
 low:   [60,0,0,0,0,0,1,0,false,false],
 medium:[75,1,0,1,1,0,4,0.1,false,true],
 high:  [90,2,2,1,1,0,8,0.15,true,true],
 ultra: [100,4,4,2,2,2,16,0.3,true,true],
 rt4k:  [2160,5,8,2,2,3,16,0.4,true,true]
}
const fields=['resolution','shadows','aa','reflections','clouds','rayTracing','anisotropy','sharpen','occlusion','bloom']
function defaults(preset){
 return {preset,...Object.fromEntries(fields.map((n,i)=>[n,presetValues[preset][i]]))}
}
// Pure benchmark statistics calculator (avg FPS & 1%-low FPS — Item 100, unit-testable)
export function computeBenchmarkStats(frameMsList){
  const valid=(frameMsList||[]).filter(v=>Number.isFinite(v)&&v>0.1&&v<500)
  if(!valid.length)return {avgFps:0,onePercentLowFps:0,frames:0}
  const avgMs=valid.reduce((s,v)=>s+v,0)/valid.length
  const sorted=[...valid].sort((a,b)=>b-a)
  const cut=Math.max(1,Math.ceil(sorted.length*0.01))
  const worstAvgMs=sorted.slice(0,cut).reduce((s,v)=>s+v,0)/cut
  return {
    avgFps:Math.round(1000/avgMs),
    onePercentLowFps:Math.round(1000/worstAvgMs),
    frames:valid.length
  }
}

const fresh=()=>({
 video:{...defaults('high'),adaptive:true,meter:false,frameGen:true,autoRepairCity:true,radialBlur:true,cloudRibbons:true},
 audio:{master:1,ambience:1,flight:1,effects:1,ui:1,muted:false,adaptiveMusic:true},
 controls:{sensitivity:1,deadzone:.16,invertY:false,enabled:true,quadControls:true}
})
const by=id=>document.getElementById(id)
const audioRows=[['master','Master volume','All in-game audio'],['ambience','Ambience','Wind, water and rides'],['flight','Flight','Turbines, boost and tricks'],['effects','Effects','Attacks, debris and impacts'],['ui','Interface','Menus and suit assembly']]
const cap=s=>s[0].toUpperCase()+s.slice(1)
const selectOptions={
 resolution:[[2160,'4K (3840×2160)'],[150,'150% (Super)'],[125,'125% (High)'],[100,'100%'],[90,'90%'],[75,'75%'],[60,'60%'],[50,'50%']],
 rayTracing:[[3,'Ultra (SSR+RTGI)'],[2,'High (SSR+GI)'],[1,'Medium (SSR)'],[0,'Off']],
 shadows:[[5,'8K (Desktop)'],[4,'4K (Extreme)'],[3,'2K (Ultra)'],[2,'1.5K (High)'],[1,'1K (Low)'],[0,'Off']],
 aa:[[8,'8× MSAA'],[4,'4× MSAA'],[2,'2× MSAA'],[0,'Off']],
 anisotropy:[[16,'16×'],[8,'8×'],[4,'4×'],[1,'1×']],
 reflections:[[2,'Full'],[1,'Reduced'],[0,'Sky only']],
 clouds:[[2,'Full'],[1,'Reduced'],[0,'Off']]
}
export function readOptions(){
 const s=fresh()
 if(globalThis.matchMedia?.('(pointer:coarse)').matches){Object.assign(s.video,defaults('medium'));s.video.adaptive=true}
 try{
  const d=configStore.read()
  if(!d)return s
  for(const group in s)for(const id in s[group]){
    const v=d[group]?.[id]
    if(typeof v!==typeof s[group][id])continue
    if(id==='preset'){if(levels.includes(v))s.video.preset=v;continue}
    if(Object.hasOwn(selectOptions,id)&&!selectOptions[id].some(([n])=>v===n))continue
    if(typeof v==='number'&&!Number.isFinite(v))continue
    if(group==='audio'&&typeof v==='number'&&(v<0||v>1))continue
    if(id==='sharpen'&&(v<0||v>1))continue
    if(id==='deadzone'&&(v<.04||v>.35)||id==='sensitivity'&&(v<.3||v>2.5))continue
    s[group][id]=v
  }
 }catch{}
 return s
}
const ico=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>'
const check=(id,title,sub='')=>'<label class="s-row"><span>'+title+(sub?'<small>'+sub+'</small>':'')+'</span><input id="opt-'+id+'" type="checkbox" role="switch"></label>'
const range=(id,title,sub,min=0,max=100,step=1)=>'<label class="s-row s-track"><span>'+title+'<small>'+sub+'</small></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="opt-'+id+'"><output for="opt-'+id+'"></output></label>'
const select=(id,title)=>'<label class="s-row"><span>'+title+'</span><select id="opt-'+id+'">'+selectOptions[id].map(([n,txt])=>'<option value="'+n+'">'+txt+'</option>').join('')+'</select></label>'
const tabs={general:'General',video:'Graphics',audio:'Audio',controls:'Controller'}
const icons={general:'M10 2h4l.6 2.8 1.8 1 2.7-.85 2 3.5-2.1 2v3.1l2.1 2-2 3.5-2.7-.85-1.8 1L14 22h-4l-.6-2.8-1.8-1-2.7.85-2-3.5 2.1-2v-3.1l-2.1-2 2-3.5 2.7.85 1.8-1ZM12 8.7a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6Z',video:'M3 4h18v13H3zM8 21h8M12 17v4M7 13l3-3 2 2 5-5',audio:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',controls:'M7 6h10c3 0 4 4 5 10 0 4-3 4-5 1l-2-2H9l-2 2c-2 3-5 3-5-1C3 10 4 6 7 6zM6 11h4m-2-2v4m7-1h.1m2-2h.1'}
export function makeOptions({model,sound,graphics,muted,meter,before,onBenchmark,onExportProfile,onImportProfile,onSettingChange,onResetGeneral}){
 const dlg=by('settings32')
 let tab='general',pad='',family='xbox',origin
 const video=()=>model.video
 const choose=p=>{if(levels.includes(p)){Object.assign(video(),defaults(p));sync();applyVideo();persist()}}
 dlg.innerHTML=`
 <div class="s-shell">
  <div class="s-top"><div>${ico('wing')}<h2 id="s-title">Settings</h2></div>
    <button id="closeSettings" title="Close [Esc]" aria-label="Close settings">${ico('x')}</button>
  </div>
  <div class="s-tabs" role="tablist" aria-label="Settings">
   ${Object.keys(tabs).map(t=>'<button id="s-tab-'+t+'" role="tab" aria-controls="s-'+t+'" data-tab="'+t+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[t]+'"/></svg>'+tabs[t]+'</button>').join('')}
  </div>
  <section id="s-general" role="tabpanel" aria-labelledby="s-tab-general">
    <div class="s-kicker">Environment &amp; Quick Controls</div>
    <div id="s-quick-grid" class="s-quick-grid"></div>
    <p class="s-note">Shortcuts: <kbd>,</kbd> Settings · <kbd>N</kbd> City light · <kbd>O</kbd> Weather · <kbd>M</kbd> Mute</p>
  </section>
  <section id="s-video" role="tabpanel" aria-labelledby="s-tab-video" hidden>
    <div class="s-kicker">Quality preset <span id="s-size"></span></div>
    <div class="s-presets">${levels.map((p,i)=>'<button data-preset="'+p+'"><i style="--level:'+(i+1)+'"></i>'+(p==='rt4k'?'RT 4K':cap(p))+'</button>').join('')}</div>
    <div class="s-pairs">
     ${select('resolution','Resolution')}${select('rayTracing','Ray tracing')}
     ${select('shadows','Shadows')}${select('aa','Anti-aliasing')}
     ${select('anisotropy','Texture filtering')}${select('reflections','Reflections')}
     ${select('clouds','Cloud detail')}${check('occlusion','Contact shadows')}
     ${check('bloom','Bloom')}${check('meter','FPS counter')}
     ${check('frameGen','Frame Generation (2×)','Alternating depth-reprojected frames for smoother motion & lower GPU load.')}
     ${check('radialBlur','Speed radial blur')}${check('cloudRibbons','Mid-altitude cloud ribbons')}
    </div>
    ${range('sharpen','Image sharpening (CAS)','Edge-aware sharpness for 4K & supersampling',0,100,5)}
    ${check('adaptive','Adaptive resolution','Lower render scale during sustained frame drops.')}
    ${check('autoRepairCity','Auto-Repair City (Damage Control)','Deploy yellow welding drones to rebuild destroyed billboards & landmarks.')}
    <div class="s-kicker">Benchmark & Profile Transfer <span id="s-bench-result"></span></div>
    <div class="s-util-row">
      <button type="button" id="s-bench">Run 30s Skyline Benchmark</button>
      <button type="button" id="s-export">Export Profile JSON</button>
      <button type="button" id="s-import">Import Profile JSON</button>
      <input type="file" id="s-import-file" accept=".json,application/json" hidden>
    </div>
  </section>
  <section id="s-audio" role="tabpanel" aria-labelledby="s-tab-audio" hidden>
    ${audioRows.map(a=>range(...a)).join('')}
    ${check('adaptiveMusic','Adaptive combat music','Dynamic industrial/rock stems during Bosses, Overdrive, and F1 final laps.')}
    ${check('muted','Mute all','Keep your individual levels.')}
  </section>
  <section id="s-controls" role="tabpanel" aria-labelledby="s-tab-controls" hidden>
    <div class="s-pairs">${check('enabled','Controller input')}${check('invertY','Invert look Y')}</div>
    ${check('quadControls','Four-Quadrant Quick Controls','Bind Missile Salvo [F], Unibeam [1], Shield/Parry [K], and Melee Rush [J] instantly.')}
    ${range('sensitivity','Look sensitivity','Right stick',30,250,5)}
    ${range('deadzone','Stick dead zone','Increase if the camera drifts',4,35)}
    <div class="s-kicker">Button guide <span id="s-pad"></span></div>
    <div id="s-layout"><button data-family="xbox">Xbox</button><button data-family="ps">PlayStation</button></div>
    <dl id="s-guide"></dl>
  </section>
  <div class="s-bottom"><button id="s-reset">${ico('restore')}Reset tab</button><small id="s-save">Saved on this device</small><button id="s-done">Done</button></div>
 </div>`
 const quickGrid=by('s-quick-grid')
 if(quickGrid){
  for(const node of [by('lightMode'),by('weatherMode'),by('sound'),by('stats'),by('full')?.closest('.sl-component')]){
   if(node)quickGrid.append(node)
  }
  by('settingsQuickStage')?.remove()
 }
 function persist(){
  const ok=configStore.write(model)
  by('s-save').textContent=ok?(configStore.isDesktop?'Saved to disk':'Saved on this device'):'Session only'
 }
 function applyVideo(){
  graphics(video())
  const canvas=by('game')
  by('s-size').textContent=canvas.width+' × '+canvas.height
  meter(video().meter)
 }
 function guide(){
  by('s-pad').textContent=pad||'Press a button to connect'
  dlg.querySelectorAll('[data-family]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.family===family)))
  by('s-guide').innerHTML=padGuide32(family,pad).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')
 }
 function sync(){
  for(const group in model)for(const id in model[group]){
   const el=by('opt-'+id)
   if(!el)continue
   const v=model[group][id]
   if(el.type==='range'){
    el.value=Math.round(v*100)
    el.nextElementSibling.textContent=el.value+'%'
    el.style.setProperty('--pct',(el.value-el.min)/(el.max-el.min)*100+'%')
   }else if(el.type==='checkbox')el.checked=v
   else el.value=v
  }
  dlg.querySelectorAll('[data-preset]').forEach(b=>{
   const d=defaults(b.dataset.preset)
   b.setAttribute('aria-pressed',String(Object.keys(d).every(k=>video()[k]===d[k])))
  })
 }
 function setTab(t){
  tab=t
  for(const name in tabs){
   const b=by('s-tab-'+name),p=by('s-'+name)
   b.setAttribute('aria-selected',String(name===tab))
   p.hidden=name!==tab
   if(!p.hidden)p.scrollTop=0
  }
 }
 function applyAudio(){
  const {muted:off,...mix}=model.audio
  sound.setMix(mix);sound.setMuted(off);muted(!off)
 }
 function saveMute(value){
  model.audio.muted=value
  sync();persist()
 }
 function open(e){
  if(dlg.open)return
  origin=e?.currentTarget||by('menuSettingsBtn')||by('settingsOpen')
  before();sound.init();sound.click();sync();guide();setTab(tab)
  by('s-size').textContent=by('game').width+' × '+by('game').height
  dlg.showModal();by('s-tab-'+tab).focus({preventScroll:true})
 }
 function close(){if(dlg.open){dlg.close();sound.click();if(origin?.offsetWidth)origin.focus({preventScroll:true})}}
 for(const id of ['menuSettingsBtn','settingsOpen','pauseSettings']){const trigger=by(id);if(trigger)trigger.onclick=open}
 by('s-done').onclick=by('closeSettings').onclick=close
 by('s-reset').onclick=()=>{
  if(tab==='general'){
   onResetGeneral?.()
   sound.click()
   return
  }
  Object.assign(model[tab],fresh()[tab])
  if(tab==='audio')applyAudio()
  if(tab==='video')applyVideo()
  sync();persist();sound.click()
 }
 by('s-bench').onclick=()=>{
  close()
  onBenchmark?.(stats=>{
   const el=by('s-bench-result')
   if(el&&stats)el.textContent=`AVG ${stats.avgFps} FPS · 1% LOW ${stats.onePercentLowFps} FPS`
  })
 }
 by('s-export').onclick=()=>{
  const bundle={
   version:2,
   settings:model,
   extra:onExportProfile?.()||{}
  }
  const blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url;a.download=`aegis-profile-${Date.now()}.json`;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
  by('s-save').textContent='Profile JSON exported'
 }
 by('s-import').onclick=()=>by('s-import-file').click()
 by('s-import-file').onchange=async e=>{
  const file=e.target.files?.[0]
  if(!file)return
  try{
   const parsed=JSON.parse(await file.text())
   if(parsed?.settings){
    for(const g in model)if(parsed.settings[g])Object.assign(model[g],parsed.settings[g])
   }
   if(parsed?.extra)onImportProfile?.(parsed.extra)
   applyAudio();applyVideo();sync();persist()
   by('s-save').textContent='Profile JSON imported!'
  }catch{
   by('s-save').textContent='Invalid JSON profile'
  }
  e.target.value=''
 }
 dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
 dlg.addEventListener('click',e=>{
  if(e.target===dlg){close();return}
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.tab){setTab(b.dataset.tab);sound.click()}
  if(b.dataset.preset){choose(b.dataset.preset);sound.click()}
  if(b.dataset.family){family=b.dataset.family;guide();sound.click()}
 })
 dlg.addEventListener('input',e=>{
   const el=e.target,id=el.id.slice(4)
   const group=el.closest('section[role="tabpanel"]')?.id?.slice(2)||tab
   if(!group||!model[group]||!Object.hasOwn(model[group],id))return
   const val=el.type==='checkbox'?el.checked:el.type==='range'?+el.value/100:typeof model[group][id]==='string'?el.value:+el.value
   model[group][id]=val
   if(group==='audio')applyAudio()
   if(group==='video')applyVideo()
   onSettingChange?.(group,id,val)
   sync();persist()
 })
 dlg.addEventListener('change',()=>sound.click())
 dlg.addEventListener('keydown',e=>{
  if(e.target.matches('[role=tab]')&&['ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault()
   const t=Object.keys(tabs)
   setTab(t[(t.indexOf(tab)+(e.code==='ArrowRight'?1:t.length-1))%t.length])
   by('s-tab-'+tab).focus()
  }
 })
 applyAudio();sync();setTab(tab);guide()
 return {get:()=>model,preset:choose,open,close,get visible(){return dlg.open},saveMute,saveMeter:value=>{model.video.meter=value;persist()},
  connection(name,type){pad=name;family=type==='ps'?'ps':'xbox';guide()}}
}