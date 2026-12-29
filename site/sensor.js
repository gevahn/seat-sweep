// Call from a user gesture. Prefer the native sensor timestamp where available.
export async function startSensor(push,failed){
  const motion=window.DeviceMotionEvent
  if(typeof motion?.requestPermission==='function'&&await motion.requestPermission()!=='granted')throw Error('Motion access denied. Allow motion in browser settings and retry.')
  let active=true,last=-1,device,timeout,fallback=false
  const add=(time,v)=>{
    if(!active||!v||time<=last||![time,v.x,v.y,v.z].every(Number.isFinite))return
    last=time
    push([time,v.x,v.y,v.z])
  }
  function onMotion(e){
    add(e.timeStamp>1e12?e.timeStamp-performance.timeOrigin:e.timeStamp,e.accelerationIncludingGravity??e.acceleration)
  }
  function switchToMotion(){
    if(!active||fallback)return
    fallback=true
    device?.stop()
    window.addEventListener('devicemotion',onMotion)
  }
  if(window.Accelerometer){
    try{
      device=new Accelerometer({frequency:200})
      device.onreading=()=>add(device.timestamp,device)
      device.onerror=()=>last<0?switchToMotion():failed('Motion sensor interrupted. Check permissions and retry.')
      device.start()
      timeout=setTimeout(()=>{if(last<0)switchToMotion()},850)
    }catch{switchToMotion()}
  }else switchToMotion()
  return ()=>{active=false;clearTimeout(timeout);device?.stop();window.removeEventListener('devicemotion',onMotion)}
}

