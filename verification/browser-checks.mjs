import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const profile = await mkdtemp(fileURLToPath(new URL('./chrome-', import.meta.url)))
const child = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking',
  '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
  { windowsHide: true, stdio: 'ignore' })
let ws
try {
  let port
  for (let attempt = 0; attempt < 100 && !port; attempt++) {
    try { port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0] }
    catch { await new Promise(resolve => setTimeout(resolve, 100)) }
  }
  if (!port) throw Error('Chrome DevTools did not start')
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
  let id = 0
  const requests = new Map()
  ws.onmessage = event => {
    const reply = JSON.parse(event.data)
    if (requests.has(reply.id)) requests.get(reply.id)(reply)
  }
  function send(method, params) {
    return new Promise((resolve, reject) => {
      const key = ++id
      requests.set(key, reply => { requests.delete(key); reply.error ? reject(reply.error) : resolve(reply.result) })
      ws.send(JSON.stringify({ id: key, method, params }))
    })
  }
  const size = Number(process.argv[3] ?? 980)
  await send('Emulation.setDeviceMetricsOverride', { width: size, height: 750, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: process.argv[2].startsWith('http:') ? process.argv[2] : pathToFileURL(resolve(process.argv[2])).href })
  let results
  for (let attempt = 0; attempt < 160; attempt++) {
    results = (await send('Runtime.evaluate', { expression: 'window.results', returnByValue: true })).result.value
    if (results) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  if (results && !results.error && process.argv[2].includes('new-components-check')) {
    const evaluate = expression => send('Runtime.evaluate', { expression, returnByValue: true })
    const press = async (key, code, windowsVirtualKeyCode) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, ...(key==='Enter'?{text:'\r'}:{}) })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode })
    }
    await evaluate(`document.querySelector('wipe-slider').shadowRoot.querySelector('input').focus()`)
    await press('ArrowRight', 'ArrowRight', 39)
    const range = (await evaluate(`document.querySelector('wipe-slider').shadowRoot.querySelector('input').valueAsNumber`)).result.value
    if (!(range > 50)) throw Error('Wipe 实际方向键输入未生效 ' + range)
    results.checks.push('Wipe 实际方向键')
    const bounds = (await evaluate(`(() => {const r = document.querySelector('wipe-slider').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`)).result.value
    const point = ratio => ({x: Math.round(bounds.x + bounds.w * ratio), y: Math.round(bounds.y + bounds.h / 2)})
    await send('Input.dispatchMouseEvent', {type:'mousePressed',...point(.52),button:'left',buttons:1,clickCount:1})
    await send('Input.dispatchMouseEvent', {type:'mouseMoved',...point(.22),button:'left',buttons:1})
    await send('Input.dispatchMouseEvent', {type:'mouseReleased',...point(.22),button:'left',buttons:0,clickCount:1})
    const dragged = (await evaluate(`document.querySelector('wipe-slider').shadowRoot.querySelector('input').valueAsNumber`)).result.value
    if (!(dragged < 30)) throw Error('Wipe 实际拖动未生效 ' + dragged)
    results.checks.push('Wipe 实际鼠标拖动')
    for (const ratio of [.025,.05,.95,.975]) {
      const {x,y}=point(ratio)
      await send('Input.dispatchMouseEvent', {type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1})
      await send('Input.dispatchMouseEvent', {type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1})
      const divider=(await evaluate("document.querySelector('wipe-slider').shadowRoot.querySelector('.rule').getBoundingClientRect().left+1")).result.value
      if (Math.abs(divider-x)>1) throw Error('Wipe 分界线偏差超过 1px：'+Math.abs(divider-x))
    }
    await send('Input.dispatchMouseEvent', {type:'mousePressed',...point(.22),button:'left',buttons:1,clickCount:1})
    await send('Input.dispatchMouseEvent', {type:'mouseReleased',...point(.22),button:'left',buttons:0,clickCount:1})
    results.checks.push('Wipe 四个边缘测点分界偏差不超过 1px')
    await send('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:1})
    await send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point(.22)]})
    await send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[point(.74)]})
    await send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]})
    const touched = (await evaluate(`document.querySelector('wipe-slider').shadowRoot.querySelector('input').valueAsNumber`)).result.value
    if (!(touched > 65)) throw Error('Wipe 模拟触屏拖动未生效 ' + touched)
    results.checks.push('Wipe 模拟触屏拖动')
    await send('Emulation.setTouchEmulationEnabled', {enabled:false})
    await evaluate(`document.querySelector('flip-card').shadowRoot.querySelector('button').focus()`)
    await press('Enter', 'Enter', 13)
    const face = (await evaluate(`document.querySelector('flip-card').shadowRoot.querySelector('button').dataset.face`)).result.value
    if (face !== 'back') throw Error('翻牌卡 Enter 激活未生效')
    results.checks.push('翻牌卡实际键盘激活')
  }
  console.log(JSON.stringify(results, null, 2))
  if (!results || results.error) process.exitCode = 1
} finally {
  ws?.close()
  const exit = new Promise(resolve => child.once('exit', resolve))
  if (child.exitCode === null) { child.kill(); await exit }
  try { await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }) } catch {}
}

