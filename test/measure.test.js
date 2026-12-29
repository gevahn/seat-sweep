import test from 'node:test'
import assert from 'node:assert/strict'
import {tones,step,measure,difference,fit} from '../site/measure.js'
import {parse} from '../site/log.js'
function data(fs,gain=1){
  return Array.from({length:40*fs},(_,i)=>{
    const t=i/fs-2,hz=tones[Math.floor(t*1000/step)]||0
    return [t*1000,Math.sin(t*hz*2*Math.PI)*gain,0,9.8]
  })
}
test('3-axis RMS and relative dB for each tone',()=>{
  const a=data(160),b=data(160,.5)
  tones.forEach((_,i)=>{
    const p=measure(a,i)
    assert.ok(Math.abs(p.rms-Math.SQRT1_2)<1e-6)
    assert.ok(Math.abs(difference(measure(b,i),p)+6.0206)<.001)
  })
})
test('exclude unreliable samples',()=>{
  const a=data(60)
  assert.equal(measure(a,6).status,'OK')
  assert.equal(measure(a,7).status,'Rate limited')
  assert.equal(measure(data(160,0),2).status,'Weak signal')
  assert.equal(fit(a.slice(0,90).filter((_,i)=>i<20||i>40),10).status,'Sample gap')
  assert.equal(difference(measure(a,6),measure(a,7)),null)
})
test('import timestamps with nonzero origin',()=>{
 const text=data(160).map(([t,...r])=>[100+t/1000,...r].join(',')).join('\n')
 assert.equal(measure(parse(text,2),14).status,'OK')
 assert.throws(()=>parse('bad',2))
})
