import {mountPin,tabs} from './sl/controls.js'
import {diagram} from './maneuvers.js'

// Match the actual active move, never raw keyboard events. A blocked move
// (altitude, busy pilot, cooldown) must not trigger practice feedback.
const moves=[
 ['loop','Vertical loop','U','In flight','Tap U in open air. The suit flies a full circle and levels out.', 'Start over the river below 500 m. Leave 65 m overhead. Slow to a hover for a smaller loop.','Tap U in open air. Allow 65 m overhead.'],
 ['roll','Barrel roll','A A / D D','In flight','Boost with Shift and turn left or right to roll automatically.', 'Steer with A or D, the arrows or the mouse. For a sideways dodge, double-tap A or D within 0.32 s, even from a hover.','Turn on boost, or double-tap A or D.'],
 ['screw','Corkscrew','A / D + V','In flight','Hold A and tap V to spin left. Hold D and tap V to spin right.', 'Leave 12 m clear on that side. This move shifts your flight path even from a hover.','Hold A or D, then tap V. Leave 12 m to the side.'],
 ['kick','Wall kick','Space','At a wall','Fly into a wall and tap Space on contact to kick away.', 'Let go of Space before contact if you are climbing. You have 0.32 s after impact. Steer away from the wall.','Fly at a wall. Tap Space as you hit it.'],
 ['flip','Front flip','V','Ground or air','Release the direction keys and tap V to flip forward.', 'On foot, the flip takes you into flight. In the air, holding A or D changes the move to a corkscrew.','Release movement keys and tap V.','Flip'],
 ['vault','Back vault','S + V','On foot','Stand on solid ground. Hold S and tap V to spring backward into a hover.', 'Leave room behind you. Wait for the boots to lift before steering. Try this on the launch deck.','On foot, hold S and tap V.'],
 ['reverse','Reversal','Z','In flight','Tap Z to turn 180° and fly back the way you came.', 'Reversal and air dash share a cooldown. Wait just over a second after pressing B.','Tap Z to turn back. Wait a second after a dash.'],
 ['skid','Skid landing','W + C','Low flight','Fly level along a clear road at 40 km/h or more. Hold W and C together.', 'Release both keys as the boots touch down. For a kneeling landing, descend from a hover instead.','Fly low at 40+ km/h. Hold W + C to touchdown.','Skid']
]
const pages=[null,
 [
  ['Movement',['W A S D','Move on foot or in the air.'],['Mouse / ↑ ↓ ← →','Move the mouse to steer, aim and look freely.'],['Space','Tap to lift off. Hold to climb.'],['C / Left Ctrl','Descend. Keep holding to land.'],['Shift','Sprint or boost. Turn on boost to roll.'],['F','Toggle flight. Cut the jets to free-fall.']],
  ['Flight techniques',['Alt + 7','Visit Meridian above the clouds (or press 7 on classic suits, or choose Meridian in Pause).'],['G','Northstar Pier. Y selects a ride at the gate. Enter boards or exits. Move the mouse to look around.'],['Backspace / Home','Return to Aegis Tower on any suit. Land on the rear Stark Gantry pad for auto-repair and live suit hot-swapping (← / →).'],['F3','Toggle F.R.I.D.A.Y. / J.A.R.V.I.S. third-person tactical AR HUD overlay.'],['CapsLock / F2','Toggle J.A.R.V.I.S. / F.R.I.D.A.Y. first-person tactical helmet visor HUD.'],['W + Shift','Hold on the tower deck to lean forward and blast out of the tunnel.'],['Release','Let go of movement and boost to hover. At 140+ km/h, release all controls to brake.'],['Alt','Hold while steering at speed to drift. Release and boost out of the turn.'],['B','Air dash toward the reticle. Shares a cooldown with Z (180° flight reversal).'],['C','Hover 20 m above the road. Hold C without steering or firing to land on one knee.']]
 ],
 [
  ['Close combat',['Tab','Focus a target in City patrol.'],['J','Hold for three hits. Add W before the third for an uppercut.'],['J + S','Fly within 19 m of a visible enemy. Hold J. On hit two, hold S instead of W. Land the knee to flip back.'],['2 / RMB','Release J and S. Hold either attack through the flip to follow up.'],['K','Face your attacker. Hold to guard, or press just before impact to parry.'],['A / D + L','Hold a direction and tap L to dodge.'],['S + L','Roll backward on foot. Hold Space during the roll to launch.']],
  ['Suit abilities',['LMB / RMB','Left mouse fires palm pulses. Hold right mouse for twin beams.'],['1 (Tap / Hold)','Tap 1 for a chest blast. Hold 1 to channel a sweeping Unibeam Overdrive laser that cuts targets and thaws high-altitude ice.'],['2','Shoulder salvo.'],['3 / 4','Hold 3 for fire jets. Tap 4 for Solar sweep. Keep Shift held to boost while firing.'],['5','Aegis field absorbs up to three attacks in 3.2 s. Each hit restores 20% boost.'],['6','Flux tether. Aim at a building within 155 m and hold to pull yourself in. Release to coast.'],['Q / X','Shock wave / fracture.'],['Shift + H','House Party Protocol · Summon or recall 3 autonomous Iron Legion AI wingmen.'],['Shift + X','Step out of armor as civilian Tony Stark anywhere in the city. Press E or Enter for Mark 42 remote flying-piece suit-up.'],['Shift + B','Engage multi-phase Armored Boss Encounter (Iron Monger, Whiplash Mk II, Hammer Drones, Crimson Dynamo).'],['Shift + M','Request a live J.A.R.V.I.S. / F.R.I.D.A.Y. City Emergency Mission Alert beacon.'],['E','Dive slam in flight. Space cancels. Shares a 3.6 s cooldown with Q.'],['T','Face a car. Tap to lift, tap again to throw. Press E in flight to drop it.']]
 ],
 [
  ['Game',['H','Open this manual. Press H again to return.'],['Esc / P','Pause. Press P to resume. Esc closes this manual to the menu.'],['R','Return to the start or retry the encounter. Invasion restarts with a restored city.'],['M','Toggle game sound.'],['F4','Show FPS, frame time and drawing resolution.'],['N','Switch between daylight and sunset.'],['O','Weather · Auto, clear, cloudy, rain or mist.']],
  ['Hangar & Hall',['G','Open the 37-suit hangar rack. G or Esc returns to the menu.'],['← / →','Browse all 37 suits in the hangar, Hall of Armor, or Stark Tower Gantry.'],['Hall of Armor','Walk as Tony Stark or in fully animated armor across 3 workshop wings (move mouse to look, Tab switches wings, E triggers gantry suit-up, X steps out, 1–7 at console launches missions & boss fights).'],['Drag','Rotate the suit on the platform. Double-click in the main menu to inspect it.'],['Y','Replay the suit assembly on the home deck.']],
  ['Nanotech & specialty suits',['Marvel Rivals','Chronovium Duelist armor using ONLY its authentic Marvel Rivals kit: LMB Repulsor Blast (1-2-Twin 5 m Spell Field AoE, 100 shared ammo), RMB/1 28 m Unibeam, Shift Hyper-Velocity, E Armor Overdrive (+50 Bonus Shield, infinite ammo & Hyper-Velocity, KO extensions), F/2 Micro-Missile Barrage (during Hyper-Velocity or Overdrive), and Q/Enter Invincible Pulse Cannon ("MAXIMUM PULSE!").'],['High-Altitude Icing','Standard alloy suits ice over above 250 m (descend or hold 1 Unibeam Overdrive to thaw). Space, Nanotech, Starboost, and Marvel Rivals suits resist icing.'],['7','Deploy the retractable rotary gun with rotating barrels and swept ballistic rounds.'],['I','Fire guided rocket pods or bunker-buster munitions toward the reticle.'],['Y','Slash with physical nanotech, stealth, or energizer forearm blades (close-quarters melee).'],['8','Nanohammer or Hulkbuster seismic impact.'],['9','Nanoshield or Rescue wide repair barrier (+30 Armor HP).'],['0','Crab cannon array, Rescue 6-drone escort halo, or Silver Centurion auto-tracking shoulder gatling.'],['Enter','Energy displacer cannon (Mark 50/85/Bleeding Edge), Veronica Hulkbuster orbital drop (Mark 47/85), Seismic breaker (Hulkbuster), Optical camo (Stealth), or Invincible Pulse Cannon (Marvel Rivals).'],['Hulkbuster','Mark 44 heavy exo-frame (+65% punch force, 94% frontal guard, juggernaut charge smashes obstacles).'],['Rescue','Mark 49 drone defense armor with 6 orbiting escort wing-drones (0) and wide repair barrier (9).'],['Stealth','Mark 15 Sneaky with active optical camo (Enter) that drops enemy locks and deals 2.2× ambush strikes.'],['Silver Centurion','Mark 33 heavy munitions armor with energizer blades (Y) and autonomous shoulder gatling turret (0).'],['Starboost','Mark 39 sub-orbital armor with the highest top speed and rapid recharge above 120 m.'],['Mark 47','Modular combat armor with boost stabilizers, twin micro-rockets (I), and Veronica orbital Hulkbuster drop (Enter).'],['Mark 85','Endgame nanotech armor with dorsal Lightning Refocuser, wider nanohammer shockwaves, and Veronica support.'],['Seraph','Long wings unfold in flight. Release boost to glide.'],['Barrage','LMB fires a burst orb. Hold RMB for rapid shoulder fire.'],['Vector','Coast above 115 km/h for faster recharge.'],['Bastion','Hard landings repel nearby cars and enemies.'],['Pulsar','Every third palm shot fires twice.'],['Manta','Hold W and release Shift to glide. Release W to brake.'],['Citadel','Reinforced arms deliver 35% stronger punches. Hold K to absorb most frontal damage.'],['Comet','Jump jets accelerate faster. On foot the heavier legs cut sprint speed by 25%.']]
 ]
]
const by=id=>document.getElementById(id)
const keys=text=>text.split(' ').map(k=>['/','+'].includes(k)?k:'<kbd>'+k+'</kbd>').join(' ')
export function makeManual({mode,pause,play,click,alive}){
 const dialog=by('guide'),list=by('trickList'),coach=by('coach'),ref=by('reference')
 let selected=0,pinned=-1,resume=false,lastMove='',pulse=0,message=''
 const pin=mountPin(by('pinMove').parentNode,{onChange:({pinned:on})=>{setPin(on?selected:-1);click()}})
 function setPin(index){
   pinned=index
   pulse=0
   message=''
   coach.hidden=index<0
   pin.setPinned(selected===index)
   coach.classList.remove('lit')
   coach.textContent=''
   if(index>=0){
     coach.innerHTML='<strong>'+moves[index][1]+'</strong><span></span><small><kbd>H</kbd> Manual</small>'
   }
 }
 function update(dt,move,air,onFoot){
   if(pinned<0)return
   const [id,title,,where,,,hint,match=title]=moves[pinned]
   const needFoot=id==='vault'&&!onFoot
   const needLift=!air&&where!=='Ground or air'&&id!=='vault'
   if(move===match&&move!==lastMove){
     pulse=1.6
     coach.classList.add('lit')
   }
   lastMove=move
   if(pulse>0){
     pulse=Math.max(0,pulse-dt)
     if(!pulse)coach.classList.remove('lit')
   }
   const next=pulse?'✓ '+title+' started':needFoot?'Hold C to land. Then hold S and tap V.':needLift?'Tap Space to lift off. '+hint:hint
   if(message!==next){coach.querySelector('span').textContent=next;message=next}
 }
 list.innerHTML=moves.map(([,title,code],i)=>'<button role="tab" id="trick'+i+'" aria-controls="trickDetail"><b>'+title+'</b><span>'+keys(code)+'</span></button>').join('')
 const group=tabs(list,i=>{choose(i);click()},true)
 const top=tabs(by('manualTabs'),i=>{show(i);click()})
 function choose(i){
   selected=i
   group.paint(i)
   const [id,title,,where,method,tip]=moves[i]
   by('trickDetail').setAttribute('aria-labelledby','trick'+i)
   by('plot').innerHTML=diagram(id)
   by('moveTitle').textContent=title
   by('where').textContent=where
   by('method').textContent=method
   by('tip').textContent=tip
   pin.setPinned(pinned===selected)
 }
 function show(i){
   top.paint(i)
   by('manualPage').setAttribute('aria-labelledby','manualTab'+i)
   by('stuntDeck').hidden=i!==0
   ref.hidden=i===0
   if(!i){choose(selected);return}
   by('plot').replaceChildren()
   ref.innerHTML=pages[i].map(([label,...rows])=>'<section><h3>'+label+'</h3>'+rows.map(([code,text])=>'<div><kbd>'+code+'</kbd><span>'+text+'</span></div>').join('')+'</section>').join('')
   if(i===3)ref.insertAdjacentHTML('beforeend','<section class="projectCredits"><h3>Credits</h3><span>AEGIS by Mnilax &nbsp; <a href="https://github.com/Mnilax/aegis" rel="noopener noreferrer" target="_blank">github.com/Mnilax/aegis</a> &nbsp; <a href="https://x.com/mnilax" rel="noopener noreferrer" target="_blank">x.com/mnilax</a></span></section>')
   ref.scrollTop=0
 }
 function hide(){
   if(!dialog.open)return
   dialog.close()
   dialog.hidden=true
   by('plot').replaceChildren()
 }
 function dismiss(back=false){
   hide()
   if(back&&resume)play()
 }
 function open(){
   if(mode()==='boot')return
   if(dialog.open){dismiss(true);return}
   resume=mode()==='play'
   if(resume)pause()
   if(pinned>=0)selected=pinned
   dialog.hidden=false
   dialog.showModal()
   by('practice').disabled=!alive()
   by('practice').title=mode()==='home'?'Pin this move and practice at street level':'Pin this move and resume here'
   show(0)
   by('manualTab0').focus({preventScroll:true})
   dialog.querySelector('.sheet').scrollTop=0
 }
 by('practice').onclick=()=>{setPin(selected);hide();play(false,false,false,true)}
 by('help').onclick=open
 by('dismiss').onclick=()=>dismiss(true)
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
 dialog.addEventListener('click',e=>{if(e.target===dialog)dismiss()})
 return {open,hide,dismiss,update,get pinned(){return pinned>=0}}
}
