import * as T from 'three'

const {PI,sin,cos}=Math

function makeCanvas(w,h){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}

function seeded(seed){
  let s=(seed>>>0)||1
  return ()=>{
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

// 1. High-detail architectural curtain-wall glass facade (albedo + emissive + roughness + bump)
function makeCurtainWallMaps(){
  const c=makeCanvas(512,512)
  const e=makeCanvas(512,512)
  const r=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!e||!r||!b)return {map:null,emissiveMap:null,roughnessMap:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const ectx=e.getContext('2d')
  const rctx=r.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(201205)

  // Deep reflective sapphire-steel glass base
  const bg=ctx.createLinearGradient(0,0,0,512)
  bg.addColorStop(0,'#17334e')
  bg.addColorStop(.5,'#11273d')
  bg.addColorStop(1,'#0d1f33')
  ctx.fillStyle=bg
  ctx.fillRect(0,0,512,512)

  ectx.fillStyle='#000000'
  ectx.fillRect(0,0,512,512)

  // Glossy glass baseline roughness (~0.09)
  rctx.fillStyle='#181818'
  rctx.fillRect(0,0,512,512)

  // Neutral recessed glass plane bump
  bctx.fillStyle='#686868'
  bctx.fillRect(0,0,512,512)

  const cols=8,rows=8
  const cw=512/cols,rh=512/rows

  for(let row=0;row<rows;row++){
    const y=row*rh
    const floorLit=rng()<.68
    const warmFloor=rng()<.58
    for(let col=0;col<cols;col++){
      const x=col*cw
      // Per-pane sky reflection gradient + interior depth
      const paneGrad=ctx.createLinearGradient(x,y+10,x+cw,y+rh-4)
      const tint=rng()*.14
      paneGrad.addColorStop(0,`rgba(98,162,216,${.22+tint})`)
      paneGrad.addColorStop(.45,`rgba(26,64,98,${.26+tint*.5})`)
      paneGrad.addColorStop(1,`rgba(12,28,46,${.35+tint*.4})`)
      ctx.fillStyle=paneGrad
      ctx.fillRect(x+4,y+14,cw-8,rh-18)

      // Subtle architectural Venetian blind / interior ceiling depth
      if(rng()<.52){
        const blindH=(rh-20)*(.22+rng()*.38)
        ctx.fillStyle='rgba(15,28,42,0.42)'
        ctx.fillRect(x+4,y+14,cw-8,blindH)
      }

      // Warm / cool lit interior office spaces
      if(floorLit&&rng()<.55){
        const lum=.28+rng()*.56
        const roomCol=warmFloor
          ?`rgba(255,214,152,${lum.toFixed(2)})`
          :`rgba(148,228,255,${(lum*.85).toFixed(2)})`
        const litGrad=ectx.createLinearGradient(x,y+16,x,y+rh-4)
        litGrad.addColorStop(0,roomCol)
        litGrad.addColorStop(.55,warmFloor?`rgba(218,165,104,${(lum*.65).toFixed(2)})`:`rgba(72,176,228,${(lum*.6).toFixed(2)})`)
        litGrad.addColorStop(1,'rgba(16,28,40,0.08)')
        ectx.fillStyle=litGrad
        ectx.fillRect(x+5,y+16,cw-10,rh-20)

        // Subtle interior ceiling fixture bar
        ectx.fillStyle=warmFloor?'rgba(255,244,218,0.85)':'rgba(210,248,255,0.82)'
        ectx.fillRect(x+10,y+18,cw-20,3)
      }
    }

    // Horizontal brushed-titanium spandrel floor-slab beam
    const spGrad=ctx.createLinearGradient(0,y,0,y+14)
    spGrad.addColorStop(0,'#8ea3b8')
    spGrad.addColorStop(.35,'#4f6378')
    spGrad.addColorStop(.82,'#263444')
    spGrad.addColorStop(1,'#18222e')
    ctx.fillStyle=spGrad
    ctx.fillRect(0,y,512,14)

    // Thin glowing cyan architectural seam on every 4th floor
    if(row%4===0){
      ectx.fillStyle='rgba(82,226,255,0.52)'
      ectx.fillRect(0,y+6,512,2)
    }

    // Spandrels are satin metallic (higher roughness, raised bump)
    rctx.fillStyle='#5c5c5c'
    rctx.fillRect(0,y,512,14)
    bctx.fillStyle='#d4d4d4'
    bctx.fillRect(0,y,512,13)
    bctx.fillStyle='#323232'
    bctx.fillRect(0,y+13,512,2)
  }

  // Vertical anodized structural mullions
  for(let col=0;col<=cols;col++){
    const x=col*cw
    ctx.fillStyle='#304052'
    ctx.fillRect(x-3,0,6,512)
    ctx.fillStyle='rgba(176,204,228,0.35)'
    ctx.fillRect(x-1,0,2,512)
    rctx.fillStyle='#646464'
    rctx.fillRect(x-3,0,6,512)
    bctx.fillStyle='#c4c4c4'
    bctx.fillRect(x-3,0,6,512)
  }

  const wrap=(canvas,srgb=false)=>{
    const tex=new T.CanvasTexture(canvas)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=4
    if(srgb)tex.colorSpace=T.SRGBColorSpace
    return tex
  }
  return {
    map:wrap(c,true),
    emissiveMap:wrap(e,true),
    roughnessMap:wrap(r,false),
    bumpMap:wrap(b,false)
  }
}

// 2. Brushed Aerospace Titanium Composite Cladding (albedo + bump)
function makeTitaniumMaps(){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(88421)

  const g=ctx.createLinearGradient(0,0,512,512)
  g.addColorStop(0,'#b8c6d4')
  g.addColorStop(.5,'#98aaba')
  g.addColorStop(1,'#7d90a3')
  ctx.fillStyle=g
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#969696'
  bctx.fillRect(0,0,512,512)

  // Panel tone variation (4x4 composite aluminum-titanium sheets)
  for(let r=0;r<4;r++){
    for(let k=0;k<4;k++){
      const v=(rng()-.5)*18
      ctx.fillStyle=v>=0?`rgba(255,255,255,${(v/240).toFixed(3)})`:`rgba(20,32,46,${(-v/220).toFixed(3)})`
      ctx.fillRect(k*128+2,r*128+2,124,124)
    }
  }

  // Fine horizontal brushed grain lines
  for(let i=0;i<420;i++){
    const y=rng()*512
    const a=.03+rng()*.055
    ctx.fillStyle=rng()>.5?`rgba(255,255,255,${a})`:`rgba(32,44,58,${a})`
    ctx.fillRect(0,y,512,1)
    bctx.fillStyle=rng()>.5?'rgba(175,175,175,0.22)':'rgba(120,120,120,0.22)'
    bctx.fillRect(0,y,512,1)
  }

  // Crisp architectural panel reveal seams & chamfer highlights
  ctx.strokeStyle='rgba(28,38,52,0.72)'
  ctx.lineWidth=2.5
  bctx.strokeStyle='#242424'
  bctx.lineWidth=3.5
  for(let p=0;p<=512;p+=128){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }
  ctx.strokeStyle='rgba(240,248,255,0.34)'
  ctx.lineWidth=1.2
  for(let p=0;p<512;p+=128){
    ctx.beginPath();ctx.moveTo(p+2.5,0);ctx.lineTo(p+2.5,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p+2.5);ctx.lineTo(512,p+2.5);ctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 3. Honed Calacatta Architectural Marble (Penthouse / Lobby / Plaza Deck)
function makeMarbleMaps(dark=false){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(dark?77193:55129)

  ctx.fillStyle=dark?'#242c37':'#cfd8e2'
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#8c8c8c'
  bctx.fillRect(0,0,512,512)

  // Large-format honed stone tiles (4x4 slabs)
  for(let r=0;r<4;r++){
    for(let k=0;k<4;k++){
      const d=(rng()-.5)*18
      ctx.fillStyle=d>=0?`rgba(255,255,255,${(d/240).toFixed(3)})`:`rgba(24,32,42,${(-d/200).toFixed(3)})`
      ctx.fillRect(k*128+1,r*128+1,126,126)
    }
  }

  // Natural marble veining strokes (richer architectural contrast in daylight)
  for(let v=0;v<52;v++){
    let x=rng()*512,y=rng()*512
    ctx.beginPath()
    ctx.moveTo(x,y)
    for(let s=0;s<6;s++){
      x+=(rng()-.35)*90
      y+=(rng()-.45)*70
      ctx.lineTo(x,y)
    }
    ctx.strokeStyle=dark
      ?`rgba(162,184,208,${(.08+rng()*.10).toFixed(3)})`
      :`rgba(88,102,120,${(.12+rng()*.14).toFixed(3)})`
    ctx.lineWidth=.9+rng()*2.8
    ctx.stroke()
  }

  // Precision mitered tile grout lines
  ctx.strokeStyle=dark?'rgba(10,14,20,0.72)':'rgba(76,88,104,0.56)'
  ctx.lineWidth=2.2
  bctx.strokeStyle='#343434'
  bctx.lineWidth=2.5
  for(let p=0;p<=512;p+=128){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,4);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(4,4);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 4. Aviation Steel Launch Pad Grating + Stark Runway Striping
function makeLaunchDeckMaps(){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')

  ctx.fillStyle='#242e3b'
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#808080'
  bctx.fillRect(0,0,512,512)

  // Steel armor deck plating grid
  ctx.strokeStyle='rgba(12,16,22,0.75)'
  ctx.lineWidth=3
  bctx.strokeStyle='#222222'
  bctx.lineWidth=4
  for(let p=0;p<=512;p+=64){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }

  // Non-slip center grip ribs
  for(let y=12;y<512;y+=16){
    ctx.fillStyle='rgba(148,176,204,0.16)'
    ctx.fillRect(148,y,216,4)
    bctx.fillStyle='#b8b8b8'
    bctx.fillRect(148,y,216,4)
  }

  // Subtle industrial amber warning edge borders
  ctx.fillStyle='rgba(235,168,54,0.78)'
  ctx.fillRect(24,0,10,512)
  ctx.fillRect(478,0,10,512)
  ctx.fillStyle='rgba(82,220,255,0.55)'
  ctx.fillRect(48,0,4,512)
  ctx.fillRect(460,0,4,512)

  // Center launch chevrons
  ctx.strokeStyle='rgba(236,192,98,0.68)'
  ctx.lineWidth=8
  for(let y=88;y<460;y+=128){
    ctx.beginPath()
    ctx.moveTo(206,y-22);ctx.lineTo(256,y+18);ctx.lineTo(306,y-22)
    ctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 5. Architectural Louvered Mechanical Floor Texture
function makeLouverMaps(){
  const c=makeCanvas(256,256)
  const b=makeCanvas(256,256)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  ctx.fillStyle='#1d2734'
  ctx.fillRect(0,0,256,256)
  bctx.fillStyle='#404040'
  bctx.fillRect(0,0,256,256)
  for(let y=0;y<256;y+=10){
    ctx.fillStyle='#3b4c60'
    ctx.fillRect(0,y,256,4)
    ctx.fillStyle='#101822'
    ctx.fillRect(0,y+4,256,6)
    bctx.fillStyle='#dcdcdc'
    bctx.fillRect(0,y,256,4)
  }
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,1);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(4,1);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 6. Warm Fluted Walnut Wood Panelling (Penthouse Bar & Lobby Wall)
function makeWalnutMaps(){
  const c=makeCanvas(256,256)
  const b=makeCanvas(256,256)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(33901)
  ctx.fillStyle='#5c3a23'
  ctx.fillRect(0,0,256,256)
  bctx.fillStyle='#808080'
  bctx.fillRect(0,0,256,256)
  for(let x=0;x<256;x+=12){
    const tone=(rng()-.5)*16
    ctx.fillStyle=tone>0?'rgba(155,105,68,0.35)':'rgba(42,24,12,0.35)'
    ctx.fillRect(x,0,9,256)
    ctx.fillStyle='rgba(22,12,6,0.72)'
    ctx.fillRect(x+9,0,3,256)
    bctx.fillStyle='#c8c8c8'
    bctx.fillRect(x,0,8,256)
    bctx.fillStyle='#242424'
    bctx.fillRect(x+9,0,3,256)
  }
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,1);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(2,1);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 7. Crisp Illuminated "STARK" Architectural Typography Sign (alpha + emissive)
function makeStarkSignTexture(subtitle=false){
  const w=subtitle?1024:1024,h=subtitle?256:256
  const c=makeCanvas(w,h)
  if(!c)return null
  const ctx=c.getContext('2d')
  ctx.clearRect(0,0,w,h)

  ctx.textAlign='center'
  ctx.textBaseline='middle'
  if(subtitle){
    ctx.font='900 108px "Arial Black","Impact","Segoe UI",sans-serif'
    ctx.shadowColor='rgba(76,232,255,0.95)'
    ctx.shadowBlur=18
    ctx.fillStyle='#eafcff'
    ctx.fillText('S T A R K',w/2,98)
    ctx.shadowBlur=10
    ctx.font='700 34px "Segoe UI","Arial",sans-serif'
    ctx.fillStyle='#8cecff'
    ctx.fillText('I N D U S T R I E S',w/2,188)
  }else{
    ctx.font='900 158px "Arial Black","Impact","Segoe UI",sans-serif'
    // Crisp architectural glow halo
    ctx.shadowColor='rgba(64,224,255,0.95)'
    ctx.shadowBlur=28
    ctx.fillStyle='#f2feff'
    ctx.fillText('S T A R K',w/2,h/2+6)
    // Sharp metallic bevel stroke
    ctx.shadowBlur=0
    ctx.lineWidth=4
    ctx.strokeStyle='#7eeeff'
    ctx.strokeText('S T A R K',w/2,h/2+6)
  }
  const tex=new T.CanvasTexture(c)
  tex.anisotropy=4
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Build a sculpted chamfered octagonal tower prism (vertical extrusion along Y, UV-mapped cleanly per face!)
function makeChamferedTowerGeometry(w,h,d,chamfer=3.6,uvScaleX=1/16,uvScaleY=1/24){
  const hw=w*.5,hd=d*.5,ch=Math.min(chamfer,hw*.35,hd*.35)
  const pts=[
    [-hw+ch,-hd],[hw-ch,-hd],
    [hw,-hd+ch],[hw,hd-ch],
    [hw-ch,hd],[-hw+ch,hd],
    [-hw,hd-ch],[-hw,-hd+ch]
  ]
  const pos=[],norm=[],uv=[],idx=[]
  let v=0
  // Vertical faceted side walls (each side cleanly UV-tiled in world metres!)
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    const [x1,z1]=pts[(i+1)%pts.length]
    const dx=x1-x0,dz=z1-z0
    const len=Math.hypot(dx,dz)
    const nx=dz/len,nz=-dx/len // outward normal in XZ
    const uMax=len*uvScaleX
    const vMax=h*uvScaleY
    pos.push(
      x0,0,z0, x1,0,z1, x1,h,z1, x0,h,z0
    )
    for(let k=0;k<4;k++)norm.push(nx,0,nz)
    uv.push(0,0, uMax,0, uMax,vMax, 0,vMax)
    idx.push(v,v+2,v+1, v,v+3,v+2)
    v+=4
  }
  // Top roof cap (normal +Y, CCW from above)
  const topCenter=v
  pos.push(0,h,0);norm.push(0,1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,h,z0);norm.push(0,1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    const cur=v+i,nxt=v+((i+1)%pts.length)
    idx.push(topCenter,nxt,cur)
  }
  v+=pts.length
  // Bottom soffit cap (normal -Y, CCW from below so roof overhangs & slabs are solid underneath!)
  const botCenter=v
  pos.push(0,0,0);norm.push(0,-1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,0,z0);norm.push(0,-1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    const cur=v+i,nxt=v+((i+1)%pts.length)
    idx.push(botCenter,cur,nxt)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  return geo
}

// Sculpted cantilevered STARK architectural sign assembly (3D truss frame + backlit glowing typography)
function buildArchitecturalStarkSign(signTex,frameMat,strutMat,glowBarMat){
  const g=new T.Group()
  g.name='STARK Architectural Sign'

  // Structural horizontal steel mounting spine & diagonal truss brackets
  const spineTop=new T.Mesh(new T.BoxGeometry(22.6,.48,.48),frameMat)
  spineTop.position.set(0,2.2,-.55)
  const spineBot=new T.Mesh(new T.BoxGeometry(22.6,.48,.48),frameMat)
  spineBot.position.set(0,-2.2,-.55)
  const backingPlate=new T.Mesh(new T.BoxGeometry(21.8,4.6,.18),frameMat)
  backingPlate.position.set(0,0,-.32)
  g.add(spineTop,spineBot,backingPlate)

  for(let x=-9.5;x<=9.5;x+=3.8){
    const post=new T.Mesh(new T.BoxGeometry(.34,5.0,.92),strutMat)
    post.position.set(x,0,-.62)
    g.add(post)
  }

  // Luminous upper & lower architectural accent rails
  const railTop=new T.Mesh(new T.BoxGeometry(22.0,.14,.18),glowBarMat)
  railTop.position.set(0,2.46,-.16)
  const railBot=new T.Mesh(new T.BoxGeometry(22.0,.14,.18),glowBarMat)
  railBot.position.set(0,-2.46,-.16)
  g.add(railTop,railBot)

  // Crisp backlit STARK architectural typography plane (front + subtle emissive halo)
  const letterMat=new T.MeshStandardMaterial({
    map:signTex||null,
    emissiveMap:signTex||null,
    color:0xffffff,
    emissive:new T.Color(0x6cf2ff),
    emissiveIntensity:2.8,
    transparent:true,
    alphaTest:.08,
    roughness:.18,
    metalness:.35
  })
  const face=new T.Mesh(new T.PlaneGeometry(21.6,5.4),letterMat)
  face.position.set(0,0,.04)
  g.add(face)
  return g
}

export function buildStarkTower({phX=52,phY=156,phZ=0}={}){
  const tower=new T.Group()
  tower.name='Stark Tower'
  tower.position.set(phX,0,phZ)

  // Build crisp procedural PBR texture suite once
  const curtain=makeCurtainWallMaps()
  const titanium=makeTitaniumMaps()
  const marbleLightMaps=makeMarbleMaps(false)
  const marbleDarkMaps=makeMarbleMaps(true)
  const deckMaps=makeLaunchDeckMaps()
  const louverMaps=makeLouverMaps()
  const walnutMaps=makeWalnutMaps()
  const signTex=makeStarkSignTexture(false)
  const lobbySignTex=makeStarkSignTexture(true)

  // Rich PBR architectural materials
  const glassCurtainMat=new T.MeshPhysicalMaterial({
    map:curtain.map,
    emissiveMap:curtain.emissiveMap,
    emissive:new T.Color(0xffffff),
    emissiveIntensity:.82,
    roughnessMap:curtain.roughnessMap,
    bumpMap:curtain.bumpMap,
    bumpScale:.22,
    color:0xd8ecff,
    metalness:.46,
    roughness:.88,
    clearcoat:.95,
    clearcoatRoughness:.07
  })
  const titaniumLightMat=new T.MeshStandardMaterial({
    map:titanium.map,
    bumpMap:titanium.bumpMap,
    bumpScale:.08,
    color:0xc8d6e4,
    metalness:.86,
    roughness:.24
  })
  const titaniumDarkMat=new T.MeshStandardMaterial({
    map:titanium.map,
    bumpMap:titanium.bumpMap,
    bumpScale:.08,
    color:0x394758,
    metalness:.82,
    roughness:.32
  })
  const louverMat=new T.MeshStandardMaterial({
    map:louverMaps.map,
    bumpMap:louverMaps.bumpMap,
    bumpScale:.16,
    color:0x66788c,
    metalness:.72,
    roughness:.44
  })
  const marbleLightMat=new T.MeshStandardMaterial({
    map:marbleLightMaps.map,
    bumpMap:marbleLightMaps.bumpMap,
    bumpScale:.06,
    color:0xd2dce6,
    metalness:.12,
    roughness:.28
  })
  const marbleDarkMat=new T.MeshStandardMaterial({
    map:marbleDarkMaps.map,
    bumpMap:marbleDarkMaps.bumpMap,
    bumpScale:.06,
    color:0x627080,
    metalness:.18,
    roughness:.28
  })
  const launchDeckMat=new T.MeshStandardMaterial({
    map:deckMaps.map,
    bumpMap:deckMaps.bumpMap,
    bumpScale:.12,
    color:0xc4d0dc,
    metalness:.74,
    roughness:.36
  })
  const walnutMat=new T.MeshStandardMaterial({
    map:walnutMaps.map,
    bumpMap:walnutMaps.bumpMap,
    bumpScale:.10,
    color:0xc89a74,
    metalness:.08,
    roughness:.46
  })
  const glassAtriumMat=new T.MeshPhysicalMaterial({
    color:0x78c8ee,
    metalness:.18,
    roughness:.06,
    transparent:true,
    opacity:.30,
    clearcoat:1.0,
    clearcoatRoughness:.04
  })
  const waterPoolMat=new T.MeshPhysicalMaterial({
    color:0x1b7ca8,
    metalness:.12,
    roughness:.05,
    clearcoat:1.0,
    clearcoatRoughness:.03
  })
  const leatherMat=new T.MeshStandardMaterial({color:0x212730,metalness:.06,roughness:.58})
  const foliageMat=new T.MeshStandardMaterial({color:0x2b5d3b,metalness:.04,roughness:.76})
  const cyanGlow=new T.MeshStandardMaterial({color:0x9ef8ff,emissive:0x36dcff,emissiveIntensity:3.0})
  const warmGlow=new T.MeshStandardMaterial({color:0xffe4b8,emissive:0xffad42,emissiveIntensity:2.3})
  const redBeaconMat=new T.MeshStandardMaterial({color:0xff4438,emissive:0xff281c,emissiveIntensity:3.4})

  const structParts=[]
  const addBox=(w,h,d,x,y,z,mat,{solid=false,castShadow=false,name=''}={})=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
    m.position.set(x,y,z)
    if(name)m.name=name
    m.receiveShadow=true
    m.castShadow=castShadow
    tower.add(m)
    if(solid){
      structParts.push({
        minX:phX+x-w*.5,maxX:phX+x+w*.5,
        minY:y-h*.5,maxY:y+h*.5,
        minZ:phZ+z-d*.5,maxZ:phZ+z+d*.5
      })
    }
    return m
  }

  // =========================================================================
  // 1. WATERFRONT EAST RIVER PLAZA ISLAND & SEAWALL (y = -6.5 -> 1.2)
  // =========================================================================
  const podiumGeo=makeChamferedTowerGeometry(65,7.6,65,5.2,1/16,1/8)
  const podiumMesh=new T.Mesh(podiumGeo,marbleDarkMat)
  podiumMesh.position.y=-6.45
  podiumMesh.receiveShadow=true
  podiumMesh.name='Stark Island Seawall'
  tower.add(podiumMesh)

  const plazaDeckGeo=makeChamferedTowerGeometry(62.8,.28,62.8,4.6,1/14,1/8)
  const plazaDeck=new T.Mesh(plazaDeckGeo,marbleLightMat)
  plazaDeck.position.y=1.02
  plazaDeck.receiveShadow=true
  plazaDeck.name='Stark Plaza Marble Deck'
  tower.add(plazaDeck)

  // Glowing waterfront perimeter coping & titanium promenade curb
  for(const s of [-1,1]){
    addBox(54,.36,.85,0,1.22,s*31.1,titaniumLightMat)
    addBox(53.4,.14,.22,0,1.42,s*31.1,cyanGlow)
    addBox(.85,.36,54,s*31.1,1.22,0,titaniumLightMat)
    addBox(.22,.14,53.4,s*31.1,1.42,0,cyanGlow)
  }

  // Twin flanking architectural reflecting pools, stone planters & sculpted hedges
  for(const sx of [-22.5,22.5]){
    addBox(9.2,.32,22.5,sx,1.22,13.5,marbleDarkMat)
    addBox(8.2,.18,21.4,sx,1.34,13.5,waterPoolMat)
    addBox(8.6,.12,.22,sx,1.42,24.4,cyanGlow)
    addBox(8.6,.12,.22,sx,1.42,2.6,cyanGlow)
    // Landscaped planter beds with clipped evergreen boxwood hedges
    addBox(3.0,.82,11.5,sx+(sx>0?-6.6:6.6),1.62,19.5,marbleDarkMat)
    addBox(2.3,.92,10.6,sx+(sx>0?-6.6:6.6),2.34,19.5,foliageMat)
    addBox(2.6,.14,10.8,sx+(sx>0?-6.6:6.6),2.02,19.5,warmGlow)
  }

  // Grand South Entrance Promenade Carpet & Illuminated Approach Wayfinding
  addBox(13.4,.10,16.5,0,1.26,23.2,marbleDarkMat)
  for(const sx of [-6.5,6.5]){
    addBox(.28,.12,16.2,sx,1.30,23.2,cyanGlow)
    // Sculpted entrance light bollards
    for(let bz=17.5;bz<=29.5;bz+=4){
      addBox(.36,1.15,.36,sx+(sx>0?.8:-.8),1.78,bz,titaniumDarkMat)
      addBox(.38,.22,.38,sx+(sx>0?.8:-.8),2.28,bz,cyanGlow)
    }
  }

  // =========================================================================
  // 2. WALK-IN DOUBLE-HEIGHT PLAZA LOBBY (y = 1.2 -> 14.2)
  // =========================================================================
  // Perimeter curtain-wall atrium glass with open 13m south portal
  addBox(34,13.0,.6,0,7.7,-16.4,glassAtriumMat,{solid:true,name:'Lobby North Glass'})
  addBox(.6,13.0,32.8,-16.4,7.7,0,glassAtriumMat,{solid:true,name:'Lobby West Glass'})
  addBox(.6,13.0,32.8,16.4,7.7,0,glassAtriumMat,{solid:true,name:'Lobby East Glass'})
  addBox(10.2,13.0,.6,-11.3,7.7,16.4,glassAtriumMat,{solid:true,name:'Lobby South West Glass'})
  addBox(10.2,13.0,.6,11.3,7.7,16.4,glassAtriumMat,{solid:true,name:'Lobby South East Glass'})

  // Architectural vertical titanium curtain mullions around lobby glass
  for(let mx=-15;mx<=15;mx+=5){
    addBox(.38,13.0,.72,mx,7.7,-16.4,titaniumLightMat)
    if(Math.abs(mx)>=7)addBox(.38,13.0,.72,mx,7.7,16.4,titaniumLightMat)
  }
  for(let mz=-12;mz<=12;mz+=6){
    addBox(.72,13.0,.38,-16.4,7.7,mz,titaniumLightMat)
    addBox(.72,13.0,.38,16.4,7.7,mz,titaniumLightMat)
  }

  // Grand Cantilevered Titanium Entrance Canopy + Backlit "STARK INDUSTRIES" Frieze
  addBox(14.6,2.8,1.2,0,12.8,16.6,titaniumDarkMat,{name:'Lobby Portal Header'})
  addBox(16.8,.55,7.2,0,10.6,20.0,titaniumLightMat,{castShadow:true,name:'Lobby Entrance Canopy'})
  addBox(16.2,.24,6.4,0,10.26,20.0,glassAtriumMat)
  addBox(16.8,.16,.24,0,10.6,23.6,cyanGlow)
  if(lobbySignTex){
    const friezeMat=new T.MeshStandardMaterial({
      map:lobbySignTex,emissiveMap:lobbySignTex,color:0xffffff,
      emissive:new T.Color(0x66e8ff),emissiveIntensity:2.2,
      transparent:true,alphaTest:.08,roughness:.2
    })
    const frieze=new T.Mesh(new T.PlaneGeometry(12.2,3.05),friezeMat)
    frieze.position.set(0,12.5,17.28)
    tower.add(frieze)
  }

  // Coffered Lobby Ceiling + Warm & Cyan Linear Architectural Baffles
  addBox(33.4,.95,33.4,0,14.2,0,marbleDarkMat,{solid:true,name:'Lobby Ceiling'})
  for(let cz=-12;cz<=12;cz+=6){
    addBox(28.5,.32,.65,0,13.6,cz,titaniumDarkMat)
    addBox(27.5,.12,.22,0,13.42,cz,cz===0?cyanGlow:warmGlow)
  }

  // 8 Fluted Titanium Lobby Columns with Base Plinths & Glowing Capital Collars
  for(const cx of [-13.4,-6.4,6.4,13.4]){
    for(const cz of [-12.8,12.8]){
      const colMesh=new T.Mesh(new T.CylinderGeometry(.62,.72,12.6,12),titaniumLightMat)
      colMesh.position.set(cx,7.5,cz)
      tower.add(colMesh)
      addBox(1.6,.42,1.6,cx,1.42,cz,marbleDarkMat)
      const cap=new T.Mesh(new T.TorusGeometry(.70,.08,8,16),cyanGlow)
      cap.rotation.x=PI/2;cap.position.set(cx,13.2,cz)
      tower.add(cap)
    }
  }

  // Central Arc-Reactor Lobby Floor Medallion
  const lobbyFloorBase=new T.Mesh(new T.CylinderGeometry(3.8,4.1,.12,32),marbleDarkMat)
  lobbyFloorBase.position.set(0,1.26,2.8)
  const lobbyRingOuter=new T.Mesh(new T.RingGeometry(3.15,3.75,32),cyanGlow)
  lobbyRingOuter.rotation.x=-PI/2;lobbyRingOuter.position.set(0,1.34,2.8)
  const lobbyRingInner=new T.Mesh(new T.RingGeometry(1.45,1.82,24),warmGlow)
  lobbyRingInner.rotation.x=-PI/2;lobbyRingInner.position.set(0,1.34,2.8)
  tower.add(lobbyFloorBase,lobbyRingOuter,lobbyRingInner)

  // Sculptural Stark Reception Desk + Fluted Walnut Feature Back Wall
  addBox(10.2,1.18,2.4,0,1.82,-6.5,marbleLightMat)
  addBox(9.8,.16,2.6,0,2.44,-6.5,marbleDarkMat)
  addBox(9.6,.18,.22,0,1.35,-5.28,cyanGlow)
  addBox(13.5,8.2,.45,0,5.5,-15.5,walnutMat)
  addBox(13.8,.22,.52,0,9.65,-15.45,warmGlow)
  if(lobbySignTex){
    const wallLogo=new T.Mesh(new T.PlaneGeometry(9.6,2.4),new T.MeshStandardMaterial({
      map:lobbySignTex,emissiveMap:lobbySignTex,color:0xffffff,
      emissive:new T.Color(0x5eeeff),emissiveIntensity:2.0,transparent:true,alphaTest:.08
    }))
    wallLogo.position.set(0,6.2,-15.22)
    tower.add(wallLogo)
  }

  // Lobby Designer Lounge Pods & Illuminated Tech Display Vitrines
  for(const sx of [-10.4,10.4]){
    addBox(4.8,.78,1.75,sx,1.62,5.6,leatherMat)
    addBox(4.8,.78,1.75,sx,1.62,-1.6,leatherMat)
    addBox(3.2,.44,1.65,sx,1.45,2.0,glassAtriumMat)
    // Glowing armor/reactor showcase vitrine
    addBox(2.2,.62,2.2,sx,1.52,-10.4,titaniumDarkMat)
    addBox(1.85,2.8,1.85,sx,3.22,-10.4,glassAtriumMat)
    addBox(2.1,.28,2.1,sx,4.72,-10.4,titaniumLightMat)
    const vitrineCore=new T.Mesh(new T.OctahedronGeometry(.48,1),cyanGlow)
    vitrineCore.position.set(sx,3.1,-10.4)
    tower.add(vitrineCore)
  }

  // =========================================================================
  // 3. PANORAMIC GLASS ELEVATOR CORE (L 1.2m <-> PH 156m <-> B1 -42m)
  // =========================================================================
  const elevX=-11.5,elevZ=-9.5
  addBox(4.0,145,4.0,elevX,74.5,elevZ,glassAtriumMat,{name:'Glass Elevator Shaft'})
  for(const ex of [-2.0,2.0])for(const ez of [-2.0,2.0]){
    addBox(.36,145,.36,elevX+ex,74.5,elevZ+ez,titaniumLightMat)
  }
  // Glowing vertical guide track & animated panoramic glass elevator cab
  addBox(.16,144,.16,elevX,74.5,elevZ-1.85,cyanGlow)
  const elevCab=new T.Group()
  elevCab.position.set(elevX,phY+1.8,elevZ)
  const cabFloor=new T.Mesh(new T.BoxGeometry(3.2,.24,3.2),titaniumDarkMat)
  cabFloor.position.y=-1.6
  const cabRoof=new T.Mesh(new T.BoxGeometry(3.2,.24,3.2),titaniumLightMat)
  cabRoof.position.y=1.6
  const cabRing=new T.Mesh(new T.BoxGeometry(3.3,.14,3.3),cyanGlow)
  cabRing.position.y=1.42
  elevCab.add(cabFloor,cabRoof,cabRing)
  tower.add(elevCab)
  // Glowing terminal portals at Lobby & Penthouse
  addBox(4.2,.26,.32,elevX,4.9,elevZ+2.12,cyanGlow)
  addBox(4.2,.26,.32,elevX,phY+3.8,elevZ+2.12,cyanGlow)

  // =========================================================================
  // 4. ICONIC FACETED GLASS & TITANIUM SKYSCRAPER SHAFT (y = 14 -> 156)
  // =========================================================================
  // Tier 1 (y = 14 -> 66): Chamfered 33m x 29m sapphire curtain-wall tower
  const tier1Geo=makeChamferedTowerGeometry(33,52,29,4.2,1/16,1/24)
  const tier1=new T.Mesh(tier1Geo,glassCurtainMat)
  tier1.position.set(0,14,-1)
  tier1.castShadow=true;tier1.receiveShadow=true
  tier1.name='Stark Tower Shaft Tier 1'
  tower.add(tier1)
  structParts.push({minX:phX-16.5,maxX:phX+16.5,minY:14,maxY:66,minZ:phZ-15.5,maxZ:phZ+13.5})

  // Recessed Mechanical Louver Floor Band at y = 66 -> 70
  const mech1Geo=makeChamferedTowerGeometry(30.4,4.2,26.6,3.8,1/14,1/4)
  const mech1=new T.Mesh(mech1Geo,louverMat)
  mech1.position.set(0,66,-1.4)
  tower.add(mech1)
  const collar1Geo=makeChamferedTowerGeometry(33.4,.85,29.4,4.2,1/16,1/4)
  const collar1=new T.Mesh(collar1Geo,titaniumLightMat)
  collar1.position.set(0,65.5,-1)
  tower.add(collar1)

  // Tier 2 (y = 70 -> 118): Sleek stepped-back faceted 28m x 24.5m mid-shaft
  const tier2Geo=makeChamferedTowerGeometry(28,48,24.5,3.8,1/16,1/24)
  const tier2=new T.Mesh(tier2Geo,glassCurtainMat)
  tier2.position.set(0,70,-2)
  tier2.castShadow=true;tier2.receiveShadow=true
  tier2.name='Stark Tower Shaft Tier 2'
  tower.add(tier2)
  structParts.push({minX:phX-14,maxX:phX+14,minY:70,maxY:118,minZ:phZ-14.25,maxZ:phZ+10.25})

  // Recessed Mechanical Louver Floor Band at y = 118 -> 122
  const mech2Geo=makeChamferedTowerGeometry(25.4,4.2,22.4,3.4,1/14,1/4)
  const mech2=new T.Mesh(mech2Geo,louverMat)
  mech2.position.set(0,118,-2.4)
  tower.add(mech2)
  const collar2Geo=makeChamferedTowerGeometry(28.4,.85,24.9,3.8,1/16,1/4)
  const collar2=new T.Mesh(collar2Geo,titaniumLightMat)
  collar2.position.set(0,117.5,-2)
  tower.add(collar2)

  // Tier 3 (y = 122 -> 155.4): Tapered upper 24m x 21.5m shaft supporting the Penthouse
  const tier3Geo=makeChamferedTowerGeometry(24,33.4,21.5,3.4,1/16,1/22)
  const tier3=new T.Mesh(tier3Geo,glassCurtainMat)
  tier3.position.set(0,122,-2.5)
  tier3.castShadow=true;tier3.receiveShadow=true
  tier3.name='Stark Tower Shaft Tier 3'
  tower.add(tier3)
  structParts.push({minX:phX-12,maxX:phX+12,minY:122,maxY:155.4,minZ:phZ-13.25,maxZ:phZ+8.25})

  // Sculpted Brushed-Titanium Exterior Exoskeleton Spine Blades & Glowing Accent Channels
  // Cleanly anchored to the underside of the Penthouse cantilever slab (never piercing interior!)
  for(const [fx,fy,fz,fw,fh,fd,rz] of [
    [15.8,84,-5.5,3.2,138,9.2,.042],
    [-15.4,84,-5.5,2.6,138,8.4,-.038],
    [13.8,40,8.2,1.6,52,3.4,.02],
    [-13.8,40,8.2,1.6,52,3.4,-.02],
    [11.4,94,7.6,1.4,48,2.8,.02],
    [-11.4,94,7.6,1.4,48,2.8,-.02],
    [10.2,138,6.2,1.3,32,2.6,.018],
    [-10.2,138,6.2,1.3,32,2.6,-.018]
  ]){
    const fin=new T.Mesh(new T.BoxGeometry(fw,fh,fd),titaniumLightMat)
    fin.position.set(fx,fy,fz);fin.rotation.z=rz
    fin.castShadow=true;fin.receiveShadow=true
    tower.add(fin)
  }
  // Vertical glowing architectural light blades framing the sleek glass facade
  for(const sx of [-1,1]){
    addBox(.28,50,.32,sx*12.8,40,13.6,cyanGlow)
    addBox(.26,46,.32,sx*10.6,94,10.35,cyanGlow)
    addBox(.26,32,.32,sx*8.9,138,8.35,cyanGlow)
  }

  // =========================================================================
  // 5. STARK PENTHOUSE ATRIUM, CANTILEVERED BALCONY RUNWAY & CROWN (y=156->236)
  // =========================================================================
  // Main Penthouse Structural Floor Plate (chamfered marble slab + recessed slate inlays)
  const phSlabGeo=makeChamferedTowerGeometry(37.2,1.4,29.2,4.2,1/12,1/4)
  const phSlab=new T.Mesh(phSlabGeo,titaniumDarkMat)
  phSlab.position.set(0,phY-1.4,0)
  phSlab.castShadow=true;phSlab.receiveShadow=true
  tower.add(phSlab)
  structParts.push({minX:phX-18.6,maxX:phX+18.6,minY:phY-1.4,maxY:phY,minZ:phZ-14.6,maxZ:phZ+14.6})

  const phFloorGeo=makeChamferedTowerGeometry(35.8,.12,27.8,3.8,1/10,1/4)
  const phFloor=new T.Mesh(phFloorGeo,marbleLightMat)
  phFloor.position.set(0,phY-.08,0)
  phFloor.receiveShadow=true
  tower.add(phFloor)

  // Architectural dark-slate & brushed-titanium floor border inlays inside Penthouse
  addBox(7.2,.04,14.8,0,phY+.05,3.2,marbleDarkMat)
  addBox(34.6,.04,.65,0,phY+.05,-12.6,marbleDarkMat)
  addBox(.65,.04,24.8,-16.6,phY+.05,0,marbleDarkMat)
  addBox(.65,.04,24.8,16.6,phY+.05,0,marbleDarkMat)
  addBox(.14,.05,13.5,-3.65,phY+.055,3.4,cyanGlow)
  addBox(.14,.05,13.5,3.65,phY+.055,3.4,cyanGlow)

  // Cantilevered South Launch Pad / Balcony Runway (z = 10.5 -> 27.5)
  addBox(15.2,1.1,17.2,0,phY-.58,19.0,launchDeckMat,{solid:true,castShadow:true,name:'Penthouse Launch Runway'})
  // Dramatic angled underside structural steel V-struts supporting the cantilevered pad!
  for(const sx of [-5.8,5.8]){
    const strut=new T.Mesh(new T.BoxGeometry(1.1,18.5,1.4),titaniumLightMat)
    strut.position.set(sx,phY-7.8,15.8)
    strut.rotation.x=.64
    tower.add(strut)
    // Glowing cyan aviation edge strips & frameless glass windbreaks
    addBox(.30,.12,16.8,sx+Math.sign(sx)*1.5,phY+.04,19.0,cyanGlow)
    addBox(.14,1.25,15.8,sx+Math.sign(sx)*1.75,phY+.64,18.8,glassAtriumMat)
    for(let pz=12;pz<=26;pz+=3.5){
      addBox(.26,1.32,.26,sx+Math.sign(sx)*1.75,phY+.66,pz,titaniumLightMat)
    }
    // Mechanical Suit-Removal Gantry Arms flanking the runway entry
    const gBase=new T.Mesh(new T.BoxGeometry(1.1,.5,2.2),titaniumDarkMat)
    gBase.position.set(sx+Math.sign(sx)*.4,phY+.25,16.2)
    const gArm=new T.Mesh(new T.BoxGeometry(.36,2.8,.42),titaniumLightMat)
    gArm.position.set(sx+Math.sign(sx)*.2,phY+1.6,16.2)
    gArm.rotation.z=sx>0?.22:-.22
    const gLight=new T.Mesh(new T.BoxGeometry(.42,.18,.48),cyanGlow)
    gLight.position.set(sx-Math.sign(sx)*.15,phY+2.9,16.2)
    tower.add(gBase,gArm,gLight)
  }

  // Panoramic Floor-to-Ceiling Penthouse Glass Curtain Walls (open south to balcony!)
  addBox(35.4,10.8,.45,0,phY+5.4,-13.8,glassAtriumMat,{solid:true,name:'Penthouse North Glass'})
  addBox(.45,10.8,27.2,-17.8,phY+5.4,0,glassAtriumMat,{solid:true,name:'Penthouse West Glass'})
  addBox(.45,10.8,27.2,17.8,phY+5.4,0,glassAtriumMat,{solid:true,name:'Penthouse East Glass'})
  for(let mx=-15;mx<=15;mx+=5)addBox(.34,10.8,.58,mx,phY+5.4,-13.8,titaniumLightMat)
  for(let mz=-10;mz<=10;mz+=5){
    addBox(.58,10.8,.34,-17.8,phY+5.4,mz,titaniumLightMat)
    addBox(.58,10.8,.34,17.8,phY+5.4,mz,titaniumLightMat)
  }

  // Exterior Sculptural Penthouse Wing Ribs (strictly OUTSIDE the East/West curtain walls!)
  for(const sx of [-1,1]){
    addBox(1.2,12.4,6.4,sx*18.6,phY+5.6,-3.5,titaniumLightMat)
    addBox(.26,11.6,.28,sx*19.25,phY+5.6,-.2,cyanGlow)
  }

  // Sweeping Cantilevered Penthouse Roof Overhang & Rich Coffered Architectural Ceiling
  const phRoofGeo=makeChamferedTowerGeometry(38.4,1.6,31.2,4.4,1/12,1/4)
  const phRoof=new T.Mesh(phRoofGeo,titaniumLightMat)
  phRoof.position.set(0,phY+10.8,.6)
  phRoof.castShadow=true;phRoof.receiveShadow=true
  tower.add(phRoof)
  structParts.push({minX:phX-19.2,maxX:phX+19.2,minY:phY+10.8,maxY:phY+12.4,minZ:phZ-15,maxZ:phZ+16.2})
  // Solid dark-titanium ceiling soffit & warm walnut acoustic baffles under the Penthouse roof
  addBox(34.8,.28,27.2,0,phY+10.56,0,titaniumDarkMat)
  for(const cz of [-8,0,8]){
    addBox(30.6,.24,1.15,0,phY+10.30,cz,walnutMat)
    addBox(29.0,.10,.22,0,phY+10.14,cz,warmGlow)
  }
  // Perimeter cyan halo along South roof overhang fascia
  addBox(34.2,.20,.30,0,phY+11.2,16.25,cyanGlow)

  // Signature Asymmetric Sloped Upper Glass Crown & Mechanical Spire Array (y = 168.4 -> 236)
  const crownGeo=makeChamferedTowerGeometry(24.4,36,19.2,3.4,1/14,1/20)
  const crownMesh=new T.Mesh(crownGeo,glassCurtainMat)
  crownMesh.position.set(0,168.4,-4.2)
  crownMesh.castShadow=true;crownMesh.receiveShadow=true
  crownMesh.name='Stark Upper Crown'
  tower.add(crownMesh)
  structParts.push({minX:phX-12.2,maxX:phX+12.2,minY:168.4,maxY:204.4,minZ:phZ-13.8,maxZ:phZ+5.4})

  // --- Iconic Cantilevered "S T A R K" Architectural Signs (Upper Crown South & North!) ---
  // Mounted high & completely unobstructed above Tony's Penthouse roof overlooking Manhattan!
  const southSign=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  southSign.position.set(0,185.8,6.2)
  tower.add(southSign)
  const northSign=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  northSign.position.set(0,185.8,-14.6)
  northSign.rotation.y=PI
  tower.add(northSign)

  // Dramatic angled sculptural titanium roof-wing crest rising cleanly FROM y=168.4 up to y=214
  const wingCrest=new T.Mesh(new T.BoxGeometry(5.2,44,19.6),titaniumLightMat)
  wingCrest.position.set(11.8,191.2,-4.2)
  wingCrest.rotation.z=.11
  wingCrest.castShadow=true
  tower.add(wingCrest)
  const wingEdgeGlow=new T.Mesh(new T.BoxGeometry(.36,42,.36),cyanGlow)
  wingEdgeGlow.position.set(14.6,191.2,5.6)
  wingEdgeGlow.rotation.z=.11
  tower.add(wingEdgeGlow)

  // Crown Mechanical Louver Collar, Roof Deck & Twin Tapered Titanium Spires
  const crownMech=new T.Mesh(makeChamferedTowerGeometry(22.4,3.2,17.4,3.0,1/12,1/3),louverMat)
  crownMech.position.set(0,204.4,-4.2)
  const crownDeck=new T.Mesh(makeChamferedTowerGeometry(23.6,.8,18.4,3.2,1/12,1/3),titaniumLightMat)
  crownDeck.position.set(0,207.6,-4.2)
  crownDeck.receiveShadow=true
  tower.add(crownMech,crownDeck)
  addBox(21.4,.22,.28,0,208.45,4.9,cyanGlow)
  addBox(21.4,.22,.28,0,208.45,-13.3,cyanGlow)

  // Twin tapered communications spires with FAA aviation beacons
  const spireMain=new T.Mesh(new T.CylinderGeometry(.18,1.05,30,12),titaniumLightMat)
  spireMain.position.set(-5.8,223,-4.2)
  const spireSec=new T.Mesh(new T.CylinderGeometry(.14,.72,21,10),titaniumLightMat)
  spireSec.position.set(5.4,218.5,-4.2)
  const spireRing=new T.Mesh(new T.TorusGeometry(1.4,.12,8,20),cyanGlow)
  spireRing.rotation.x=PI/2;spireRing.position.set(-5.8,216,-4.2)
  const beaconMain=new T.Mesh(new T.SphereGeometry(.55,12,10),redBeaconMat)
  beaconMain.position.set(-5.8,238.4,-4.2)
  const beaconSec=new T.Mesh(new T.SphereGeometry(.42,10,8),redBeaconMat)
  beaconSec.position.set(5.4,229.3,-4.2)
  tower.add(spireMain,spireSec,spireRing,beaconMain,beaconSec)

  // =========================================================================
  // 6. HIGH-DETAIL INTERACTIVE PENTHOUSE INTERIOR FURNISHINGS (y = 156)
  // =========================================================================
  // 1. Central Holographic Stark Lab Table (world 52, 156, -3.5)
  const holoBase=new T.Mesh(new T.CylinderGeometry(2.7,3.15,1.02,28),titaniumDarkMat)
  holoBase.position.set(0,phY+.51,-3.5)
  const holoGlassTop=new T.Mesh(new T.CylinderGeometry(2.85,2.85,.10,28),glassAtriumMat)
  holoGlassTop.position.set(0,phY+1.06,-3.5)
  const holoRing=new T.Mesh(new T.TorusGeometry(2.55,.09,8,32),cyanGlow)
  holoRing.rotation.x=PI/2;holoRing.position.set(0,phY+1.12,-3.5)
  const holoCore=new T.Group()
  holoCore.position.set(0,phY+2.28,-3.5)
  const holoOrb=new T.Mesh(new T.OctahedronGeometry(.78,1),cyanGlow)
  const holoOrbitA=new T.Mesh(new T.TorusGeometry(1.35,.045,8,28),cyanGlow)
  const holoOrbitB=new T.Mesh(new T.TorusGeometry(1.05,.04,8,24),warmGlow)
  holoOrbitB.rotation.x=PI*.38;holoOrbitB.rotation.y=PI*.25
  holoCore.add(holoOrb,holoOrbitA,holoOrbitB)
  tower.add(holoBase,holoGlassTop,holoRing,holoCore)

  // 2. Sculpted Stark Bar (world 61.8, 156, -4.5)
  addBox(4.8,1.12,7.6,10.8,phY+.56,-4.5,walnutMat)
  addBox(5.2,.18,8.0,10.8,phY+1.20,-4.5,marbleLightMat)
  addBox(.18,.18,7.4,8.38,phY+1.05,-4.5,warmGlow)
  // Backlit walnut & glass bar liquor display wall
  addBox(.65,5.8,7.8,15.6,phY+2.9,-4.5,walnutMat)
  for(const sy of [1.8,2.9,4.0]){
    addBox(.55,.10,6.8,15.1,phY+sy,-4.5,glassAtriumMat)
    addBox(.12,.08,6.6,15.26,phY+sy+.06,-4.5,warmGlow)
  }
  // 4 Sculpted Chrome & Leather Barstools
  for(const bz of [-7.0,-5.3,-3.6,-1.9]){
    const stem=new T.Mesh(new T.CylinderGeometry(.08,.36,.78,12),titaniumLightMat)
    stem.position.set(7.2,phY+.39,bz)
    const seat=new T.Mesh(new T.CylinderGeometry(.42,.38,.14,14),leatherMat)
    seat.position.set(7.2,phY+.82,bz)
    tower.add(stem,seat)
  }

  // 3. Executive Glass Command Desk (world 43.5, 156, 4.2)
  addBox(5.0,.96,2.2,-8.5,phY+.48,4.2,titaniumDarkMat)
  addBox(5.3,.12,2.45,-8.5,phY+1.02,4.2,glassAtriumMat)
  for(const [ox,ry] of [[-1.6,.24],[0,0],[1.6,-.24]]){
    const mon=new T.Mesh(new T.BoxGeometry(1.42,.92,.06),glassAtriumMat)
    mon.position.set(-8.5+ox,phY+1.66,3.45+Math.abs(ox)*.18)
    mon.rotation.y=ry
    const monEdge=new T.Mesh(new T.BoxGeometry(1.44,.07,.08),cyanGlow)
    monEdge.position.set(-8.5+ox,phY+2.14,3.45+Math.abs(ox)*.18)
    monEdge.rotation.y=ry
    tower.add(mon,monEdge)
  }

  // 4. Articulated Dum-E Robotic Assistant
  const dumE=new T.Group()
  dumE.position.set(-6.4,phY,9.2)
  const dumBase=new T.Mesh(new T.CylinderGeometry(.75,.92,.48,16),titaniumDarkMat)
  dumBase.position.y=.24
  const dumTurret=new T.Mesh(new T.CylinderGeometry(.48,.58,.42,14),titaniumLightMat)
  dumTurret.position.y=.64
  const dumArmA=new T.Mesh(new T.BoxGeometry(.26,1.65,.26),titaniumLightMat)
  dumArmA.position.set(-.14,1.35,0);dumArmA.rotation.z=.22
  const dumJoint=new T.Mesh(new T.SphereGeometry(.22,12,10),warmGlow)
  dumJoint.position.set(-.34,2.10,0)
  const dumArmB=new T.Mesh(new T.BoxGeometry(.20,1.32,.20),titaniumLightMat)
  dumArmB.position.set(-.45,2.55,.32);dumArmB.rotation.x=.55
  dumE.add(dumBase,dumTurret,dumArmA,dumJoint,dumArmB)
  tower.add(dumE)

  // 5. Designer Penthouse Sectional Lounge, Coffee Table & Potted Olive Trees
  addBox(7.2,.82,2.2,9.4,phY+.41,6.2,leatherMat)
  addBox(7.2,.68,.42,9.4,phY+1.06,7.1,leatherMat)
  addBox(2.2,.82,6.2,12.3,phY+.41,2.4,leatherMat)
  addBox(.42,.68,6.2,13.2,phY+1.06,2.4,leatherMat)
  addBox(3.6,.38,2.2,8.4,phY+.20,2.6,glassAtriumMat)
  addBox(3.4,.08,2.0,8.4,phY+.05,2.6,titaniumDarkMat)

  for(const [tx,tz] of [[-14.5,10.5],[14.8,10.5],[-14.5,-10.5],[14.8,-10.5]]){
    const pot=new T.Mesh(new T.CylinderGeometry(.72,.58,1.15,12),marbleDarkMat)
    pot.position.set(tx,phY+.58,tz)
    const canopy=new T.Mesh(new T.DodecahedronGeometry(1.18,1),foliageMat)
    canopy.position.set(tx,phY+2.05,tz)
    tower.add(pot,canopy)
  }

  function update(time){
    holoCore.rotation.y=time*.85
    holoOrbitA.rotation.x=time*.65
    holoOrbitB.rotation.z=-time*.55
    holoCore.position.y=phY+2.28+sin(time*2.1)*.12
    dumE.rotation.y=sin(time*.7)*.38
    // Smooth architectural glass elevator cab animation along the shaft
    elevCab.position.y=78+sin(time*.22)*72
  }

  return {
    tower,
    structParts,
    elevX,
    elevZ,
    update
  }
}
