import {stratus} from './stratus.js'
import {computeRayTraceParams,classifyMaterialReflectivity} from './engine-platform.js'
import {evaluateAtmosphereMood,ATMOSPHERE_CONFIG} from './atmosphere-clouds.js'
import {RADIAL_BLUR_CONFIG} from './camera-feel.js'
import * as T from 'three'

function detectSoftwareGl(renderer){
  try{
    const gl=renderer?.getContext?.()
    if(!gl)return false
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const str=String((ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER))||'')
    return /swiftshader|llvmpipe|software rasterizer|softpipe/i.test(str)
  }catch{return false}
}

// Linear-light HDR optics & physically gated hybrid Screen-Space Ray Tracing pass:
// - Lightweight half-res material reflectivity mask (R=reflectivity, G=roughness, B=skip)
//   so concrete, brick, stone, dry asphalt, plaster, wood, and foliage NEVER reflect.
// - View-space depth reconstruction & edge-preserving normal estimation
// - Screen-Space Ray-Traced Reflections (SSR) with binary refinement exclusively on shiny surfaces
// - Ray-Traced Local Global Illumination (RTGI color bounce) & crevice occlusion
// - 1/4-res HDR emissive bloom (intensity-tunable)
// - Depth-aware stratus clouds, atmospheric haze & ACES Filmic tone mapping
// - Contrast Adaptive Sharpening (CAS) for 4K / supersampled clarity
// Automatically skips ray-tracing & mask passes on software WebGL (SwiftShader).
export function optics(renderer){
 const isSoftwareGl=detectSoftwareGl(renderer)
 const main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:isSoftwareGl?0:2})
 main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const reflectMask=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true})
 const glow=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const ping=glow.clone()
 const realFrame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false})
 const full=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 quad.frustumCulled=false;full.add(quad)
 const texel=new T.Vector2(),copy=new T.Vector2()
 const vert='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'

 const maskMatCache=new Map()
 const blackClear=new T.Color(0x000000)
 const defaultMatteMask=new T.MeshBasicMaterial({color:new T.Color(0,0.96,0),fog:false,toneMapped:false})
 const skipMask=new T.MeshBasicMaterial({color:new T.Color(0,1,1),fog:false,toneMapped:false,depthWrite:false})
 function getMaskMaterial(mat){
   if(!mat)return defaultMatteMask
   const ud=mat.userData
   if(ud){
     if(ud.reflectMaskMaterial)return ud.reflectMaskMaterial
     if(ud._cachedMaskMat)return ud._cachedMaskMat
   }
   let cached=maskMatCache.get(mat.uuid)
   if(cached){if(ud)ud._cachedMaskMat=cached;return cached}
   const cls=classifyMaterialReflectivity(mat)
   if(cls.skip){
     cached=skipMask
   }else{
     cached=new T.MeshBasicMaterial({
       color:new T.Color(cls.reflectivity,cls.roughness,0),
       side:mat.side??T.FrontSide,
       fog:false,
       toneMapped:false
     })
     // Ensure alpha-tested foliage cards never write false reflection blocks
     if(mat.alphaTest>0&&mat.map){
       cached.map=mat.map
       cached.alphaTest=mat.alphaTest
       cached.color.setRGB(0,0.98,0)
     }
   }
   maskMatCache.set(mat.uuid,cached)
   if(ud)ud._cachedMaskMat=cached
   return cached
 }
 const maskMeshes=[]
 const savedObjs=[],savedMats=[],savedVis=[]
 let maskScanFrame=0,maskChildCount=-1
 function collectMaskMeshes(scene){
   maskMeshes.length=0
   scene.traverseVisible(obj=>{
     if(!obj.isMesh||!obj.material)return
     maskMeshes.push(obj)
   })
   maskChildCount=scene.children.length
   scene.userData.maskDirty=false
 }
 function renderReflectMask(scene,camera){
   if(scene.children.length!==maskChildCount||scene.userData.maskDirty||++maskScanFrame>=900){
     maskScanFrame=0
     collectMaskMeshes(scene)
   }
   let savedCount=0
   const prevFog=scene.fog
   const prevBg=scene.background
   const prevShadows=renderer.shadowMap.enabled
   const prevTarget=renderer.getRenderTarget()
   const prevAutoClear=renderer.autoClear
   const prevMatrixAuto=scene.matrixWorldAutoUpdate
   const camPos=camera.position
   const maxDistSq=760*760
   try{
     for(let i=0;i<maskMeshes.length;i++){
       const obj=maskMeshes[i]
       if(!obj.visible||!obj.parent)continue
       const origMat=obj.material
       if(!origMat)continue
       // Hide distant single-mesh objects past SSR cutoff (680m) so reflectMask
       // never draws them with their full original PBR shaders.
       if(!obj.isInstancedMesh&&obj.frustumCulled!==false){
         const m=obj.matrixWorld.elements
         const dx=m[12]-camPos.x,dy=m[13]-camPos.y,dz=m[14]-camPos.z
         const r=obj.geometry?.boundingSphere?.radius
         if(r!==undefined&&r<120&&dx*dx+dy*dy+dz*dz>maxDistSq+r*r){
           savedObjs[savedCount]=obj;savedMats[savedCount]=origMat;savedVis[savedCount]=true;savedCount++
           obj.visible=false
           continue
         }
       }
       if(Array.isArray(origMat)){
         savedObjs[savedCount]=obj;savedMats[savedCount]=origMat;savedVis[savedCount]=false;savedCount++
         const arr=obj.userData._maskArr||(obj.userData._maskArr=new Array(origMat.length))
         arr.length=origMat.length
         for(let k=0;k<origMat.length;k++)arr[k]=getMaskMaterial(origMat[k])
         obj.material=arr
       }else{
         const mm=getMaskMaterial(origMat)
         if(mm===skipMask&&(origMat.userData?.isSkybox||(origMat.transparent&&origMat.blending===T.AdditiveBlending))){
           savedObjs[savedCount]=obj;savedMats[savedCount]=origMat;savedVis[savedCount]=true;savedCount++
           obj.visible=false
           continue
         }
         savedObjs[savedCount]=obj;savedMats[savedCount]=origMat;savedVis[savedCount]=false;savedCount++
         obj.material=mm
       }
     }
     scene.fog=null
     scene.background=blackClear
     renderer.shadowMap.enabled=false
     scene.matrixWorldAutoUpdate=false
     renderer.autoClear=true
     renderer.setRenderTarget(reflectMask)
     renderer.clear(true,true,false)
     renderer.render(scene,camera)
   }finally{
     scene.matrixWorldAutoUpdate=prevMatrixAuto
     for(let i=0;i<savedCount;i++){
       const o=savedObjs[i]
       o.material=savedMats[i]
       if(savedVis[i])o.visible=true
       savedObjs[i]=null;savedMats[i]=null
     }
     scene.fog=prevFog
     scene.background=prevBg
     renderer.shadowMap.enabled=prevShadows
     renderer.autoClear=prevAutoClear
     renderer.setRenderTarget(prevTarget)
   }
 }

 const bright=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{src:{value:main.texture},pixel:{value:texel}},
   vertexShader:vert,fragmentShader:`varying vec2 v; uniform sampler2D src;uniform vec2 pixel;
    void main(){vec3 c=vec3(0.);
      for(int i=0;i<4;i++){vec2 s=vec2(float(i/2),float(i%2))-.5;
        vec3 l=texture2D(src,v+s*pixel*2.).rgb;
        float hot=max(l.b,max(l.r,l.g));
        float knee=smoothstep(.88,2.15,hot);
        c+=min(l,vec3(10.))*knee;}
      gl_FragColor=vec4(c*.25,1.);}`})

 const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{src:{value:glow.texture},stepSize:{value:copy}},vertexShader:vert,
 fragmentShader:`varying vec2 v; uniform sampler2D src;uniform vec2 stepSize;
 void main(){vec3 col=texture2D(src,v).rgb*.22;
   col+=(texture2D(src,v+stepSize*1.35).rgb+texture2D(src,v-stepSize*1.35).rgb)*.251;
   col+=(texture2D(src,v+stepSize*3.1).rgb+texture2D(src,v-stepSize*3.1).rgb)*.10;
   col+=(texture2D(src,v+stepSize*5.25).rgb+texture2D(src,v-stepSize*5.25).rgb)*.039;
   gl_FragColor=vec4(col,1.);}`})

 const air=stratus(main.depthTexture)
 const lens=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
   contactOn:{value:true},
   bloomOn:{value:true},
   cloudsOn:{value:true},
   cloudTime:{value:0},
   sunDir:{value:new T.Vector3()},
   rays:{value:new T.Matrix4()},
   projMat:{value:new T.Matrix4()},
   projInv:{value:new T.Matrix4()},
   origin:{value:new T.Vector3()},
   hazeColor:{value:new T.Color()},
   atmos:{value:new T.Vector3()},
   adapt:{value:0},
   mist:{value:air.target.texture},
   reflectMask:{value:reflectMask.texture},
   weather:{value:0},
   night:{value:0},
   src:{value:main.texture},
   lights:{value:glow.texture},
   depth:{value:main.depthTexture},
   pixel:{value:texel},
   speedLines:{value:0},
   deferOutput:{value:0},
   // Hybrid Ray Tracing uniforms (material-gated SSR + RTGI + RT contact)
   rtEnabled:{value:false},
   rtSsrSteps:{value:0},
   rtRefineSteps:{value:0},
   rtGiRays:{value:0},
   rtStrength:{value:0},
   rtGiStrength:{value:0},
   rtMaxDist:{value:0},
   sharpenAmt:{value:0},
   // Dual-tone height + distance exponential atmospheric fog (Upgrade 1)
   fogSunColor:{value:new T.Color(0xf7c589)},
   fogHazeColor:{value:new T.Color(0x6e85a6)},
   fogParams:{value:new T.Vector4(0.00048,0.0082,2.2,4.6)},
   fogMaxAmt:{value:0.86},
   // High-speed Radial Motion Blur & subtle corner RGB chromatic aberration (Upgrade 2)
   uRadialEnabled:{value:true},
   uRadialIntensity:{value:0},
   uRadialCenter:{value:new T.Vector2(RADIAL_BLUR_CONFIG.centerX,RADIAL_BLUR_CONFIG.centerY)},
   uAspect:{value:16/9},
   uRadialSamples:{value:RADIAL_BLUR_CONFIG.samples},
   uChromaticMaxPx:{value:RADIAL_BLUR_CONFIG.chromaticMaxPx}
 },vertexShader:vert,
 fragmentShader:`varying vec2 v;uniform sampler2D src,depth,lights,mist,reflectMask;
 uniform float weather,night,adapt,speedLines,deferOutput,cloudTime,sharpenAmt,fogMaxAmt;
 uniform float uRadialIntensity,uAspect,uChromaticMaxPx;
 uniform int uRadialSamples;
 uniform vec2 uRadialCenter;
 uniform bool contactOn,bloomOn,cloudsOn,rtEnabled,uRadialEnabled;
 uniform int rtSsrSteps,rtRefineSteps,rtGiRays;
 uniform float rtStrength,rtGiStrength,rtMaxDist;
 uniform vec2 pixel;
 uniform mat4 rays,projMat,projInv;uniform vec3 origin,atmos,hazeColor,sunDir,fogSunColor,fogHazeColor;
 uniform vec4 fogParams;

 // Exact depth linearization for camera near=0.2, far=9200
 float zAt(vec2 uv){float z=texture2D(depth,clamp(uv,0.001,0.999)).r;return .2/(1.-.99997826*z);}
 float occ(float z,float s,float range){float h=(z-s)/range;return smoothstep(.015,.14,h)*(1.-smoothstep(.32,1.,h));}

 vec3 viewPos(vec2 uv){
   float d=texture2D(depth,clamp(uv,0.001,0.999)).r;
   vec4 ndc=vec4(uv*2.-1.,d*2.-1.,1.);
   vec4 vp=projInv*ndc;
   return vp.xyz/max(.0001,vp.w);
 }

 vec2 projectToUv(vec3 vp){
   vec4 clip=projMat*vec4(vp,1.);
   return (clip.xy/max(.0001,clip.w))*.5+.5;
 }

 vec3 viewNormal(vec2 uv,vec3 P){
   vec3 px1=viewPos(uv+vec2(pixel.x,0.));
   vec3 px2=viewPos(uv-vec2(pixel.x,0.));
   vec3 py1=viewPos(uv+vec2(0.,pixel.y));
   vec3 py2=viewPos(uv-vec2(0.,pixel.y));
   vec3 dx=abs(px1.z-P.z)<abs(P.z-px2.z)?(px1-P):(P-px2);
   vec3 dy=abs(py1.z-P.z)<abs(P.z-py2.z)?(py1-P):(P-py2);
   vec3 n=cross(dx,dy);
   float l2=dot(n,n);
   return l2>1e-10?n*inversesqrt(l2):vec3(0.,0.,1.);
 }

 void main(){
   vec3 c=texture2D(src,v).rgb;
   float z=zAt(v);
   // High-speed Radial Motion Blur + Subtle Corner RGB Chromatic Aberration
   // Aspect-corrected radial mask protects center ~20% so suit & aiming reticle stay razor-sharp.
   if(uRadialEnabled&&uRadialIntensity>0.004){
     vec2 rel=v-uRadialCenter;
     vec2 scaled=rel*vec2(uAspect,1.0);
     float dist=length(scaled);
     float rMask=smoothstep(0.18,0.72,dist);
     if(rMask>0.002){
       int sampleCount=clamp(uRadialSamples,4,14);
       float blurWeight=rMask*uRadialIntensity;
       // Pull radial blur samples inward along the viewport vector from edges toward center
       vec2 stepUv=-rel*(blurWeight*0.088/float(sampleCount));
       vec3 accum=c*1.45;
       float wSum=1.45;
       for(int i=1;i<14;i++){
         if(i>=sampleCount)break;
         float fi=float(i)/float(sampleCount);
         float tapW=1.0-fi*0.62;
         vec2 suv=clamp(v+stepUv*float(i),vec2(0.001),vec2(0.999));
         accum+=texture2D(src,suv).rgb*tapW;
         wSum+=tapW;
       }
       vec3 blurred=accum/wSum;
       // Subtle 1-2px radial RGB chromatic aberration strictly gated to outer corners
       float caPx=uChromaticMaxPx*blurWeight*smoothstep(0.32,0.88,dist);
       vec2 caDir=(dist>0.0001?(rel/dist):vec2(0.0))*pixel*caPx;
       float rCh=texture2D(src,clamp(v+caDir,vec2(0.001),vec2(0.999))).r;
       float bCh=texture2D(src,clamp(v-caDir,vec2(0.001),vec2(0.999))).b;
       blurred.r=mix(blurred.r,rCh,0.48);
       blurred.b=mix(blurred.b,bCh,0.48);
       c=mix(c,blurred,clamp(rMask*min(1.0,uRadialIntensity*1.35),0.0,0.94));
     }
   }
   float noiseJit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float angle=6.2831853*noiseJit;

   // Material-gated Hybrid Screen-Space Ray Tracing:
   // reflectMask.r = physical reflectivity (0 for concrete/brick/stone/dry asphalt/foliage)
   // reflectMask.g = surface roughness (0=mirror glass, 1=matte concrete)
   // reflectMask.b = skip flag (1 for sky/water/additive FX)
   if(rtEnabled&&z<680.){
     vec3 rMask=texture2D(reflectMask,v).rgb;
     float matRefl=rMask.r;
     float matRough=rMask.g;
     float matSkip=rMask.b;
     bool doSsr=matSkip<0.5&&matRefl>0.06&&matRough<0.56&&rtSsrSteps>0;
     bool doGi=matSkip<0.5&&rtGiRays>0&&z<190.;
     if(doSsr||doGi){
       vec3 P=viewPos(v);
       vec3 N=viewNormal(v,P);
       vec3 V=normalize(-P);
       float ndotv=clamp(dot(N,V),0.,1.);

       // 1. Ray-Traced Screen-Space Reflections ONLY on genuinely reflective surfaces
       //    (glass, chrome, car enamel, steel, armor — dry concrete & stone are skipped!)
       if(doSsr){
       vec3 R=normalize(reflect(-V,N));
       if(R.z<0.72){
         float baseStep=max(0.35,rtMaxDist/float(rtSsrSteps))*0.42;
         float tPrev=0.08;
         float t=tPrev+baseStep*(0.5+0.5*noiseJit);
         bool hit=false;
         vec2 hitUv=vec2(0.);
         for(int i=0;i<42;i++){
           if(i>=rtSsrSteps||t>rtMaxDist)break;
           vec3 sampleP=P+R*t;
           if(sampleP.z> -0.22)break;
           vec2 uvS=projectToUv(sampleP);
           if(uvS.x<0.002||uvS.x>0.998||uvS.y<0.002||uvS.y>0.998)break;
           vec3 sceneP=viewPos(uvS);
           float dz=sceneP.z-sampleP.z;
           float thick=max(0.85,t*0.11+0.45);
           if(dz>0.04&&dz<thick&&sceneP.z>-3400.){
             float lo=tPrev,hi=t;
             for(int r=0;r<5;r++){
               if(r>=rtRefineSteps)break;
               float mid=0.5*(lo+hi);
               vec3 mp=P+R*mid;
               vec2 muv=projectToUv(mp);
               if(muv.x>0.001&&muv.x<0.999&&muv.y>0.001&&muv.y<0.999){
                 float mdz=viewPos(muv).z-mp.z;
                 if(mdz>0.){hi=mid;hitUv=muv;}else{lo=mid;}
               }
             }
             if(hitUv.x==0.)hitUv=uvS;
             hit=true;
             break;
           }
           tPrev=t;
           t+=baseStep*(1.0+float(i)*0.09);
         }
         if(hit){
           vec2 edge=smoothstep(vec2(0.),vec2(0.085),min(hitUv,1.-hitUv));
           float edgeMask=edge.x*edge.y;
           float distFade=1.-smoothstep(rtMaxDist*0.55,rtMaxDist,t);
           float roughGate=smoothstep(0.56,0.06,matRough);
           float fresnel=mix(0.14,0.95,pow(1.-ndotv,3.4));
           vec3 reflCol=min(texture2D(src,hitUv).rgb,vec3(6.));
           float reflWeight=rtStrength*matRefl*roughGate*fresnel*edgeMask*distFade*(1.-smoothstep(420.,680.,z));
           c=mix(c,reflCol,clamp(reflWeight,0.,0.78));
         }
       }
     }

       // 2. Ray-Traced Local Global Illumination (diffuse color bounce + crevice AO)
       if(doGi){
         vec3 giAccum=vec3(0.);
         float aoAccum=0.;
         float rad=clamp(0.026+1.8/max(z,1.2),0.008,0.068);
         float ang=noiseJit*6.283185;
         for(int i=0;i<8;i++){
           if(i>=rtGiRays)break;
           ang+=2.399963;
           float scaleR=(0.32+0.68*(float(i)+0.5)/float(rtGiRays))*rad;
           vec2 dir2=vec2(cos(ang),sin(ang))*vec2(1.,pixel.y/pixel.x);
           vec2 suv=clamp(v+dir2*scaleR,0.002,0.998);
           vec3 sP=viewPos(suv);
           vec3 diff=sP-P;
           float dLen=length(diff);
           if(dLen>0.05&&dLen<14.0){
             vec3 dirV=diff/dLen;
             float cosT=max(0.,dot(N,dirV));
             float fall=1./(1.+dLen*dLen*0.32);
             aoAccum+=cosT*fall*smoothstep(0.08,0.55,dLen);
             vec3 sCol=min(texture2D(src,suv).rgb,vec3(4.0));
             giAccum+=sCol*cosT*fall;
           }
         }
         float invR=1./float(rtGiRays);
         float rtAo=clamp(1.-aoAccum*invR*1.15,0.46,1.0);
         c*=mix(1.0,rtAo,0.72*rtGiStrength);
         c+=giAccum*invR*(0.42*rtGiStrength)*(1.-smoothstep(90.,190.,z));
       }
     }
   }

   if(contactOn&&z<85.){
     float occlusion=0.;
     float rng=min(2.4,.15+z*.055);
     float reach=clamp(.65*rng/max(z,.65),.002,.052);
     float aspectR=pixel.x/pixel.y;
     vec2 dirA=vec2(sin(angle),cos(angle));
     const float CA=-0.73736888;
     const float SA=0.67549029;
     for(int i=0;i<4;i++){
       dirA=vec2(dirA.x*CA+dirA.y*SA,-dirA.x*SA+dirA.y*CA);
       vec2 dis=vec2(dirA.x*aspectR,dirA.y)*reach*(.14+.21*float(i));
       float p=zAt(v+dis),q2=zAt(v-dis);
       float diff=abs((p+q2)-2.*z);
       occlusion+=(occ(z,p,rng)+occ(z,q2,rng))*smoothstep(.013,.18,diff/rng);
     }
     c*=max(.54,1.-occlusion*.185);
   }
   if(weather>=0.&&z>24.){
     vec4 fog=vec4(0.);
     if(cloudsOn){
       vec4 rawCloud=clamp(texture2D(mist,v),0.,1.);
       float isSky=smoothstep(4800.,7200.,z);
       float nearGate=mix(smoothstep(130.,360.,z),1.,isSky);
       fog=rawCloud*nearGate;
     }
     c=c*(1.-fog.a)+fog.rgb;
     float f=weather*(1.-night)*smoothstep(42.,1200.,z)*(1.-smoothstep(1800.,3200.,z));
     c=mix(c,c*vec3(1.13,.91,.94)+vec3(.041,.017,.024),f*.69);
     if(cloudsOn&&atmos.x>.018&&atmos.x<.992&&z<1500.){
       vec3 surface=origin+z*(rays*vec4(v*2.-1.,1.,1.)).xyz;
       vec2 p=surface.xz+sunDir.xz*max(0.,260.-surface.y)/max(.15,sunDir.y);
       p+=cloudTime*vec2(2.7,1.1);
       float field=sin(p.x*.028+p.y*.014)*.38+sin(p.y*.041-p.x*.012)*.31+sin(p.x*.069+p.y*.008)*.18;
       float w=smoothstep(-.26,.32,field)*(.94-abs(atmos.x-.52)*1.78);
       c*=1.-w*.24*(1.-smoothstep(680.,1500.,z))*(1.-smoothstep(205.,267.,surface.y));
     }
     // Dual-tone height + distance exponential atmospheric fog:
     // streets & river canyons hold richer low-altitude haze while upper skyscraper spires remain crisp,
     // and view-to-sun alignment blends warm horizon scatter with cooler slate/violet ambient haze.
     if(z<8600.){
       vec3 rayVec=(rays*vec4(v*2.-1.,1.,1.)).xyz;
       float rayLen=max(0.0001,length(rayVec));
       vec3 viewDir=rayVec/rayLen;
       float worldDist=min(4200.,z*rayLen);
       vec3 worldPos=origin+rayVec*z;
       float fDensity=fogParams.x;
       float fHeightFalloff=fogParams.y;
       float fBaseHeight=fogParams.z;
       float fScatterPow=fogParams.w;
       // Integrate low-altitude density between camera and surface so canyons carry soft depth
       float hSurf=exp(-max(0.,worldPos.y-fBaseHeight)*fHeightFalloff);
       float hCam=exp(-max(0.,origin.y-fBaseHeight)*fHeightFalloff*0.65);
       float heightAtten=mix(hSurf,0.5*(hSurf+hCam),0.32);
       float horizFog=1.-exp(-max(0.,worldDist-24.)*fDensity);
       // Subtle baseline far-distance aerial perspective keeps even upper spires blending gently into the horizon
       float spireBlend=0.22*smoothstep(650.,3400.,worldDist);
       float fogFactor=clamp(horizFog*clamp(heightAtten+spireBlend,0.,1.25),0.,fogMaxAmt);
       float sunDot=max(dot(viewDir,normalize(sunDir)),0.);
       float sunFactor=pow(sunDot,max(1.2,fScatterPow));
       // Gently brighten near-horizon scatter toward the sky dome horizon so zero seam appears
       float horizonLift=smoothstep(0.36,-0.04,viewDir.y);
       vec3 dualFogCol=mix(fogHazeColor,fogSunColor,clamp(sunFactor*mix(0.68,1.0,horizonLift),0.,1.));
       // Extra layered mist veil during Mist/Rain weather
       if(atmos.z>.004){
         float span=min(2400.,z);
         float from=clamp(1.16-origin.y*.009,0.,1.);
         float to=clamp(1.16-(origin.y+rayVec.y*span)*.009,0.,1.);
         float opticalDepth=span*.0024*atmos.z*(from+to)*.5;
         fogFactor=clamp(1.-(1.-fogFactor)*(1.-.78*(1.-exp(-opticalDepth))),0.,0.92);
       }
       c=mix(c,dualFogCol,fogFactor);
     }
   }
   float farGate=adapt*smoothstep(8.,34.,z);
   float radiance=dot(c,vec3(.2126,.7152,.0722));
   c*=1.+farGate*(1.9+2.35*smoothstep(.04,.5,radiance));
   c+=vec3(1.,.72,.44)*(.083*farGate+.055*adapt)*smoothstep(.15,.83,v.y)*(1.-night*.75);
   if(bloomOn){
     c+=texture2D(lights,v).rgb*(.26+.28*adapt+.16*night);
   }
   float lum=dot(c,vec3(.2126,.7152,.0722));
   c*=mix(vec3(.92,.97,1.06),vec3(1.06,1.01,.95),smoothstep(.05,.68,lum));
   if(weather>=0.){
     float shade=1.-smoothstep(.056,.443,lum);
     float grey=dot(c,vec3(.2126,.7152,.0722));
     c=mix(c,vec3(grey),.043+.122*atmos.x+.052*atmos.y+.06*night);
     c*=mix(vec3(1.,1.005,1.028),vec3(.88,.996,1.073),max(atmos.y,night*.55));
     c*=mix(vec3(1.),vec3(1.041,.991,.948),weather*(1.-night)*(1.-atmos.x));
     c+=shade*mix(vec3(.002,.003,.004),vec3(.003,.006,.014),night);
   }
   // Contrast Adaptive Sharpening (CAS) in linear space prior to tone mapping
   if(sharpenAmt>0.01){
     vec3 nL=texture2D(src,v+vec2(-pixel.x,0.)).rgb;
     vec3 nR=texture2D(src,v+vec2(pixel.x,0.)).rgb;
     vec3 nU=texture2D(src,v+vec2(0.,pixel.y)).rgb;
     vec3 nD=texture2D(src,v+vec2(0.,-pixel.y)).rgb;
     vec3 minN=min(min(nL,nR),min(nU,nD));
     vec3 maxN=max(max(nL,nR),max(nU,nD));
     vec3 amp=clamp(min(minN,2.-maxN)/max(maxN,vec3(.001)),0.,1.);
     vec3 avg=(nL+nR+nU+nD)*0.25;
     c=max(vec3(0.),c+(c-avg)*amp*sharpenAmt*0.58);
   }
   gl_FragColor=vec4(max(c,.0),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   if(deferOutput<.5){
     if(speedLines>.005){
       vec2 q=v-.5;
       float fade=smoothstep(.46,.74,length(q));
       if(fade>0.){
         float a=fract(atan(q.x*pixel.y/pixel.x,q.y)*5.729578);
         float rays=1.-smoothstep(.0,.018,a);
         rays+=.65*(1.-smoothstep(.0,.015,abs(a-.369)));
         gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.84,.96,1.),.018*rays*fade*speedLines);
       }
     }
     gl_FragColor.rgb+=.0105*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
   }
 }`})
 const copyMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,
   uniforms:{src:{value:realFrame.texture},pixel:{value:texel},speedLines:{value:0}},
   vertexShader:vert,
   fragmentShader:`varying vec2 v;uniform sampler2D src;uniform vec2 pixel;uniform float speedLines;void main(){
     gl_FragColor=vec4(max(texture2D(src,v).rgb,0.),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     if(speedLines>.005){
       vec2 q=v-.5;
       float fade=smoothstep(.46,.74,length(q));
       if(fade>0.){
         float a=fract(atan(q.x*pixel.y/pixel.x,q.y)*5.729578);
         float rays=1.-smoothstep(.0,.018,a);
         rays+=.65*(1.-smoothstep(.0,.015,abs(a-.369)));
         gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.84,.96,1.),.018*rays*fade*speedLines);
       }
     }
     gl_FragColor.rgb+=.0105*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
   }`})
 const fgMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,
   uniforms:{
     prevColor:{value:realFrame.texture},
     prevDepth:{value:main.depthTexture},
     prevViewProj:{value:new T.Matrix4()},
     prevInvViewProj:{value:new T.Matrix4()},
     currViewProj:{value:new T.Matrix4()},
     currInvViewProj:{value:new T.Matrix4()},
     prevCamPos:{value:new T.Vector3()},
     currCamPos:{value:new T.Vector3()},
     camNear:{value:0.2},
     camFar:{value:9200.0},
     speedLines:{value:0},
     texel:{value:texel}
   },
   vertexShader:vert,
   fragmentShader:`varying vec2 v;
     uniform sampler2D prevColor;
     uniform sampler2D prevDepth;
     uniform mat4 prevViewProj;
     uniform mat4 prevInvViewProj;
     uniform mat4 currViewProj;
     uniform mat4 currInvViewProj;
     uniform vec3 prevCamPos;
     uniform vec3 currCamPos;
     uniform float camNear;
     uniform float camFar;
     uniform float speedLines;
     uniform vec2 texel;
     float linDepth(float d){
       float z=d*2.-1.;
       return (2.*camNear*camFar)/max(camFar+camNear-z*(camFar-camNear),1e-4);
     }
     vec3 unproject(vec2 uv,float d,mat4 invVP){
       vec4 ndc=vec4(uv*2.-1.,d*2.-1.,1.);
       vec4 w=invVP*ndc;
       return w.xyz/(abs(w.w)>1e-5?w.w:(w.w<0.?-1e-5:1e-5));
     }
     vec2 project(vec3 wp,mat4 vp){
       vec4 c=vp*vec4(wp,1.);
       if(c.w<=1e-4)return vec2(-2.);
       return (c.xy/c.w)*.5+.5;
     }
     void main(){
       // 1. Exact rotation-only anchor for infinite sky & distant skyline
       vec3 farW=unproject(v,1.,currInvViewProj);
       vec3 rayDir=normalize(farW-currCamPos);
       vec2 uvRot=project(prevCamPos+rayDir*4000.,prevViewProj);
       vec2 uvBase=(uvRot.x>=0.&&uvRot.x<=1.&&uvRot.y>=0.&&uvRot.y<=1.)?uvRot:v;
       // 2. Conservative depth-aware world reprojection (hero is rendered live separately!)
       float d0=texture2D(prevDepth,uvBase).r;
       vec2 uvSample=uvBase;
       if(d0<.99992){
         float ld0=linDepth(d0);
         vec3 w0=unproject(uvBase,d0,prevInvViewProj);
         vec2 land0=project(w0,currViewProj);
         vec2 flow0=land0-uvBase;
         if(land0.x>=-.2&&land0.x<=1.2&&land0.y>=-.2&&land0.y<=1.2&&dot(flow0,flow0)<.025){
           vec2 uv1=clamp(v-flow0,vec2(0.),vec2(1.));
           float d1=texture2D(prevDepth,uv1).r;
           if(d1<.99992){
             float ld1=linDepth(d1);
             // Reject discontinuous depth jumps (prevents skyscraper edge tearing)
             if(abs(ld1-ld0)<=max(ld0,1.)*0.25){
               vec3 w1=unproject(uv1,d1,prevInvViewProj);
               vec2 land1=project(w1,currViewProj);
               vec2 err1=land1-v;
               if(dot(err1,err1)<.0036){
                 uvSample=clamp(uv1-err1*.5,vec2(0.),vec2(1.));
               }
             }
           }
         }
       }
       // 3. Soft edge clamp fallback avoids black borders during fast camera pans
       vec2 clamped=clamp(uvSample,texel*.5,vec2(1.)-texel*.5);
       vec2 oob=abs(uvSample-clamped);
       float edgeFade=1.-smoothstep(0.,.03,max(oob.x,oob.y));
       vec2 finalUv=mix(uvBase,clamped,edgeFade);
       gl_FragColor=vec4(max(texture2D(prevColor,finalUv).rgb,0.),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       if(speedLines>.005){
         vec2 q=v-.5;
         float fade=smoothstep(.46,.74,length(q));
         if(fade>0.){
           float a=fract(atan(q.x*texel.y/texel.x,q.y)*5.729578);
           float rays=1.-smoothstep(.0,.018,a);
           rays+=.65*(1.-smoothstep(.0,.015,abs(a-.369)));
           gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.84,.96,1.),.018*rays*fade*speedLines);
         }
       }
       gl_FragColor.rgb+=.0105*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
     }`})
 const heroHidden=[]
 function renderHeroOverlay(scene,camera){
   const heroRoot=scene.userData.heroRoot
   if(!heroRoot||!heroRoot.visible||heroRoot.parent!==scene)return
   heroHidden.length=0
   const children=scene.children
   for(let i=0;i<children.length;i++){
     const c=children[i]
     if(c!==heroRoot&&!c.isLight&&c.visible){
       c.visible=false
       heroHidden.push(c)
     }
   }
   const prevAutoClear=renderer.autoClear
   const prevAutoClearColor=renderer.autoClearColor
   const prevBg=scene.background
   const prevFog=scene.fog
   const prevShadowNeed=renderer.shadowMap.needsUpdate
   const prevMatrixAuto=scene.matrixWorldAutoUpdate
   try{
     heroRoot.updateMatrixWorld(true)
     scene.background=null
     scene.fog=null
     renderer.shadowMap.needsUpdate=false
     scene.matrixWorldAutoUpdate=false
     renderer.autoClear=false
     renderer.autoClearColor=false
     renderer.setRenderTarget(null)
     renderer.clearDepth()
     renderer.render(scene,camera)
   }finally{
     scene.matrixWorldAutoUpdate=prevMatrixAuto
     renderer.shadowMap.needsUpdate=prevShadowNeed
     renderer.autoClear=prevAutoClear
     renderer.autoClearColor=prevAutoClearColor
     scene.background=prevBg
     scene.fog=prevFog
     for(let i=0;i<heroHidden.length;i++)heroHidden[i].visible=true
     heroHidden.length=0
   }
 }
 let frameGenOn=true
 let hasRealCapture=false
 const _currVP=new T.Matrix4()
 const _currInvVP=new T.Matrix4()
 let w=0,h=0,maskDiv=2
 let clouds=2,cloudFrame=0,maskFrame=0,lastCloudTime=-1
 const lastCloudPos=new T.Vector3(1e6,0,0),lastCloudQuat=new T.Quaternion()
 const lastMaskPos=new T.Vector3(1e6,0,0),lastMaskQuat=new T.Quaternion()
 const frameInfo={calls:0,triangles:0,points:0,lines:0,frame:0}
 const moodScratch={sunColor:[0,0,0],hazeColor:[0,0,0],cloudSun:[0,0,0],cloudShade:[0,0,0],density:0.00056,heightFalloff:0.0085,scatterPower:4.2,cloudOpacity:0.42}
 function configure(v,{isDesktop=false}={}){
  const u=lens.uniforms
  u.bloomOn.value=!!v.bloom
  u.contactOn.value=!!v.occlusion
  clouds=v.clouds??2;u.cloudsOn.value=clouds>0
  const nextMaskDiv=isDesktop?2:2.5
  const maskChanged=nextMaskDiv!==maskDiv
  maskDiv=nextMaskDiv
  const rt=computeRayTraceParams(v.rayTracing??0,{isSoftwareGl,isDesktop})
  u.rtEnabled.value=rt.enabled
  u.rtSsrSteps.value=rt.ssrSteps
  u.rtRefineSteps.value=rt.refineSteps
  u.rtGiRays.value=rt.giRays
  u.rtStrength.value=rt.strength
  u.rtGiStrength.value=rt.giStrength
  u.rtMaxDist.value=rt.maxDist
  u.sharpenAmt.value=isSoftwareGl?0:Math.max(0,Math.min(1,Number(v.sharpen)||0))
  u.uRadialEnabled.value=v.radialBlur!==false
  frameGenOn=!isSoftwareGl&&(v.frameGen!==false)
  if(!frameGenOn){
    hasRealCapture=false
    if(realFrame.width>1||realFrame.height>1){realFrame.dispose();realFrame.setSize(1,1)}
  }
  const maxAa=isSoftwareGl?0:Math.min(renderer.capabilities.maxSamples||4,8)
  const samples=Math.max(0,Math.min(maxAa,Number(v.aa)||0))
  const samplesChanged=main.samples!==samples
  if(samplesChanged){
   main.dispose()
   main.samples=samples
  }
  if(samplesChanged||maskChanged){
   w=0;h=0
  }
 }
 function pass(mat,target){
  quad.material=mat;renderer.setRenderTarget(target);renderer.render(full,eye)
 }
 function render(scene,camera,strength=0,sway=0,weather=-1,time=0){
  const next=renderer.domElement
  if(w!==next.width||h!==next.height){
   w=next.width;h=next.height
   main.setSize(w,h)
   reflectMask.setSize(Math.max(1,Math.ceil(w/maskDiv)),Math.max(1,Math.ceil(h/maskDiv)))
   glow.setSize(Math.max(1,Math.ceil(w/4)),Math.max(1,Math.ceil(h/4)))
   ping.setSize(glow.width,glow.height)
   if(frameGenOn&&!isSoftwareGl)realFrame.setSize(w,h)
   hasRealCapture=false
   texel.set(1/w,1/h)
   lens.uniforms.uAspect.value=w/Math.max(1,h)
   lastCloudTime=-1
   lastMaskPos.set(1e6,0,0)
  }
  const u=lens.uniforms
  u.speedLines.value=scene.userData.speedLines||0
  u.projMat.value.copy(camera.projectionMatrix)
  u.projInv.value.copy(camera.projectionMatrixInverse)
  const capture=frameGenOn&&!isSoftwareGl&&!!scene.userData.allowFrameGen
  const heroRoot=capture?scene.userData.heroRoot:null
  const hideHero=!!(heroRoot&&heroRoot.visible&&heroRoot.parent===scene)
  if(hideHero)heroRoot.visible=false
  const inGarage=!!scene.userData.inGarage
  try{
    renderer.setRenderTarget(main);renderer.render(scene,camera)
    const ri=renderer.info.render
    frameInfo.calls=ri.calls;frameInfo.triangles=ri.triangles;frameInfo.points=ri.points;frameInfo.lines=ri.lines;frameInfo.frame=ri.frame
    u.uRadialIntensity.value=inGarage?0:(scene.userData.radialBlurIntensity||0)
    if(u.rtEnabled.value&&!isSoftwareGl&&!inGarage){
      maskFrame++
      const firstMask=lastMaskPos.x>1e5
      const movedMask=camera.position.distanceToSquared(lastMaskPos)>2.25||Math.abs(camera.quaternion.dot(lastMaskQuat))<0.9994
      const maskDue=firstMask||(!scene.userData._heavyPassUsed&&((movedMask&&(maskFrame%4===0))||(maskFrame%12===0)))
      if(maskDue){
        if(!firstMask)scene.userData._heavyPassUsed=true
        else if(maskFrame>1)scene.userData._heavyPassUsed=true
        lastMaskPos.copy(camera.position)
        lastMaskQuat.copy(camera.quaternion)
        renderReflectMask(scene,camera)
      }
    }
  }finally{
    if(hideHero)heroRoot.visible=true
  }
  u.adapt.value=inGarage?0:(scene.userData.sunAdapt||0)
  u.weather.value=inGarage?-1:weather
  u.night.value=inGarage?0:(scene.userData.climate?.night?.value??0)
  if(weather>=0&&!inGarage){
    const climate=scene.userData.climate
    air.setup(camera,time,weather,w,h,climate,clouds)
    u.rays.value.copy(air.mat.uniforms.rays.value)
    u.cloudTime.value=climate.clock.value
    u.sunDir.value.copy(climate.sunDir.value)
    u.origin.value.copy(camera.position)
    u.hazeColor.value.copy(scene.fog.color)
    u.atmos.value.set(climate.storm.value,climate.rain.value,climate.mist.value)
    const mood=evaluateAtmosphereMood({
      dusk:climate.dusk?.value??0,
      night:climate.night?.value??0,
      storm:climate.storm?.value??0,
      rain:climate.rain?.value??0,
      mist:climate.mist?.value??0
    },moodScratch)
    u.fogSunColor.value.setRGB(mood.sunColor[0],mood.sunColor[1],mood.sunColor[2])
    u.fogHazeColor.value.setRGB(mood.hazeColor[0],mood.hazeColor[1],mood.hazeColor[2])
    u.fogParams.value.set(mood.density,mood.heightFalloff,ATMOSPHERE_CONFIG.fog.baseHeight,mood.scatterPower)
    u.fogMaxAmt.value=ATMOSPHERE_CONFIG.fog.maxFogAmount
    if(clouds){
      cloudFrame++
      const firstCloud=lastCloudTime<0
      const moved=camera.position.distanceToSquared(lastCloudPos)>.04||Math.abs(camera.quaternion.dot(lastCloudQuat))<0.99995
      const cloudElapsed=time-lastCloudTime
      const shouldUpdate=(firstCloud&&(!scene.userData._heavyPassUsed||cloudFrame<=1))||(!scene.userData._heavyPassUsed&&(cloudElapsed>(isSoftwareGl?0.12:0.042)||(moved&&(cloudFrame%2===0&&cloudElapsed>(isSoftwareGl?0.05:0.028)))))
      if(shouldUpdate){
        scene.userData._heavyPassUsed=true
        lastCloudTime=time
        lastCloudPos.copy(camera.position)
        lastCloudQuat.copy(camera.quaternion)
        pass(air.mat,air.target)
      }
    }
  }
  if(u.bloomOn.value){
    pass(bright,glow)
    copy.set(1/glow.width,0);blur.uniforms.src.value=glow.texture;pass(blur,ping)
    copy.set(0,1/glow.height);blur.uniforms.src.value=ping.texture;pass(blur,glow)
  }
  if(capture){
    if(realFrame.width!==w||realFrame.height!==h)realFrame.setSize(w,h)
    u.deferOutput.value=1
    pass(lens,realFrame)
    u.deferOutput.value=0
    copyMat.uniforms.speedLines.value=u.speedLines.value
    fgMat.uniforms.speedLines.value=u.speedLines.value
    pass(copyMat,null)
    if(hideHero)renderHeroOverlay(scene,camera)
    fgMat.uniforms.prevViewProj.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    fgMat.uniforms.prevInvViewProj.value.copy(fgMat.uniforms.prevViewProj.value).invert()
    fgMat.uniforms.prevCamPos.value.copy(camera.position)
    fgMat.uniforms.camNear.value=camera.near
    fgMat.uniforms.camFar.value=camera.far
    hasRealCapture=true
  }else{
    u.deferOutput.value=0
    pass(lens,null)
    hasRealCapture=false
  }
  return frameInfo
 }
 function renderGenerated(scene,camera){
  if(!hasRealCapture||isSoftwareGl)return null
  const next=renderer.domElement
  if(w!==next.width||h!==next.height)return null
  camera.updateMatrixWorld()
  _currVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  _currInvVP.copy(_currVP).invert()
  const fu=fgMat.uniforms
  fu.currViewProj.value.copy(_currVP)
  fu.currInvViewProj.value.copy(_currInvVP)
  fu.currCamPos.value.copy(camera.position)
  fu.camNear.value=camera.near
  fu.camFar.value=camera.far
  fu.speedLines.value=scene.userData.speedLines||0
  pass(fgMat,null)
  renderHeroOverlay(scene,camera)
  frameInfo.calls=2
  frameInfo.triangles=2
  frameInfo.points=0
  frameInfo.lines=0
  frameInfo.frame=renderer.info.render.frame
  return frameInfo
 }
 function warmClouds(scene,camera){
  if(!clouds)return
  const prior=renderer.getRenderTarget()
  try{
    air.setup(camera,0,0,w,h,scene.userData.climate,clouds)
    pass(air.mat,air.target)
  }finally{renderer.setRenderTarget(prior)}
 }
 function warmOptics(){
  const priorTarget=renderer.getRenderTarget()
  const priorMat=quad.material
  try{
    renderer.setRenderTarget(glow)
    for(const mat of [bright,blur,lens,air.mat]){
      quad.material=mat
      renderer.compile(full,eye)
    }
    renderer.setRenderTarget(null)
    for(const mat of [lens,copyMat,fgMat]){
      quad.material=mat
      renderer.compile(full,eye)
    }
    renderer.setRenderTarget(reflectMask)
    for(const mat of [defaultMatteMask,skipMask]){
      quad.material=mat
      renderer.compile(full,eye)
    }
  }finally{
    quad.material=priorMat
    renderer.setRenderTarget(priorTarget)
  }
 }
 function warmReflectMask(scene,camera){
  if(isSoftwareGl||!lens.uniforms.rtEnabled.value)return
  const prevTarget=renderer.getRenderTarget()
  try{
    reflectMask.setSize(Math.max(1,Math.ceil((w||640)/maskDiv)),Math.max(1,Math.ceil((h||360)/maskDiv)))
    renderReflectMask(scene,camera)
  }finally{renderer.setRenderTarget(prevTarget)}
 }
 return {render,renderGenerated,configure,warmClouds,warmOptics,warmReflectMask,get isSoftwareGl(){return isSoftwareGl},get hasRealCapture(){return hasRealCapture}}
}
