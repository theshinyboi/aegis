// Customizable Keybinds Manager (persisted in localStorage).
// Allows players to view and rebind core AEGIS actions live without editing code.

export const KEYBIND_STORAGE_KEY='aegis.keybinds.v1'

export const DEFAULT_KEYBINDS={
  interact:   {label:'Interact / Elevator / Bay',defaultCode:'KeyG',       code:'KeyG',        hint:'G (replaces E conflict)'},
  stepOut:    {label:'Step Out of Armor',      defaultCode:'<',           code:'<',           hint:'US Shift+, or ISO < key'},
  callSuit:   {label:'Call Suit (as Tony)',    defaultCode:'Enter',       code:'Enter',       hint:'Summons suit back'},
  signature:  {label:'Suit Signature Ultimate',defaultCode:'KeyQ',        code:'KeyQ',        hint:'Q (unique per suit)'},
  carLift:    {label:'Lift / Throw Car',       defaultCode:'KeyT',        code:'KeyT',        hint:'Model 51 & Hulkbuster'},
  nanoblades: {label:'Forearm Blades Slash',   defaultCode:'KeyY',        code:'KeyY',        hint:'Close-quarters slash'},
  airReversal:{label:'Air Reversal (180° Turn)',defaultCode:'KeyZ',       code:'KeyZ',        hint:'Z in flight (mirrors touch/pad)'},
  radialWheel:{label:'Arc Radial Wheel',       defaultCode:'Period',      code:'Period',      hint:'Suits, biomes & tools (. or Alt+Z)'}
}

export function formatKeyLabel(code){
  if(!code)return '?'
  if(code==='<')return '<'
  if(code==='Period')return '.'
  if(code.startsWith('Key'))return code.slice(3)
  if(code.startsWith('Digit'))return code.slice(5)
  return code
}

export function createKeybindManager({storage=globalThis.localStorage,notify,sound}={}){
  const binds={}
  for(const [id,spec] of Object.entries(DEFAULT_KEYBINDS)){
    binds[id]={...spec}
  }
  try{
    const raw=storage?.getItem?.(KEYBIND_STORAGE_KEY)
    if(raw){
      const saved=JSON.parse(raw)
      if(saved&&typeof saved==='object'){
        for(const [id,code] of Object.entries(saved)){
          if(binds[id]&&typeof code==='string'&&code.length>0)binds[id].code=code
        }
        // Migrate unmodified legacy radialWheel='KeyZ' binding to Period so KeyZ stays dedicated to flight reversal.
        if(saved.radialWheel==='KeyZ'&&(!saved.airReversal||saved.airReversal==='KeyZ')){
          binds.radialWheel.code='Period'
        }
      }
    }
  }catch{}

  function save(){
    const out={}
    for(const [id,spec] of Object.entries(binds))out[id]=spec.code
    try{storage?.setItem?.(KEYBIND_STORAGE_KEY,JSON.stringify(out))}catch{}
  }

  function matches(id,event){
    const spec=binds[id]
    if(!spec||!event)return false
    if(spec.code==='<'){
      return event.key==='<'||(event.code==='IntlBackslash'&&!event.shiftKey&&event.key!=='>')
    }
    return event.code===spec.code
  }

  function resetAll(){
    for(const [id,spec] of Object.entries(DEFAULT_KEYBINDS))binds[id].code=spec.defaultCode
    save()
    render()
    notify?.('Keybinds reset to defaults',1.2)
  }

  let el=null,isOpen=false,listeningId=null

  function onCaptureKey(e){
    if(!isOpen||!listeningId)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.code==='Escape'){listeningId=null;render();return}
    const val=e.key==='<'?'<':e.code
    // Refuse forbidden zoom keys
    if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(val))return
    binds[listeningId].code=val
    save()
    sound?.click?.()
    listeningId=null
    render()
  }

  function render(){
    if(!el)return
    el.innerHTML=`
      <div style="width:min(580px,92vw);max-height:84vh;overflow:auto;background:linear-gradient(148deg,rgba(8,36,68,.78),rgba(4,16,34,.84));border:1.5px solid rgba(90,238,255,.72);border-left:6px solid #38ecff;border-radius:4px;padding:20px 24px;color:#ecfbff;font-family:'JetBrains Mono',Type,ui-monospace,monospace;box-shadow:inset 0 1px 0 rgba(190,250,255,.45),0 0 38px rgba(0,170,255,.28),8px 8px 0 rgba(2,18,40,.85);transform:skewX(-2deg);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid rgba(90,238,255,.28);">
          <div>
            <div style="font-size:10px;letter-spacing:.22em;color:#5ef2ff;font-weight:700;text-transform:uppercase;">F.R.I.D.A.Y. // Control Mapping</div>
            <div style="font-size:22px;font-weight:800;font-family:'JetBrains Mono',Display,ui-monospace,monospace;letter-spacing:.06em;text-shadow:0 0 14px rgba(56,236,255,.45);">KEYBINDS</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="kbReset" style="background:rgba(255,210,106,.14);color:#ffe08a;border:1px solid rgba(255,210,106,.55);border-radius:2px;padding:6px 12px;cursor:pointer;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Reset</button>
            <button id="kbClose" style="background:rgba(56,236,255,.16);color:#ecfbff;border:1px solid rgba(94,242,255,.65);border-radius:2px;padding:6px 14px;cursor:pointer;font-weight:700;letter-spacing:.08em;text-transform:uppercase;">Close</button>
          </div>
        </div>
        <div style="display:grid;gap:8px;">
          ${Object.entries(binds).map(([id,spec])=>`
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:2px;background:linear-gradient(135deg,rgba(56,236,255,.08),rgba(0,112,210,.06));border:1px solid rgba(90,238,255,.26);">
              <div>
                <div style="font-weight:700;font-size:14px;letter-spacing:.04em;">${spec.label}</div>
                <div style="font-size:11px;color:#8ccde6;letter-spacing:.04em;">${spec.hint}</div>
              </div>
              <button data-rebind="${id}" style="min-width:96px;padding:7px 12px;border-radius:2px;border:1.5px solid ${listeningId===id?'#ffd26a':'rgba(94,242,255,.72)'};background:${listeningId===id?'rgba(255,210,106,.24)':'rgba(56,236,255,.18)'};color:${listeningId===id?'#fff3c4':'#ecfbff'};font-weight:800;letter-spacing:.08em;cursor:pointer;box-shadow:0 0 12px ${listeningId===id?'rgba(255,210,106,.35)':'rgba(56,236,255,.22)'};">
                ${listeningId===id?'Press key...':formatKeyLabel(spec.code)}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `
    el.querySelector('#kbClose')?.addEventListener('click',close)
    el.querySelector('#kbReset')?.addEventListener('click',resetAll)
    el.querySelectorAll('[data-rebind]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        listeningId=btn.dataset.rebind
        render()
      })
    })
  }

  function ensureDom(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='keybindsOverlay'
    el.hidden=true
    el.style.cssText='position:fixed;inset:0;z-index:92;display:none;align-items:center;justify-content:center;background:rgba(4,8,16,.66);backdrop-filter:blur(6px);'
    el.addEventListener('click',e=>{if(e.target===el)close()})
    document.body.appendChild(el)
  }

  function open(){
    ensureDom()
    if(!el)return
    isOpen=true;listeningId=null
    el.hidden=false;el.style.display='flex'
    window.addEventListener('keydown',onCaptureKey,true)
    render()
    if(document.pointerLockElement)document.exitPointerLock?.()
  }

  function close(){
    isOpen=false;listeningId=null
    window.removeEventListener('keydown',onCaptureKey,true)
    if(el){el.hidden=true;el.style.display='none'}
  }

  function toggle(){if(isOpen)close();else open()}

  return {
    matches,open,close,toggle,resetAll,
    get isOpen(){return isOpen},
    get binds(){return binds}
  }
}
