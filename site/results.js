import {timing} from './latency.js'
import {tones,difference,csv,example} from './measure.js'
const $=id=>document.getElementById(id)
const key='seat-sweep-v1'
export const demo=new URLSearchParams(location.search).get('demo')==='1'
let runs=[]
try{runs=demo?example():JSON.parse(localStorage.getItem(key)||'[]')}catch{}
const name=r=>r.place+' · '+r.posture
function save(){
  try{localStorage.setItem(key,JSON.stringify(runs))}
  catch{$('status').textContent='Storage unavailable. Export your results before leaving.'}
}
export function add(run){
  runs.push(run)
  save()
  options()
}
function options(){
  for(const id of ['ref','target']){
    const el=$(id),old=el.value
    el.replaceChildren(...runs.map((r,i)=>new Option((i+1)+' · '+name(r)+' · '+r.level+' dBFS'+(demo?'':' · '+new Date(r.date).toLocaleString()),r.id)))
    if(id==='target')el.selectedIndex=runs.length-1
    else if(runs.some(r=>r.id===old))el.value=old
  }
  $('empty').hidden=!!runs.length
  $('choices').hidden=$('download').disabled=!runs.length
  $('stored').textContent=runs.length+(demo?' simulated runs':' runs in this browser')
  $('remove').hidden=demo
  render()
}
function draw(lines){
  const w=Math.max(260,$('plot').clientWidth),h=212
  const x=f=>42+(w-56)*(f-10)/50
  const max=Math.max(.004,...lines.flatMap(l=>l.points.map(p=>p.status==='OK'?p.rms:0)))*1.1
  const y=v=>h-29-(h-44)*v/max
  let svg='<svg viewBox="0 0 '+w+' '+h+'" font-size="11" fill="#607970" role="img" aria-label="Acceleration by frequency. Values in Frequency readings below.">'
  for(let i=0;i<=4;i++){
    const v=max*i/4
    svg+='<path d="M42 '+y(v)+'H'+(w-14)+'" stroke="#dde6e0"/>'
    if(lines.length)svg+='<text x="36" y="'+(y(v)+4)+'" text-anchor="end">'+Number(v.toPrecision(2))+'</text>'
  }
  for(let f=10;f<=60;f+=10)svg+='<text x="'+x(f)+'" y="203" text-anchor="middle">'+f+'</text>'
  if(!lines.length)svg+='<text x="53%" y="90" text-anchor="middle" font-size="14" font-weight="600">Your response curve goes here</text><text x="53%" y="115" text-anchor="middle">Start a sweep or try the demo</text>'
  $('legend').replaceChildren()
  lines.forEach((r,i)=>{
    const color=i?'#cd5724':'#067669'
    const label=document.createElement('span')
    label.style.setProperty('--line',color)
    label.textContent=(i?'Reference · ':'')+name(r)
    $('legend').append(label)
    let pen=false,path='',dots=''
    for(const p of r.points){
      if(p.status!=='OK'){pen=false;continue}
      path+=(pen?'L':'M')+x(p.hz)+' '+y(p.rms)
      dots+='<circle cx="'+x(p.hz)+'" cy="'+y(p.rms)+'" r="3.5" fill="'+color+'"><title>'+p.hz+' Hz · '+p.rms.toFixed(4)+' m/s²</title></circle>'
      pen=true
    }
    svg+='<path d="'+path+'" stroke="'+color+'" stroke-width="2.5" fill="none"/>'+dots
  })
  $('plot').innerHTML=svg+'</svg>'
}
export function render(live){
  const a=live||runs.find(r=>r.id===$('target').value)
  const b=runs.find(r=>r.id===$('ref').value&&r!==a)
  $('timing').textContent=timing(a)
  $('timing').hidden=!timing(a)
  const good=a?.points.filter(p=>p.status==='OK')||[]
  const peak=good.reduce((m,p)=>!m||p.rms>m.rms?p:m,null)
  $('peak').textContent=peak?.hz??'—'
  $('g').textContent=peak?Number(peak.rms.toPrecision(3)):'—'
  $('rate').textContent=Math.round(live?.fs||a?.points.find(p=>p.fs)?.fs)||'—'
  $('state').textContent=live?'Measuring':demo?'Demo':a?good.length+' / 15 usable':'Ready'
  draw([a,b].filter(Boolean))
  $('notice').textContent='Frequency (Hz) · '+(!a?'Only readings above the quiet baseline appear here.':a.points.some(p=>p.status==='Rate limited')?'Higher tones exceed the sensor rate. Try importing a faster recording.':good.length<a.points.length?'Gaps indicate weak or missing readings. Check Frequency readings.':'Three-axis acceleration at each test tone.')
  if(!a||live)return
  const same=b&&a.level===b.level
  $('comparison').textContent=!b?'Choose two different runs to compare.':!same?'Different test levels. Repeat at the same gain for a dB comparison.':'Change from reference to selected run at equal test level. −6 dB is about half the acceleration.'
  const row=(values,cell='td')=>{
    const tr=document.createElement('tr')
    for(const v of values){const el=document.createElement(cell);el.textContent=v;tr.append(el)}
    return tr
  }
  const value=p=>p?.status==='OK'?p.rms.toFixed(4):p?.status||'—'
  const table=document.createElement('table')
  table.append(row(['Hz','Ref m/s²','Run m/s²','Δ dB'],'th'))
  a.points.forEach((p,i)=>{
    const ref=b?.points[i],d=same?difference(p,ref):null
    table.append(row([p.hz,value(ref),value(p),d==null?'—':d.toFixed(1)]))
  })
  $('table').replaceChildren(table)
}
$('ref').onchange=$('target').onchange=()=>render()
$('remove').onclick=()=>{
  if(demo||!confirm('Delete the run selected under Compare with?'))return
  runs=runs.filter(r=>r.id!==$('target').value)
  save();options()
}
$('download').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv(runs)],{type:'text/csv'}))
  a.download=demo?'simulated.csv':'seat-sweep.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
options()
window.addEventListener('resize',()=>{if(!document.body.classList.contains('running'))render()})
