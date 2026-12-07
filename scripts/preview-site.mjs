import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { resolve, relative, isAbsolute, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
const root=fileURLToPath(new URL('../_site/',import.meta.url))
export const previewBase = (process.env.SITE_BASE || '/bltbSch_201.github.io/').replace(/\/?$/, '/')
export function previewServer(port=4180) {
 const base=previewBase
 const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.gif':'image/gif','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4','.mp3':'audio/mpeg','.m4a':'audio/mp4','.wav':'audio/wav','.ogg':'audio/ogg','.flac':'audio/flac'}
 // GitHub Pages 对文本资源走 gzip，本地预览必须同样压缩，否则字节口径比线上大一倍以上。
 const compressible=new Set(['.html','.css','.js','.mjs','.json','.svg','.xml','.txt'])
 const gzipped=new Map()
 const gzipBody=file=>{
  const {mtimeMs,size}=statSync(file),key=file+':'+mtimeMs+':'+size,hit=gzipped.get(key)
  if(hit)return hit
  if(gzipped.size>512)gzipped.clear()
  const body=gzipSync(readFileSync(file),{level:9})
  gzipped.set(key,body)
  return body
 }
 const server=createServer((req,res)=>{
  let pathname
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);res.end();return}
  if(pathname==='/'&&base!=='/'){res.writeHead(302,{Location:base+'index.html'});res.end();return}
  if(!pathname.startsWith(base)){res.writeHead(404);res.end();return}
  let file=resolve(root,pathname.slice(base.length)||'index.html'),rel=relative(root,file)
  if(rel.startsWith('..')||isAbsolute(rel)||!existsSync(file)){res.writeHead(404);res.end();return}
  if(statSync(file).isDirectory())file=resolve(file,'index.html')
  if(!existsSync(file)){res.writeHead(404);res.end();return}
  const size=statSync(file).size,type=extname(file),range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const headers={'Content-Type':types[type]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-store',Vary:'Accept-Encoding'}
  if(!range&&compressible.has(type)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){
   const body=gzipBody(file)
   res.writeHead(200,{...headers,'Content-Encoding':'gzip','Content-Length':body.length});if(req.method==='HEAD')res.end();else res.end(body);return
  }
  let start=0,end=size-1,status=200
  if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),size-1):size-1;if(start> end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size}
  res.writeHead(status,{...headers,'Content-Length':end-start+1});if(req.method==='HEAD')res.end();else createReadStream(file,{start,end}).pipe(res)
 })
 return new Promise(done=>server.listen(port,'127.0.0.1',()=>done(server)))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const port=Number(process.env.PREVIEW_PORT||4180);await previewServer(port);console.log('站点预览：http://127.0.0.1:'+port+previewBase)}
