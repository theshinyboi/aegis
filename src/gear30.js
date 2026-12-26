import * as T from 'three'
import data from '../models/generated/assets30-data.js'
import animation from '../models/generated/gear32-data.js'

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


function mark50Modules({limbs,spine},modules,label='Mark 50',comic=false){
  const red=new T.MeshStandardMaterial({color:comic?0x8e1525:0xa51d28,metalness:.88,roughness:.2})
  const gold=new T.MeshStandardMaterial({color:comic?0xcda85b:0xe3bd68,metalness:.9,roughness:.18})
  const dark=new T.MeshStandardMaterial({color:0x20242a,metalness:.72,roughness:.31})
  const glow=new T.MeshStandardMaterial({color:0x73e8ff,emissive:0x159fc7,emissiveIntensity:2.1,metalness:.32,roughness:.2})
  const clamp=x=>Math.max(0,Math.min(1,x))
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
  // A broad, bevelled metal blade: this is a solid physical attachment,
  // not a emissive beam/cone. The small inset is metallic rather than a laser.
  const bladeShape=new T.Shape()
  bladeShape.moveTo(-.047,.11);bladeShape.lineTo(.047,.11)
  bladeShape.lineTo(.064,-.23);bladeShape.lineTo(.052,-.43)
  bladeShape.lineTo(0,-.61);bladeShape.lineTo(-.052,-.43)
  bladeShape.lineTo(-.064,-.23);bladeShape.closePath()
  const bladeGeo=new T.ExtrudeGeometry(bladeShape,{depth:.035,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.012,bevelThickness:.009})
  const hammerShaft=new T.BoxGeometry(.065,.31,.075)
  const hammerHead=new T.BoxGeometry(.37,.16,.17)
  const cannonGeo=new T.CylinderGeometry(.045,.062,.22,8)
  for(const limb of limbs){
    const side=limb.s
    const assembly=new T.Group()
    assembly.name=label+' nanotech forearm'
    const blades=[]
    for(const offset of [-.075,.075]){
      const blade=new T.Mesh(bladeGeo,gold)
      blade.position.set(offset,-.13,-.145)
      blade.visible=false
      blade.castShadow=true
      blade.receiveShadow=true
      assembly.add(blade);blades.push(blade)
      const ridge=new T.Mesh(new T.BoxGeometry(.012,.37,.008),dark)
      ridge.position.set(offset,-.19,-.166)
      ridge.visible=false
      assembly.add(ridge);blades.push(ridge)
    }
    let shield=null
    if(side<0){
      const shape=new T.Shape()
      shape.moveTo(0,.34);shape.lineTo(.235,.18);shape.lineTo(.205,-.19)
      shape.lineTo(0,-.35);shape.lineTo(-.205,-.19);shape.lineTo(-.235,.18);shape.closePath()
      const geometry=new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.012,bevelThickness:.009})
      shield=new T.Group();shield.name=label+' nanoshield'
      const plate=new T.Mesh(geometry,red);plate.castShadow=true;shield.add(plate)
      const inset=new T.Mesh(new T.ShapeGeometry(shape),glow);inset.position.z=.038;inset.scale.set(.78,.82,1);shield.add(inset)
      const rim=new T.LineSegments(new T.EdgesGeometry(geometry),new T.LineBasicMaterial({color:comic?0xcda85b:0xf0ca72}))
      shield.add(rim)
      const boss=new T.Mesh(new T.TorusGeometry(.085,.014,6,18),gold);boss.position.z=.042;shield.add(boss)
      shield.position.set(-.025,-.12,-.19);shield.rotation.z=-.08
      shield.visible=false;assembly.add(shield)
    }
    let hammer=null
    if(side>0){
      hammer=new T.Group();hammer.name=label+' nanohammer'
      const shaft=new T.Mesh(hammerShaft,dark);shaft.position.y=-.2;hammer.add(shaft)
      const head=new T.Mesh(hammerHead,gold);head.position.set(0,-.39,-.02);hammer.add(head)
      const core=new T.Mesh(new T.BoxGeometry(.2,.045,.185),glow);core.position.set(0,-.39,-.112);hammer.add(core)
      hammer.position.set(.015,-.045,-.16);hammer.visible=false;assembly.add(hammer)
    }
    const cannon=new T.Group();cannon.name=label+' micro-cannon'
    const barrel=new T.Mesh(cannonGeo,dark);barrel.rotation.x=Math.PI/2;barrel.position.set(0,.02,-.13);cannon.add(barrel)
    const muzzle=new T.Mesh(new T.TorusGeometry(.045,.012,6,16),glow);muzzle.position.set(0,.02,-.245);cannon.add(muzzle)
    cannon.position.set(side*.012,.055,-.055);cannon.visible=false
    modules.push({mesh:cannon,parent:limb.arm,s:side,driver(){}})
    modules.push({mesh:assembly,parent:limb.wrist,s:side,driver(_mesh,_side,k,state){
      const action=state.action,phase=state.phase??0
      const bladeOn=action==='nanoblade'||action==='sweep'||action==='fracture'
      const bladeGain=bladeOn?ease(Math.min(1,phase/.14))*(1-.25*ease((phase-.8)/.2)):ease(state.nanoBlades||0)
      for(let i=0;i<blades.length;i+=2){
        const blade=blades[i],line=blades[i+1]
        blade.visible=line.visible=bladeGain>.015
        blade.scale.set(1,bladeGain,1);line.scale.set(1,bladeGain,1)
      }
      if(shield){
        const gain=ease((state.shieldLife??0)/.3)
        shield.visible=gain>.015
        shield.scale.set(gain,gain,gain)
        shield.rotation.y=.12*(1-gain)
      }
      if(hammer){
        const gain=(action==='shock'||action==='slam')?ease(Math.min(1,phase/.22)):0
        hammer.visible=gain>.015
        hammer.scale.set(1,gain,1)
      }
      const cannonGain=action==='salvo'?ease(Math.min(1,phase/.18)):0
      cannon.visible=cannonGain>.015
      cannon.scale.set(1,cannonGain,1)
    }})
    // Model-27 inspired retractable weapons are independent skills. The
    // wrist rotary gun and shoulder rocket rack are hidden when not deployed.
    if(side>0){
      const rotary=new T.Group();rotary.name=label+' retractable rotary gun'
      const housing=new T.Mesh(new T.BoxGeometry(.15,.12,.23),dark)
      housing.position.set(0,0,-.09);rotary.add(housing)
      const muzzle=new T.Mesh(new T.TorusGeometry(.058,.012,7,18),gold)
      muzzle.position.set(0,0,-.215);rotary.add(muzzle)
      const rotor=new T.Group();rotor.name='Rotating six barrel assembly';rotary.add(rotor)
      const barrelGeo=new T.CylinderGeometry(.014,.017,.27,8)
      for(let b=0;b<6;b++){
        const angle=b*Math.PI/3
        const barrel=new T.Mesh(barrelGeo,dark)
        barrel.rotation.x=-Math.PI/2
        barrel.position.set(Math.cos(angle)*.033,Math.sin(angle)*.033,-.22)
        rotor.add(barrel)
      }
      rotary.visible=false
      modules.push({mesh:rotary,parent:limb.wrist,s:side,driver(_mesh,_side,k,state){
        const gain=ease(state.nanoGun||0)
        rotary.visible=gain>.015
        rotary.position.set(.045*gain,-.025,-.075-.095*gain)
        rotary.rotation.set(.08*gain,.11*gain,side*.08*gain)
        rotor.rotation.z=k.t*62*gain
        rotary.scale.setScalar(.08+.92*gain)
      }})
    }
    if(side<0){
      const rack=new T.Group();rack.name=label+' retractable rocket rack'
      const pod=new T.Mesh(new T.BoxGeometry(.19,.14,.28),dark)
      pod.position.set(0,0,-.045);rack.add(pod)
      for(let tube=0;tube<3;tube++){
        const barrel=new T.Mesh(new T.CylinderGeometry(.034,.039,.24,10),gold)
        barrel.rotation.x=-Math.PI/2
        barrel.position.set((tube-1)*.065,.006,-.205)
        rack.add(barrel)
        const bore=new T.Mesh(new T.CircleGeometry(.025,10),glow)
        bore.position.set((tube-1)*.065,.006,-.329)
        rack.add(bore)
      }
      rack.visible=false
      modules.push({mesh:rack,parent:limb.arm,s:side,driver(_mesh,_side,k,state){
        const gain=ease(state.nanoRockets||0)
        rack.visible=gain>.015
        rack.position.set(-.055*gain,.035,-.035-.105*gain)
        rack.rotation.set(-.08*gain,side*.12*gain,-side*.2*gain)
        rack.scale.setScalar(.08+.92*gain)
      }})
    }
    if(side>0){
      const displacer=new T.Group();displacer.name=label+' energy displacer'
      const body=new T.Mesh(new T.CylinderGeometry(.082,.105,.38,10),red)
      body.rotation.x=Math.PI/2;body.position.set(0,0,-.22);displacer.add(body)
      const ring=new T.Mesh(new T.TorusGeometry(.092,.016,8,18),glow)
      ring.position.set(0,0,-.39);displacer.add(ring)
      for(const s of [-1,1]){
        const prong=new T.Mesh(new T.BoxGeometry(.026,.042,.32),gold)
        prong.position.set(s*.095,0,-.31);displacer.add(prong)
      }
      displacer.visible=false
      modules.push({mesh:displacer,parent:limb.wrist,s:side,driver(_mesh,_side,k,state){
        const gain=ease(state.displacer||0)
        displacer.visible=gain>.015
        displacer.position.set(0,-.02,-.05-.09*gain)
        displacer.scale.setScalar(.15+.85*gain)
        ring.rotation.z=k.t*12*gain
      }})
    }
  }
  // Infinity War Mark 50 Crab Cannon: 4 articulated back-mounted repulsor pods.
  const crab=new T.Group();crab.name=label+' crab cannon'
  const pods=[]
  for(const sx of [-1,1]){
    for(const sy of [1,-1]){
      const arm=new T.Group()
      const strut=new T.Mesh(new T.BoxGeometry(.045,.28,.055),dark)
      strut.position.set(0,.14,0);arm.add(strut)
      const head=new T.Mesh(new T.CylinderGeometry(.048,.062,.24,10),red)
      head.rotation.x=Math.PI/2;head.position.set(0,.28,-.09);arm.add(head)
      const bore=new T.Mesh(new T.TorusGeometry(.046,.013,7,14),glow)
      bore.position.set(0,.28,-.21);arm.add(bore)
      arm.position.set(sx*.11,sy>0?.42:.25,.12)
      crab.add(arm);pods.push({arm,sx,sy})
    }
  }
  crab.visible=false
  modules.push({mesh:crab,parent:spine,s:1,driver(_mesh,_side,_k,state){
    const gain=ease(state.crabCannon||0)
    crab.visible=gain>.015
    for(const p of pods){
      p.arm.rotation.set(-.18*gain,p.sx*.24*gain,-p.sx*(p.sy>0?.52:.98)*gain)
      p.arm.scale.setScalar(.12+.88*gain)
    }
  }})
  // Mark 50's deployable flight vanes fold flush to the back when cruising.
  // They open only during a powered boost, then sweep aft as thrust rises.
  if(label==='Mark 50'){
    for(const side of [-1,1]){
      const wing=new T.Group();wing.name='Mark 50 boost wing '+side
      const root=new T.Group();root.position.set(side*.105,.39,.105);wing.add(root)
      // The panel is authored in the X/Y plane, then laid into X/Z so its
      // long axis runs aft (+Z), parallel to the suit's flight direction.
      // Its planform is a swept-back stabilizer, not an upright feather.
      const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(side*.12,.045);shape.lineTo(side*.31,.34);shape.lineTo(side*.39,.72);shape.lineTo(side*.27,.66);shape.lineTo(side*.075,.29);shape.lineTo(-side*.035,.12);shape.closePath()
      const panel=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.012,bevelThickness:.008}),red)
      panel.rotation.x=Math.PI/2;panel.castShadow=true;root.add(panel)
      const spar=new T.Mesh(new T.BoxGeometry(.018,.57,.022),gold);spar.position.set(side*.19,.015,.35);spar.rotation.x=Math.PI/2;spar.rotation.z=side*.12;root.add(spar)
      const light=new T.Mesh(new T.BoxGeometry(.012,.43,.012),glow);light.position.set(side*.245,.036,.43);light.rotation.x=Math.PI/2;light.rotation.z=side*.14;root.add(light)
      wing.visible=false
      modules.push({mesh:wing,parent:spine,s:side,driver(_mesh,_side,k,state){
        const flying=state.fly&&!state.showcase&&!state.statue?1:0
        const thrust=clamp(k.boost||0)*flying
        const open=ease(thrust/.22)
        wing.visible=open>.015
        // Swing laterally from the back mount while keeping the panel flat.
        root.rotation.set(side*.025*thrust,side*(.12+.1*thrust)*open,side*.035*open,'YXZ')
        root.scale.setScalar(.08+.92*open)
      }})
    }
  }
}

export function rig30(id,{spine,limbs},{modules,mat,rgb}){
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
    const shoulder=attach('shell',limb.arm,s,.03,.008,0)
    shoulder.scale.multiplyScalar(id===25?.74:id===32?1.46:id===35?1.18:1.04)
    if(id===27||id===28||id===30||id===33||id===34||id===36)shoulder.visible=false // streamlined silhouettes
    const cuff=attach('bracer',limb.elbow,s,.083,-.163,0,id===26?bracer:undefined)
    cuff.scale.multiplyScalar(id===25?.68:id===32?1.42:1)
    if(id===27||id===28||id===30||id===33||id===34||id===36)cuff.visible=false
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
    // Mark 47 modular flight pack: compact swept stabilizers deploy with thrust.
    for(const side of [-1,1]){
      const pack=new T.Group();pack.name='Mark 47 modular flight stabilizer '+side
      const silver=new T.MeshStandardMaterial({color:0xd8dce0,metalness:.82,roughness:.24})
      const red=new T.MeshStandardMaterial({color:0xb51e2b,metalness:.75,roughness:.22})
      const cyan=new T.MeshStandardMaterial({color:0x58d9ff,emissive:0x167b9e,emissiveIntensity:1.6,metalness:.35,roughness:.2})
      const plate=new T.Mesh(new T.BoxGeometry(.095,.48,.055),silver)
      plate.position.set(side*.17,0,0);plate.rotation.z=-side*.31;pack.add(plate)
      const redTip=new T.Mesh(new T.BoxGeometry(.11,.13,.07),red)
      redTip.position.set(side*.27,-.2,-.008);redTip.rotation.z=-side*.31;pack.add(redTip)
      const emitter=new T.Mesh(new T.CylinderGeometry(.055,.085,.18,12),cyan)
      emitter.rotation.x=Math.PI/2;emitter.position.set(side*.105,-.03,.075);pack.add(emitter)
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
  if(id===27)mark50Modules({limbs,spine},modules,'Mark 50',false)
  if(id===28||id===30){
    mark50Modules({limbs,spine},modules,id===30?'Mark 85':'Bleeding Edge',id===28)
    // A slim dorsal nanotech keel gives the comic suit a distinct silhouette.
    const keelGeo=new T.BoxGeometry(.105,.58,.075)
    const colors=[]
    for(let i=0;i<keelGeo.attributes.position.count;i++)rgb[2].toArray(colors,i*3)
    keelGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));keelGeo.computeBoundingSphere()
    const keel=new T.Mesh(keelGeo,mat);keel.name=(id===30?'Mark 85':'Bleeding Edge')+' dorsal keel'
    keel.position.set(0,id===30?.39:.35,.145);keel.scale.set(id===30?1.16:1,id===30?1.12:1,id===30?1.08:1);keel.castShadow=true
    modules.push({mesh:keel,parent:spine,s:1,driver(_mesh,_side,k){keel.rotation.x=-.08-.12*(k.boost||0)}})
    if(id===30){
      const array=new T.Group();array.name='Mark 85 lightning refocuser'
      const glow=new T.MeshStandardMaterial({color:0x7be9ff,emissive:0x2ea8d8,emissiveIntensity:1.7,metalness:.3,roughness:.18})
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const fin=new T.Mesh(new T.BoxGeometry(.032,.16,.055),glow)
          fin.position.set(side*(.085+j*.045),.42-j*.065,.135)
          fin.rotation.z=-side*(.35+j*.14)
          array.add(fin)
        }
      }
      modules.push({mesh:array,parent:spine,s:1,driver(_mesh,_side,k,state){
        const active=(state.shockCD>3.1||k.boost>.4||state.shieldLife>0)?1:0
        array.visible=active>0||!state.statue
        array.scale.setScalar(.85+.25*active)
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
    // Hulkbuster (Mark 44): dome cowl, hydraulic chest yoke, piston gauntlets, and heavy twin thrusters.
    const crimson=new T.MeshStandardMaterial({color:0x8f141e,metalness:.84,roughness:.24})
    const gold=new T.MeshStandardMaterial({color:0xe2b14c,metalness:.9,roughness:.2})
    const dark=new T.MeshStandardMaterial({color:0x23252c,metalness:.76,roughness:.32})
    const core=new T.MeshStandardMaterial({color:0x8cf2ff,emissive:0x1ea8d8,emissiveIntensity:2.2,metalness:.25,roughness:.18})
    const yoke=new T.Group();yoke.name='Hulkbuster exo-yoke'
    const cowl=new T.Mesh(new T.CylinderGeometry(.22,.28,.16,16,1,false,0,Math.PI),crimson)
    cowl.rotation.y=Math.PI/2;cowl.position.set(0,.53,.03);cowl.castShadow=true;yoke.add(cowl)
    const collar=new T.Mesh(new T.TorusGeometry(.23,.034,8,20,Math.PI*1.25),gold)
    collar.rotation.set(Math.PI/2,0,-Math.PI*.125);collar.position.set(0,.47,-.01);yoke.add(collar)
    const chestPlate=new T.Mesh(new T.BoxGeometry(.44,.22,.11),crimson)
    chestPlate.position.set(0,.37,-.155);chestPlate.castShadow=true;yoke.add(chestPlate)
    const chestArc=new T.Mesh(new T.CylinderGeometry(.068,.068,.03,16),core)
    chestArc.rotation.x=Math.PI/2;chestArc.position.set(0,.38,-.205);yoke.add(chestArc)
    for(const side of [-1,1]){
      const booster=new T.Mesh(new T.CylinderGeometry(.095,.12,.48,12),crimson)
      booster.position.set(side*.17,.35,.185);booster.rotation.set(-.18,0,-side*.1);booster.castShadow=true;yoke.add(booster)
      const cap=new T.Mesh(new T.CylinderGeometry(.098,.088,.08,12),gold)
      cap.position.set(side*.17,.58,.15);cap.rotation.set(-.18,0,-side*.1);yoke.add(cap)
      const vent=new T.Mesh(new T.TorusGeometry(.082,.016,7,14),core)
      vent.rotation.x=Math.PI/2;vent.position.set(side*.17,.12,.22);yoke.add(vent)
    }
    modules.push({mesh:yoke,parent:spine,s:1,driver(_mesh,_side,k){yoke.position.y=.008*(k.hit||0)}})
    for(const limb of limbs){
      const side=limb.s
      const gauntlet=new T.Group();gauntlet.name='Hulkbuster power gauntlet '+side
      const fistShell=new T.Mesh(new T.BoxGeometry(.22,.32,.23),crimson)
      fistShell.position.set(side*.035,-.14,-.01);fistShell.castShadow=true;gauntlet.add(fistShell)
      const cuffBand=new T.Mesh(new T.BoxGeometry(.24,.085,.25),gold)
      cuffBand.position.set(side*.035,-.01,-.01);gauntlet.add(cuffBand)
      const piston=new T.Mesh(new T.CylinderGeometry(.024,.024,.28,8),dark)
      piston.position.set(side*.13,-.11,.04);gauntlet.add(piston)
      const emitter=new T.Mesh(new T.CircleGeometry(.042,12),core)
      emitter.rotation.y=side*Math.PI/2;emitter.position.set(side*.148,-.16,-.01);gauntlet.add(emitter)
      modules.push({mesh:gauntlet,parent:limb.elbow,s:side,driver(_mesh,_side,k,state){
        const slam=state.action==='shock'||state.action==='slam'?1:0
        piston.position.y=-.11+.035*(k.hit||slam)
      }})
      const greave=new T.Group();greave.name='Hulkbuster heavy greave '+side
      const shinPlate=new T.Mesh(new T.BoxGeometry(.2,.36,.22),crimson)
      shinPlate.position.set(side*.015,-.21,-.01);shinPlate.castShadow=true;greave.add(shinPlate)
      const kneeCap=new T.Mesh(new T.BoxGeometry(.21,.1,.24),gold)
      kneeCap.position.set(side*.015,-.06,-.02);greave.add(kneeCap)
      modules.push({mesh:greave,parent:limb.knee,s:side,driver(){}})
    }
  }
  if(id===33){
    // Rescue (Mark 49): sapphire/champagne stabilizers and 6 articulated wing-drones that orbit when active.
    const blue=new T.MeshStandardMaterial({color:0x213b8a,metalness:.84,roughness:.2})
    const champagne=new T.MeshStandardMaterial({color:0xe6c37a,metalness:.9,roughness:.18})
    const ice=new T.MeshStandardMaterial({color:0x82f0ff,emissive:0x1fa6d8,emissiveIntensity:2.1,metalness:.25,roughness:.16})
    const array=new T.Group();array.name='Rescue drone array'
    const drones=[]
    for(let i=0;i<6;i++){
      const side=i%2?1:-1,tier=Math.floor(i/2)
      const drone=new T.Group();drone.name='Rescue drone '+i
      const wing=new T.Mesh(new T.BoxGeometry(.08,.34-.04*tier,.045),blue)
      wing.castShadow=true;drone.add(wing)
      const trim=new T.Mesh(new T.BoxGeometry(.088,.09,.052),champagne)
      trim.position.y=.08;drone.add(trim)
      const lens=new T.Mesh(new T.CylinderGeometry(.024,.024,.055,10),ice)
      lens.rotation.x=Math.PI/2;lens.position.set(0,-.04,-.028);drone.add(lens)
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
  if(id===34){
    // Stealth (Mark 15 Sneaky): angular low-observable radar-deflecting chines & forearm stealth blades.
    const camoU={value:0}
    const cloakMat=m=>{
      m.onBeforeCompile=sh=>{
        sh.uniforms.stealthCloak=camoU
        sh.fragmentShader='uniform float stealthCloak;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
          if(stealthCloak>.001){
            float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(ign<stealthCloak*.78)discard;
            outgoingLight=mix(outgoingLight,vec3(.18,.74,.98),stealthCloak*.55);
          }
          #include <opaque_fragment>
        `)
      }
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
    for(const limb of limbs){
      const side=limb.s
      const bladeGroup=new T.Group();bladeGroup.name='Stealth wrist blade '+side
      const blade=new T.Mesh(new T.BoxGeometry(.024,.48,.075),slate)
      blade.position.set(side*.06,-.2,-.13);blade.visible=false;bladeGroup.add(blade)
      const edge=new T.Mesh(new T.BoxGeometry(.012,.46,.016),teal)
      edge.position.set(side*.06,-.21,-.17);edge.visible=false;bladeGroup.add(edge)
      modules.push({mesh:bladeGroup,parent:limb.wrist,s:side,driver(_mesh,_side,_k,state){
        const on=state.action==='nanoblade'||state.action==='sweep'||state.action==='fracture'
        const p=state.phase??0
        const g=on?Math.min(1,p/.14)*(1-.25*Math.max(0,(p-.8)/.2)):Math.max(0,Math.min(1,state.nanoBlades||0))
        blade.visible=edge.visible=g>.015
        blade.scale.set(1,g,1);edge.scale.set(1,g,1)
      }})
    }
  }
  if(id===35){
    // Silver Centurion (Mark 33): terraced brushed-silver pauldrons, energizer blades, and auto-tracking shoulder gatling.
    const silver=new T.MeshStandardMaterial({color:0xdce2ea,metalness:.9,roughness:.19})
    const crimson=new T.MeshStandardMaterial({color:0xa81722,metalness:.82,roughness:.22})
    const dark=new T.MeshStandardMaterial({color:0x22262e,metalness:.78,roughness:.3})
    const arc=new T.MeshStandardMaterial({color:0x78ecff,emissive:0x1ea4d4,emissiveIntensity:2.1,metalness:.25,roughness:.18})
    for(const limb of limbs){
      const side=limb.s
      const pauldron=new T.Group();pauldron.name='Silver Centurion pauldron '+side
      for(let tier=0;tier<3;tier++){
        const plate=new T.Mesh(new T.BoxGeometry(.18-.02*tier,.075,.24-.02*tier),tier===1?crimson:silver)
        plate.position.set(side*(.07+tier*.015),.05-tier*.055,0)
        plate.rotation.z=-side*(.18+tier*.08);plate.castShadow=true;pauldron.add(plate)
      }
      modules.push({mesh:pauldron,parent:limb.arm,s:side,driver(){}})
      const energizer=new T.Group();energizer.name='Silver Centurion energizer blade '+side
      const coreBlade=new T.Mesh(new T.BoxGeometry(.022,.54,.088),silver)
      coreBlade.position.set(side*.065,-.21,-.14);coreBlade.visible=false;energizer.add(coreBlade)
      const plasmaEdge=new T.Mesh(new T.BoxGeometry(.014,.56,.024),arc)
      plasmaEdge.position.set(side*.065,-.22,-.188);plasmaEdge.visible=false;energizer.add(plasmaEdge)
      modules.push({mesh:energizer,parent:limb.wrist,s:side,driver(_mesh,_side,_k,state){
        const on=state.action==='nanoblade'||state.action==='sweep'||state.action==='fracture'
        const p=state.phase??0
        const g=on?Math.min(1,p/.14)*(1-.25*Math.max(0,(p-.8)/.2)):Math.max(0,Math.min(1,state.nanoBlades||0))
        coreBlade.visible=plasmaEdge.visible=g>.015
        coreBlade.scale.set(1,g,1);plasmaEdge.scale.set(1,g,1)
      }})
    }
    const turret=new T.Group();turret.name='Silver Centurion shoulder gatling'
    const mountArm=new T.Mesh(new T.BoxGeometry(.055,.22,.08),dark)
    mountArm.position.set(.21,.49,.08);turret.add(mountArm)
    const carriage=new T.Group();carriage.position.set(.22,.59,.02);turret.add(carriage)
    const housing=new T.Mesh(new T.BoxGeometry(.12,.11,.24),silver)
    housing.castShadow=true;carriage.add(housing)
    const rotor=new T.Group();carriage.add(rotor)
    const bGeo=new T.CylinderGeometry(.013,.015,.28,8)
    for(let b=0;b<4;b++){
      const a=b*Math.PI/2+Math.PI/4
      const barrel=new T.Mesh(bGeo,dark)
      barrel.rotation.x=-Math.PI/2
      barrel.position.set(Math.cos(a)*.028,Math.sin(a)*.028,-.19)
      rotor.add(barrel)
    }
    const tip=new T.Mesh(new T.TorusGeometry(.042,.009,6,14),arc)
    tip.position.set(0,0,-.31);carriage.add(tip)
    modules.push({mesh:turret,parent:spine,s:1,driver(_mesh,_side,k,state){
      const live=Math.max(state.autoTurret||0,state.crabCannon||0,state.nanoGun||0)
      const up=state.statue?.35:state.showcase?.6:Math.max(.25,live)
      carriage.rotation.x=(state.sightPitch||0)*.5*live-.15*(1-up)
      carriage.rotation.y=(state.turretYaw||0)*live
      if(live>.05)rotor.rotation.z=k.t*54*live
    }})
  }
  if(id===36){
    // Marvel Rivals Iron Man (Chronovium Duelist): clean, sleek base armor with a flush
    // beveled diamond Chronovium Arc Reactor inlay. External nanotech overdrive X-wings,
    // forearm Nano-Pulse accelerators, and micro-missile pods remain completely retracted
    // inside the nanosuit and materialize ONLY when Armor Overdrive (E) or Micro-Missiles (F) engage.
    const scarlet=new T.MeshStandardMaterial({color:0xc91e28,metalness:.88,roughness:.18})
    const gold=new T.MeshStandardMaterial({color:0xf2c45a,metalness:.92,roughness:.16})
    const carbon=new T.MeshStandardMaterial({color:0x1b2029,metalness:.78,roughness:.28})
    const chrono=new T.MeshStandardMaterial({color:0x8cf8ff,emissive:0x1fb8e8,emissiveIntensity:2.3,metalness:.18,roughness:.14})
    const clamp01=x=>Math.max(0,Math.min(1,x))
    const ease=x=>{x=clamp01(x);return x*x*(3-2*x)}

    // Flush low-profile beveled diamond Chronovium Arc Reactor (no protruding chest blocks)
    const diamondShape=(w,h)=>{
      const s=new T.Shape()
      s.moveTo(0,h);s.lineTo(w,0);s.lineTo(0,-h);s.lineTo(-w,0);s.closePath()
      return s
    }
    const reactor=new T.Group();reactor.name='Marvel Rivals diamond reactor'
    const bezelGeo=new T.ExtrudeGeometry(diamondShape(.066,.078),{depth:.009,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.005,bevelThickness:.004})
    const bezel=new T.Mesh(bezelGeo,gold)
    bezel.position.set(0,.388,-.196);reactor.add(bezel)
    const innerGeo=new T.ExtrudeGeometry(diamondShape(.048,.058),{depth:.011,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.003,bevelThickness:.003})
    const bezelInner=new T.Mesh(innerGeo,carbon)
    bezelInner.position.set(0,.388,-.199);reactor.add(bezelInner)
    const gemGeo=new T.ExtrudeGeometry(diamondShape(.035,.043),{depth:.013,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.0025,bevelThickness:.0025})
    const gem=new T.Mesh(gemGeo,chrono)
    gem.position.set(0,.388,-.202);reactor.add(gem)
    modules.push({mesh:reactor,parent:spine,s:1,driver(_mesh,_side,k,state){
      const od=ease(state.rivalsOverdrive||0)
      chrono.emissiveIntensity=2.2+2.1*od+.38*Math.sin(k.t*12)*od
      gem.scale.set(1+.14*od,1+.14*od,1+.2*od)
    }})

    // Sculpted swept-back Chronovium Nanotech X-Wings — hidden unless Armor Overdrive (E) is active
    for(const side of [-1,1]){
      const wing=new T.Group();wing.name='Marvel Rivals overdrive wing '+side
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

    for(const limb of limbs){
      const side=limb.s
      const pod=new T.Group();pod.name='Marvel Rivals missile pod '+side
      pod.visible=false
      const housing=new T.Mesh(shroudGeo,scarlet)
      housing.castShadow=true;pod.add(housing)
      const collar=new T.Mesh(new T.CylinderGeometry(.052,.058,.024,6),gold)
      collar.rotation.x=Math.PI/2;collar.position.set(0,.01,-.074);pod.add(collar)
      for(let t=0;t<3;t++){
        const tx=(t-1)*.031
        const tube=new T.Mesh(new T.CylinderGeometry(.011,.013,.12,8),carbon)
        tube.rotation.x=Math.PI/2;tube.position.set(tx,.008,-.035);pod.add(tube)
        const bore=new T.Mesh(new T.CircleGeometry(.009,10),chrono)
        bore.rotation.y=Math.PI;bore.position.set(tx,.008,-.097);pod.add(bore)
      }
      modules.push({mesh:pod,parent:limb.arm,s:side,driver(mesh,s,_k,state){
        const raw=state.showcase||state.statue?0:Math.max(state.rivalsMissiles||0,state.rivalsMissile||0,(state.rivalsOverdrive||0)*.85)
        const open=ease(raw)
        mesh.visible=open>.015
        if(!mesh.visible)return
        mesh.position.set(s*(.055+.028*open),.052+.028*open,-.01-.02*open)
        mesh.rotation.set(-.10*open,0,-s*.20)
        mesh.scale.setScalar(.1+.9*open)
      }})

      const cuff=new T.Group();cuff.name='Marvel Rivals nano emitter '+side
      cuff.visible=false
      const cowl=new T.Mesh(cuffGeo,scarlet)
      cowl.rotation.y=side*Math.PI/2
      cowl.position.set(side*.038,-.075,0)
      cuff.add(cowl)
      const rail=new T.Mesh(new T.CylinderGeometry(.012,.016,.165,10),chrono)
      rail.position.set(side*.076,-.08,-.028);cuff.add(rail)
      const ring=new T.Mesh(new T.TorusGeometry(.032,.007,7,16),gold)
      ring.rotation.x=Math.PI/2;ring.position.set(side*.052,-.155,-.012);cuff.add(ring)
      modules.push({mesh:cuff,parent:limb.wrist,s:side,driver(mesh,_s,k,state){
        const raw=state.showcase||state.statue?0:(state.rivalsOverdrive||0)
        const open=ease(raw)
        mesh.visible=open>.015
        if(!mesh.visible)return
        mesh.scale.setScalar(.12+.88*open)
        ring.rotation.z=k.t*8*open
      }})
    }
  }
  return modules
}
