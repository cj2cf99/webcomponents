// 由来源子项目和组件生成主站应有的内容。默认只列出变化；--write 才写入主站（须先完成花园登记确认）。
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const roots = {
  main: (process.env.MYAPP_ROOT ?? 'G:/cloudflare/myapp').replace(/\/?$/, '/'),
  records: 'G:/selftool/recordanyting/',
  diary: 'G:/selftool/diary-attachments/',
  resources: 'G:/selftool/resourceforlater/',
  components: fileURLToPath(new URL('../../../components/', import.meta.url)),
}

// 开发时主站对应文件的内容指纹（换行归一后 SHA-256 前 16 位）。主站变化后须重新对齐子项目。
const baseline = {
  'public/records/app.js': '2c466a16426c49d3',
  'public/records/index.html': '6d3fc9c4e5ff7e53',
  'public/records/style.css': 'beba6ddce4d7fac7',
  'public/records/photo-uploads.js': '5deb34b65c7180ab',
  'public/records/hu-shi/app.js': 'a2b8d4f348162732',
  'public/records/hu-shi/style.css': 'fd264a0ed501afb6',
  'public/resources/index.html': '846acb6de99d4f84',
  'public/resources/txt-upload.js': 'a30c67e8cc469b51',
  'src/client/app/diary-media.js': 'e295ba4c97b13abd',
  'src/pages/components/diary-editor.html': '08fc2445ba89a1a4',
  'src/client/styles/app.css': 'fa005894f38e2ccc',
  'src/client/app/main.js': '5d85b78650a5d9b1',
  'src/client/shell/theme.js': 'ad89822ab59a1438',
  'scripts/verify-records-serial-worker.mjs': 'a8ae7c4361e6d9a8',
  'scripts/verify-diary-editor.mjs': '35775ef64515bf27',
  'src/client/styles/theme.css': '50f87a895ff49786',
}

const lf = text => text.replace(/\r\n/g, '\n')
const read = async path => lf(await readFile(path, 'utf8'))
export const fingerprint = text => createHash('sha256').update(lf(text)).digest('hex').slice(0, 16)

function swap(text, pattern, replacement, label) {
  const found = typeof pattern === 'string' ? text.split(pattern).length - 1 : [...text.matchAll(new RegExp(pattern, 'g' + pattern.flags))].length
  if (found !== 1) throw Error(`集成替换点应恰好出现一次：${label}（${found}）`)
  return text.replace(pattern, () => replacement)
}

export async function integrated() {
  const main = path => read(roots.main + path)
  const component = name => read(resolve(roots.components, name))
  const out = {}
  out['public/records/app.js'] = await read(roots.records + 'public/app.js')
  const composer = /<section class="composer">.*?<\/section>/s
  out['public/records/index.html'] = swap(await main('public/records/index.html'), composer,
    (await read(roots.records + 'public/index.html')).match(composer)[0], '随手记登记区')

  let style = await main('public/records/style.css')
  style = swap(style, /\.upload-list\{.*?@media\(prefers-reduced-motion:reduce\)\{\.upload-item\{animation:none\}\}\n/s, '', '随手记旧队列样式')
  style = swap(style, '.photo-item{display:flex;align-items:start;gap:3px}', '', '随手记旧缩略图样式')
  out['public/records/style.css'] = swap(style, /\.photo-url-tools\{.*?\.photo-url-tools input\{flex-basis:100%\}\}/s, '', '随手记旧网址行样式')

  out['public/records/photo-uploads.js'] = await component('photo-upload.js')
  out['public/records/hu-shi/app.js'] = swap(await read(roots.records + 'public/records/hu-shi/app.js'),
    "from './photo-uploads.js';", "from '../photo-uploads.js';", '胡适页导入路径')
  out['public/records/hu-shi/style.css'] = await read(roots.records + 'public/records/hu-shi/style.css')

  const elements = '    <photo-upload class="full" id="resource-photos"></photo-upload>\n    <txt-upload class="full" id="resource-txt"></txt-upload>\n'
  out['public/resources/index.html'] = swap(await main('public/resources/index.html'), elements,
    (await read(roots.resources + 'public/resources/index.html')).match(/ {4}<div class="full attach-bar">\n[\s\S]*?\n {4}<\/div>\n/)[0], '鱼与熊掌附件区')
  out['public/resources/txt-upload.js'] = await component('txt-upload.js')

  out['src/client/app/diary-media.js'] = await read(roots.diary + 'src/client/app/diary-media.js')
  out['src/pages/components/diary-editor.html'] = await read(roots.diary + 'src/pages/components/diary-editor.html')
  out['src/client/styles/app.css'] = swap(await main('src/client/styles/app.css'),
    /\.diary-photo \{[^}]*\}\n\.diary-photo img \{[^}]*\}\n#diary-upload-list \{[^}]*\}\n#diary-upload-status:empty, #diary-upload-list:empty \{[^}]*\}\n/,
    '#diary-upload-status:empty { display: none; }\n', '日记旧附件样式')
  out['src/client/app/main.js'] = swap(await main('src/client/app/main.js'),
    "$(which + '-editor').addEventListener('cancel', (event) => {\n\t\tevent.preventDefault();",
    "$(which + '-editor').addEventListener('cancel', (event) => {\n\t\t// 文件选择框取消时的 cancel 会冒泡上来，只响应对话框自身。\n\t\tif (event.target !== event.currentTarget) return;\n\t\tevent.preventDefault();", '日记关闭监听')

  let theme = await main('src/client/shell/theme.js')
  theme = swap(theme, "[/链接|关联/, 'link']", "[/链接|关联|网址/, 'link']", '网址图标')
  theme = swap(theme, "[/草稿/, 'draft']", "[/草稿|TXT/, 'draft']", 'TXT 图标')
  out['src/client/shell/theme.js'] = swap(theme, '\t\tconst width = Math.ceil(range.getBoundingClientRect().width);\n',
    "\t\t// 按单行量按钮名宽度，避免对话框里挤成一字宽后被记住。\n\t\tlabel.style.setProperty('white-space', 'nowrap', 'important');\n\t\tconst width = Math.ceil(range.getBoundingClientRect().width);\n\t\tlabel.style.removeProperty('white-space');\n", '按钮名宽度测量')

  const css = await main('src/client/styles/theme.css')
  if (css.includes('.attach-bar')) throw Error('主站 theme.css 已包含附件样式')
  out['src/client/styles/theme.css'] = css.replace(/\n*$/, '\n\n') + await read(fileURLToPath(new URL('../prototype/attach.css', import.meta.url)))
  // 两个浏览器脚本随控件结构更新。
  const urlStep = "await page.locator('#photoURL').fill('https://image.fixture.test/pixel.png');await page.locator('#importPhotoURL').click();"
  let serial = await main('scripts/verify-records-serial-worker.mjs')
  serial = swap(serial, " await page.locator('#files').setInputFiles(['a.png'",
    " const importURL=async url=>{await page.locator('#openPhotoURL').click();await page.locator('.photo-url-dialog input').fill(url);await page.locator('.photo-url-dialog input').press('Enter');};\n await page.locator('#files').setInputFiles(['a.png'", '网址步骤函数')
  if (serial.split(urlStep).length !== 3) throw Error('集成替换点应出现两次：随手记网址步骤')
  serial = serial.replaceAll(urlStep, "await importURL('https://image.fixture.test/pixel.png');")
  serial = swap(serial, "await page.locator('#photoURL').fill('blob:https://chatgpt.com/synthetic');await page.locator('#importPhotoURL').click();",
    "await importURL('blob:https://chatgpt.com/synthetic');", 'blob 步骤')
  serial = swap(serial, "assert.match(await page.locator('#toast').innerText(),/复制图片后在这里粘贴/);",
    "assert.match(await page.locator('.photo-url-dialog [role=alert]').innerText(),/复制图片后粘贴/);", 'blob 提示')
  serial = swap(serial, "await page.locator('#photoURL').fill('');", "await page.locator('.photo-url-dialog input').press('Escape');", '关闭弹窗')
  out['scripts/verify-records-serial-worker.mjs'] = swap(serial, '#photos .photo-item:last-child img', '#photos .attach-thumb:last-child img', '缩略图选择器')
  out['scripts/verify-diary-editor.mjs'] = swap(await main('scripts/verify-diary-editor.mjs'),
    "await page.locator('#diary-photo-url').fill('https://diary-images.test/source.png');\n\tawait page.locator('#diary-photo-import').click();",
    "await page.locator('#diary-photo-url').click();\n\tawait page.locator('.photo-url-dialog input').fill('https://diary-images.test/source.png');\n\tawait page.locator('.photo-url-dialog input').press('Enter');", '日记网址步骤')
  return out
}

// 接入完成后直接读取主站现有内容，供验收复用。
export const isIntegrated = async () => (await read(roots.main + 'src/client/styles/theme.css')).includes('.attach-bar')
export async function current() {
  return Object.fromEntries(await Promise.all(Object.keys(baseline).map(async path => [path, await read(roots.main + path)])))
}

export async function baselineNow() {
  return Object.fromEntries(await Promise.all(Object.keys(baseline).map(async path => [path, fingerprint(await read(roots.main + path))])))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--baseline')) console.log(JSON.stringify(await baselineNow(), null, 2))
  else {
    const current = await baselineNow()
    const moved = Object.keys(baseline).filter(path => baseline[path] !== current[path])
    if (moved.length) throw Error('主站文件在开发后发生变化，请先重新对齐：' + moved.join(', '))
    const output = await integrated()
    // 主站来源清单按写入后的实际字节记录指纹。
    const manifestPath = roots.main + 'integrations/resources/source.json'
    let manifest = await readFile(manifestPath, 'utf8')
    const digest = text => createHash('sha256').update(text).digest('hex')
    for (const [path, content] of Object.entries(output)) {
      const before = await readFile(roots.main + path, 'utf8')
      const text = before.includes('\r\n') ? content.replace(/\n/g, '\r\n') : content
      console.log((lf(before) === content ? '不变 ' : '改动 ') + path)
      if (process.argv.includes('--write') && text !== before) {
        await writeFile(roots.main + path, text, 'utf8')
        manifest = manifest.replaceAll(digest(before), digest(text))
      }
    }
    if (process.argv.includes('--write')) await writeFile(manifestPath, manifest, 'utf8')
  }
}
