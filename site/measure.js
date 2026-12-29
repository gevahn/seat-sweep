// Fixed steps allow the accelerometer and audio device to have different clocks.
export const tones=[10,12,15,18,20,22,25,28,30,35,40,45,50,55,60]
export const step=2500, duration=tones.length*step
export const levels=[-36,-30,-24]
export function rate(samples){
  if(samples.length<3)return 0
  return 1000*(samples.length-1)/(samples.at(-1)[0]-samples[0][0]||Infinity)
}
// Fit offset + sine + cosine to each axis at the commanded frequency.
// Normal equations on the centered signals remove the static gravity vector.
export function fit(samples,hz,short=false){
  const fs=rate(samples),n=samples.length
  const fail=status=>({hz,fs,status,rms:null})
  if(!fs||n<(short?4:16)||samples.at(-1)[0]-samples[0][0]<(short?120:900))return fail('Missing samples')
  if(hz>fs*.44)return fail('Rate limited')
  let c=0,s=0,cc=0,ss=0,cs=0
  const axes=Array.from({length:3},()=>[0,0,0])
  for(let i=0;i<n;i++){
    const row=samples[i]
    if(i&&row[0]-samples[i-1][0]>Math.max(100,4000/fs))return fail('Sample gap')
    const phase=(row[0]-samples[0][0])*hz*Math.PI/500
    const x=Math.cos(phase),y=Math.sin(phase)
    c+=x;s+=y;cc+=x*x;ss+=y*y;cs+=x*y
    for(let a=0;a<3;a++){
      const v=row[a+1]
      axes[a][0]+=v;axes[a][1]+=x*v;axes[a][2]+=y*v
    }
  }
  cc-=c*c/n;ss-=s*s/n;cs-=c*s/n
  const det=cc*ss-cs*cs
  if(det<n*n*.01)return fail('Unstable timing')
  let power=0
  for(const [z,xc,ys] of axes){
    const x=xc-z*c/n,y=ys-z*s/n
    power+=((x*ss-y*cs)/det)**2+((y*cc-x*cs)/det)**2
  }
  return {hz,fs,status:'OK',rms:Math.sqrt(power/2)}
}
export function measure(samples,k){
  const at=k*step
  const p=fit(samples.filter(r=>r[0]>=at+500&&r[0]<at+1900),tones[k])
  if(p.rms==null)return p
  const quiet=fit(samples.filter(r=>r[0]>=-1850&&r[0]<-450),p.hz)
  if(quiet.rms==null)return {...p,status:'No baseline',rms:null}
  p.floor=quiet.rms
  if(p.rms<Math.max(.003,quiet.rms*3))p.status='Weak signal'
  return p
}
export function difference(a,b){
  return a?.status==='OK'&&b?.status==='OK'&&a.rms>0&&b.rms>0?20*Math.log10(a.rms/b.rms):null
}
export function csv(runs){
  const rows=[['time','position','posture','tone_dBFS','frequency_Hz','samples_per_s','rms_m_s2','quiet_m_s2','status','seat_delay_ms']]
  for(const r of runs)for(const p of r.points)rows.push([new Date(r.date).toISOString(),r.place,r.posture,r.level,p.hz,p.fs,p.rms,p.floor,p.status,r.delayMs===null?'Unclear':r.delayMs])
  return rows.map(row=>row.join(',')).join('\r\n')
}
export function example(){
  return ['Plate','Frame','Cushion'].map((place,i)=>({id:'demo'+i,place,posture:'Upright',date:Date.now()-60000*(3-i),level:-36,
    points:tones.map(hz=>{
      const hump=(h,w)=>Math.exp(-((hz-h)**2)/w)
      const rms=(.045+.37*hump(27,110)+.19*hump(44,45))*
        [1,.65+.12*hump(20,100),.27+.4*hump(18,60)+.09*hump(40,60)][i]
      return {hz,rms,fs:160,floor:.0007,status:'OK'}
    })}))
}

