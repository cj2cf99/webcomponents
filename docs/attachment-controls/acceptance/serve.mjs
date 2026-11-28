// 子项目验收服务：主站真实 Worker 与内存数据库，前端换成集成脚本生成的内容。上传与 TXT 为本地模拟。
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { integrated, current, isIntegrated, roots } from './integration.mjs'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1sAAAAASUVORK5CYII=', 'base64')
const gallery = 'https://raw.githubusercontent.com/cj2cf99/recordanything/main/photos/'
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }
const lf = text => text.replace(/\r\n/g, '\n')

export async function startAcceptance(port = 0) {
  const live = await isIntegrated()
  const output = live ? await current() : await integrated()
  const originalEditor = lf(await readFile(roots.main + 'src/pages/components/diary-editor.html', 'utf8'))
  const { fixture, worker } = await import(pathToFileURL(roots.main + 'tests/helpers/worker.mjs'))
  const { signMockAccessJwt } = await import(pathToFileURL(roots.main + 'tests/helpers/expenses/mock-access.mjs'))
  const db = fixture()
  Object.assign(db.env, {
    APP_ENV: 'test', ACCESS_MODE: 'mock', ACCESS_ISSUER: 'https://mock-team.cloudflareaccess.com',
    ACCESS_AUD: 'mock-access-aud-0000', ALLOWED_OWNER_SUBS: 'mock-owner-sub',
    GITHUB_PHOTOS_OWNER: 'cj2cf99', GITHUB_PHOTOS_REPO: 'recordanything', GITHUB_PHOTOS_BRANCH: 'main', GITHUB_PHOTOS_TOKEN: 'synthetic-test-only',
  })
  db.env.STOCKCHECK_ASSETS = {
    async fetch(request) {
      const path = new URL(request.url).pathname
      const type = types[path.slice(path.lastIndexOf('.'))] ?? 'application/octet-stream'
      try {
        if (path.includes('..')) throw Error()
        return new Response(output['public' + path] ?? await readFile(roots.main + 'public' + path), { headers: { 'Content-Type': type } })
      } catch { return new Response(null, { status: 404 }) }
    },
  }
  const replaced = Object.fromEntries(['app/diary-media.js', 'app/main.js', 'shell/theme.js', 'styles/theme.css', 'styles/app.css']
    .map(name => ['/assets/' + name, output['src/client/' + name]]))
  const log = { photos: [], txt: [], writes: [] }
  const control = { failTxt: 0, delay: 0 }
  let count = 0

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = Buffer.concat(chunks)
    const send = (status, content, headers = {}) => { response.writeHead(status, { 'Cache-Control': 'no-store', ...headers }); response.end(content) }
    const json = (status, value) => send(status, JSON.stringify(value), { 'Content-Type': 'application/json' })
    try {
      if (url.pathname === '/__log') return json(200, log)
      if (url.pathname === '/__control') { Object.assign(control, JSON.parse(body)); return json(200, control) }
      if (url.pathname === '/__embed') return send(200, '<!doctype html><script>window.messages=[];addEventListener("message",e=>messages.push(e.data.type))</script><iframe style="width:600px;height:700px" src="/records/?market_embed=1"></iframe>', { 'Content-Type': 'text/html' })
      if (Object.hasOwn(replaced, url.pathname)) return send(200, replaced[url.pathname], { 'Content-Type': types[url.pathname.slice(url.pathname.lastIndexOf('.'))] + '; charset=utf-8' })
      const upload = url.pathname.match(/^\/api\/records\/(?:hu-shi\/(\w+)\/)?photos$/)
      if (upload && request.method === 'POST') {
        const name = decodeURIComponent(request.headers['x-photo-name'] ?? '')
        log.photos.push({ path: url.pathname, name })
        // 胡适页后端只接受带东京时间戳的文件名。
        return json(201, { name, url: gallery + (upload[1] ? 'hu-shi/' + upload[1] + '/' : '') + 'a' + (++count) + '_20261129_030000_000_JST.png' })
      }
      if (/^\/api\/records\/(?:hu-shi\/\w+\/)?photo$/.test(url.pathname)) return send(200, png, { 'Content-Type': 'image/png' })
      if (url.pathname.endsWith('/txt') && url.pathname.startsWith('/api/') && request.method === 'POST') {
        const uploadId = body.toString().match(/name="uploadId"\r\n\r\n([^\r]+)/)?.[1]
        const failed = control.failTxt > 0
        if (failed) control.failTxt--
        log.txt.push({ path: url.pathname, uploadId, failed })
        return failed ? json(503, { error: '附件存储暂不可用' }) : json(201, { id: uploadId, name: '附件.txt', url: url.pathname })
      }
      const write = !['GET', 'HEAD'].includes(request.method)
      if (write) log.writes.push(request.method + ' ' + url.pathname)
      if (write && control.delay && !/tags|categories|prefs|draft/.test(url.pathname)) await new Promise(done => setTimeout(done, control.delay))
      const headers = { 'Cf-Access-Jwt-Assertion': await signMockAccessJwt() }
      if (request.headers['content-type']) headers['Content-Type'] = request.headers['content-type']
      if (write) headers.Origin = 'https://test.example'
      const reply = await worker.fetch(new Request('https://test.example' + url.pathname + url.search,
        { method: request.method, headers, ...(write ? { body } : {}) }), db.env)
      const outgoing = Object.fromEntries(reply.headers)
      let content = Buffer.from(await reply.arrayBuffer())
      if (url.pathname === '/diaries') {
        const page = lf(content.toString())
        if (!page.includes(originalEditor)) throw Error('日记页面里找不到原编辑框')
        content = page.replace(originalEditor, () => output['src/pages/components/diary-editor.html'])
        delete outgoing['content-length']
      }
      send(reply.status, content, outgoing)
    } catch (error) {
      console.error(error)
      json(500, { error: error.message })
    }
  })
  await new Promise((done, failed) => server.once('error', failed).listen(port, '127.0.0.1', done))
  return { server, db, live, base: 'http://127.0.0.1:' + server.address().port }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { base, db } = await startAcceptance(Number(process.env.PORT ?? 8796))
  for (const [path, name] of [['/api/records/categories', '个人感悟'], ['/api/resources/categories', '工具']]) {
    await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
  }
  console.log(['/diaries', '/records/', '/resources/', '/records/hu-shi/'].map(path => base + path).join('\n'))
  process.on('SIGINT', () => { db.close(); process.exit() })
}
