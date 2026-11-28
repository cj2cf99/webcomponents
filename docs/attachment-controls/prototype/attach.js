// 原型模拟：代替各页现有的队列、预览和保存逻辑。不发任何上传请求。
import { askPhotoURL } from './ask-photo-url.js'

const query = new URLSearchParams(location.search)
const page = document.querySelector('meta[name=proto-page]').content
const preset = query.get('state') ?? 'empty'
const byId = id => document.getElementById(id)
const lastSegment = url => new URL(url).pathname.split('/').filter(Boolean).at(-1) || '网址图片'
// 网址图片的命名沿用各页现状。
const hosts = {
  records: { urlName: url => { try { return decodeURIComponent(lastSegment(url)) } catch { return '网址图片' } }, pasteOn: () => byId('editor') },
  hushi: { urlName: lastSegment, toggle: true, pasteOn: () => byId('register') },
  resources: { urlName: () => '网址图片', pasteOn: () => document },
  diary: { urlName: () => '图片网址', toggle: true, pasteOn: () => byId('diary-editor') },
}
const host = hosts[page]
const proto = window.proto = { submits: 0, hostClosed: 0, added: [] }

const sample = (index, hue) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" fill="hsl(${hue} 55% 72%)"/>` +
  `<circle cx="52" cy="20" r="9" fill="#fff8"/><path d="M0 60l22-26 16 18 10-9 24 23v6H0z" fill="hsl(${hue} 40% 40%)"/>` +
  `<text x="6" y="16" font-size="12" fill="#123">${index}</text></svg>`)

const photos = []
let queue = []
let expanded = !host.toggle
const saving = preset === 'saving'
const locked = preset === 'locked' && page === 'hushi'
let root

function el(name, className, text) {
  const node = document.createElement(name)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function renderPhotos() {
  const list = root.photos
  list.replaceChildren(...photos.map((src, index) => {
    const element = page === 'resources'
    const item = el('span', 'attach-thumb' + (element ? ' ph' : ''))
    const label = '图片 ' + (index + 1)
    if (expanded) {
      const image = el('img')
      image.alt = label
      image.src = src
      item.append(image)
    } else {
      const link = el('a', 'attach-link', label)
      link.href = src
      link.target = '_blank'
      item.append(link)
    }
    const remove = el(element ? 'a' : 'button', 'attach-remove' + (element ? ' rm' : ''), '×')
    if (element) remove.href = '#'
    else { remove.type = 'button'; remove.disabled = saving || locked }
    remove.setAttribute('aria-label', '移除图片 ' + (index + 1))
    remove.addEventListener('click', event => {
      event.preventDefault()
      if (saving || locked) return
      photos.splice(index, 1)
      render()
    })
    item.append(remove)
    return item
  }))
}

// 队列节点按条目复用，进度条才能连续过渡。
function renderQueue() {
  const list = root.queue
  for (const node of [...list.children]) if (!queue.some(item => item.node === node)) node.remove()
  for (const item of queue) {
    if (!item.node) {
      item.node = el(list.tagName === 'UL' ? 'li' : 'div', 'attach-item' + (page === 'resources' ? ' qi' : ''))
      const bar = el('span', 'attach-progress' + (page === 'resources' ? ' bar' : ''))
      bar.append(el('i'))
      item.node.append(el('span', 'attach-item-name', item.name), el('span', 'attach-item-status'), bar)
      list.append(item.node)
    }
    item.node.dataset.state = item.state
    item.node.querySelector('.attach-item-status').textContent = item.status
    item.node.querySelector('i').style.width = item.progress + '%'
  }
}

function render() {
  renderPhotos()
  renderQueue()
  const pending = queue.some(item => item.state === 'upload' || item.state === 'retry')
  for (const button of root.bar.querySelectorAll('button[data-attach]')) {
    button.disabled = (saving || locked) && button.dataset.attach !== 'toggle'
  }
  const toggle = root.bar.querySelector('[data-attach=toggle]')
  if (toggle) {
    toggle.hidden = !photos.length
    toggle.setAttribute('aria-pressed', String(expanded))
    const text = (expanded ? '收起' : '展开') + (page === 'hushi' ? '附件' : '图片')
    const label = toggle.querySelector('.t-expand-label') ?? toggle
    if (label.textContent !== text) {
      label.textContent = text
      toggle.dataset.label = text
      toggle.setAttribute('aria-label', text)
      toggle.title = text
    }
  }
  const save = document.querySelector('[data-proto-save]')
  if (save) save.disabled = saving || locked || pending
}

function enqueue(name, src) {
  if (saving || locked) return
  proto.added.push(name)
  const waiting = queue.filter(item => item.state === 'upload' || item.state === 'retry').length
  if (photos.length + waiting >= 20) {
    finish({ name, state: 'failed', status: '最多 20 张照片', progress: 0 }, true)
    return
  }
  const item = { name, state: 'upload', status: '上传中 0%', progress: 0, attempt: 1 }
  queue.push(item)
  render()
  const timer = setInterval(() => {
    item.progress += 20
    if (name.includes('fail') && item.progress >= 60) {
      if (item.attempt < 3) {
        item.attempt++
        Object.assign(item, { state: 'retry', progress: 0, status: `等待重试 ${item.attempt}/3` })
      } else {
        clearInterval(timer)
        Object.assign(item, { state: 'failed', status: 'HTTP 413 · 图片须小于 8 MB' })
        finish(item)
      }
    } else if (item.progress >= 100) {
      clearInterval(timer)
      Object.assign(item, { state: 'done', progress: 100, status: '✓ 传输完成' })
      photos.push(src ?? sample(photos.length + 1, 40 + photos.length * 47))
      finish(item)
    } else Object.assign(item, { state: 'upload', status: `上传中 ${item.progress}%` })
    render()
  }, 300)
}

function finish(item, fresh) {
  if (fresh) queue.push(item)
  render()
  setTimeout(() => { queue = queue.filter(other => other !== item); render() }, 3000)
}

const imageFiles = data => [...(data?.files ?? [])].filter(file => file.type.startsWith('image/'))
const addFiles = files => files.forEach(file => enqueue(file.name || '粘贴图片', URL.createObjectURL(file)))

function bind() {
  const bar = document.querySelector('.attach-bar')
  root = { bar, photos: document.querySelector('.attach-photos'), queue: document.querySelector('.attach-queue') }
  const files = bar.querySelector('.photo-files')
  const txt = bar.querySelector('input[accept=".txt"]')
  const container = page === 'diary' ? byId('diary-editor') : page === 'resources' ? byId('resource-photos') : bar.parentElement
  bar.addEventListener('click', async event => {
    const action = event.target.closest('[data-attach]')?.dataset.attach
    if (action === 'choose') files.click()
    else if (action === 'url') {
      const url = await askPhotoURL(container)
      if (url) enqueue(host.urlName(url))
    } else if (action === 'txt') txt.click()
    else if (action === 'txt-clear') { txt.value = ''; showTxt('') }
    else if (action === 'toggle') { expanded = !expanded; render() }
  })
  files.addEventListener('change', () => { addFiles([...files.files]); files.value = '' })
  function showTxt(name) {
    const label = bar.querySelector('.attach-name')
    if (!label) return
    label.textContent = name
    label.title = name
    label.parentElement.hidden = !name
  }
  txt?.addEventListener('change', () => showTxt(txt.files[0]?.name ?? ''))

  host.pasteOn().addEventListener('paste', event => {
    if (event.defaultPrevented || saving || locked) return
    if (page === 'resources' && document.querySelector('dialog[open]')) return
    const images = imageFiles(event.clipboardData)
    if (!images.length) return
    event.preventDefault()
    addFiles(images)
  })

  if (preset !== 'empty') {
    photos.push(sample(1, 160), sample(2, 24), sample(3, 262))
    if (preset === 'limit') while (photos.length < 20) photos.push(sample(photos.length + 1, photos.length * 31))
    showTxt('会议记录-很长的附件文件名-20261129.txt')
  }
  if (preset === 'busy') queue.push(
    { name: '海边散步.jpg', state: 'upload', status: '上传中 45%', progress: 45 },
    { name: '很长的图片文件名_20261129_153000_123.png', state: 'retry', status: '等待重试 2/3', progress: 0 })
  if (preset === 'failed') queue.push(
    { name: '原图.png', state: 'failed', status: 'HTTP 413 · 图片须小于 8 MB', progress: 60 },
    { name: '网址图片', state: 'failed', status: '网址无法跨站读取，请复制图片后粘贴', progress: 0 },
    { name: '晚饭.webp', state: 'done', status: '✓ 传输完成', progress: 100 })
  render()
  // 超限样例走真实入队路径。
  if (preset === 'limit') enqueue('第 21 张.jpg')
  proto.ready = true
}

// 以下复制宿主已有的键盘和关闭监听，用来验证弹窗事件不会传到它们。
function bindHostListeners() {
  if (page === 'resources') document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && byId('composer').contains(document.activeElement)) proto.submits++
  })
  if (page === 'hushi') byId('register').addEventListener('keydown', event => {
    if (event.ctrlKey && event.key === 'Enter') proto.submits++
  })
  // 随手记市场内嵌的 Esc 判断，按设计改为「任意对话框打开时放过」。
  if (page === 'records' && query.has('embedded')) document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) { event.preventDefault(); proto.hostClosed++ }
  })
  for (const form of document.querySelectorAll('main form, #diary-form')) form.addEventListener('submit', event => { event.preventDefault(); proto.submits++ })
}

function start() {
  document.documentElement.dataset.theme = query.get('theme') === 'cyber' ? 'cyber' : 'ink'
  bindHostListeners()
  if (page === 'diary') {
    byId('diary-editor-heading').textContent = preset === 'empty' ? '新建日记' : '编辑日记'
    byId('diary-title').value = '2026-11-29'
    if (preset !== 'empty') byId('diary-txt-link').hidden = false
    byId('diary-editor').showModal()
    byId('open-diary').addEventListener('click', () => byId('diary-editor').showModal())
    bind()
    // 附件区在折叠高度以下，有内容时直接滚到可见处。
    if (preset !== 'empty') root.bar.scrollIntoView({ block: 'center' })
  } else if (page === 'hushi') {
    // 胡适页沿用现状：折叠区首次展开才生成附件控件。
    const extras = byId('extras')
    const load = () => {
      if (!extras.open || byId('optional-fields').children.length) return
      byId('optional-fields').append(byId('proto-optional').content.cloneNode(true))
      bind()
    }
    extras.addEventListener('toggle', load)
    if (preset !== 'empty') extras.open = true
    else proto.ready = true
  } else bind()
}
start()
