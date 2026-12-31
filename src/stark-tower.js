import * as T from 'three'

const {PI,sin,cos,abs,min,max}=Math

export const STARK_TOWER_DIMENSIONS={
  width:64,
  depth:64,
  hangarY:146,
  penthouseY:188,
  topY:288
}

// Procedural diagonal-ribbed dark anthracite-titanium curtain wall matching the
// redesigned Stark Tower reference (sharp diagonal steel mullions, cyan seam lines, interior depth).
function makeDiagridFacadeTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const ctx=c.getContext('2d')

  // Deep obsidian-anthracite glazed curtain base
  const bg=ctx.createLinearGradient(0,0,512,512)
  bg.addColorStop(0,'#131a24')
  bg.addColorStop(0.5,'#192330')
  bg.addColorStop(1,'#101720')
  ctx.fillStyle=bg
  ctx.fillRect(0,0,512,512)

  // Subtle horizontal floor slabs & warm/cool office interiors
  for(let row=0;row<16;row++){
    const y=row*32
    ctx.fillStyle='rgba(7,11,17,0.86)'
    ctx.fillRect(0,y,512,7)
    for(let col=0;col<8;col++){
      const h=((row*131+col*53)%97)
      if(h<24){
        ctx.fillStyle='rgba(104,218,248,0.16)'
        ctx.fillRect(col*64+4,y+9,56,19)
      }else if(h<36){
        ctx.fillStyle='rgba(255,198,130,0.11)'
        ctx.fillRect(col*64+4,y+9,56,19)
      }
    }
  }

  // Diagonal architectural louver ribs & titanium cross-bracing
  ctx.strokeStyle='#2c394a'
  ctx.lineWidth=6
  for(let i=-512;i<1024;i+=64){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+512,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(i+512,0);ctx.lineTo(i,512);ctx.stroke()
  }
  // Fine brushed-titanium edge specular on diagonals
  ctx.strokeStyle='rgba(148,176,204,0.22)'
  ctx.lineWidth=1.5
  for(let i=-512;i<1024;i+=64){
    ctx.beginPath();ctx.moveTo(i+3,0);ctx.lineTo(i+515,512);ctx.stroke()
  }

  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Brushed board-formed warm concrete for the slanted Workshop / Hangar walls
function makeBoardConcreteTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const ctx=c.getContext('2d')
  ctx.fillStyle='#8b7e6d'
  ctx.fillRect(0,0,512,512)
  for(let y=0;y<512;y+=32){
    const shade=(y/32)%2===0?'rgba(255,244,225,0.06)':'rgba(28,22,16,0.08)'
    ctx.fillStyle=shade
    ctx.fillRect(0,y,512,31)
    ctx.fillStyle='rgba(36,30,24,0.34)'
    ctx.fillRect(0,y,512,2)
  }
  for(let i=0;i<220;i++){
    const x=(i*73)%512,y=(i*139)%512
    ctx.fillStyle='rgba(40,34,28,0.14)'
    ctx.fillRect(x,y,14,3)
  }
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Dark industrial workshop epoxy / grated steel floor texture
function makeWorkshopFloorTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const ctx=c.getContext('2d')
  ctx.fillStyle='#242c36'
  ctx.fillRect(0,0,512,512)
  ctx.strokeStyle='#181f27'
  ctx.lineWidth=3
  for(let i=0;i<=512;i+=64){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke()
  }
  ctx.fillStyle='rgba(120,162,196,0.06)'
  for(let y=8;y<512;y+=64){
    for(let x=8;x<512;x+=64){
      ctx.fillRect(x,y,48,48)
    }
  }
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Subtle honed architectural terrazzo / marble tile texture for Stark Tower penthouse floor
function makeMarbleTileTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=512
  const ctx=c.getContext('2d')
  ctx.fillStyle='#dde3ea'
  ctx.fillRect(0,0,512,512)
  // Soft alternating stone tiles with subtle veining
  for(let r=0;r<4;r++){
    for(let col=0;col<4;col++){
      const shade=(r+col)%2===0?'rgba(255,255,255,0.22)':'rgba(155,170,188,0.14)'
      ctx.fillStyle=shade
      ctx.fillRect(col*128+1,r*128+1,126,126)
    }
  }
  ctx.strokeStyle='rgba(120,136,154,0.24)'
  ctx.lineWidth=2
  for(let i=0;i<=512;i+=128){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke()
  }
  ctx.strokeStyle='rgba(165,178,192,0.18)'
  ctx.lineWidth=1.5
  for(let i=0;i<18;i++){
    const sx=(i*97)%512,sy=(i*61)%512
    ctx.beginPath()
    ctx.moveTo(sx,sy)
    ctx.quadraticCurveTo(sx+45,sy+18,sx+92,sy-12)
    ctx.stroke()
  }
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Fine charcoal woven rug texture for the penthouse lounge & arcade pads
function makeRugTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=256;c.height=256
  const ctx=c.getContext('2d')
  ctx.fillStyle='#242d39'
  ctx.fillRect(0,0,256,256)
  for(let y=0;y<256;y+=4){
    ctx.fillStyle=(y/4)%2===0?'rgba(255,255,255,0.03)':'rgba(0,0,0,0.06)'
    ctx.fillRect(0,y,256,2)
  }
  for(let x=0;x<256;x+=4){
    ctx.fillStyle=(x/4)%2===0?'rgba(255,255,255,0.025)':'rgba(0,0,0,0.04)'
    ctx.fillRect(x,0,2,256)
  }
  ctx.strokeStyle='rgba(92,236,255,0.12)'
  ctx.lineWidth=2
  ctx.strokeRect(10,10,236,236)
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(3,3)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function makeStarkSignTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=1024;c.height=220
  const ctx=c.getContext('2d')
  ctx.clearRect(0,0,1024,220)
  ctx.font='900 148px "JetBrains Mono", monospace'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.shadowColor='#38ecff'
  ctx.shadowBlur=26
  ctx.fillStyle='#e8fbff'
  ctx.fillText('S T A R K',512,116)
  ctx.shadowBlur=0
  ctx.strokeStyle='#5cecff'
  ctx.lineWidth=4
  ctx.strokeText('S T A R K',512,116)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function makeHoloScreenTexture(title,accent='#5cecff'){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=320
  const ctx=c.getContext('2d')
  ctx.fillStyle='#07131e'
  ctx.fillRect(0,0,512,320)
  ctx.strokeStyle=accent;ctx.lineWidth=3
  ctx.strokeRect(8,8,496,304)
  ctx.fillStyle=accent;ctx.font='700 22px monospace'
  ctx.fillText(title,24,42)
  ctx.strokeStyle='rgba(92,236,255,0.34)';ctx.lineWidth=1.5
  for(let y=64;y<295;y+=28){ctx.beginPath();ctx.moveTo(24,y);ctx.lineTo(488,y);ctx.stroke()}
  ctx.beginPath();ctx.arc(365,185,78,0,PI*2);ctx.stroke()
  ctx.beginPath();ctx.arc(365,185,50,0,PI*2);ctx.stroke()
  ctx.fillStyle='rgba(92,236,255,0.62)'
  for(let i=0;i<6;i++){
    const bw=55+((i*47)%145)
    ctx.fillRect(28,84+i*32,bw,14)
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function makeArcadeScreenTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=256;c.height=320
  const ctx=c.getContext('2d')
  ctx.fillStyle='#050d16'
  ctx.fillRect(0,0,256,320)
  ctx.strokeStyle='#38ecff';ctx.lineWidth=4
  ctx.strokeRect(8,8,240,304)
  ctx.fillStyle='#5cecff';ctx.font='700 20px monospace'
  ctx.fillText('STARK TETRIS',44,38)
  const palette=['#38ecff','#ffca4a','#b478ff','#3dff9b','#ff4e50','#ff8a36']
  for(let r=0;r<11;r++){
    for(let col=0;col<8;col++){
      if(r>=6||((r*7+col*13)%9===0)){
        ctx.fillStyle=palette[(r+col)%palette.length]
        ctx.fillRect(28+col*24,62+r*21,21,18)
      }
    }
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function makeChamferedTowerGeometry(w,h,d,chamfer=5.6,uvScaleX=1/16,uvScaleY=1/24){
  const hw=w*.5,hd=d*.5,ch=min(chamfer,hw*.35,hd*.35)
  const pts=[
    [-hw+ch,-hd],[hw-ch,-hd],
    [hw,-hd+ch],[hw,hd-ch],
    [hw-ch,hd],[-hw+ch,hd],
    [-hw,hd-ch],[-hw,-hd+ch]
  ]
  const pos=[],norm=[],uv=[],idx=[]
  let v=0
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i],[x1,z1]=pts[(i+1)%pts.length]
    const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz)
    const nx=dz/len,nz=-dx/len
    const uMax=len*uvScaleX,vMax=h*uvScaleY
    pos.push(x0,0,z0, x1,0,z1, x1,h,z1, x0,h,z0)
    for(let k=0;k<4;k++)norm.push(nx,0,nz)
    uv.push(0,0, uMax,0, uMax,vMax, 0,vMax)
    idx.push(v,v+2,v+1, v,v+3,v+2)
    v+=4
  }
  const topCenter=v
  pos.push(0,h,0);norm.push(0,1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,h,z0);norm.push(0,1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    idx.push(topCenter,v+((i+1)%pts.length),v+i)
  }
  v+=pts.length
  const botCenter=v
  pos.push(0,0,0);norm.push(0,-1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,0,z0);norm.push(0,-1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    idx.push(botCenter,v+i,v+((i+1)%pts.length))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  return geo
}

function buildArchitecturalStarkSign(signTex,frameMat,strutMat,glowBarMat){
  const g=new T.Group()
  g.name='STARK Architectural Sign'
  const backing=new T.Mesh(new T.BoxGeometry(28.0,5.6,.34),frameMat)
  backing.position.set(0,0,-.34)
  g.add(backing)
  for(let x=-12.0;x<=12.0;x+=4.8){
    const post=new T.Mesh(new T.BoxGeometry(.42,5.8,.95),strutMat)
    post.position.set(x,0,-.62)
    g.add(post)
  }
  const face=new T.Mesh(new T.PlaneGeometry(27.2,5.2),new T.MeshBasicMaterial({
    map:signTex,transparent:true,toneMapped:false,depthWrite:false
  }))
  face.position.set(0,0,.04)
  const trimTop=new T.Mesh(new T.BoxGeometry(28.4,.22,.36),glowBarMat)
  trimTop.position.set(0,2.85,0)
  const trimBot=new T.Mesh(new T.BoxGeometry(28.4,.22,.36),glowBarMat)
  trimBot.position.set(0,-2.85,0)
  g.add(face,trimTop,trimBot)
  return g
}

function buildWorkshopSupercar(bodyHex,darkMat,glassMat,headlightMat){
  const car=new T.Group()
  car.name='Stark Workshop Supercar'
  const bodyMat=new T.MeshStandardMaterial({color:bodyHex,metalness:.88,roughness:.18})
  const chassis=new T.Mesh(new T.BoxGeometry(2.15,.58,4.65),bodyMat)
  chassis.position.y=.52
  const cabin=new T.Mesh(new T.BoxGeometry(1.75,.52,2.15),glassMat)
  cabin.position.set(0,.98,-.22)
  const hood=new T.Mesh(new T.BoxGeometry(1.98,.26,1.65),bodyMat)
  hood.position.set(0,.78,1.35);hood.rotation.x=.14
  const wing=new T.Mesh(new T.BoxGeometry(2.05,.08,.36),darkMat)
  wing.position.set(0,1.02,-2.12)
  const lampL=new T.Mesh(new T.BoxGeometry(.42,.10,.08),headlightMat)
  lampL.position.set(-.72,.64,2.32)
  const lampR=lampL.clone();lampR.position.x=.72
  car.add(chassis,cabin,hood,wing,lampL,lampR)
  const wheelGeo=new T.CylinderGeometry(.38,.38,.28,16)
  wheelGeo.rotateZ(PI*.5)
  for(const [wx,wz] of [[-1.06,1.42],[1.06,1.42],[-1.06,-1.42],[1.06,-1.42]]){
    const w=new T.Mesh(wheelGeo,darkMat)
    w.position.set(wx,.38,wz)
    car.add(w)
  }
  return car
}

export function buildStarkTower({
  phX=52,
  phY=188,
  hangarY=146,
  phZ=0,
  statue=null
}={}){
  const tower=new T.Group()
  tower.name='Stark Tower Overhauled 64m Headquarters'
  tower.position.set(phX,0,phZ)
  const structParts=[]

  // Materials
  const diagridTex=makeDiagridFacadeTexture()
  const concreteTex=makeBoardConcreteTexture()
  const floorTex=makeWorkshopFloorTexture()
  const signTex=makeStarkSignTexture()

  const diagridFacadeMat=new T.MeshStandardMaterial({
    map:diagridTex,color:0xd8e6f4,metalness:.78,roughness:.28
  })
  const obsidianFacetMat=new T.MeshStandardMaterial({
    color:0x171f2b,metalness:.88,roughness:.24
  })
  const titaniumDarkMat=new T.MeshStandardMaterial({
    color:0x202a36,metalness:.84,roughness:.30
  })
  const titaniumLightMat=new T.MeshStandardMaterial({
    color:0x8295a8,metalness:.90,roughness:.22
  })
  const louverMat=new T.MeshStandardMaterial({
    color:0x141b24,metalness:.74,roughness:.44
  })
  const concreteWallMat=new T.MeshStandardMaterial({
    map:concreteTex,color:0x9c8e7b,metalness:.08,roughness:.84
  })
  const workshopFloorMat=new T.MeshStandardMaterial({
    map:floorTex,color:0x9aa8b8,metalness:.36,roughness:.46
  })
  const launchDeckMat=new T.MeshStandardMaterial({
    color:0x1c242e,metalness:.62,roughness:.34
  })
  const marbleTex=makeMarbleTileTexture()
  const rugTex=makeRugTexture()
  const marbleLightMat=new T.MeshStandardMaterial({
    map:marbleTex,color:0xe4ebf2,metalness:.14,roughness:.30
  })
  const glassAtriumMat=new T.MeshStandardMaterial({
    color:0x5fb8de,metalness:.35,roughness:.12,transparent:true,opacity:.30,depthWrite:false
  })
  const redToolMat=new T.MeshStandardMaterial({
    color:0xb82224,metalness:.54,roughness:.34
  })
  const hazardYellowMat=new T.MeshStandardMaterial({
    color:0xe0a224,metalness:.38,roughness:.44
  })
  const cyanGlow=new T.MeshBasicMaterial({color:0x38ecff,toneMapped:false})
  const whiteCoreGlow=new T.MeshBasicMaterial({color:0xd8fcff,toneMapped:false})
  const warmGlow=new T.MeshBasicMaterial({color:0xffca7a,toneMapped:false})
  const amberGlow=new T.MeshBasicMaterial({color:0xff8e36,toneMapped:false})

  function addBox(w,h,d,lx,ly,lz,mat,{solid=false,castShadow=false,receiveShadow=true,name}={}){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
    m.position.set(lx,ly,lz)
    m.castShadow=castShadow
    m.receiveShadow=receiveShadow
    if(name)m.name=name
    tower.add(m)
    if(solid){
      structParts.push({
        minX:phX+lx-w*.5,maxX:phX+lx+w*.5,
        minY:ly-h*.5,maxY:ly+h*.5,
        minZ:phZ+lz-d*.5,maxZ:phZ+lz+d*.5
      })
    }
    return m
  }

  function addGlowRibbon(p0,p1,thickness,mat){
    const a=new T.Vector3(...p0),b=new T.Vector3(...p1)
    const len=a.distanceTo(b)
    const m=new T.Mesh(new T.BoxGeometry(thickness,len,thickness),mat)
    m.position.copy(a).add(b).multiplyScalar(.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
    tower.add(m)
    return m
  }

  // =========================================================================
  // 1. WATERFRONT STARK PLAZA & WALK-IN LOBBY BASE (y = 0 -> 14)
  // =========================================================================
  addBox(86,2.4,86,0,0,0,titaniumDarkMat,{name:'Stark Plaza Foundation'})
  addBox(84,.24,84,0,1.12,0,marbleLightMat,{name:'Stark Plaza Deck'})
  for(const sx of [-38,38])addBox(.35,.26,80,sx,1.26,0,cyanGlow)
  for(const sz of [-38,38])addBox(80,.26,.35,0,1.26,sz,cyanGlow)

  // Lobby structural columns & glass enclosure (y = 1.2 -> 14.0)
  addBox(64,1.2,64,0,14.0,0,titaniumDarkMat,{solid:true,name:'Lobby Ceiling Slab'})
  for(const [cx,cz] of [[-29,-29],[29,-29],[-29,29],[29,29],[-29,0],[29,0],[0,-29]]){
    addBox(3.4,12.8,3.4,cx,7.6,cz,obsidianFacetMat,{solid:true})
  }
  addBox(58,12.2,.5,0,7.5,-30.5,glassAtriumMat,{solid:true})
  addBox(.5,12.2,58,-30.5,7.5,0,glassAtriumMat,{solid:true})
  addBox(.5,12.2,58,30.5,7.5,0,glassAtriumMat,{solid:true})
  // Open South lobby entrance framed by illuminated Stark reception arch
  addBox(20,12.2,.5,-20.5,7.5,30.5,glassAtriumMat,{solid:true})
  addBox(20,12.2,.5,20.5,7.5,30.5,glassAtriumMat,{solid:true})
  addBox(22,.55,.9,0,12.6,31.2,cyanGlow)

  // =========================================================================
  // 2. LOWER & MID MONOLITHIC DIAGRID SHAFT (64m x 64m, y = 14 -> 144.8)
  // =========================================================================
  const shaftH=hangarY-15.2
  const lowerShaft=new T.Mesh(makeChamferedTowerGeometry(64,shaftH,64,6.4,1/16,1/22),diagridFacadeMat)
  lowerShaft.position.set(0,14.6,0)
  lowerShaft.castShadow=true;lowerShaft.receiveShadow=true
  lowerShaft.name='Stark Tower 64m Diagrid Shaft'
  tower.add(lowerShaft)
  structParts.push({minX:phX-32,maxX:phX+32,minY:14.6,maxY:hangarY-.6,minZ:phZ-32,maxZ:phZ+32})

  // Sculpted East dark-titanium beveled vertical armor spine (stops cleanly below hangar floor)
  const eastArmorPlate=new T.Mesh(new T.BoxGeometry(10.5,shaftH-1.2,48),obsidianFacetMat)
  eastArmorPlate.position.set(29.5,14.6+(shaftH-1.2)*.5,0)
  eastArmorPlate.castShadow=true
  tower.add(eastArmorPlate)

  // Glowing electric-cyan diagonal architectural trim slashing up the South & North facades
  for(const zs of [1,-1]){
    const fz=zs*32.25
    addGlowRibbon([-28,18,fz],[26,hangarY-4,fz],.52,cyanGlow)
    addGlowRibbon([-24,62,fz],[28,hangarY-26,fz],.34,cyanGlow)
    // Lower diamond exhaust / intake frame accent on South face
    addGlowRibbon([0,46,fz],[12,62,fz],.40,cyanGlow)
    addGlowRibbon([12,62,fz],[0,78,fz],.40,cyanGlow)
    addGlowRibbon([0,78,fz],[-12,62,fz],.40,cyanGlow)
    addGlowRibbon([-12,62,fz],[0,46,fz],.40,cyanGlow)
  }

  // =========================================================================
  // 3. INTEGRATED SPACIOUS HANGAR, WORKSHOP & HALL OF ARMOR (y = 146 -> 167)
  // =========================================================================
  // Floor slab (full 64m x 64m footprint inside tower)
  addBox(64,1.6,64,0,hangarY-.8,0,titaniumDarkMat,{solid:true,name:'Hangar Workshop Floor Slab'})
  addBox(61,.14,61,0,hangarY-.05,0,workshopFloorMat,{name:'Hangar Workshop Deck'})

  // Ceiling slab (y = 166.2 -> 167.8)
  addBox(64,1.8,64,0,hangarY+20.6,0,titaniumDarkMat,{solid:true,name:'Hangar Ceiling Slab'})

  // Solid perimeter walls: North, West, East, and South flanking the OPEN 18m Diamond Launch Portal!
  // North wall (z = -31.2)
  addBox(64,20.4,1.6,0,hangarY+10.2,-31.2,titaniumDarkMat,{solid:true,name:'Hangar North Structural Wall'})
  // West wall (x = -31.2) + slanted board-formed concrete architectural wall (matches workshop idea_2/3/5)
  addBox(1.6,20.4,64,-31.2,hangarY+10.2,0,titaniumDarkMat,{solid:true,name:'Hangar West Structural Wall'})
  const westConcrete=new T.Mesh(new T.BoxGeometry(2.2,21.5,58),concreteWallMat)
  westConcrete.position.set(-29.2,hangarY+10.2,-1.0)
  westConcrete.rotation.z=-.12
  tower.add(westConcrete)
  // East wall (x = +31.2)
  addBox(1.6,20.4,64,31.2,hangarY+10.2,0,titaniumDarkMat,{solid:true,name:'Hangar East Structural Wall'})
  const eastConcrete=new T.Mesh(new T.BoxGeometry(1.8,21.5,58),concreteWallMat)
  eastConcrete.position.set(29.8,hangarY+10.2,-1.0)
  eastConcrete.rotation.z=.09
  tower.add(eastConcrete)

  // South wall (z = +31.2) split cleanly around the OPEN 18m wide Launch / Fly-In Portal (x = -9 .. +9 is 100% OPEN!)
  addBox(23.0,20.4,1.6,-20.5,hangarY+10.2,31.2,titaniumDarkMat,{solid:true,name:'Hangar South-West Portal Wall'})
  addBox(23.0,20.4,1.6,20.5,hangarY+10.2,31.2,titaniumDarkMat,{solid:true,name:'Hangar South-East Portal Wall'})
  // Upper lintel above the 14.5m tall fly-in diamond bay opening (y = hangarY+14.8 -> hangarY+20.4)
  addBox(18.4,5.6,1.8,0,hangarY+17.6,31.2,titaniumDarkMat,{solid:true,name:'Hangar South Portal Header'})

  // Iconic Glowing Cyan Diamond Fly-In Portal Frame on South Facade (z = +32.1)
  const bayTopY=hangarY+15.6,bayMidY=hangarY+7.6,bayBotY=hangarY-.2
  addGlowRibbon([0,bayTopY,32.15],[12.5,bayMidY,32.15],.46,cyanGlow)
  addGlowRibbon([12.5,bayMidY,32.15],[0,bayBotY,32.15],.46,cyanGlow)
  addGlowRibbon([0,bayBotY,32.15],[-12.5,bayMidY,32.15],.46,cyanGlow)
  addGlowRibbon([-12.5,bayMidY,32.15],[0,bayTopY,32.15],.46,cyanGlow)

  // Animated Openable Diamond Blast Doors (part smoothly when player approaches or launches — zero solid collision!)
  const doorGeo=new T.BoxGeometry(9.1,14.6,.55)
  const doorMat=new T.MeshStandardMaterial({color:0x1b2532,metalness:.86,roughness:.28})
  const doorLeft=new T.Mesh(doorGeo,doorMat)
  doorLeft.position.set(-4.6,hangarY+7.4,31.35)
  const doorLeftTrim=new T.Mesh(new T.BoxGeometry(.35,14.2,.66),cyanGlow)
  doorLeftTrim.position.set(4.4,0,0)
  doorLeft.add(doorLeftTrim)
  const doorRight=new T.Mesh(doorGeo,doorMat)
  doorRight.position.set(4.6,hangarY+7.4,31.35)
  const doorRightTrim=new T.Mesh(new T.BoxGeometry(.35,14.2,.66),cyanGlow)
  doorRightTrim.position.set(-4.4,0,0)
  doorRight.add(doorRightTrim)
  tower.add(doorLeft,doorRight)

  const bayDoors={
    left:doorLeft,
    right:doorRight,
    openAmount:0,
    forceOpen:false
  }

  // Clerestory skylights & industrial tungsten pendant lamps along workshop ceiling
  for(let lz=-22;lz<=22;lz+=11){
    for(const lx of [-18,18]){
      addBox(.16,3.4,.16,lx,hangarY+18.2,lz,titaniumDarkMat)
      const shade=new T.Mesh(new T.ConeGeometry(1.15,.65,12),titaniumDarkMat)
      shade.position.set(lx,hangarY+16.4,lz)
      const bulb=new T.Mesh(new T.SphereGeometry(.28,10,8),warmGlow)
      bulb.position.set(lx,hangarY+16.05,lz)
      tower.add(shade,bulb)
    }
    // Overhead illuminated launch gantry ribs
    addBox(16.0,.42,.65,0,hangarY+16.8,lz,titaniumLightMat)
    addBox(14.0,.14,.18,0,hangarY+16.52,lz,cyanGlow)
  }

  // --- CENTRAL PHYSICAL LAUNCH RUNWAY (z = -18 -> +31.6, straight out the South Diamond Bay!) ---
  addBox(11.4,.18,49.6,0,hangarY+.08,6.8,launchDeckMat,{name:'Physical Launch Runway Deck'})
  for(const sx of [-5.85,5.85]){
    addBox(.28,.22,49.6,sx,hangarY+.18,6.8,cyanGlow)
    addBox(.65,.10,49.6,sx+Math.sign(sx)*.55,hangarY+.06,6.8,hazardYellowMat)
  }

  // Sequential Illuminated Launch Chevrons (animated wave during real physical catapult launch!)
  const runwayChevrons=[]
  for(let i=0;i<11;i++){
    const cz=-12.0+i*4.2
    const cMat=new T.MeshBasicMaterial({color:0x2ad6ff,transparent:true,opacity:0.55,toneMapped:false})
    const leftWing=new T.Mesh(new T.BoxGeometry(2.6,.08,.34),cMat)
    leftWing.position.set(-1.1,hangarY+.19,cz);leftWing.rotation.y=-.46
    const rightWing=new T.Mesh(new T.BoxGeometry(2.6,.08,.34),cMat)
    rightWing.position.set(1.1,hangarY+.19,cz);rightWing.rotation.y=.46
    tower.add(leftWing,rightWing)
    runwayChevrons.push({mat:cMat,z:cz,idx:i})
  }

  // --- CENTRAL ILLUMINATED CIRCULAR STARK TURNTABLE DAIS & DUM-E ARM (z = -21.5) ---
  const turntable=new T.Group()
  turntable.name='Stark Circular Workshop Turntable'
  turntable.position.set(0,hangarY,-21.5)
  const ttBase=new T.Mesh(new T.CylinderGeometry(5.8,6.2,.24,36),titaniumDarkMat)
  ttBase.position.y=.12
  const ttRingOuter=new T.Mesh(new T.TorusGeometry(5.6,.12,10,40),cyanGlow)
  ttRingOuter.rotation.x=PI*.5;ttRingOuter.position.y=.25
  const ttRingInner=new T.Mesh(new T.TorusGeometry(3.4,.07,8,32),whiteCoreGlow)
  ttRingInner.rotation.x=PI*.5;ttRingInner.position.y=.25
  turntable.add(ttBase,ttRingOuter,ttRingInner)
  tower.add(turntable)

  // Dum-E Robotic Assistant Arm beside turntable
  const dume=new T.Group()
  dume.name='Dum-E Workshop Robotic Arm'
  dume.position.set(-7.6,hangarY,-19.8)
  const dBase=new T.Mesh(new T.CylinderGeometry(.68,.84,.48,16),titaniumDarkMat)
  dBase.position.y=.24
  const dMast=new T.Mesh(new T.CylinderGeometry(.16,.22,1.9,12),titaniumLightMat)
  dMast.position.y=1.28
  const dBoom=new T.Group()
  dBoom.position.y=2.15
  const dArm=new T.Mesh(new T.BoxGeometry(.22,.22,1.85),hazardYellowMat)
  dArm.position.set(0,.28,.72);dArm.rotation.x=-.26
  const dClaw=new T.Mesh(new T.BoxGeometry(.42,.18,.32),titaniumLightMat)
  dClaw.position.set(0,.52,1.58)
  dBoom.add(dArm,dClaw)
  dume.add(dBase,dMast,dBoom)
  tower.add(dume)

  // --- WEST WORKSHOP ZONE: CURVED BRUSHED-STEEL SUIT FORGE HOLO-DESK & RED TOOL CHESTS ---
  const forgeDesk=new T.Group()
  forgeDesk.name='Workshop Suit Forge Holo-Desk'
  forgeDesk.position.set(-16.8,hangarY,-4.5)
  const deskSlab=new T.Mesh(new T.BoxGeometry(3.2,1.05,8.6),titaniumDarkMat)
  deskSlab.position.y=.52
  const deskTop=new T.Mesh(new T.BoxGeometry(3.4,.12,8.8),titaniumLightMat)
  deskTop.position.y=1.08
  const holoMat=new T.MeshBasicMaterial({
    map:makeHoloScreenTexture('SUIT FORGE // MOTHERBOARD','#5cecff'),
    transparent:true,opacity:.92,side:T.DoubleSide,toneMapped:false
  })
  const holoScreen=new T.Mesh(new T.PlaneGeometry(4.2,2.4),holoMat)
  holoScreen.position.set(.4,2.65,0);holoScreen.rotation.y=PI*.5
  const holoRing=new T.Mesh(new T.TorusGeometry(1.1,.05,8,28),cyanGlow)
  holoRing.rotation.x=PI*.5;holoRing.position.set(0,1.26,0)
  forgeDesk.add(deskSlab,deskTop,holoScreen,holoRing)
  tower.add(forgeDesk)

  // Industrial Red Stark Tool Chests & CNC Workbenches along West concrete wall
  for(const tz of [-16.0,-11.5,6.5,12.5,18.5]){
    addBox(1.8,1.55,3.2,-24.6,hangarY+.78,tz,redToolMat,{name:'Stark Red Tool Chest'})
    addBox(1.9,.12,3.3,-24.6,hangarY+1.60,tz,titaniumLightMat)
  }
  for(const [bx,bz] of [[-14.5,10.5],[-21.0,2.2]]){
    addBox(2.8,.12,1.3,bx,hangarY+.95,bz,titaniumLightMat)
    addBox(2.6,.55,1.1,bx,hangarY+.42,bz,hazardYellowMat)
  }

  // --- EAST WORKSHOP ZONE: BACKLIT 7-BAY HALL OF ARMOR + 2 PARKED SUPERCARS ---
  const hallBackX=25.8
  addBox(3.8,6.6,34.0,hallBackX+1.4,hangarY+3.3,-1.0,titaniumDarkMat,{name:'Hall of Armor Recessed Housing'})
  addBox(4.2,.52,34.6,hallBackX+1.2,hangarY+6.6,-1.0,titaniumLightMat)
  addBox(4.2,.32,34.6,hallBackX+1.2,hangarY+.16,-1.0,titaniumLightMat)

  const towerHangarPods=[]
  const hallSuitIds=[0,27,30,31,33,34,35]
  for(let i=0;i<hallSuitIds.length;i++){
    const pz=-14.4+i*4.8
    const plinth=new T.Mesh(new T.CylinderGeometry(1.38,1.56,.22,20),titaniumDarkMat)
    plinth.position.set(hallBackX-.2,hangarY+.24,pz)
    const ring=new T.Mesh(new T.TorusGeometry(1.30,.06,8,24),cyanGlow)
    ring.rotation.x=PI/2;ring.position.set(hallBackX-.2,hangarY+.36,pz)
    addBox(.16,5.8,.18,hallBackX+1.05,hangarY+3.3,pz-2.25,whiteCoreGlow)
    if(i===hallSuitIds.length-1)addBox(.16,5.8,.18,hallBackX+1.05,hangarY+3.3,pz+2.25,whiteCoreGlow)
    const mount=new T.Group()
    mount.position.set(hallBackX-.2,hangarY+.35,pz)
    mount.rotation.y=-PI/2 // Face inward (-X) toward the workshop & turntable
    tower.add(plinth,ring,mount)
    towerHangarPods.push({mount,suitIdx:hallSuitIds[i],populated:false})
  }

  // Two sleek supercars parked in the South-East Workshop Bay
  const carA=buildWorkshopSupercar(0x181e28,titaniumDarkMat,glassAtriumMat,cyanGlow)
  carA.position.set(17.0,hangarY,17.5);carA.rotation.y=-PI*.22
  const carB=buildWorkshopSupercar(0x9a1d22,titaniumDarkMat,glassAtriumMat,warmGlow)
  carB.position.set(17.2,hangarY,24.2);carB.rotation.y=-PI*.30
  tower.add(carA,carB)

  function populateHangarArmors(getStatue){
    if(typeof getStatue!=='function')return 0
    let count=0
    for(const pod of towerHangarPods){
      if(pod.populated)continue
      const st=getStatue(pod.suitIdx)
      if(!st)continue
      const holder=new T.Group()
      holder.rotation.y=PI
      holder.add(st)
      pod.mount.add(holder)
      pod.populated=true
      count++
    }
    return count
  }
  if(typeof statue==='function')populateHangarArmors(statue)

  // --- GLASS ELEVATOR SHAFT (North-West Corner connecting Lobby, B1, Hangar, Penthouse) ---
  const elevX=-22.5,elevZ=-24.0
  addBox(4.8,phY+14,.35,elevX,phY*.5+6,elevZ-2.3,glassAtriumMat)
  addBox(.35,phY+14,4.8,elevX-2.3,phY*.5+6,elevZ,glassAtriumMat)
  addBox(.35,phY+14,4.8,elevX+2.3,phY*.5+6,elevZ,glassAtriumMat)
  addBox(.28,phY+14,.28,elevX+2.2,phY*.5+6,elevZ+2.2,cyanGlow)
  const elevCar=new T.Mesh(new T.BoxGeometry(4.0,3.2,4.0),glassAtriumMat)
  elevCar.position.set(elevX,hangarY+1.6,elevZ)
  tower.add(elevCar)

  // =========================================================================
  // 4. UPPER TRANSITION SHAFT (y = 167 -> 187.4) WITH ANGULAR DARK FACET
  // =========================================================================
  const tier3=new T.Mesh(makeChamferedTowerGeometry(56,20.4,56,5.8,1/16,1/22),diagridFacadeMat)
  tier3.position.set(0,167.0,0)
  tier3.castShadow=true;tier3.receiveShadow=true
  tier3.name='Stark Tower Upper Transition'
  tower.add(tier3)
  structParts.push({minX:phX-28,maxX:phX+28,minY:167.0,maxY:187.4,minZ:phZ-28,maxZ:phZ+28})

  // East dark obsidian architectural shoulder facet (stops cleanly below penthouse slab at phY - 1.6)
  const shoulderWedge=new T.Mesh(new T.BoxGeometry(10.0,18.6,50.0),obsidianFacetMat)
  shoulderWedge.position.set(26.5,176.2,0)
  shoulderWedge.rotation.z=.09
  tower.add(shoulderWedge)

  // =========================================================================
  // 5. STARK PENTHOUSE ATRIUM, BALCONY & MONOLITHIC CANTILEVERED CROWN
  // =========================================================================
  // Structural slab stops cleanly at phY - 0.16; honed marble penthouse floor occupies phY - 0.16 -> phY (ZERO overlap!)
  const phSlab=new T.Mesh(makeChamferedTowerGeometry(60.0,1.44,50.0,5.6,1/12,1/4),titaniumDarkMat)
  phSlab.position.set(0,phY-1.6,0)
  phSlab.castShadow=true;phSlab.receiveShadow=true
  tower.add(phSlab)
  structParts.push({minX:phX-30.0,maxX:phX+30.0,minY:phY-1.6,maxY:phY,minZ:phZ-25.0,maxZ:phZ+25.0})

  const phFloor=new T.Mesh(makeChamferedTowerGeometry(58.0,.16,48.0,5.2,1/8,1/8),marbleLightMat)
  phFloor.position.set(0,phY-.16,0)
  phFloor.receiveShadow=true
  phFloor.name='Penthouse Honed Marble Floor'
  tower.add(phFloor)

  // Cantilevered South Penthouse Launch Balcony starts cleanly outside marble edge (z = 24.0 -> 33.8)
  addBox(18.0,1.2,9.8,0,phY-.60,28.9,launchDeckMat,{solid:true,castShadow:true,name:'Penthouse Launch Runway'})
  structParts.push({minX:phX-9.0,maxX:phX+9.0,minY:phY-1.2,maxY:phY,minZ:phZ+12.0,maxZ:phZ+24.0})
  // Threshold transition plate between penthouse marble and launch runway
  addBox(18.2,.06,.75,0,phY+.03,24.0,titaniumLightMat,{name:'Penthouse Balcony Threshold'})
  for(const sx of [-7.0,7.0]){
    addBox(.32,.10,9.4,sx+Math.sign(sx)*1.7,phY+.06,28.9,cyanGlow)
    addBox(.14,1.3,9.2,sx+Math.sign(sx)*1.95,phY+.68,28.9,glassAtriumMat)
  }

  // =========================================================================
  // 5B. STARK PENTHOUSE INTERACTIVE FURNITURE, ARCADE, LOUNGE, BAR & DECOR
  // =========================================================================
  const leatherDarkMat=new T.MeshStandardMaterial({color:0x1b212a,metalness:.14,roughness:.68})
  const fabricRugMat=new T.MeshStandardMaterial({
    map:rugTex,color:0xffffff,metalness:.04,roughness:.92,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4
  })
  const walnutMat=new T.MeshStandardMaterial({color:0x4a2f1d,metalness:.12,roughness:.58})
  const brassMat=new T.MeshStandardMaterial({color:0xc9a04e,metalness:.86,roughness:.24})
  const plantLeafMat=new T.MeshStandardMaterial({color:0x255c3c,metalness:.05,roughness:.78})
  const smokedGlassMat=new T.MeshStandardMaterial({color:0x26394a,metalness:.45,roughness:.12,transparent:true,opacity:.50,depthWrite:false})
  const phMoodMat=new T.MeshBasicMaterial({color:0x38ecff,toneMapped:false})

  // --- 1. CENTER HOLOGRAPHIC MANHATTAN COMMAND TABLE (0, phY, -4.0) ---
  const phHoloBase=new T.Mesh(new T.CylinderGeometry(2.35,2.75,.95,28),titaniumDarkMat)
  phHoloBase.position.set(0,phY+.48,-4.0)
  const phHoloRim=new T.Mesh(new T.CylinderGeometry(2.45,2.45,.12,28),titaniumLightMat)
  phHoloRim.position.set(0,phY+.98,-4.0)
  const phHoloRing=new T.Mesh(new T.TorusGeometry(2.25,.08,8,32),phMoodMat)
  phHoloRing.rotation.x=PI*.5;phHoloRing.position.set(0,phY+1.08,-4.0)
  const phHoloCity=new T.Group()
  phHoloCity.name='Penthouse Holographic City Model'
  phHoloCity.position.set(0,phY+1.16,-4.0)
  const holoCityMat=new T.MeshBasicMaterial({color:0x5cecff,transparent:true,opacity:.52,wireframe:false,toneMapped:false})
  for(const [bx,bz,bh,bw] of [[0,0,1.45,.34],[-.7,-.4,.85,.28],[.65,-.35,1.05,.26],[-.45,.6,.72,.30],[.55,.55,.92,.25],[0,-.85,.65,.32],[-1.05,.15,.55,.26],[1.05,-.05,.62,.24]]){
    const b=new T.Mesh(new T.BoxGeometry(bw,bh,bw),holoCityMat)
    b.position.set(bx,bh*.5,bz)
    phHoloCity.add(b)
  }
  const phHoloOrbit=new T.Mesh(new T.TorusGeometry(1.45,.03,8,32),phMoodMat)
  phHoloOrbit.rotation.x=PI*.42;phHoloOrbit.position.y=.95
  phHoloCity.add(phHoloOrbit)
  tower.add(phHoloBase,phHoloRim,phHoloRing,phHoloCity)

  // --- 2. STARK ARCADE CABINET & HOLO-GAMING CORNER (-14.8, phY, -10.5) ---
  const arcadeCabinet=new T.Group()
  arcadeCabinet.name='Stark Penthouse Arcade Cabinet'
  arcadeCabinet.position.set(-14.8,phY,-10.5)
  arcadeCabinet.rotation.y=PI*.26
  // Thick raised pad (top = 0.09) completely clears marble floor to prevent distant depth z-fighting
  const arcMat=new T.Mesh(new T.BoxGeometry(2.6,.08,2.9),fabricRugMat)
  arcMat.position.set(0,.05,.45)
  const arcBody=new T.Mesh(new T.BoxGeometry(1.45,2.40,1.15),obsidianFacetMat)
  arcBody.position.set(0,1.29,0)
  const arcMarquee=new T.Mesh(new T.BoxGeometry(1.42,.36,.52),phMoodMat)
  arcMarquee.position.set(0,2.35,.38)
  const arcDeck=new T.Mesh(new T.BoxGeometry(1.46,.16,.78),titaniumLightMat)
  arcDeck.position.set(0,1.12,.60);arcDeck.rotation.x=.18
  const arcStickBase=new T.Mesh(new T.CylinderGeometry(.07,.09,.06,12),titaniumDarkMat)
  arcStickBase.position.set(-.34,1.23,.66)
  const arcStick=new T.Mesh(new T.CylinderGeometry(.02,.02,.16,8),titaniumLightMat)
  arcStick.position.set(-.34,1.31,.66)
  const arcKnob=new T.Mesh(new T.SphereGeometry(.055,10,8),amberGlow)
  arcKnob.position.set(-.34,1.40,.66)
  const arcBtnA=new T.Mesh(new T.CylinderGeometry(.045,.045,.04,10),cyanGlow)
  arcBtnA.position.set(.14,1.22,.66)
  const arcBtnB=new T.Mesh(new T.CylinderGeometry(.045,.045,.04,10),warmGlow)
  arcBtnB.position.set(.32,1.22,.62)
  const arcScreen=new T.Mesh(new T.PlaneGeometry(1.12,1.14),new T.MeshBasicMaterial({
    map:makeArcadeScreenTexture(),toneMapped:false
  }))
  arcScreen.position.set(0,1.74,.68);arcScreen.rotation.x=-.12
  for(const sx of [-.755,.755]){
    const trim=new T.Mesh(new T.BoxGeometry(.05,2.32,.08),phMoodMat)
    trim.position.set(sx,1.28,.56)
    arcadeCabinet.add(trim)
  }
  const arcStoolPed=new T.Mesh(new T.CylinderGeometry(.07,.28,.64,12),titaniumLightMat)
  arcStoolPed.position.set(0,.41,1.48)
  const arcStoolSeat=new T.Mesh(new T.CylinderGeometry(.34,.32,.11,16),leatherDarkMat)
  arcStoolSeat.position.set(0,.77,1.48)
  arcadeCabinet.add(arcMat,arcBody,arcMarquee,arcDeck,arcStickBase,arcStick,arcKnob,arcBtnA,arcBtnB,arcScreen,arcStoolPed,arcStoolSeat)
  tower.add(arcadeCabinet)

  // --- 3. LUXURY SECTIONAL LOUNGE SOFA, RUG & EMBER COFFEE TABLE (-14.0, phY, 2.0) ---
  const loungeGroup=new T.Group()
  loungeGroup.name='Stark Penthouse Luxury Lounge Sofa'
  loungeGroup.position.set(-14.0,phY,2.0)
  // Raised architectural carpet plinth (0.01 -> 0.11m) eliminates all 24-bit depth z-fighting at 193m altitude
  const loungeRug=new T.Mesh(new T.BoxGeometry(9.6,.10,8.2),fabricRugMat)
  loungeRug.position.set(1.2,.06,0)
  const rugTrim=new T.Mesh(new T.BoxGeometry(9.8,.07,.10),phMoodMat)
  rugTrim.position.set(1.2,.045,4.16)
  const rugTrimN=rugTrim.clone();rugTrimN.position.z=-4.16
  // Main L-Sectional Sofa with non-overlapping L-junction resting cleanly atop rug (y = 0.11)
  const sofaBaseW=new T.Mesh(new T.BoxGeometry(1.55,.46,6.4),leatherDarkMat)
  sofaBaseW.position.set(-2.3,.34,0)
  const sofaBackW=new T.Mesh(new T.BoxGeometry(.42,.92,6.46),leatherDarkMat)
  sofaBackW.position.set(-2.88,.84,0)
  const sofaBaseN=new T.Mesh(new T.BoxGeometry(3.25,.46,1.55),leatherDarkMat)
  sofaBaseN.position.set(.10,.34,-2.42)
  const sofaBackN=new T.Mesh(new T.BoxGeometry(3.29,.92,.42),leatherDarkMat)
  sofaBackN.position.set(.10,.84,-3.0)
  const sofaArmS=new T.Mesh(new T.BoxGeometry(1.55,.68,.38),leatherDarkMat)
  sofaArmS.position.set(-2.3,.54,3.42)
  const sofaArmE=new T.Mesh(new T.BoxGeometry(.38,.68,1.55),leatherDarkMat)
  sofaArmE.position.set(1.94,.54,-2.42)
  for(const pz of [-1.6,0,1.6]){
    const pillow=new T.Mesh(new T.BoxGeometry(.26,.42,.58),pz===0?brassMat:titaniumLightMat)
    pillow.position.set(-2.50,.80,pz);pillow.rotation.z=-.24
    loungeGroup.add(pillow)
  }
  // Low Glass & Titanium Ember Hearth Coffee Table (zero overlap between base, ember bar, and smoked glass)
  const cTableBase=new T.Mesh(new T.BoxGeometry(2.6,.34,3.6),titaniumDarkMat)
  cTableBase.position.set(1.1,.28,.55)
  const cTableEmber=new T.Mesh(new T.BoxGeometry(.28,.04,2.4),amberGlow)
  cTableEmber.position.set(1.1,.475,.55)
  const cTableGlass=new T.Mesh(new T.BoxGeometry(2.9,.06,3.9),smokedGlassMat)
  cTableGlass.position.set(1.1,.54,.55)
  loungeGroup.add(loungeRug,rugTrim,rugTrimN,sofaBaseW,sofaBackW,sofaBaseN,sofaBackN,sofaArmS,sofaArmE,cTableBase,cTableEmber,cTableGlass)
  tower.add(loungeGroup)

  // --- 4. UPGRADED ILLUMINATED STARK WET BAR, BOTTLE WALL & BARSTOOLS (13.5, phY, -5.5) ---
  const barGroup=new T.Group()
  barGroup.name='Stark Penthouse Illuminated Wet Bar'
  barGroup.position.set(13.5,phY,-5.5)
  const barCounter=new T.Mesh(new T.BoxGeometry(2.0,1.12,7.6),titaniumDarkMat)
  barCounter.position.set(0,.56,0)
  const barTop=new T.Mesh(new T.BoxGeometry(2.28,.12,7.85),marbleLightMat)
  barTop.position.set(0,1.18,0)
  const barGlow=new T.Mesh(new T.BoxGeometry(.08,.10,7.5),phMoodMat)
  barGlow.position.set(-1.06,1.04,0)
  const barReturn=new T.Mesh(new T.BoxGeometry(2.4,1.12,1.65),titaniumDarkMat)
  barReturn.position.set(2.22,.56,-3.0)
  const barReturnTop=new T.Mesh(new T.BoxGeometry(2.46,.12,1.85),marbleLightMat)
  barReturnTop.position.set(2.38,1.18,-3.0)
  barGroup.add(barCounter,barTop,barGlow,barReturn,barReturnTop)
  // 4 Swivel Chrome Barstools on West side of bar
  for(const sz of [-2.4,-.8,.8,2.4]){
    const stem=new T.Mesh(new T.CylinderGeometry(.06,.26,.76,12),titaniumLightMat)
    stem.position.set(-1.68,.38,sz)
    const seat=new T.Mesh(new T.CylinderGeometry(.34,.32,.12,16),leatherDarkMat)
    seat.position.set(-1.68,.80,sz)
    const back=new T.Mesh(new T.BoxGeometry(.08,.26,.46),titaniumLightMat)
    back.position.set(-1.98,.96,sz)
    barGroup.add(stem,seat,back)
  }
  // Backlit Bottle Wall & Espresso Machine behind bar (East, crisp separation)
  const bottleWall=new T.Mesh(new T.BoxGeometry(.9,3.8,6.8),walnutMat)
  bottleWall.position.set(3.45,1.9,0)
  const bottleBacklight=new T.Mesh(new T.BoxGeometry(.04,2.6,6.1),warmGlow)
  bottleBacklight.position.set(2.94,2.1,0)
  barGroup.add(bottleWall,bottleBacklight)
  for(const sy of [1.45,2.2,2.95]){
    const shelf=new T.Mesh(new T.BoxGeometry(.56,.06,6.0),titaniumLightMat)
    shelf.position.set(2.60,sy,0)
    barGroup.add(shelf)
    for(let b=-2.4;b<=2.4;b+=.68){
      const bottle=new T.Mesh(new T.CylinderGeometry(.08,.10,.42,8),b%1.36===0?amberGlow:smokedGlassMat)
      bottle.position.set(2.58,sy+.24,b)
      barGroup.add(bottle)
    }
  }
  // Cocktail Glasses & Espresso Maker on bar top
  const espresso=new T.Mesh(new T.BoxGeometry(.55,.58,.65),titaniumLightMat)
  espresso.position.set(.2,1.53,-2.6)
  barGroup.add(espresso)
  for(const gz of [-1.0,.6,1.9]){
    const glass=new T.Mesh(new T.CylinderGeometry(.08,.06,.22,10),cyanGlow)
    glass.position.set(-.35,1.35,gz)
    barGroup.add(glass)
  }
  tower.add(barGroup)

  // --- 5. HI-FI VINYL JUKEBOX & TWIN SPEAKER TOWERS (14.5, phY, 7.5) ---
  const jukeboxGroup=new T.Group()
  jukeboxGroup.name='Stark Penthouse Vinyl Jukebox & Hi-Fi'
  jukeboxGroup.position.set(14.5,phY,7.5)
  jukeboxGroup.rotation.y=-PI*.24
  const jbConsole=new T.Mesh(new T.BoxGeometry(3.2,1.05,1.25),walnutMat)
  jbConsole.position.set(0,.525,0)
  const jbTop=new T.Mesh(new T.BoxGeometry(3.3,.08,1.32),titaniumLightMat)
  jbTop.position.set(0,1.09,0)
  const penthouseVinyl=new T.Group()
  penthouseVinyl.position.set(-.45,1.15,0)
  const vinylDisc=new T.Mesh(new T.CylinderGeometry(.42,.42,.03,24),obsidianFacetMat)
  const vinylLabel=new T.Mesh(new T.CylinderGeometry(.15,.15,.025,16),phMoodMat)
  vinylLabel.position.y=.028
  const vinylStripe=new T.Mesh(new T.BoxGeometry(.34,.016,.04),whiteCoreGlow)
  vinylStripe.position.set(.16,.044,0)
  penthouseVinyl.add(vinylDisc,vinylLabel,vinylStripe)
  const jbEqBar=new T.Mesh(new T.BoxGeometry(1.1,.28,.08),phMoodMat)
  jbEqBar.position.set(.85,1.28,-.22)
  jukeboxGroup.add(jbConsole,jbTop,penthouseVinyl,jbEqBar)
  for(const sx of [-2.25,2.25]){
    const spk=new T.Mesh(new T.BoxGeometry(.78,2.35,.82),obsidianFacetMat)
    spk.position.set(sx,1.18,0)
    const woof1=new T.Mesh(new T.TorusGeometry(.24,.04,8,20),phMoodMat)
    woof1.position.set(sx,.82,.45)
    const woof2=new T.Mesh(new T.TorusGeometry(.18,.035,8,20),phMoodMat)
    woof2.position.set(sx,1.58,.45)
    jukeboxGroup.add(spk,woof1,woof2)
  }
  tower.add(jukeboxGroup)

  // --- 6. PANORAMIC SKYLINE OBSERVATORY TELESCOPE (-16.5, phY, 13.5) ---
  const scopeGroup=new T.Group()
  scopeGroup.name='Stark Penthouse Skyline Telescope'
  scopeGroup.position.set(-16.5,phY,13.5)
  scopeGroup.rotation.y=-PI*.18
  for(let i=0;i<3;i++){
    const ang=(i/3)*PI*2
    const leg=new T.Mesh(new T.CylinderGeometry(.045,.055,1.52,8),titaniumLightMat)
    leg.position.set(cos(ang)*.34,.70,sin(ang)*.34)
    leg.rotation.z=cos(ang)*.30
    leg.rotation.x=-sin(ang)*.30
    scopeGroup.add(leg)
  }
  const scopeMount=new T.Mesh(new T.CylinderGeometry(.16,.20,.26,12),titaniumDarkMat)
  scopeMount.position.set(0,1.42,0)
  const scopeBarrel=new T.Mesh(new T.CylinderGeometry(.14,.10,1.95,16),brassMat)
  scopeBarrel.position.set(0,1.68,.18)
  scopeBarrel.rotation.x=PI*.44
  const scopeLens=new T.Mesh(new T.CylinderGeometry(.13,.13,.06,16),cyanGlow)
  scopeLens.position.set(0,1.88,1.12)
  scopeLens.rotation.x=PI*.44
  scopeGroup.add(scopeMount,scopeBarrel,scopeLens)
  tower.add(scopeGroup)

  // --- 7. NORTH GLASS WEATHER & SKY COMMAND CONSOLE (0, phY, -17.5) ---
  const skyWallGroup=new T.Group()
  skyWallGroup.name='Stark Penthouse Sky & Weather Console'
  skyWallGroup.position.set(0,phY,-17.5)
  const skyDesk=new T.Mesh(new T.BoxGeometry(6.8,1.02,1.25),titaniumDarkMat)
  skyDesk.position.set(0,.51,0)
  const skyDeskTop=new T.Mesh(new T.BoxGeometry(7.0,.09,1.35),titaniumLightMat)
  skyDeskTop.position.set(0,1.05,0)
  const skyHoloTex=makeHoloScreenTexture('MANHATTAN SKYLINE // WEATHER & TIME','#5cecff')
  const skyHoloMat=new T.MeshBasicMaterial({map:skyHoloTex,transparent:true,opacity:.88,side:T.DoubleSide,toneMapped:false})
  const skyScrC=new T.Mesh(new T.PlaneGeometry(3.2,1.75),skyHoloMat)
  skyScrC.position.set(0,2.25,-.12)
  const skyScrL=new T.Mesh(new T.PlaneGeometry(1.9,1.45),skyHoloMat)
  skyScrL.position.set(-2.55,2.15,.22);skyScrL.rotation.y=.32
  const skyScrR=new T.Mesh(new T.PlaneGeometry(1.9,1.45),skyHoloMat)
  skyScrR.position.set(2.55,2.15,.22);skyScrR.rotation.y=-.32
  skyWallGroup.add(skyDesk,skyDeskTop,skyScrC,skyScrL,skyScrR)
  tower.add(skyWallGroup)

  // --- 8. EXECUTIVE COMMAND DESK (-9.6, phY, 9.8) & ARCHITECTURAL PENDANTS / PLANTERS ---
  const cmdDesk=new T.Group()
  cmdDesk.name='Stark Penthouse Command Desk'
  cmdDesk.position.set(-9.6,phY,9.8)
  const cmdSlab=new T.Mesh(new T.BoxGeometry(4.2,1.0,1.55),titaniumDarkMat)
  cmdSlab.position.y=.50
  const cmdTop=new T.Mesh(new T.BoxGeometry(4.4,.10,1.7),titaniumLightMat)
  cmdTop.position.y=1.04
  const cmdHolo=new T.Mesh(new T.PlaneGeometry(2.4,1.2),holoMat)
  cmdHolo.position.set(0,1.88,.1)
  cmdDesk.add(cmdSlab,cmdTop,cmdHolo)
  tower.add(cmdDesk)

  // Sculptural Architectural Planters & Warm Penthouse Pendant Lights
  for(const [px,pz] of [[-22.5,-17.5],[22.5,-17.5],[22.5,14.5],[-22.5,14.5]]){
    const pot=new T.Mesh(new T.BoxGeometry(1.6,1.05,1.6),titaniumDarkMat)
    pot.position.set(px,phY+.52,pz)
    const bush=new T.Mesh(new T.DodecahedronGeometry(1.05,1),plantLeafMat)
    bush.position.set(px,phY+1.62,pz)
    tower.add(pot,bush)
  }
  for(const [lx,lz] of [[-12,-6],[0,-4],[12,-6],[-10,6],[10,6],[0,10]]){
    const rod=new T.Mesh(new T.CylinderGeometry(.04,.04,2.8,6),titaniumDarkMat)
    rod.position.set(lx,phY+10.8,lz)
    const ring=new T.Mesh(new T.TorusGeometry(.95,.07,8,20),warmGlow)
    ring.rotation.x=PI*.5;ring.position.set(lx,phY+9.35,lz)
    tower.add(rod,ring)
  }

  const PENTHOUSE_MOODS=[
    {id:'cyan',label:'STARK CYAN',hex:0x38ecff},
    {id:'amber',label:'MALIBU SUNSET AMBER',hex:0xffa63d},
    {id:'violet',label:'MIDNIGHT SYNTH VIOLET',hex:0xb875ff},
    {id:'emerald',label:'CHRONO EMERALD',hex:0x3cff9d}
  ]
  let penthouseMoodIdx=0
  function setPenthouseMood(idx){
    penthouseMoodIdx=((idx%PENTHOUSE_MOODS.length)+PENTHOUSE_MOODS.length)%PENTHOUSE_MOODS.length
    const m=PENTHOUSE_MOODS[penthouseMoodIdx]
    phMoodMat.color.setHex(m.hex)
    return m
  }

  // Panoramic Penthouse Glass Curtain Walls (non-overlapping corner seams)
  addBox(51.4,12.2,.48,0,phY+6.1,-21.2,glassAtriumMat,{solid:true,name:'Penthouse North Glass'})
  addBox(.48,12.2,42.0,-26.0,phY+6.1,0,glassAtriumMat,{solid:true,name:'Penthouse West Glass'})
  addBox(.48,12.2,42.0,26.0,phY+6.1,0,glassAtriumMat,{solid:true,name:'Penthouse East Glass'})

  // Penthouse Roof Overhang + Notched Glowing Collar
  const phRoof=new T.Mesh(makeChamferedTowerGeometry(56.0,2.0,46.0,5.4,1/12,1/4),titaniumDarkMat)
  phRoof.position.set(0,phY+12.2,0)
  phRoof.castShadow=true;phRoof.receiveShadow=true
  tower.add(phRoof)
  structParts.push({minX:phX-28.0,maxX:phX+28.0,minY:phY+12.2,maxY:phY+14.2,minZ:phZ-23.0,maxZ:phZ+23.0})
  for(const zs of [1,-1])addBox(50.0,.36,.42,0,phY+13.8,zs*23.1,cyanGlow)

  // Recessed Neck Collar (y = 202 -> 212)
  const neckMesh=new T.Mesh(makeChamferedTowerGeometry(48.0,10.0,42.0,4.8,1/14,1/6),louverMat)
  neckMesh.position.set(0,phY+14.2,-2.0)
  tower.add(neckMesh)
  structParts.push({minX:phX-24,maxX:phX+24,minY:phY+14.2,maxY:phY+24.2,minZ:phZ-23,maxZ:phZ+19})

  // Signature Cantilevered Angular Monolith Crown Head (y = 212 -> 286)
  const crownGeo=makeChamferedTowerGeometry(56.0,74.0,46.0,5.8,1/14,1/20)
  const crownMesh=new T.Mesh(crownGeo,diagridFacadeMat)
  crownMesh.position.set(0,phY+24.0,-2.0)
  crownMesh.castShadow=true;crownMesh.receiveShadow=true
  crownMesh.name='Stark Cantilevered Crown'
  tower.add(crownMesh)
  structParts.push({minX:phX-28,maxX:phX+28,minY:phY+24,maxY:phY+98,minZ:phZ-25,maxZ:phZ+21})

  // Sculptural Dark Obsidian Diagonal Fin Slice on East Crown Face + Glowing Cyan Slanted Slash
  const crownDarkFin=new T.Mesh(new T.BoxGeometry(20.0,78.0,47.0),obsidianFacetMat)
  crownDarkFin.position.set(22.0,phY+60.0,-2.0)
  crownDarkFin.rotation.z=-.18
  crownDarkFin.castShadow=true
  tower.add(crownDarkFin)

  for(const zs of [1,-1]){
    const cz=zs*21.35-2.0
    addGlowRibbon([-24,phY+24.5,cz],[26,phY+97.5,cz],.62,cyanGlow)
    addGlowRibbon([-26,phY+52.0,cz],[18,phY+97.5,cz],.34,cyanGlow)
  }

  // Twin Glowing STARK Architectural Crown Signs (South & North Faces)
  const signSouth=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  signSouth.position.set(-2.0,phY+78.0,21.55)
  const signNorth=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  signNorth.position.set(2.0,phY+78.0,-25.55)
  signNorth.rotation.y=PI
  tower.add(signSouth,signNorth)

  // Crown Roof Spire & Aviation Beacons
  const spire=new T.Mesh(new T.CylinderGeometry(.24,1.25,28,12),titaniumLightMat)
  spire.position.set(16,phY+112,-2.0)
  const beacon=new T.Mesh(new T.SphereGeometry(.72,10,8),amberGlow)
  beacon.position.set(16,phY+126.4,-2.0)
  tower.add(spire,beacon)

  // =========================================================================
  // 6. DYNAMIC ANIMATION LOOP (BAY DOORS, LAUNCH CHEVRONS, HOLO, DUM-E)
  // =========================================================================
  let launchWavePhase=-1

  function setLaunchWave(activeOrProgress){
    if(activeOrProgress===false||activeOrProgress<0){
      launchWavePhase=-1
      bayDoors.forceOpen=false
      return
    }
    launchWavePhase=typeof activeOrProgress==='number'?activeOrProgress:0
    bayDoors.forceOpen=true
  }

  function update(time=0,playerPos=null,forceDoorsOpen=false){
    // Subtle workshop animations
    dBoom.rotation.y=sin(time*.7)*.45
    dArm.rotation.x=-.26+sin(time*1.3)*.12
    holoRing.rotation.z=time*.9
    phHoloRing.rotation.z=-time*.7
    phHoloCity.rotation.y=time*.32
    phHoloOrbit.rotation.z=time*1.15
    penthouseVinyl.rotation.y=time*2.6
    beacon.scale.setScalar(.85+.35*Math.abs(sin(time*2.6)))
    elevCar.position.y=hangarY+1.6+sin(time*.25)*14.0

    // Automatic openable diamond fly-in bay doors when player is inside Hangar OR approaching portal!
    let wantOpen=Boolean(forceDoorsOpen||bayDoors.forceOpen)
    if(!wantOpen&&playerPos){
      const dx=playerPos.x-phX
      const dy=playerPos.y-(hangarY+6)
      const dz=playerPos.z-phZ
      const nearPortal=abs(dx)<30&&abs(dy)<28&&dz>-24&&dz<85
      if(nearPortal)wantOpen=true
    }
    const target=wantOpen?1:0
    bayDoors.openAmount+=(target-bayDoors.openAmount)*0.22
    if(abs(target-bayDoors.openAmount)<0.004)bayDoors.openAmount=target
    const slide=bayDoors.openAmount*9.4
    doorLeft.position.x=-4.6-slide
    doorRight.position.x=4.6+slide

    // Sequential glowing runway chevrons (idle pulse vs rapid catapult wave!)
    for(const ch of runwayChevrons){
      if(launchWavePhase>=0){
        const wave=sin((time*18.0)-ch.idx*0.85)*0.5+0.5
        ch.mat.color.setHex(wave>0.55?0xffffff:0x42f6ff)
        ch.mat.opacity=0.45+wave*0.55
      }else{
        const idle=sin(time*3.2-ch.idx*0.55)*0.5+0.5
        ch.mat.color.setHex(0x2ad6ff)
        ch.mat.opacity=0.28+idle*0.42
      }
    }
  }

  return {
    tower,
    structParts,
    elevX,
    elevZ,
    towerHangarPods,
    bayDoors,
    runwayChevrons,
    populateHangarArmors,
    setLaunchWave,
    setPenthouseMood,
    get penthouseMoodIndex(){return penthouseMoodIdx},
    penthouseProps:{arcadeCabinet,loungeGroup,barGroup,jukeboxGroup,scopeGroup,skyWallGroup,phHoloCity},
    update
  }
}
