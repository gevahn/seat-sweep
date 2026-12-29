import {estimate,lead,pilotHz,pulses} from './latency.js'
import qr from './qrcode.mjs'
import {tones,step,duration,rate,measure,levels} from './measure.js'
import {parse} from './log.js'
import {startSensor} from './sensor.js'
import {add,render,demo} from './results.js'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const paired=!demo&&params.has('at')
const at=Number(params.get('at'))
const status=msg=>$('status').textContent=msg
const mode=()=>paired?'listen':$('mode').value
let session,pairedDone=false
$('how').onclick=()=>$('help').showModal()
$('close').onclick=()=>$('help').close()
for(const button of $('positions').children)button.onclick=()=>{
  for(const b of $('positions').children)b.setAttribute('aria-pressed',b===button)
}
if(demo||paired){
  $('banner').hidden=false
  $('banner').textContent=demo?'Simulated readings · No audio or recording.':'Phone sensor · Stop playback on the other device.'
  $('demo').textContent=demo?'Exit demo':'Unpair'
  $('demo').href='./'
  if(paired){
    $('mode').parentElement.hidden=true
    $('level').value=levels.includes(+params.get('level'))?params.get('level'):'-36'
    $('level').disabled=true
  }else $('fields').disabled=true
}
function setup(){
  const role=mode()
  $('length').textContent=role==='both'?'10–60 Hz · 44 s':'10–60 Hz · 38 s'
  $('import').hidden=role!=='import'
  $('location').hidden=role==='play'
  document.querySelector(role==='play'?'#playerLevel':'#location .pair').append($('level').parentElement)
  $('go').textContent=demo?'Exit demo to measure':{both:'Start sweep',play:'Show QR & start countdown',listen:'Arm phone sensor',import:'Analyze recording'}[role]
  $('tip').textContent=demo?'Compare simulated runs below.':{
    both:'Pair the receiver in Bluetooth settings. Start low. Three pulses measure delay automatically. Keep still and leave this page visible.',
    play:'Audio starts after 45 seconds even without a phone. Connect the receiver and start at low volume.',
    listen:'Arm before the countdown ends. Secure the phone and keep this page visible.',
    import:'Select the test level used on the player. Only analyzed readings are saved.'
  }[role]
}
setup()
$('mode').onchange=()=>{status('');setup()}
function idle(){
  if(session||!paired||pairedDone)return
  const left=Math.ceil((at-Date.now())/1000)
  $('go').disabled=!(left>5&&left<=50)
  status($('go').disabled?'Pairing expired. Start a new countdown on the player.':'Playback in '+left+' s')
}
if(paired){idle();setInterval(idle,500)}
function finish(msg){
  const s=session
  if(!s)return
  session=null
  clearInterval(s.timer)
  s.stop?.()
  s.lock?.release().catch(()=>{})
  if(s.ctx){
    if(s.master)s.master.gain.setTargetAtTime(0,s.ctx.currentTime,.005)
    setTimeout(()=>s.ctx.close().catch(()=>{}),35)
  }
  $('go').classList.remove('stop')
  document.body.classList.remove('running')
  $('fields').disabled=$('remove').disabled=$('target').disabled=$('ref').disabled=false
  $('pairCode').hidden=$('progress').hidden=true
  setup();render();status(msg)
  if(paired){
    history.replaceState(null,'','./')
    $('go').textContent='Return to setup'
    $('go').onclick=()=>location.reload()
    pairedDone=true
  }
}

function schedule(s,delay){
  const ctx=s.ctx
  if(ctx.state!=='running')throw Error('Audio paused. Check the output device and retry.')
  const start=ctx.currentTime+delay/1000
  s.master=ctx.createGain()
  s.master.connect(ctx.destination)
  function tone(hz,offset,length){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),t=start+offset/1000,end=t+length/1000
    osc.frequency.value=hz
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(10**(s.run.level/20),t+.09)
    gain.gain.setValueAtTime(10**(s.run.level/20),end-.09)
    gain.gain.linearRampToValueAtTime(0,end)
    osc.connect(gain).connect(s.master)
    osc.start(t);osc.stop(end)
  }
  if(s.pilot)for(const [offset,len] of pulses)tone(s.pilot,offset,len)
  tones.forEach((hz,i)=>tone(hz,(s.pilot?lead:0)+i*step,2200))
}
function showQR(s){
  const url=new URL('./',location.href)
  url.searchParams.set('at',s.wall)
  url.searchParams.set('level',s.run.level)
  const code=qr(0,'M')
  code.addData(url.href);code.make()
  $('pairCode').innerHTML=code.createSvgTag({cellSize:4,margin:16,scalable:true})+'Scan on your phone and tap Arm.'
  $('pairCode').hidden=false
}
function analyze(s,samples){
  const points=tones.map((_,i)=>measure(samples,i))
  if(!points.some(p=>p.rms!=null))return finish('No usable samples. Check the sensor rate and timing.')
  s.run.points=points
  finish('Run saved. See Frequency readings below.')
  add(s.run)
}
function tick(s){
  if(s!==session)return
  const now=performance.now()
  if(!s.start){
    if(now-s.probe<1600)return
    s.run.fs=rate(s.samples)
    if(!(s.run.fs>=23&&s.samples.length>=20))return finish('No usable motion sensor. Allow motion on a phone, or import a higher-rate CSV.')
    const delay=paired?at-Date.now():3500
    if(delay<2200)return finish('Too late for the baseline. Restart the player countdown.')
    s.start=now+delay
    if(s.ctx){
      s.pilot=pilotHz(s.run.fs)
      schedule(s,delay)
    }
    render(s.run)
  }
  if(s.ctx&&s.ctx.state!=='running')return finish('Audio interrupted. Repeat the sweep.')
  if(s.pilot&&s.run.delayMs===undefined&&now>=s.start){
    if(now-s.start<4400)return status('Measuring seat delay · '+s.pilot+' Hz · Keep still')
    s.run.delayMs=estimate(s.samples.map(([t,...v])=>[t-s.start,...v]),s.pilot)
    s.start+=lead+(s.run.delayMs??0)
    render(s.run)
  }
  const t=now-s.start
  if(t<0)return status('Start in '+Math.ceil(-t/1000)+' s · '+(s.play?'Keep this page open':'Hold still'))
  $('pairCode').hidden=true
  $('progress').hidden=false
  $('progress').value=Math.min(1,t/duration)
  const k=Math.floor(t/step)
  const samples=()=>s.samples.map(([time,x,y,z])=>[time-s.start,x,y,z])
  if(t>=duration)return s.play?finish('Playback complete.'):analyze(s,samples())
  if(!s.play&&s.run.points.length<k){
    const data=samples()
    while(s.run.points.length<k)s.run.points.push(measure(data,s.run.points.length))
    render(s.run)
  }
  const msg=tones[k]+' Hz · '+(k+1)+' of '+tones.length
  if($('status').textContent!==msg)status(msg)
}
$('go').onclick=async()=>{
  if(demo)return location.assign('./')
  if(session)return finish(paired?'Recording stopped. Stop audio on the player.':'Stopped. No run saved.')
  const s=session={play:mode()==='play',samples:[],run:{id:crypto.randomUUID(),date:Date.now(),place:document.querySelector('[aria-pressed=true]').dataset.place,posture:$('posture').value,level:+$('level').value,points:[]}}
  $('go').classList.add('stop')
  document.body.classList.add('running')
  $('fields').disabled=$('remove').disabled=$('target').disabled=$('ref').disabled=true
  $('go').textContent=paired?'Stop recording':'Stop'
  status('Preparing…')
  try{
    if(mode()==='import'){
      const file=$('file').files[0]
      if(!file||file.size>15000000)throw Error('Choose a CSV up to 15 MB.')
      const text=await file.text()
      if(session===s)analyze(s,parse(text,+$('startTime').value))
      return
    }
    if(!paired)s.ctx=new AudioContext()
    const sensor=s.play?null:startSensor(row=>s.samples.push(row),msg=>{if(session===s)finish(msg)}).then(stop=>{if(session===s)s.stop=stop;else stop()})
    await Promise.all([sensor,s.ctx?.resume()])
    if(session!==s)return
    navigator.wakeLock?.request('screen').then(l=>{if(session===s)s.lock=l;else l.release()}).catch(()=>{})
    s.probe=performance.now()
    if(s.play){
      s.start=s.probe+45000
      s.wall=Date.now()+45000
      schedule(s,45000);showQR(s)
    }else status('Checking motion sensor…')
    s.timer=setInterval(()=>{try{tick(s)}catch(e){if(session===s)finish(e.message)}},100)
  }catch(e){if(session===s)finish(e.message)}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)finish('Page hidden. Sweep cancelled.')})
window.addEventListener('pagehide',()=>finish('Stopped.'))
navigator.serviceWorker?.register('./sw.js').catch(()=>{})

