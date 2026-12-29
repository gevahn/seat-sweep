import {cpSync,copyFileSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
cpSync('site','dist',{recursive:true})
copyFileSync('node_modules/qrcode-generator/dist/qrcode.mjs','dist/qrcode.mjs')
const assets=['./',...readdirSync('dist').filter(x=>x!=='sw.js').map(x=>'./'+x)]
const hash=createHash('sha256')
for(const file of assets.slice(1))hash.update(readFileSync('dist/'+file))
const key='seat-sweep-'+hash.digest('hex').slice(0,12)
writeFileSync('dist/sw.js',`const key=${JSON.stringify(key)}
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(assets)}))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('seat-sweep-')&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method==='GET'&&url.href.startsWith(self.registration.scope))e.respondWith(caches.open(key).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))
})`)

