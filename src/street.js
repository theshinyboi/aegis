import * as T from 'three'
export async function makeRain(scene,city){
 const maps=await Promise.all(JSON.parse(document.getElementById('street').textContent).map(src=>new T.TextureLoader().loadAsync(src)))
 for(let i=0;i<3;i++){let t=maps[i];t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
 const target=new T.WebGLRenderTarget(896,512,{type:T.HalfFloatType})
 const tilt=new T.Matrix4(),vertical=new T.Vector3(),forward=new T.Vector3(),mirror=new T.PerspectiveCamera()
 const climate=scene.userData.climate
 const active={value:0},textures={...climate,asphalt:{value:maps[0]},roadBump:{value:maps[1]},roadRough:{value:maps[2]},reflectedRoad:{value:target.texture},mirrorMatrix:{value:tilt},wet:active}
 const plane=new T.Plane()
 const materials=new Set([city.pavement,city.divot])
 for(const mat of materials){
   const prev=mat.onBeforeCompile
   mat.customProgramCacheKey=()=>mat===city.pavement?'main-wet':'scorched-road'
   mat.onBeforeCompile=(shader,renderer)=>{
     prev.call(mat,shader,renderer)
     Object.assign(shader.uniforms,textures)
     shader.vertexShader='varying vec3 streetCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       streetCoord=(modelMatrix*vec4(position,1.)).xyz;`)
     shader.fragmentShader='varying vec3 streetCoord; uniform sampler2D asphalt,roadBump,roadRough,reflectedRoad;uniform mat4 mirrorMatrix;uniform float wet,wetness,rain,clock;uniform vec3 sunDir;\n'+shader.fragmentShader
     .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 roadUv=streetCoord.xz/4.5;
      float grain=texture2D(asphalt,roadUv).g;
      vec2 slopes=texture2D(roadBump,roadUv).xy-.5;
      float roughRock=texture2D(roadRough,roadUv).r;
      float stain=texture2D(asphalt,streetCoord.xz/51.3).r;
      float stain2=texture2D(asphalt,streetCoord.zx/73.3).r;
      float distToCam=length(cameraPosition-streetCoord);
      vec2 blocks=mod(vec2(streetCoord.x,abs(streetCoord.z)-92.)+52.,104.)-52.;
      float isRoad=1.-step(9.,min(abs(blocks.x),abs(blocks.y)));
      float coat=isRoad*(1.-smoothstep(.0,.13,abs(streetCoord.y)));
      float wetMask=smoothstep(.04,.22,wetness);
      float pools=0.;
      float blend=0.;
      if(coat*wetMask>.002){
        float patchiness=sin(streetCoord.x*.31+sin(streetCoord.z*.48))*.34+sin(streetCoord.z*.38+sin(streetCoord.x*.44))*.28+sin(dot(streetCoord.xz,vec2(.14,.22)))*.24;
        pools=smoothstep(.04,.66,patchiness+(stain-stain2)*1.65+.22*(grain-.48));
        blend=coat*wetMask*mix(.0,.78,wetness)*pools*(1.-.42*smoothstep(.16,.33,diffuseColor.g));
      }
      // Bevels, worn thermoplastic, sealed joints and wheel polishing all
      // follow the street grid and fade out before they become subpixel.
      vec2 curb=abs(blocks);
      float across=min(curb.x,curb.y),along=max(curb.x,curb.y);
      float detail=(1.-smoothstep(37.,95.,distToCam))*(1.-smoothstep(.025,.19,abs(streetCoord.y)));
      vec2 slab=mod(curb-9.25,2.25);
      vec2 seam=min(slab,2.25-slab);
      float groove=min(seam.x,seam.y);
      float pavementMask=step(9.23,across)*step(across,14.4);
      float rut=abs(mod(across,4.)-2.);
      float abrasion=1.-smoothstep(.09,.4,abs(rut-.84));
      float binder=smoothstep(.035,.104,abs(across-4.04+.136*(grain-.4)+.04*sin(along*4.)));
      float tires=step(10.,along)*isRoad;
      float paint=smoothstep(.19,.42,diffuseColor.g);
      float erosion=smoothstep(.49,.73,roughRock*.52+grain*.48);
      diffuseColor.rgb*=1.+detail*(pavementMask*(.095-.53*(1.-smoothstep(.008,.04,groove))+.18*(1.-smoothstep(.01,.062,abs(groove-.05))))-
         tires*(.12*abrasion+.24*(1.-binder))-.28*paint*erosion);
      diffuseColor.rgb+=detail*isRoad*vec3(.018,.017,.014)*smoothstep(.55,.78,grain);
      vec3 diffuseStreet=diffuseColor.rgb;
      diffuseColor.rgb*=mix(.82,1.12,grain)*mix(.92,1.06,stain2);
      diffuseColor.rgb*=vec3(1.,.98,.95)*(1.-blend*.38-.09*wetness);
     `)
     .replace('#include <opaque_fragment>',`
      vec3 axis=normalize(cameraPosition-streetCoord);
      if(blend*wet>.002){
        vec4 rpos=mirrorMatrix*vec4(streetCoord,1.);
        vec2 ruv=rpos.xy/max(.001,rpos.w)*.5+.5;
        float fres=pow(max(1.-axis.y,0.),2.);
        float spread=(1.07-pools)*.17+mix(.095,.037,wetness);
        ruv+=slopes*spread+vec2(.0003,stain*.002);
        // Small capillary waves break the mirror on wet pavement.
        if(rain>.01&&pools>.08&&distToCam<75.){
          vec2 shift=sin(streetCoord.zx*9.14+clock*5.+stain2*9.);
          shift+=cos(streetCoord.xz*11.87-clock*3.1+grain*5.);
          ruv+=.0012*rain*shift;
        }
        vec2 pad=smoothstep(vec2(.0),vec2(.04),min(ruv,1.-ruv));
        float factor=clamp((.123+.565*fres)*blend*wet*pad.x*pad.y,0.,.54)*clamp(1.05-roughRock*.24,.6,1.);
        if(factor>.002){
          vec3 glance=texture2D(reflectedRoad,ruv).rgb;
          outgoingLight=mix(outgoingLight,glance*vec3(.92,.93,.97),factor);
        }
      }
      vec3 roadNorm=normalize(vec3(slopes.x*.48,1.,slopes.y*.48));
      vec3 reflectedDir=reflect(-axis,roadNorm);
      // Dry asphalt sun-grazing aggregate & wheel-polished lane sheen + crisp wet puddle sun glint
      float drySheen=pow(max(0.,dot(sunDir,reflectedDir)),18.)*(.045+.075*abrasion*tires)*(1.-roughRock*.42)*isRoad*(1.-rain);
      float wetGlint=pow(max(0.,dot(sunDir,reflectedDir)),52.)*(.46*wetMask*wetness*pools*isRoad)*(1.-rain);
      float curbFres=pow(max(1.-axis.y,0.),3.)*isRoad*(1.-roughRock*.45)*.055*(1.-rain*.6);
      outgoingLight+=diffuseStreet*(drySheen+wetGlint)+vec3(.68,.78,.92)*curbFres*(.35+.65*abrasion);
      #include <opaque_fragment>`)
   }
 }
 let lastRainRef=0,lastRefW=0,lastRefH=0
 const lastRefPos=new T.Vector3(1e9,0,0),lastRefQuat=new T.Quaternion()
 function render(renderer,camera,sky,water,where,reflections=2){
   if(!reflections||scene.userData.isSoftwareGl){active.value=0;return}
   const rw=384*reflections,rh=216*reflections
   if(rw!==lastRefW||rh!==lastRefH){lastRefW=rw;lastRefH=rh;target.setSize(rw,rh);lastRefPos.set(1e9,0,0)}
   active.value=(1-T.MathUtils.smoothstep(where.y,20,78))*T.MathUtils.smoothstep(climate.wetness.value,.02,.22)
   if(camera.position.y<.03||Math.abs(where.z)<61||active.value<.001){active.value=0;return}
   const moved=camera.position.distanceToSquared(lastRefPos)>0.5||Math.abs(camera.quaternion.dot(lastRefQuat))<0.9994
   const firstRain=lastRefPos.x>1e8
   if(!firstRain&&scene.userData._heavyPassUsed)return
   const now=performance.now()
   if(!moved&&now-lastRainRef<600)return
   if(now-lastRainRef<125)return
   if(!firstRain)scene.userData._heavyPassUsed=true
   lastRainRef=now
   lastRefPos.copy(camera.position);lastRefQuat.copy(camera.quaternion)
   mirror.position.copy(camera.position);mirror.position.y=-camera.position.y
   forward.copy(camera.getWorldDirection(forward));forward.y*=-1
   vertical.set(0,1,0).applyQuaternion(camera.quaternion);vertical.y*=-1
   mirror.up.copy(vertical);mirror.lookAt(forward.add(mirror.position))
   mirror.fov=Math.min(camera.fov+7,120);mirror.aspect=camera.aspect;mirror.near=.2;mirror.far=900
   mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
   plane.normal.set(0,1,0);plane.constant=-.008
   plane.applyMatrix4(mirror.matrixWorldInverse)
   const m=mirror.projectionMatrix.elements
   const c=plane.normal
   const span=c.x*Math.sign(c.x)/m[0]+c.y*Math.sign(c.y)/m[5]-c.z+plane.constant*(1+m[10])/m[14]
   if(span<=.0001){active.value=0;return}
   const factor=2/span
   m[2]=c.x*factor;m[6]=c.y*factor;m[10]=c.z*factor+1;m[14]=plane.constant*factor
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   tilt.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   scene.updateMatrixWorld()
   const prevNeed=renderer.shadowMap.needsUpdate
   const prevMatrixAuto=scene.matrixWorldAutoUpdate
   renderer.shadowMap.needsUpdate=false
   scene.matrixWorldAutoUpdate=false
   for(const mat of materials)mat.visible=false
   sky.position.copy(mirror.position);sky.updateMatrix();sky.updateMatrixWorld(true);water.visible=false
   try{
     renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null)
   }finally{
     scene.matrixWorldAutoUpdate=prevMatrixAuto
     sky.position.copy(camera.position);sky.updateMatrix();sky.updateMatrixWorld(true);water.visible=true
     for(const mat of materials)mat.visible=true
     renderer.shadowMap.needsUpdate=prevNeed
   }
 }
 function warm(renderer,scene,camera,sky,water,reflections=1){
   if(!reflections||scene.userData.isSoftwareGl)return
   const rw=384*reflections,rh=216*reflections
   if(rw!==lastRefW||rh!==lastRefH){lastRefW=rw;lastRefH=rh;target.setSize(rw,rh)}
   const prevTarget=renderer.getRenderTarget(),prevNeed=renderer.shadowMap.needsUpdate
   const prevSky=sky?.position?.clone()
   try{
     renderer.shadowMap.needsUpdate=false
     for(const mat of materials)mat.visible=false
     if(sky)sky.position.copy(camera.position)
     if(water)water.visible=false
     mirror.position.set(camera.position.x,-Math.max(4,Math.abs(camera.position.y)),camera.position.z)
     mirror.fov=Math.min(camera.fov+7,120);mirror.aspect=camera.aspect;mirror.near=.2;mirror.far=900
     mirror.up.set(0,1,0);mirror.lookAt(mirror.position.x,mirror.position.y,mirror.position.z-100)
     mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
     renderer.setRenderTarget(target);renderer.render(scene,mirror)
   }finally{
     if(sky&&prevSky)sky.position.copy(prevSky)
     if(water)water.visible=true
     for(const mat of materials)mat.visible=true
     renderer.shadowMap.needsUpdate=prevNeed
     renderer.setRenderTarget(prevTarget)
   }
 }
 return {render,warm}
}
