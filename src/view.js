import * as T from 'three'
import {optics} from './optic.js'
import {seasonalLight} from './weather21.js'
import {lightProbes} from './lighting.js'
import {detectPlatform,computeRenderTargetSize,computeShadowMapSize} from './engine-platform.js'

// Direct sun, sky tint and haze vary in play. Rebuild PMREM only when
// the sky or the studio lamps change (test/bake-lighting.mjs).
async function decodeProbe([width,height,hdr,encoded]){
  const raw=atob(encoded),compressed=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)compressed[i]=raw.charCodeAt(i)
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const planes=new Uint8Array(await new Response(stream).arrayBuffer()),n=width*height
  if(planes.length!==n*(hdr?6:3))throw Error('Invalid lighting probe length')
  const rgba=hdr?new Uint16Array(n*4):new Uint8Array(n*4)
  for(let c=0;c<3;c++){
    const lo=c*n,hi=lo+n*3
    let x=0
    for(let i=0;i<n;i++){
      x=(x+planes[lo+i]+(hdr?(planes[hi+i]<<8):0))&65535
      rgba[i*4+c]=x
    }
  }
  for(let i=3;i<rgba.length;i+=4)rgba[i]=hdr?0x3c00:255
  const tex=new T.DataTexture(rgba,width,height,T.RGBAFormat,hdr?T.HalfFloatType:T.UnsignedByteType)
  tex.colorSpace=hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace
  tex.mapping=T.CubeUVReflectionMapping
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
const V=T.Vector3
export function collectHiddenCompileRoots(roots){
  const hidden=[]
  const seen=new Set()
  const walk=node=>{
    if(!node||seen.has(node))return
    seen.add(node)
    if(node.userData?.noWarmReveal)return
    if(!node.isLight&&node.visible===false)hidden.push(node)
    if(Array.isArray(node.children)){
      for(const child of node.children)walk(child)
    }
  }
  if(Array.isArray(roots)){
    for(const root of roots)walk(root)
  }
  return hidden
}
export async function makeView(canvas,video) {
  T.Cache.enabled=true
  const platform=detectPlatform()
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
  const fx=optics(renderer)
  const isSoftwareGl=!!fx.isSoftwareGl
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.2,9200)
  scene.userData.isSoftwareGl=isSoftwareGl
  scene.userData.isDesktop=platform.isDesktop
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const [sky,cityLight,bayLight]=await Promise.all([
    new T.TextureLoader().loadAsync(document.getElementById('sky').textContent),
    ...(typeof DecompressionStream==='function'?lightProbes.map(decodeProbe):[])
  ])
  sky.wrapS=T.RepeatWrapping
  sky.mapping=T.EquirectangularReflectionMapping
  sky.colorSpace=T.SRGBColorSpace
  scene.userData.steelSky=sky
  scene.userData.crowdCamera=camera
  if(cityLight){
    scene.environment=cityLight
    scene.userData.hangarLight=bayLight
  }else{
    // The sky dome and all glass keep the full 4K source. Image-based lighting
    // is already band-limited by the BRDF. Filter just that input to 256 px per
    // cubemap face, avoiding two 96 MiB floating-point convolution surfaces.
    const source=document.createElement('canvas')
    source.width=1024;source.height=512
    const filter=source.getContext('2d',{alpha:false})
    filter.imageSmoothingQuality='high'
    filter.drawImage(sky.image,0,0,source.width,source.height)
    const radiance=new T.CanvasTexture(source)
    radiance.colorSpace=T.SRGBColorSpace
    radiance.mapping=T.EquirectangularReflectionMapping
    const pmrem=new T.PMREMGenerator(renderer)
    scene.environment=pmrem.fromEquirectangular(radiance).texture
    pmrem.dispose();radiance.dispose()
    source.width=source.height=1
  }
  scene.environmentIntensity=.92
  scene.environmentRotation.y=2.1
  scene.fog=new T.FogExp2(0x9eb7cc,.00046)
  const lightDir=new V(-.44,.96,.58).normalize()
  const sun=new T.DirectionalLight(0xffe9cf,4.15)
  sun.castShadow=true
  const smSize=isSoftwareGl?1024:1536
  sun.shadow.mapSize.set(smSize,smSize)
  Object.assign(sun.shadow.camera,{left:-104,right:104,top:104,bottom:-104,near:1,far:640})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00014;sun.shadow.normalBias=.042
  const rim=new T.DirectionalLight(0xa6cfff,.62);rim.position.set(1,1,-2)
  const hemi=new T.HemisphereLight(0xc2dfff,0xf5d6ba,1.08)
  scene.add(camera,sun,sun.target,rim,hemi)
  const dusk={value:0},night={value:0}
  const weather=seasonalLight(scene,sun,rim,hemi,lightDir,dusk,night)
  const climate={...scene.userData.climate,hazeColor:{value:scene.fog.color}}
  // Seam-free physical Rayleigh + Mie atmospheric scattering + 3D multi-layer cloud dome.
  // Evaluated directly on the 3D unit ray vector (zero atan() equirectangular mip seam tearing!)
  // and pinned mathematically at exact infinity via gl_Position = clip.xyww.
  const skyShaderShared=`
    float hash31(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float vnoise3(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(
        mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),
        f.z
      );
    }
    float skyFbm(vec3 p){
      float s=0.,a=.54;
      for(int i=0;i<4;i++){
        s+=a*vnoise3(p);
        p=p*2.07+vec3(13.1,7.7,5.3);
        a*=.48;
      }
      return s;
    }
    float skyFbmMid(vec3 p){
      float s=0.,a=.56;
      for(int i=0;i<3;i++){
        s+=a*vnoise3(p);
        p=p*2.09+vec3(13.1,7.7,5.3);
        a*=.46;
      }
      return s;
    }
    float skyFbmLo(vec3 p){
      float s=0.,a=.62;
      for(int i=0;i<2;i++){
        s+=a*vnoise3(p);
        p=p*2.11+vec3(5.7,11.3,3.1);
        a*=.42;
      }
      return s;
    }
    vec3 physicalSkyColor(vec3 d,vec3 sunD,float dusk,float night,float storm,float rain,float mist,float clock,vec3 hazeCol){
      float y=clamp(d.y,-.2,1.);
      float yp=max(0.,y);
      float sunDot=clamp(dot(d,sunD),0.,1.);
      float horizonAmt=pow(1.-yp,3.6);
      float midBand=exp(-yp*4.2);

      // Day Rayleigh scattering gradient: crisp sapphire zenith -> luminous cerulean -> pale warm horizon
      vec3 dayZenith=vec3(.085,.245,.58);
      vec3 dayMid=vec3(.24,.49,.82);
      vec3 dayHorizon=mix(vec3(.74,.84,.94),vec3(.98,.86,.72),pow(sunDot,2.2)*.55);
      vec3 dayCol=mix(dayMid,dayZenith,smoothstep(.08,.78,yp));
      dayCol=mix(dayCol,dayHorizon,horizonAmt);
      // Warm Mie forward-scattering solar aureole
      float mie=pow(sunDot,8.)*.24+pow(sunDot,48.)*.42+pow(sunDot,260.)*.95;
      dayCol+=vec3(1.,.81,.56)*mie*(1.-storm*.88);

      // Rich twilight / dusk palette: deep indigo-violet zenith -> rose/magenta -> golden amber horizon
      vec3 duskZenith=vec3(.032,.052,.155);
      vec3 duskMid=vec3(.21,.165,.34);
      vec3 duskHorizon=mix(vec3(.48,.28,.36),vec3(1.18,.49,.21),pow(sunDot,1.6)*.78+.18);
      vec3 duskCol=mix(duskMid,duskZenith,smoothstep(.06,.68,yp));
      duskCol=mix(duskCol,duskHorizon,pow(1.-yp,2.6));
      duskCol+=vec3(1.35,.52,.18)*(pow(sunDot,6.)*.32+pow(sunDot,64.)*.72)*(1.-storm*.85);

      // Midnight Manhattan sky: deep sapphire zenith -> royal indigo -> cool city-lit horizon
      vec3 nightZenith=vec3(.004,.009,.028);
      vec3 nightMid=vec3(.014,.030,.082);
      vec3 nightHorizon=vec3(.042,.072,.145);
      vec3 nightCol=mix(nightMid,nightZenith,smoothstep(.05,.72,yp));
      nightCol=mix(nightCol,nightHorizon,pow(1.-yp,3.0));

      vec3 col=mix(mix(dayCol,duskCol,dusk),nightCol,night);

      // Sun disk & soft atmospheric corona (suppressed at night)
      float sunVis=smoothstep(-.05,.04,d.y)*(1.-storm*.92)*(1.-night);
      col+=mix(vec3(4.2,3.7,2.9),vec3(4.5,2.25,1.05),dusk)*smoothstep(.9986,.99985,sunDot)*sunVis;
      col+=mix(vec3(1.6,1.35,1.05),vec3(1.8,.85,.42),dusk)*smoothstep(.994,.9998,sunDot)*.35*sunVis;

      // Full Moon & multi-layer twinkling 3D starfield (dusk & full night)
      float starShow=max(dusk,night);
      if(starShow>.08&&yp>.01){
        vec3 moonDir=mix(normalize(vec3(-sunD.x*.85,.34,-sunD.z*.85)),sunD,night);
        float mDot=clamp(dot(d,moonDir),0.,1.);
        float moonVis=smoothstep(.02,.14,yp)*starShow*(1.-storm*.92);
        float crater=mDot>0.9985?vnoise3(d*95.):0.;
        vec3 moonSurf=mix(vec3(.80,.88,1.04),vec3(1.05,1.09,1.16),crater);
        col+=moonSurf*smoothstep(.9991,.99955,mDot)*moonVis*mix(1.4,2.8,night);
        col+=vec3(.24,.36,.62)*(pow(mDot,120.)*.42+pow(mDot,24.)*.09)*moonVis*mix(1.,1.6,night);

        // 3D grid starfield (zero seam distortion at poles!)
        vec3 sg=d*210.;
        vec3 sid=floor(sg);
        vec3 sf=fract(sg)-.5;
        float sr=hash31(sid);
        float starCut=mix(.986,.972,night);
        if(sr>starCut){
          vec3 sOff=(vec3(hash31(sid+11.3),hash31(sid+27.9),hash31(sid+41.7))-.5)*.58;
          float sd=length(sf-sOff);
          float twinkle=.62+.38*sin(clock*2.2+sr*91.7);
          float starAlpha=smoothstep(.16,.02,sd)*smoothstep(.04,.30,yp)*starShow*(1.-storm*.96)*twinkle;
          vec3 starCol=mix(vec3(.76,.88,1.02),vec3(1.,.90,.78),fract(sr*37.1));
          col+=starCol*starAlpha*mix(1.,1.55,night)*(1.05+1.5*smoothstep(.992,.9999,sr));
        }
        if(night>.15){
          vec3 sg2=d*128.+vec3(7.1,3.3,9.7);
          vec3 sid2=floor(sg2);
          float sr2=hash31(sid2);
          if(sr2>.984){
            vec3 off2=(vec3(hash31(sid2+19.1),hash31(sid2+5.7),hash31(sid2+33.3))-.5)*.52;
            float sd2=length(fract(sg2)-.5-off2);
            float tw2=.70+.30*sin(clock*1.5+sr2*73.1);
            col+=vec3(.88,.94,1.08)*smoothstep(.13,.018,sd2)*smoothstep(.05,.32,yp)*night*(1.-storm*.96)*tw2*1.85;
          }
        }
      }

      // Seam-free 3D multi-layer cloud strata (cirrus + cumulus), smoothly fading toward horizon
      float cloudMask=smoothstep(.02,.18,yp);
      if(cloudMask>.001){
        vec2 wind=vec2(clock*.0085,clock*.0038);
        // High-altitude wispy cirrus streaks
        vec3 cp=vec3(d.xz/(yp+.24)*1.15+wind*.45,1.7);
        cp.x*=1.55;
        float ci=skyFbmLo(cp+vec3(0.,0.,clock*.002));
        float ciAlpha=smoothstep(.54,.84,ci)*(.34+.22*dusk-.08*night)*cloudMask*(1.-storm*.4);
        if(ciAlpha>.001){
          vec3 ciCol=mix(mix(vec3(.96,.98,1.02),vec3(1.12,.68,.54),dusk),vec3(.16,.24,.40),night);
          ciCol+=mix(vec3(.55,.41,.28),vec3(.18,.26,.42),night)*pow(sunDot,10.)*(1.-storm);
          col=mix(col,ciCol,ciAlpha);
        }

        // Mid-altitude puffy cumulus banks with sunlit/moonlit silver lining & self-shadowed bellies
        vec3 qp=vec3(d.xz/(yp+.16)*.72+wind,3.2);
        float cBase=skyFbm(qp);
        float coverage=mix(.54,.36,storm);
        float cDens=smoothstep(coverage,coverage+.24,cBase);
        if(cDens>.001){
          float cLightSample=skyFbmMid(qp+vec3(sunD.xz*.16,.05));
          float selfShade=clamp(.58+(cBase-cLightSample)*3.1,.08,1.0);
          float silver=pow(sunDot,12.)*(1.-cDens*.65)*1.15*(1.-storm*.75);
          vec3 litC=mix(mix(vec3(1.06,1.03,.98),vec3(1.24,.64,.42),dusk),vec3(.22,.31,.48),night);
          vec3 shdC=mix(mix(vec3(.44,.54,.68),vec3(.24,.20,.32),dusk),vec3(.032,.050,.105),night);
          litC=mix(litC,mix(vec3(.54,.60,.67),vec3(.12,.17,.25),night),storm*.88)*(1.-.38*rain);
          shdC=mix(shdC,mix(vec3(.13,.17,.22),vec3(.025,.038,.072),night),storm*.92)*(1.-.42*rain);
          vec3 cCol=mix(shdC,litC,selfShade)+mix(mix(vec3(1.,.91,.74),vec3(1.2,.62,.36),dusk),vec3(.34,.48,.76),night)*silver;
          float cAlpha=cDens*cloudMask*mix(.78,.94,storm)*(1.-.2*midBand*mist)*mix(1.,.82,night);
          col=mix(col,cCol,clamp(cAlpha,0.,.96));
        }
      }

      // Overcast storm & rain atmospheric modulation
      if(storm>.01){
        float luma=dot(col,vec3(.2126,.7152,.0722));
        vec3 stormGrey=mix(mix(vec3(.62,.71,.81),vec3(.64,.56,.60),dusk),vec3(.14,.21,.34),night)*(.22+.62*luma);
        stormGrey*=mix(1.,.58,rain)*(.78+.28*(1.-yp));
        col=mix(col,stormGrey,storm*.82);
      }

      // Smooth horizon atmospheric blend matching scene.fog (eliminates any horizon band or seam)
      float hazeBlend=smoothstep(-.04,.075+.16*mist+.06*rain,y);
      col=mix(hazeCol,col,hazeBlend);
      col=mix(col,hazeCol,clamp(.22*mist+.18*storm+.20*rain,0.,.78));
      return col;
    }
    // Lightweight sky evaluation for harbor water reflections (zero starfield loop, single 2-octave cloud layer)
    vec3 waterSkyColor(vec3 d,vec3 sunD,float dusk,float night,float storm,float rain,float mist,float clock,vec3 hazeCol){
      float y=clamp(d.y,-.2,1.);
      float yp=max(0.,y);
      float sunDot=clamp(dot(d,sunD),0.,1.);
      vec3 dayCol=mix(vec3(.24,.49,.82),vec3(.085,.245,.58),smoothstep(.08,.78,yp));
      dayCol=mix(dayCol,mix(vec3(.74,.84,.94),vec3(.98,.86,.72),sunDot*sunDot*.55),pow(1.-yp,3.6));
      dayCol+=vec3(1.,.81,.56)*(pow(sunDot,12.)*.28+pow(sunDot,64.)*.48)*(1.-storm*.88);
      vec3 duskCol=mix(vec3(.21,.165,.34),vec3(.032,.052,.155),smoothstep(.06,.68,yp));
      duskCol=mix(duskCol,mix(vec3(.48,.28,.36),vec3(1.18,.49,.21),pow(sunDot,1.6)*.78+.18),pow(1.-yp,2.6));
      vec3 nightCol=mix(vec3(.014,.030,.082),vec3(.004,.009,.028),smoothstep(.05,.72,yp));
      nightCol=mix(nightCol,vec3(.042,.072,.145),pow(1.-yp,3.0));
      nightCol+=vec3(.26,.38,.64)*pow(sunDot,42.)*.36*(1.-storm*.85);
      vec3 col=mix(mix(dayCol,duskCol,dusk),nightCol,night);
      float cm=smoothstep(.04,.22,yp)*(1.-storm*.2);
      if(cm>.01){
        vec2 wind=vec2(clock*.0085,clock*.0038);
        float cBase=skyFbmLo(vec3(d.xz/(yp+.22)*.72+wind,3.2));
        float cDens=smoothstep(mix(.52,.36,storm),mix(.76,.62,storm),cBase)*cm*.68;
        vec3 cCol=mix(mix(vec3(.95,.96,.99),vec3(1.15,.62,.42),dusk),vec3(.16,.24,.39),night);
        col=mix(col,mix(cCol,mix(vec3(.42,.48,.56),vec3(.08,.12,.19),night),storm*.88),cDens);
      }
      if(storm>.01){
        float luma=dot(col,vec3(.2126,.7152,.0722));
        col=mix(col,mix(mix(vec3(.62,.71,.81),vec3(.64,.56,.60),dusk),vec3(.14,.21,.34),night)*(.22+.62*luma)*mix(1.,.58,rain),storm*.82);
      }
      return mix(hazeCol,col,smoothstep(-.02,.08+.16*mist+.06*rain,y));
    }
  `
  const horizon=`
    uniform float storm,rain,mist,clock;
    uniform vec3 hazeColor,sunDir;
    ${skyShaderShared}
    vec3 coast(vec3 d,float dusk,float night){
      vec3 base=mix(mix(vec3(.58,.66,.78),vec3(.42,.27,.33),dusk),vec3(.04,.07,.14),night);
      return mix(hazeColor,base,.22*(1.-storm));
    }
  `
  const skybox=new T.Mesh(new T.SphereGeometry(7600,64,32),new T.ShaderMaterial({
    name:'Physical Rayleigh skybox',
    side:T.BackSide,depthWrite:false,depthFunc:T.LessEqualDepth,
    uniforms:{...climate},
    vertexShader:`varying vec3 v; void main(){
      v=position;
      vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader:`varying vec3 v;uniform float dusk,night;
    ${horizon}
    void main(){
      vec3 d=normalize(v);
      vec3 c=physicalSkyColor(d,normalize(sunDir),dusk,night,storm,rain,mist,clock,hazeColor);
      if(d.y<0.){
        c=mix(coast(d,dusk,night),hazeColor,smoothstep(-.22,0.,d.y));
      }
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  skybox.material.userData.isSkybox=true
  skybox.frustumCulled=false
  skybox.matrixAutoUpdate=false
  // Draw skybox last among opaque meshes so hardware Early-Z skips occluded sky pixels
  skybox.renderOrder=9999;scene.add(skybox)
  const mirror=new T.PerspectiveCamera(),reflected=new T.WebGLRenderTarget(512,288)
  const reflection=new T.Matrix4(),refStrength={value:0}
  // Subdivided circular ocean well inside camera.far (9200) to prevent corner clipping & depth tearing
  const waterGeo=new T.CircleGeometry(7800,96)
  const water=new T.Mesh(waterGeo, new T.ShaderMaterial({
    name:'Harbor water surface',
    uniforms:{...climate,floodFront:{value:0},t:{value:0},pilot:{value:new V()},wake:{value:new V()},ref:{value:reflected.texture},transform:{value:reflection},amount:refStrength},vertexShader:`
    varying vec3 w;
    void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`
    varying vec3 w;uniform vec3 pilot,wake;uniform float t,amount,dusk,night,floodFront;uniform sampler2D ref;uniform mat4 transform;
    ${horizon}
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
    vec3 noiseGrad(vec2 p){
      vec2 a=floor(p),f=fract(p);
      vec2 u=f*f*(3.-2.*f);
      vec2 du=6.*f*(1.-f);
      float h00=hash(a);
      float h10=hash(a+vec2(1.,0.));
      float h01=hash(a+vec2(0.,1.));
      float h11=hash(a+vec2(1.,1.));
      float k1=h10-h00,k2=h01-h00,k3=h00-h10-h01+h11;
      return vec3(h00+k1*u.x+k2*u.y+k3*u.x*u.y,du.x*(k1+k3*u.y),du.y*(k2+k3*u.x));
    }
    void main(){
      if(abs(w.x)<832. && ((w.z>92. && w.z<820.)||(w.z< -92. && w.z> -1236.))){
        float travel=length(w.xz-vec2(858.,-1116.));
        if(w.y<=0.||travel>floodFront+1.4*noise(w.xz*.19+t*.44))discard;
      }
      vec3 v=cameraPosition-w;float dist=length(v);v/=dist;
      vec2 p=w.xz;
      // 3-octave analytic directional swell + capillary wave field (3x fewer hashes than finite differences)
      vec3 g1=noiseGrad(p*vec2(.16,.38)+vec2(t*.22,-t*.14));
      vec3 g2=noiseGrad(p*vec2(.52,1.18)+vec2(-t*.31,t*.26));
      vec3 g3=noiseGrad(p*vec2(1.85,3.25)+vec2(t*.42,t*.35));
      float w1=g1.x,w2=g2.x,w3=g3.x;
      float n=w1*.52+w2*.32+w3*.16;
      float nx=g1.y*(.18*.52)+g2.y*(.16*.40)+g3.y*(.14*.22);
      float nz=g1.z*(.18*.52)+g2.z*(.16*.40)+g3.z*(.14*.22);
      float detailFade=1.-smoothstep(180.,2200.,dist);
      vec3 norm=normalize(vec3(nx*(.42+.36*detailFade),1.,nz*(.46+.38*detailFade)));
      // Low passes leave two diverging crests and a short expanding wash.
      vec2 s=w.xz-pilot.xz;
      float radius=length(s),fall=1.-smoothstep(3.,14.,pilot.y+5.);
      float trail=-dot(wake.xy,s),across=abs(wake.x*s.y-wake.y*s.x);
      float radial=sin(radius*6.2-t*12.)*exp(-radius*.48);
      float crest=across-.21*trail-.36;
      float wedge=exp(-abs(crest)*1.48)*smoothstep(0.,2.2,trail)*(1.-smoothstep(6.,26.,trail))*wake.z;
      float wash=fall*(.125*radial+.28*wedge*cos(crest*4.8-t*5.));
      norm=normalize(norm+vec3(s.x,0.,s.y)*wash/max(.01,radius));
      if(rain>.01) {
        float chop=noise(p*vec2(4.4,6.7)+t*2.35)-.5;
        norm=normalize(norm+rain*vec3(chop*.24,0.,chop*.16));
      }
      vec3 sunN=normalize(sunDir);
      vec3 d=reflect(-v,norm);
      d.y=max(.01,d.y);
      // Seam-free fast procedural sky reflection matching the sky dome (zero atan() tear!)
      vec3 env=waterSkyColor(normalize(d),sunN,dusk,night,storm,rain,mist,clock,hazeColor);
      vec4 clip=transform*vec4(w,1.);
      vec2 uv=.5+.5*clip.xy/clip.w;
      uv+=norm.xz*vec2(.16,.34)*smoothstep(0.,12.,dist);
      vec2 edge=smoothstep(vec2(.0),vec2(.085),min(uv,1.-uv));
      env=mix(env,texture2D(ref,uv).rgb,edge.x*edge.y*amount);

      // Rich Atlantic cobalt deep water -> coastal cerulean-turquoise near Manhattan shoreline
      float shoreProx=1.-smoothstep(760.,1850.,length(w.xz));
      vec3 deepDay=vec3(.018,.115,.275);
      vec3 shallowDay=vec3(.048,.275,.455);
      vec3 dayWater=mix(deepDay,shallowDay,shoreProx*.72+smoothstep(.35,.78,w1)*.22);
      vec3 duskWater=mix(vec3(.018,.075,.195),vec3(.045,.155,.295),shoreProx*.6);
      vec3 nightWater=mix(vec3(.006,.024,.068),vec3(.012,.048,.115),shoreProx*.55);
      vec3 baseSea=mix(mix(dayWater,duskWater,dusk),nightWater,night)*(.80+n*.38);

      // Subsurface turquoise-cyan wave scatter when sunlight pierces wave crests
      float sss=pow(clamp(dot(v,-sunN+norm*.45),0.,1.),3.5)*smoothstep(.42,.82,n)*(1.-night)*(1.-storm*.8);
      baseSea+=vec3(.04,.34,.44)*sss*.42;

      // Physically calibrated Schlick Fresnel (F0 = 0.028 for saltwater)
      float ndv=clamp(dot(v,norm),0.,1.);
      float fresnel=.028+.94*pow(1.-ndv,4.2);
      vec3 reflTint=mix(mix(vec3(.78,.91,1.04),vec3(.96,.78,.72),dusk),vec3(.58,.74,1.0),night);
      vec3 c=mix(baseSea,env*reflTint,clamp(fresnel*.88,0.,.92));

      // Dual-lobe solar / lunar glint path across ripples
      float sDot=clamp(dot(sunN,d),0.,1.);
      vec3 glintCol=mix(mix(vec3(1.0,.94,.82),vec3(1.18,.64,.30),dusk),vec3(.64,.80,1.05),night);
      c+=glintCol*(pow(sDot,36.)*.26+pow(sDot,260.)*2.9)*mix(1.,.58,night)*(1.-storm*.92);

      // Crisp sea-foam lace along highest wave crests + jet wake wash
      float foamNoise=noise(p*vec2(2.6,3.4)+vec2(t*.38,-t*.22));
      float crestFoam=smoothstep(.68,.88,n)*smoothstep(.52,.78,foamNoise)*detailFade*(.24+.28*storm);
      vec3 foamCol=mix(mix(vec3(.88,.96,1.0),vec3(.95,.82,.76),dusk),vec3(.24,.36,.52),night);
      c=mix(c,foamCol,clamp(crestFoam,0.,.42));
      c+=mix(vec3(.72,.92,1.0),vec3(.32,.52,.72),night)*fall*(wedge*.86+abs(radial)*.18)*(.36+n*.76);

      c=mix(c,hazeColor,(1.-exp(-dist*(.00014+.00135*rain+.0032*mist)))*.88);
      if(dist>1200.)c=mix(c,hazeColor,smoothstep(1200.,5200.,dist));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  water.material.userData.isWater=true
  water.rotation.x=-Math.PI/2;water.position.y=-5.02;water.updateMatrix();water.matrixAutoUpdate=false;scene.add(water)
  const last=new V(1e5,0,0)
  let ratio=1,resolutionSetting=90,reflections=1,reflectionHz=12,shadowInterval=.14,dirty=true,lastShadow=-Infinity,lastAniso=-1,lastRequestedAniso=4,wasInGarage=false
  function applyAnisotropy(requested,force=false){
    lastRequestedAniso=requested
    const maxA=isSoftwareGl?1:Math.min(renderer.capabilities.getMaxAnisotropy?.()||8,Math.max(1,Number(requested)||8))
    if(!force&&maxA===lastAniso)return
    lastAniso=maxA
    scene.traverse(obj=>{
      const mats=Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[]
      for(const m of mats){
        for(const slot of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap']){
          const tex=m?.[slot]
          if(tex&&tex.anisotropy!==maxA){tex.anisotropy=maxA;tex.needsUpdate=true}
        }
      }
    })
  }
  function refreshAnisotropy(){applyAnisotropy(lastRequestedAniso,true)}
  function setLightPhase(phase){
    const p=phase==='night'?'night':(phase==='sunset'||phase===true)?'sunset':'day'
    dusk.value=p==='sunset'?1:0
    night.value=p==='night'?1:0
    weather.apply()
    dirty=true
  }
  function sunset(value){
    if(value==='night'||value==='sunset'||value==='day')setLightPhase(value)
    else setLightPhase(value?'sunset':'day')
  }
  function setSunAngle(deg){
    if(deg==null||!Number.isFinite(Number(deg))){
      scene.userData.sunAngleOverride=null
      weather.apply()
      dirty=true
      return
    }
    const rad=T.MathUtils.degToRad(T.MathUtils.clamp(Number(deg),2,88))
    const horiz=Math.cos(rad)
    const dirVec=new V(-0.56*horiz,Math.sin(rad),0.74*horiz).normalize()
    scene.userData.sunAngleOverride=dirVec
    lightDir.copy(dirVec)
    sun.position.copy(sun.target.position).addScaledVector(lightDir,335)
    dirty=true
  }
  function setWetPuddles(on){
    const next=on?1:0
    if(scene.userData.wetPuddlesOverride!==next){
      scene.userData.wetPuddlesOverride=next
      dirty=true
    }
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    const coarse=matchMedia('(pointer:coarse)').matches
    const maxTex=renderer.capabilities.maxTextureSize||4096
    const target=computeRenderTargetSize({
      cssWidth:innerWidth,cssHeight:innerHeight,devicePixelRatio,
      resolutionSetting,adaptiveScale:ratio,
      isSoftwareGl,isDesktop:platform.isDesktop,isCoarse:coarse,maxTextureSize:maxTex
    })
    renderer.setPixelRatio(target.pixelRatio)
    renderer.setSize(innerWidth,innerHeight,false)
    scene.userData.renderTargetInfo=target
  }
  function configure(v){
    const tier=Math.max(0,Math.min(5,Number(v.shadows??2)|0))
    const maxTex=renderer.capabilities.maxTextureSize||4096
    const size=computeShadowMapSize(tier,{isSoftwareGl,maxTextureSize:maxTex})
    const sm=sun.shadow
    if(sm.mapSize.x!==size){
      sm.map?.dispose();sm.map=null
      sm.mapSize.set(size,size)
      renderer.shadowMap.enabled=sun.castShadow=!!size
      renderer.shadowMap.needsUpdate=!!size
      lastShadow=-Infinity;dirty=true
    }
    shadowInterval=isSoftwareGl?([1,.45,.38,.32,.28,.25][tier]??.38):([1,.34,.28,.22,.18,.15][tier]??.28)
    reflections=Math.max(0,Math.min(2,Number(v.reflections??1)|0))
    reflectionHz=isSoftwareGl?2:reflections===2?8:5
    stamp=-Infinity
    if(reflections>0){
      const rw=isSoftwareGl?192*(reflections||1):reflections===2?(platform.isDesktop?640:512):320
      const rh=isSoftwareGl?108*(reflections||1):reflections===2?(platform.isDesktop?360:288):180
      if(reflected.width!==rw||reflected.height!==rh)reflected.setSize(rw,rh)
    }
    applyAnisotropy(v.anisotropy??4)
    fx.configure(v,{isDesktop:platform.isDesktop})
    const nextRes=Number(v.resolution)||90
    if(resolutionSetting!==nextRes||ratio!==1){
      resolutionSetting=nextRes;ratio=1;resize()
    }
  }

  // The river is projected with the matrix that generated the texture.
  // Reuse both together between samples, including on high refresh panels.
  const refEye=new V(),refAngle=new T.Quaternion(),dir=new V(),camUp=new V()
  let stamp=-Infinity,lastFov=0
  if(video)configure(video)
  resize();addEventListener('resize',resize)
  function render(time,where,speed=0,turn=0,velocity){
    const updateShelter=dirty
    if(!inArctic&&weather.update(time))dirty=true
    if(scene.userData.wetPuddlesOverride&&scene.userData.climate?.wetness){
      scene.userData.climate.wetness.value=Math.max(scene.userData.climate.wetness.value,0.92)
    }
    weather.hide()
    const uniforms=water.material.uniforms
    const nextWaterY=scene.userData.flood?.level??-5.02
    if(water.position.y!==nextWaterY){water.position.y=nextWaterY;water.updateMatrix()}
    uniforms.floodFront.value=scene.userData.flood?.front??0
    uniforms.pilot.value.copy(where)
    const vx=velocity?.x||0,vz=velocity?.z||0
    const horiz=Math.max(.001,Math.hypot(vx,vz))
    uniforms.wake.value.set(vx/horiz,vz/horiz,T.MathUtils.smoothstep(horiz,5,49))
    water.material.uniforms.t.value=time
    if(skybox.position.distanceToSquared(camera.position)>.0001){skybox.position.copy(camera.position);skybox.updateMatrix()}
    const inGarage=!inArctic&&where.y<-16&&where.y>-56&&((Math.abs(where.x-52)<28&&Math.abs(where.z)<22)||(Math.abs(where.x-52)<12&&where.z>=0&&where.z<92))
    scene.userData.inGarage=inGarage
    if(inGarage){
      water.visible=false
      skybox.visible=false
      scene.fog.density=.00018
      wasInGarage=true
    }else{
      water.visible=!inArctic
      skybox.visible=true
      if(wasInGarage){
        wasInGarage=false
        if(!inArctic)weather.apply()
      }
    }
    // The deck starts in reflection range. Schedule shadows before the
    // first city draw, including the mirror pass, so a PCF sampler never
    // sees an uninitialized fallback texture on the first frame.
    // Enforce shadowInterval cooldown on movement as well so high-speed flight
    // never stalls the GPU by re-rendering the city shadow map repeatedly.
    const moveShadowDist=speed>.35?68:44
    if(!inGarage&&(time<=lastShadow||((dirty||last.distanceToSquared(where)>moveShadowDist*moveShadowDist)&&time-lastShadow>=shadowInterval))){
      lastShadow=time
      last.copy(where);sun.target.position.copy(where);sun.position.copy(where).addScaledVector(lightDir,335)
      renderer.shadowMap.needsUpdate=true;dirty=false
    }
    const altFade=1-T.MathUtils.smoothstep(where.y,115,152)
    refStrength.value=inArctic||inGarage||!reflections||scene.userData.inTunnel?0:(1-T.MathUtils.smoothstep(Math.abs(where.z),110,225))*altFade
    if(!inGarage&&scene.userData.optimizer){
      scene.userData.optimizer.update(camera,inArctic?'arctic':'city')
    }
    const effectiveRefHz=speed>.45?Math.min(reflectionHz,7):reflectionHz
    if(refStrength.value<0.02||(isSoftwareGl&&reflections<2))stamp=-Infinity
    else if(time<stamp||((time-stamp>=1/effectiveRefHz)&&(
      camera.position.distanceToSquared(refEye)>24||Math.abs(camera.quaternion.dot(refAngle))<.994||
      Math.abs(camera.fov-lastFov)>2.0||mirror.aspect!==camera.aspect))){
      stamp=time;lastFov=camera.fov;refEye.copy(camera.position);refAngle.copy(camera.quaternion)
      camera.getWorldDirection(dir)
      camUp.set(0,1,0).applyQuaternion(camera.quaternion)
      mirror.position.copy(camera.position);mirror.position.y=water.position.y*2-camera.position.y
      dir.y*=-1;camUp.y*=-1
      mirror.up.copy(camUp);mirror.lookAt(dir.add(mirror.position))
      mirror.fov=camera.fov+4;mirror.aspect=camera.aspect;mirror.near=.4;mirror.far=2600
      mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
      reflection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      skybox.position.copy(mirror.position);skybox.updateMatrix()
      const prevShadowUpdate=renderer.shadowMap.needsUpdate
      renderer.shadowMap.needsUpdate=false
      water.visible=false;renderer.setRenderTarget(reflected);renderer.render(scene,mirror);renderer.setRenderTarget(null)
      renderer.shadowMap.needsUpdate=prevShadowUpdate
      skybox.position.copy(camera.position);skybox.updateMatrix();water.visible=!inArctic
    }
    if(!inArctic&&!inGarage&&scene.userData.rain)scene.userData.rain.render(renderer,camera,skybox,water,where,reflections)
    if(!inArctic&&!inGarage)weather.rain(renderer,camera,updateShelter)
    scene.userData.frameInfo=fx.render(scene,camera,speed,turn,inArctic?-1:dusk.value,time)
    weather.hide()
  }
  function afterDraw(cb){
    if(!isSoftwareGl)return requestAnimationFrame(cb)
    const gl=renderer.getContext()
    if(typeof gl?.fenceSync==='function'){
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      const poll=()=>{
        const state=sync?gl.getSyncParameter(sync,gl.SYNC_STATUS):gl.SIGNALED
        if(state===gl.UNSIGNALED){
          setTimeout(poll,5)
        }else{
          if(sync)gl.deleteSync(sync)
          setTimeout(()=>cb(performance.now()),80)
        }
      }
      setTimeout(poll,5)
      return 0
    }
    return setTimeout(()=>cb(performance.now()),80)
  }
  // Compile the actual linear-light programs while the hangar is visible.
  // Never reparent the pilot or render the city over the menu during preflight.
  let preparing
  function warm(lead,active,deck,preload){
    if(preparing)return preparing
    if(isSoftwareGl){
      scene.userData.warmStats={compiled:0,hiddenRevealed:0,parallel:false,skipped:true}
      preparing=Promise.resolve(scene.userData.warmStats)
      return preparing
    }
    const next=()=>new Promise(done=>setTimeout(()=>requestAnimationFrame(done),16))
    const queue=async()=>{
      await next()
      const extra=[...(scene.userData.flightPrograms||[]),...(preload?.()||[])].filter(Boolean)
      const roots=[scene,...extra,...(lead&&lead.parent!==scene?[lead]:[])]
      const hidden=collectHiddenCompileRoots(roots)
      const hasKhr=renderer.extensions.has('KHR_parallel_shader_compile')
      const prev=renderer.getRenderTarget()
      let compiled=0
      try{
        for(const node of hidden)node.visible=true
        renderer.setRenderTarget(reflected)
        if(hasKhr){
          const jobs=[renderer.compileAsync(scene,camera)]
          for(const root of extra)jobs.push(renderer.compileAsync(root,camera,scene))
          if(lead&&lead.parent!==scene)jobs.push(renderer.compileAsync(lead,camera,scene))
          // compileAsync traverses the scene graph synchronously; hide temporary
          // nodes immediately so they never render during the main menu frame.
          for(const node of hidden)node.visible=false
          compiled=jobs.length
          await Promise.all(jobs)
        }else{
          renderer.compile(scene,camera)
          compiled++
          for(const node of hidden)node.visible=false
          for(const root of extra){
            await next()
            if(!active())break
            for(const node of hidden)node.visible=true
            renderer.compile(root,camera,scene)
            for(const node of hidden)node.visible=false
            compiled++
          }
          if(lead&&lead.parent!==scene&&active()){
            await next()
            for(const node of hidden)node.visible=true
            renderer.compile(lead,camera,scene)
            for(const node of hidden)node.visible=false
            compiled++
          }
        }
        fx.warmOptics?.(scene,camera)
        fx.warmClouds(scene,camera)
      }finally{
        for(const node of hidden)node.visible=false
        renderer.setRenderTarget(prev)
      }
      scene.userData.warmStats={compiled,hiddenRevealed:hidden.length,parallel:hasKhr}
      if(!active())return scene.userData.warmStats
      // Exercise only the primary launch view offscreen to prime VAOs without freezing startup.
      const probe=new T.PerspectiveCamera(83,1.78,.2,2600)
      for(const [x,y,z,fall] of [[deck.x,deck.top+2,deck.spawnZ+3,0],[deck.x,deck.top+3,deck.exit,-12]]){
        await next()
        if(!active())break
        probe.position.set(x,y,z);probe.lookAt(x,y+fall,z-80)
        const dest=renderer.getRenderTarget(),prior=reflected.viewport.clone(),skyPos=skybox.position.clone(),wasWater=water.visible
        try{
          if(z===deck.spawnZ+3&&sun.castShadow){
            sun.target.position.copy(probe.position)
            sun.position.copy(probe.position).addScaledVector(lightDir,335)
            renderer.shadowMap.needsUpdate=true
          }
          skybox.position.copy(probe.position);skybox.updateMatrix();water.visible=false
          reflected.viewport.set(0,0,96,54);renderer.setRenderTarget(reflected)
          renderer.render(scene,probe)
        }finally{
          reflected.viewport.copy(prior);water.visible=wasWater;skybox.position.copy(skyPos);skybox.updateMatrix()
          renderer.setRenderTarget(dest)
        }
      }
      return scene.userData.warmStats
    }
    preparing=queue()
    return preparing
  }
  // The driver defers buffer allocation and shader binding until a real
  // draw. Warm only the pier in a small corner of the offscreen target.
  function primePark(pier){
    const target=renderer.getRenderTarget(),previous=reflected.viewport.clone()
    const first=new T.PerspectiveCamera(82,1.77,.1,480)
    first.position.set(-166,31,-997);first.lookAt(-192,11,-1123);first.updateMatrixWorld()
    const hidden=scene.children.filter(m=>m.visible&&!m.isLight&&m!==pier.root)
    try{
      for(const m of hidden)m.visible=false
      reflected.viewport.set(0,0,96,54)
      renderer.setRenderTarget(reflected)
      // Allocate the depth texture before any shadow sampler is bound.
      renderer.shadowMap.needsUpdate=true
      pier.update(0,first.position,0);pier.drawGuests(first.position,first)
      renderer.render(scene,first)
    }finally{
      for(const m of hidden)m.visible=true
      reflected.viewport.copy(previous)
      renderer.setRenderTarget(target)
    }
  }
  let inArctic=false
  const arcticBg=new T.Color(0x0b1a2d)
  function setArcticMode(on){
    inArctic=!!on
    scene.userData.inArctic=inArctic
    water.visible=!inArctic
    skybox.visible=true
    if(inArctic){
      scene.fog.color.setHex(0xb8d4ea)
      scene.fog.density=.00105
      sun.color.setHex(0xd8ecff);sun.intensity=2.45
      rim.color.setHex(0x64f2c8);rim.intensity=.85
      hemi.color.setHex(0xcbe8ff);hemi.groundColor.setHex(0x7ca2bf);hemi.intensity=1.28
      scene.background=arcticBg
      sun.position.copy(sun.target.position).addScaledVector(lightDir,335)
    }else{
      scene.background=null
      weather.apply()
    }
    dirty=true
  }
  return {scene,camera,renderer,render,configure,sunset,setLightPhase,setArcticMode,setSunAngle,setWetPuddles,refreshAnisotropy,warm,afterDraw,primePark,weather,platform,get isDesktop(){return platform.isDesktop},get isSoftwareGl(){return isSoftwareGl},get dusk(){return dusk.value===1},get night(){return night.value===1},get arctic(){return inArctic},showcase:hall=>fx.render(hall,camera),shadow:()=>dirty=true,scale(s){if(Math.abs(s-ratio)>=0.04){ratio=s;resize()}}}
}
