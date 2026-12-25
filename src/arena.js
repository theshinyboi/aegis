// Wave-based Combat Simulation mode layered over City Patrol incidents,
// featuring combo streak multipliers, between-wave nano-repairs, live HUD
// telemetry, retry resyncing, and persistent high-score storage.
const storageKey='aegis.arena.v1'

export function makeArena({incidents,notify,sound,onWaveClear,storage}={}){
  let store=null
  try{store=storage===undefined?globalThis.localStorage:storage}catch{}

  let active=false,wave=0,score=0,bestWave=0,bestScore=0
  let combo=1,comboTimer=0
  let lastClears=0,lastKills=0,cooldown=0

  function load(){
    if(!store)return
    try{
      const raw=JSON.parse(store.getItem(storageKey)||'null')
      if(raw){
        if(Number.isFinite(raw.bestWave)&&raw.bestWave>bestWave)bestWave=raw.bestWave
        if(Number.isFinite(raw.bestScore)&&raw.bestScore>bestScore)bestScore=raw.bestScore
      }
    }catch{}
  }
  function save(){
    if(!store)return
    try{store.setItem(storageKey,JSON.stringify({bestWave,bestScore}))}catch{}
    syncMenuBadge()
  }
  function syncMenuBadge(){
    if(typeof document==='undefined')return
    const sub=document.querySelector('#arena small')
    if(sub&&bestScore>0)sub.textContent=`Best: Wave ${bestWave} · ${bestScore.toLocaleString('en-US')} pts`
  }
  load()
  syncMenuBadge()

  function syncHud(){
    if(typeof document==='undefined')return
    const el=document.getElementById('race')
    if(!el)return
    if(!active){
      if(el.dataset.owner==='arena'){el.textContent='';delete el.dataset.owner}
      return
    }
    el.dataset.owner='arena'
    const mult=combo>1?`   ·   ×${combo.toFixed(2).replace(/\.?0+$/,'')}`:''
    const next=`WAVE ${String(wave).padStart(2,'0')}   ·   ${Math.round(score).toLocaleString('en-US')} PTS${mult}`
    if(el.textContent!==next)el.textContent=next
  }

  // Airborne pilots meet jets instead, and a cramped street can turn a
  // heavy away, so name the encounter that actually arrived.
  function waveTitle(w,event=''){
    if(event==='sky')return `Sky intercept   /   Wave ${w}`
    const wanted=waveEvent(w)
    if(wanted==='hunt'&&(!event||event===wanted))return `Boss siege   /   Wave ${w}`
    if(wanted==='siege'&&(!event||event===wanted))return `Elite squadron   /   Wave ${w}`
    return `Combat simulation   /   Wave ${w}`
  }

  // The encounter behind each title: two heavies, or a Warden every fifth wave.
  function waveEvent(w){
    if(w>=5&&w%5===0)return 'hunt'
    return w>=3?'siege':''
  }

  function start(pos,yaw,alreadyStarted=false){
    active=true;wave=1;score=0;combo=1;comboTimer=0;cooldown=0
    if(!alreadyStarted)incidents.start(pos,yaw)
    const s=incidents.stats()
    lastClears=s.clears||0;lastKills=s.kills||0
    bestWave=Math.max(bestWave,1)
    save()
    syncHud()
    notify(waveTitle(1),1.4)
  }

  function clear(){
    const was=active
    active=false;wave=0;score=0;combo=1;comboTimer=0;lastClears=0;lastKills=0;cooldown=0
    if(was)syncHud()
  }

  function scoreKills(s){
    if(s.kills<=lastKills)return
    const gained=s.kills-lastKills
    lastKills=s.kills
    for(let i=0;i<gained;i++){
      score+=Math.round((100+wave*25)*combo)
      combo=Math.min(3,+(combo+.25).toFixed(2))
    }
    comboTimer=6.5
    if(score>bestScore){bestScore=score;save()}
  }

  function onHurt(){
    if(!active)return
    // Kills earlier in this frame were made before the hit.
    scoreKills(incidents.stats())
    if(combo<=1)return
    combo=1;comboTimer=0
    syncHud()
  }

  function update(dt,pos,yaw){
    if(!active)return
    const s=incidents.stats()
    // If incidents were reset externally (e.g. death & retry), resync counters cleanly.
    if(s.kills<lastKills)lastKills=s.kills
    if(s.clears<lastClears)lastClears=s.clears

    if(comboTimer>0){
      comboTimer=Math.max(0,comboTimer-dt)
      if(comboTimer===0&&combo>1)combo=1
    }

    scoreKills(s)

    if(s.clears>lastClears){
      lastClears=s.clears
      score+=Math.round(250*wave*combo)
      if(score>bestScore){bestScore=score;save()}
      cooldown=1.8
      onWaveClear?.(wave)
      notify(`Wave ${wave} cleared   /   Score ${Math.round(score)}   /   Armor repaired`,1.45)
    }

    if(cooldown>0){
      cooldown=Math.max(0,cooldown-dt)
      if(cooldown===0){
        wave++
        if(wave>bestWave){bestWave=wave;save()}
        incidents.start(pos,yaw,waveEvent(wave))
        const fresh=incidents.stats()
        lastKills=fresh.kills;lastClears=fresh.clears
        sound?.click?.()
        notify(waveTitle(wave,fresh.event),1.4)
      }
    }
    if(wave>bestWave){bestWave=wave;save()}
    syncHud()
  }

  return {
    start,clear,update,onHurt,
    get active(){return active},
    stats:()=>({active,wave,score,combo,bestWave,bestScore})
  }
}
