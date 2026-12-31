import * as T from 'three'

// Iconic Cast Radio Comms (Pepper Potts, J.A.R.V.I.S., Ultron)

export const CAST_LINES={
  balcony_launch:{speaker:'J.A.R.V.I.S.',text:'Balcony drop confirmed, sir. Deploying armor mid-flight.'},
  roxxon_alert:{speaker:'PEPPER POTTS',text:'Tony, Roxxon’s coastal refinery just brought illegal rail turrets online!'},
  roxxon_clear:{speaker:'PEPPER POTTS',text:'Roxxon power core is offline. Stark legal will handle the rest.'},
  stratosphere:{speaker:'J.A.R.V.I.S.',text:'Stratosphere reached. Veronica orbital satellite in direct line of sight.'},
  veronica_drop:{speaker:'J.A.R.V.I.S.',text:'Veronica pod released from orbit. Deploying Hulkbuster Mark 44!'},
  ultron_hack:{speaker:'ULTRON',text:'There are no strings on me, Tony. Your precious J.A.R.V.I.S. is mine.'},
  turbine_save:{speaker:'PEPPER POTTS',text:'Meridian turbine stabilized! That was way too close, Tony.'}
}

export function createCastAndWingman(_scene,{notify,voice}={}){
  let lastSpeak=0
  const pos=new T.Vector3()

  function speak(key,force=false){
    const entry=CAST_LINES[key]
    if(!entry)return
    const now=typeof performance!=='undefined'?performance.now():Date.now()
    if(!force&&now-lastSpeak<2400)return
    lastSpeak=now
    notify?.(`${entry.speaker}   /   ${entry.text}`,2.2)
    voice?.(entry.text,force)
  }

  return {
    speak,
    update(){},
    get active(){return false},
    get position(){return pos}
  }
}
