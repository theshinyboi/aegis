import * as T from 'three'
import {quantizeGeometry} from './engine-opt.js'

// Procedural GPU-Instanced Environment & Atmosphere Dressing.
// Uses seeded deterministic PRNG, paired InstancedMeshes (zero draw-call bloat),
// per-instance scale & color tint variation, strict terrain grounding,
// and computeBoundingSphere() so nothing ever pops out of the frustum.

function seeded(seed){
  let s=(seed>>>0)||1
  return ()=>{
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

export function generateArcticPlacements({
  treeCount=240,
  boulderCount=210,
  crystalCount=150,
  pylonCount=48,
  heightFn=()=>0
}={}){
  const rand=seeded(0xA17C71C)
  const trees=[]
  const boulders=[]
  const crystals=[]
  const pylons=[]

  const inClearZone=(x,z)=>{
    // Keep hangar apron (0,-28 r=62) and frozen lake (82,72 r=74) completely clear
    if(Math.hypot(x,z+28)<66)return true
    if(Math.hypot(x-82,z-72)<76)return true
    return false
  }

  let tries=0
  while(trees.length<treeCount&&tries<treeCount*8){
    tries++
    const a=rand()*Math.PI*2
    const r=72+Math.sqrt(rand())*265
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    if(inClearZone(x,z))continue
    const y=heightFn(x,z)
    if(y>34)continue
    trees.push({
      x,y,z,
      yaw:rand()*Math.PI*2,
      scale:0.8+rand()*0.65,
      tint:0.84+rand()*0.30
    })
  }

  tries=0
  while(boulders.length<boulderCount&&tries<boulderCount*6){
    tries++
    const a=rand()*Math.PI*2
    const r=60+rand()*310
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    if(Math.hypot(x,z+28)<58)continue
    if(Math.hypot(x-82,z-72)<66)continue
    const y=heightFn(x,z)
    boulders.push({
      x,y:y-0.35,z,
      rx:(rand()-0.5)*0.4,ry:rand()*Math.PI*2,rz:(rand()-0.5)*0.4,
      sx:1.0+rand()*2.4,sy:0.65+rand()*1.45,sz:1.0+rand()*2.2,
      tint:0.78+rand()*0.34
    })
  }

  tries=0
  while(crystals.length<crystalCount&&tries<crystalCount*6){
    tries++
    const nearLake=rand()<0.48
    const a=rand()*Math.PI*2
    const x=nearLake?82+Math.cos(a)*(68+rand()*26):Math.cos(a)*(85+rand()*220)
    const z=nearLake?72+Math.sin(a)*(68+rand()*26):Math.sin(a)*(85+rand()*220)
    if(Math.hypot(x,z+28)<58)continue
    const y=heightFn(x,z)
    crystals.push({
      x,y:y-0.25,z,
      rx:(rand()-0.5)*0.32,ry:rand()*Math.PI*2,rz:(rand()-0.5)*0.32,
      scale:0.75+rand()*1.8,
      tint:0.85+rand()*0.25
    })
  }

  // Runway & perimeter marker pylons ringing the Arctic hangar apron
  for(let i=0;i<pylonCount;i++){
    const a=(i/pylonCount)*Math.PI*2
    const r=54.5
    const x=Math.cos(a)*r,z=-28+Math.sin(a)*r
    pylons.push({x,y:3.25,z,yaw:a,amber:i%4===0})
  }

  return {trees,boulders,crystals,pylons}
}

export function generateCityIslandPlacements({
  phX=52,phZ=144,
  buoyCount=44,
  solarCount=72,
  stanchionCount=64,
  moteCount=180
}={}){
  const rand=seeded(0x57A8C1)
  const buoys=[]
  const solar=[]
  const stanchions=[]
  const motes=[]

  // Navigation channel buoys strictly in the East River waterway (never on dry Manhattan blocks)
  const riverBuoys=Math.max(1,Math.floor(buoyCount/2))
  for(let i=0;i<riverBuoys;i++){
    const u=(i/(riverBuoys-1))*2-1
    const side=i%2===0?1:-1
    buoys.push({
      x:u*340,
      y:-4.85,
      z:side*48,
      phase:rand()*Math.PI*2,
      roxxon:false
    })
  }

  // Plaza solar collector arrays flanking Stark Plaza edge inside dry-land block bounds
  const starkSolar=Math.min(24,solarCount)
  for(let i=0;i<starkSolar;i++){
    const side=i<12?-1:1
    const idx=i%12
    solar.push({
      x:phX+side*(34.8+(idx%2)*2.0),
      y:1.25,
      z:phZ-20+Math.floor(idx/2)*6.8,
      yaw:side<0?Math.PI*.5:-Math.PI*.5,
      scale:1.0
    })
  }

  // Perimeter plaza safety stanchions fitting cleanly inside the 80m dry-land plaza
  for(let i=0;i<stanchionCount;i++){
    const perSide=stanchionCount/4
    const side=Math.floor(i/perSide)
    const t=((i%perSide)/(perSide-1))*2-1
    let x=phX,z=phZ
    if(side===0){x=phX+t*38.6;z=phZ-38.6}
    else if(side===1){x=phX+t*38.6;z=phZ+38.6}
    else if(side===2){x=phX-38.6;z=phZ+t*38.6}
    else{x=phX+38.6;z=phZ+t*38.6}
    // Leave wide front entrance opening clear on south side
    if(side===1&&Math.abs(t)<0.42)continue
    stanchions.push({x,y:1.2,z})
  }

  // Ambient drifting atmospheric dust/arc motes around Stark Tower
  for(let i=0;i<moteCount;i++){
    motes.push({
      x:(rand()-0.5)*136,
      y:2+rand()*295,
      z:(rand()-0.5)*136,
      speed:0.3+rand()*0.9,
      phase:rand()*Math.PI*2,
      scale:0.09+rand()*0.18,
      cyan:rand()<0.7
    })
  }

  return {buoys,solar,stanchions,motes}
}

export function buildProceduralInstancing({
  arcticMapGroup,cityGroup,
  arcticTerrainHeight,
  phX=52,phZ=0,
  includeStarkTower=true,
  materials={}
}={}){
  const dummy=new T.Object3D()
  const color=new T.Color()
  const animated=[]
  let quantizedBytesSaved=0
  const qGeo=g=>{
    const r=quantizeGeometry(g,{quantizePosition:true,quantizeNormal:true,quantizeUv:true})
    quantizedBytesSaved+=r.savedBytes||0
    return g
  }
  let arcticForestLod0=[]

  // ----- ARCTIC INSTANCED PROPS -----
  const arcticData=arcticMapGroup?generateArcticPlacements({heightFn:arcticTerrainHeight}):{trees:[],boulders:[],crystals:[],pylons:[]}
  if(arcticMapGroup){
    // 1. Multi-tier alpine pine trees (trunk + lower bough + upper bough = 3 crisp instanced draws)
    const tn=arcticData.trees.length
    const trunkGeo=qGeo(new T.CylinderGeometry(.24,.42,4.4,6).translate(0,2.2,0))
    const boughGeoA=qGeo(new T.ConeGeometry(2.6,5.8,7).translate(0,5.2,0))
    const boughGeoB=qGeo(new T.ConeGeometry(1.9,4.8,7).translate(0,8.2,0))
    const trunkMat=new T.MeshStandardMaterial({color:0x4b382a,roughness:.92,metalness:.04})
    const pineMat=new T.MeshStandardMaterial({color:0x2b5a4d,roughness:.84,metalness:.02})
    const snowCapMat=new T.MeshStandardMaterial({color:0xddeef8,roughness:.78,metalness:.04})

    const trunks=new T.InstancedMesh(trunkGeo,trunkMat,tn)
    const boughsA=new T.InstancedMesh(boughGeoA,pineMat,tn)
    const boughsB=new T.InstancedMesh(boughGeoB,snowCapMat,tn)
    trunks.name='Arctic Instanced Pine Trunks'
    boughsA.name='Arctic Instanced Pine Canopy'
    boughsB.name='Arctic Instanced Pine Snowcaps'
    for(let i=0;i<tn;i++){
      const p=arcticData.trees[i]
      dummy.position.set(p.x,p.y-0.3,p.z)
      dummy.rotation.set(0,p.yaw,0)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      trunks.setMatrixAt(i,dummy.matrix)
      boughsA.setMatrixAt(i,dummy.matrix)
      boughsB.setMatrixAt(i,dummy.matrix)
      color.setRGB(0.22*p.tint,0.44*p.tint,0.38*p.tint)
      boughsA.setColorAt(i,color)
      color.setRGB(0.86*p.tint,0.93*p.tint,1.0)
      boughsB.setColorAt(i,color)
    }
    for(const im of [trunks,boughsA,boughsB]){
      im.instanceMatrix.needsUpdate=true
      if(im.instanceColor)im.instanceColor.needsUpdate=true
      im.computeBoundingSphere()
      im.receiveShadow=true
      arcticMapGroup.add(im)
    }
    arcticForestLod0=[trunks,boughsA,boughsB]

    // 2. Basalt & snow-dusted boulders
    const bn=arcticData.boulders.length
    const rockGeo=qGeo(new T.DodecahedronGeometry(1.4,0))
    const rockMat=materials.rock||new T.MeshStandardMaterial({color:0x607284,roughness:.88,metalness:.10})
    const rocks=new T.InstancedMesh(rockGeo,rockMat,bn)
    rocks.name='Arctic Instanced Boulders'
    for(let i=0;i<bn;i++){
      const p=arcticData.boulders[i]
      dummy.position.set(p.x,p.y,p.z)
      dummy.rotation.set(p.rx,p.ry,p.rz)
      dummy.scale.set(p.sx,p.sy,p.sz)
      dummy.updateMatrix()
      rocks.setMatrixAt(i,dummy.matrix)
      color.setRGB(0.42*p.tint,0.50*p.tint,0.58*p.tint)
      rocks.setColorAt(i,color)
    }
    rocks.instanceMatrix.needsUpdate=true
    if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true
    rocks.computeBoundingSphere()
    rocks.receiveShadow=true
    arcticMapGroup.add(rocks)

    // 3. Glacial ice crystal clusters
    const cn=arcticData.crystals.length
    const crysGeo=qGeo(new T.OctahedronGeometry(1.1,0).scale(0.65,2.4,0.65).translate(0,1.6,0))
    const crysMat=materials.ice||new T.MeshPhysicalMaterial({color:0x92dcff,metalness:.18,roughness:.12,clearcoat:.9,emissive:0x1b5a8a,emissiveIntensity:.35})
    const crystals=new T.InstancedMesh(crysGeo,crysMat,cn)
    crystals.name='Arctic Instanced Ice Crystals'
    for(let i=0;i<cn;i++){
      const p=arcticData.crystals[i]
      dummy.position.set(p.x,p.y,p.z)
      dummy.rotation.set(p.rx,p.ry,p.rz)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      crystals.setMatrixAt(i,dummy.matrix)
      color.setRGB(0.65*p.tint,0.88*p.tint,1.0)
      crystals.setColorAt(i,color)
    }
    crystals.instanceMatrix.needsUpdate=true
    if(crystals.instanceColor)crystals.instanceColor.needsUpdate=true
    crystals.computeBoundingSphere()
    arcticMapGroup.add(crystals)

    // 4. Hangar apron illuminated beacon pylons
    const pn=arcticData.pylons.length
    const postGeo=qGeo(new T.CylinderGeometry(.14,.18,1.35,6).translate(0,.675,0))
    const capGeo=qGeo(new T.BoxGeometry(.26,.22,.26).translate(0,1.42,0))
    const postMat=new T.MeshStandardMaterial({color:0x2b3644,metalness:.8,roughness:.35})
    const capMat=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:2.6})
    const posts=new T.InstancedMesh(postGeo,postMat,pn)
    const caps=new T.InstancedMesh(capGeo,capMat,pn)
    posts.name='Arctic Instanced Apron Pylons'
    caps.name='Arctic Instanced Apron Beacons'
    for(let i=0;i<pn;i++){
      const p=arcticData.pylons[i]
      dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(1)
      dummy.updateMatrix()
      posts.setMatrixAt(i,dummy.matrix)
      caps.setMatrixAt(i,dummy.matrix)
      color.setHex(p.amber?0xffa438:0x4ceeff)
      caps.setColorAt(i,color)
    }
    posts.instanceMatrix.needsUpdate=true;caps.instanceMatrix.needsUpdate=true
    if(caps.instanceColor)caps.instanceColor.needsUpdate=true
    posts.computeBoundingSphere();caps.computeBoundingSphere()
    arcticMapGroup.add(posts,caps)
  }

  // ----- MANHATTAN / STARK ISLAND INSTANCED PROPS -----
  const cityData=generateCityIslandPlacements({phX,phZ})
  let moteMesh=null
  let buoyBase=null,buoyLamp=null
  if(cityGroup){
    // 1. Floating navigation buoys around Stark Island
    const bn=cityData.buoys.length
    const bGeo=qGeo(new T.CylinderGeometry(.55,.85,1.2,8).translate(0,.4,0))
    const lGeo=qGeo(new T.SphereGeometry(.32,8,6).translate(0,1.55,0))
    const bMat=new T.MeshStandardMaterial({color:0x2b3642,metalness:.75,roughness:.36})
    const lMat=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:3.0})
    buoyBase=new T.InstancedMesh(bGeo,bMat,bn)
    buoyLamp=new T.InstancedMesh(lGeo,lMat,bn)
    buoyBase.name='Harbor Instanced Buoy Hulls'
    buoyLamp.name='Harbor Instanced Buoy Beacons'
    for(let i=0;i<bn;i++){
      const p=cityData.buoys[i]
      dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1)
      dummy.updateMatrix()
      buoyBase.setMatrixAt(i,dummy.matrix)
      buoyLamp.setMatrixAt(i,dummy.matrix)
      color.setHex(p.roxxon?0xff3b2f:0x4ceeff)
      buoyLamp.setColorAt(i,color)
    }
    buoyBase.instanceMatrix.needsUpdate=true;buoyLamp.instanceMatrix.needsUpdate=true
    if(buoyLamp.instanceColor)buoyLamp.instanceColor.needsUpdate=true
    buoyBase.frustumCulled=false;buoyLamp.frustumCulled=false
    cityGroup.add(buoyBase,buoyLamp)

    if(includeStarkTower){
      // 2. Solar collector panels on Stark Plaza
      const sn=cityData.solar.length
      const panelGeo=qGeo(new T.BoxGeometry(2.8,.12,1.9).rotateX(-0.34).translate(0,.7,0))
      const panelMat=new T.MeshPhysicalMaterial({color:0x102845,metalness:.82,roughness:.16,clearcoat:.9,clearcoatRoughness:.08})
      const panels=new T.InstancedMesh(panelGeo,panelMat,sn)
      panels.name='Instanced Solar Arrays'
      for(let i=0;i<sn;i++){
        const p=cityData.solar[i]
        dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale)
        dummy.updateMatrix()
        panels.setMatrixAt(i,dummy.matrix)
      }
      panels.instanceMatrix.needsUpdate=true
      panels.computeBoundingSphere()
      cityGroup.add(panels)

      // 3. Stark Plaza perimeter architectural bollards / stanchions
      const stn=cityData.stanchions.length
      if(stn>0){
        const sGeo=qGeo(new T.CylinderGeometry(.12,.16,1.05,8).translate(0,.525,0))
        const sMat=new T.MeshStandardMaterial({color:0x607288,metalness:.88,roughness:.24})
        const stanchions=new T.InstancedMesh(sGeo,sMat,stn)
        stanchions.name='Stark Plaza Instanced Stanchions'
        for(let i=0;i<stn;i++){
          const p=cityData.stanchions[i]
          dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1)
          dummy.updateMatrix()
          stanchions.setMatrixAt(i,dummy.matrix)
        }
        stanchions.instanceMatrix.needsUpdate=true
        stanchions.computeBoundingSphere()
        cityGroup.add(stanchions)
      }

      // 4. Ambient drifting atmospheric motes around Stark Tower (zero-GC animation)
      const mn=cityData.motes.length
      const mGeo=qGeo(new T.OctahedronGeometry(.5,0))
      const mMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.58,blending:T.AdditiveBlending,depthWrite:false})
      moteMesh=new T.InstancedMesh(mGeo,mMat,mn)
      moteMesh.name='Stark Tower Atmospheric Motes'
      moteMesh.frustumCulled=false
      for(let i=0;i<mn;i++){
        const p=cityData.motes[i]
        dummy.position.set(phX+p.x,p.y,phZ+p.z);dummy.scale.setScalar(p.scale);dummy.updateMatrix()
        moteMesh.setMatrixAt(i,dummy.matrix)
        color.setHex(p.cyan?0x72eeff:0xffcf78)
        moteMesh.setColorAt(i,color)
      }
      moteMesh.instanceMatrix.needsUpdate=true
      if(moteMesh.instanceColor)moteMesh.instanceColor.needsUpdate=true
      cityGroup.add(moteMesh)
      animated.push({buoyBase,buoyLamp,moteMesh})
    }else{
      animated.push({buoyBase,buoyLamp})
    }
  }

  let buoyTimer=0
  function update(time,inArctic=false){
    // Lightly animate bobbing buoys & drifting atmospheric motes (skipped outside city)
    if(inArctic||!cityGroup)return
    buoyTimer+=1
    if(buoyBase&&buoyLamp&&buoyTimer%3===0){
      const bn=cityData.buoys.length
      const ba=buoyBase.instanceMatrix.array,la=buoyLamp.instanceMatrix.array
      for(let i=0;i<bn;i++){
        const p=cityData.buoys[i]
        const bob=Math.sin(time*1.6+p.phase)*0.22
        const tilt=Math.sin(time*1.2+p.phase)*0.08
        const cx=Math.cos(tilt),sx=Math.sin(tilt),cz=Math.cos(tilt*.7),sz=Math.sin(tilt*.7)
        const o=i*16
        ba[o]=la[o]=cz;      ba[o+1]=la[o+1]=sz;      ba[o+2]=la[o+2]=0;     ba[o+3]=la[o+3]=0
        ba[o+4]=la[o+4]=-sz*cx; ba[o+5]=la[o+5]=cz*cx; ba[o+6]=la[o+6]=sx;   ba[o+7]=la[o+7]=0
        ba[o+8]=la[o+8]=sz*sx;  ba[o+9]=la[o+9]=-cz*sx;ba[o+10]=la[o+10]=cx; ba[o+11]=la[o+11]=0
        ba[o+12]=la[o+12]=p.x;  ba[o+13]=la[o+13]=p.y+bob; ba[o+14]=la[o+14]=p.z; ba[o+15]=la[o+15]=1
      }
      buoyBase.instanceMatrix.needsUpdate=true
      buoyLamp.instanceMatrix.needsUpdate=true
    }
    if(moteMesh&&buoyTimer%3===1){
      const mn=cityData.motes.length
      const ma=moteMesh.instanceMatrix.array
      for(let i=0;i<mn;i++){
        const p=cityData.motes[i]
        const sc=p.scale*(0.75+0.35*Math.sin(time*2.2+p.phase))
        const o=i*16
        ma[o]=sc; ma[o+1]=0; ma[o+2]=0; ma[o+3]=0
        ma[o+4]=0; ma[o+5]=sc; ma[o+6]=0; ma[o+7]=0
        ma[o+8]=0; ma[o+9]=0; ma[o+10]=sc; ma[o+11]=0
        ma[o+12]=phX+p.x+Math.sin(time*0.35*p.speed+p.phase)*4.5
        ma[o+13]=p.y+Math.cos(time*0.42*p.speed+p.phase)*3.2
        ma[o+14]=phZ+p.z+Math.cos(time*0.30*p.speed+p.phase*1.3)*4.5
        ma[o+15]=1
      }
      moteMesh.instanceMatrix.needsUpdate=true
    }
  }

  return {
    update,
    arcticForestLod0,
    quantizedBytesSaved,
    stats:()=>({
      arcticTrees:arcticData.trees.length,
      arcticBoulders:arcticData.boulders.length,
      arcticCrystals:arcticData.crystals.length,
      arcticPylons:arcticData.pylons.length,
      buoys:cityData.buoys.length,
      solar:cityData.solar.length,
      stanchions:cityData.stanchions.length,
      motes:cityData.motes.length,
      instancedMeshes:animated.length,
      quantizedBytesSaved
    })
  }
}
