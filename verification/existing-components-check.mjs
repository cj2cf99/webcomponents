import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
const count={txt:[]}
const server = createServer(async (req,res) => {
  const send=(status,value) => {res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
  if(req.url==='/requests')return send(200,count)
  if(req.url==='/photo'){
    for await (const chunk of req) {}
    if(req.headers['x-photo-name']==='reject.png')return send(413,{error:'文件超过服务限制'})
    if(req.headers['x-photo-name']==='proxy.png'){res.writeHead(502);res.end('Bad Gateway');return}
    return send(201,{url:'/image/'+req.headers['x-photo-name']})
  }
  if(req.url.startsWith('/txt/')){
    let body='';for await(const chunk of req)body+=chunk
    count.txt.push(body.match(/name="uploadId"\r\n\r\n([^\r]+)/)?.[1])
    if(count.txt.length===1)return send(503,{error:'附件存储暂不可用'})
    return send(201,{id:'attachment',name:'note.txt',url:'/attached-note'})
  }
  if(!/^\/(?:existing-components-check\.html|components\/[a-z-]+\.js)$/.test(req.url))return send(404,{})
  res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':'text/html')
  res.end(await readFile(new URL((req.url.startsWith('/components/')?'..':'.')+req.url,import.meta.url)))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const child=spawn(process.execPath,['browser-checks.mjs','http://127.0.0.1:'+server.address().port+'/existing-components-check.html',
  process.argv[2]??'980'],{stdio:'inherit',windowsHide:true})
process.exitCode=await new Promise(resolve=>child.on('exit',resolve))
server.close()

