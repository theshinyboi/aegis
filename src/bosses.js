import * as T from 'three'
import {patrolKit} from './people21.js'
import {readUnit} from './fleet33-loader.js'
import {buildUnit} from './fleet33-models.js'
import {polish} from './titanSurface.js'
import {createIronMongerModel} from './iron-monger-model.js'

const V=T.Vector3,{sin,cos,PI,max,min,hypot,acos,atan2}=Math
const clip=(x,a=0,b=1)=>max(a,min(b,x))

// Multi-Phase Armored Boss Encounters (Ctrl + B / Hall Console [7] / Emergency Alerts)
// Built directly on top of AEGIS's real Blender-authored patrolKit 15-bone SkinnedMesh
// enemy rigs and Fleet33 enemy assault craft geometry with bespoke boss weaponry & GLSL VFX.
export const BOSS_ROSTER=[
  {id:'iron_monger',   title:'IRON MONGER',           role:'warden',   hp:920,  scale:1.86, color:0xff8e3c, callout:'Massive arc-reactor signature detected. Iron Monger engaging!'},
  {id:'whiplash',      title:'WHIPLASH MK II',        role:'enforcer', hp:780,  scale:1.52, color:0x5ceeff, callout:'High-voltage plasma whips detected. Whiplash Mark Two inbound!'},
  {id:'hammer_drones', title:'HAMMER DRONE VANGUARD', role:'wing',     hp:840,  scale:1.56, color:0xffb84d, callout:'Hammer Industries military drone squadron locking onto your signal!'},
  {id:'crimson_dynamo',title:'CRIMSON DYNAMO',        role:'warden',   hp:980,  scale:1.80, color:0xff4438, callout:'Heavy electromagnetic shock-armor detected. Crimson Dynamo online!'},
  {id:'ultron',        title:'ULTRON PRIME',          role:'wing',     hp:1280, scale:1.72, color:0xff2838, callout:'Alert! Rogue vibranium AI signature detected. Ultron Prime is invading the network!'},
  {id:'blizzard',      title:'BLIZZARD',              role:'enforcer', hp:860,  scale:1.54, color:0x78e8ff, callout:'Sub-zero cryo emitters locking on! Blizzard is freezing the airspace!'},
  {id:'madame_masque', title:'MADAME MASQUE',         role:'wing',     hp:820,  scale:1.44, color:0xffd24c, callout:'Maggia high-speed skimmer inbound — Madame Masque with stealth drones!'}
]

const BOSS_PALETTES={
  iron_monger:   {primary:0x46505e,secondary:0x232932,trim:0x8b95a3,glow:0xff8e3c},
  whiplash:      {primary:0x2b323d,secondary:0x171b22,trim:0x96a4b5,glow:0x5ceeff},
  hammer_drones: {primary:0x3e4b3b,secondary:0x212820,trim:0x8a9484,glow:0xffb84d},
  crimson_dynamo:{primary:0x9e1620,secondary:0x24181c,trim:0xd8e0ea,glow:0xff4438},
  ultron:        {primary:0x9ca6b4,secondary:0x1c2028,trim:0xe2ebf5,glow:0xff2838},
  blizzard:      {primary:0x5ba8d6,secondary:0x162a3d,trim:0xd8f6ff,glow:0x78e8ff},
  madame_masque: {primary:0x242129,secondary:0x141118,trim:0xffcf48,glow:0xffd24c}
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
  // Extra armored crest, heavy shoulder pauldrons, and luminous thruster fins so every boss reads with hero-grade silhouette detail
  const bossArmorMat=new T.MeshStandardMaterial({color:pal.primary,metalness:.86,roughness:.24})
  const bossTrimMat=new T.MeshStandardMaterial({color:pal.trim,metalness:.88,roughness:.22})
  const bossGlowMat=new T.MeshBasicMaterial({color:pal.glow,toneMapped:false})
  if(def.id!=='iron_monger'){
    for(const {s,arm} of arms){
      const pauldron=new T.Mesh(new T.BoxGeometry(.24,.18,.26),bossArmorMat)
      pauldron.position.set(s*.11,.05,0);pauldron.rotation.z=-s*.32;arm.add(pauldron)
      const blade=new T.Mesh(new T.BoxGeometry(.045,.28,.16),bossTrimMat)
      blade.position.set(s*.21,.12,-.03);blade.rotation.z=-s*.45;arm.add(blade)
      const vent=new T.Mesh(new T.BoxGeometry(.04,.08,.18),bossGlowMat)
      vent.position.set(s*.19,.04,0);vent.rotation.z=-s*.32;arm.add(vent)
    }
    const core=new T.Mesh(new T.CylinderGeometry(.095,.095,.05,14).rotateX(PI*.5),bossGlowMat)
    core.position.set(0,.30,.21);chest.add(core)
    const finL=new T.Mesh(new T.BoxGeometry(.08,.48,.22),bossTrimMat)
    finL.position.set(-.22,.42,-.20);finL.rotation.set(-.28,0,.34);chest.add(finL)
    const finR=finL.clone();finR.position.x=.22;finR.rotation.z=-.34;chest.add(finR)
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
  }
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,0,1.5),4.2)
  updateCurve(0,0)
  return {holder,updateCurve}
}

export const BOSS_WEAKPOINTS={
  iron_monger:[
    {id:'chest_plate',name:'Chest Armor Plating',offset:[0,1.25,-.52],hp:180,radius:.58,clearsDrain:true},
    {id:'left_hydro',name:'Port Shoulder Hydraulics',offset:[-.62,1.52,.22],hp:140,radius:.48},
    {id:'right_hydro',name:'Starboard Hydraulics',offset:[.62,1.52,.22],hp:140,radius:.48}
  ],
  whiplash:[
    {id:'coil_l',name:'Left Tesla Coil',offset:[-.42,1.45,.36],hp:130,radius:.45},
    {id:'coil_r',name:'Right Tesla Coil',offset:[.42,1.45,.36],hp:130,radius:.45},
    {id:'cap_core',name:'Chest Capacitor',offset:[0,1.18,-.38],hp:160,radius:.48}
  ],
  hammer_drones:[
    {id:'wing_l',name:'Port Wing Pod',offset:[-.72,1.35,.28],hp:135,radius:.46},
    {id:'wing_r',name:'Starboard Wing Pod',offset:[.72,1.35,.28],hp:135,radius:.46}
  ],
  crimson_dynamo:[
    {id:'pauldron_l',name:'Port Arc Pauldron',offset:[-.68,1.52,0],hp:155,radius:.52},
    {id:'pauldron_r',name:'Starboard Arc Pauldron',offset:[.68,1.52,0],hp:155,radius:.52},
    {id:'em_core',name:'EM Spine Core',offset:[0,1.25,.42],hp:170,radius:.50}
  ],
  ultron:[
    {id:'vibranium_core',name:'Vibranium Chest Core',offset:[0,1.28,-.40],hp:220,radius:.54},
    {id:'dorsal_halo',name:'Dorsal Gravimetric Halo',offset:[0,1.62,.38],hp:195,radius:.54}
  ],
  blizzard:[
    {id:'cryo_l',name:'Port Cryo Tank',offset:[-.36,1.34,.42],hp:145,radius:.45},
    {id:'cryo_r',name:'Starboard Cryo Tank',offset:[.36,1.34,.42],hp:145,radius:.45}
  ],
  madame_masque:[
    {id:'skimmer_core',name:'Skimmer Stabilizer Core',offset:[0,.45,0],hp:140,radius:.52},
    {id:'mask_array',name:'Optical Mask Array',offset:[0,1.66,-.28],hp:130,radius:.42}
  ]
}

export function createBossSystem(scene,{
  land,fx,sound,notify,voice,hitPlayer,onDefeat,onBossEffect
}){
  const root=new T.Group()
  root.name='Stark Rival Bosses'
  scene.add(root)

  const hazardsGroup=new T.Group()
  hazardsGroup.name='Boss Battlefield Hazards'
  scene.add(hazardsGroup)

  let boss=null,rosterCursor=0
  const icePatches=[]
  const iceWalls=[]
  const masqueDecoys=[]
  const ultronRelays=[]

  function clearHazards(){
    while(icePatches.length){const m=icePatches.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
    while(iceWalls.length){const m=iceWalls.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
    while(masqueDecoys.length){const m=masqueDecoys.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
    while(ultronRelays.length){const m=ultronRelays.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
  }

  // Item 43: Blizzard Ground-Ice & Jagged 3D Cryo Ice Walls
  function spawnBlizzardIce(center){
    const gy=max(0,land?.ground?.(center.x,center.z)??0)+.05
    if(icePatches.length<5){
      const patchMat=new T.MeshPhysicalMaterial({
        color:0x9ceeff,emissive:0x1b6d96,emissiveIntensity:.35,
        roughness:.06,metalness:.1,transparent:true,opacity:.72,clearcoat:1
      })
      const patch=new T.Mesh(new T.CircleGeometry(6.8,20),patchMat)
      patch.rotation.x=-PI*.5
      patch.position.set(center.x+(Math.random()-.5)*14,gy,center.z+(Math.random()-.5)*14)
      hazardsGroup.add(patch)
      icePatches.push({mesh:patch,pos:patch.position.clone(),radius:6.8,ttl:22})
    }
    if(iceWalls.length<4){
      const wallGroup=new T.Group()
      const iceMat=new T.MeshPhysicalMaterial({
        color:0xbef4ff,emissive:0x2288bb,emissiveIntensity:.42,
        roughness:.12,metalness:.15,transparent:true,opacity:.84,clearcoat:.9
      })
      for(let i=-2;i<=2;i++){
        const h=4.2+Math.abs(2-Math.abs(i))*.85
        const shard=new T.Mesh(new T.ConeGeometry(.95,h,5),iceMat)
        shard.position.set(i*1.35,h*.46,0)
        shard.rotation.z=(Math.random()-.5)*.16
        wallGroup.add(shard)
      }
      const ang=Math.random()*PI*2
      const wx=center.x+cos(ang)*11,wz=center.z+sin(ang)*11
      const wy=max(0,land?.ground?.(wx,wz)??0)
      wallGroup.position.set(wx,wy,wz)
      wallGroup.rotation.y=ang+PI*.5
      hazardsGroup.add(wallGroup)
      iceWalls.push({mesh:wallGroup,pos:wallGroup.position.clone(),radius:4.2,hp:70,ttl:26})
    }
  }

  function meltIceAt(center,radius=8){
    let melted=0
    for(let i=iceWalls.length-1;i>=0;i--){
      const w=iceWalls[i]
      if(w.pos.distanceTo(center)<=radius+w.radius){
        hazardsGroup.remove(w.mesh)
        disposeRig(w.mesh)
        iceWalls.splice(i,1)
        fx?.wave?.(w.pos.clone().setY(w.pos.y+1.8),7.5)
        fx?.flash?.(w.pos.clone().setY(w.pos.y+1.8),0x9ceeff,2.2,.14)
        melted++
      }
    }
    for(let i=icePatches.length-1;i>=0;i--){
      const p=icePatches[i]
      if(p.pos.distanceTo(center)<=radius+p.radius){
        hazardsGroup.remove(p.mesh)
        disposeRig(p.mesh)
        icePatches.splice(i,1)
        melted++
      }
    }
    if(melted>0){
      sound?.impact?.(false)
      notify?.(`CRYO BARRIER MELTED   /   ${melted} ice hazard${melted===1?'':'s'} shattered!`,1.4)
    }
    return melted
  }

  function isOnIce(pos){
    for(const p of icePatches){
      if(hypot(pos.x-p.pos.x,pos.z-p.pos.z)<=p.radius&&Math.abs(pos.y-p.pos.y)<3.5)return true
    }
    return false
  }

  // Item 44: Madame Masque 3 Holographic Decoys
  function spawnMasqueDecoys(center){
    while(masqueDecoys.length){const m=masqueDecoys.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
    const holoMat=new T.MeshStandardMaterial({color:0xffd24c,emissive:0xffb830,emissiveIntensity:1.8,transparent:true,opacity:.62,roughness:.2})
    const maskMat=new T.MeshBasicMaterial({color:0xffe680})
    const torsoGeo=new T.CapsuleGeometry(.32,1.15,6,10)
    const maskGeo=new T.BoxGeometry(.28,.34,.14)
    const boardGeo=new T.BoxGeometry(.95,.1,1.8)
    for(let i=0;i<3;i++){
      const g=new T.Group()
      const torso=new T.Mesh(torsoGeo,holoMat)
      torso.position.y=1.25
      const mask=new T.Mesh(maskGeo,maskMat)
      mask.position.set(0,1.98,-.22)
      const board=new T.Mesh(boardGeo,holoMat)
      board.position.y=.22
      g.add(torso,mask,board)
      const ang=(i/3)*PI*2
      g.position.set(center.x+cos(ang)*14,center.y+3.5,center.z+sin(ang)*14)
      hazardsGroup.add(g)
      masqueDecoys.push({mesh:g,angle:ang,hp:45,alive:true})
    }
  }

  // Item 42: Ultron Phase II Network Hijack Relay Drones
  function spawnUltronRelays(center){
    while(ultronRelays.length){const m=ultronRelays.pop().mesh;hazardsGroup.remove(m);disposeRig(m)}
    const hullMat=new T.MeshStandardMaterial({color:0x222630,metalness:.9,roughness:.2})
    const redMat=new T.MeshStandardMaterial({color:0xff2233,emissive:0xff1828,emissiveIntensity:3.4})
    const coreGeo=new T.OctahedronGeometry(.88,0)
    const ringGeo=new T.TorusGeometry(1.35,.09,8,18)
    for(let i=0;i<2;i++){
      const g=new T.Group()
      const core=new T.Mesh(coreGeo,hullMat)
      const ringA=new T.Mesh(ringGeo,redMat)
      const ringB=new T.Mesh(ringGeo,redMat)
      ringB.rotation.x=PI*.5
      g.add(core,ringA,ringB)
      const ang=i*PI
      g.position.set(center.x+cos(ang)*18,center.y+12,center.z+sin(ang)*18)
      hazardsGroup.add(g)
      ultronRelays.push({mesh:g,ringA,ringB,angle:ang,hp:110,alive:true})
    }
    onBossEffect?.('ultron_hijack',{active:true,relays:2})
    notify?.('ULTRON NETWORK HIJACK   /   Destroy both crimson Relay Drones to free your Suit & HUD!',2.8)
  }

  function buildBossRig(def){
    const g=new T.Group()
    const pal=BOSS_PALETTES[def.id]||BOSS_PALETTES.iron_monger
    const isMonger=def.id==='iron_monger'
    const isWhiplash=def.id==='whiplash'
    const isHammer=def.id==='hammer_drones'
    const isDynamo=def.id==='crimson_dynamo'
    const isUltron=def.id==='ultron'
    const isBlizzard=def.id==='blizzard'
    const isMasque=def.id==='madame_masque'

    const skel=buildBossSkeleton(def,pal)
    g.add(skel.actor)

    const armorMat=new T.MeshStandardMaterial({color:pal.primary,metalness:.88,roughness:.21})
    const trimMat=new T.MeshStandardMaterial({color:pal.trim,metalness:.9,roughness:.18})
    const darkMat=new T.MeshStandardMaterial({color:pal.secondary,metalness:.78,roughness:.3})
    const glowMat=new T.MeshStandardMaterial({color:pal.glow,emissive:pal.glow,emissiveIntensity:2.6,metalness:.2,roughness:.15})
    const plumeMat=makePlumeMaterial(pal.glow)
    const plumes=[]

    const coreGroup=new T.Group()
    const bezel=new T.Mesh(new T.TorusGeometry(isMonger?.115:.082,.02,8,20),trimMat)
    bezel.position.set(0,.28,.195)
    const lens=new T.Mesh(new T.CylinderGeometry(isMonger?.095:.068,isMonger?.095:.068,.03,18),glowMat)
    lens.rotation.x=PI/2;lens.position.set(0,.28,.19)
    coreGroup.add(bezel,lens)
    skel.chest.add(coreGroup)

    let gatlingRotor=null
    let mongerGlb=null
    const mongerProcProps=[]
    if(isMonger){
      mongerGlb=createIronMongerModel(skel)
      for(const s of [-1,1]){
        const piston=new T.Mesh(new T.CylinderGeometry(.032,.038,.32,10),trimMat)
        piston.position.set(s*.21,.44,-.06);piston.rotation.z=-s*.35
        skel.chest.add(piston);mongerProcProps.push(piston)
        const pack=new T.Mesh(new T.CylinderGeometry(.085,.105,.46,12),armorMat)
        pack.position.set(s*.15,.25,-.22);skel.chest.add(pack);mongerProcProps.push(pack)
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
      skel.arms[1].elbow.add(gunMount);mongerProcProps.push(gunMount)

      const pod=new T.Mesh(new T.CylinderGeometry(.068,.075,.28,6),armorMat)
      pod.rotation.x=PI/2;pod.position.set(.065,-.14,.06)
      skel.arms[0].elbow.add(pod);mongerProcProps.push(pod)
      mongerProcProps.push(coreGroup)
    }

    const whips=[]
    let whipMat=null
    if(isWhiplash){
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

    if(isUltron){
      for(const s of [-1,1]){
        const ear=new T.Mesh(new T.ConeGeometry(.045,.26,6),trimMat)
        ear.position.set(s*.15,.1,.01);ear.rotation.z=-s*.52;ear.rotation.x=.22
        skel.head.add(ear)
        const plume=new T.Mesh(new T.ConeGeometry(.075,.52,12,1,true),plumeMat)
        plume.rotation.x=PI;plume.position.set(s*.14,-.05,-.22)
        skel.chest.add(plume);plumes.push(plume)
      }
      const jaw=new T.Mesh(new T.BoxGeometry(.14,.048,.1),glowMat)
      jaw.position.set(0,-.02,.11);skel.head.add(jaw)
      const halo=new T.Mesh(new T.TorusGeometry(.32,.02,8,24),glowMat)
      halo.position.set(0,.42,-.18);skel.chest.add(halo)

      const sentryGeo=decodeFleetGeometry('blade',pal)
      const sentryMat=polish(new T.MeshPhysicalMaterial({
        vertexColors:true,metalness:.9,roughness:.18,clearcoat:.5
      }),{scale:4.8,strength:.95})
      for(const s of [-1,1]){
        const d=new T.Group()
        d.name='Ultron Sentry '+s
        const mesh=new T.Mesh(sentryGeo,sentryMat)
        mesh.scale.setScalar(.36)
        const thruster=new T.Mesh(new T.ConeGeometry(.14,.65,10,1,true),plumeMat)
        thruster.rotation.x=-PI/2;thruster.position.set(0,.04,.92)
        d.add(mesh,thruster)
        g.add(d)
        escorts.push({mesh:d,thruster,side:s,alive:true,hp:210,label:'Ultron Sentry'})
      }
    }

    if(isBlizzard){
      for(const s of [-1,1]){
        const tank=new T.Mesh(new T.CylinderGeometry(.07,.07,.44,10),trimMat)
        tank.position.set(s*.13,.26,-.2)
        const cryoCore=new T.Mesh(new T.CylinderGeometry(.045,.045,.34,10),glowMat)
        cryoCore.position.set(s*.13,.26,-.23)
        const spire=new T.Mesh(new T.ConeGeometry(.055,.26,5),glowMat)
        spire.position.set(s*.24,.46,-.04);spire.rotation.z=-s*.35
        skel.chest.add(tank,cryoCore,spire)
      }
      for(const arm of skel.arms){
        const gaunt=new T.Mesh(new T.CylinderGeometry(.075,.062,.24,8),glowMat)
        gaunt.position.set(0,-.24,0)
        arm.elbow.add(gaunt)
      }
    }

    if(isMasque){
      const mask=new T.Mesh(new T.BoxGeometry(.16,.19,.06),trimMat)
      mask.position.set(0,.05,.11);skel.head.add(mask)
      const skimmer=new T.Mesh(new T.BoxGeometry(.75,.07,1.45),darkMat)
      skimmer.position.set(0,-.86,.08)
      const trimEdge=new T.Mesh(new T.TorusGeometry(.52,.025,6,18),trimMat)
      trimEdge.rotation.x=PI/2;trimEdge.position.set(0,-.86,.08)
      const underGlow=new T.Mesh(new T.ConeGeometry(.18,.58,10,1,true),plumeMat)
      underGlow.rotation.x=PI;underGlow.position.set(0,-1.18,.08)
      skel.hips.add(skimmer,trimEdge,underGlow);plumes.push(underGlow)

      const droneGeo=decodeFleetGeometry('fighter',pal)
      const droneMatTemplate=new T.MeshStandardMaterial({color:0x222029,metalness:.85,roughness:.24,transparent:true,opacity:.85})
      for(const s of [-1,1]){
        const d=new T.Group()
        d.name='Maggia Cloaking Skimmer '+s
        const mesh=new T.Mesh(droneGeo,s<0?droneMatTemplate:droneMatTemplate.clone())
        mesh.scale.setScalar(.28)
        const eye=new T.Mesh(new T.SphereGeometry(.12,10,8),glowMat)
        eye.position.set(0,.05,-.45)
        d.add(mesh,eye)
        g.add(d)
        escorts.push({mesh:d,cloakMat:mesh.material,side:s,alive:true,hp:155,label:'Maggia Cloaking Skimmer'})
      }
    }

    // Item 41: Build Lockable Boss Weakpoint 3D Nodes
    const weakpoints=(BOSS_WEAKPOINTS[def.id]||[]).map(wp=>{
      const wpMat=new T.MeshBasicMaterial({color:0xffd84a,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false})
      const wpRing=new T.Mesh(new T.TorusGeometry(wp.radius*.42,.042,8,16),wpMat)
      wpRing.position.set(wp.offset[0]*def.scale,wp.offset[1]*def.scale,wp.offset[2]*def.scale)
      g.add(wpRing)
      return {...wp,maxHp:wp.hp,destroyed:false,mesh:wpRing,mat:wpMat}
    })

    const barrierMat=makeBarrierMaterial(isUltron?0xff2838:0xff4e38)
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
      group:g,skel,gatlingRotor,mongerGlb,mongerProcProps,plumeMat,plumes,glowMat,
      whips:whips.map(w=>w.holder),whipDrivers:whips,whipMat,
      escorts,weakpoints,barrier,barrierMat,telegraph,telegraphMat
    }
  }

  let hudDom=null,lastHudHidden=true,lastHudTitle='',lastHudPhase='',lastHudPct=''
  function syncHud(){
    if(typeof document==='undefined')return
    if(!hudDom){
      hudDom={
        hud:document.getElementById('bossHud'),
        titleEl:document.getElementById('bossTitle'),
        phaseEl:document.getElementById('bossPhase'),
        barEl:document.getElementById('bossBar')
      }
    }
    const {hud,titleEl,phaseEl,barEl}=hudDom
    if(!hud)return
    if(!boss){
      if(!lastHudHidden){hud.hidden=true;lastHudHidden=true}
      return
    }
    if(lastHudHidden){hud.hidden=false;lastHudHidden=false}
    const wp=getActiveWeakpoint()
    const title=boss.def.title+(wp?` · [TAB] ${wp.name}`:'')
    if(titleEl&&title!==lastHudTitle){titleEl.textContent=title;lastHudTitle=title}
    const escortCount=boss.rig.escorts.filter(e=>e.alive).length
    const relayCount=ultronRelays.filter(r=>r.alive).length
    const phaseText=boss.clashTimer>0
      ?`GRAPPLE CLASH ${Math.round(boss.clashProgress*100)}% · MASH [J/LMB]!`
      :boss.staggerTimer>0
        ?`STAGGERED (2× CRIT!)`
        :boss.reactorDrainActive
          ?`REACTOR DRAIN (35% CAP) · BREAK CHEST PLATE`
          :relayCount>0
            ?`NETWORK HIJACK · ${relayCount} RELAYS`
            :boss.barrierHp>0
              ?`EM BARRIER (${Math.ceil(boss.barrierHp)})`
              :escortCount>0
                ?`PHASE ${boss.phase} · ${escortCount} ESCORTS`
                :boss.phase===2?'PHASE II · OVERDRIVE':'PHASE I'
    if(phaseEl&&phaseText!==lastHudPhase){phaseEl.textContent=phaseText;lastHudPhase=phaseText}
    const pct=(max(0,boss.hp/boss.maxHp)*100).toFixed(1)+'%'
    if(barEl&&pct!==lastHudPct){barEl.style.width=pct;lastHudPct=pct}
  }

  function disposeRig(group){
    if(!group)return
    const geometries=new Set(),materials=new Set()
    group.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry)
      if(object.material){
        for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material)
      }
    })
    for(const geometry of geometries)geometry.dispose?.()
    for(const material of materials)material.dispose?.()
  }

  function cancelTelegraph(b){
    if(!b)return
    b.telegraphTimer=0
    b.rig.telegraph.visible=false
    b.rig.telegraphMat.uniforms.progress.value=0
  }

  function clear(){
    if(boss){
      boss.rig.mongerGlb?.dispose?.()
      if(boss.reactorDrainActive)onBossEffect?.('reactor_drain',{active:false})
      if(ultronRelays.length)onBossEffect?.('ultron_hijack',{active:false})
      root.remove(boss.rig.group)
      disposeRig(boss.rig.group)
      boss=null
    }
    clearHazards()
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
      staggerTimer:0,
      reactorDrainActive:false,
      clashTimer:0,
      clashProgress:0,
      clashCooldown:6,
      weakpointIdx:0,
      stride:0,
      moveBlend:0,
      flash:0,
      radius:1.08*def.scale,
      height:2.05*def.scale
    }
    if(def.id==='madame_masque')spawnMasqueDecoys(boss.pos)
    poseBoss(boss,0,0,1/60)
    fx?.wave?.(boss.pos.clone().setY(by+1.2),14)
    sound?.impact?.(true)
    voice?.(def.callout,true)
    notify?.(`BOSS ENCOUNTER   /   ${def.title} engaged! [TAB] Cycle Weakpoints`,2.4)
    syncHud()
    return boss
  }

  const _wpWorldPos=new V()
  function getActiveWeakpoint(useScratch=false){
    if(!boss||!boss.rig.weakpoints.length)return null
    const alive=boss.rig.weakpoints.filter(w=>!w.destroyed)
    if(!alive.length)return null
    const wp=alive[boss.weakpointIdx%alive.length]
    const worldPos=wp.mesh.getWorldPosition(useScratch?_wpWorldPos:new V())
    return {...wp,worldPos}
  }

  function cycleWeakpoint(){
    if(!boss)return null
    const alive=boss.rig.weakpoints.filter(w=>!w.destroyed)
    if(!alive.length)return null
    boss.weakpointIdx=(boss.weakpointIdx+1)%alive.length
    const wp=getActiveWeakpoint()
    sound?.click?.()
    notify?.(`WEAKPOINT LOCKED   /   ${wp.name} (${Math.ceil(wp.hp)} HP)`,1.5)
    syncHud()
    return wp
  }

  // Item 46: Crimson Dynamo Grapple Clash mash input
  function mashClash(){
    if(!boss||boss.clashTimer<=0)return false
    boss.clashProgress=min(1,boss.clashProgress+.14)
    sound?.click?.()
    fx?.flash?.(boss.pos.clone().setY(boss.pos.y+1.8),0xffaa33,1.8,.08)
    if(boss.clashProgress>=1){
      boss.clashTimer=0
      boss.clashProgress=0
      boss.clashCooldown=14
      boss.staggerTimer=2.8
      cancelTelegraph(boss)
      fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.6),20)
      sound?.impact?.(true)
      notify?.('GRAPPLE CLASH WON   /   Crimson Dynamo slammed back (+260 DMG)!',2.2)
      hurtBoss(260)
      return true
    }
    syncHud()
    return true
  }

  function hurtBoss(amount,hitPos=null){
    if(!boss||amount<=0)return 0
    // Check Ultron Relay Drones first if hitPos is near one
    if(hitPos&&ultronRelays.length){
      for(const r of ultronRelays){
        if(!r.alive)continue
        if(r.mesh.position.distanceTo(hitPos)<4.5){
          r.hp-=amount
          fx?.flash?.(r.mesh.position,0xff3344,2.2,.10)
          if(r.hp<=0){
            r.alive=false
            r.mesh.visible=false
            fx?.wave?.(r.mesh.position,9)
            sound?.impact?.(false)
            const rem=ultronRelays.filter(x=>x.alive).length
            if(rem===0){
              onBossEffect?.('ultron_hijack',{active:false})
              notify?.('ULTRON RELAYS DESTROYED   /   Suit & HUD systems restored!',2.2)
            }else{
              notify?.(`ULTRON RELAY DESTROYED   /   ${rem} remaining!`,1.5)
            }
          }
          syncHud()
          return 1
        }
      }
    }
    // Check Madame Masque Holographic Decoys
    if(hitPos&&masqueDecoys.length){
      for(const d of masqueDecoys){
        if(!d.alive)continue
        if(d.mesh.position.distanceTo(hitPos)<3.6){
          d.hp-=amount
          if(d.hp<=0){
            d.alive=false
            d.mesh.visible=false
            fx?.flash?.(d.mesh.position,0xffd24c,2.4,.14)
            notify?.('HOLOGRAPHIC DECOY SHATTERED!',1.1)
          }
          return 1
        }
      }
    }

    // Weakpoint critical damage check (Item 41)
    let mult=boss.staggerTimer>0?2.0:1.0
    const wp=getActiveWeakpoint(true)
    if(wp&&hitPos){
      const wpHit=wp.worldPos.distanceTo(hitPos)<(wp.radius*boss.def.scale+.35)
      if(wpHit){
        const rawWp=boss.rig.weakpoints.find(x=>x.id===wp.id)
        if(rawWp&&!rawWp.destroyed){
          rawWp.hp-=amount
          mult=max(mult,1.5)
          if(rawWp.hp<=0){
            rawWp.destroyed=true
            rawWp.mesh.visible=false
            boss.staggerTimer=2.5
            cancelTelegraph(boss)
            mult=2.0
            fx?.wave?.(wp.worldPos,11)
            fx?.flash?.(wp.worldPos,0xffd84a,3.0,.18)
            sound?.impact?.(true)
            notify?.(`WEAKPOINT DESTROYED   /   ${rawWp.name} · BOSS STAGGERED (2× CRIT)!`,2.2)
            if(rawWp.clearsDrain&&boss.reactorDrainActive){
              boss.reactorDrainActive=false
              onBossEffect?.('reactor_drain',{active:false})
              notify?.('CHEST PLATING SHATTERED   /   Arc Reactor Power restored to 100%!',2.4)
            }
          }
        }
      }
    }
    amount*=mult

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
        notify?.(`${liveEscort.label||'Escort Drone'} destroyed!`,1.0)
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
        notify?.(`${boss.def.title}   /   Energy Barrier shattered!`,1.2)
      }
    }
    boss.hp=max(0,boss.hp-amount)
    boss.flash=.18
    // Physical boss knockback recoil away from impact so heavy hits feel weighty
    if(hitPos){
      const kx=boss.pos.x-hitPos.x,kz=boss.pos.z-hitPos.z,kl=hypot(kx,kz)
      if(kl>0.01){
        const push=min(boss.staggerTimer>0?4.8:1.8,amount*0.045)
        boss.pos.x+=(kx/kl)*push
        boss.pos.z+=(kz/kl)*push
      }
    }
    if(boss.phase===1&&boss.hp>0&&boss.hp<=boss.maxHp*.5){
      boss.phase=2
      if(boss.def.id==='crimson_dynamo'||boss.def.id==='ultron'){
        boss.barrierHp=boss.def.id==='ultron'?280:220
        boss.rig.barrier.visible=true
      }
      if(boss.def.id==='ultron'){
        spawnUltronRelays(boss.pos)
        onBossEffect?.('ultron_hack',boss)
      }else if(boss.def.id==='blizzard'){
        spawnBlizzardIce(boss.pos)
        onBossEffect?.('frost_surge',boss)
      }else if(boss.def.id==='iron_monger'){
        const chestWp=boss.rig.weakpoints.find(w=>w.clearsDrain)
        if(!chestWp||!chestWp.destroyed){
          boss.reactorDrainActive=true
          onBossEffect?.('reactor_drain',{active:true,cap:.35})
          notify?.('OBADIAH STANE REACTOR DRAIN   /   Arc Power capped at 35%! Shatter Chest Armor Plating!',2.8)
        }
      }else if(boss.def.id==='madame_masque'){
        spawnMasqueDecoys(boss.pos)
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

  function poseBoss(b,time,pitchToPlayer,dt){
    const {rig,def}=b
    const {hips,chest,head,legs,arms,bodyMesh}=rig.skel
    const air=def.id==='hammer_drones'||def.id==='ultron'||def.id==='madame_masque'
    const run=air||b.staggerTimer>0?0:b.moveBlend
    const gait=b.stride
    const slamU=b.telegraphTimer>0?1-b.telegraphTimer/.85:0
    const strike=b.strikeTimer>0?b.strikeTimer/.28:0
    const hurt=b.flash>0?b.flash/.18:b.staggerTimer>0?.55:0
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

    if(rig.glowMat){
      rig.glowMat.emissiveIntensity=b.flash>0?6.2:slamU>0?3.4+3.2*slamU:b.phase===2?3.5+.6*sin(time*8):2.6
    }
    if(bodyMesh?.material?.emissive){
      const warn=slamU>0
      bodyMesh.material.emissive.setHex(b.flash>0?0xff9c6e:b.staggerTimer>0?0xffd84a:warn?0xff5a22:b.phase===2?0x3a120c:0x000000)
      bodyMesh.material.emissiveIntensity=b.flash>0?b.flash*4.2:b.staggerTimer>0?.45:warn?(.28+.62*slamU)*(.75+.25*sin(time*24)):b.phase===2?.35:0
    }
    if(rig.gatlingRotor)rig.gatlingRotor.rotation.z+=dt*(b.strikeTimer>0?42:b.phase===2?16:7)
    rig.plumeMat.uniforms.clock.value=time
    rig.plumeMat.uniforms.power.value=air?1.15:(slamU>0||b.phase===2?.95:.42)
    for(const w of rig.whipDrivers)w.updateCurve(time,max(slamU,strike))
    if(rig.whipMat)rig.whipMat.uniforms.clock.value=time
    if(rig.mongerGlb){
      const glbLive=rig.mongerGlb.update(dt,{
        phase:b.phase,
        strikeTimer:b.strikeTimer,
        telegraphTimer:b.telegraphTimer,
        flash:b.flash,
        time
      })
      if(bodyMesh)bodyMesh.visible=!glbLive
      if(rig.mongerProcProps){
        for(const p of rig.mongerProcProps)p.visible=!glbLive
      }
    }
    rig.group.updateMatrixWorld(true)
  }

  const toCenter=new V(),closestPt=new V()
  function ray(origin,dir,maxDist,r=0){
    if(!boss)return null
    // Check Ultron relay drones first
    for(const relay of ultronRelays){
      if(!relay.alive)continue
      toCenter.copy(relay.mesh.position).sub(origin)
      const t=toCenter.dot(dir)
      if(t>0&&t<maxDist){
        closestPt.copy(origin).addScaledVector(dir,t)
        if(closestPt.distanceTo(relay.mesh.position)<2.2+r){
          return {distance:t,point:closestPt.clone(),normal:dir.clone().negate(),boss:true,isRelay:true}
        }
      }
    }
    // Check Madame Masque holographic decoys
    for(const decoy of masqueDecoys){
      if(!decoy.alive)continue
      toCenter.copy(decoy.mesh.position).sub(origin)
      const t=toCenter.dot(dir)
      if(t>0&&t<maxDist){
        closestPt.copy(origin).addScaledVector(dir,t)
        if(closestPt.distanceTo(decoy.mesh.position)<1.8+r){
          return {distance:t,point:closestPt.clone(),normal:dir.clone().negate(),boss:true,isDecoy:true}
        }
      }
    }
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
    const wp=getActiveWeakpoint(true)
    const aim=wp?wp.worldPos.clone():new V(boss.pos.x,boss.pos.y+boss.height*.56,boss.pos.z)
    const delta=toCenter.copy(aim).sub(origin),len=delta.length()
    if(len>range||len<.05)return null
    if(delta.divideScalar(len).dot(dir)<cone&&len>2.2)return null
    return aim
  }

  function damage(center,radius,amount){
    if(!boss||amount<=0)return 0
    let hitAny=0
    // Allow splash damage to hit relays, decoys, and ice walls
    for(const r of ultronRelays){
      if(r.alive&&r.mesh.position.distanceTo(center)<=radius+2.2){
        hitAny+=hurtBoss(amount,r.mesh.position)
      }
    }
    for(const d of masqueDecoys){
      if(d.alive&&d.mesh.position.distanceTo(center)<=radius+2.4){
        hitAny+=hurtBoss(amount,d.mesh.position)
      }
    }
    for(let i=iceWalls.length-1;i>=0;i--){
      const w=iceWalls[i]
      if(w.pos.distanceTo(center)<=radius+w.radius){
        w.hp-=amount
        hitAny++
        if(w.hp<=0){
          hazardsGroup.remove(w.mesh)
          disposeRig(w.mesh)
          iceWalls.splice(i,1)
          fx?.wave?.(w.pos.clone().setY(w.pos.y+1.8),7.5)
          notify?.('CRYO BARRIER SHATTERED!',1.1)
        }
      }
    }
    const cy=boss.pos.y+boss.height*.5
    const d=hypot(center.x-boss.pos.x,center.y-cy,center.z-boss.pos.z)
    if(d>radius+boss.radius+.45)return hitAny
    const falloff=1-min(.55,max(0,d-boss.radius)/max(1,radius))
    return hitAny+hurtBoss(amount*falloff,center)
  }

  const attackFrom=new V(),attackTo=new V(),attackDir=new V()

  function update(dt,time,playerPos){
    // Update ice hazards TTL
    for(let i=icePatches.length-1;i>=0;i--){
      icePatches[i].ttl-=dt
      if(icePatches[i].ttl<=0){
        const old=icePatches.splice(i,1)[0]
        hazardsGroup.remove(old.mesh)
        disposeRig(old.mesh)
      }
    }
    for(let i=iceWalls.length-1;i>=0;i--){
      iceWalls[i].ttl-=dt
      if(iceWalls[i].ttl<=0){
        const old=iceWalls.splice(i,1)[0]
        hazardsGroup.remove(old.mesh)
        disposeRig(old.mesh)
      }
    }
    if(!boss)return
    const {def,rig}=boss
    boss.flash=max(0,boss.flash-dt)
    boss.strikeTimer=max(0,boss.strikeTimer-dt)
    if(boss.staggerTimer>0)boss.staggerTimer=max(0,boss.staggerTimer-dt)
    if(boss.clashCooldown>0)boss.clashCooldown=max(0,boss.clashCooldown-dt)

    // Animate Weakpoint lock-on rings
    const activeWp=getActiveWeakpoint(true)
    for(const wp of rig.weakpoints){
      if(wp.destroyed)continue
      const selected=activeWp&&activeWp.id===wp.id
      wp.mesh.rotation.z=time*(selected?4.5:1.8)
      wp.mesh.scale.setScalar(selected?1.25+.18*sin(time*12):.82)
      wp.mat.color.setHex(selected?0xff4d4d:0xffd84a)
    }

    // Animate Ultron Relays
    for(const r of ultronRelays){
      if(!r.alive)continue
      r.angle+=dt*.95
      r.mesh.position.set(boss.pos.x+cos(r.angle)*17,boss.pos.y+9.5+sin(time*2.6+r.angle)*1.8,boss.pos.z+sin(r.angle)*17)
      r.ringA.rotation.y+=dt*3.2
      r.ringB.rotation.z+=dt*2.8
    }

    // Animate Madame Masque Holographic Decoys & Cloaking Skimmers
    for(const d of masqueDecoys){
      if(!d.alive)continue
      d.angle+=dt*1.35
      d.mesh.position.set(boss.pos.x+cos(d.angle)*14.5,boss.pos.y+2.4+sin(time*3.5+d.angle)*1.2,boss.pos.z+sin(d.angle)*14.5)
      d.mesh.lookAt(playerPos.x,d.mesh.position.y,playerPos.z)
    }

    // Crimson Dynamo Grapple Clash active countdown
    if(boss.clashTimer>0){
      boss.clashTimer=max(0,boss.clashTimer-dt)
      boss.clashProgress=max(0,boss.clashProgress-dt*.12)
      syncHud()
      if(boss.clashTimer===0){
        hitPlayer?.(24,attackDir.set(0,0,1))
        fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.5),14)
        notify?.('CRIMSON DYNAMO WON THE CLASH!',1.6)
        boss.clashCooldown=12
        syncHud()
      }
      poseBoss(boss,time,0,dt)
      return
    }

    const dx=playerPos.x-boss.pos.x,dz=playerPos.z-boss.pos.z
    const dy=playerPos.y-(boss.pos.y+boss.height*.58)
    const dist=hypot(dx,dz),dist3=hypot(dx,playerPos.y-boss.pos.y,dz)
    const targetYaw=atan2(-dx,-dz)
    const dyaw=atan2(sin(targetYaw-rig.group.rotation.y),cos(targetYaw-rig.group.rotation.y))
    rig.group.rotation.y+=dyaw*(1-Math.exp(-dt*5.8))

    const moveSpd=(boss.phase===2?10.4:7.2)*(def.id==='whiplash'||def.id==='madame_masque'?1.24:def.id==='ultron'?1.18:1)
    const moving=dist>11&&boss.telegraphTimer<=0&&boss.staggerTimer<=0
    boss.moveBlend+=((moving?1:0)-boss.moveBlend)*(1-Math.exp(-dt*9))
    if(moving&&dist>.01){
      boss.pos.x+=(dx/dist)*moveSpd*dt
      boss.pos.z+=(dz/dist)*moveSpd*dt
      if(def.id==='madame_masque'||def.id==='ultron'){
        const strafe=sin(time*(def.id==='madame_masque'?2.2:1.4))*moveSpd*.65
        boss.pos.x+=(-dz/dist)*strafe*dt
        boss.pos.z+=(dx/dist)*strafe*dt
      }
      boss.stride+=dt*moveSpd*1.85
    }
    const groundY=max(0,land?.ground?.(boss.pos.x,boss.pos.z)??0)+.03
    if(def.id==='hammer_drones'||def.id==='ultron'||def.id==='madame_masque'){
      const hoverFloor=def.id==='ultron'?6.2:3.8
      const desiredY=max(groundY+hoverFloor,min(playerPos.y+1.4,groundY+42))+sin(time*2.2)*.65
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
      if(e.cloakMat){
        e.cloakMat.opacity=.22+.68*(.5+.5*sin(time*2.8+e.side))
      }
    }

    if(rig.barrier.visible){
      rig.barrier.rotation.y+=dt*1.4
      rig.barrierMat.uniforms.clock.value=time
      rig.barrierMat.uniforms.flash.value*=Math.exp(-dt*9)
    }

    if(boss.staggerTimer>0){
      if(boss.telegraphTimer>0)cancelTelegraph(boss)
      syncHud();return
    }

    if(boss.telegraphTimer>0){
      boss.telegraphTimer=max(0,boss.telegraphTimer-dt)
      const u=1-boss.telegraphTimer/.85
      const slamR=def.id==='whiplash'||def.id==='ultron'?15.5:12.5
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
        if(def.id==='blizzard')spawnBlizzardIce(boss.pos)
        if(dist3<slamR){
          attackDir.set(dx,playerPos.y-boss.pos.y,dz)
          if(attackDir.lengthSq()<1e-4)attackDir.set(0,0,1)
          else attackDir.normalize()
          hitPlayer?.(boss.phase===2?26:18,attackDir)
          if(def.id==='blizzard')onBossEffect?.('frost_hit',boss)
        }
      }
      return
    }

    boss.attackCD-=dt*(boss.phase===2?1.38:1)
    if(boss.attackCD<=0&&dist3<145){
      const slamRange=(def.id==='whiplash'||def.id==='ultron'?15.5:12.5)-.8
      const verticalGap=Math.abs(playerPos.y-boss.pos.y)
      // Item 46: Crimson Dynamo triggers Grapple Clash when close
      if(def.id==='crimson_dynamo'&&dist3<13&&boss.clashCooldown<=0){
        boss.clashTimer=3.5
        boss.clashProgress=.32
        boss.attackCD=2.2
        sound?.impact?.(true)
        notify?.('CRIMSON DYNAMO GRAPPLE CLASH   /   Rapidly mash [J] or [LMB] to push back!',2.4)
        syncHud()
        return
      }
      if(dist3<slamRange&&verticalGap<8.5){
        boss.telegraphTimer=.85
        boss.attackCD=2.5
        sound?.combat?.('charge')
        fx?.flash?.(boss.pos.clone().setY(boss.pos.y+boss.height*.62),def.color,2.4,.18)
        if(def.id==='whiplash'){
          notify?.('WHIPLASH   /   Sweeping plasma whip vortex incoming — Dodge or Evade!',1.1)
        }else if(def.id==='blizzard'){
          notify?.('BLIZZARD   /   Cryo Ice Wall & Frost Surge — Melt with Fire Jets [3] or Unibeam [1]!',1.5)
          onBossEffect?.('cryo_zone',boss)
        }else if(def.id==='crimson_dynamo'){
          notify?.('CRIMSON DYNAMO   /   EMP Shock Ring charging — Guard!',1.1)
        }else if(def.id==='iron_monger'){
          notify?.('IRON MONGER   /   Seismic Ground Pound — Dodge!',1.1)
        }else if(def.id==='ultron'){
          notify?.('ULTRON PRIME   /   Vibranium Repulsor Pulse incoming!',1.1)
        }else{
          notify?.(`${def.title}   /   Heavy attack incoming — Guard or Dodge!`,1.0)
        }
      }else{
        const roll=Math.random()
        if(dist3>16&&dist3<56&&roll<.26){
          const invD=1/max(1,dist)
          boss.pos.x+=dx*invD*min(14,dist-6)
          boss.pos.z+=dz*invD*min(14,dist-6)
          const rDist=hypot(boss.pos.x,boss.pos.z)
          if(rDist>950){boss.pos.x*=950/rDist;boss.pos.z*=950/rDist}
          const gyDash=max(0,land?.ground?.(boss.pos.x,boss.pos.z)??0)+.03
          boss.pos.y=(def.id==='hammer_drones'||def.id==='ultron'||def.id==='madame_masque')?max(gyDash+3.8,boss.pos.y):gyDash
          rig.group.position.copy(boss.pos)
          boss.strikeTimer=.34
          boss.attackCD=1.15
          fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.6),7.5)
          fx?.flash?.(boss.pos.clone().setY(boss.pos.y+1.8),def.color,2.4,.18)
          sound?.combat?.('charge')
          notify?.(`${def.title}   /   Jet-Dash Tackle!`,0.95)
          if(hypot(playerPos.x-boss.pos.x,playerPos.z-boss.pos.z)<11){
            attackDir.set(dx*invD,0.22,dz*invD).normalize()
            hitPlayer?.(boss.phase===2?20:14,attackDir)
          }
          return
        }
        boss.attackCD=def.id==='iron_monger'?.55:def.id==='ultron'||def.id==='madame_masque'?.68:def.id==='hammer_drones'?.75:1.1
        boss.strikeTimer=.28
        attackFrom.copy(boss.pos).setY(boss.pos.y+boss.height*.68)
        attackTo.copy(playerPos).setY(playerPos.y+1.05)
        if(def.id==='hammer_drones'||(boss.phase===2&&roll<.58)){
          for(const sOff of [-3.2,0,3.2]){
            const f=attackFrom.clone();f.x+=sOff
            fx?.shot?.(f,attackTo,true)
          }
        }else if(def.id==='madame_masque'&&roll<.28){
          let bx=playerPos.x,bz=playerPos.z
          for(let aTry=0;aTry<8;aTry++){
            const bAng=Math.random()*Math.PI*2
            const cx=playerPos.x+Math.cos(bAng)*26
            const cz=playerPos.z+Math.sin(bAng)*26
            const rC=hypot(cx,cz)
            bx=rC>950?cx*950/rC:cx
            bz=rC>950?cz*950/rC:cz
            if(!land?.ground?.isWater?.(bx,bz))break
          }
          boss.pos.x=bx;boss.pos.z=bz
          const gyBlink=max(0,land?.ground?.(bx,bz)??0)+.03
          boss.pos.y=max(gyBlink+3.8,boss.pos.y)
          rig.group.position.copy(boss.pos)
          fx?.flash?.(attackFrom,0xffd24c,2.2,.16)
          fx?.shot?.(attackFrom,attackTo,true)
        }else if(def.id==='whiplash'){
          fx?.shot?.(attackFrom,attackTo,true)
          fx?.wave?.(attackFrom,6.5)
        }else if(def.id==='iron_monger'&&rig.mongerGlb?.isReady?.()){
          const muzzles=rig.mongerGlb.getMuzzlePositions(attackFrom)
          for(let mi=0;mi<muzzles.length;mi++){
            const mPos=muzzles[mi]
            fx?.shot?.(mPos,attackTo,boss.phase===2||mi>=2)
            fx?.flash?.(mPos,def.color,mi>=2?1.65:1.2,.09)
          }
        }else{
          fx?.shot?.(attackFrom,attackTo,def.id==='crimson_dynamo'||def.id==='ultron'||boss.phase===2)
        }
        fx?.flash?.(attackFrom,def.color,1.25,.09)
        sound?.combat?.('hostile')
        if(Math.random()<(boss.phase===2?.62:.48)){
          attackDir.subVectors(attackTo,attackFrom).normalize()
          hitPlayer?.(def.id==='iron_monger'?8:def.id==='ultron'?13:11,attackDir)
          if(def.id==='blizzard')onBossEffect?.('frost_hit',boss)
          if(def.id==='crimson_dynamo')onBossEffect?.('emp_hit',boss)
        }
      }
    }
  }

  function hostiles(){
    if(!boss)return []
    const list=[{
      pos:[boss.pos.x,boss.pos.y+.4,boss.pos.z],
      type:boss.def.title,
      kind:'capital',
      isBoss:true
    }]
    for(const r of ultronRelays){
      if(r.alive)list.push({pos:[r.mesh.position.x,r.mesh.position.y,r.mesh.position.z],type:'Ultron Relay Drone',kind:'air'})
    }
    return list
  }

  return {
    spawn,clear,ray,target,damage,hurtBoss,update,hostiles,
    cycleWeakpoint,getActiveWeakpoint,mashClash,meltIceAt,isOnIce,
    get active(){return !!boss},
    get current(){return boss},
    get lastId(){return lastSpawnedId},
    get clashActive(){return !!(boss&&boss.clashTimer>0)},
    get reactorDrainActive(){return !!(boss&&boss.reactorDrainActive)},
    stats:()=>boss?{
      active:true,id:boss.def.id,title:boss.def.title,
      hp:Math.ceil(boss.hp),maxHp:boss.maxHp,phase:boss.phase,barrierHp:Math.ceil(boss.barrierHp),
      weakpoint:getActiveWeakpoint()?.name||null,staggered:boss.staggerTimer>0,
      clashActive:boss.clashTimer>0,reactorDrain:boss.reactorDrainActive,
      relaysAlive:ultronRelays.filter(r=>r.alive).length,
      iceWalls:iceWalls.length,
      pos:boss.pos.toArray()
    }:{active:false}
  }
}
