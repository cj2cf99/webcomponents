// 无界面 Chrome 验收。用法：node check.mjs [截图目录]
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startPrototype } from './serve.mjs'

const shots = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../verification/attachment-controls-prototype/', import.meta.url)))
await mkdir(shots, { recursive: true })
const { server, base } = await startPrototype(0)
const profile = await mkdtemp(resolve(tmpdir(), 'attach-proto-'))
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
  ws.onmessage = event => {
    const message = JSON.parse(event.data)
    // 切换视口时页面过渡被浏览器中止，属于测试操作本身，不记为错误。
    const thrown = message.method === 'Runtime.exceptionThrown' && message.params.exceptionDetails.exception?.description
    if (thrown && !thrown.includes('Transition was aborted')) errors.push(thrown)
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400 &&
      !message.params.response.url.includes('/assets/icons/') && !message.params.response.url.endsWith('favicon.ico')) {
      errors.push(message.params.response.status + ' ' + message.params.response.url)
    }
    waiting.get(message.id)?.(message)
  }
  const send = (method, params = {}) => new Promise((done, failed) => {
    const key = ++id
    waiting.set(key, message => { waiting.delete(key); message.error ? failed(Error(method + ' ' + JSON.stringify(message.error))) : done(message.result) })
    ws.send(JSON.stringify({ id: key, method, params }))
  })
  const run = async expression => {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (reply.exceptionDetails) throw Error(expression + '\n' + (reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text))
    return reply.result.value
  }
  const until = async (expression, limit = 6000) => {
    for (let spent = 0; spent < limit; spent += 100) {
      if (await run(expression)) return true
      await sleep(100)
    }
    return false
  }
  await send('Runtime.enable')
  await send('Network.enable')
  let touch = false
  const go = async (path, width = 980, options = {}) => {
    touch = !!options.touch
    await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 1 })
    await send('Emulation.setDeviceMetricsOverride', { width, height: options.height ?? 780, deviceScaleFactor: 1, mobile: touch })
    const query = new URLSearchParams({ state: options.state ?? 'empty', theme: options.theme ?? 'ink', ...options.extra })
    await send('Page.navigate', { url: base + path + '?' + query })
    await sleep(150)
    if (!await until('document.readyState === "complete" && window.proto?.ready === true')) throw Error('页面未就绪 ' + path)
    await sleep(700)
  }
  const click = async selector => {
    await run(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`)
    await sleep(120)
    const point = await run(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
    await sleep(250)
  }
  const key = async (name, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: name === 'Enter' ? 'keyDown' : 'rawKeyDown', key: name, code: name, windowsVirtualKeyCode: code, modifiers, ...(name === 'Enter' && !modifiers ? { text: '\r' } : {}) })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code, modifiers })
    await sleep(300)
  }
  const shot = async name => writeFile(resolve(shots, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  const URL_BUTTON = '.attach-bar [data-attach=url]'
  const open = `!!document.querySelector('dialog.photo-url-dialog[open]')`
  const type = async value => {
    await run(`(()=>{const i=document.querySelector('.photo-url-dialog input');i.focus();i.select()})()`)
    await send('Input.insertText', { text: value })
  }
  const pasteImage = selector => run(`(()=>{const data=new DataTransfer();data.items.add(new File(['x'],'粘贴.png',{type:'image/png'}));document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))})()`)

  const pages = {
    diary: { path: '/diaries', txt: true, boxes: '#diary-editor, #diary-editor .dialog-scroll', editor: '#diary-content', urlName: '图片网址' },
    records: { path: '/records/', txt: true, boxes: '.composer, #editor', editor: '#body', urlName: '海 边.png' },
    resources: { path: '/resources/', txt: true, boxes: '#composer, #form', editor: '#fBody', urlName: '网址图片' },
    hushi: { path: '/records/hu-shi/', txt: false, boxes: '#register', editor: '#body', urlName: '%E6%B5%B7%20%E8%BE%B9.png' },
  }

  // 1. 布局：四页 × 两宽度 × 两主题 × 鼠标 / 触屏，比较各容器自身的滚动宽度。
  for (const [name, page] of Object.entries(pages)) {
    for (const width of [980, 375]) for (const theme of ['ink', 'cyber']) for (const isTouch of [false, true]) {
      const label = `${name} ${width} ${theme} ${isTouch ? '触屏' : '鼠标'}`
      await go(page.path, width, { state: 'busy', theme, touch: isTouch })
      const result = await run(`(()=>{
        const boxes=[...document.querySelectorAll(${JSON.stringify(page.boxes + ', .attach-bar, .attach-photo, .attach-queue')})]
        const bar=document.querySelector('.attach-bar'), outer=bar.getBoundingClientRect()
        const buttons=[...bar.querySelectorAll('button[data-attach]')].filter(b=>b.getClientRects().length&&b.dataset.attach!=='txt-clear')
        return {
          overflow:boxes.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>(e.id||e.className)+' '+e.scrollWidth+'>'+e.clientWidth),
          outside:buttons.filter(b=>{const r=b.getBoundingClientRect();return r.left<outer.left-1||r.right>outer.right+1}).map(b=>b.textContent),
          page:document.documentElement.scrollWidth<=document.documentElement.clientWidth,
          icons:buttons.map(b=>b.dataset.attach+':'+b.dataset.ico),
          skin:buttons.every(b=>b.classList.contains('t-action-skin')),
          tall:buttons.filter(b=>b.getBoundingClientRect().height>52).map(b=>b.textContent+' '+Math.round(b.getBoundingClientRect().height)),
          txt:!!bar.querySelector('.attach-txt'),
          queue:document.querySelectorAll('.attach-item').length,
          theme:document.documentElement.dataset.theme,
        }})()`)
      check(!result.overflow.length, label + ' 容器无横向溢出', result.overflow)
      check(!result.outside.length, label + ' 按钮未越出工具栏', result.outside)
      check(result.page, label + ' 页面无横向滚动')
      check(result.icons.includes('choose:plus') && result.icons.includes('url:link') &&
        (!page.txt || result.icons.includes('txt:draft')), label + ' 主站图标', result.icons)
      check(result.skin, label + ' 按钮用主站皮肤')
      check(!result.tall.length, label + ' 按钮名单行', result.tall)
      check(result.txt === page.txt, label + ' TXT 范围')
      check(result.queue === 2 && result.theme === theme, label + ' 状态与主题', result)
      if (theme === 'ink' && !isTouch || theme === 'cyber' && isTouch && width === 375) {
        await run(`document.querySelector('.attach-bar').scrollIntoView({block:'center'})`)
        await sleep(400)
        await shot(`${name}-${width}-${theme}`)
      }
    }
  }

  // 2. 交互：每页两种宽度。
  for (const [name, page] of Object.entries(pages)) for (const width of [980, 375]) {
    const label = `${name} ${width}`
    await go(page.path, width)
    check(await run(`!document.querySelector('.photo-url-dialog')`), label + ' 首屏无弹窗节点')
    if (name === 'hushi') {
      check(await run(`!document.querySelector('.attach-bar') && !document.getElementById('extras').open`), label + ' 折叠前不生成附件区')
      await click('#extras > summary')
      check(await until(`!!document.querySelector('.attach-bar')`), label + ' 展开后生成')
      await sleep(700)
    }
    await click(URL_BUTTON)
    check(await run(`${open} && document.activeElement === document.querySelector('.photo-url-dialog input')`), label + ' 打开并聚焦')
    if (name === 'diary') check(await run(`!!document.querySelector('#diary-editor .photo-url-dialog') && document.getElementById('diary-editor').open`), label + ' 弹窗在日记对话框内')
    const fits = await run(`(()=>{const d=document.querySelector('.photo-url-dialog'),r=d.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth,s:d.scrollWidth,c:d.clientWidth}})()`)
    check(fits.left >= 0 && fits.right <= fits.width && fits.s <= fits.c + 1, label + ' 弹窗不溢出', fits)
    await type('blob:https://example.test/1')
    await key('Enter', 13)
    check(await run(`${open} && document.querySelector('.photo-url-dialog [role=alert]').textContent.startsWith('blob')`), label + ' blob 提示')
    await type('http://example.test/a.png')
    await click('.photo-url-dialog [data-url=add]')
    check(await run(`${open} && !document.querySelector('.photo-url-dialog [role=alert]').hidden && document.querySelector('.photo-url-dialog input').value === 'http://example.test/a.png'`), label + ' 非法网址保留输入')
    if (width === 980 && name === 'diary') await shot('dialog-980-error')
    if (width === 375 && name === 'diary') await shot('dialog-375-error')
    await type('https://example.test/%E6%B5%B7%20%E8%BE%B9.png')
    await run(`document.querySelector('.photo-url-dialog input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}))`)
    check(await run(open), label + ' 输入法组合中回车不确认')
    await key('Enter', 13, 2)
    // Ctrl+Enter 等同确认，但不得传到宿主保存。
    check(await run('window.proto.submits === 0'), label + ' Ctrl+Enter 未提交宿主表单')
    if (await run(open)) await key('Enter', 13)
    check(await run(`!document.querySelector('.photo-url-dialog')`), label + ' 回车确认后弹窗移除')
    check(await run(`window.proto.added.length === 1 && window.proto.added[0] === ${JSON.stringify(page.urlName)}`), label + ' 沿用本页命名', await run('window.proto.added'))
    check(await run('window.proto.submits === 0'), label + ' 回车未提交宿主表单')
    check(await run(`document.activeElement === document.querySelector('${URL_BUTTON}')`), label + ' 确认后焦点回入口')
    check(await run(`document.querySelector('[data-proto-save]').disabled`), label + ' 传输中保存禁用')
    check(await until(`document.querySelectorAll('.attach-thumb').length === 1`), label + ' 上传成功出现附件')
    check(await until(`!document.querySelector('.attach-item') && !document.querySelector('[data-proto-save]').disabled`), label + ' 完成项收起且恢复保存')

    for (const way of ['Esc', '取消', '点击外部']) {
      await click(URL_BUTTON)
      if (way === 'Esc') await key('Escape', 27)
      else if (way === '取消') await click('.photo-url-dialog [data-url=cancel]')
      else {
        for (const kind of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type: kind, x: 4, y: 4, button: 'left', clickCount: 1 })
        await sleep(300)
      }
      check(await run(`!document.querySelector('.photo-url-dialog') && document.activeElement === document.querySelector('${URL_BUTTON}') && window.proto.hostClosed === 0`), `${label} ${way} 关闭并还焦点`)
    }
    await click(URL_BUTTON)
    const inside = await run(`(()=>{const r=document.querySelector('.photo-url-dialog input').getBoundingClientRect();return {x:r.x+20,y:r.y+r.height/2}})()`)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...inside, button: 'left', clickCount: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4, button: 'left', buttons: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 4, y: 4, button: 'left', clickCount: 1 })
    await sleep(300)
    check(await run(open), label + ' 框内拖选到外部不关闭')
    // 点弹窗内空白后按 Esc，宿主仍收不到。
    await click('.photo-url-body h3')
    await key('Escape', 27)
    check(await run(`!document.querySelector('.photo-url-dialog') && window.proto.hostClosed === 0`), label + ' 点空白后 Esc 只关弹窗')
    await click(URL_BUTTON)
    await pasteImage('.photo-url-dialog input')
    check(await run('window.proto.added.length === 1'), label + ' 弹窗内粘贴不上传')
    await key('Escape', 27)
    await pasteImage(page.editor)
    check(await run('window.proto.added.length === 2'), label + ' 编辑区粘贴仍上传')
    check(await until(`document.querySelectorAll('.attach-thumb').length === 2`), label + ' 粘贴图片完成')

    await run(`(()=>{const input=document.querySelector('.photo-files'),data=new DataTransfer();data.items.add(new File(['x'],'fail.png',{type:'image/png'}));input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    const failItem = `[...document.querySelectorAll('.attach-item')].find(e=>e.textContent.includes('fail.png'))`
    check(await until(`${failItem}?.dataset.state === 'retry'`), label + ' 失败后重试状态')
    check(await until(`${failItem}?.dataset.state === 'failed' && ${failItem}.textContent.includes('413')`), label + ' 失败原因')

    if (name === 'diary' || name === 'hushi') {
      check(await run(`!document.querySelector('.attach-thumb img') && !!document.querySelector('.attach-link')`), label + ' 默认收起为链接')
      await click('.attach-bar [data-attach=toggle]')
      check(await run(`document.querySelectorAll('.attach-thumb img').length === 2`), label + ' 展开显示图片')
    }
    await click('.attach-thumb .attach-remove')
    check(await run(`document.querySelectorAll('.attach-thumb').length === 1`), label + ' 移除图片')
    if (page.txt) {
      await run(`(()=>{const input=document.querySelector('.attach-txt input[type=file]'),data=new DataTransfer();data.items.add(new File(['x'],'一份名字特别特别长的会议纪要附件.txt',{type:'text/plain'}));input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`)
      await sleep(400)
      check(await run(`!document.querySelector('.attach-file').hidden && document.querySelector('.attach-bar').scrollWidth <= document.querySelector('.attach-bar').clientWidth + 1`), label + ' TXT 文件名不撑宽')
      check(await run(`(()=>{const n=document.querySelector('.attach-name').getBoundingClientRect(),x=document.querySelector('[data-attach=txt-clear]').getBoundingClientRect();return Math.abs((n.top+n.height/2)-(x.top+x.height/2))<3})()`), label + ' 文件名与移除同行')
      await click('.attach-txt [data-attach=txt-clear]')
      check(await run(`document.querySelector('.attach-file').hidden && !document.querySelector('.attach-txt input').files.length`), label + ' TXT 移除')
    }
  }

  // 3. 静态状态。
  for (const [name, page] of Object.entries(pages)) {
    await go(page.path, 980, { state: 'saving' })
    check(await run(`[...document.querySelectorAll('.attach-bar button[data-attach]:not([data-attach=toggle]), .attach-photos button')].every(b=>b.disabled)`), name + ' 保存中禁用')
    await go(page.path, 375, { state: 'limit' })
    check(await run(`document.querySelectorAll('.attach-thumb').length === 20 && document.querySelector('.attach-queue').textContent.includes('最多 20 张照片')`), name + ' 20 张上限')
    await go(page.path, 980, { state: 'failed' })
    await run(`document.querySelector('.attach-bar').scrollIntoView({block:'center'})`)
    await sleep(500)
    await shot(name + '-failed')
  }
  await go('/records/hu-shi/', 375, { state: 'locked' })
  check(await run(`[...document.querySelectorAll('.attach-bar button[data-attach=choose], .attach-bar button[data-attach=url]')].every(b=>b.disabled)`), '胡适页锁定禁用')

  // 4. 随手记市场内嵌的 Esc。
  await go('/records/', 600, { extra: { embedded: '1' } })
  await click(URL_BUTTON)
  await key('Escape', 27)
  check(await run(`!document.querySelector('.photo-url-dialog') && window.proto.hostClosed === 0`), '内嵌：Esc 只关网址弹窗')
  await key('Escape', 27)
  check(await run('window.proto.hostClosed === 1'), '内嵌：无弹窗时 Esc 仍关登记窗')

  // 5. 鱼与熊掌两个元素同行。
  await go('/resources/', 980, { state: 'busy' })
  const layout = await run(`(()=>{const q=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {photo:q('.attach-photo'),txt:q('.attach-txt'),photos:q('.attach-photos'),queue:q('.attach-queue'),bar:q('.attach-bar'),display:getComputedStyle(document.getElementById('resource-photos')).display}})()`)
  check(layout.display === 'contents', '元素 display:contents 覆盖组件默认样式', layout.display)
  check(Math.abs((layout.photo.top + layout.photo.height / 2) - (layout.txt.top + layout.txt.height / 2)) < 4, '图片与 TXT 同一行', layout)
  check(layout.photos.top >= layout.photo.bottom && layout.queue.top >= layout.photos.bottom && layout.queue.width > layout.bar.width - 4, '缩略图与队列在下方占整行', layout)

  // 6. 工具栏与弹窗按钮沿用主站默认收起（保留图标和首字），桌面悬停展开。
  const folded = selector => run(`[...document.querySelectorAll(${JSON.stringify(selector)})].map(b=>({ico:b.dataset.ico,folded:getComputedStyle(b.querySelector('.t-expand-label')).clipPath.includes('calc')}))`)
  await go('/diaries', 980, { state: 'ready' })
  const bar = await folded('.attach-bar button[data-attach=choose], .attach-bar button[data-attach=url], .attach-bar button[data-attach=txt]')
  check(bar.length === 3 && bar.every(b => b.folded && b.ico), '工具栏按钮默认收起', bar)
  await run(`document.querySelector('.attach-bar').scrollIntoView({block:'center'})`)
  await sleep(500)
  await shot('toolbar-980')
  await click(URL_BUTTON)
  await sleep(500)
  // 聚焦在输入框，两个按钮都处于静止状态。
  const buttons = await folded('.photo-url-actions button')
  check(buttons.length === 2 && buttons.every(b => b.folded && b.ico), '弹窗按钮默认收起', buttons)
  const align = await run(`(()=>{const a=document.querySelector('.photo-url-actions'),b=a.querySelector('[data-url=add]');return a.getBoundingClientRect().right-b.closest('.t-action-group').getBoundingClientRect().right})()`)
  check(Math.abs(align) < 2, '弹窗按钮靠右', align)
  await shot('dialog-980')
  await go('/diaries', 980)
  await run(`document.querySelector('.attach-bar').scrollIntoView({block:'center'})`)
  await sleep(300)
  const hover = await run(`(()=>{const r=document.querySelector('${URL_BUTTON}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...hover })
  await sleep(800)
  await shot('diary-980-hover')

  // 8. 日记既有缺陷：取消选文件不得触发关闭；Esc 仍走关闭确认。
  await send('Page.enable')
  await go('/diaries', 980)
  await send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true })
  for (const button of ['choose', 'txt']) {
    await click(`.attach-bar [data-attach=${button}]`)
    await sleep(400)
    check(await run(`window.proto.hostClosed === 0 && document.getElementById('diary-editor').open`), '日记取消选择文件不触发关闭 ' + button, await run('window.proto.hostClosed'))
  }
  await send('Page.setInterceptFileChooserDialog', { enabled: false })
  await run(`window.proto.hostClosed = 0; document.getElementById('diary-content').focus()`)
  await key('Escape', 27)
  check(await run(`window.proto.hostClosed === 1 && document.getElementById('diary-editor').open`), '日记 Esc 仍走关闭确认', await run('window.proto.hostClosed'))

  // 9. 触屏下主站原有按钮名单行（短名称按钮高度不超过单行）。
  for (const [name, page] of Object.entries(pages)) {
    await go(page.path, 375, { state: 'ready', touch: true })
    const tall = await run(`[...document.querySelectorAll('main button.t-expand, #diary-editor button.t-expand')]
      .filter(b=>b.getClientRects().length && b.textContent.trim().length<=12 && b.getBoundingClientRect().height>52)
      .map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().height))`)
    check(!tall.length, name + ' 触屏原有按钮单行', tall)
    await shot(name + '-touch-top')
  }

  // 7. 预览外壳页可切换。
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: base + '/' })
  await sleep(1500)
  await run(`(()=>{const f=document.querySelector('select[name=width]');f.value='narrow';f.dispatchEvent(new Event('change'))})()`)
  await sleep(1500)
  check(await run(`(()=>{const f=document.querySelector('iframe');return f.clientWidth===375&&!!f.contentDocument.querySelector('.attach-bar')})()`), '预览页切换到 375')
  await shot('harness')

  check(!errors.length, '无脚本错误和资源缺失', errors.slice(0, 8))
} catch (error) {
  failures.push(error.stack)
} finally {
  ws?.close()
  const exit = new Promise(done => chrome.once('exit', done))
  if (chrome.exitCode === null) { chrome.kill(); await exit }
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => {})
  server.close()
}
console.log(JSON.stringify({ passed, failed: failures.length, failures, shots }, null, 1))
if (failures.length) process.exitCode = 1
