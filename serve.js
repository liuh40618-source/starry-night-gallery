import { createServer, get } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root=fileURLToPath(new URL('./dist/',import.meta.url))
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8',
  '.wasm':'application/wasm','.task':'application/octet-stream','.jpg':'image/jpeg','.txt':'text/plain'}
const server=createServer((req,res)=>{
  let path
  try{
    const url=new URL(req.url,'http://127.0.0.1')
    path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname))
    if(!path.startsWith(root) || path.includes(sep+'.') || !statSync(path).isFile()) throw Error()
  }catch{
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':types[extname(path)] || 'application/octet-stream',
    'Permissions-Policy':'camera=(self), microphone=()', 'X-Starry-Night':'local'})
  createReadStream(path).on('error',()=>res.destroy()).pipe(res)
})
let port=4178
function open(){
  const url=`http://127.0.0.1:${port}/`
  console.log(url)
  if(process.argv.includes('--open'))spawn('explorer.exe',[url],{windowsHide:true})
}
function listen(){server.listen(port,'127.0.0.1')}
server.on('listening',open)
server.on('error',error=>{
  if(error.code!=='EADDRINUSE' || port>4198)throw error
  const next=()=>{port++;listen()}
  get(`http://127.0.0.1:${port}/`,res=>{
    res.resume()
    if(res.headers['x-starry-night']==='local')open()
    else next()
  }).on('error',next)
})
listen()
