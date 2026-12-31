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
  phZ=144,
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
  // 1. DRY-LAND STARK PLAZA & WALK-IN LOBBY BASE (y = 0 -> 14, Block 52, 144)
  // =========================================================================
  // Seated solidly on Manhattan pavement (y = 0 -> 1.12) inside the 84m city block curbs
  addBox(82,1.12,82,0,0.56,0,titaniumDarkMat,{name:'Stark Plaza Foundation'})
  addBox(80,.18,80,0,1.21,0,marbleLightMat,{name:'Stark Plaza Deck'})
  for(const sx of [-37.2,37.2])addBox(.35,.22,76,sx,1.32,0,cyanGlow)
  for(const sz of [-37.2,37.2])addBox(76,.22,.35,0,1.32,sz,cyanGlow)
  // Grand south granite entry steps bridging street sidewalk (y=0) up to plaza deck (y=1.2)
  for(let st=0;st<4;st++){
    const stepH=0.28
    addBox(24,stepH,0.95,0,stepH*0.5+st*stepH,41.25-st*0.55,marbleLightMat,{name:`Stark Plaza Entry Step ${st+1}`})
  }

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

  // --- CENTRAL ILLUMINATED CIRCULAR SUIT-UP GANTRY DAIS & ROBOT ARMS (z = -21.5) ---
  const turntable=new T.Group()
  turntable.name='Stark Fused Hangar-Garage Suit-Up Gantry Dais'
  turntable.position.set(0,hangarY,-21.5)
  const ttBase=new T.Mesh(new T.CylinderGeometry(5.8,6.2,.24,36),titaniumDarkMat)
  ttBase.position.y=.12
  const ttRingOuter=new T.Mesh(new T.TorusGeometry(5.6,.12,10,40),cyanGlow)
  ttRingOuter.rotation.x=PI*.5;ttRingOuter.position.y=.25
  const ttRingInner=new T.Mesh(new T.TorusGeometry(3.4,.07,8,32),whiteCoreGlow)
  ttRingInner.rotation.x=PI*.5;ttRingInner.position.y=.25
  turntable.add(ttBase,ttRingOuter,ttRingInner)
  tower.add(turntable)

  // Architectural North Garage Bulkhead Wall (eliminates dark exterior glass void behind Suit-Up Gantry)
  const bulkheadMat=new T.MeshStandardMaterial({color:0x2a3545,metalness:.55,roughness:.44})
  addBox(56,19.2,.6,0,hangarY+9.6,-29.8,bulkheadMat,{name:'Fused Hangar-Garage North Bulkhead'})
  for(const rx of [-21,-13,-5,5,13,21]){
    addBox(.55,18.8,.55,rx,hangarY+9.4,-29.35,titaniumLightMat)
  }
  for(const lx of [-8.8,8.8]){
    addBox(.22,12.5,.22,lx,hangarY+6.6,-29.2,cyanGlow)
  }
  const bannerMesh=new T.Mesh(new T.PlaneGeometry(16.5,2.4),new T.MeshBasicMaterial({
    map:makeHoloScreenTexture('STARK LAUNCH HANGAR  //  ARMOR GARAGE','#6cf2ff'),
    transparent:true,opacity:.95,side:T.DoubleSide,toneMapped:false
  }))
  bannerMesh.position.set(0,hangarY+11.2,-29.15)
  tower.add(bannerMesh)

  // Workshop illumination so the 6-arm Suit-Up Gantry, 7-bay Hall of Armor & Supercars read crisply
  const hangarFillLight=new T.PointLight(0xdcf4ff,2.1,72,1.35)
  hangarFillLight.position.set(0,hangarY+12.2,-12)
  const hallFillLight=new T.PointLight(0x88e8ff,1.9,44,1.4)
  hallFillLight.position.set(17.5,hangarY+5.2,-1)
  tower.add(hangarFillLight,hallFillLight)

  // Overhead Industrial Bridge Crane & Gantry Hoist Truss framing the Suit-Up Gantry Dais
  addBox(34,.75,1.4,0,hangarY+14.8,-21.5,titaniumDarkMat,{name:'Garage Overhead Bridge Crane'})
  addBox(32,.18,.26,0,hangarY+14.35,-21.5,hazardYellowMat)
  addBox(3.4,1.2,2.2,0,hangarY+13.9,-21.5,titaniumLightMat,{name:'Gantry Hoist Trolley'})
  addBox(2.2,.16,1.6,0,hangarY+13.22,-21.5,cyanGlow)
  for(const gx of [-16.5,16.5]){
    addBox(.9,15.4,.9,gx,hangarY+7.7,-21.5,titaniumDarkMat)
    addBox(.26,14.8,.26,gx-Math.sign(gx)*.52,hangarY+7.4,-21.5,cyanGlow)
  }

  // Dum-E Robotic Assistant Arm (west flank) & U Robotic Assistant Arm (east flank)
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

  const uArm=dume.clone()
  uArm.name='U Secondary Workshop Arm'
  uArm.position.set(7.6,hangarY,-19.8)
  uArm.rotation.y=-PI*.35
  tower.add(uArm)

  // --- WEST WORKSHOP ZONE: SUIT FORGE HOLO-DESK, STARK TECH TERMINAL & RED TOOL CHESTS ---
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

  // Stark Tech Upgrade Terminal (West-South Garage Bay: x = -17.5, z = +10.5)
  const techBay=new T.Group()
  techBay.name='Stark Tech Upgrade Terminal'
  techBay.position.set(-17.5,hangarY,10.5)
  const techBase=new T.Mesh(new T.CylinderGeometry(2.2,2.4,.14,24),titaniumDarkMat)
  techBase.position.y=.07
  const techRing=new T.Mesh(new T.TorusGeometry(2.15,.06,8,28),amberGlow)
  techRing.rotation.x=PI*.5;techRing.position.y=.16
  const techDesk=new T.Mesh(new T.BoxGeometry(1.8,1.05,4.6),titaniumDarkMat)
  techDesk.position.set(-.6,.58,0)
  const techTop=new T.Mesh(new T.BoxGeometry(1.95,.1,4.8),titaniumLightMat)
  techTop.position.set(-.6,1.14,0)
  const techHoloMat=new T.MeshBasicMaterial({
    map:makeHoloScreenTexture('STARK TECH // SYSTEMS','#ffb84d'),
    transparent:true,opacity:.90,side:T.DoubleSide,toneMapped:false
  })
  const techScreen=new T.Mesh(new T.PlaneGeometry(3.6,2.0),techHoloMat)
  techScreen.position.set(-.1,2.45,0);techScreen.rotation.y=PI*.5
  techBay.add(techBase,techRing,techDesk,techTop,techScreen)
  tower.add(techBay)

  // Industrial Red Stark Tool Chests & CNC Workbenches along West concrete wall
  for(const tz of [-16.0,-11.5,5.0,16.5,21.5]){
    addBox(1.8,1.55,3.2,-24.6,hangarY+.78,tz,redToolMat,{name:'Stark Red Tool Chest'})
    addBox(1.9,.12,3.3,-24.6,hangarY+1.60,tz,titaniumLightMat)
  }
  for(const [bx,bz] of [[-14.5,19.0],[-21.0,2.2]]){
    addBox(2.8,.12,1.3,bx,hangarY+.95,bz,titaniumLightMat)
    addBox(2.6,.55,1.1,bx,hangarY+.42,bz,hazardYellowMat)
  }

  // --- EAST WORKSHOP ZONE: DIAGNOSTIC RIG, BACKLIT 7-BAY HALL OF ARMOR & SUPERCAR SHOWROOM ---
  // Diagnostic & Armor Overcharge Rig (North-East Garage Bay: x = +14.5, z = -17.5)
  const diagRig=new T.Group()
  diagRig.name='Stark Diagnostic & Overcharge Rig'
  diagRig.position.set(14.5,hangarY,-17.5)
  const diagPad=new T.Mesh(new T.CylinderGeometry(2.5,2.7,.16,24),titaniumDarkMat)
  diagPad.position.y=.08
  const diagRing=new T.Mesh(new T.TorusGeometry(2.35,.07,8,28),cyanGlow)
  diagRing.rotation.x=PI*.5;diagRing.position.y=.18
  for(const dx of [-2.35,2.35]){
    const post=new T.Mesh(new T.BoxGeometry(.36,3.8,.55),titaniumLightMat)
    post.position.set(dx,1.95,0)
    const strip=new T.Mesh(new T.BoxGeometry(.12,3.2,.14),cyanGlow)
    strip.position.set(dx-Math.sign(dx)*.22,1.95,0)
    diagRig.add(post,strip)
  }
  const diagHeader=new T.Mesh(new T.BoxGeometry(5.2,.44,.65),titaniumDarkMat)
  diagHeader.position.set(0,3.95,0)
  const diagHolo=new T.Mesh(new T.PlaneGeometry(2.8,1.25),new T.MeshBasicMaterial({
    map:makeHoloScreenTexture('DIAGNOSTIC // 100% ARC','#5cecff'),
    transparent:true,opacity:.90,side:T.DoubleSide,toneMapped:false
  }))
  diagHolo.position.set(0,3.15,-1.55)
  diagRig.add(diagPad,diagRing,diagHeader,diagHolo)
  tower.add(diagRig)

  const hallBackX=25.6
  // Open-front recessed Hall of Armor housing: rear backplate strictly behind mounts (x = 27.55), top canopy & bottom step forward to x = 23.6
  addBox(.55,6.6,34.4,hallBackX+2.0,hangarY+3.3,-1.0,bulkheadMat,{name:'Hall of Armor Rear Bulkhead'})
  addBox(4.2,.48,34.8,hallBackX+.2,hangarY+6.55,-1.0,titaniumLightMat)
  addBox(4.2,.28,34.8,hallBackX+.2,hangarY+.14,-1.0,titaniumLightMat)
  addBox(.14,.14,34.4,hallBackX-1.82,hangarY+6.34,-1.0,cyanGlow)

  const bayBacklightMat=new T.MeshBasicMaterial({color:0x4ce4ff,transparent:true,opacity:.32,toneMapped:false})
  const towerHangarPods=[]
  const hallSuitIds=[0,27,30,31,33,34,35]
  for(let i=0;i<hallSuitIds.length;i++){
    const pz=-14.4+i*4.8
    // Backlit cyan alcove panel behind each armor bay
    addBox(.08,5.2,3.4,hallBackX+1.65,hangarY+3.15,pz,bayBacklightMat)
    // Sleek divider fins between adjacent alcoves
    addBox(2.4,6.1,.22,hallBackX+.6,hangarY+3.3,pz-2.35,titaniumDarkMat)
    addBox(.14,5.8,.16,hallBackX-.58,hangarY+3.3,pz-2.35,whiteCoreGlow)
    if(i===hallSuitIds.length-1){
      addBox(2.4,6.1,.22,hallBackX+.6,hangarY+3.3,pz+2.35,titaniumDarkMat)
      addBox(.14,5.8,.16,hallBackX-.58,hangarY+3.3,pz+2.35,whiteCoreGlow)
    }
    const plinth=new T.Mesh(new T.CylinderGeometry(1.32,1.48,.22,20),titaniumLightMat)
    plinth.position.set(hallBackX-.15,hangarY+.28,pz)
    const ring=new T.Mesh(new T.TorusGeometry(1.26,.06,8,24),cyanGlow)
    ring.rotation.x=PI/2;ring.position.set(hallBackX-.15,hangarY+.40,pz)
    const mount=new T.Group()
    mount.position.set(hallBackX-.15,hangarY+.39,pz)
    mount.rotation.y=-PI/2 // Face inward (-X) toward the workshop & gantry
    tower.add(plinth,ring,mount)
    towerHangarPods.push({mount,suitIdx:hallSuitIds[i],populated:false})
  }

  // Two sleek supercars parked on illuminated circular showroom plinths in the South-East Garage Bay
  for(const [cx,cz,rotY,hex,glowMat] of [
    [17.0,17.5,-PI*.22,0x181e28,cyanGlow],
    [17.2,24.2,-PI*.30,0x9a1d22,warmGlow]
  ]){
    const carPad=new T.Mesh(new T.CylinderGeometry(3.2,3.4,.12,28),titaniumDarkMat)
    carPad.position.set(cx,hangarY+.06,cz)
    const carPadRing=new T.Mesh(new T.TorusGeometry(3.12,.05,8,32),glowMat)
    carPadRing.rotation.x=PI*.5;carPadRing.position.set(cx,hangarY+.14,cz)
    const car=buildWorkshopSupercar(hex,titaniumDarkMat,glassAtriumMat,glowMat)
    car.position.set(cx,hangarY+.12,cz);car.rotation.y=rotY
    tower.add(carPad,carPadRing,car)
  }

  let allHangarPodsPopulated=false
  function populateHangarArmors(getStatue,maxPerCall=Infinity){
    if(allHangarPodsPopulated||typeof getStatue!=='function')return 0
    let count=0,pending=0
    for(const pod of towerHangarPods){
      if(pod.populated)continue
      if(count>=maxPerCall){pending++;continue}
      const st=getStatue(pod.suitIdx)
      if(!st){pending++;continue}
      const holder=new T.Group()
      holder.rotation.y=PI
      holder.add(st)
      pod.mount.add(holder)
      pod.populated=true
      count++
    }
    if(pending===0)allHangarPodsPopulated=true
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
  // 5B. STARK PENTHOUSE LUXURY FURNITURE, CHESS LOUNGE, PIANO, DINING, BAR & DECOR
  // =========================================================================
  const leatherDarkMat=new T.MeshStandardMaterial({color:0x1b212a,metalness:.14,roughness:.62})
  const leatherCognacMat=new T.MeshStandardMaterial({color:0x6e3a20,metalness:.12,roughness:.58})
  const velvetNavyMat=new T.MeshStandardMaterial({color:0x1e3552,metalness:.08,roughness:.84})
  const fabricIvoryMat=new T.MeshStandardMaterial({color:0xe5dfd2,metalness:.04,roughness:.88})
  const fabricRugMat=new T.MeshStandardMaterial({
    map:rugTex,color:0xffffff,metalness:.04,roughness:.92,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4
  })
  const walnutMat=new T.MeshStandardMaterial({color:0x4a2f1d,metalness:.14,roughness:.52})
  const ebonyGlossMat=new T.MeshStandardMaterial({color:0x101318,metalness:.55,roughness:.16})
  const brassMat=new T.MeshStandardMaterial({color:0xcfa652,metalness:.88,roughness:.22})
  const barkMat=new T.MeshStandardMaterial({color:0x523928,metalness:.04,roughness:.88})
  const soilMat=new T.MeshStandardMaterial({color:0x2b1e16,metalness:.02,roughness:.95})
  const plantLeafMat=new T.MeshStandardMaterial({color:0x265f3d,metalness:.05,roughness:.74})
  const plantLeafBrightMat=new T.MeshStandardMaterial({color:0x36794f,metalness:.05,roughness:.70})
  const smokedGlassMat=new T.MeshStandardMaterial({color:0x26394a,metalness:.45,roughness:.12,transparent:true,opacity:.50,depthWrite:false})
  const ceramicWhiteMat=new T.MeshStandardMaterial({color:0xdcd7cd,metalness:.10,roughness:.36})
  const chessGreenMat=new T.MeshStandardMaterial({color:0x5c8040,metalness:.16,roughness:.38})
  const chessCreamMat=new T.MeshStandardMaterial({color:0xeae9cd,metalness:.12,roughness:.34})
  const chessPieceWMat=new T.MeshStandardMaterial({color:0xf7f7f2,metalness:.18,roughness:.26})
  const chessPieceBMat=new T.MeshStandardMaterial({color:0x2d2b2a,metalness:.28,roughness:.30})
  const bookMats=[
    new T.MeshStandardMaterial({color:0x8c2424,roughness:.72,metalness:.06}),
    new T.MeshStandardMaterial({color:0x1d406b,roughness:.72,metalness:.06}),
    new T.MeshStandardMaterial({color:0x29593e,roughness:.72,metalness:.06}),
    new T.MeshStandardMaterial({color:0xc49538,roughness:.64,metalness:.18}),
    new T.MeshStandardMaterial({color:0xded8cc,roughness:.76,metalness:.04})
  ]
  const bottleColors=[0x2c6e49,0xb5651d,0x7a1c24,0x3c78a8,0xd9a441]
  const bottleMats=bottleColors.map(c=>new T.MeshStandardMaterial({color:c,metalness:.32,roughness:.16}))
  const phMoodMat=new T.MeshBasicMaterial({color:0x38ecff,toneMapped:false})

  // Warm Penthouse architectural fill lights so brass, walnut, marble & leather details read crisply
  const phMainLight=new T.PointLight(0xfff1dc,1.9,66,1.35)
  phMainLight.position.set(0,phY+9.6,0)
  const phEastLight=new T.PointLight(0xffe7c4,1.35,44,1.45)
  phEastLight.position.set(13.5,phY+7.4,2.5)
  const phWestLight=new T.PointLight(0xdcefff,1.35,44,1.45)
  phWestLight.position.set(-13.5,phY+7.4,2.0)
  tower.add(phMainLight,phEastLight,phWestLight)

  // --- 1. CENTER HOLOGRAPHIC MANHATTAN COMMAND TABLE (0, phY, -4.0) ---
  const phHoloGroup=new T.Group()
  phHoloGroup.name='Penthouse Holographic Command Table'
  phHoloGroup.position.set(0,phY,-4.0)
  const phHoloPlinth=new T.Mesh(new T.CylinderGeometry(2.95,3.15,.16,32),titaniumDarkMat)
  phHoloPlinth.position.y=.08
  const phHoloBaseRing=new T.Mesh(new T.TorusGeometry(2.96,.045,8,36),brassMat)
  phHoloBaseRing.rotation.x=PI*.5;phHoloBaseRing.position.y=.18
  const phHoloBase=new T.Mesh(new T.CylinderGeometry(2.25,2.68,.84,28),titaniumDarkMat)
  phHoloBase.position.y=.54
  for(let i=0;i<8;i++){
    const a=(i/8)*PI*2
    const fin=new T.Mesh(new T.BoxGeometry(.14,.76,.46),brassMat)
    fin.position.set(sin(a)*2.42,.54,cos(a)*2.42);fin.rotation.y=a
    phHoloGroup.add(fin)
  }
  const phHoloRim=new T.Mesh(new T.CylinderGeometry(2.58,2.50,.14,32),titaniumLightMat)
  phHoloRim.position.y=1.02
  const phHoloGlassTop=new T.Mesh(new T.CylinderGeometry(2.34,2.34,.04,32),smokedGlassMat)
  phHoloGlassTop.position.y=1.10
  const phHoloRing=new T.Mesh(new T.TorusGeometry(2.32,.075,8,36),phMoodMat)
  phHoloRing.rotation.x=PI*.5;phHoloRing.position.y=1.11
  for(let i=0;i<4;i++){
    const a=(i/4)*PI*2+PI*.25
    const pad=new T.Mesh(new T.BoxGeometry(.74,.05,.38),obsidianFacetMat)
    pad.position.set(sin(a)*2.48,1.10,cos(a)*2.48);pad.rotation.y=a;pad.rotation.x=.22
    const padGlow=new T.Mesh(new T.BoxGeometry(.58,.02,.22),phMoodMat)
    padGlow.position.set(sin(a)*2.48,1.13,cos(a)*2.48);padGlow.rotation.y=a;padGlow.rotation.x=.22
    phHoloGroup.add(pad,padGlow)
  }
  const phHoloCity=new T.Group()
  phHoloCity.name='Penthouse Holographic City Model'
  phHoloCity.position.set(0,1.18,0)
  const holoCityMat=new T.MeshBasicMaterial({color:0x5cecff,transparent:true,opacity:.56,toneMapped:false})
  for(const [bx,bz,bh,bw] of [
    [0,0,1.58,.34],[-.7,-.4,.92,.26],[.65,-.35,1.12,.26],[-.45,.6,.78,.28],[.55,.55,.98,.24],
    [0,-.85,.70,.30],[-1.05,.15,.60,.24],[1.05,-.05,.68,.24],[-.28,-.52,.84,.22],[.35,.22,.76,.20],
    [-.86,-.86,.52,.22],[.88,.84,.58,.22],[-.96,.72,.64,.22],[.96,-.76,.62,.20],[0,.98,.54,.26],
    [-1.35,-.22,.44,.20],[1.32,.28,.48,.20],[.18,-1.28,.46,.22]
  ]){
    const b=new T.Mesh(new T.BoxGeometry(bw,bh,bw),holoCityMat)
    b.position.set(bx,bh*.5,bz)
    phHoloCity.add(b)
  }
  const phHoloOrbit=new T.Mesh(new T.TorusGeometry(1.52,.03,8,36),phMoodMat)
  phHoloOrbit.rotation.x=PI*.42;phHoloOrbit.position.y=.98
  const phHoloOrbit2=new T.Mesh(new T.TorusGeometry(1.78,.02,8,36),amberGlow)
  phHoloOrbit2.rotation.x=PI*.56;phHoloOrbit2.rotation.z=.35;phHoloOrbit2.position.y=.72
  phHoloCity.add(phHoloOrbit,phHoloOrbit2)
  phHoloGroup.add(phHoloPlinth,phHoloBaseRing,phHoloBase,phHoloRim,phHoloGlassTop,phHoloRing,phHoloCity)
  tower.add(phHoloGroup)

  // --- 2. STARK ARCADE CABINET & GAMING ALCOVE (-14.8, phY, -10.5) ---
  const arcadeCabinet=new T.Group()
  arcadeCabinet.name='Stark Penthouse Arcade Cabinet'
  arcadeCabinet.position.set(-14.8,phY,-10.5)
  arcadeCabinet.rotation.y=PI*.26
  const arcMat=new T.Mesh(new T.BoxGeometry(2.9,.08,3.2),fabricRugMat)
  arcMat.position.set(0,.05,.45)
  const arcBody=new T.Mesh(new T.BoxGeometry(1.48,2.42,1.18),obsidianFacetMat)
  arcBody.position.set(0,1.30,0)
  const arcSideL=new T.Mesh(new T.BoxGeometry(.08,2.44,1.24),titaniumDarkMat)
  arcSideL.position.set(-.76,1.30,.02)
  const arcSideR=arcSideL.clone();arcSideR.position.x=.76
  const arcMarquee=new T.Mesh(new T.BoxGeometry(1.42,.38,.52),phMoodMat)
  arcMarquee.position.set(0,2.36,.38)
  const arcDeck=new T.Mesh(new T.BoxGeometry(1.48,.16,.82),titaniumLightMat)
  arcDeck.position.set(0,1.12,.62);arcDeck.rotation.x=.18
  for(const jx of [-.38,.08]){
    const sb=new T.Mesh(new T.CylinderGeometry(.065,.085,.055,12),titaniumDarkMat)
    sb.position.set(jx,1.23,.68)
    const st=new T.Mesh(new T.CylinderGeometry(.018,.018,.16,8),titaniumLightMat)
    st.position.set(jx,1.31,.68)
    const kn=new T.Mesh(new T.SphereGeometry(.052,10,8),jx<0?amberGlow:cyanGlow)
    kn.position.set(jx,1.40,.68)
    arcadeCabinet.add(sb,st,kn)
  }
  for(const [bx,bz,bm] of [[.30,.66,cyanGlow],[.44,.62,warmGlow],[.34,.52,amberGlow],[.48,.48,phMoodMat]]){
    const btn=new T.Mesh(new T.CylinderGeometry(.04,.04,.04,10),bm)
    btn.position.set(bx,1.22,bz)
    arcadeCabinet.add(btn)
  }
  const arcCoinDoor=new T.Mesh(new T.BoxGeometry(.52,.56,.06),titaniumDarkMat)
  arcCoinDoor.position.set(0,.56,.60)
  const arcCoinSlot1=new T.Mesh(new T.BoxGeometry(.09,.12,.04),amberGlow)
  arcCoinSlot1.position.set(-.11,.62,.63)
  const arcCoinSlot2=arcCoinSlot1.clone();arcCoinSlot2.position.x=.11
  const arcScreen=new T.Mesh(new T.PlaneGeometry(1.16,1.16),new T.MeshBasicMaterial({
    map:makeArcadeScreenTexture(),toneMapped:false
  }))
  arcScreen.position.set(0,1.76,.68);arcScreen.rotation.x=-.12
  for(const sx of [-.78,.78]){
    const trim=new T.Mesh(new T.BoxGeometry(.05,2.34,.08),phMoodMat)
    trim.position.set(sx,1.28,.60)
    arcadeCabinet.add(trim)
  }
  const arcStoolFoot=new T.Mesh(new T.CylinderGeometry(.28,.32,.05,16),brassMat)
  arcStoolFoot.position.set(0,.12,1.52)
  const arcStoolPed=new T.Mesh(new T.CylinderGeometry(.06,.07,.64,12),titaniumLightMat)
  arcStoolPed.position.set(0,.44,1.52)
  const arcStoolRing=new T.Mesh(new T.TorusGeometry(.22,.02,8,16),brassMat)
  arcStoolRing.rotation.x=PI*.5;arcStoolRing.position.set(0,.32,1.52)
  const arcStoolSeat=new T.Mesh(new T.CylinderGeometry(.35,.33,.13,18),leatherCognacMat)
  arcStoolSeat.position.set(0,.80,1.52)
  arcadeCabinet.add(arcMat,arcBody,arcSideL,arcSideR,arcMarquee,arcDeck,arcCoinDoor,arcCoinSlot1,arcCoinSlot2,arcScreen,arcStoolFoot,arcStoolPed,arcStoolRing,arcStoolSeat)
  tower.add(arcadeCabinet)

  // --- 3. HIGH-DETAIL SECTIONAL LOUNGE SOFA, ARMCHAIRS, HEARTH COFFEE TABLE & ARC LAMP (-14.0, phY, 2.0) ---
  const loungeGroup=new T.Group()
  loungeGroup.name='Stark Penthouse Luxury Lounge Sofa'
  loungeGroup.position.set(-14.0,phY,2.0)
  const loungeRug=new T.Mesh(new T.BoxGeometry(10.6,.10,9.0),fabricRugMat)
  loungeRug.position.set(1.2,.06,0)
  const rugBorderW=new T.Mesh(new T.BoxGeometry(10.8,.07,.10),brassMat)
  rugBorderW.position.set(1.2,.045,4.55)
  const rugBorderN=rugBorderW.clone();rugBorderN.position.z=-4.55
  const rugTrimGlow=new T.Mesh(new T.BoxGeometry(10.4,.04,.06),phMoodMat)
  rugTrimGlow.position.set(1.2,.06,4.46)
  const rugTrimGlowN=rugTrimGlow.clone();rugTrimGlowN.position.z=-4.46
  loungeGroup.add(loungeRug,rugBorderW,rugBorderN,rugTrimGlow,rugTrimGlowN)

  // Sculpted walnut plinth & brushed brass legs under L-Sectional
  const sofaPlinthW=new T.Mesh(new T.BoxGeometry(1.62,.16,6.8),walnutMat)
  sofaPlinthW.position.set(-2.3,.22,0)
  const sofaPlinthN=new T.Mesh(new T.BoxGeometry(3.45,.16,1.62),walnutMat)
  sofaPlinthN.position.set(.18,.22,-2.59)
  loungeGroup.add(sofaPlinthW,sofaPlinthN)
  for(const [lx,lz] of [[-2.95,-3.2],[-1.65,-3.2],[-2.95,0],[-1.65,0],[-2.95,3.2],[-1.65,3.2],[1.75,-3.2],[1.75,-1.9]]){
    const foot=new T.Mesh(new T.CylinderGeometry(.045,.032,.14,8),brassMat)
    foot.position.set(lx,.12,lz)
    loungeGroup.add(foot)
  }
  // 4 distinct plush tufted seat cushions & 4 angled back cushions along West run
  for(let i=0;i<4;i++){
    const cz=-2.48+i*1.64
    const seatCush=new T.Mesh(new T.BoxGeometry(1.38,.26,1.56),leatherDarkMat)
    seatCush.position.set(-2.18,.43,cz)
    const seatWelt=new T.Mesh(new T.BoxGeometry(1.40,.03,1.58),brassMat)
    seatWelt.position.set(-2.18,.31,cz)
    const backFrame=new T.Mesh(new T.BoxGeometry(.32,.86,1.64),walnutMat)
    backFrame.position.set(-3.00,.72,cz)
    const backCush=new T.Mesh(new T.BoxGeometry(.34,.66,1.54),leatherDarkMat)
    backCush.position.set(-2.72,.84,cz);backCush.rotation.z=-.14
    loungeGroup.add(seatCush,seatWelt,backFrame,backCush)
  }
  // 2 plush tufted seat & back cushions along North return
  for(let i=0;i<2;i++){
    const cx=-.62+i*1.62
    const seatCush=new T.Mesh(new T.BoxGeometry(1.54,.26,1.38),leatherDarkMat)
    seatCush.position.set(cx,.43,-2.48)
    const backFrame=new T.Mesh(new T.BoxGeometry(1.62,.86,.32),walnutMat)
    backFrame.position.set(cx,.72,-3.28)
    const backCush=new T.Mesh(new T.BoxGeometry(1.52,.66,.34),leatherDarkMat)
    backCush.position.set(cx,.84,-3.02);backCush.rotation.x=.14
    loungeGroup.add(seatCush,backFrame,backCush)
  }
  // Sculpted padded armrests + walnut side tray tables
  const sofaArmS=new T.Mesh(new T.BoxGeometry(1.58,.64,.36),leatherDarkMat)
  sofaArmS.position.set(-2.3,.52,3.52)
  const sofaArmCapS=new T.Mesh(new T.BoxGeometry(1.62,.07,.40),walnutMat)
  sofaArmCapS.position.set(-2.3,.86,3.52)
  const sofaArmE=new T.Mesh(new T.BoxGeometry(.36,.64,1.58),leatherDarkMat)
  sofaArmE.position.set(2.04,.52,-2.59)
  const sofaArmCapE=new T.Mesh(new T.BoxGeometry(.40,.07,1.62),walnutMat)
  sofaArmCapE.position.set(2.04,.86,-2.59)
  // Draped ivory cashmere throw blanket over south chaise cushion
  const throwTop=new T.Mesh(new T.BoxGeometry(1.12,.06,.78),fabricIvoryMat)
  throwTop.position.set(-2.12,.58,2.24);throwTop.rotation.y=.08
  const throwDrape=new T.Mesh(new T.BoxGeometry(.07,.38,.76),fabricIvoryMat)
  throwDrape.position.set(-1.54,.40,2.24)
  loungeGroup.add(sofaArmS,sofaArmCapS,sofaArmE,sofaArmCapE,throwTop,throwDrape)
  // 5 designer accent pillows in contrasting textures
  for(const [px,pz,rotY,mat] of [
    [-2.42,-2.0,.28,brassMat],[-2.46,-.35,-.18,velvetNavyMat],[-2.44,1.18,.22,fabricIvoryMat],
    [-2.42,2.68,-.24,leatherCognacMat],[.96,-2.72,.34,brassMat]
  ]){
    const pillow=new T.Mesh(new T.BoxGeometry(.22,.44,.48),mat)
    pillow.position.set(px,.78,pz);pillow.rotation.y=rotY;pillow.rotation.z=-.24
    loungeGroup.add(pillow)
  }

  // Two Opposite Mid-Century Sculpted Lounge Armchairs + Ottoman facing coffee table
  function buildClubChair(seatMat,shellMat){
    const ch=new T.Group()
    for(const [lx,lz] of [[-.44,-.40],[.44,-.40],[-.44,.40],[.44,.40]]){
      const leg=new T.Mesh(new T.CylinderGeometry(.032,.024,.36,8),brassMat)
      leg.position.set(lx,.18,lz);leg.rotation.z=lx>0?-.10:.10;leg.rotation.x=lz>0?.10:-.10
      ch.add(leg)
    }
    const shell=new T.Mesh(new T.BoxGeometry(1.06,.16,1.02),shellMat)
    shell.position.y=.38
    const seat=new T.Mesh(new T.BoxGeometry(.96,.22,.94),seatMat)
    seat.position.set(0,.54,.02)
    const backShell=new T.Mesh(new T.BoxGeometry(1.06,.82,.14),shellMat)
    backShell.position.set(0,.84,-.46);backShell.rotation.x=-.16
    const backPad=new T.Mesh(new T.BoxGeometry(.94,.72,.20),seatMat)
    backPad.position.set(0,.86,-.34);backPad.rotation.x=-.16
    for(const ax of [-.52,.52]){
      const arm=new T.Mesh(new T.BoxGeometry(.14,.32,.90),shellMat)
      arm.position.set(ax,.62,-.02)
      const armPad=new T.Mesh(new T.BoxGeometry(.15,.08,.82),seatMat)
      armPad.position.set(ax,.80,-.02)
      ch.add(arm,armPad)
    }
    ch.add(shell,seat,backShell,backPad)
    return ch
  }
  const loungeChair1=buildClubChair(leatherCognacMat,walnutMat)
  loungeChair1.position.set(4.1,.10,1.75);loungeChair1.rotation.y=-PI*.62
  const loungeChair2=buildClubChair(leatherCognacMat,walnutMat)
  loungeChair2.position.set(3.8,.10,-1.05);loungeChair2.rotation.y=-PI*.38
  loungeGroup.add(loungeChair1,loungeChair2)

  // Upgraded 2-Tier Sculpted Hearth Coffee Table with books, decanter, glasses & sculpture
  const cTableGroup=new T.Group()
  cTableGroup.position.set(1.05,.11,.65)
  for(const [lx,lz] of [[-1.18,-1.65],[1.18,-1.65],[-1.18,1.65],[1.18,1.65]]){
    const leg=new T.Mesh(new T.CylinderGeometry(.045,.035,.44,8),brassMat)
    leg.position.set(lx,.22,lz)
    cTableGroup.add(leg)
  }
  const cTableLower=new T.Mesh(new T.BoxGeometry(2.55,.09,3.55),walnutMat)
  cTableLower.position.y=.14
  const cTableBase=new T.Mesh(new T.BoxGeometry(2.42,.18,3.42),titaniumDarkMat)
  cTableBase.position.y=.32
  const cTableEmber=new T.Mesh(new T.BoxGeometry(.32,.05,2.2),amberGlow)
  cTableEmber.position.y=.42
  for(const wx of [-.24,.24]){
    const guard=new T.Mesh(new T.BoxGeometry(.025,.16,2.3),smokedGlassMat)
    guard.position.set(wx,.50,0)
    cTableGroup.add(guard)
  }
  const cTableGlass=new T.Mesh(new T.BoxGeometry(2.88,.06,3.88),smokedGlassMat)
  cTableGlass.position.y=.48
  // Hardcover art books stack + whiskey decanter + crystal tumblers + brass knot sculpture
  const artBook1=new T.Mesh(new T.BoxGeometry(.56,.07,.74),bookMats[1])
  artBook1.position.set(-.78,.545,1.02);artBook1.rotation.y=.12
  const artBook2=new T.Mesh(new T.BoxGeometry(.48,.06,.66),bookMats[4])
  artBook2.position.set(-.76,.608,1.00);artBook2.rotation.y=-.08
  const decanter=new T.Mesh(new T.BoxGeometry(.20,.26,.20),bottleMats[1])
  decanter.position.set(.74,.64,.72)
  const decStopper=new T.Mesh(new T.SphereGeometry(.055,10,8),smokedGlassMat)
  decStopper.position.set(.74,.81,.72)
  const tumbler1=new T.Mesh(new T.CylinderGeometry(.055,.048,.12,10),smokedGlassMat)
  tumbler1.position.set(.68,.57,1.08)
  const tumbler2=tumbler1.clone();tumbler2.position.set(.88,.57,.98)
  const knot=new T.Mesh(new T.TorusKnotGeometry(.16,.042,40,8),brassMat)
  knot.position.set(.72,.68,-.96)
  cTableGroup.add(cTableLower,cTableBase,cTableEmber,cTableGlass,artBook1,artBook2,decanter,decStopper,tumbler1,tumbler2,knot)
  loungeGroup.add(cTableGroup)

  // Designer Brass Arco Floor Lamp arching over the sectional lounge
  const arcoLamp=new T.Group()
  arcoLamp.position.set(-3.45,.10,3.85)
  const arcoBase=new T.Mesh(new T.BoxGeometry(.42,.62,.42),marbleLightMat)
  arcoBase.position.y=.31
  const arcoStem=new T.Mesh(new T.CylinderGeometry(.026,.032,2.45,10),brassMat)
  arcoStem.position.set(0,1.72,0)
  const arcoArm=new T.Mesh(new T.CylinderGeometry(.022,.024,1.75,10),brassMat)
  arcoArm.position.set(.62,3.12,-.52);arcoArm.rotation.z=-.72;arcoArm.rotation.y=.58
  const arcoShade=new T.Mesh(new T.SphereGeometry(.26,16,12,0,PI*2,0,PI*.55),brassMat)
  arcoShade.position.set(1.26,3.18,-1.04)
  const arcoBulb=new T.Mesh(new T.SphereGeometry(.12,10,8),warmGlow)
  arcoBulb.position.set(1.26,3.06,-1.04)
  arcoLamp.add(arcoBase,arcoStem,arcoArm,arcoShade,arcoBulb)
  loungeGroup.add(arcoLamp)
  tower.add(loungeGroup)

  // --- 4. NEW STARK LUXURY CHESS LOUNGE TABLE & CLUB CHAIRS (+6.8, phY, +2.2) ---
  const chessGroup=new T.Group()
  chessGroup.name='Stark Penthouse Luxury Chess Lounge'
  chessGroup.position.set(6.8,phY,2.2)
  const chessRug=new T.Mesh(new T.CylinderGeometry(3.15,3.20,.08,36),fabricRugMat)
  chessRug.position.y=.04
  const chessRugRing=new T.Mesh(new T.TorusGeometry(3.12,.045,8,36),brassMat)
  chessRugRing.rotation.x=PI*.5;chessRugRing.position.y=.07
  // Octagonal walnut & brass pedestal table
  const chessFoot=new T.Mesh(new T.CylinderGeometry(.56,.78,.14,8),brassMat)
  chessFoot.position.y=.14
  const chessCol=new T.Mesh(new T.CylinderGeometry(.22,.34,.68,12),walnutMat)
  chessCol.position.y=.54
  const chessTrim=new T.Mesh(new T.TorusGeometry(.28,.035,8,16),brassMat)
  chessTrim.rotation.x=PI*.5;chessTrim.position.y=.84
  const chessTableFrame=new T.Mesh(new T.BoxGeometry(1.76,.12,1.76),walnutMat)
  chessTableFrame.position.y=.94
  const chessBrassTrim=new T.Mesh(new T.BoxGeometry(1.80,.04,1.80),brassMat)
  chessBrassTrim.position.y=.90
  chessGroup.add(chessRug,chessRugRing,chessFoot,chessCol,chessTrim,chessTableFrame,chessBrassTrim)
  // Inlaid 8x8 Chess.com-style green & cream board squares
  const sqSize=0.165
  const sqGeo=new T.BoxGeometry(sqSize,.02,sqSize)
  const boardOff=-3.5*sqSize
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const sq=new T.Mesh(sqGeo,(r+c)%2===0?chessCreamMat:chessGreenMat)
      sq.position.set(boardOff+c*sqSize,1.01,boardOff+r*sqSize)
      chessGroup.add(sq)
    }
  }
  // 20 carved miniature 3D chess pieces in a lively opening position
  function addMiniPiece(col,row,isWhite,kind){
    const mat=isWhite?chessPieceWMat:chessPieceBMat
    const px=boardOff+col*sqSize,pz=boardOff+row*sqSize
    const base=new T.Mesh(new T.CylinderGeometry(.045,.058,.04,10),mat)
    base.position.set(px,1.04,pz)
    const h=kind==='K'?.17:kind==='Q'?.15:kind==='R'||kind==='B'||kind==='N'?.12:.09
    const body=new T.Mesh(new T.CylinderGeometry(.024,.044,h,10),mat)
    body.position.set(px,1.06+h*.5,pz)
    const top=new T.Mesh(kind==='R'?new T.BoxGeometry(.058,.04,.058):new T.SphereGeometry(kind==='P'?.030:.036,8,8),mat)
    top.position.set(px,1.06+h+.018,pz)
    chessGroup.add(base,body,top)
  }
  for(const [c,r,w,k] of [
    [0,7,true,'R'],[4,7,true,'K'],[3,7,true,'Q'],[7,7,true,'R'],[2,4,true,'B'],[5,5,true,'N'],[2,5,true,'N'],
    [0,6,true,'P'],[1,6,true,'P'],[3,6,true,'P'],[4,4,true,'P'],[5,6,true,'P'],[6,6,true,'P'],[7,6,true,'P'],
    [0,0,false,'R'],[4,0,false,'K'],[3,0,false,'Q'],[7,0,false,'R'],[2,3,false,'B'],[2,2,false,'N'],[5,2,false,'N'],
    [0,1,false,'P'],[1,1,false,'P'],[3,2,false,'P'],[4,3,false,'P'],[5,1,false,'P'],[6,1,false,'P'],[7,1,false,'P']
  ])addMiniPiece(c,r,w,k)
  // Two facing leather & brass club chairs + side brass table with chess clock
  const chessChairW=buildClubChair(velvetNavyMat,walnutMat)
  chessChairW.position.set(0,.08,1.72);chessChairW.rotation.y=PI
  const chessChairB=buildClubChair(velvetNavyMat,walnutMat)
  chessChairB.position.set(0,.08,-1.72);chessChairB.rotation.y=0
  const chessClock=new T.Mesh(new T.BoxGeometry(.16,.11,.32),ebonyGlossMat)
  chessClock.position.set(.78,1.06,0)
  const clockDial1=new T.Mesh(new T.CylinderGeometry(.032,.032,.02,10),cyanGlow)
  clockDial1.rotation.z=PI*.5;clockDial1.position.set(.69,1.06,-.07)
  const clockDial2=clockDial1.clone();clockDial2.position.z=.07
  // Subtle floating holographic chess crown marker above table
  const chessHoloRing=new T.Mesh(new T.TorusGeometry(.42,.018,8,24),phMoodMat)
  chessHoloRing.rotation.x=PI*.5;chessHoloRing.position.set(0,1.62,0)
  chessGroup.add(chessChairW,chessChairB,chessClock,clockDial1,clockDial2,chessHoloRing)
  tower.add(chessGroup)

  // --- 5. UPGRADED ILLUMINATED ONYX & WALNUT SKY BAR, STEMWARE RACK & BARSTOOLS (13.5, phY, -5.5) ---
  const barGroup=new T.Group()
  barGroup.name='Stark Penthouse Illuminated Wet Bar'
  barGroup.position.set(13.5,phY,-5.5)
  const barCounter=new T.Mesh(new T.BoxGeometry(2.0,1.12,7.6),titaniumDarkMat)
  barCounter.position.set(0,.56,0)
  // Fluted architectural brass & walnut front paneling + brass footrest rail
  for(let fz=-3.55;fz<=3.55;fz+=.28){
    const slat=new T.Mesh(new T.BoxGeometry(.09,1.02,.12),walnutMat)
    slat.position.set(-1.02,.55,fz)
    barGroup.add(slat)
  }
  const footRail=new T.Mesh(new T.CylinderGeometry(.035,.035,7.4,10),brassMat)
  footRail.rotation.x=PI*.5;footRail.position.set(-1.24,.20,0)
  for(const bz of [-3.0,-1.0,1.0,3.0]){
    const brk=new T.Mesh(new T.BoxGeometry(.26,.04,.06),brassMat)
    brk.position.set(-1.12,.20,bz)
    barGroup.add(brk)
  }
  const barTop=new T.Mesh(new T.BoxGeometry(2.36,.12,7.92),marbleLightMat)
  barTop.position.set(0,1.18,0)
  const barGlow=new T.Mesh(new T.BoxGeometry(.08,.09,7.55),phMoodMat)
  barGlow.position.set(-1.10,1.07,0)
  const barReturn=new T.Mesh(new T.BoxGeometry(2.4,1.12,1.65),titaniumDarkMat)
  barReturn.position.set(2.22,.56,-3.0)
  const barReturnTop=new T.Mesh(new T.BoxGeometry(2.50,.12,1.88),marbleLightMat)
  barReturnTop.position.set(2.38,1.18,-3.0)
  // Overhead hanging brass stemware & wine glass rack
  const rackFrame=new T.Mesh(new T.BoxGeometry(1.1,0.08,5.8),brassMat)
  rackFrame.position.set(.25,3.75,0)
  for(const rz of [-2.5,2.5]){
    const rod=new T.Mesh(new T.CylinderGeometry(.03,.03,2.5,8),brassMat)
    rod.position.set(.25,5.0,rz)
    barGroup.add(rod)
  }
  for(let gz=-2.2;gz<=2.2;gz+=.55){
    const stem=new T.Mesh(new T.CylinderGeometry(.014,.014,.16,6),smokedGlassMat)
    stem.position.set(.25,3.62,gz)
    const bowl=new T.Mesh(new T.CylinderGeometry(.07,.03,.12,10),smokedGlassMat)
    bowl.position.set(.25,3.49,gz)
    barGroup.add(stem,bowl)
  }
  barGroup.add(barCounter,footRail,barTop,barGlow,barReturn,barReturnTop,rackFrame)
  // 4 Contoured Swivel Brass & Leather Barstools with footrings
  for(const sz of [-2.4,-.8,.8,2.4]){
    const base=new T.Mesh(new T.CylinderGeometry(.24,.28,.05,16),brassMat)
    base.position.set(-1.74,.03,sz)
    const stem=new T.Mesh(new T.CylinderGeometry(.048,.058,.74,12),titaniumLightMat)
    stem.position.set(-1.74,.41,sz)
    const fRing=new T.Mesh(new T.TorusGeometry(.20,.02,8,16),brassMat)
    fRing.rotation.x=PI*.5;fRing.position.set(-1.74,.30,sz)
    const seat=new T.Mesh(new T.CylinderGeometry(.35,.32,.12,18),leatherCognacMat)
    seat.position.set(-1.74,.82,sz)
    const back=new T.Mesh(new T.BoxGeometry(.10,.30,.50),leatherCognacMat)
    back.position.set(-2.05,1.02,sz)
    const backRim=new T.Mesh(new T.BoxGeometry(.05,.32,.52),brassMat)
    backRim.position.set(-2.11,1.02,sz)
    barGroup.add(base,stem,fRing,seat,back,backRim)
  }
  // Backlit Liquor Wall with multi-colored bottles, necks & brass shelf edges
  const bottleWall=new T.Mesh(new T.BoxGeometry(.92,4.1,7.0),walnutMat)
  bottleWall.position.set(3.48,2.05,0)
  const bottleBacklight=new T.Mesh(new T.BoxGeometry(.05,2.8,6.2),warmGlow)
  bottleBacklight.position.set(2.96,2.22,0)
  barGroup.add(bottleWall,bottleBacklight)
  let bIdx=0
  for(const sy of [1.42,2.16,2.90,3.52]){
    const shelf=new T.Mesh(new T.BoxGeometry(.62,.06,6.1),titaniumLightMat)
    shelf.position.set(2.60,sy,0)
    const shelfLip=new T.Mesh(new T.BoxGeometry(.04,.07,6.12),brassMat)
    shelfLip.position.set(2.30,sy,0)
    barGroup.add(shelf,shelfLip)
    for(let b=-2.5;b<=2.5;b+=.52){
      const bm=bottleMats[bIdx%bottleMats.length]
      const bh=.34+(bIdx%3)*.08
      const body=new T.Mesh(new T.CylinderGeometry(.075,.088,bh,10),bm)
      body.position.set(2.58,sy+bh*.5+.03,b)
      const neck=new T.Mesh(new T.CylinderGeometry(.026,.042,.12,8),bm)
      neck.position.set(2.58,sy+bh+.08,b)
      const cap=new T.Mesh(new T.CylinderGeometry(.03,.03,.03,8),brassMat)
      cap.position.set(2.58,sy+bh+.15,b)
      barGroup.add(body,neck,cap)
      bIdx++
    }
  }
  // Chrome Espresso Machine, Cocktail Shaker, Ice Bucket & Glasses on bar top
  const espresso=new T.Mesh(new T.BoxGeometry(.58,.62,.68),titaniumLightMat)
  espresso.position.set(.2,1.55,-2.65)
  const espGroupHead=new T.Mesh(new T.BoxGeometry(.16,.14,.42),titaniumDarkMat)
  espGroupHead.position.set(-.12,1.62,-2.65)
  const shaker=new T.Mesh(new T.CylinderGeometry(.065,.052,.28,12),brassMat)
  shaker.position.set(.18,1.38,.20)
  const iceBucket=new T.Mesh(new T.CylinderGeometry(.14,.11,.22,14),titaniumLightMat)
  iceBucket.position.set(.24,1.35,-.55)
  barGroup.add(espresso,espGroupHead,shaker,iceBucket)
  for(const gz of [-1.25,.55,1.85,2.55]){
    const glass=new T.Mesh(new T.CylinderGeometry(.075,.055,.22,10),gz===.55?cyanGlow:smokedGlassMat)
    glass.position.set(-.45,1.35,gz)
    barGroup.add(glass)
  }
  tower.add(barGroup)

  // --- 6. NEW GRAND CONCERT PIANO & BENCH (+13.8, phY, +15.2) ---
  const pianoGroup=new T.Group()
  pianoGroup.name='Stark Penthouse Grand Concert Piano'
  pianoGroup.position.set(13.8,phY,15.2)
  pianoGroup.rotation.y=-PI*.72
  const pianoRug=new T.Mesh(new T.CylinderGeometry(3.2,3.2,.07,32),fabricRugMat)
  pianoRug.position.y=.035
  // Sculpted grand piano rim & curved tail wing
  const pFrontBody=new T.Mesh(new T.BoxGeometry(2.05,.38,1.45),ebonyGlossMat)
  pFrontBody.position.set(0,.98,.36)
  const pTailWing=new T.Mesh(new T.CylinderGeometry(.92,.92,.38,20),ebonyGlossMat)
  pTailWing.position.set(-.22,.98,-.58)
  const pHarp=new T.Mesh(new T.BoxGeometry(1.72,.04,1.58),brassMat)
  pHarp.position.set(-.08,1.16,-.06)
  // Raised open glossy lid + brass prop stick
  const pLid=new T.Mesh(new T.BoxGeometry(2.02,.06,2.32),ebonyGlossMat)
  pLid.position.set(.42,1.62,-.12);pLid.rotation.z=-.52
  const pProp=new T.Mesh(new T.CylinderGeometry(.02,.02,1.02,8),brassMat)
  pProp.position.set(-.48,1.52,.22);pProp.rotation.z=.22
  // Recessed keyboard bed + white keys + 16 black sharp keys
  const pKeybed=new T.Mesh(new T.BoxGeometry(1.94,.10,.46),ebonyGlossMat)
  pKeybed.position.set(0,.82,1.16)
  const pWhiteKeys=new T.Mesh(new T.BoxGeometry(1.76,.05,.34),fabricIvoryMat)
  pWhiteKeys.position.set(0,.88,1.18)
  for(let k=0;k<18;k++){
    if(k%7===2||k%7===6)continue
    const bk=new T.Mesh(new T.BoxGeometry(.045,.045,.20),ebonyGlossMat)
    bk.position.set(-.80+k*.094,.91,1.12)
    pianoGroup.add(bk)
  }
  const pMusicStand=new T.Mesh(new T.BoxGeometry(.76,.34,.03),ebonyGlossMat)
  pMusicStand.position.set(0,1.26,.78);pMusicStand.rotation.x=-.22
  const pSheet=new T.Mesh(new T.BoxGeometry(.56,.26,.015),fabricIvoryMat)
  pSheet.position.set(0,1.26,.80);pSheet.rotation.x=-.22
  // 3 tapered piano legs with brass casters + triple-pedal lyre
  for(const [lx,lz] of [[-.82,.88],[.82,.88],[-.22,-1.28]]){
    const leg=new T.Mesh(new T.CylinderGeometry(.075,.048,.76,10),ebonyGlossMat)
    leg.position.set(lx,.44,lz)
    const caster=new T.Mesh(new T.CylinderGeometry(.04,.04,.07,8),brassMat)
    caster.position.set(lx,.07,lz)
    pianoGroup.add(leg,caster)
  }
  const lyreBox=new T.Mesh(new T.BoxGeometry(.36,.12,.14),ebonyGlossMat)
  lyreBox.position.set(0,.22,.62)
  for(const px of [-.10,0,.10]){
    const ped=new T.Mesh(new T.BoxGeometry(.04,.03,.16),brassMat)
    ped.position.set(px,.18,.74)
    pianoGroup.add(ped)
  }
  // Tufted leather piano bench
  const benchTop=new T.Mesh(new T.BoxGeometry(1.14,.14,.46),leatherDarkMat)
  benchTop.position.set(0,.56,1.88)
  for(const [bx,bz] of [[-.48,1.70],[.48,1.70],[-.48,2.06],[.48,2.06]]){
    const bl=new T.Mesh(new T.CylinderGeometry(.034,.026,.48,8),ebonyGlossMat)
    bl.position.set(bx,.28,bz)
    pianoGroup.add(bl)
  }
  pianoGroup.add(pianoRug,pFrontBody,pTailWing,pHarp,pLid,pProp,pKeybed,pWhiteKeys,pMusicStand,pSheet,lyreBox,benchTop)
  tower.add(pianoGroup)

  // --- 7. NEW EXECUTIVE DINING SALON (+14.2, phY, -15.2) ---
  const diningGroup=new T.Group()
  diningGroup.name='Stark Penthouse Executive Dining Salon'
  diningGroup.position.set(14.2,phY,-15.2)
  const dRug=new T.Mesh(new T.BoxGeometry(6.8,.08,4.2),fabricRugMat)
  dRug.position.y=.04
  const dTop=new T.Mesh(new T.BoxGeometry(4.8,.11,1.85),walnutMat)
  dTop.position.y=.86
  const dGlass=new T.Mesh(new T.BoxGeometry(4.92,.04,1.94),smokedGlassMat)
  dGlass.position.y=.94
  for(const tx of [-1.55,1.55]){
    const legA=new T.Mesh(new T.BoxGeometry(.12,.84,1.25),brassMat)
    legA.position.set(tx,.44,0);legA.rotation.z=.22
    const legB=new T.Mesh(new T.BoxGeometry(.12,.84,1.25),brassMat)
    legB.position.set(tx,.44,0);legB.rotation.z=-.22
    diningGroup.add(legA,legB)
  }
  // Centerpiece vessel, warm table lanterns & 6 dinnerware place settings
  const dVase=new T.Mesh(new T.CylinderGeometry(.14,.20,.38,14),ceramicWhiteMat)
  dVase.position.set(0,1.15,0)
  const dFoliage=new T.Mesh(new T.DodecahedronGeometry(.24,1),plantLeafBrightMat)
  dFoliage.position.set(0,1.44,0)
  for(const lx of [-.78,.78]){
    const lampBase=new T.Mesh(new T.CylinderGeometry(.07,.09,.12,10),brassMat)
    lampBase.position.set(lx,1.02,0)
    const lampGlow=new T.Mesh(new T.CylinderGeometry(.055,.055,.16,10),warmGlow)
    lampGlow.position.set(lx,1.15,0)
    diningGroup.add(lampBase,lampGlow)
  }
  // 6 sculpted high-back dining chairs (3 north, 3 south)
  for(const side of [-1,1]){
    for(const cx of [-1.55,0,1.55]){
      const ch=new T.Group()
      ch.position.set(cx,.08,side*1.28)
      ch.rotation.y=side>0?PI:0
      for(const [lx,lz] of [[-.22,-.22],[.22,-.22],[-.22,.22],[.22,.22]]){
        const l=new T.Mesh(new T.CylinderGeometry(.024,.018,.48,8),walnutMat)
        l.position.set(lx,.24,lz)
        ch.add(l)
      }
      const st=new T.Mesh(new T.BoxGeometry(.52,.09,.50),fabricIvoryMat)
      st.position.set(0,.50,0)
      const bk=new T.Mesh(new T.BoxGeometry(.50,.56,.09),fabricIvoryMat)
      bk.position.set(0,.82,-.22);bk.rotation.x=-.08
      const bkFrame=new T.Mesh(new T.BoxGeometry(.54,.58,.05),walnutMat)
      bkFrame.position.set(0,.82,-.26);bkFrame.rotation.x=-.08
      ch.add(st,bk,bkFrame)
      diningGroup.add(ch)
      const plate=new T.Mesh(new T.CylinderGeometry(.17,.14,.02,14),ceramicWhiteMat)
      plate.position.set(cx,.975,side*.60)
      diningGroup.add(plate)
    }
  }
  diningGroup.add(dRug,dTop,dGlass,dVase,dFoliage)
  tower.add(diningGroup)

  // --- 8. ARCHITECTURAL DISPLAY CURIO CABINETS & ARC REACTOR TROPHY WALL ---
  function buildCurioShowcase(x,z,rotY,hasArcReactor){
    const curio=new T.Group()
    curio.position.set(x,phY,z);curio.rotation.y=rotY
    const back=new T.Mesh(new T.BoxGeometry(.22,4.4,5.4),walnutMat)
    back.position.set(-.34,2.2,0)
    const baseCab=new T.Mesh(new T.BoxGeometry(.96,.92,5.5),walnutMat)
    baseCab.position.set(0,.46,0)
    const topCap=new T.Mesh(new T.BoxGeometry(.96,.14,5.5),brassMat)
    topCap.position.set(0,4.46,0)
    curio.add(back,baseCab,topCap)
    for(const sz of [-2.65,-.90,.90,2.65]){
      const stile=new T.Mesh(new T.BoxGeometry(.88,4.4,.12),walnutMat)
      stile.position.set(0,2.2,sz)
      const brassEdge=new T.Mesh(new T.BoxGeometry(.05,4.3,.05),brassMat)
      brassEdge.position.set(.44,2.2,sz)
      curio.add(stile,brassEdge)
    }
    for(const sy of [1.62,2.48,3.34]){
      const sh=new T.Mesh(new T.BoxGeometry(.82,.07,5.3),titaniumLightMat)
      sh.position.set(0,sy,0)
      const shLight=new T.Mesh(new T.BoxGeometry(.05,.04,5.1),warmGlow)
      shLight.position.set(.36,sy-.04,0)
      curio.add(sh,shLight)
    }
    // Colorful hardcover book rows on outer bays
    for(const bayZ of [-1.78,1.78]){
      for(const sy of [1.66,2.52,3.38]){
        for(let bi=0;bi<6;bi++){
          const bh=.34+((bi*3)%4)*.06
          const bk=new T.Mesh(new T.BoxGeometry(.34,bh,.095),bookMats[(bi+Math.round(sy*3))%bookMats.length])
          bk.position.set(.04,sy+bh*.5,bayZ-.56+bi*.22)
          curio.add(bk)
        }
      }
    }
    if(hasArcReactor){
      // Iconic "Proof That Tony Stark Has a Heart" glass case + Mark III Gold Helmet display
      const glassCase=new T.Mesh(new T.BoxGeometry(.52,.56,.52),smokedGlassMat)
      glassCase.position.set(.08,2.0,0)
      const arcCore=new T.Mesh(new T.TorusGeometry(.14,.035,8,20),cyanGlow)
      arcCore.rotation.y=PI*.5;arcCore.position.set(.12,2.0,0)
      const arcCenter=new T.Mesh(new T.CylinderGeometry(.08,.08,.05,12),whiteCoreGlow)
      arcCenter.rotation.z=PI*.5;arcCenter.position.set(.12,2.0,0)
      const helmetPlinth=new T.Mesh(new T.CylinderGeometry(.18,.22,.10,12),titaniumDarkMat)
      helmetPlinth.position.set(.08,2.58,0)
      const helmetDome=new T.Mesh(new T.SphereGeometry(.20,14,12),redToolMat)
      helmetDome.position.set(.08,2.82,0)
      const helmetFace=new T.Mesh(new T.BoxGeometry(.16,.24,.22),brassMat)
      helmetFace.position.set(.20,2.80,0)
      const eyeL=new T.Mesh(new T.BoxGeometry(.03,.03,.06),cyanGlow)
      eyeL.position.set(.29,2.84,-.05)
      const eyeR=eyeL.clone();eyeR.position.z=.05
      const trophy=new T.Mesh(new T.CylinderGeometry(.06,.16,.48,12),brassMat)
      trophy.position.set(.08,3.62,0)
      curio.add(glassCase,arcCore,arcCenter,helmetPlinth,helmetDome,helmetFace,eyeL,eyeR,trophy)
    }else{
      // Ceramic art vessels & sculptural gold orb in East showcase
      const urn=new T.Mesh(new T.CylinderGeometry(.18,.12,.52,14),ceramicWhiteMat)
      urn.position.set(.08,1.94,0)
      const orbRing=new T.Mesh(new T.TorusGeometry(.22,.028,8,20),brassMat)
      orbRing.position.set(.08,2.84,0)
      const orbCore=new T.Mesh(new T.SphereGeometry(.12,12,10),cyanGlow)
      orbCore.position.set(.08,2.84,0)
      const award=new T.Mesh(new T.OctahedronGeometry(.22,0),brassMat)
      award.position.set(.08,3.66,0)
      curio.add(urn,orbRing,orbCore,award)
    }
    tower.add(curio)
  }
  buildCurioShowcase(-23.2,-3.6,0,true)
  buildCurioShowcase(23.2,2.2,PI,false)

  // --- 9. HI-FI VINYL JUKEBOX, RECORD CRATE & TWIN SPEAKER TOWERS (14.5, phY, 7.5) ---
  const jukeboxGroup=new T.Group()
  jukeboxGroup.name='Stark Penthouse Vinyl Jukebox & Hi-Fi'
  jukeboxGroup.position.set(14.5,phY,7.5)
  jukeboxGroup.rotation.y=-PI*.24
  const jbConsole=new T.Mesh(new T.BoxGeometry(3.2,1.02,1.25),walnutMat)
  jbConsole.position.set(0,.56,0)
  for(const [lx,lz] of [[-1.42,-.48],[1.42,-.48],[-1.42,.48],[1.42,.48]]){
    const jl=new T.Mesh(new T.CylinderGeometry(.04,.025,.14,8),brassMat)
    jl.position.set(lx,.07,lz)
    jukeboxGroup.add(jl)
  }
  const jbTop=new T.Mesh(new T.BoxGeometry(3.32,.08,1.34),titaniumLightMat)
  jbTop.position.set(0,1.10,0)
  const penthouseVinyl=new T.Group()
  penthouseVinyl.position.set(-.45,1.16,0)
  const vinylDisc=new T.Mesh(new T.CylinderGeometry(.42,.42,.03,24),obsidianFacetMat)
  const vinylLabel=new T.Mesh(new T.CylinderGeometry(.15,.15,.025,16),phMoodMat)
  vinylLabel.position.y=.028
  const vinylStripe=new T.Mesh(new T.BoxGeometry(.34,.016,.04),whiteCoreGlow)
  vinylStripe.position.set(.16,.044,0)
  const toneArm=new T.Mesh(new T.CylinderGeometry(.014,.014,.48,6),brassMat)
  toneArm.rotation.z=PI*.5;toneArm.rotation.y=.32;toneArm.position.set(.26,.06,-.24)
  penthouseVinyl.add(vinylDisc,vinylLabel,vinylStripe,toneArm)
  const jbEqBar=new T.Mesh(new T.BoxGeometry(1.18,.30,.08),phMoodMat)
  jbEqBar.position.set(.85,1.30,-.22)
  // Vinyl record crate beside console
  const crate=new T.Mesh(new T.BoxGeometry(.56,.44,.48),walnutMat)
  crate.position.set(0,.22,.98)
  for(let r=0;r<5;r++){
    const sleeve=new T.Mesh(new T.BoxGeometry(.48,.46,.03),bookMats[r%bookMats.length])
    sleeve.position.set(0,.34,.82+r*.07)
    jukeboxGroup.add(sleeve)
  }
  jukeboxGroup.add(jbConsole,jbTop,penthouseVinyl,jbEqBar,crate)
  for(const sx of [-2.28,2.28]){
    const spk=new T.Mesh(new T.BoxGeometry(.80,2.42,.86),obsidianFacetMat)
    spk.position.set(sx,1.22,0)
    const spkSide=new T.Mesh(new T.BoxGeometry(.84,2.38,.78),walnutMat)
    spkSide.position.set(sx,1.22,-.04)
    const woof1=new T.Mesh(new T.TorusGeometry(.24,.04,8,20),phMoodMat)
    woof1.position.set(sx,.82,.46)
    const woof2=new T.Mesh(new T.TorusGeometry(.18,.035,8,20),phMoodMat)
    woof2.position.set(sx,1.58,.46)
    const tweet=new T.Mesh(new T.CylinderGeometry(.07,.07,.04,12),brassMat)
    tweet.rotation.x=PI*.5;tweet.position.set(sx,2.06,.45)
    jukeboxGroup.add(spkSide,spk,woof1,woof2,tweet)
  }
  tower.add(jukeboxGroup)

  // --- 10. PANORAMIC SKYLINE OBSERVATORY TELESCOPE & STAR CHART STAND (-16.5, phY, 13.5) ---
  const scopeGroup=new T.Group()
  scopeGroup.name='Stark Penthouse Skyline Telescope'
  scopeGroup.position.set(-16.5,phY,13.5)
  scopeGroup.rotation.y=-PI*.18
  for(let i=0;i<3;i++){
    const ang=(i/3)*PI*2
    const leg=new T.Mesh(new T.CylinderGeometry(.042,.052,1.54,10),walnutMat)
    leg.position.set(cos(ang)*.34,.70,sin(ang)*.34)
    leg.rotation.z=cos(ang)*.30;leg.rotation.x=-sin(ang)*.30
    const foot=new T.Mesh(new T.CylinderGeometry(.032,.038,.12,8),brassMat)
    foot.position.set(cos(ang)*.54,.06,sin(ang)*.54)
    scopeGroup.add(leg,foot)
  }
  const scopeMount=new T.Mesh(new T.CylinderGeometry(.16,.20,.28,14),titaniumDarkMat)
  scopeMount.position.set(0,1.42,0)
  const scopeBarrel=new T.Mesh(new T.CylinderGeometry(.14,.10,2.02,18),brassMat)
  scopeBarrel.position.set(0,1.68,.18);scopeBarrel.rotation.x=PI*.44
  const scopeFinder=new T.Mesh(new T.CylinderGeometry(.036,.032,.72,10),titaniumLightMat)
  scopeFinder.position.set(.16,1.84,.16);scopeFinder.rotation.x=PI*.44
  const scopeLens=new T.Mesh(new T.CylinderGeometry(.13,.13,.06,16),cyanGlow)
  scopeLens.position.set(0,1.88,1.16);scopeLens.rotation.x=PI*.44
  // Side brass reading stand with star chart
  const chartStand=new T.Mesh(new T.CylinderGeometry(.03,.16,.95,10),brassMat)
  chartStand.position.set(1.05,.48,.22)
  const chartBoard=new T.Mesh(new T.BoxGeometry(.64,.04,.46),walnutMat)
  chartBoard.position.set(1.05,.98,.22);chartBoard.rotation.x=.32
  scopeGroup.add(scopeMount,scopeBarrel,scopeFinder,scopeLens,chartStand,chartBoard)
  tower.add(scopeGroup)

  // --- 11. NORTH GLASS WEATHER & SKY COMMAND CONSOLE (0, phY, -17.5) ---
  const skyWallGroup=new T.Group()
  skyWallGroup.name='Stark Penthouse Sky & Weather Console'
  skyWallGroup.position.set(0,phY,-17.5)
  const skyDesk=new T.Mesh(new T.BoxGeometry(6.8,1.02,1.25),titaniumDarkMat)
  skyDesk.position.set(0,.51,0)
  const skyDeskTop=new T.Mesh(new T.BoxGeometry(7.0,.09,1.35),titaniumLightMat)
  skyDeskTop.position.set(0,1.05,0)
  const skyDeskTrim=new T.Mesh(new T.BoxGeometry(6.9,.05,.06),phMoodMat)
  skyDeskTrim.position.set(0,.94,.66)
  const skyHoloTex=makeHoloScreenTexture('MANHATTAN SKYLINE // WEATHER & TIME','#5cecff')
  const skyHoloMat=new T.MeshBasicMaterial({map:skyHoloTex,transparent:true,opacity:.90,side:T.DoubleSide,toneMapped:false})
  const skyScrC=new T.Mesh(new T.PlaneGeometry(3.2,1.75),skyHoloMat)
  skyScrC.position.set(0,2.25,-.12)
  const skyScrL=new T.Mesh(new T.PlaneGeometry(1.9,1.45),skyHoloMat)
  skyScrL.position.set(-2.55,2.15,.22);skyScrL.rotation.y=.32
  const skyScrR=new T.Mesh(new T.PlaneGeometry(1.9,1.45),skyHoloMat)
  skyScrR.position.set(2.55,2.15,.22);skyScrR.rotation.y=-.32
  skyWallGroup.add(skyDesk,skyDeskTop,skyDeskTrim,skyScrC,skyScrL,skyScrR)
  tower.add(skyWallGroup)

  // --- 12. UPGRADED EXECUTIVE COMMAND DESK & LEATHER SWIVEL CHAIR (-9.6, phY, 9.8) ---
  const cmdDesk=new T.Group()
  cmdDesk.name='Stark Penthouse Command Desk'
  cmdDesk.position.set(-9.6,phY,9.8)
  const cmdLegL=new T.Mesh(new T.BoxGeometry(.42,.98,1.52),walnutMat)
  cmdLegL.position.set(-1.95,.49,0)
  const cmdLegR=cmdLegL.clone();cmdLegR.position.x=1.95
  const cmdModesty=new T.Mesh(new T.BoxGeometry(3.6,.82,.16),titaniumDarkMat)
  cmdModesty.position.set(0,.52,-.56)
  const cmdTop=new T.Mesh(new T.BoxGeometry(4.48,.10,1.74),walnutMat)
  cmdTop.position.y=1.03
  const cmdBlotter=new T.Mesh(new T.BoxGeometry(1.6,.02,.76),leatherDarkMat)
  cmdBlotter.position.set(0,1.09,.15)
  const cmdLampBase=new T.Mesh(new T.CylinderGeometry(.11,.13,.06,12),brassMat)
  cmdLampBase.position.set(-1.55,1.11,-.32)
  const cmdLampArm=new T.Mesh(new T.CylinderGeometry(.02,.02,.52,8),brassMat)
  cmdLampArm.position.set(-1.55,1.38,-.32)
  const cmdLampShade=new T.Mesh(new T.ConeGeometry(.20,.16,12),brassMat)
  cmdLampShade.position.set(-1.42,1.62,-.24)
  const cmdHolo=new T.Mesh(new T.PlaneGeometry(2.4,1.2),holoMat)
  cmdHolo.position.set(0,1.88,-.12)
  const cmdHoloSide=new T.Mesh(new T.PlaneGeometry(1.15,.85),holoMat)
  cmdHoloSide.position.set(1.52,1.72,.08);cmdHoloSide.rotation.y=-.36
  // Executive high-back leather swivel chair behind desk
  const exBase=new T.Mesh(new T.CylinderGeometry(.05,.38,.28,10),brassMat)
  exBase.position.set(0,.16,1.18)
  const exSeat=new T.Mesh(new T.BoxGeometry(.74,.14,.70),leatherDarkMat)
  exSeat.position.set(0,.52,1.18)
  const exBack=new T.Mesh(new T.BoxGeometry(.72,.96,.14),leatherDarkMat)
  exBack.position.set(0,1.04,1.48);exBack.rotation.x=.10
  cmdDesk.add(cmdLegL,cmdLegR,cmdModesty,cmdTop,cmdBlotter,cmdLampBase,cmdLampArm,cmdLampShade,cmdHolo,cmdHoloSide,exBase,exSeat,exBack)
  tower.add(cmdDesk)

  // --- 13. MULTI-MESH ARCHITECTURAL INDOOR OLIVE & FICUS TREES (6 PLANTERS) ---
  for(const [px,pz,scale] of [
    [-22.5,-17.5,1.12],[22.5,-17.5,1.12],[22.5,14.5,1.06],[-22.5,14.5,1.06],[-6.8,-17.5,.88],[7.2,-17.5,.88]
  ]){
    const tree=new T.Group()
    tree.position.set(px,phY,pz)
    const pot=new T.Mesh(new T.CylinderGeometry(.82*scale,.64*scale,1.05*scale,16),ceramicWhiteMat)
    pot.position.y=.52*scale
    const potRim=new T.Mesh(new T.TorusGeometry(.82*scale,.05*scale,8,20),brassMat)
    potRim.rotation.x=PI*.5;potRim.position.y=1.04*scale
    const soil=new T.Mesh(new T.CylinderGeometry(.76*scale,.76*scale,.08*scale,14),soilMat)
    soil.position.y=.99*scale
    const trunk=new T.Mesh(new T.CylinderGeometry(.09*scale,.16*scale,1.45*scale,8),barkMat)
    trunk.position.y=1.68*scale
    tree.add(pot,potRim,soil,trunk)
    for(const [bx,by,bz,rad,mat] of [
      [0,2.75,0,.78,plantLeafMat],[-.48,2.42,.32,.56,plantLeafBrightMat],[.46,2.52,-.26,.58,plantLeafMat],
      [.22,2.98,.38,.52,plantLeafBrightMat],[-.32,2.92,-.36,.50,plantLeafMat],[0,3.26,0,.46,plantLeafBrightMat]
    ]){
      const crown=new T.Mesh(new T.DodecahedronGeometry(rad*scale,1),mat)
      crown.position.set(bx*scale,by*scale,bz*scale)
      tree.add(crown)
    }
    tower.add(tree)
  }

  // --- 14. GRAND SCULPTURAL BRASS ATRIUM CHANDELIER & WARM PENDANT HALOS ---
  const chandelier=new T.Group()
  chandelier.name='Stark Penthouse Sculptural Atrium Chandelier'
  chandelier.position.set(0,phY+12.0,-4.0)
  for(const [rad,drop,tiltX,tiltZ] of [[2.8,-2.2,.08,-.05],[2.0,-3.2,-.10,.08],[1.2,-4.0,.06,.06]]){
    const ring=new T.Mesh(new T.TorusGeometry(rad,.055,10,36),brassMat)
    ring.rotation.set(PI*.5+tiltX,0,tiltZ);ring.position.y=drop
    const glow=new T.Mesh(new T.TorusGeometry(rad-.04,.025,8,36),warmGlow)
    glow.rotation.set(PI*.5+tiltX,0,tiltZ);glow.position.y=drop-.04
    chandelier.add(ring,glow)
    for(let c=0;c<3;c++){
      const ca=(c/3)*PI*2
      const cable=new T.Mesh(new T.CylinderGeometry(.012,.012,-drop,6),titaniumDarkMat)
      cable.position.set(cos(ca)*rad,drop*.5,sin(ca)*rad)
      chandelier.add(cable)
    }
  }
  tower.add(chandelier)

  for(const [lx,lz] of [[-12,-6],[12,-6],[-11,6],[11,6],[6.8,2.2],[14.2,-15.2]]){
    const rod=new T.Mesh(new T.CylinderGeometry(.035,.035,2.8,6),brassMat)
    rod.position.set(lx,phY+10.8,lz)
    const ring=new T.Mesh(new T.TorusGeometry(.88,.06,8,24),brassMat)
    ring.rotation.x=PI*.5;ring.position.set(lx,phY+9.38,lz)
    const innerGlow=new T.Mesh(new T.TorusGeometry(.82,.03,8,24),warmGlow)
    innerGlow.rotation.x=PI*.5;innerGlow.position.set(lx,phY+9.34,lz)
    tower.add(rod,ring,innerGlow)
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
