import {fit,rate} from './measure.js'

// Nonuniform spacing distinguishes matching the sequence from matching a single beat.
export const pulses=[[0,500],[950,700],[2200,500]]
export const lead=6000
export const pilotHz=fs=>fs>=47?20:fs>=35?15:10
export function estimate(samples,hz){
  const data=samples.filter(r=>r[0]>=-600&&r[0]<=4250)
  const fs=rate(data)
  if(fs*.44<hz||data[0]?.[0]>-400||data.at(-1)?.[0]<4100)return null
  // Fit phase independently in short windows, so the shaker's phase shift
  // cannot be mistaken for an extra cycle of transmission delay.
  const envelope=[]
  for(let t=-250;t<=3950;t+=20){
    const frame=data.filter(r=>Math.abs(r[0]-t)<120)
    const {rms}=fit(frame,hz,true)
    if(rms==null)return null
    envelope.push([t,rms])
  }
  const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
  const avg=mean(envelope.map(r=>r[1]))
  let best=-1,delay
  for(let lag=-150;lag<=1200;lag+=10){
    const template=envelope.map(([t])=>{
      const u=t-lag
      return Math.max(0,...pulses.map(([start,len])=>Math.min(1,(u-start+60)/190,(start+len-u+60)/190)))
    })
    const center=mean(template)
    let xx=0,yy=0,xy=0
    envelope.forEach(([,v],i)=>{
      const x=template[i]-center,y=v-avg
      xx+=x*x;yy+=y*y;xy+=x*y
    })
    const score=xy/Math.sqrt(xx*yy)
    if(score>best){best=score;delay=lag}
  }
  if(best<.82||delay< -30||delay>1000)return null
  const noise=mean(envelope.filter(([t])=>pulses.every(([start,len])=>
    t-delay<start-130||t-delay>start+len+130)).map(r=>r[1]))
  for(const [start,len] of pulses){
    const signal=mean(envelope.filter(([t])=>Math.abs(t-delay-start-len/2)<len/2-140).map(r=>r[1]))
    if(signal<Math.max(.003,noise*3))return null
  }
  return Math.max(0,delay)
}
export function timing(run){
  if(run?.delayMs===null)return 'Delay unclear · standard timing used'
  return Number.isFinite(run?.delayMs)?'Seat delay ≈ '+run.delayMs+' ms · timing adjusted':''
}
