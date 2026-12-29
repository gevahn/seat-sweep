import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(!path.startsWith('/seat-sweep/')){res.writeHead(302,{location:'/seat-sweep/'});return res.end()}
 const file=path.slice(12)||'index.html'
 try{
   if(!/^[a-z0-9.-]+$/.test(file))throw Error()
   const bytes=await readFile('dist/'+file)
   res.setHeader('content-type',({'html':'text/html','css':'text/css','svg':'image/svg+xml'})[file.split('.').pop()]||'text/javascript')
   res.end(bytes)
 }catch{res.writeHead(404);res.end()}
}).listen(4192,'127.0.0.1')

