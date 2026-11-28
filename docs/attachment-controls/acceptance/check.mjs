// 子项目真实代码浏览器验收。用法：node check.mjs [截图目录]
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startAcceptance } from './serve.mjs'

const shots = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../verification/attachment-dev-20261129/acceptance/', import.meta.url)))
await mkdir(shots, { recursive: true })
const { server, db, live, base } = await startAcceptance(0)
const profile = await mkdtemp(resolve(tmpdir(), 'attach-accept-'))
const files = await mkdtemp(resolve(tmpdir(), 'attach-files-'))
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1sAAAAASUVORK5CYII=', 'base64')
const photoFile = resolve(files, '本地图.png')
const txtFile = resolve(files, '一份名字特别特别长的会议纪要附件.txt')
await writeFile(photoFile, png)
await writeFile(txtFile, '正文')
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' })
const sleep = ms => new Promise(done => setTimeout(done, ms))
const failures = []
let passed = 0
const check = (condition, label, detail) => {
  if (condition) passed++
  else failures.push(label + (detail === undefined ? '' : ' ' + JSON.stringify(detail)))
}
let ws
try {
  let port
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0] } catch { await sleep(100) }
  }
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  ws = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
  await new Promise((done, failed) => { ws.onopen = done; ws.onerror = failed })
  let id = 0
  const waiting = new Map()
  const errors = []
  const chooser = { mode: 'file', file: photoFile, opened: 0 }
  const send = (method, params = {}) => new Promise((done, failed) => {
    const key = ++id
    waiting.set(key, message => { waiting.delete(key); message.error ? failed(Error(method + ' ' + JSON.stringify(message.error))) : done(message.result) })
    ws.send(JSON.stringify({ id: key, method, params }))
  })
  ws.onmessage = event => {
    const message = JSON.parse(event.data)
    const params = message.params
    if (message.method === 'Runtime.exceptionThrown') {
      const text = params.exceptionDetails.exception?.description ?? params.exceptionDetails.text
      if (!text.includes('Transition was aborted')) errors.push(text)
    }
    if (message.method === 'Network.responseReceived' && params.response.status >= 400) {
      const { url, status } = params.response
      if (!(status === 503 && url.endsWith('/txt')) && !url.includes('/assets/icons/') && !url.endsWith('favicon.ico')) errors.push(status + ' ' + url)
    }
    if (message.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true })
    if (message.method === 'Page.fileChooserOpened') {
      chooser.opened++
      send('DOM.setFileInputFiles', { files: [chooser.file], backendNodeId: params.backendNodeId })
    }
    if (message.method === 'Fetch.requestPaused') {
      send('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 200, body: png.toString('base64'),
        responseHeaders: [{ name: 'Content-Type', value: 'image/png' }, { name: 'Access-Control-Allow-Origin', value: '*' }] })
    }
    waiting.get(message.id)?.(message)
  }
  await send('Runtime.enable')
  await send('Network.enable')
  await send('Page.enable')
  await send('DOM.enable')
  await send('Fetch.enable', { patterns: [{ urlPattern: 'https://img.fixture.test/*' }] })
  await send('Page.setInterceptFileChooserDialog', { enabled: true })

  const run = async expression => {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(expression + '\n' + (reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text))
    return reply.result.value
  }
  const until = async (expression, limit = 8000) => {
    for (let spent = 0; spent < limit; spent += 100) {
      if (await run(expression)) return true
      await sleep(100)
    }
    return false
  }
  const q = JSON.stringify
  const exists = selector => `!!document.querySelector(${q(selector)})`
  const server$ = async (path, body) => (await fetch(base + path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined)).json()
  const api = async (path, method = 'GET', body) => (await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })).json()
  await api('/api/records/categories', 'POST', { name: '个人感悟' })
  await api('/api/resources/categories', 'POST', { name: '工具' })

  const go = async (path, width, touch) => {
    await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 1 })
    await send('Emulation.setDeviceMetricsOverride', { width, height: 780, deviceScaleFactor: 1, mobile: touch })
    await send('Page.navigate', { url: base + path })
    await sleep(300)
    await until('document.readyState === "complete"')
    await sleep(900)
  }
  const click = async selector => {
    if (!await until(`(()=>{const e=document.querySelector(${q(selector)});return !!e&&!!e.getClientRects().length&&!e.disabled})()`)) throw Error('不可点击 ' + selector)
    await run(`document.querySelector(${q(selector)}).scrollIntoView({block:'center'})`)
    await sleep(350)
    const point = await run(`(()=>{const r=document.querySelector(${q(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
    await sleep(300)
  }
  const key = async (name, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: name === 'Enter' ? 'keyDown' : 'rawKeyDown', key: name, code: name, windowsVirtualKeyCode: code, modifiers, ...(name === 'Enter' && !modifiers ? { text: '\r' } : {}) })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code, modifiers })
    await sleep(350)
  }
  const fill = async (selector, text) => {
    await run(`(()=>{const e=document.querySelector(${q(selector)});e.focus();e.select?.()})()`)
    await send('Input.insertText', { text })
  }
  const pick = async (selector, file) => {
    chooser.file = file
    const before = chooser.opened
    await click(selector)
    await sleep(300)
    return chooser.opened === before + 1
  }
  const shot = async name => writeFile(resolve(shots, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  const pasteImage = selector => run(`(()=>{const data=new DataTransfer();data.items.add(new File([new Uint8Array([137,80,78,71])],'粘贴.png',{type:'image/png'}));document.querySelector(${q(selector)}).dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))})()`)

  const pages = {
    records: { path: '/records/', choose: '#choosePhotos', url: '#openPhotoURL', editor: '#body', thumbs: '#photos .attach-thumb', urlName: 'a b.png',
      txt: { choose: '#chooseTxt', input: '#selected-txt', chip: '#txtFile', clear: '#clearTxt' }, save: '#save', boxes: '.composer, #editor' },
    hushi: { path: '/records/hu-shi/', choose: '#choose-photos', url: '#open-photo-url', editor: '#body', thumbs: '#form-photos .attach-thumb', urlName: 'a%20b.png',
      toggle: '#expand-photos', save: '#save', boxes: '#register' },
    resources: { path: '/resources/', choose: '#resource-photos .photo-choose', url: '#resource-photos .photo-url-open', editor: '#fBody', thumbs: '#resource-photos .attach-thumb', urlName: '网址图片',
      txt: { choose: '.txt-choose', input: '#resource-txt input', chip: '#resource-txt .attach-file', clear: '.txt-clear' }, save: '#saveBtn', boxes: '#composer, #form' },
    diary: { path: '/diaries', choose: '#diary-photo-choose', url: '#diary-photo-url', editor: '#diary-content', thumbs: '#diary-photos .attach-thumb', urlName: '图片网址',
      toggle: '#diary-photo-toggle', txt: { choose: '#diary-txt-choose', input: '#selected-txt', chip: '#diary-txt-file', clear: '#diary-txt-clear' }, save: '#save-diary', boxes: '#diary-editor, #diary-editor .dialog-scroll' },
  }
  const open = `!!document.querySelector('dialog.photo-url-dialog[open]')`

  for (const [name, page] of Object.entries(pages)) for (const [width, touch] of [[980, false], [375, true]]) {
    const label = `${name} ${width}`
    try {
      await go(page.path, width, touch)
      if (name === 'diary') { await click('#add'); await until(`document.getElementById('diary-editor').open`) }
      if (name === 'hushi') await click('#extras > summary')
      if (name === 'resources') await until(`!document.getElementById('form').inert`)
      await until(exists(page.url))
      await sleep(700)
      const skin = await run(`[${q(page.choose)},${q(page.url)}${page.txt ? ',' + q(page.txt.choose) : ''}].map(s=>{const b=document.querySelector(s);return b.classList.contains('t-action-skin')+':'+b.dataset.ico})`)
      check(skin.join() === ['true:plus', 'true:link', ...(page.txt ? ['true:draft'] : [])].join(), label + ' 主站皮肤和图标', skin)
      const thumbs = n => `document.querySelectorAll(${q(page.thumbs)}).length === ${n}`
      let sent = (await server$('/__log')).photos.length
      check(await pick(page.choose, photoFile), label + ' 按钮打开文件选择')
      check(await until(thumbs(1)), label + ' 选择文件上传成功')

      await click(page.url)
      check(await run(`${open} && document.activeElement === document.querySelector('.photo-url-dialog input')`), label + ' 网址弹窗打开并聚焦')
      if (name === 'diary') check(await run(`!!document.querySelector('#diary-editor .photo-url-dialog')`), label + ' 弹窗在日记框内')
      await send('Input.insertText', { text: 'blob:https://example.test/1' })
      await key('Enter', 13)
      check(await run(`${open} && document.querySelector('.photo-url-dialog [role=alert]').textContent.startsWith('blob')`), label + ' blob 提示')
      await pasteImage('.photo-url-dialog input')
      await sleep(300)
      check(await run(thumbs(1)), label + ' 弹窗内粘贴不上传')
      const writes = (await server$('/__log')).writes.length
      await fill('.photo-url-dialog input', 'https://img.fixture.test/a%20b.png')
      await key('Enter', 13, 2)
      check(await until(thumbs(2)), label + ' 网址图片上传成功')
      check(!(await server$('/__log')).writes.slice(writes).some(item => !/photos|tags|prefs|draft/.test(item)), label + ' Ctrl+Enter 未保存记录', (await server$('/__log')).writes.slice(writes))
      await click(page.url)
      await key('Escape', 27)
      check(await run(`!document.querySelector('.photo-url-dialog') && document.activeElement === document.querySelector(${q(page.url)})`), label + ' Esc 关闭并还焦点')
      await pasteImage(page.editor)
      check(await until(thumbs(3)), label + ' 编辑区粘贴上传')
      const names = (await server$('/__log')).photos.slice(sent).map(item => item.name)
      check(names.join('|') === ['本地图.png', page.urlName, '粘贴.png'].join('|'), label + ' 上传文件名沿用各页规则', names)

      if (page.toggle) {
        const before = await run(`document.querySelectorAll(${q(page.thumbs + ' img')}).length`)
        await click(page.toggle)
        check(await until(`document.querySelectorAll(${q(page.thumbs + ' img')}).length === ${before ? 0 : 3}`), label + ' 展开收起图片', before)
        if (before) await click(page.toggle)
      }
      await click(page.thumbs + ' .attach-remove')
      check(await until(thumbs(2)), label + ' 移除图片')

      if (page.txt) {
        const chip = `document.querySelector(${q(page.txt.chip)})`
        check(await pick(page.txt.choose, txtFile) && await until(`!${chip}.hidden`), label + ' TXT 选择后显示文件名')
        await click(page.txt.clear)
        check(await run(`${chip}.hidden && !document.querySelector(${q(page.txt.input)}).files.length`), label + ' TXT 移除')
        await pick(page.txt.choose, txtFile)
        await until(`!${chip}.hidden`)
      }

      for (const theme of ['ink', 'cyber']) {
        await run(`document.documentElement.dataset.theme=${q(theme)}`)
        await run(`document.querySelector('.attach-bar').scrollIntoView({block:'center'})`)
        await sleep(500)
        const layout = await run(`(()=>{const bar=document.querySelector('.attach-bar')
          return {overflow:[...document.querySelectorAll(${q(page.boxes + ', .attach-bar, .attach-queue, .attach-photos')})].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1).map(e=>(e.id||e.className)+' '+e.scrollWidth+'>'+e.clientWidth),
            page:document.documentElement.scrollWidth<=document.documentElement.clientWidth,
            tall:[...bar.querySelectorAll('button.t-expand')].filter(b=>b.getBoundingClientRect().height>52).map(b=>b.textContent),
            thumb:[...document.querySelectorAll('.attach-thumb img')].map(i=>Math.round(i.getBoundingClientRect().width))}})()`)
        check(!layout.overflow.length && layout.page, `${label} ${theme} 无横向溢出`, layout)
        check(!layout.tall.length, `${label} ${theme} 附件按钮单行`, layout.tall)
        check(layout.thumb.every(w => w <= 72), `${label} ${theme} 缩略图固定尺寸`, layout.thumb)
        await shot(`${name}-${width}-${theme}`)
      }
      await run(`document.documentElement.dataset.theme='ink'`)
      if (name === 'resources' && width === 980) {
        const row = await run(`['.attach-photo','.attach-txt'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top+r.height/2})`)
        check(Math.abs(row[0] - row[1]) < 4, label + ' 图片与 TXT 同行', row)
      }

      // 保存：先让 TXT 失败，再按各页原有方式处理。
      if (name === 'records') { await run(`document.querySelector('#category').selectedIndex=1;document.querySelector('#category').dispatchEvent(new Event('change'))`); await fill('#body', '验收记录 ' + width) }
      if (name === 'hushi') await fill('#body', '吃喝验收 ' + width)
      if (name === 'resources') { await fill('#fBody', '资源验收 ' + width); await fill('#catBox input', '工具'); await sleep(200); await key('Enter', 13) }
      if (name === 'diary') await fill('#diary-title', '附件验收 ' + width)
      const txtBefore = (await server$('/__log')).txt.length
      await server$('/__control', { failTxt: page.txt ? 1 : 0, delay: 900 })
      await click(page.save)
      const frozen = await run(`(()=>{const b=document.querySelector(${q(page.url)});return b.disabled||!!b.closest('[inert]')})()`)
      check(frozen, label + ' 保存中禁用附件入口')
      await sleep(1600)
      await server$('/__control', { delay: 0 })
      if (name === 'records' || name === 'resources') {
        const message = name === 'records' ? '#draftState' : '#formErr'
        check(await until(`document.querySelector(${q(message)}).textContent.includes('未确认')`), label + ' TXT 失败提示', await run(`document.querySelector(${q(message)}).textContent`))
        check(await run(`!document.querySelector(${q(page.txt.chip)}).hidden`), label + ' TXT 失败后保留选择')
        await click(page.save)
        check(await until(`document.querySelector(${q(page.txt.chip)}).hidden && ${thumbs(0)}`), label + ' 重试后表单复位')
        const uploads = (await server$('/__log')).txt.slice(txtBefore)
        check(uploads.length === 2 && uploads[0].uploadId === uploads[1].uploadId && uploads[0].path === uploads[1].path, label + ' TXT 同记录同编号重试', uploads)
        const list = await api(name === 'records' ? '/api/records' : '/api/resources')
        const rows = list.records ?? list.items
        check(rows.filter(r => r.body.endsWith('验收记录 ' + width) || r.body.endsWith('资源验收 ' + width)).length === 1 && rows[0].photos.length === 2, label + ' 记录只建一次且含图片', rows.map(r => [r.body, r.photos.length]))
      }
      if (name === 'hushi') {
        check(await until(`!document.getElementById('extras').open && document.querySelector('#body').value === ''`), label + ' 保存后复位')
        const rows = (await api('/api/records/hu-shi/food/entries')).records
        check(rows[0].photo_count === 2, label + ' 记录含图片', rows[0])
      }
      if (name === 'diary') {
        check(await until(`!document.getElementById('diary-editor').open`), label + ' 保存后关闭')
        check(await until(`document.body.textContent.includes('TXT 未确认')`), label + ' TXT 失败提示沿用原行为')
        const rows = (await api('/api/diaries')).items
        check(rows[0].photo_count === 2, label + ' 日记含图片', rows[0])
        await click('#add')
        await until(`document.getElementById('diary-editor').open`)
        check(await run(`document.querySelector('#diary-txt-file').hidden && ${thumbs(0)} && document.querySelector('#diary-photo-toggle').hidden`), label + ' 新建时附件为空')
      }
    } catch (error) {
      failures.push(label + ' 中断 ' + error.message)
      await shot(`${name}-${width}-error`)
    }
  }

  // 日记既有缺陷：取消选文件不关闭，Esc 仍关闭。
  await go('/diaries', 980, false)
  await click('#add')
  await sleep(600)
  await send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true })
  for (const button of ['#diary-photo-choose', '#diary-txt-choose']) {
    await click(button)
    await sleep(400)
    check(await run(`document.getElementById('diary-editor').open`), '日记取消选文件不关闭 ' + button)
  }
  await send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: false })
  await run(`document.getElementById('diary-content').focus()`)
  await key('Escape', 27)
  check(await until(`!document.getElementById('diary-editor').open`), '日记 Esc 仍可关闭')

  // 触屏下原有按钮名单行。
  for (const [name, page] of Object.entries(pages)) {
    await go(page.path, 375, true)
    if (name === 'diary') { await click('#add'); await sleep(700) }
    if (name === 'hushi') { await click('#extras > summary'); await sleep(700) }
    const tall = await run(`[...document.querySelectorAll('main button.t-expand, #diary-editor button.t-expand')]
      .filter(b=>b.getClientRects().length && b.textContent.trim().length<=12 && b.getBoundingClientRect().height>52)
      .map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().height))`)
    check(!tall.length, name + ' 触屏按钮单行', tall)
  }

  // 胡适页两类各自的附件与上传地址。
  await go('/records/hu-shi/', 980, false)
  await click('#extras > summary')
  await pick('#choose-photos', photoFile)
  await until(`document.querySelectorAll('#form-photos .attach-thumb').length === 1`)
  await click('[data-kind=exercise]')
  await click('#extras > summary')
  check(await until(`document.querySelectorAll('#form-photos .attach-thumb').length === 0`), '胡适页分类附件独立')
  await pick('#choose-photos', photoFile)
  await until(`document.querySelectorAll('#form-photos .attach-thumb').length === 1`)
  check((await server$('/__log')).photos.slice(-2).map(item => item.path).join() === '/api/records/hu-shi/food/photos,/api/records/hu-shi/exercise/photos', '胡适页上传地址按分类')
  await click('[data-kind=food]')
  await click('#extras > summary')
  check(await until(`document.querySelectorAll('#form-photos .attach-thumb').length === 1`), '胡适页切回保留附件')

  // 随手记市场内嵌的 Esc。
  await go('/__embed', 900, false)
  await sleep(900)
  await run(`(()=>{const d=frames[0].document;d.querySelector('#openPhotoURL').click();messages.length=0})()`)
  await sleep(500)
  await run(`frames[0].document.querySelector('.photo-url-dialog input').focus()`)
  await key('Escape', 27)
  check(await run(`!frames[0].document.querySelector('.photo-url-dialog') && !messages.includes('market-entry:closed')`), '内嵌 Esc 只关网址弹窗', await run('messages'))
  await run(`frames[0].document.querySelector('#body').focus()`)
  await key('Escape', 27)
  check(await until(`messages.includes('market-entry:closed')`), '内嵌无弹窗时 Esc 仍关登记窗', await run('messages'))

  check(!errors.length, '无脚本错误和意外的失败请求', errors.slice(0, 8))
} catch (error) {
  failures.push(error.stack)
} finally {
  ws?.close()
  const exit = new Promise(done => chrome.once('exit', done))
  if (chrome.exitCode === null) { chrome.kill(); await exit }
  for (const folder of [profile, files]) await rm(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => {})
  server.close()
  db.close()
}
console.log(JSON.stringify({ source: live ? '主站现有文件' : '子项目生成内容', passed, failed: failures.length, failures, shots }, null, 1))
process.exit(failures.length ? 1 : 0)
