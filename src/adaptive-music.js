// Layered Adaptive Rock / Industrial Combat Music Stems (Item 94)
// Synthesizes driving bassline, distorted power-chord guitar pulse, and industrial
// percussion purely via Web Audio API, smoothly crossfading intensity during
// Boss Phase II, Overdrive, and F1 final laps without external audio downloads.

export function createAdaptiveMusic(){
  let ctx=null,masterGain=null,bassGain=null,guitarGain=null,drumGain=null
  let enabled=true,muted=false,volume=.34
  let intensity=0,targetIntensity=0,mode='patrol'
  let stepIndex=0,stepAccum=0

  // Driving industrial E-minor riff frequencies (Hz)
  const BASS_NOTES=[82.41,82.41,98.00,82.41,110.00,82.41,92.50,73.42]
  const GUITAR_CHORDS=[[164.81,246.94],[164.81,246.94],[196.00,293.66],[164.81,246.94],[220.00,329.63],[196.00,293.66],[185.00,277.18],[146.83,220.00]]

  function ensureContext(){
    if(ctx||typeof window==='undefined')return
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC)return
    try{
      ctx=new AC()
      masterGain=ctx.createGain();masterGain.gain.value=0
      bassGain=ctx.createGain();bassGain.gain.value=0
      guitarGain=ctx.createGain();guitarGain.gain.value=0
      drumGain=ctx.createGain();drumGain.gain.value=0
      const comp=ctx.createDynamicsCompressor()
      comp.threshold.value=-18;comp.ratio.value=4
      bassGain.connect(comp)
      guitarGain.connect(comp)
      drumGain.connect(comp)
      comp.connect(masterGain).connect(ctx.destination)
    }catch{
      ctx=null
    }
  }

  function makeDistortionCurve(amount=45){
    const n=256,curve=new Float32Array(n)
    for(let i=0;i<n;i++){
      const x=(i*2)/n-1
      curve[i]=((3+amount)*x*20*(Math.PI/180))/(Math.PI+amount*Math.abs(x))
    }
    return curve
  }
  let distCurve=null

  function playStep(now){
    if(!ctx||ctx.state!=='running'||intensity<.08||muted||!enabled)return
    const idx=stepIndex%8
    const noteHz=BASS_NOTES[idx]*(mode==='f1'?1.12:1)
    // 1. Driving sawtooth sub-bass pulse
    const bOsc=ctx.createOscillator(),bFilt=ctx.createBiquadFilter(),bEnv=ctx.createGain()
    bOsc.type='sawtooth';bOsc.frequency.setValueAtTime(noteHz,now)
    bFilt.type='lowpass';bFilt.frequency.setValueAtTime(220+intensity*380,now)
    bEnv.gain.setValueAtTime(.001,now)
    bEnv.gain.exponentialRampToValueAtTime(.22,now+.015)
    bEnv.gain.exponentialRampToValueAtTime(.001,now+.22)
    bOsc.connect(bFilt).connect(bEnv).connect(bassGain)
    bOsc.start(now);bOsc.stop(now+.24)

    // 2. Industrial kick & metallic snare (kicks in above 0.35 intensity)
    if(intensity>.3){
      if(idx%2===0){
        const kOsc=ctx.createOscillator(),kEnv=ctx.createGain()
        kOsc.type='sine'
        kOsc.frequency.setValueAtTime(135,now)
        kOsc.frequency.exponentialRampToValueAtTime(38,now+.11)
        kEnv.gain.setValueAtTime(.35,now)
        kEnv.gain.exponentialRampToValueAtTime(.001,now+.14)
        kOsc.connect(kEnv).connect(drumGain)
        kOsc.start(now);kOsc.stop(now+.15)
      }
      if(idx===2||idx===6){
        const sOsc=ctx.createOscillator(),sEnv=ctx.createGain()
        sOsc.type='triangle';sOsc.frequency.setValueAtTime(210,now)
        sOsc.frequency.exponentialRampToValueAtTime(95,now+.09)
        sEnv.gain.setValueAtTime(.18,now)
        sEnv.gain.exponentialRampToValueAtTime(.001,now+.11)
        sOsc.connect(sEnv).connect(drumGain)
        sOsc.start(now);sOsc.stop(now+.12)
      }
    }

    // 3. Distorted industrial rock power-chord guitar pulse (Boss Phase II / Overdrive / F1 Final Lap)
    if(intensity>.55&&(idx===0||idx===3||idx===4||idx===6)){
      if(!distCurve)distCurve=makeDistortionCurve(60)
      const [rootHz,fifthHz]=GUITAR_CHORDS[idx]
      const shaper=ctx.createWaveShaper();shaper.curve=distCurve
      const gFilt=ctx.createBiquadFilter();gFilt.type='bandpass';gFilt.frequency.value=1250;gFilt.Q.value=.9
      const gEnv=ctx.createGain()
      gEnv.gain.setValueAtTime(.001,now)
      gEnv.gain.exponentialRampToValueAtTime(.11,now+.012)
      gEnv.gain.exponentialRampToValueAtTime(.001,now+.28)
      for(const hz of [rootHz,fifthHz]){
        const gOsc=ctx.createOscillator()
        gOsc.type='sawtooth';gOsc.frequency.setValueAtTime(hz*(mode==='f1'?1.12:1),now)
        gOsc.connect(shaper)
        gOsc.start(now);gOsc.stop(now+.30)
      }
      shaper.connect(gFilt).connect(gEnv).connect(guitarGain)
    }

    stepIndex++
  }

  function setIntensity(level,nextMode='patrol'){
    targetIntensity=Math.max(0,Math.min(1,Number(level)||0))
    mode=nextMode||'patrol'
  }

  function setMuted(m){muted=!!m}
  function setVolume(v){volume=Math.max(0,Math.min(1,Number(v)||0))}
  function setEnabled(on){enabled=!!on}

  let lastActiveVol=-1
  function update(dt){
    intensity+=(targetIntensity-intensity)*Math.min(1,dt*2.4)
    if(intensity>.08&&enabled&&!muted){
      ensureContext()
      if(ctx&&ctx.state==='suspended')ctx.resume?.().catch?.(()=>{})
    }
    if(!ctx||!masterGain)return
    const now=ctx.currentTime
    const activeVol=(enabled&&!muted&&intensity>.05)?volume*intensity:0
    if(activeVol===0&&lastActiveVol===0){
      stepAccum=0
      return
    }
    lastActiveVol=activeVol
    masterGain.gain.setTargetAtTime(activeVol,now,.08)
    bassGain.gain.setTargetAtTime(Math.min(1,intensity*1.2),now,.08)
    drumGain.gain.setTargetAtTime(Math.max(0,(intensity-.25)*1.3),now,.08)
    guitarGain.gain.setTargetAtTime(Math.max(0,(intensity-.5)*1.8),now,.08)

    if(!enabled||muted||intensity<=.08){stepAccum=0;return}
    const bpm=mode==='f1'?148:(126+intensity*20)
    const stepDur=60/bpm/2 // 8th notes
    stepAccum+=dt
    if(stepAccum>=stepDur){
      stepAccum%=stepDur
      playStep(now)
    }
  }

  return {
    setIntensity,setMuted,setVolume,setEnabled,update,
    get intensity(){return intensity},
    get mode(){return mode}
  }
}
