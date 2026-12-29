import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,pulses,pilotHz} from '../site/latency.js'
function simulated(fs,delay,amp=.3,pattern=pulses){
  const hz=pilotHz(fs)
  return Array.from({length:5*fs},(_,i)=>{
    const t=i*1000/fs-600+Math.sin(i)*.5
    const u=t-delay
    const env=Math.max(0,...pattern.map(([a,len])=>Math.min(1,(u-a)/90,(a+len-u)/90)))
    const v=amp*env*Math.cos(2*Math.PI*u*hz/1000+.7)
    return [t,.001*Math.sin(i*7),v*.25,9.8+v+.002*Math.sin(i*73)]
  })
}
test('recover delay with sensor jitter and unknown phase',()=>{
  for(const fs of [25,40,50,60,100,160,200])for(const lag of [0,83,225,492,766,980]){
    const delay=estimate(simulated(fs,lag),pilotHz(fs))
    assert.ok(delay!==null&&Math.abs(delay-lag)<=30,[fs,lag,delay].join(' '))
  }
})
test('reject weak, incomplete, gapped and out-of-range responses',()=>{
  for(const data of [[],simulated(60,100,0),simulated(60,100,.001),simulated(60,1150),simulated(60,220,.3,pulses.slice(1)),simulated(60,250).filter(([t])=>t<800||t>1200)])
    assert.equal(estimate(data,20),null)
})
