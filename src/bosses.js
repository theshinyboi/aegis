import * as T from 'three'
import {patrolKit} from './people21.js'
import {readUnit} from './fleet33-loader.js'
import {buildUnit} from './fleet33-models.js'
import {polish} from './titanSurface.js'

const V=T.Vector3,{sin,cos,PI,max,min,hypot,acos,atan2}=Math
const clip=(x,a=0,b=1)=>max(a,min(b,x))

// Multi-Phase Armored Boss Encounters (Shift + B / Hall Console [7] / Emergency Alerts)
// Built directly on top of AEGIS's real Blender-authored patrolKit 15-bone SkinnedMesh
// enemy rigs and Fleet33 enemy assault craft geometry with bespoke boss weaponry & GLSL VFX.
export const BOSS_ROSTER=[
  {id:'iron_monger',   title:'IRON MONGER',           role:'warden',   hp:920, scale:1.86, color:0xff8e3c, callout:'Massive arc-reactor signature detected. Iron Monger engaging!'},
  {id:'whiplash',      title:'WHIPLASH MK II',        role:'enforcer', hp:780, scale:1.52, color:0x5ceeff, callout:'High-voltage plasma whips detected. Whiplash Mark Two inbound!'},
  {id:'hammer_drones', title:'HAMMER DRONE VANGUARD', role:'wing',     hp:840, scale:1.56, color:0xffb84d, callout:'Hammer Industries military drone squadron locking onto your signal!'},
  {id:'crimson_dynamo',title:'CRIMSON DYNAMO',        role:'warden',   hp:980, scale:1.80, color:0xff4438, callout:'Heavy electromagnetic shock-armor detected. Crimson Dynamo online!'}
]

const BOSS_PALETTES={
  iron_monger:   {primary:0x46505e,secondary:0x232932,trim:0x8b95a3,glow:0xff8e3c},
  whiplash:      {primary:0x2b323d,secondary:0x171b22,trim:0x96a4b5,glow:0x5ceeff},
  hammer_drones: {primary:0x3e4b3b,secondary:0x212820,trim:0x8a9484,glow:0xffb84d},
  crimson_dynamo:{primary:0x9e1620,secondary:0x24181c,trim:0xd8e0ea,glow:0xff4438}
}

function makePlumeMaterial(hex){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0},power:{value:1}},
    vertexShader:`
      varying vec2 vUv;
      varying float vRim;
      void main(){
        vUv=uv;
        vec3 n=normalize(normalMatrix*normal);
        vec3 v=normalize(-(modelViewMatrix*vec4(position,1.)).xyz);
        vRim=abs(dot(n,v));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vRim;
      uniform vec3 ink;
      uniform float clock,power;
      void main(){
        float along=clamp(1.-vUv.y,0.,1.);
        float cells=.72+.28*cos(along*22.-clock*26.);
        float core=exp(-along*3.1)*pow(vRim,1.25)*cells;
        float sheath=(1.-along)*(1.-along)*pow(vRim,.55);
        vec3 col=mix(ink,vec3(1.),clamp(core*1.15,0.,1.));
        float alpha=clamp((core*.95+sheath*.52)*power*smoothstep(0.,.12,1.-along),0.,1.);
        gl_FragColor=vec4(col,alpha);
      }`
  })
}

function makeBarrierMaterial(hex){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0},flash:{value:0}},
    vertexShader:`
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main(){
        vLocal=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNormalView=normalize(normalMatrix*normal);
        vViewDir=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      uniform vec3 ink;
      uniform float clock,flash;
      void main(){
        float ndv=abs(dot(normalize(vNormalView),normalize(vViewDir)));
        float fresnel=pow(1.-clamp(ndv,0.,1.),2.35);
        // Procedural geodesic hex-wave interference lattice on the barrier surface
        vec3 p=normalize(vLocal)*9.5;
        float lat=abs(sin(p.x+sin(p.y*1.15+clock*2.2)))*abs(sin(p.z+cos(p.y*1.15-clock*1.9)));
        float grid=smoothstep(.16,.02,lat);
        float scan=.5+.5*sin(vLocal.y*7.-clock*6.5);
        float energy=fresnel*(.68+.32*scan)+grid*(.16+.28*fresnel)+flash*.45;
        vec3 col=mix(ink,vec3(1.,.92,.88),clamp(fresnel*.45+grid*.35+flash*.5,0.,1.));
        gl_FragColor=vec4(col,clamp(energy*.78,0.,.92));
      }`
  })
}

function makeTelegraphMaterial(hex){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{ink:{value:new T.Color(hex)},progress:{value:0},clock:{value:0}},
    vertexShader:`
      varying vec2 vPos;
      void main(){
        vPos=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vPos;
      uniform vec3 ink;
      uniform float progress,clock;
      void main(){
        if(progress<=.001)discard;
        float r=length(vPos)*2.;
        if(r>1.02)discard;
        float outer=exp(-95.*pow(r-.96,2.));
        float wave=exp(-120.*pow(r-progress*.95,2.));
        float fill=smoothstep(1.,.15,r)*(.08+.12*progress);
        float ticks=.65+.35*cos(atan(vPos.y,vPos.x)*12.+clock*8.);
        float alpha=(outer*(.45+.45*ticks)+wave*.85+fill)*smoothstep(0.,.12,progress);
        vec3 col=mix(ink,vec3(1.),clamp(wave*.65+outer*.35,0.,1.));
        gl_FragColor=vec4(col,clamp(alpha,0.,.88));
      }`
  })
}

function makeWhipMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float clock;
      void main(){
        float across=abs(vUv.x*2.-1.);
        float core=exp(-across*across*10.);
        float surge=.72+.28*sin(vUv.y*28.-clock*34.+sin(vUv.y*11.+clock*19.)*2.4);
        vec3 cyan=vec3(.22,.88,1.);
        vec3 col=mix(cyan,vec3(1.),clamp(core*1.1,0.,1.))*surge;
        float tipFade=1.-smoothstep(.92,1.,vUv.y);
        gl_FragColor=vec4(col,clamp((core*.95+.32*(1.-across))*tipFade,0.,1.));
      }`
  })
}

function decodeFleetGeometry(kind,tintPalette){
  let unit=null
  try{unit=readUnit(kind,true)}catch{}
  const g=new T.BufferGeometry()
  if(unit){
    g.setAttribute('position',new T.BufferAttribute(unit.pos.slice(),3))
    g.setAttribute('normal',new T.BufferAttribute(unit.norm.slice(),3,true))
    const count=unit.pos.length/3
    const colors=new Float32Array(count*3)
    const prim=new T.Color(tintPalette.primary),trim=new T.Color(tintPalette.trim),glow=new T.Color(tintPalette.glow)
    for(let i=0;i<count;i++){
      const light=unit.part[i*3+1],metal=unit.part[i*3+2]
      const c=light>.45?glow.clone().multiplyScalar(2.4):metal>.6?prim.clone().lerp(trim,.35):prim.clone().multiplyScalar(.68)
      colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.setIndex(new T.BufferAttribute(unit.idx.slice(),1))
  }else{
    const built=buildUnit(kind,true)
    g.setAttribute('position',new T.Float32BufferAttribute(built.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(built.norm,3))
    g.setAttribute('color',new T.Float32BufferAttribute(built.tint,3))
    g.setIndex(built.idx)
  }
  g.computeBoundingSphere()
  return g
}

function recolorEnemyGeometry(geo,pal){
  const g=geo.clone()
  const col=g.attributes.color
  if(col){
    const arr=col.array.slice()
    const prim=new T.Color(pal.primary),sec=new T.Color(pal.secondary),trim=new T.Color(pal.trim),glow=new T.Color(pal.glow)
    for(let i=0;i<arr.length;i+=3){
      const r=arr[i],gg=arr[i+1],b=arr[i+2]
      const peak=max(r,gg,b),lum=.299*r+.587*gg+.114*b
      if(peak>1.15){
        // Emissive visor / power core vertices from patrolKit
        arr[i]=glow.r*2.8;arr[i+1]=glow.g*2.8;arr[i+2]=glow.b*2.8
      }else if(lum>.52){
        const c=trim.clone().multiplyScalar(.72+.38*min(1,lum))
        arr[i]=c.r;arr[i+1]=c.g;arr[i+2]=c.b
      }else if(lum>.22){
        const c=prim.clone().multiplyScalar(.68+.65*lum)
        arr[i]=c.r;arr[i+1]=c.g;arr[i+2]=c.b
      }else{
        const c=sec.clone().multiplyScalar(.65+1.1*lum)
        arr[i]=c.r;arr[i+1]=c.g;arr[i+2]=c.b
      }
    }
    g.setAttribute('color',new T.BufferAttribute(arr,3))
  }
  return g
}

// Builds a 15-bone SkinnedMesh boss skeleton from AEGIS's patrolKit (with Fleet33 fallback if GLB absent)
function buildBossSkeleton(def,pal){
  const bones=[]
  function joint(parent,x,y,z){
    const b=new T.Bone()
    b.position.set(x,y,z)
    parent?.add(b)
    b.offset=b.position.clone().add(parent?.offset||new V())
    b.slot=bones.length
    bones.push(b)
    return b
  }
  const hips=joint(null,0,.93,0),chest=joint(hips,0,.115,0),head=joint(chest,0,.51,0)
  const legs=[],arms=[]
  for(const s of [-1,1]){
    const thigh=joint(hips,s*.108,0,0),calf=joint(thigh,0,-.407,0),foot=joint(calf,0,-.419,0)
    legs.push({s,thigh,calf,foot})
    const arm=joint(chest,s*.275,.357,0),elbow=joint(arm,0,-.31,0),fist=joint(elbow,0,-.291,0)
    arms.push({s,arm,elbow,fist})
  }
  const rawGeo=patrolKit(def.role,0,hips,chest,head,legs,arms)
  const mat=polish(new T.MeshPhysicalMaterial({
    vertexColors:true,metalness:.84,roughness:.23,clearcoat:.42,clearcoatRoughness:.16
  }),{scale:6.2,strength:.95})

  const actor=new T.Group()
  // patrolKit faces +Z locally; rotate actor by PI so boss rig faces -Z cleanly
  actor.rotation.y=PI
  actor.scale.setScalar(def.scale)

  let bodyMesh
  if(rawGeo){
    const tinted=recolorEnemyGeometry(rawGeo,pal)
    bodyMesh=new T.SkinnedMesh(tinted,mat)
    bodyMesh.name='Boss · '+def.title
    bodyMesh.userData.enemyAsset='people21:'+def.role
    bodyMesh.add(hips)
    bodyMesh.bind(new T.Skeleton(bones))
    bodyMesh.frustumCulled=false
    bodyMesh.castShadow=true
    bodyMesh.receiveShadow=true
    actor.add(bodyMesh)
  }else{
    // Offline fallback uses high-detail Fleet33 articulated armor geometry
    const fleetKind=def.id==='whiplash'?'blade':def.id==='hammer_drones'?'fighter':'spear'
    const fg=decodeFleetGeometry(fleetKind,pal)
    bodyMesh=new T.Mesh(fg,mat)
    bodyMesh.rotation.y=PI
    bodyMesh.userData.enemyAsset='fleet33:'+fleetKind
    actor.add(hips,bodyMesh)
  }
  return {actor,bodyMesh,hips,chest,head,legs,arms}
}

function createDynamicWhip(whipMat,side){
  const segs=18,radial=6
  const verts=new Float32Array((segs+1)*(radial+1)*3)
  const uvs=new Float32Array((segs+1)*(radial+1)*2)
  const indices=[]
  for(let i=0;i<=segs;i++){
    for(let j=0;j<=radial;j++){
      const idx=(i*(radial+1)+j)*2
      uvs[idx]=j/radial;uvs[idx+1]=i/segs
      if(i<segs&&j<radial){
        const a=i*(radial+1)+j,b=a+radial+1
        indices.push(a,b,a+1,a+1,b,b+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('uv',new T.BufferAttribute(uvs,2))
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,whipMat)
  mesh.frustumCulled=false
  mesh.name='Whiplash plasma lash '+side
  const holder=new T.Group()
  holder.add(mesh)

  function updateCurve(time,slamFactor){
    const pos=geo.attributes.position.array
    let p=0
    for(let i=0;i<=segs;i++){
      const u=i/segs
      const reach=u*2.75*(1+.28*slamFactor)
      const whipWave=sin(u*5.4-time*11+side*.7)*(.18+.38*u)+sin(u*11-time*19)*(.04*u)
      const cx=side*(.06+u*.42+whipWave*(.65+.45*slamFactor))
      const cy=-u*.48+cos(u*4.2-time*9)*(.12*u)-slamFactor*u*.35
      const cz=.08+reach
      const rad=.034*(1-.62*u)
      for(let j=0;j<=radial;j++){
        const a=(j/radial)*PI*2
        pos[p++]=cx+cos(a)*rad
        pos[p++]=cy+sin(a)*rad
        pos[p++]=cz
      }
    }
    geo.attributes.position.needsUpdate=true
    geo.computeBoundingSphere()
  }
  updateCurve(0,0)
  return {holder,updateCurve}
}

export function createBossSystem(scene,{
  land,fx,sound,notify,voice,hitPlayer,onDefeat
}){
  const root=new T.Group()
  root.name='Stark Rival Bosses'
  scene.add(root)

  let boss=null,rosterCursor=0

  function buildBossRig(def){
    const g=new T.Group()
    const pal=BOSS_PALETTES[def.id]||BOSS_PALETTES.iron_monger
    const isMonger=def.id==='iron_monger'
    const isWhiplash=def.id==='whiplash'
    const isHammer=def.id==='hammer_drones'
    const isDynamo=def.id==='crimson_dynamo'

    const skel=buildBossSkeleton(def,pal)
    g.add(skel.actor)

    const armorMat=new T.MeshStandardMaterial({color:pal.primary,metalness:.88,roughness:.21})
    const trimMat=new T.MeshStandardMaterial({color:pal.trim,metalness:.9,roughness:.18})
    const darkMat=new T.MeshStandardMaterial({color:pal.secondary,metalness:.78,roughness:.3})
    const glowMat=new T.MeshStandardMaterial({color:pal.glow,emissive:pal.glow,emissiveIntensity:2.6,metalness:.2,roughness:.15})
    const plumeMat=makePlumeMaterial(pal.glow)
    const plumes=[]

    // Note: inside skel bones (patrolKit space), +Z is forward and -Z is back!
    // 1. Bespoke Chest Arc Reactor / Capacitor Core on every armored boss
    const coreGroup=new T.Group()
    const bezel=new T.Mesh(new T.TorusGeometry(isMonger?.115:.082,.02,8,20),trimMat)
    bezel.position.set(0,.28,.195)
    const lens=new T.Mesh(new T.CylinderGeometry(isMonger?.095:.068,isMonger?.095:.068,.03,18),glowMat)
    lens.rotation.x=PI/2;lens.position.set(0,.28,.19)
    coreGroup.add(bezel,lens)
    skel.chest.add(coreGroup)

    let gatlingRotor=null
    if(isMonger){
      // Iron Monger: hydraulic shoulder pistons, dorsal jump-jet pods, right-arm 6-barrel rotary chain-gun & left missile pod
      for(const s of [-1,1]){
        const piston=new T.Mesh(new T.CylinderGeometry(.032,.038,.32,10),trimMat)
        piston.position.set(s*.21,.44,-.06);piston.rotation.z=-s*.35
        skel.chest.add(piston)
        const pack=new T.Mesh(new T.CylinderGeometry(.085,.105,.46,12),armorMat)
        pack.position.set(s*.15,.25,-.22);skel.chest.add(pack)
        const plume=new T.Mesh(new T.ConeGeometry(.078,.48,12,1,true),plumeMat)
        plume.rotation.x=PI;plume.position.set(s*.15,-.08,-.23)
        skel.chest.add(plume);plumes.push(plume)
      }
      const gunMount=new T.Group()
      gunMount.position.set(-.06,-.16,.09)
      const shroud=new T.Mesh(new T.CylinderGeometry(.072,.082,.26,12),darkMat)
      shroud.rotation.x=PI/2;gunMount.add(shroud)
      gatlingRotor=new T.Group()
      const barrelGeo=new T.CylinderGeometry(.014,.014,.48,8)
      for(let b=0;b<6;b++){
        const a=b*PI/3
        const br=new T.Mesh(barrelGeo,trimMat)
        br.rotation.x=PI/2
        br.position.set(cos(a)*.038,sin(a)*.038,.22)
        gatlingRotor.add(br)
      }
      const muzzle=new T.Mesh(new T.TorusGeometry(.044,.009,6,16),glowMat)
      muzzle.position.z=.44;gatlingRotor.add(muzzle)
      gunMount.add(gatlingRotor)
      skel.arms[1].elbow.add(gunMount)

      const pod=new T.Mesh(new T.CylinderGeometry(.068,.075,.28,6),armorMat)
      pod.rotation.x=PI/2;pod.position.set(.065,-.14,.06)
      skel.arms[0].elbow.add(pod)
    }

    const whips=[]
    let whipMat=null
    if(isWhiplash){
      // Whiplash Mk II: dorsal dual Tesla inductor coils + twin dynamic electric plasma whips
      whipMat=makeWhipMaterial()
      for(const s of [-1,1]){
        const coil=new T.Mesh(new T.TorusGeometry(.088,.022,8,18),glowMat)
        coil.position.set(s*.15,.34,-.19);coil.rotation.y=s*.35
        skel.chest.add(coil)
      }
      for(const arm of skel.arms){
        const dyn=createDynamicWhip(whipMat,arm.s)
        arm.fist.add(dyn.holder)
        whips.push(dyn)
      }
    }

    const escorts=[]
    if(isHammer){
      // Hammer Drone Vanguard: swept military dorsal airfoils + 2 real Fleet33 enemy assault fighter escorts
      const wingShape=new T.Shape()
      wingShape.moveTo(0,0);wingShape.lineTo(.48,.14);wingShape.lineTo(.62,-.06);wingShape.lineTo(.14,-.16);wingShape.closePath()
      const wingGeo=new T.ExtrudeGeometry(wingShape,{depth:.024,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.005})
      for(const s of [-1,1]){
        const foil=new T.Mesh(wingGeo,armorMat)
        foil.scale.x=s;foil.position.set(s*.14,.36,-.18);foil.rotation.y=-s*.22
        skel.chest.add(foil)
        const plume=new T.Mesh(new T.ConeGeometry(.065,.44,12,1,true),plumeMat)
        plume.rotation.x=PI;plume.position.set(s*.14,-.02,-.22)
        skel.chest.add(plume);plumes.push(plume)
      }
      const escortGeo=decodeFleetGeometry('fighter',pal)
      const escortMat=polish(new T.MeshPhysicalMaterial({
        vertexColors:true,metalness:.84,roughness:.24,clearcoat:.36,clearcoatRoughness:.17
      }),{scale:4.5,strength:.9})
      for(const s of [-1,1]){
        const d=new T.Group()
        d.name='Hammer Assault Escort '+s
        const craftMesh=new T.Mesh(escortGeo,escortMat)
        craftMesh.scale.setScalar(.34)
        craftMesh.userData.enemyAsset='fleet33:fighter'
        craftMesh.castShadow=true
        const thruster=new T.Mesh(new T.ConeGeometry(.14,.62,12,1,true),plumeMat)
        thruster.rotation.x=-PI/2;thruster.position.set(0,.05,.95)
        d.add(craftMesh,thruster)
        g.add(d)
        escorts.push({mesh:d,thruster,side:s,alive:true,hp:180})
      }
    }

    if(isDynamo){
      // Crimson Dynamo: terraced high-voltage arc-capacitor pauldrons & forearm shock emitters
      for(const arm of skel.arms){
        const s=arm.s
        for(let t=0;t<2;t++){
          const ring=new T.Mesh(new T.TorusGeometry(.13-.02*t,.02,8,16),t?glowMat:trimMat)
          ring.rotation.x=PI/2;ring.position.set(s*.03,.02-t*.06,0)
          arm.arm.add(ring)
        }
        const emitter=new T.Mesh(new T.TorusGeometry(.072,.015,7,16),glowMat)
        emitter.rotation.x=PI/2;emitter.position.set(0,-.22,0)
        arm.elbow.add(emitter)
      }
    }

    const barrierMat=makeBarrierMaterial(0xff4e38)
    const barrier=new T.Mesh(new T.SphereGeometry(1.48*def.scale,28,20),barrierMat)
    barrier.position.y=1.18*def.scale
    barrier.visible=false
    g.add(barrier)

    const telegraphMat=makeTelegraphMaterial(def.color)
    const telegraph=new T.Mesh(new T.PlaneGeometry(21,21),telegraphMat)
    telegraph.rotation.x=-PI/2;telegraph.position.y=.06
    telegraph.visible=false
    g.add(telegraph)

    return {
      group:g,skel,gatlingRotor,plumeMat,plumes,
      whips:whips.map(w=>w.holder),whipDrivers:whips,whipMat,
      escorts,barrier,barrierMat,telegraph,telegraphMat
    }
  }

  function syncHud(){
    if(typeof document==='undefined')return
    const hud=document.getElementById('bossHud')
    if(!hud)return
    if(!boss){hud.hidden=true;return}
    hud.hidden=false
    const titleEl=document.getElementById('bossTitle')
    const phaseEl=document.getElementById('bossPhase')
    const barEl=document.getElementById('bossBar')
    if(titleEl)titleEl.textContent=boss.def.title
    const escortCount=boss.rig.escorts.filter(e=>e.alive).length
    const phaseText=boss.barrierHp>0
      ?`EM BARRIER (${Math.ceil(boss.barrierHp)})`
      :escortCount>0
        ?`PHASE ${boss.phase} · ${escortCount} ESCORTS`
        :boss.phase===2?'PHASE II · OVERDRIVE':'PHASE I'
    if(phaseEl)phaseEl.textContent=phaseText
    if(barEl)barEl.style.width=(max(0,boss.hp/boss.maxHp)*100).toFixed(1)+'%'
  }

  function disposeRig(group){
    const geometries=new Set(),materials=new Set()
    group.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry)
      if(object.material){
        for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material)
      }
    })
    for(const geometry of geometries)geometry.dispose()
    for(const material of materials)material.dispose()
  }

  function clear(){
    if(boss){
      root.remove(boss.rig.group)
      disposeRig(boss.rig.group)
      boss=null
    }
    syncHud()
  }

  let lastSpawnedId=null

  function spawn(which,playerPos,yaw){
    clear()
    let def
    if(typeof which==='string'){
      const id=which==='hammer_vanguard'?'hammer_drones':which
      def=BOSS_ROSTER.find(b=>b.id===id)||BOSS_ROSTER[0]
    }else if(typeof which==='number'){
      def=BOSS_ROSTER[((which%BOSS_ROSTER.length)+BOSS_ROSTER.length)%BOSS_ROSTER.length]
    }else{
      def=BOSS_ROSTER[rosterCursor%BOSS_ROSTER.length]
      rosterCursor++
    }
    lastSpawnedId=def.id
    const sy=sin(yaw),cy=cos(yaw)
    const bx=playerPos.x-sy*32,bz=playerPos.z-cy*32
    const by=max(0,land?.ground?.(bx,bz)??0)+.03
    const rig=buildBossRig(def)
    rig.group.position.set(bx,by,bz)
    rig.group.rotation.y=yaw+PI
    root.add(rig.group)

    boss={
      def,rig,
      pos:new V(bx,by,bz),
      vel:new V(),
      hp:def.hp,
      maxHp:def.hp,
      phase:1,
      barrierHp:0,
      attackCD:1.8,
      telegraphTimer:0,
      strikeTimer:0,
      stride:0,
      moveBlend:0,
      flash:0,
      radius:1.08*def.scale,
      height:2.05*def.scale
    }
    poseBoss(boss,0,0,1/60)
    fx?.wave?.(boss.pos.clone().setY(by+1.2),14)
    sound?.impact?.(true)
    voice?.(def.callout,true)
    notify?.(`BOSS ENCOUNTER   /   ${def.title} engaged!`,2.2)
    syncHud()
    return boss
  }

  function hurtBoss(amount){
    if(!boss||amount<=0)return 0
    const liveEscort=boss.rig.escorts.find(e=>e.alive)
    if(liveEscort){
      liveEscort.hp-=amount*.65
      amount*=.55
      if(liveEscort.hp<=0){
        liveEscort.alive=false
        liveEscort.mesh.visible=false
        const ep=liveEscort.mesh.getWorldPosition(new V())
        fx?.wave?.(ep,7)
        fx?.hit?.(ep,new V(0,1,0),1.2)
        notify?.('Hammer Escort Drone destroyed!',1.0)
      }
    }
    if(boss.barrierHp>0){
      const absorbed=min(boss.barrierHp,amount)
      boss.barrierHp-=absorbed
      amount-=absorbed
      boss.rig.barrierMat.uniforms.flash.value=1
      if(boss.barrierHp<=0){
        boss.rig.barrier.visible=false
        fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.8),10)
        notify?.(`${boss.def.title}   /   EM Barrier shattered!`,1.2)
      }
    }
    boss.hp=max(0,boss.hp-amount)
    boss.flash=.18
    if(boss.phase===1&&boss.hp>0&&boss.hp<=boss.maxHp*.5){
      boss.phase=2
      if(boss.def.id==='crimson_dynamo'){
        boss.barrierHp=220
        boss.rig.barrier.visible=true
      }
      fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.5),16)
      sound?.impact?.(true)
      voice?.(`${boss.def.title} entering Phase Two overdrive! Watch for heavy attacks!`,true)
      notify?.(`${boss.def.title}   /   PHASE II OVERDRIVE!`,1.7)
    }
    if(boss.hp<=0){
      const defeatedTitle=boss.def.title
      const defeatedPos=boss.pos.clone().setY(boss.pos.y+1.5)
      clear()
      fx?.wave?.(defeatedPos,24)
      fx?.hit?.(defeatedPos,new V(0,1,0),2.6)
      sound?.impact?.(true)
      voice?.(`${defeatedTitle} neutralized. Outstanding work, sir.`,true)
      notify?.(`VICTORY   /   ${defeatedTitle} defeated!`,2.4)
      onDefeat?.(defeatedTitle,defeatedPos)
      return 1
    }
    syncHud()
    return 1
  }

  // 2-bone IK stride & combat pose driving the real 15-bone patrolKit SkinnedMesh
  function poseBoss(b,time,pitchToPlayer,dt){
    const {rig,def}=b
    const {hips,chest,head,legs,arms,bodyMesh}=rig.skel
    const air=def.id==='hammer_drones'
    const run=air?0:b.moveBlend
    const gait=b.stride
    const slamU=b.telegraphTimer>0?1-b.telegraphTimer/.85:0
    const strike=b.strikeTimer>0?b.strikeTimer/.28:0
    const hurt=b.flash>0?b.flash/.18:0
    const breath=sin(time*2.6)

    const base=.89-.075*run+.028*run*cos(gait*2)-.14*slamU+.012*breath
    hips.position.set(.032*run*sin(gait),air?.92+.04*sin(time*3.2):base,-.06*slamU+.09*strike)
    hips.rotation.set(air?.16*b.moveBlend:0,-.1*run*sin(gait),.025*breath,'YXZ')
    chest.rotation.set(
      .08+.18*run-.46*slamU+.32*strike-.24*hurt+(air?.18*b.moveBlend:0),
      .19*run*sin(gait),
      .05*run*sin(gait),'YXZ'
    )
    head.rotation.set(
      clip(-pitchToPlayer*.55,-.48,.48)-.12*run+.22*slamU,
      -.55*chest.rotation.y,
      0
    )

    for(const leg of legs){
      const {s,thigh,calf,foot}=leg
      if(air){
        thigh.rotation.set(-.22-.18*b.moveBlend+.06*sin(time*3+s),-.1*s,s*.14)
        calf.rotation.x=.48+.15*b.moveBlend
        foot.rotation.set(-.28,0,-s*.14)
        continue
      }
      const phase=((gait/(PI*2))+(s<0?.5:0))%1
      const support=.32,flight=clip((phase-support)/(1-support))
      const strideSpan=.74
      const z=run*(phase<support?(support*.5-phase)*strideSpan:strideSpan*.5*-cos(flight*PI)-.1*sin(2*PI*flight))+(1-run)*(s*.11-.08*slamU)
      const lift=run*sin(PI*flight)*.21
      const angle=s*(.15+.08*slamU-.08*run)
      const dy=clip((base-.103-lift)/cos(angle),.36,.818)
      const reach2=clip(z*z+dy*dy,.09,.825*.825)
      const bend=acos(clip((reach2-.407**2-.419**2)/(2*.407*.419),-1,1))
      const pitch=-atan2(z,dy)-atan2(.419*sin(bend),.407+.419*cos(bend))
      thigh.rotation.set(pitch,-.12*s,angle)
      calf.rotation.x=bend
      foot.rotation.set((-pitch-bend)+lift*1.5,0,-angle)
    }

    for(const {s,arm,elbow,fist} of arms){
      const aimGun=(def.id==='iron_monger'&&s===1)||def.id==='crimson_dynamo'||def.id==='hammer_drones'
      const aimLift=aimGun&&slamU<=0?(.88+.35*strike):0
      arm.rotation.set(
        -.28-.68*run*cos(gait-.75)*s-1.55*slamU+.95*strike*(1-aimLift)-aimLift*(1.12+clip(pitchToPlayer,-.5,.5)),
        -.22*s*(1-slamU),
        s*(.26+.38*slamU),'YXZ'
      )
      elbow.rotation.x=aimLift?(-.28-.12*strike):(-1.05-.32*slamU+.55*strike+.24*run*sin(gait)*s)
      fist.rotation.set(0,0,.08*s)
    }

    if(bodyMesh?.material?.emissive){
      bodyMesh.material.emissive.setHex(b.flash>0?0xff9c6e:b.phase===2?0x3a120c:0x000000)
      bodyMesh.material.emissiveIntensity=b.flash>0?b.flash*4.2:b.phase===2?.35:0
    }
    if(rig.gatlingRotor)rig.gatlingRotor.rotation.z+=dt*(b.strikeTimer>0?42:b.phase===2?16:7)
    rig.plumeMat.uniforms.clock.value=time
    rig.plumeMat.uniforms.power.value=air?1.15:(slamU>0||b.phase===2?.95:.42)
    for(const w of rig.whipDrivers)w.updateCurve(time,max(slamU,strike))
    if(rig.whipMat)rig.whipMat.uniforms.clock.value=time
    rig.group.updateMatrixWorld(true)
  }

  const toCenter=new V(),closestPt=new V()
  function ray(origin,dir,maxDist,r=0){
    if(!boss)return null
    const centerY=boss.pos.y+boss.height*.52
    toCenter.set(boss.pos.x-origin.x,centerY-origin.y,boss.pos.z-origin.z)
    const t=toCenter.dot(dir)
    if(t<0||t>maxDist+boss.radius)return null
    closestPt.copy(origin).addScaledVector(dir,clip(t,0,maxDist))
    const rad=boss.radius+r+.28
    const dx=closestPt.x-boss.pos.x,dy=closestPt.y-centerY,dz=closestPt.z-boss.pos.z
    if(dx*dx+dy*dy*.52+dz*dz>rad*rad)return null
    const dist=max(0,t-boss.radius*.58)
    return {
      distance:dist,
      point:origin.clone().addScaledVector(dir,dist),
      normal:dir.clone().negate(),
      boss:true
    }
  }

  function target(origin,dir,range=140,cone=.52){
    if(!boss)return null
    const aim=new V(boss.pos.x,boss.pos.y+boss.height*.56,boss.pos.z)
    const delta=aim.clone().sub(origin),len=delta.length()
    if(len>range||len<.05)return null
    if(delta.divideScalar(len).dot(dir)<cone&&len>2.2)return null
    return aim
  }

  function damage(center,radius,amount){
    if(!boss||amount<=0)return 0
    const cy=boss.pos.y+boss.height*.5
    const d=hypot(center.x-boss.pos.x,center.y-cy,center.z-boss.pos.z)
    if(d>radius+boss.radius+.45)return 0
    const falloff=1-min(.55,max(0,d-boss.radius)/max(1,radius))
    return hurtBoss(amount*falloff)
  }

  const attackFrom=new V(),attackTo=new V(),attackDir=new V()

  function update(dt,time,playerPos){
    if(!boss)return
    const {def,rig}=boss
    boss.flash=max(0,boss.flash-dt)
    boss.strikeTimer=max(0,boss.strikeTimer-dt)

    const dx=playerPos.x-boss.pos.x,dz=playerPos.z-boss.pos.z
    const dy=playerPos.y-(boss.pos.y+boss.height*.58)
    const dist=hypot(dx,dz),dist3=hypot(dx,playerPos.y-boss.pos.y,dz)
    const targetYaw=atan2(-dx,-dz)
    const dyaw=atan2(sin(targetYaw-rig.group.rotation.y),cos(targetYaw-rig.group.rotation.y))
    rig.group.rotation.y+=dyaw*(1-Math.exp(-dt*5.8))

    const moveSpd=(boss.phase===2?9.6:6.8)*(def.id==='whiplash'?1.15:1)
    const moving=dist>11&&boss.telegraphTimer<=0
    boss.moveBlend+=((moving?1:0)-boss.moveBlend)*(1-Math.exp(-dt*9))
    if(moving&&dist>.01){
      boss.pos.x+=(dx/dist)*moveSpd*dt
      boss.pos.z+=(dz/dist)*moveSpd*dt
      boss.stride+=dt*moveSpd*1.85
    }
    const groundY=max(0,land?.ground?.(boss.pos.x,boss.pos.z)??0)+.03
    if(def.id==='hammer_drones'){
      const desiredY=max(groundY+3.8,min(playerPos.y+.6,groundY+26))+sin(time*2.2)*.55
      boss.pos.y+=(desiredY-boss.pos.y)*(1-Math.exp(-dt*3.8))
    }else{
      boss.pos.y+=(groundY-boss.pos.y)*(1-Math.exp(-dt*9))
    }
    rig.group.position.copy(boss.pos)

    const pitchToPlayer=atan2(dy,max(1,dist))
    poseBoss(boss,time,pitchToPlayer,dt)

    for(const e of rig.escorts){
      if(!e.alive)continue
      const a=time*1.95+(e.side>0?0:PI)
      const ox=cos(a)*4.6,oz=sin(a)*4.6,oy=2.5+sin(time*3.1+e.side)*.42
      e.mesh.position.set(ox,oy,oz)
      e.mesh.lookAt(boss.pos.x+(playerPos.x-boss.pos.x),boss.pos.y+1.8,boss.pos.z+(playerPos.z-boss.pos.z))
      e.mesh.rotateZ(sin(time*2.4+e.side)*.22)
    }

    if(rig.barrier.visible){
      rig.barrier.rotation.y+=dt*1.4
      rig.barrierMat.uniforms.clock.value=time
      rig.barrierMat.uniforms.flash.value*=Math.exp(-dt*9)
    }

    if(boss.telegraphTimer>0){
      boss.telegraphTimer=max(0,boss.telegraphTimer-dt)
      const u=1-boss.telegraphTimer/.85
      const slamR=def.id==='whiplash'?14.5:12.5
      rig.telegraph.visible=true
      rig.telegraph.position.y=max(.05,groundY-boss.pos.y+.06)
      rig.telegraph.scale.setScalar((slamR*2)/21)
      rig.telegraphMat.uniforms.progress.value=u
      rig.telegraphMat.uniforms.clock.value=time
      if(boss.telegraphTimer===0){
        rig.telegraph.visible=false
        rig.telegraphMat.uniforms.progress.value=0
        boss.strikeTimer=.28
        const blastOrigin=boss.pos.clone().setY(boss.pos.y+1.1)
        fx?.wave?.(blastOrigin,slamR)
        fx?.hit?.(blastOrigin,new V(0,1,0),1.75)
        sound?.impact?.(true)
        if(dist3<slamR){
          attackDir.set(dx,playerPos.y-boss.pos.y,dz)
          if(attackDir.lengthSq()<1e-4)attackDir.set(0,0,1)
          else attackDir.normalize()
          hitPlayer?.(boss.phase===2?26:18,attackDir)
        }
      }
      return
    }

    boss.attackCD-=dt*(boss.phase===2?1.38:1)
    if(boss.attackCD<=0&&dist3<135){
      const slamRange=(def.id==='whiplash'?14.5:12.5)-.8
      const verticalGap=Math.abs(playerPos.y-boss.pos.y)
      if(dist3<slamRange&&verticalGap<7.5){
        boss.telegraphTimer=.85
        boss.attackCD=2.6
        notify?.(`${def.title}   /   Heavy attack incoming — Guard [K] or Dodge [L]!`,1.0)
      }else{
        boss.attackCD=def.id==='iron_monger'?.55:def.id==='hammer_drones'?.75:1.15
        boss.strikeTimer=.24
        attackFrom.copy(boss.pos).setY(boss.pos.y+boss.height*.68)
        attackTo.copy(playerPos).setY(playerPos.y+1.05)
        fx?.shot?.(attackFrom,attackTo,def.id==='crimson_dynamo'||boss.phase===2)
        fx?.flash?.(attackFrom,def.color,1.25,.09)
        sound?.combat?.('hostile')
        if(Math.random()<(boss.phase===2?.62:.48)){
          attackDir.subVectors(attackTo,attackFrom).normalize()
          hitPlayer?.(def.id==='iron_monger'?8:11,attackDir)
        }
      }
    }
  }

  function hostiles(){
    if(!boss)return []
    return [{
      pos:[boss.pos.x,boss.pos.y+.4,boss.pos.z],
      type:boss.def.title,
      kind:'capital',
      isBoss:true
    }]
  }

  return {
    spawn,clear,ray,target,damage,hurtBoss,update,hostiles,
    get active(){return !!boss},
    get current(){return boss},
    get lastId(){return lastSpawnedId},
    stats:()=>boss?{
      active:true,id:boss.def.id,title:boss.def.title,
      hp:Math.ceil(boss.hp),maxHp:boss.maxHp,phase:boss.phase,barrierHp:Math.ceil(boss.barrierHp),
      pos:boss.pos.toArray()
    }:{active:false}
  }
}
