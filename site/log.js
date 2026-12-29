import {duration} from './measure.js'
export function parse(text,start){
  if(!(start>=2))throw Error('Include 2 seconds of quiet before the first tone.')
  const samples=[]
  let zero
  for(const line of text.split(/\r?\n/)){
    if(!line.trim())continue
    const fields=line.replaceAll('"','').trim().split(/[,;\t]/).slice(0,4)
    const [t,x,y,z]=fields.map(v=>v.trim()?Number(v):NaN)
    if(![t,x,y,z].every(Number.isFinite)){
      if(!samples.length)continue
      throw Error('Expected four numeric columns in each row.')
    }
    zero??=t
    const time=(t-zero-start)*1000
    if(time<=samples.at(-1)?.[0])throw Error('Use increasing timestamps in seconds.')
    samples.push([time,x,y,z])
  }
  if(!samples.length||samples.at(-1)[0]<duration-500)throw Error('Include the whole sweep and check the first tone time.')
  return samples
}
