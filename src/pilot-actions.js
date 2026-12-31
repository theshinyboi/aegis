import * as T from 'three'
import {makeIncidents} from './incidents.js'
import {specials} from './specials.js'
import {SKILL_TARGET_LOCK_RANGE} from './target-lock.js'
import {
  MELEE_MOVE_SPECS,
  SHORT_MELEE_DASH_MAX_RANGE,
  SHORT_MELEE_DASH_MIN_RANGE,
  pickNextMeleeMove,
  resolveLockedMeleeCameraFocus,
  resolveMeleeDashTarget
} from './avengers-combat.js'
import {computeKillHeal,computeKnockbackImpulse,computeOverallHpRegenRate,isNanotechArmor} from './combat-physics.js'
const V=T.Vector3,down=new V(0,-1,0),up=new V(0,1,0)
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp,by=id=>document.getElementById(id)
const duration={idle:1,pulse:.244,punch:MELEE_MOVE_SPECS.punch.dur,cross:MELEE_MOVE_SPECS.cross.dur,kick:.50,spinKick:MELEE_MOVE_SPECS.spinKick.dur,uppercut:MELEE_MOVE_SPECS.uppercut.dur,repulsorPalm:MELEE_MOVE_SPECS.repulsorPalm.dur,jetRam:MELEE_MOVE_SPECS.jetRam.dur,helmSmash:MELEE_MOVE_SPECS.helmSmash.dur,parry:.405,somersault:1.04,dodge:.46,backroll:.91,block:.35,hurt:.34,ko:1.04,
  shock:.63,fracture:1.02,launch:.5,slam:.6,chest:1.1,salvo:1.25,sweep:1.65,nanoblade:.68,flame:.63,beam:.34,lift:.62,carry:.3,throw:.55,airdrop:.94}
const combo=['punch','cross','kick','spinKick','uppercut','repulsorPalm','jetRam','helmSmash']
const names={somersault:'Jet rebound',sweep:'Solar sweep',nanoblade:'Nanoblades',chest:'Core burst',salvo:'Salvo',flame:'Fire jets',dodge:'Evade',backroll:'Back roll',parry:'Riposte',lift:'Lift',carry:'Carry',throw:'Throw',airdrop:'Air drop',block:'Guard',hurt:'Hit',uppercut:'Thruster uppercut',cross:'Power cross',punch:'Repulsor jab',kick:'Jet kick',spinKick:'Jet spin kick',repulsorPalm:'Repulsor palm',jetRam:'Jet ram strike',helmSmash:'Hammer slam',ko:'Offline'}
const moveSkills=['chest','salvo','flame','sweep']
export function pilotActions({scene,camera,fx,land,trace,sound,notify,alarm,city,hero,pos,vel,heading,lateral,eye,pressed,breakAt,debris,kick,knocked,onArmorBreak,onDamageTaken,rebound,interceptHit,externalFight,externalRay,externalTarget,getLockedTarget,damageBoss,consumeAmbush,onJetDashTakeoff}){
 const evadeDir=new V(),tmpV=new V(),palmA=new V(),palmB=new V(),dashTargetVec=new V()
 let hp=100,elapsed=0,phase=0,action='idle',stance=0,dodgeSide=1,chain=0,chainLife=0,invuln=0,parry=0
 let age=0,attackDelivered=false,clears=0,target=null,focused=false,queued=false,bruised=0,comboBonus=0
 let carrying=false,grabbedEnemy=null,launched=false,liftOrigin=new V(),cargoPos=new V(),cargoDir=new V(),spin=0,flight=0
 let kit,focusPoint=null,air=false,grace=0,cd={chest:0,salvo:0,flame:0,sweep:0,nanoblade:0,dodge:0},commands=0
 let kneeDrive=false,connected=false,flameMin=.29
 let intercept=null,windTime=0,airWind=0,airDrive=0,airReturn=0,airHits=0,jetFired=false
 let dashActive=false,dashSpeed=0,dashTimer=0,dashFlashCD=0
 const recoil=new V()
 const assist=(from,dir,len,cone)=>getLockedTarget?.(from,dir,len,cone)??(incidents.active?incidents.target(pos,dir,len,cone):externalTarget?.(from,dir,len,cone)??null)
 const incidents=makeIncidents({scene,camera,fx,land,trace,sound,notify,hurt,alarm,onKill(kind){
   const amt=computeKillHeal(kind)
   const gained=heal(amt)
   if(gained>0)notify(`Hostile down · +${Math.round(gained)} HP`,0.9)
 }})
 const effects=specials({scene,hero,sound,fx,trace:aimTrace,hit,assist,patrol:()=>incidents.active||!!externalFight?.()})
 function aimTrace(o,d,len,r=0,terrain=true){
    const wall=trace(o,d,len,r,terrain)
    const enemy=incidents.active?incidents.ray(o,d,wall?.distance??len,r):null
    return externalRay?.(o,d,enemy?.distance??wall?.distance??len,r)??enemy??wall
 }
 // For close targets an over-shoulder camera sees a slightly different ray
 // than a wrist. Bend the aim only if no nearer world surface blocks the hand.
 function sight(cameraOrigin,forward,range){
   const h=aimTrace(cameraOrigin,forward,range)
   if(!(incidents.active||externalFight?.())||h?.enemy||h?.boss||h?.worldTarget)return h
   const goal=assist(cameraOrigin,forward,SKILL_TARGET_LOCK_RANGE,focused?.82:.92)
   if(!goal)return h
   const delta=goal.clone().sub(cameraOrigin),len=delta.length()
   const safe=aimTrace(cameraOrigin,delta.normalize(),len+.3,.06)
   return (safe?.enemy||safe?.boss||safe?.worldTarget)?safe:h
 }
 function hit({point,dir,normal,radius,damage,type,enemy}){
   const n=normal??up
   const scale=type==='sweep'?.34:type==='flame'?.43:type==='salvo'?1.01:type==='chest'?1.55:.96
   if(incidents.active){
     if(enemy)incidents.damage(enemy,damage*kit.damage,dir,type,point)
     else if(type!=='sweep')incidents.area(point,radius*1.17,damage*kit.damage,dir,type)
   }
   const bossHit=damageBoss?.(point,Math.max(1.8,radius*1.17),damage*kit.damage)||0
   const sustained=type==='sweep'||type==='flame'||type==='chest'
   if(!enemy&&breakAt(point,radius*kit.damage,dir,sustained,'',null,bossHit>0))debris.hit(point,n,scale)
   fx.hit(point,n,enemy||bossHit?Math.min(scale,.48):scale,sustained)
   if(type!=='flame'&&(type!=='sweep'||enemy||bossHit))sound.impact(false,type)
   kick(sustained?.009:.071*scale,sustained?.008:.06*scale)
 }
 function change(a){
   action=a;phase=elapsed=0;attackDelivered=false;commands++
   intercept=target=null;jetFired=kneeDrive=connected=false
   dashActive=false;dashSpeed=0;dashTimer=0;dashFlashCD=0
   windTime=airWind=airDrive=airReturn=0;recoil.setScalar(0)
 }
 function drop(){
   if(grabbedEnemy){incidents.releaseEnemy?.(grabbedEnemy);grabbedEnemy=null}
   if(city.cargo)city.releaseCargo(new V(0,-2,0))
   carrying=launched=false
 }
 function reset(){
   hp=100;grace=invuln=parry=chainLife=chain=clears=bruised=stance=comboBonus=0
   target=focusPoint=null;focused=queued=air=false;airHits=0
   cd={chest:0,salvo:0,flame:0,sweep:0,nanoblade:0,dodge:0}
   effects.reset();drop();change('idle');document.body.classList.remove('knocked')
 }
 function setHp(value){
   hp=Math.max(0,Math.min(100,value))
   return hp
 }
 function heal(amount){
   if(hp<=0||!(amount>0))return 0
   const before=hp
   hp=Math.min(100,hp+amount)
   return hp-before
 }
 function clear(){incidents.clear();reset();document.body.classList.remove('patrol')}
 function start(yaw){
   clear();incidents.start(pos,yaw);document.body.classList.add('patrol')
   grace=1.05
 }
 function hurt(amount,dir){
   if(!(incidents.active||externalFight?.())||hp<=0||invuln>0||grace>0||action==='dodge'&&phase<.82||action==='backroll'&&phase>.071&&phase<.718)return 0
   if(interceptHit?.(dir,amount)){invuln=.17;return 0}
   const front=!dir||dir.dot(heading)<.28
   if(pressed('KeyK')&&front&&!carrying){
     if(parry>0){
       change('parry');invuln=.53;sound.combat('parry')
       fx.wave(eye(),3.4);kick(.05,.15)
       incidents.area(eye(),4.9,39,heading,'parry')
       notify('Perfect guard',.68);return 0
     }
     amount*=kit?.guard??.18;sound.combat('guard')
   }else{
     if(action==='idle'||action==='pulse'||action==='beam'||action==='block')change('hurt')
     sound.combat('hurt')
   }
   const loss=Math.max(1,Math.round(amount));hp=Math.max(0,hp-loss);bruised=4.8;invuln=.25
   onDamageTaken?.(loss,dir)
   fx.flash(eye(),0xff5421,1.31,.16);kick(.12,.22)
   if(dir){
     const kb=computeKnockbackImpulse({amount:loss,isPlayer:true,heavy:loss>=15,resistance:kit?.guard&&kit.guard<0.1?1.22:1})
     vel.addScaledVector(dir,kb.horiz)
     if(kb.lift>0)vel.y=Math.max(vel.y,kb.lift)
     if(kb.ragdoll)invuln=Math.max(invuln,kb.stagger*.65)
   }
   if(!hp){
     if(onArmorBreak?.()){
       hp=1;invuln=2.6;bruised=5.0
       effects.reset();drop();change('idle')
       return loss
     }
     effects.reset();drop();change('ko');sound.combat('ko');knocked()
   }
   return loss
 }
 function jab(opts={}){
   const origin=eye()
   const lockedPt=opts.lockedTarget||getLockedTarget?.(origin,heading,SHORT_MELEE_DASH_MAX_RANGE,-1)||null
   const dashInfo=resolveMeleeDashTarget({
     origin,
     lockedTarget:lockedPt,
     maxRange:SHORT_MELEE_DASH_MAX_RANGE,
     minRange:SHORT_MELEE_DASH_MIN_RANGE
   })
   const sprinting=Boolean(opts.sprinting||pressed('ShiftLeft','ShiftRight'))
   const holdingBack=Boolean(opts.holdingBack||pressed('KeyS'))
   const {move,nextChainIndex}=pickNextMeleeMove({
     chainIndex:chain,
     grounded:!air,
     flying:air,
     sprinting,
     holdingBack,
     dashing:dashInfo.shouldDash
   })
   change(move.id)
   if(dashInfo.shouldDash){
     dashActive=true
     dashSpeed=dashInfo.dashSpeed
     dashTimer=dashInfo.dashDuration
     dashTargetVec.set(dashInfo.targetPoint.x,dashInfo.targetPoint.y,dashInfo.targetPoint.z)
     target=dashTargetVec
     windTime=dashInfo.dashDuration
     if(!air&&dashTargetVec.y>pos.y+1.45)onJetDashTakeoff?.()
     jetFired=true
     sound.trick('intercept')
     for(const foot of hero.feet)fx.flash(foot.getWorldPosition(new V()),kit?.color||0x66e6ff,1.65,.14)
     fx.wave(pos,2.2)
   }else if(air){
     intercept=incidents.intercept(pos,heading)
     kneeDrive=(move.id==='kick'||move.id==='spinKick')&&!!intercept&&!!rebound&&holdingBack
     if(intercept&&intercept.point.distanceTo(origin)<=SHORT_MELEE_DASH_MAX_RANGE){
       target=intercept.point
       windTime=clamp((target.distanceTo(origin)-2.9)/39,0,.38)
     }else intercept=null
   }else{
     target=lockedPt&&origin.distanceTo(lockedPt)<=6.4?lockedPt:assist(origin,heading,5.6,-.24)
   }
   chain=nextChainIndex
   chainLife=1.85+windTime
   queued=false
   sound.combat(move.clip||'punch')
 }
 function meleeAttack(opts={}){
   if(hp<=0||carrying)return false
   if(free()){
     jab(opts)
     return true
   }
   if(combo.includes(action)&&phase>.28){
     queued=true
     return true
   }
   return false
 }
 function airStrike(){
   if(!air&&!dashActive){intercept=target=null;windTime=airWind=airDrive=airReturn=0;recoil.setScalar(0);return}
   if(dashActive&&!attackDelivered){
     const fresh=getLockedTarget?.(eye(),heading,SHORT_MELEE_DASH_MAX_RANGE+4,-1)
     if(fresh){dashTargetVec.copy(fresh);target=dashTargetVec}
   }else if(intercept&&!attackDelivered){
      intercept=incidents.intercept(pos,heading,intercept)
      target=intercept?.point??null
   }
   if((action==='kick'||action==='spinKick')&&intercept&&phase<.26&&pressed('KeyS')&&rebound)kneeDrive=true
   const gap=target?eye().distanceTo(target):0
   // Release the wind-up when the target moves into melee reach.
   if(gap<(dashActive?2.25:2.8)){
     windTime=Math.min(windTime,Math.max(0,elapsed-.18*duration[action]))
     if(dashActive&&gap<2.25){dashActive=false;dashTimer=0}
   }
   const ramp=T.MathUtils.smoothstep
   airWind=target&&windTime>0?ramp(elapsed,0,.062)*(1-ramp(elapsed,.078,.164)):0
   airDrive=target&&!attackDelivered?ramp(gap,1.8,5.0)*ramp(elapsed,.04,.13)*(1-ramp(phase,.34,.5)):0
   airReturn=recoil.lengthSq()?ramp(phase,.48,.635)*(1-ramp(phase,.7,.98)):0
   if(airDrive>.46&&!jetFired){
      jetFired=true;sound.trick('intercept')
      for(const foot of hero.feet)fx.flash(foot.getWorldPosition(new V()),kit.color,1.21,.12)
   }
 }
 function pursuit(dest,dt){
   // Modify velocity only. main.motion still sweeps boots and torso for
   // each physics step and remains the sole owner of world coordinates.
   dest.multiplyScalar(.048)
   if(!attackDelivered&&target){
     const d=target.clone().sub(eye())
     const stopGap=dashActive?1.45:(kneeDrive?.958:1.36)
     const gap=d.length()-stopGap
     const burst=dashActive?1:(windTime>0?T.MathUtils.smoothstep(elapsed,.06,.139):1)
     const maxSpd=dashActive?dashSpeed:40
     const speed=clamp(gap*14,-2,maxSpd)*burst
     dest.addScaledVector(d.normalize(),speed)
     if(dashActive&&!air&&d.y<.35)dest.y=Math.max(dest.y,1.1)
     else dest.y+=airWind*1.76
     if(dashActive){
       dashTimer=Math.max(0,dashTimer-dt)
       dashFlashCD-=dt
       if(dashFlashCD<=0){
         dashFlashCD=.055
         for(const foot of hero.feet)fx.flash(foot.getWorldPosition(new V()),kit?.color||0x66e6ff,1.25,.08)
       }
       if(dashTimer<=0||gap<.55){dashActive=false;windTime=0}
     }
   }else if(attackDelivered)dest.addScaledVector(recoil,airReturn)
   vel.lerp(dest,1-Math.exp(-dt*(dashActive?28:20)))
 }
 function input(k,yaw,grounded=false,fromWheel=false){
    if(hp<=0)return false
    if(k==='Tab'&&(incidents.active||externalFight?.())){
       focused=!focused;notify(focused?'Target focus   /   On':'Target focus   /   Off',.88);return focused
    }
    if(k==='KeyE'&&carrying){
      if(grabbedEnemy){
        incidents.releaseEnemy?.(grabbedEnemy)
        grabbedEnemy=null;carrying=false
        change('idle')
        notify('Enemy dropped',.85)
        return true
      }
      if(action==='carry'||(action==='lift'&&phase>.8)){change('airdrop');return true}
      return false
    }
    if(k==='KeyT'){
      if(grabbedEnemy){
        const pt=assist(eye(),heading,SKILL_TARGET_LOCK_RANGE,.75)
        const dir=pt?pt.clone().sub(eye()).normalize():camera.getWorldDirection(tmpV).clone()
        if(dir.lengthSq()<1e-6)dir.copy(heading)
        else dir.normalize()
        if(dir.y<-.25){dir.y=.08;dir.normalize()}
        incidents.throwEnemy?.(grabbedEnemy,dir,38)
        grabbedEnemy=null;carrying=false
        change('throw');sound.combat('throw');kick(.09,.085)
        notify('Enemy thrown!',.9)
        return true
      }
      if(action==='carry'||(action==='lift'&&phase>.51)){change('throw');sound.combat('throw');return true}
      else if(!launched&&!carrying&&(free()||combo.includes(action)&&phase>.3)){
        const grabReach=kit?.hulkbuster?10.5:9.0
        const foe=incidents.active?incidents.grabEnemy?.(eye(),heading,grabReach):null
        if(foe){
          grabbedEnemy=foe;carrying=true
          change('carry');sound.combat('lift')
          notify('Enemy grabbed · [T] Throw  [E] Drop',1.4)
          return true
        }
        carrying=city.grab(eye(),heading,(o,d,l)=>{const h=trace(o,d,l,.05);return !h||h.distance>l-2.61})
        if(!carrying){notify('Face a nearby enemy or car',1.2);return false}
        const c=city.cargo;liftOrigin.set(c.x,c.y,c.z);cargoPos.copy(liftOrigin);spin=0
        change('lift');sound.combat('lift');alarm(cargoPos,21);return true
      }
      return false
    }
    if(carrying)return false
    if((k==='KeyL'||k==='ControlLeft'||k==='ControlRight')&&cd.dodge<=0&&(free()||combo.includes(action)&&phase>.51||intercept&&phase<.32||action==='hurt')){
      if(grounded&&pressed('KeyS')){
        // Travel along the facing at push-off. Looking around mid-roll
        // does not change direction or steer through an obstacle.
        evadeDir.set(Math.sin(yaw),0,Math.cos(yaw))
        change('backroll');cd.dodge=1.08;queued=false
        sound.trick('backroll');return true
      }
      dodgeSide=pressed('KeyA')?-1:pressed('KeyD')?1:-dodgeSide
      change('dodge');cd.dodge=.82;sound.trick('dodge',dodgeSide);queued=false;return true
    }
    if(k==='KeyK'&&free()){parry=.195;change('block');return true}
    if(k==='KeyY'&&(kit?.nano||kit?.blades||kit?.rivals||kit?.model51)){
      if(cd.nanoblade>0){notify('Blades   /   '+cd.nanoblade.toFixed(1)+'s',.8);return false}
      if(free()||combo.includes(action)&&phase>.35){
        change('nanoblade');cd.nanoblade=(kit?.rivals||kit?.model51)?1.9:2.4;queued=false
        target=assist(eye(),heading,9.5,-.15)
        sound.combat('cross')
        const label=kit?.model51?'Zero-Point Katana':kit?.rivals?'Chronovium blades':kit?.centurion?'Energizer blades':kit?.stealthCamo?'Stealth blades':'Nanotech blades'
        notify(kit.title+'   /   '+label,.95);return true
      }
      return false
    }
    if(k==='KeyJ'){
      if(free())jab()
      else if(combo.includes(action)&&phase>.28)queued=true
      return true
    }
    const skill=moveSkills[Number(k.slice(-1))-1]
    if(k.startsWith('Digit')&&skill&&free()&&cd[skill]<=0){
      change(skill)
      if(skill==='flame')flameMin=fromWheel?1.45:.29
      if(skill==='sweep'){queued=false;sound.combat('charge')}
      cd[skill]=[3.5,4.6,0,6.8][moveSkills.indexOf(skill)]
      return true
    }
    return false
 }
 function free(){return ['idle','pulse','beam','block','launch'].includes(action)}
 function startAction(a){
    if(!hp||carrying||(!free()&&!['slam'].includes(a)))return false
    change(a);return true
 }
 function move(dest,dt){
   if(!hp){dest.setScalar(0);vel.setScalar(0);return}
   if(action==='somersault'){
      dest.multiplyScalar(T.MathUtils.smoothstep(phase,.63,.94))
   }else if(action==='backroll'){
      const drive=T.MathUtils.smoothstep(phase,.016,.187)*(1-T.MathUtils.smoothstep(phase,.57,.956))
      dest.lerp(evadeDir.clone().multiplyScalar(10.85*drive),1-T.MathUtils.smoothstep(phase,.864,1))
   }else if(action==='dodge'){
      dest.copy(lateral).multiplyScalar(dodgeSide*(5+11*Math.sin(phase*Math.PI)))
      if(phase<.2)vel.addScaledVector(lateral,dodgeSide*Math.max(0,11-vel.dot(lateral)*dodgeSide)*Math.min(1,dt*38))
   }else if(action==='nanoblade'){
      dest.multiplyScalar(.3)
      if(target&&phase<.52){
        const d=target.clone().sub(eye())
        if(!air)d.y=0
        const reach=Math.min(24,Math.max(0,d.length()-1.35)*12)
        dest.addScaledVector(d.normalize(),reach)
        vel.lerp(dest,Math.min(1,dt*22))
      }else if(phase<.55)dest.addScaledVector(heading,7.5*Math.sin(Math.PI*phase))
   }else if(combo.includes(action)){
      if(dashActive||(air&&(intercept||windTime||recoil.lengthSq()))){pursuit(dest,dt);return}
      dest.multiplyScalar(.23)
      if(target&&phase<.48){
        const d=target.clone().sub(eye())
        if(!air)d.y=0
        const reach=Math.min(18,Math.max(0,d.length()-1.28)*11)
        dest.addScaledVector(d.normalize(),reach)
        vel.lerp(dest,Math.min(1,dt*22))
      }else if(!target){
        const lunge=action==='jetRam'?8.5:action==='spinKick'?4.6:action==='repulsorPalm'?3.2:2.8
        dest.addScaledVector(heading,lunge*Math.sin(Math.PI*phase))
      }
   }else if(action==='airdrop'&&air){
      dest.multiplyScalar(.21)
      // Let the jets lift the load, then push the pilot off the release path.
      dest.y+=3.8*Math.sin(Math.PI*clamp(phase/.44,0,1))
      dest.addScaledVector(heading,-5*Math.sin(Math.PI*clamp((phase-.39)/.43,0,1)))
   }else if(['block','throw','hurt'].includes(action))dest.multiplyScalar(.36)
   else if(carrying)dest.multiplyScalar(.48)
 }
 function update(dt,state){
    kit=state.kit;air=state.flying;age+=dt
    if(action==='sweep'&&elapsed<.38775&&elapsed+dt>=.38775)sound.combat('sweep')
    elapsed+=dt;phase=Math.min(1,elapsed/duration[action])
    // Let the knee rise before the jets ignite, then keep the fist cocked
    // until the last tenth of a second of the intercept.
    if(windTime&&phase>.18)phase=clamp((elapsed-windTime)/duration[action],.18,1)
    for(const k in cd)cd[k]=Math.max(0,cd[k]-dt)
    if(!hp)return
    invuln-=dt;parry-=dt;chainLife-=dt;grace-=dt;bruised-=dt
    if(bruised<=0)hp=Math.min(100,hp+dt*computeOverallHpRegenRate(kit,{outOfCombat:true}))
    if(chainLife<=0)chain=0
    if(kneeDrive&&connected&&phase>.614&&air&&rebound()){
      queued=false;chain=chainLife=0;change('somersault')
    }
    // A held salvo may have arrived while the rebound still owned the pose.
    // Reuse the normal input path so the cooldown starts on actual release.
    if(action==='somersault'&&phase>.712){
       if(pressed('Digit2')&&cd.salvo<=0){
          change('idle')
          input('Digit2',state.yaw)
       }else if(state.beam)change('idle')
    }
    if(action==='flame'){
      phase=Math.min(.71,phase)
      const holdingFlame=pressed('Digit3')||(flameMin>.3&&pressed('KeyF'))
      if(elapsed>3.1||!holdingFlame&&elapsed>flameMin){cd.flame=elapsed>2?2.45:.61;flameMin=.29;change('idle')}
    }
    if(action==='block'&&!pressed('KeyK'))change('idle')
    if(action==='beam'&&!state.beam)change('idle')
    if(phase>=1&&!['idle','carry','block','beam','flame'].includes(action)){
      if(action==='lift')change('carry')
      else if(combo.includes(action)&&queued)jab()
      else change('idle')
    }
    if(action==='idle'||action==='pulse'&&phase>.8){
       if(pressed('KeyJ'))jab()
       else if(pressed('KeyK'))change('block')
       else if(state.beam)change('beam')
    }
    if(combo.includes(action)&&(dashActive||intercept||windTime||recoil.lengthSq()))airStrike()
    const nearby=focused||(incidents.active||externalFight?.())&&assist(eye(),heading,11,-1)
    stance=lerp(stance,+!!(nearby||combo.includes(action)||action==='nanoblade'||action==='block'),1-Math.exp(-dt*9))
    const isMeleeNow=combo.includes(action)||action==='nanoblade'
    focusPoint=focused?assist(eye(),heading,SKILL_TARGET_LOCK_RANGE,.05):null
    if(isMeleeNow&&target&&phase<.6)focusPoint=target
    if(focusPoint){
       const d=focusPoint.clone().sub(eye())
       const cam=resolveLockedMeleeCameraFocus({
         dx:d.x,dy:d.y,dz:d.z,
         yaw:state.yaw,pitch:state.pitch,dt,
         focused,intercept:!!intercept,isMelee:isMeleeNow
       })
       state.yaw=cam.yaw
       state.pitch=cam.pitch
    }
 }
 function punch(){
   const spec=MELEE_MOVE_SPECS[action]||MELEE_MOVE_SPECS.punch
   const glove=spec.spin?1:(kit.gauntlet??1)
   const ambush=consumeAmbush?.()||1
   const dmg=spec.dmg*kit.damage*glove*ambush
   const range=spec.reach+(glove-1)*.45
   const pt=target??intercept?.point??assist(eye(),heading,range,.12)
   const d=pt?pt.clone().sub(eye()).normalize():heading.clone()
   const impactCenter=eye().addScaledVector(d,Math.min(range*.72,2.55))

   // Point-blank Repulsor Palm Blast finisher: twin glowing palm shockwave cone!
   if(spec.palmBlast){
     const blastEnd=pt&&pt.distanceTo(eye())<=range+1?pt:eye().addScaledVector(d,range)
     for(const palm of hero.palms){
       const p=palm.getWorldPosition(new V())
       fx.flash(p,kit.color,2.3,.14)
       fx.shot(p,blastEnd,false)
     }
     fx.wave(blastEnd,4.2)
     fx.flash(blastEnd,kit.color,2.4,.14)
     if(incidents.active)incidents.area(blastEnd,spec.radius+1.2,dmg,d,'pulse')
     const bossHit=(damageBoss?.(blastEnd,spec.radius+1.2,dmg)||0)>0
     const h=aimTrace(eye(),d,range,.28)
     if(h&&!h.enemy&&!h.boss&&breakAt(h.point,3.4*kit.damage*ambush,d,false,'',h,bossHit))debris.hit(h.point,h.normal,.7)
     sound.shot(false,1,range)
     sound.combat('hit','uppercut')
     kick(.118,.11,spec.hitstop)
     return
   }

   // Wide area hits for Jet Spin Kick, Jet Ram Strike, and Hammer Slam!
   let areaLanded=false
   if(spec.spin||spec.jetDash||spec.slam){
     const center=pt&&pt.distanceTo(eye())<=range+1.2?pt:impactCenter
     if(incidents.active)areaLanded=incidents.area(center,spec.radius,dmg,d,action)>0
     if((damageBoss?.(center,spec.radius,dmg)||0)>0)areaLanded=true
     fx.wave(center,spec.slam?4.1:spec.jetDash?3.4:2.8)
     fx.flash(center,kit.color,spec.slam?2.1:1.75,.12)
     if(spec.spin||spec.jetDash){
       for(const foot of hero.feet)fx.flash(foot.getWorldPosition(new V()),kit.color,1.4,.10)
     }
   }

   const h=aimTrace(eye(),d,range,.22)
   if(!h&&!areaLanded)return
   if(h){
     if(h.boss){
       if(!areaLanded)damageBoss?.(h.point,1.9,dmg)
     }else if(h.enemy){
       const loss=areaLanded?1:incidents.damage(h.enemy,dmg,d,action,h.point)
       if(air&&loss>0){
         airHits++;connected=true
         if(spec.dmg>=50){
           recoil.copy(d).lerp(heading,.43).setY(0).normalize().multiplyScalar(-5.8)
           recoil.y=2.2-1.0*d.y
         }
       }
     }else if(breakAt(h.point,(spec.dmg/20)*kit.damage*Math.sqrt(glove)*ambush,d))debris.hit(h.point,h.normal,.42)
     fx.hit(h.point,h.normal,.35*glove);fx.flash(h.point,kit.color,1.65*glove,.12)
     if(glove>1||ambush>1)fx.wave(h.point,2.4*ambush)
     else if(spec.dmg>=50&&!spec.spin&&!spec.jetDash&&!spec.slam)fx.wave(h.point,2.1)
   }
   sound.combat('hit',spec.clip||action)
   kick(spec.dmg>=50?.116:.068,.072,spec.hitstop||.035)
 }
 function bladeSlash(){
   const ambush=consumeAmbush?.()||1
   const chrono=!!(kit?.rivals||kit?.model51)
   const reach=chrono?5.4:4.8,center=eye().addScaledVector(heading,2.15)
   for(const palm of hero.palms){
     const p=palm.getWorldPosition(new V())
     fx.flash(p,kit?.model51?0xffd166:(kit?.centurion||kit?.rivals)?0x8cf8ff:0xffd272,chrono?2.3:1.9,.10)
   }
   fx.wave(center,chrono?4.6:3.8)
   if(incidents.active)incidents.area(center,reach,88*kit.damage*ambush,heading,'sweep')
   const bossSlashed=(damageBoss?.(center,reach,88*kit.damage*ambush)||0)>0
   // Sample a tight 3-ray horizontal blade arc in front of the forearms so
   // physical blades carve walls, Invasion relays, and enemy hulls cleanly without 32m beams.
   let carved=bossSlashed
   for(const yawOff of [-.34,0,.34]){
     const dir=heading.clone().applyAxisAngle(up,yawOff).normalize()
     const h=aimTrace(eye(),dir,reach,.24)
     if(!h)continue
     if(h.boss){
       fx.hit(h.point,h.normal??up,.48);fx.flash(h.point,kit.color,1.4,.08)
       carved=true
     }else if(h.enemy){
       incidents.damage(h.enemy,62*kit.damage*ambush,dir,'sweep',h.point)
       fx.hit(h.point,h.normal??up,.45);fx.flash(h.point,kit.color,1.4,.08)
       carved=true
     }else{
       if(breakAt(h.point,3.6*kit.damage*ambush,dir,false,'',h,bossSlashed))debris.hit(h.point,h.normal??up,.65)
       fx.hit(h.point,h.normal??up,.55)
       carved=true
     }
   }
   sound.combat(carved?'hit':'sweep','cross')
   kick(carved?.115:.055,carved?.11:.045,carved?.035:0)
 }
 function carryFrame(dt,yaw){
    if(grabbedEnemy){
      if(!grabbedEnemy.used||grabbedEnemy.hp<=0){grabbedEnemy=null;carrying=false;if(action==='carry')change('idle');return}
      const reach=kit?.hulkbuster?2.8:1.9
      const holdPos=eye().addScaledVector(heading,reach)
      holdPos.y+=kit?.hulkbuster?.15:-.35
      incidents.holdEnemy?.(grabbedEnemy,holdPos)
      return
    }
    if(!city.cargo){carrying=launched=false;return}
    if(carrying){
       // Attach the chassis to the two palms after the skeletal pass. The
       // underbody sits about half a metre below the car object's centre.
       hero.palms[0].getWorldPosition(palmA);hero.palms[1].getWorldPosition(palmB)
       const palms=[palmA,palmB]
       const above=tmpV.copy(palmA).lerp(palmB,.5)
       above.y=Math.max(pos.y+2.67,Math.max(palmA.y,palmB.y)+.558)
       if(action==='lift')above.lerp(pos.clone().addScaledVector(up,3),1-T.MathUtils.smoothstep(phase,.48,.96))
       if(action==='lift'){
         const f=1-(1-phase)**3
         cargoPos.copy(liftOrigin).lerp(above,f);cargoPos.y+=.86*Math.sin(f*Math.PI)
       }else cargoPos.copy(above)
       if(action==='airdrop'){
         const axis=new V(-Math.sin(yaw),0,-Math.cos(yaw))
         const push=T.MathUtils.smoothstep(phase,.3,.445)
         // Carry the vehicle clear of the visor before it starts to fall.
         cargoPos.addScaledVector(axis,push*.91)
         cargoPos.y=lerp(cargoPos.y,Math.max(pos.y+2.22,Math.max(palms[0].y,palms[1].y)+.649),push)
         if(phase>=.46){
            carrying=false;launched=true;flight=spin=0
            cargoDir.copy(axis).multiplyScalar(15.6).addScaledVector(down,35)
            sound.combat('throw')
            for(const palm of palms)fx.flash(palm,kit.color,1.56,.119)
            kick(.098,.079)
         }
       }else if(action==='throw'){
         cargoPos.addScaledVector(heading,phase*.63)
         if(phase>=.42){
            carrying=false;launched=true;flight=0;spin=0
            const point=assist(eye(),heading,SKILL_TARGET_LOCK_RANGE,.80)??trace(camera.position,heading,90,0,true)?.point
            cargoDir.copy(point?point.clone().sub(cargoPos).normalize():heading).multiplyScalar(44)
            cargoDir.y+=1.17
            fx.wave(cargoPos,2.5);kick(.09,.083)
         }
       }
       if(carrying){
         for(const palm of palms)fx.flash(palm,kit.color,.46,.085)
         city.positionCargo(cargoPos,yaw,Math.sin(age*3.4)*.034);return
       }
    }
    if(launched){
       flight+=dt;spin+=dt*4.2;cargoDir.y-=14.5*dt
       const axis=cargoDir.clone().normalize(),travel=cargoDir.length()*dt
       const h=aimTrace(cargoPos,axis,travel+.17,.86,true)
       cargoPos.addScaledVector(axis,h?Math.max(0,h.distance-.08):travel)
       city.positionCargo(cargoPos,Math.atan2(-axis.x,-axis.z),spin)
       if(h||flight>=4){
          city.releaseCargo(axis.clone().multiplyScalar(-2));launched=false
          const at=h?.point??cargoPos
          const bossHit=(damageBoss?.(at,6,118*(kit?.damage||1))||0)>0
          breakAt(at,5.25,axis,false,'',null,bossHit);debris.hit(at,h?.normal??up,.91)
          if(incidents.active)incidents.area(at,6,118,axis,'throw')
          fx.hit(at,h?.normal??up,1.27);kick(.116,.16);sound.impact()
       }
    }
 }
 function render(dt,yaw){
    if(!hp){indicators();return}
    const meleeHitPhase=MELEE_MOVE_SPECS[action]?.hitAt??.46
    if(combo.includes(action)&&!attackDelivered&&phase>=meleeHitPhase){punch();attackDelivered=true}
    if(action==='nanoblade'&&!attackDelivered&&phase>=.34){bladeSlash();attackDelivered=true}
    carryFrame(dt,yaw)
    effects.update(dt,{action,phase,camera,heading,kit,time:age})
    if(incidents.active){
       incidents.update(dt,pos,yaw,air)
       const n=incidents.stats().clears
       if(n>clears){hp=Math.min(100,hp+32);clears=n}
    }
    indicators()
 }
 function indicators(){
    const hpEl=by('hpText'),label=String(Math.ceil(hp))
    if(hpEl.textContent!==label)hpEl.textContent=label
    by('health').style.transform='scaleX('+hp/100+')'
    for(const [i,id] of ['coreSkill','swarmSkill','burnSkill','sweepSkill'].entries()){
       const item=by(id),k=moveSkills[i];item.classList.toggle('hot',action===k)
       const digit=cd[k]>0?cd[k].toFixed(1):String(i+1)
       if(item.lastElementChild.textContent!==digit)item.lastElementChild.textContent=digit
    }
 }
 return {incidents,aimTrace,sight,assist,hit,hurt,heal,setHp,input,meleeAttack,update,move,render,start,reset,clear,startAction,
   setFocused(v){focused=!!v;return focused},
   get state(){return {action,phase,kneeDrive,stance,dodgeSide,airWind,airDrive,airReturn}},get dead(){return hp<=0},get label(){return names[action]},
   get canFire(){return hp>0&&['idle','pulse','beam','launch'].includes(action)},
   get rangedFire(){return action==='beam'||moveSkills.includes(action)},
   get busy(){return !free()||carrying||action==='block'},get holding(){return carrying},get holdingEnemy(){return !!grabbedEnemy},
   stats:()=>({action,phase,hp,cd:{...cd},focused,commands,carrying,grabbedEnemy:!!grabbedEnemy,launched,kneeDrive,airHits,airWind,airDrive,airReturn,dashActive,...effects.stats(),patrol:incidents.stats()})}
}
