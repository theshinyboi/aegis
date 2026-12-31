import * as T from 'three'
import data from '../models/generated/assets30-data.js'
import animation from '../models/generated/gear32-data.js'
import {
  attachSuitNanoshield,
  buildNanotechSuite,
  buildSpecialtyWristBlades,
  createSuitWeaponPalette,
  suitWeaponStyle
} from './nano-weapons.js'
import {getModel51Skin,getModel51Mode} from './model51-data.js'
import {attachModel51PowerMods} from './model51-power-mods.js'

// Smooth subframe reads of the two Blender control curves.
function releaseCurve(cue,phase){
  if(!(phase>0&&phase<1))return 0
  const p=phase*(cue.length-1),i=Math.floor(p)
  return cue[i]+(cue[i+1]-cue[i])*(p-i)
}
function bracer(m,side,k,state){
  const active=state.action==='pulse'&&!!state.hand===(side>0)&&!state.showcase&&!state.statue
  const chord=active?releaseCurve(animation.cues.bracer,state.phase):0
  m.scale.set(side*(1+.11*chord),1-.071*chord,1+.065*chord)
  m.rotation.y=side*.16*chord
}

function mark50Modules({limbs,spine},modules,label='Mark 50',comic=false,finish=null,style=null){
  const resolvedStyle=style||(label==='Mark 85'?'endgame':comic?'comic':'fluid')
  buildNanotechSuite({limbs,spine},modules,label,finish,resolvedStyle)
}

export function rig30(id,{head,spine,hip,limbs},{modules,mat,rgb,finish,title}){
  const models={}
  function attach(name,parent,s,x,y,z,driver){
    let g=models[name]
    if(!g){
      const [position,index,colors]=data[name]
      g=models[name]=new T.BufferGeometry()
      const vertices=[],tints=[]
      const slots={0xb8b6a9:2,0x3c454b:1,0xd08b37:9,0xffe498:7,0xf8faf2:7}
      for(let i=0;i<index.length;i++){
        const j=index[i]*3
        vertices.push(position[j]*.0001,position[j+1]*.0001,position[j+2]*.0001)
        rgb[slots[colors[Math.floor(i/3)]]??3].toArray(tints,i*3)
      }
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
      g.setIndex(Array.from(index.keys()));g.computeVertexNormals();g.computeBoundingSphere()
    }
    const mesh=new T.Mesh(g,mat)
    mesh.position.set(x*s,y,z);mesh.scale.x=s;mesh.name=name;mesh.castShadow=true
    modules.push({mesh,parent,driver,s})
    return mesh
  }
  for(const s of [-1,1]){
    const limb=limbs[+(s>0)]
    if(id<27){
      const shoulder=attach('shell',limb.arm,s,.03,.008,0)
      shoulder.scale.multiplyScalar(id===25?.74:1.04)
      const cuff=attach('bracer',limb.elbow,s,.083,-.163,0,id===26?bracer:undefined)
      cuff.scale.multiplyScalar(id===25?.68:1)
    }
    if(id===25){
      const pivot=attach('spar',spine,s,.098,.384,.183,(m,side,k,state)=>{
        const lift=state.statue?.16:state.showcase?.32:Math.min(1,k.glide*2.35)
        m.scale.set(side*(.29+lift*.71),.61+.39*lift,.78)
        m.rotation.set(-.42*(1-lift)-.16*lift*k.boost,-side*.22*lift,side*(-1.28+lift*1.41+.043*lift*Math.sin(k.t*4.4)),'YXZ')
      })
      for(let j=0;j<10;j++){
        const f=j/9
        attach('plume'+j%3,pivot,1,.28+.91*f,.18+.12*f,.065+j*.012,(m,side,k,state)=>{
          const open=state.statue?.1:state.showcase?.31:Math.min(1,k.glide*2.35)
          const a=Math.max(0,Math.min(1,open*1.35-f*.31))
          m.scale.set(.18+(.57+.5*f)*a,.59+.38*a,.77)
          m.rotation.z=-.12-a*(1.39-1.08*f+.18*k.boost)+.045*a*Math.sin(k.t*5-f*2)
          m.rotation.x=.1*Math.sin(k.t*4-j*.42)*a
        })
      }
    }
  }
  if(id===26){
    attach('shell',spine,1,.277,.49,.11)
    attach('cascade',spine,1,.277,.645,-.038,(m,s,k,state)=>{
      const {userData:cue}=m
      cue.poseTime=k.t
      const playing=!state.statue&&!state.showcase
      if(!playing)cue.cast=undefined
      const age=cue.cast==null?(state.action==='beam'?k.t%.073:0):k.t-cue.cast
      const glow=playing?releaseCurve(animation.cues.shoulder,age/.073):0
      m.scale.set(1+.071*glow,1+.071*glow,1)
      m.rotation.z=k.rotor+.14*glow
      m.rotation.x=(state.sightPitch||0)*k.hit
      m.position.z=-.038+.04*k.hit
    })
  }
  if(id===29){
    // Mark 47 modular flight pack: sculpted swept stabilizers matching Mark 47 silver/red/gold finish.
    const pal47=createSuitWeaponPalette(finish||rgb,'classic')
    for(const side of [-1,1]){
      const pack=new T.Group();pack.name='Mark 47 modular flight stabilizer '+side
      const foil=new T.Shape()
      foil.moveTo(0,.22);foil.lineTo(side*.11,.16);foil.lineTo(side*.22,-.18)
      foil.lineTo(side*.14,-.28);foil.lineTo(side*.02,-.12);foil.closePath()
      const plate=new T.Mesh(
        new T.ExtrudeGeometry(foil,{depth:.026,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.007,bevelThickness:.006}),
        pal47.edge
      )
      plate.position.set(side*.08,0,0);plate.castShadow=true;pack.add(plate)
      const tipShape=new T.Shape()
      tipShape.moveTo(side*.08,-.04);tipShape.lineTo(side*.20,-.16);tipShape.lineTo(side*.15,-.26);tipShape.lineTo(side*.04,-.12);tipShape.closePath()
      const redTip=new T.Mesh(
        new T.ExtrudeGeometry(tipShape,{depth:.032,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.005}),
        pal47.shell
      )
      redTip.position.set(side*.08,0,-.003);pack.add(redTip)
      const emitter=new T.Mesh(new T.CylinderGeometry(.044,.068,.18,12),pal47.dark)
      emitter.rotation.x=Math.PI/2;emitter.position.set(side*.105,-.03,.068);pack.add(emitter)
      const jetRing=new T.Mesh(new T.TorusGeometry(.042,.009,6,14),pal47.glow)
      jetRing.position.set(side*.105,-.03,.158);pack.add(jetRing)
      pack.visible=false
      modules.push({mesh:pack,parent:spine,s:side,driver(_mesh,_side,k,state){
        const active=state.fly&&!state.showcase&&!state.statue?1:0
        const boost=Math.max(0,Math.min(1,k.boost||0))
        const t=Math.max(0,Math.min(1,boost/.18));const open=t*t*(3-2*t)*active
        pack.visible=open>.015
        pack.position.set(side*.07*open,.39,-.015-.08*open)
        pack.rotation.set(.22*open,side*.04*open,-side*.18*open)
        pack.scale.setScalar(.12+.88*open)
      }})
    }
  }
  if(id===27)mark50Modules({limbs,spine},modules,'Mark 50',false,finish||rgb)
  if(id===28||id===30){
    mark50Modules({limbs,spine},modules,id===30?'Mark 85':'Bleeding Edge',id===28,finish||rgb)
    if(id===30){
      const pal85=createSuitWeaponPalette(finish||rgb,'endgame')
      const array=new T.Group();array.name='Mark 85 lightning refocuser'
      const vaneShape=new T.Shape()
      vaneShape.moveTo(0,0);vaneShape.lineTo(.036,.02);vaneShape.lineTo(.048,.165);vaneShape.lineTo(.014,.215);vaneShape.lineTo(-.018,.14);vaneShape.closePath()
      const vaneGeo=new T.ExtrudeGeometry(vaneShape,{depth:.020,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004})
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const pod=new T.Group()
          const clamp=new T.Mesh(new T.BoxGeometry(.042,.055,.046),pal85.accent)
          pod.add(clamp)
          const vane=new T.Mesh(vaneGeo,pal85.shell)
          vane.position.set(0,.01,-.01);vane.scale.x=side;pod.add(vane)
          const coil=new T.Mesh(new T.BoxGeometry(.014,.165,.024),pal85.glow)
          coil.position.set(side*.020,.10,.008);pod.add(coil)
          pod.position.set(side*(.082+j*.046),.39-j*.068,.138)
          pod.rotation.z=-side*(.38+j*.15)
          array.add(pod)
        }
      }
      modules.push({mesh:array,parent:spine,s:1,driver(_mesh,_side,k,state){
        const active=(state.shockCD>3.1||k.boost>.4||state.shieldLife>0)?1:0
        array.visible=active>0||!state.statue
        array.scale.setScalar(.86+.24*active)
      }})
    }
  }
  if(id===31){
    // Starboost (Mark 39) twin sub-orbital dorsal booster pack.
    const white=new T.MeshStandardMaterial({color:0xeef2f7,metalness:.55,roughness:.24})
    const dark=new T.MeshStandardMaterial({color:0x1d2028,metalness:.75,roughness:.3})
    const cyan=new T.MeshStandardMaterial({color:0x5be4ff,emissive:0x1b9ec8,emissiveIntensity:2.0,metalness:.3,roughness:.18})
    for(const side of [-1,1]){
      const pod=new T.Group();pod.name='Starboost sub-orbital thruster '+side
      const hull=new T.Mesh(new T.CylinderGeometry(.075,.095,.54,12),white)
      hull.position.set(side*.145,.34,.14);hull.rotation.x=-.14;pod.add(hull)
      const nozzle=new T.Mesh(new T.CylinderGeometry(.082,.105,.12,12),dark)
      nozzle.position.set(side*.145,.04,.18);nozzle.rotation.x=-.14;pod.add(nozzle)
      const flame=new T.Mesh(new T.ConeGeometry(.078,.42,10),cyan)
      flame.position.set(side*.145,-.21,.22);flame.rotation.x=Math.PI-.14;pod.add(flame)
      modules.push({mesh:pod,parent:spine,s:side,driver(_mesh,_side,k,state){
        const thrust=state.fly&&!state.showcase&&!state.statue?Math.max(0,k.boost||0):0
        flame.visible=thrust>.06
        flame.scale.set(1,0.4+1.35*thrust,1)
      }})
    }
  }
  if(id===32){
    // Rescue (Mark 49): sculpted sapphire/champagne airfoil wing-drones that orbit when active.
    const pal49=createSuitWeaponPalette(finish||rgb,'rescue')
    const array=new T.Group();array.name='Rescue drone array'
    const drones=[]
    for(let i=0;i<6;i++){
      const side=i%2?1:-1,tier=Math.floor(i/2)
      const len=.36-.04*tier
      const foil=new T.Shape()
      foil.moveTo(0,len*.52);foil.lineTo(.048,len*.18);foil.lineTo(.036,-len*.48)
      foil.lineTo(0,-len*.55);foil.lineTo(-.036,-len*.48);foil.lineTo(-.048,len*.18);foil.closePath()
      const drone=new T.Group();drone.name='Rescue drone '+i
      const wing=new T.Mesh(
        new T.ExtrudeGeometry(foil,{depth:.024,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.005}),
        pal49.shell
      )
      wing.position.z=-.012;wing.castShadow=true;drone.add(wing)
      const trim=new T.Mesh(new T.BoxGeometry(.078,.075,.036),pal49.accent)
      trim.position.y=.07;drone.add(trim)
      const lensRing=new T.Mesh(new T.TorusGeometry(.026,.006,6,14),pal49.edge)
      lensRing.position.set(0,-.04,-.026);drone.add(lensRing)
      const lens=new T.Mesh(new T.CylinderGeometry(.021,.021,.022,12),pal49.hot)
      lens.rotation.x=Math.PI/2;lens.position.set(0,-.04,-.024);drone.add(lens)
      array.add(drone)
      drones.push({drone,side,tier,index:i})
    }
    modules.push({mesh:array,parent:spine,s:1,driver(_mesh,_side,k,state){
      const deployed=Math.max(0,Math.min(1,state.rescueDrones||state.crabCannon||0))
      const open=deployed*deployed*(3-2*deployed)
      const glide=state.statue?.15:state.showcase?.35:Math.min(1,(k.glide||0)*1.6)
      for(const {drone,side,tier,index} of drones){
        const dockedX=side*(.115+tier*.075+.06*glide)
        const dockedY=.43-tier*.075+.03*glide
        const dockedZ=.135+tier*.018
        const angle=k.t*2.4+index*(Math.PI/3)
        const orbitX=Math.cos(angle)*.78
        const orbitY=.38+Math.sin(angle*1.5)*.22+(tier-1)*.11
        const orbitZ=Math.sin(angle)*.52-.08
        drone.position.set(
          dockedX+(orbitX-dockedX)*open,
          dockedY+(orbitY-dockedY)*open,
          dockedZ+(orbitZ-dockedZ)*open
        )
        drone.rotation.set(
          -.18*(1-open)+.08*Math.sin(k.t*3+index)*open,
          side*.22*(1-open),
          -side*(.42+tier*.24+.32*glide)*(1-open)+Math.sin(angle)*.25*open
        )
      }
    }})
  }
  if(id===33){
    // Stealth (Mark 15 Sneaky): angular low-observable radar-deflecting chines & forearm stealth blades.
    const camoU={value:0}
    const cloakMat=m=>{
      m.onBeforeCompile=sh=>{
        sh.uniforms.stealthCloak=camoU
        sh.fragmentShader='uniform float stealthCloak;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
          if(stealthCloak>.001){
            float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(ign<stealthCloak*.93)discard;
            outgoingLight=mix(outgoingLight*(1.-stealthCloak*.65),vec3(.16,.72,.98)*.42,stealthCloak*.82);
          }
          #include <opaque_fragment>
        `)
      }
      m.userData={...(m.userData||{}),hasStealthCloak:true}
      return m
    }
    const obsidian=cloakMat(new T.MeshStandardMaterial({color:0x171b22,metalness:.62,roughness:.36}))
    const slate=cloakMat(new T.MeshStandardMaterial({color:0x36404f,metalness:.74,roughness:.28}))
    const teal=cloakMat(new T.MeshStandardMaterial({color:0x2ec4e6,emissive:0x0e6f8a,emissiveIntensity:1.5,metalness:.3,roughness:.2}))
    for(const side of [-1,1]){
      const fin=new T.Group();fin.name='Stealth dorsal chine '+side
      const main=new T.Mesh(new T.BoxGeometry(.045,.46,.18),obsidian)
      main.position.set(side*.125,.38,.145);main.rotation.set(.16,side*.18,-side*.22);main.castShadow=true;fin.add(main)
      const edge=new T.Mesh(new T.BoxGeometry(.05,.42,.025),slate)
      edge.position.set(side*.14,.38,.22);edge.rotation.set(.16,side*.18,-side*.22);fin.add(edge)
      const slit=new T.Mesh(new T.BoxGeometry(.016,.24,.018),teal)
      slit.position.set(side*.145,.39,.232);slit.rotation.set(.16,side*.18,-side*.22);fin.add(slit)
      modules.push({mesh:fin,parent:spine,s:side,driver(_mesh,_side,k,state){
        const camo=state.showcase||state.statue?0:Math.max(0,Math.min(1,state.stealthCamo||0))
        camoU.value=camo
        teal.emissiveIntensity=camo>.05?0.45+.35*Math.sin(k.t*9):1.5
      }})
    }
    buildSpecialtyWristBlades({
      limbs,modules,label:'Stealth wrist blade',
      finish:finish||rgb,style:'stealth',wrapMat:cloakMat
    })
    attachSuitNanoshield(limbs,modules,'Stealth',finish||rgb,'stealth',cloakMat)
  }
  if(id===34){
    // Silver Centurion (Mark 33): sculpted wrist energizer blades and dorsal gatling (clean shoulders, no boxy pauldrons).
    const pal33=createSuitWeaponPalette(finish||rgb,'centurion')
    buildSpecialtyWristBlades({
      limbs,modules,label:'Silver Centurion energizer blade',
      finish:finish||rgb,style:'centurion'
    })
    const turret=new T.Group();turret.name='Silver Centurion shoulder gatling'
    const mountArm=new T.Mesh(new T.BoxGeometry(.055,.22,.08),pal33.dark)
    mountArm.position.set(.21,.49,.08);turret.add(mountArm)
    const carriage=new T.Group();carriage.position.set(.22,.59,.02);turret.add(carriage)
    const cowlShape=new T.Shape()
    cowlShape.moveTo(-.058,.048);cowlShape.lineTo(.058,.048);cowlShape.lineTo(.072,0);cowlShape.lineTo(.054,-.054);cowlShape.lineTo(-.054,-.054);cowlShape.lineTo(-.072,0);cowlShape.closePath()
    const cowlGeo=new T.ExtrudeGeometry(cowlShape,{depth:.24,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.005})
    cowlGeo.translate(0,0,-.12)
    const housing=new T.Mesh(cowlGeo,pal33.edge)
    housing.castShadow=true;carriage.add(housing)
    const stripe=new T.Mesh(new T.BoxGeometry(.065,.022,.22),pal33.shell)
    stripe.position.set(0,.054,0);carriage.add(stripe)
    const rotor=new T.Group();carriage.add(rotor)
    const bGeo=new T.CylinderGeometry(.012,.014,.30,8)
    for(let b=0;b<4;b++){
      const a=b*Math.PI/2+Math.PI/4
      const barrel=new T.Mesh(bGeo,pal33.dark)
      barrel.rotation.x=-Math.PI/2
      barrel.position.set(Math.cos(a)*.028,Math.sin(a)*.028,-.20)
      rotor.add(barrel)
    }
    const clampDisk=new T.Mesh(new T.CylinderGeometry(.044,.044,.016,12),pal33.accent)
    clampDisk.rotation.x=Math.PI/2;clampDisk.position.set(0,0,-.29);rotor.add(clampDisk)
    const tip=new T.Mesh(new T.TorusGeometry(.044,.009,6,14),pal33.glow)
    tip.position.set(0,0,-.34);carriage.add(tip)
    let rotorAngle=0
    modules.push({mesh:turret,parent:spine,s:1,driver(_mesh,_side,k,state){
      const live=Math.max(state.autoTurret||0,state.crabCannon||0,state.nanoGun||0)
      const up=state.statue?.35:state.showcase?.6:Math.max(.25,live)
      carriage.rotation.x=(state.sightPitch||0)*.5*live-.15*(1-up)
      carriage.rotation.y=(state.turretYaw||0)*live
      if(live>.05){
        rotorAngle=(rotorAngle+(k.dt||0)*54*live)%(Math.PI*2)
        rotor.rotation.z=rotorAngle
      }
    }})
  }
  if(id===35||id===36){
    const isM51=id===35
    const prefix=isM51?'Model 51':'Marvel Rivals'
    // Chronovium Duelist / Endgame Rivals armor: clean, sleek base armor with a flush
    // beveled diamond Chronovium Arc Reactor inlay. External nanotech overdrive X-wings,
    // forearm Nano-Pulse accelerators, and micro-missile pods remain completely retracted
    // inside the nanosuit and materialize ONLY when Armor Overdrive (E) or Micro-Missiles (F) engage.
    const scarlet=new T.MeshStandardMaterial({color:isM51?0xc91e28:0xa91620,metalness:.88,roughness:.18})
    const gold=new T.MeshStandardMaterial({color:isM51?0xf2c45a:0xe2b34c,metalness:.92,roughness:.16})
    const carbon=new T.MeshStandardMaterial({color:isM51?0x1b2029:0x24262e,metalness:.78,roughness:.28})
    const chrono=new T.MeshStandardMaterial({color:0x8cf8ff,emissive:0x1fb8e8,emissiveIntensity:2.3,metalness:.18,roughness:.14})
    const modeTintColor=new T.Color()
    const clamp01=x=>Math.max(0,Math.min(1,x))
    const ease=x=>{x=clamp01(x);return x*x*(3-2*x)}

    // Flush low-profile beveled diamond Chronovium Arc Reactor (no protruding chest blocks)
    const diamondShape=(w,h)=>{
      const s=new T.Shape()
      s.moveTo(0,h);s.lineTo(w,0);s.lineTo(0,-h);s.lineTo(-w,0);s.closePath()
      return s
    }
    const reactor=new T.Group();reactor.name=prefix+' diamond reactor'
    const bezelGeo=new T.ExtrudeGeometry(diamondShape(.066,.078),{depth:.009,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.004})
    const bezel=new T.Mesh(bezelGeo,gold)
    bezel.position.set(0,.388,-.196);reactor.add(bezel)
    const innerGeo=new T.ExtrudeGeometry(diamondShape(.048,.058),{depth:.011,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.003,bevelThickness:.003})
    const bezelInner=new T.Mesh(innerGeo,carbon)
    bezelInner.position.set(0,.388,-.199);reactor.add(bezelInner)
    const gemGeo=new T.ExtrudeGeometry(diamondShape(.035,.043),{depth:.013,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.0025,bevelThickness:.0025})
    const gem=new T.Mesh(gemGeo,chrono)
    gem.position.set(0,.388,-.202);reactor.add(gem)
    let lastReactorKey=''
    modules.push({mesh:reactor,parent:spine,s:1,driver(mesh,_side,k,state){
      if(!isM51&&state.rivalsGlbLive){mesh.visible=false;return}
      mesh.visible=true
      const od=ease(state.rivalsOverdrive||0)
      if(isM51){
        const odHi=od>0.15?1:0
        const key=`${state.model51Skin||''}|${state.model51Mode||''}|${odHi}`
        if(key!==lastReactorKey){
          lastReactorKey=key
          const skin=getModel51Skin(state.model51Skin)
          const gc=skin.gearColors
          scarlet.color.setHex(gc.shell)
          gold.color.setHex(gc.trim)
          carbon.color.setHex(gc.carbon)
          const modeSpec=state.model51Mode?getModel51Mode(state.model51Mode):null
          const targetHex=odHi?0x64ffea:(modeSpec&&state.model51Mode!=='assault'?modeSpec.hex:gc.energy)
          modeTintColor.setHex(targetHex)
        }
      }else{
        const odHi=od>0.15?1:0
        const key=`rivals|${odHi}`
        if(key!==lastReactorKey){
          lastReactorKey=key
          modeTintColor.setHex(odHi?0x64ffea:0x64f0ff)
        }
      }
      chrono.color.copy(modeTintColor)
      chrono.emissive.copy(modeTintColor).multiplyScalar(.82)
      chrono.emissiveIntensity=2.2+2.1*od+.38*Math.sin(k.t*12)*od
      gem.scale.set(1+.14*od,1+.14*od,1+.2*od)
    }})

    if(isM51){
      // Skin #2: Hex-Prime Obsidian dorsal stealth cowls & hex brow crest
      const hexAero=new T.Group();hexAero.name='Model 51 hex aero';hexAero.visible=false
      const hexCowlShape=new T.Shape()
      hexCowlShape.moveTo(0,0);hexCowlShape.lineTo(.085,.04);hexCowlShape.lineTo(.145,.20);hexCowlShape.lineTo(.05,.24);hexCowlShape.lineTo(-.01,.09);hexCowlShape.closePath()
      const hexCowlGeo=new T.ExtrudeGeometry(hexCowlShape,{depth:.026,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.005})
      for(const s of [-1,1]){
        const cowl=new T.Mesh(hexCowlGeo,carbon)
        cowl.scale.x=s;cowl.position.set(s*.095,.36,.125);cowl.rotation.set(.18,-s*.26,-s*.18)
        const slit=new T.Mesh(new T.BoxGeometry(.012,.14,.014),chrono)
        slit.position.set(s*.065,.12,.018);slit.rotation.z=-s*.22
        cowl.add(slit)
        hexAero.add(cowl)
      }
      modules.push({mesh:hexAero,parent:spine,s:1,driver(mesh,_s,_k,state){
        mesh.visible=state.model51Skin==='hex_obsidian'
      }})
      if(head){
        const hexCrest=new T.Group();hexCrest.name='Model 51 hex crest';hexCrest.visible=false
        const browGem=new T.Mesh(new T.OctahedronGeometry(.018,0),chrono)
        browGem.position.set(0,.192,-.106);browGem.scale.set(1.2,.75,.7)
        hexCrest.add(browGem)
        for(const s of [-1,1]){
          const ear=new T.Mesh(new T.BoxGeometry(.016,.058,.065),gold)
          ear.position.set(s*.086,.155,-.01);ear.rotation.set(.25,0,-s*.18)
          hexCrest.add(ear)
        }
        modules.push({mesh:hexCrest,parent:head,s:1,driver(mesh,_s,_k,state){
          mesh.visible=state.model51Skin==='hex_obsidian'
        }})
      }

      // Skin #3: Samurai Oni-Prime swept dorsal blades & forged gold oni helmet crest
      const samuraiBlades=new T.Group();samuraiBlades.name='Model 51 samurai blades';samuraiBlades.visible=false
      const katanaShape=new T.Shape()
      katanaShape.moveTo(0,0);katanaShape.lineTo(.052,.03);katanaShape.lineTo(.22,.36);katanaShape.lineTo(.14,.42);katanaShape.lineTo(.025,.16);katanaShape.closePath()
      const katanaGeo=new T.ExtrudeGeometry(katanaShape,{depth:.018,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004})
      for(const s of [-1,1]){
        const fin=new T.Group()
        fin.position.set(s*.085,.41,.132);fin.rotation.set(-.12,-s*.24,-s*.16)
        const plate=new T.Mesh(katanaGeo,scarlet)
        plate.scale.x=s
        const trim=new T.Mesh(new T.BoxGeometry(.016,.28,.024),gold)
        trim.position.set(s*.11,.21,.01);trim.rotation.z=-s*.46
        const edgeGlow=new T.Mesh(new T.BoxGeometry(.008,.31,.012),chrono)
        edgeGlow.position.set(s*.135,.22,.01);edgeGlow.rotation.z=-s*.46
        fin.add(plate,trim,edgeGlow)
        samuraiBlades.add(fin)
      }
      modules.push({mesh:samuraiBlades,parent:spine,s:1,driver(mesh,_s,_k,state){
        mesh.visible=state.model51Skin==='samurai_crimson'
      }})
      if(head){
        const oniCrest=new T.Group();oniCrest.name='Model 51 samurai crest';oniCrest.visible=false
        const centerMedallion=new T.Mesh(new T.OctahedronGeometry(.021,0),chrono)
        centerMedallion.position.set(0,.198,-.108)
        oniCrest.add(centerMedallion)
        for(const s of [-1,1]){
          const horn=new T.Mesh(new T.BoxGeometry(.018,.125,.018),gold)
          horn.position.set(s*.048,.245,-.092);horn.rotation.set(.18,0,-s*.52)
          oniCrest.add(horn)
        }
        modules.push({mesh:oniCrest,parent:head,s:1,driver(mesh,_s,_k,state){
          mesh.visible=state.model51Skin==='samurai_crimson'
        }})
      }

      // Skin #4: Chrono-Spectre floating prismatic halo ring & levitating wing foils
      const spectrePrisms=new T.Group();spectrePrisms.name='Model 51 spectre prisms';spectrePrisms.visible=false
      const halo=new T.Mesh(new T.TorusGeometry(.21,.011,8,32),gold)
      halo.position.set(0,.46,.165);halo.rotation.x=.22
      const haloCore=new T.Mesh(new T.TorusGeometry(.18,.007,6,28),chrono)
      haloCore.position.set(0,.46,.165);haloCore.rotation.x=.22
      spectrePrisms.add(halo,haloCore)
      const prismFoils=[]
      for(const s of [-1,1]){
        const foil=new T.Group()
        foil.position.set(s*.27,.49,.16)
        const crystal=new T.Mesh(new T.OctahedronGeometry(.085,0),chrono)
        crystal.scale.set(.48,1.85,.28)
        const frame=new T.Mesh(new T.OctahedronGeometry(.092,0),gold)
        frame.scale.set(.24,1.95,.16)
        foil.add(crystal,frame)
        foil.rotation.z=-s*.34
        spectrePrisms.add(foil)
        prismFoils.push({foil,s})
      }
      let haloAngle=0
      modules.push({mesh:spectrePrisms,parent:spine,s:1,driver(mesh,_s,k,state){
        mesh.visible=state.model51Skin==='chrono_spectre'
        if(!mesh.visible)return
        haloAngle=(haloAngle+(k.dt||0)*1.2)%(Math.PI*2)
        haloCore.rotation.z=haloAngle
        for(const p of prismFoils){
          p.foil.position.y=.49+.028*Math.sin(k.t*3.2+p.s)
          p.foil.rotation.y=p.s*.18*Math.sin(k.t*2.1)
        }
      }})
    }

    // Sculpted swept-back Chronovium Nanotech X-Wings — hidden unless Armor Overdrive (E) is active
    for(const side of [-1,1]){
      const wing=new T.Group();wing.name=prefix+' overdrive wing '+side
      wing.position.set(side*.105,.42,.138)
      wing.visible=false

      const upperShape=new T.Shape()
      upperShape.moveTo(0,0)
      upperShape.lineTo(side*.09,.06)
      upperShape.lineTo(side*.34,.31)
      upperShape.lineTo(side*.46,.54)
      upperShape.lineTo(side*.35,.50)
      upperShape.lineTo(side*.14,.26)
      upperShape.lineTo(side*.02,.10)
      upperShape.closePath()
      const upperFoil=new T.Mesh(
        new T.ExtrudeGeometry(upperShape,{depth:.022,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.007,bevelThickness:.006}),
        scarlet
      )
      upperFoil.rotation.y=-side*.26
      upperFoil.castShadow=true
      wing.add(upperFoil)

      const trimShape=new T.Shape()
      trimShape.moveTo(side*.05,.05)
      trimShape.lineTo(side*.22,.22)
      trimShape.lineTo(side*.30,.39)
      trimShape.lineTo(side*.23,.37)
      trimShape.lineTo(side*.07,.16)
      trimShape.closePath()
      const trimFoil=new T.Mesh(
        new T.ExtrudeGeometry(trimShape,{depth:.026,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004}),
        gold
      )
      trimFoil.position.z=-.002
      trimFoil.rotation.y=-side*.26
      wing.add(trimFoil)

      const featherShape=new T.Shape()
      featherShape.moveTo(side*.12,.14)
      featherShape.lineTo(side*.37,.35)
      featherShape.lineTo(side*.54,.60)
      featherShape.lineTo(side*.44,.49)
      featherShape.lineTo(side*.18,.21)
      featherShape.closePath()
      const plasmaBlade=new T.Mesh(
        new T.ExtrudeGeometry(featherShape,{depth:.010,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.003,bevelThickness:.003}),
        chrono
      )
      plasmaBlade.position.z=.006
      plasmaBlade.rotation.y=-side*.26
      wing.add(plasmaBlade)

      const lowerShape=new T.Shape()
      lowerShape.moveTo(0,-.02)
      lowerShape.lineTo(side*.08,-.07)
      lowerShape.lineTo(side*.28,-.26)
      lowerShape.lineTo(side*.34,-.38)
      lowerShape.lineTo(side*.23,-.32)
      lowerShape.lineTo(side*.05,-.13)
      lowerShape.closePath()
      const lowerFoil=new T.Mesh(
        new T.ExtrudeGeometry(lowerShape,{depth:.018,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.004}),
        carbon
      )
      lowerFoil.rotation.y=-side*.22
      wing.add(lowerFoil)

      const lowerEdgeShape=new T.Shape()
      lowerEdgeShape.moveTo(side*.09,-.11)
      lowerEdgeShape.lineTo(side*.30,-.29)
      lowerEdgeShape.lineTo(side*.39,-.43)
      lowerEdgeShape.lineTo(side*.27,-.34)
      lowerEdgeShape.closePath()
      const lowerGlow=new T.Mesh(
        new T.ExtrudeGeometry(lowerEdgeShape,{depth:.009,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.0025,bevelThickness:.0025}),
        chrono
      )
      lowerGlow.position.z=.005
      lowerGlow.rotation.y=-side*.22
      wing.add(lowerGlow)

      modules.push({mesh:wing,parent:spine,s:side,driver(mesh,s,k,state){
        if(!isM51&&state.rivalsGlbLive){mesh.visible=false;return}
        const raw=state.showcase||state.statue?0:(state.rivalsOverdrive||0)
        const od=ease(raw)
        mesh.visible=od>.015
        if(!mesh.visible)return
        mesh.scale.setScalar(.08+.92*od)
        mesh.position.set(s*(.095+.035*od),.41+.02*od,.13+.025*od)
        mesh.rotation.set(-.10*od,s*(.08+.22*od),-s*.18*(1-od))
        const pulse=1+.07*Math.sin(k.t*15)*od
        plasmaBlade.scale.set(pulse,pulse,1)
        lowerGlow.scale.set(pulse,pulse,1)
      }})
    }

    // Sculpted Shoulder Micro-Missile Pods & Forearm Nano-Pulse Accelerators (deploy ONLY on skill use)
    const shroudShape=new T.Shape()
    shroudShape.moveTo(-.055,-.028);shroudShape.lineTo(.055,-.028)
    shroudShape.lineTo(.072,.012);shroudShape.lineTo(.038,.038)
    shroudShape.lineTo(-.038,.038);shroudShape.lineTo(-.072,.012);shroudShape.closePath()
    const shroudGeo=new T.ExtrudeGeometry(shroudShape,{depth:.145,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.005})
    shroudGeo.translate(0,0,-.072)

    const cuffShape=new T.Shape()
    cuffShape.moveTo(-.034,.085);cuffShape.lineTo(.034,.085)
    cuffShape.lineTo(.046,-.02);cuffShape.lineTo(.028,-.105)
    cuffShape.lineTo(-.028,-.105);cuffShape.lineTo(-.046,-.02);cuffShape.closePath()
    const cuffGeo=new T.ExtrudeGeometry(cuffShape,{depth:.042,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.004})
    const collarGeo=new T.CylinderGeometry(.052,.058,.024,6)
    const podTubeGeo=new T.CylinderGeometry(.011,.013,.12,8)
    const podBoreGeo=new T.CircleGeometry(.009,10)
    const emitterRailGeo=new T.CylinderGeometry(.012,.016,.165,10)
    const emitterRingGeo=new T.TorusGeometry(.032,.007,7,16)

    for(const limb of limbs){
      const side=limb.s
      const pod=new T.Group();pod.name=prefix+' missile pod '+side
      pod.visible=false
      const housing=new T.Mesh(shroudGeo,scarlet)
      housing.castShadow=true;pod.add(housing)
      const collar=new T.Mesh(collarGeo,gold)
      collar.rotation.x=Math.PI/2;collar.position.set(0,.01,-.074);pod.add(collar)
      for(let t=0;t<3;t++){
        const tx=(t-1)*.031
        const tube=new T.Mesh(podTubeGeo,carbon)
        tube.rotation.x=Math.PI/2;tube.position.set(tx,.008,-.035);pod.add(tube)
        const bore=new T.Mesh(podBoreGeo,chrono)
        bore.rotation.y=Math.PI;bore.position.set(tx,.008,-.097);pod.add(bore)
      }
      modules.push({mesh:pod,parent:limb.arm,s:side,driver(mesh,s,_k,state){
        if(!isM51&&state.rivalsGlbLive){mesh.visible=false;return}
        const raw=state.showcase||state.statue?0:Math.max(state.rivalsMissiles||0,state.rivalsMissile||0,(state.rivalsOverdrive||0)*.85)
        const open=ease(raw)
        mesh.visible=open>.015
        if(!mesh.visible)return
        mesh.position.set(s*(.055+.028*open),.052+.028*open,-.01-.02*open)
        mesh.rotation.set(-.10*open,0,-s*.20)
        mesh.scale.setScalar(.1+.9*open)
      }})

      const cuff=new T.Group();cuff.name=prefix+' nano emitter '+side
      cuff.visible=false
      const cowl=new T.Mesh(cuffGeo,scarlet)
      cowl.rotation.y=side*Math.PI/2
      cowl.position.set(side*.038,-.075,0)
      cuff.add(cowl)
      const rail=new T.Mesh(emitterRailGeo,chrono)
      rail.position.set(side*.076,-.08,-.028);cuff.add(rail)
      const ring=new T.Mesh(emitterRingGeo,gold)
      ring.rotation.x=Math.PI/2;ring.position.set(side*.052,-.155,-.012);cuff.add(ring)
      let ringAngle=0
      modules.push({mesh:cuff,parent:limb.wrist,s:side,driver(mesh,_s,k,state){
        if(!isM51&&state.rivalsGlbLive){mesh.visible=false;return}
        const raw=state.showcase||state.statue?0:Math.max(state.rivalsOverdrive||0,state.rivalsUnibeam||0,state.rivalsPulse||0)
        const open=ease(raw)
        mesh.visible=open>.015
        if(!mesh.visible)return
        mesh.scale.setScalar(.12+.88*open)
        ringAngle=(ringAngle+(k.dt||0)*8*open)%(Math.PI*2)
        ring.rotation.z=ringAngle
      }})
    }
    buildSpecialtyWristBlades({
      limbs,modules,label:prefix+' chronovium blade',finish:finish||rgb,style:'chronovium'
    })
    if(isM51){
      const pmods=attachModel51PowerMods({hip,spine,limbs},modules)
      modules.postPose=pmods?.alignMega||null
    }
  }
  // Attach suit-matched deployable forearm Nano Shield to every suit that doesn't
  // already mount mark50Modules (which builds its own forearm nanoshield) or Stealth (attached above).
  if(id!==27&&id!==28&&id!==30&&id!==33){
    attachSuitNanoshield(limbs,modules,title||('Suit '+id),finish||rgb,suitWeaponStyle(id))
  }
  return modules
}
