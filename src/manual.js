import {mountPin,tabs} from './sl/controls.js'
import {diagram} from './maneuvers.js'

// Match the actual active move, never raw keyboard events. A blocked move
// (altitude, busy pilot, cooldown) must not trigger practice feedback.
const moves=[
 ['loop','Vertical loop','U','In flight','Tap U in open air. The suit flies a full circle and levels out.', 'Start over the river below 500 m. Leave 65 m overhead. Slow to a hover for a smaller loop.','Tap U in open air. Allow 65 m overhead.'],
 ['roll','Barrel roll','A A / D D','In flight','Boost with Shift and turn left or right to roll automatically.', 'Steer with A or D, the arrows or the mouse. For a sideways dodge, double-tap A or D within 0.32 s, even from a hover.','Turn on boost, or double-tap A or D.'],
 ['screw','Corkscrew','A + D / D + A','In flight','Press A + D or D + A (or hold A / D + V) during normal or boosted flight to spin into a corkscrew.', 'Leave 12 m clear on that side. Works seamlessly at cruise or Mach boost speed.','Press A + D or D + A in flight. Leave 12 m to the side.'],
 ['kick','Wall kick','Space','At a wall','Fly into a wall and tap Space on contact to kick away.', 'Let go of Space before contact if you are climbing. You have 0.32 s after impact. Steer away from the wall.','Fly at a wall. Tap Space as you hit it.'],
 ['flip','Front flip','V','Ground or air','Release the direction keys and tap V to flip forward.', 'On foot, the flip takes you into flight. In the air, holding A or D changes the move to a corkscrew.','Release movement keys and tap V.','Flip'],
 ['vault','Back vault','S + V','On foot','Stand on solid ground. Hold S and tap V to spring backward into a hover.', 'Leave room behind you. Wait for the boots to lift before steering. Try this on the launch deck.','On foot, hold S and tap V.'],
 ['reverse','Reversal','Z','In flight','Tap Z to turn 180° and fly back the way you came.', 'Reversal and air dash share a cooldown. Wait just over a second after pressing B.','Tap Z to turn back. Wait a second after a dash.'],
 ['skid','Skid landing','W + C','Low flight','Fly level along a clear road at 40 km/h or more. Hold W and C together.', 'Release both keys as the boots touch down. For a kneeling landing, descend from a hover instead.','Fly low at 40+ km/h. Hold W + C to touchdown.','Skid']
]
const pages=[null,
 [
  ['Movement',['W A S D','Move on foot or in the air. 3-State Repulsor Flight: Precision Hover, Unlimited Cruise (~200 km/h base), and Mach Surge (up to 700 km/h max flight speed).'],['Mouse / ↑ ↓ ← →','Move the mouse to steer, aim and look freely.'],['Space','Tap to lift off. Hold to climb. Pull out of a Power-Dive for a slingshot climb burst.'],['C / Hold Left Ctrl','Descend. Keep holding to land (tap Ctrl to dodge).'],['Shift','Mach Afterburner Surge in flight, or sprint on foot. (3s recharge lockout if depleted.)'],['Release after speeding / Alt / S','Movie-style Airbrake Stop — flares dorsal aero-flaps and retro-thrusters, gradually bleeding momentum to 0 based on speed.'],['A + D / D + A (in flight)','Triggers Corkscrew maneuver during normal or boosted flight. (A / D + V also supported.)'],['A A / D D or Tap Ctrl / L','Deliberate Evasive Barrel Roll with brief lock-breaking i-frames.'],['Scroll / MMB / F','Scroll cycles equipped skill. Middle-click opens the Skill Wheel (0.25× slow-mo, flick or click to select). F fires/holds the equipped skill (Alt + F toggles flight).']],
  ['Global Biomes & Set-Pieces',['Ctrl + T','Stark Tower Penthouse & Balcony Launch — walk the full skyscraper penthouse as Tony Stark and jump off the south balcony for an automatic suit-up.'],['Ctrl + A','Arctic Snow Outpost Map — separate standalone snow map with research base, frozen lake, aurora borealis & Blizzard encounter.'],['Stratosphere (>260 m)','Climb above 260 m to see the starfield and Veronica Orbital Satellite (equip anti-ice hardware or starboost suits).'],['Ctrl + G','Northstar Grand Prix F1 Circuit · Drive the Stark GP #01 Formula 1 car for 3 laps.'],['Alt + 7','Visit Meridian skyport above the clouds.'],['G','Northstar Pier. Y selects a ride, Enter boards/exits.'],['Backspace / Home','Return to Aegis Tower & Stark Gantry pad (switches back to City map).'],['CapsLock / F2 / F3','Toggle first-person J.A.R.V.I.S. helmet visor or third-person AR HUD.']]
 ],
 [
  ['Four-Quadrant Aerial Combat',['Tab','Lock & cycle targets across patrol hostiles, Meridian enemies, bosses, events, and invasion threats.'],['Hold RMB','Over-the-Shoulder Aim Mode — pulls the camera close over Iron Man’s right shoulder and aims his palm continuously at the crosshair.'],['RMB + LMB','Fire Repulsors — fires aimed repulsor blasts directly toward the crosshair while holding RMB (hold for Overcharged Repulsor Blast).'],['LMB (or J)','Expanded 7-Move Melee Combo (Repulsor Jab, Power Cross, Jet Spin Kick, Thruster Uppercut, Repulsor Palm Blast, Jet Ram Strike, Hammer Slam). With a nearby target locked (≤ 22 m), rockets straight into the enemy for a Jet Ram Strike!'],['T / E','Grab & Throw Enemies [T] near a patrol hostile to grab, press [T] again to hurl them with ragdoll impact, or [E] to drop.'],['K / Ctrl (L)','Guard & Parry [K] or Ground Dodge / Aerial Evasive Roll [Ctrl / L].'],['Scroll / MMB → F','Cast Unibeam (hold F for thermal overdrive), Wrist Laser, Salvo, Fire Jets, Solar Sweep, Grapple, Shield, Shock Wave, Rift, Signatures, and suit weapons exclusively via the Skill Wheel and F.'],['E','Aerodynamic Power-Dive in flight (Space pulls out into a slingshot climb; impact triggers a 3-point Superhero Landing).']],
  ['Tactical Systems & Bosses',['` or [ / ]','Real-Time Arc Reactor Power Diversion: Balanced / Thrusters (boosts acceleration toward the 700 km/h ceiling) / Weapons / Shields.'],['Ctrl + F','Open the Modular Suit Forge & 3×3 Holographic Circuit Grid.'],['Ctrl + V','Orbital "Veronica" Hulkbuster Deployment (articulated Mk 44, 300 Armor HP, press again to eject; use Skill Wheel / F for Seismic Slam, Thunderclap, Jet-Ram & Breaker).'],['Armor Break → Enter','Taking lethal damage ejects you as Tony Stark instead of dying. Press Enter to call a random armor to fly in and cover you.'],['Ctrl + U','Direct Boss Encounter: Ultron Prime (Phase II J.A.R.V.I.S. HUD Hack & Ultron Sentries).'],['Ctrl + B','Cycle all 7 Armored Bosses (Iron Monger, Whiplash, Hammer Drones, Crimson Dynamo, Ultron Prime, Blizzard, Madame Masque).'],['Ctrl + M','Heroic Set-Piece Alert — Meridian Turbine Rescue Beacon.'],['Ctrl + X','Step out as civilian Tony Stark.']]
 ],
 [
  ['Game',['H','Open this manual. Press H again to return.'],['Esc / P','Pause. Press P to resume. Esc closes this manual to the menu.'],['R','Return to the start or retry the encounter. Invasion restarts with a restored city.'],['M','Toggle game sound.'],['. / Alt + Z','Open the Arc Radial Wheel (biomes, Hulkbuster, Stark Tech, Photo Mode, Suit Forge & Keybinds).'],['F4','Show FPS, frame time and drawing resolution.'],['N','Switch between daylight and sunset.'],['O','Weather · Auto, clear, cloudy, rain or mist.']],
  ['Hangar & Hall',['G','Open the 37-suit hangar rack. G or Esc returns to the menu.'],['← / →','Browse all 37 suits in the hangar, Hall of Armor, or Stark Tower Gantry.'],['Hall of Armor','Walk as Tony Stark or in fully animated armor across 4 workshop wings (move mouse to look, C switches Tony outfits, Tab switches wings, E triggers gantry suit-up, X steps out, 1–8 at console launches missions, Grand Prix & boss fights).'],['Drag','Rotate the suit on the platform. Double-click in the main menu to inspect it.'],['Y','Replay the suit assembly on the home deck.']],
  ['Nanotech & specialty suits',['Mark 86','Marvel Rivals Endgame Iron Man armor with full articulated GLB rig, built-in Overdrive Floating Guns & Chest Energy Beam Emitter (Skill Wheel disabled — direct Rivals bindings only): LMB 1-2-Twin Repulsor Blast (100 ammo), RMB / 1 Unibeam (28.5 m, 192 DPS in Overdrive), Shift Hyper-Velocity, E Armor Overdrive (+50 shield, infinite ammo), F / 2 Micro-Missile Barrage, Q Maximum Pulse, R Reload, J Melee, K Guard.'],['Model 51','Model-Prime Chronovium armor with 4 selectable visual skins (Menu/Hangar), 3 Morph Modes [R] (Assault: Standard Repulsor default / Tri-Pulse exclusive to Arc Power Weapons mode & Hex-Beam · Samurai: Twin Katana Waves & 360° Zero Vortex · Stealth: Rail-Dart & Cloak-triggering EMP Lance), E Armor Overdrive (+60 shield & infinite core), F Hex-Swarm / Hex-Drones (Skill Wheel), Y Zero-Point Katana, and Q Prime Singularity.'],['High-Altitude Icing','Standard alloy suits ice over above 250 m (descend or select Unibeam on the Skill Wheel and hold F to thaw). Space, Nanotech, Starboost, Model 51, and Mark 86 suits resist icing.'],['Skill Wheel → F (Nanotech)','Select Rotary Gun, Rocket Pods, Nanoblades, Nanohammer / Seismic Slam, Nano Shield, Crab Cannon, Drone Halo, Auto-Gatling, Energy Displacer, or Optical Camo on the Skill Wheel and press F to cast.'],['Rescue','Mark 49 drone defense armor with 6 orbiting escort wing-drones and wide repair barrier (Skill Wheel + F).'],['Stealth','Mark 15 Sneaky with active optical camo that drops enemy locks and deals 2.2× ambush strikes, plus stealth blades (Skill Wheel + F).'],['Silver Centurion','Mark 33 heavy munitions armor with energizer blades, rotary gun, missiles, and autonomous shoulder gatling turret (Skill Wheel + F).'],['Starboost','Mark 39 sub-orbital armor with high top speed and rapid recharge above 120 m.'],['Mark 47','Modular combat armor with boost stabilizers, twin micro-rockets, and Veronica orbital Hulkbuster drop (Ctrl+V).'],['Mark 85','Endgame nanotech armor with dorsal Lightning Refocuser, wider nanohammer shockwaves, and Veronica support (Skill Wheel + F).'],['Seraph','Long wings unfold in flight. Release boost to glide.'],['Barrage','LMB fires a burst orb. Hold RMB for rapid shoulder fire.'],['Vector','Coast above 115 km/h for faster recharge.'],['Bastion','Hard landings repel nearby cars and enemies.'],['Pulsar','Every third palm shot fires twice.'],['Manta','Hold W and release Shift to glide. Release W to brake.'],['Citadel','Reinforced arms deliver 35% stronger punches. Hold K to absorb most frontal damage.'],['Comet','Jump jets accelerate faster. On foot the heavier legs cut sprint speed by 25%.']]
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
