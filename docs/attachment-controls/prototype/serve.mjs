// 只在本机提供原型：读取主站真实页面、外壳和样式，在内存里换上新的附件区。不改主站文件。
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const site = (process.env.MYAPP_ROOT ?? 'G:/cloudflare/myapp').replace(/\/?$/, '/')
const read = path => readFile(site + path, 'utf8')
const local = name => readFile(new URL(name, import.meta.url), 'utf8')

// 主站页面变化导致替换点消失时直接报错，避免原型悄悄停在旧结构上。
function swap(text, pattern, replacement, label) {
  const next = text.replace(pattern, () => replacement)
  if (next === text) throw Error('原型替换点未找到：' + label)
  return next
}

const types = 'image/jpeg,image/png,image/webp,image/gif'
const photoGroup = (accept, extra = '', css = '') =>
  `<div class="${css}attach-photo">` +
  '<button type="button" data-attach="choose">添加图片</button>' +
  '<button type="button" data-attach="url" aria-haspopup="dialog">图片网址</button>' +
  '<small class="attach-hint"><kbd>Ctrl</kbd>+<kbd>V</kbd> 粘贴</small>' + extra +
  `<input type="file" class="photo-files" accept="${accept}" multiple hidden></div>`
const txtGroup = (extra = '', css = '') =>
  `<div class="${css}attach-txt">` +
  '<button type="button" data-attach="txt">附加 TXT</button>' +
  '<input id="selected-txt" type="file" accept=".txt" hidden><span class="attach-file" hidden><span class="attach-name"></span>' +
  '<button type="button" class="attach-remove" data-attach="txt-clear" aria-label="移除已选 TXT">×</button></span>' + extra + '</div>'
const toggle = text => `<button type="button" data-attach="toggle" aria-pressed="false" hidden>${text}</button>`
const lists = '<div class="attach-photos"></div><ul class="attach-queue" aria-label="图片上传列表" aria-live="polite"></ul>'

async function records() {
  let html = await read('public/records/index.html')
  html = swap(html, /<label class="photo-button">[\s\S]*?<\/label>\s*<label>附加 TXT[\s\S]*?<\/label>/, '', '随手记照片与 TXT')
  html = swap(html, /<div class="photo-url-tools">[\s\S]*?<\/small>/, '', '随手记网址行')
  html = swap(html, /<div id="photos" class="photos"><\/div><ul id="uploadList"[^>]*><\/ul>/,
    '<div class="attach-bar">' + photoGroup(types) + txtGroup() + '</div>' + lists, '随手记预览与队列')
  html = swap(html, '<select id="category" required aria-label="主分类"></select>',
    '<select id="category" aria-label="主分类"><option>选择主分类</option><option>个人感悟</option></select>', '分类')
  html = swap(html, 'class="primary" id="save"', 'class="primary" id="save" data-proto-save', '保存按钮')
  return swap(html, '<script type="module" src="/records/app.js"></script>', '', '随手记脚本')
}

async function hushi() {
  let html = await read('public/records/hu-shi/index.html')
  const app = await read('public/records/hu-shi/app.js')
  let optional = app.match(/\$\('optional-fields'\)\.innerHTML = `([\s\S]*?)`;/)?.[1]
  if (!optional) throw Error('原型替换点未找到：胡适页选填模板')
  optional = swap(optional, /<label class="hushi-file"[\s\S]*<div id="form-photos"><\/div>/,
    '<div class="attach-bar">' + photoGroup(types, toggle('展开附件')) + '</div>' + lists, '胡适页附件')
  html = swap(html, '<script type="module" src="/records/hu-shi/app.js"></script>', '', '胡适页脚本')
  html = swap(html, 'class="primary" id="save"', 'class="primary" id="save" data-proto-save', '胡适页保存')
  return swap(html, '</main>', `<template id="proto-optional">${optional}</template></main>`, '胡适页模板')
}

async function resources() {
  let html = await read('public/resources/index.html')
  // 元素现有的 .row 与分组类放在同一节点上。
  html = swap(html, /<photo-upload class="full" id="resource-photos"><\/photo-upload>\s*<txt-upload class="full" id="resource-txt"><\/txt-upload>/,
    '<div class="full attach-bar"><photo-upload id="resource-photos"><div class="photos attach-photos"></div>' +
    photoGroup('image/*', '', 'row ') + '<div class="queue attach-queue" aria-live="polite"></div></photo-upload>' +
    '<txt-upload id="resource-txt">' + txtGroup('', 'row ') + '<small role="status" hidden></small></txt-upload></div>', '鱼与熊掌元素')
  for (const [id, text] of [['catBox', '分类（可新建）'], ['tagBox', 'Tag（可新建）']]) {
    html = swap(html, `<div class="combo" id="${id}"></div>`,
      `<div class="combo" id="${id}"><span class="chips"></span><input placeholder="${text}" aria-label="${text}"></div>`, id)
  }
  html = swap(html, 'class="primary" id="saveBtn"', 'class="primary" id="saveBtn" data-proto-save', '鱼与熊掌保存')
  // 组件运行时插入的默认显示规则，用来验证宿主样式能覆盖它。
  html = swap(html, '<head>', '<head><style>:where(photo-upload:not([hidden]),txt-upload:not([hidden])){display:block}</style>', 'head')
  return swap(html, '<script type="module" src="/resources/app.js"></script>', '', '鱼与熊掌脚本')
}

async function diary() {
  const layout = await read('src/pages/layout.html')
  let editor = await read('src/pages/components/diary-editor.html')
  editor = swap(editor, /<div class="diary-attachment-row">\s*<label for="diary-photo-files">[\s\S]*?(?=<\/section>)/,
    '<div class="attach-bar">' + photoGroup(types, toggle('展开图片')) +
    txtGroup('<a id="diary-txt-link" href="#" hidden>管理 TXT 附件</a>') + '</div>' + lists, '日记附件区')
  editor = swap(editor, 'id="save-diary" type="submit"', 'id="save-diary" type="submit" data-proto-save', '日记保存')
  let html = swap(layout, '{{HOME}} {{WORKSPACE}}', '<h1>日记</h1><button type="button" id="open-diary">打开编辑</button>', '日记主区')
  html = swap(html, '{{DIALOGS}}', editor, '日记对话框')
  // 关闭监听直接取主站原文，closeEditor 换成计数。
  const main = await read('src/client/app/main.js')
  const listener = main.match(/for \(const which of \['diary', 'reminder'\]\)\s*\$\(which \+ '-editor'\)\.addEventListener\('cancel',[\s\S]*?\}\);/)?.[0]
  if (!listener) throw Error('原型替换点未找到：日记关闭监听')
  // 拟改的主站缺陷修复：只响应对话框自身的 cancel，忽略文件选择框冒泡上来的事件。
  const fixed = swap(listener, 'event.preventDefault();',
    'if (event.target !== event.currentTarget) return; event.preventDefault();', '日记关闭修复')
  return swap(html, '<script type="module" src="/assets/app/main.js"></script>',
    '<script type="module">const $ = id => document.getElementById(id) ?? new EventTarget();' +
    'const closeEditor = () => window.proto.hostClosed++;' + fixed + '</script>', '日记脚本')
}

const pages = {
  '/records/': ['records', records], '/records/hu-shi/': ['hushi', hushi],
  '/resources/': ['resources', resources], '/diaries': ['diary', diary],
}
const files = {
  '/assets/styles/app.css': 'src/client/styles/app.css', '/assets/styles/shell.css': 'src/client/styles/shell.css',
  '/assets/styles/theme.css': 'src/client/styles/theme.css', '/assets/shell/navigation.js': 'src/client/shell/navigation.js',
  '/assets/shell/workspace-layout.js': 'src/client/shell/workspace-layout.js',
  '/records/style.css': 'public/records/style.css', '/records/hu-shi/style.css': 'public/records/hu-shi/style.css',
  '/records/hu-shi/motion.css': 'public/records/hu-shi/motion.css', '/records/hu-shi/hu-shi.svg': 'public/records/hu-shi/hu-shi.svg',
  '/resources/page.css': 'public/resources/page.css',
}
const contentType = path => path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css'
  : path.endsWith('.svg') ? 'image/svg+xml' : 'text/html'

export async function startPrototype(port = 0) {
  const { shell } = await import(pathToFileURL(site + 'src/pages/navigation.js'))
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    const send = (body, path = pathname) => {
      response.writeHead(200, { 'Content-Type': contentType(path) + '; charset=utf-8', 'Cache-Control': 'no-store' })
      response.end(body)
    }
    try {
      if (pathname === '/') return send(await local('index.html'), 'index.html')
      if (['/prototype/attach.js', '/prototype/ask-photo-url.js', '/prototype/attach.css'].includes(pathname)) {
        return send(await local('.' + pathname.slice('/prototype'.length)))
      }
      if (pathname === '/assets/shell/theme.js') {
        // 拟改的主站图标规则：只在内存中替换。
        let theme = await read('src/client/shell/theme.js')
        theme = swap(theme, "[/链接|关联/, 'link']", "[/链接|关联|网址/, 'link']", '网址图标')
        theme = swap(theme, "[/草稿/, 'draft']", "[/草稿|TXT/, 'draft']", 'TXT 图标')
        // 拟改的主站缺陷修复：按单行量按钮名宽度，避免对话框里挤成一字宽后被记住。
        return send(swap(theme, 'const width = Math.ceil(range.getBoundingClientRect().width);',
          "label.style.setProperty('white-space', 'nowrap', 'important'); " +
          'const width = Math.ceil(range.getBoundingClientRect().width); ' +
          "label.style.removeProperty('white-space');", '按钮名宽度测量'))
      }
      if (Object.hasOwn(files, pathname)) return send(await read(files[pathname]))
      if (Object.hasOwn(pages, pathname)) {
        const [name, build] = pages[pathname]
        const html = shell(await build(), pathname)
        return send(swap(html, '</head>', `<meta name="proto-page" content="${name}"><link rel="stylesheet" href="/prototype/attach.css">` +
          '<script type="module" src="/prototype/attach.js"></script></head>', 'head 结束'), 'page.html')
      }
      response.writeHead(404).end()
    } catch (error) {
      console.error(error)
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error.message)
    }
  })
  await new Promise((done, failed) => server.once('error', failed).listen(port, '127.0.0.1', done))
  return { server, base: 'http://127.0.0.1:' + server.address().port }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { base } = await startPrototype(Number(process.env.PORT ?? 8795))
  console.log('附件原型：' + base + '/')
}
