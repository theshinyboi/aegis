// Real-Time Arc Reactor Power Diversion (Balanced / Thrusters / Weapons / Shields)
// Cycle on the fly with ` (Backquote) or [ / ] to reroute reactor output mid-flight.

export const POWER_MODES={
  balanced:{
    id:'balanced',label:'BALANCED',short:'BAL',color:'#5cecff',
    flightMult:1.0,rechargeMult:1.0,damageMult:1.0,shieldMult:1.0,hpRegen:0,
    desc:'Nominal arc output across flight, weapons & armor'
  },
  thrusters:{
    id:'thrusters',label:'THRUSTERS',short:'THR',color:'#38e5ff',
    flightMult:1.29,rechargeMult:1.38,damageMult:.84,shieldMult:.92,hpRegen:0,
    desc:'+29% Mach thrust (up to 700 km/h ceiling) & +38% thruster recharge'
  },
  weapons:{
    id:'weapons',label:'WEAPONS',short:'WPN',color:'#ff9c3b',
    flightMult:.92,rechargeMult:.88,damageMult:1.36,shieldMult:.88,hpRegen:0,
    desc:'+36% repulsor, unibeam & salvo firepower'
  },
  shields:{
    id:'shields',label:'SHIELDS',short:'SHD',color:'#7cff9e',
    flightMult:.88,rechargeMult:1.08,damageMult:.86,shieldMult:1.58,hpRegen:5.5,
    desc:'-37% incoming damage & nanotech armor regen'
  }
}

const ORDER=['balanced','thrusters','weapons','shields']

export function createPowerRouter({onChange}={}){
  let index=0

  function setMode(id){
    const next=ORDER.indexOf(id)
    if(next<0)return POWER_MODES[ORDER[index]]
    index=next
    const spec=POWER_MODES[ORDER[index]]
    syncHud(spec)
    onChange?.(spec)
    return spec
  }

  function cycle(dir=1){
    index=(index+(dir>=0?1:-1)+ORDER.length)%ORDER.length
    const spec=POWER_MODES[ORDER[index]]
    syncHud(spec)
    onChange?.(spec)
    return spec
  }

  function syncHud(spec=POWER_MODES[ORDER[index]]){
    if(typeof document==='undefined')return
    const bar=document.getElementById('powerBar')
    if(!bar)return
    bar.dataset.power=spec.id
    bar.style.setProperty('--power-col',spec.color)
    const label=bar.querySelector('[data-power-label]')
    if(label)label.textContent=spec.label
    for(const btn of bar.querySelectorAll('[data-power-mode]')){
      btn.setAttribute('aria-pressed',String(btn.dataset.powerMode===spec.id))
    }
  }

  syncHud()

  return {
    cycle,
    setMode,
    syncHud,
    get mode(){return ORDER[index]},
    get spec(){return POWER_MODES[ORDER[index]]}
  }
}
