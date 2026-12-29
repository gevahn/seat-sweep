import {test,expect} from '@playwright/test'
test('mobile demo and offline reload',async({page,context})=>{
  await page.goto('./?demo=1')
  await expect(page.locator('#plot circle')).toHaveCount(30)
  await page.click('summary')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(375)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('#plot circle')).toHaveCount(30)
})
test('receiver countdown and stop',async({page})=>{
  await page.goto('./')
  await page.selectOption('#mode','play')
  await page.click('#go')
  await expect(page.locator('#pairCode svg')).toBeVisible()
  await page.click('#go')
  await expect(page.locator('#status')).toContainText('Stopped')
})
test('paired recording with simulated sensor',async({page})=>{
  await page.clock.install()
  await page.addInitScript(()=>{
    window.Accelerometer=class{
      start(){
        this.i=0
        this.timer=setInterval(()=>{
          this.timestamp=performance.now()
          this.x=Math.cos(2*Math.PI*10*this.timestamp/1000)*(Date.now()>=Number(new URL(location.href).searchParams.get('at'))?1:0)
          this.y=this.z=0
          this.onreading()
        },10)
      }
      stop(){clearInterval(this.timer)}
    }
  })
  await page.goto('./')
  const at=await page.evaluate(()=>Date.now()+10000)
  await page.goto('./?at='+at+'&level=-36')
  await page.click('#go')
  await page.clock.runFor(49000)
  await expect(page.locator('#peak')).toHaveText('10')
  await expect(page.locator('#status')).toContainText('saved')
})
test('log import, storage and delete',async({page})=>{
  await page.goto('./')
  await page.selectOption('#mode','import')
  const log=Array.from({length:43*160},(_,i)=>[i/160,i<800?0:Math.cos(i*Math.PI/4),0,9.8].join(',')).join('\n')
  await page.setInputFiles('#file',{name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(log)})
  await page.click('#go')
  await expect(page.locator('#peak')).toHaveText('20')
  await page.reload()
  await expect(page.locator('#peak')).toHaveText('20')
  page.on('dialog',d=>d.accept())
  await page.click('#remove')
  await expect(page.locator('#empty')).toBeVisible()
})

test('phone compensates for 750 ms playback delay and stores estimate',async({page})=>{
  await page.clock.install()
  await page.addInitScript(()=>{
    const events=[]
    window.AudioContext=class{
      state='running'
      currentTime=0
      resume(){}
      close(){return Promise.resolve()}
      createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}}}}
      createOscillator(){
        return {frequency:{},connect(g){return g},start(t){
          this.begin=performance.now()+t*1000+750
          this.t=t
        },stop(t){events.push([this.begin,(t-this.t)*1000,this.frequency.value])}}
      }
    }
    window.Accelerometer=class{
      start(){
        this.timer=setInterval(()=>{
          this.timestamp=performance.now()
          this.x=this.y=this.z=0
          for(const [begin,len,hz] of events){
            const u=this.timestamp-begin
            if(u>0&&u<len)this.x=Math.min(1,u/90,(len-u)/90)*Math.sin(2*Math.PI*u*hz/1000)
          }
          this.onreading()
        },5)
      }
      stop(){clearInterval(this.timer)}
    }
  })
  await page.goto('./')
  await page.click('#go')
  await page.clock.runFor(51000)
  await expect(page.locator('#status')).toContainText('saved')
  await page.reload()
  await expect(page.locator('#timing')).toContainText('750 ms')
  await expect(page.locator('#state')).toHaveText('15 / 15 usable')
  const run=await page.evaluate(()=>JSON.parse(localStorage.getItem('seat-sweep-v1'))[0])
  expect(run.points.every(p=>Math.abs(p.rms-Math.SQRT1_2)<.001)).toBeTruthy()
})
