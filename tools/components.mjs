import { createHash, randomUUID } from 'node:crypto'
import { readFile, writeFile, rename, realpath, lstat, unlink } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const registryFile = resolve(root, 'registrations.local.json')
const manifestFile = resolve(root, 'catalog.json')
const sourceDirectory = resolve(root, 'components')
const sources = new Map()
let catalog
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const lf = bytes => Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')
const matches = (saved, bytes, canonicalHash) => saved && bytes && (
  saved === canonicalHash || saved === hash(bytes) ||
  saved === hash(Buffer.from(lf(bytes).toString('latin1').replace(/\n/g, '\r\n'), 'latin1'))
)
const fail = (code, message, context = {}) => Object.assign(new Error(message), { code, ...context })
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
const inside = (base, file) => {
  const path = relative(base, file)
  return !!path && path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)
}

async function atomicWrite(file, bytes) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temp, bytes, { flag: 'wx' })
    await rename(temp, file)
  } finally {
    await unlink(temp).catch(() => {})
  }
}

async function loadRegistry() {
  try {
    const rows = JSON.parse(await readFile(registryFile, 'utf8'))
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row.id !== 'string' ||
      typeof row.component !== 'string' || typeof row.project !== 'string' || !isAbsolute(row.project) ||
      typeof row.target !== 'string' || !['legacy', 'managed'].includes(row.state))) {
      throw Error('登记表格式无效')
    }
    const paths = rows.map(row => resolve(row.project, row.target))
    if (new Set(rows.map(row => row.id)).size !== rows.length ||
      paths.some((path, i) => paths.slice(0, i).some(other => samePath(path, other)))) {
      throw Error('登记编号或目标路径重复')
    }
    return rows
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw fail('REGISTRY_READ_FAILED', '读取登记表失败：' + error.message, { target: registryFile, cause: error.code })
  }
}

async function saveRegistry(rows) {
  try { await atomicWrite(registryFile, JSON.stringify(rows, null, 2) + '\n') }
  catch (error) {
    throw fail('REGISTRY_WRITE_FAILED', '写入登记表失败，可按原操作重试', { registry: registryFile, cause: error.code })
  }
}

async function findTarget(project, target) {
  if (!target || isAbsolute(target)) throw fail('INVALID_TARGET', 'target 必须是项目内相对文件')
  const base = await realpath(project)
  const file = resolve(base, target)
  if (!inside(base, file)) throw fail('INVALID_TARGET', '目标须位于项目根目录内', { target: file })
  const parent = await realpath(dirname(file))
  if (!samePath(parent, base) && !inside(base, parent)) throw fail('INVALID_TARGET', '目标目录指向项目之外', { target: file })
  const actual = await lstat(file).catch(error => { if (error.code !== 'ENOENT') throw error })
  if (actual && !actual.isFile()) throw fail('INVALID_TARGET', '目标必须是普通文件', { target: file })
  const canonical = actual ? await realpath(file) : resolve(parent, relative(dirname(file), file))
  return { base, file: canonical, bytes: actual ? await readFile(canonical) : null }
}

async function entryFor(component) {
  if (!catalog) {
    try {
      catalog = JSON.parse(await readFile(manifestFile, 'utf8'))
      if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) throw Error('目录必须是对象')
    } catch (error) {
      catalog = undefined
      throw fail('CATALOG_READ_FAILED', '读取组件目录失败：' + error.message, { source: manifestFile, cause: error.code })
    }
  }
  if (!Object.hasOwn(catalog, component)) throw fail('UNKNOWN_COMPONENT', '组件未列入目录：' + component)
  const entry = catalog[component]
  if (typeof entry?.version !== 'string' || !entry.version.trim() || typeof entry.file !== 'string' ||
    isAbsolute(entry.file) || !inside(sourceDirectory, resolve(root, entry.file))) {
    throw fail('INVALID_CATALOG_ENTRY', '组件目录需提供版本和 components 内的相对文件：' + component, { source: manifestFile })
  }
  return entry
}

async function moduleFor(component) {
  if (sources.has(component)) return sources.get(component)
  const entry = await entryFor(component)
  const source = resolve(root, entry.file)
  let bytes
  try {
    const file = await realpath(source)
    if (!inside(sourceDirectory, file)) throw fail('INVALID_CATALOG_ENTRY', '组件源文件指向 components 目录之外')
    bytes = lf(await readFile(file))
  } catch (error) {
    throw fail(error.code === 'INVALID_CATALOG_ENTRY' ? error.code : 'MODULE_READ_FAILED',
      '无法读取组件源文件：' + error.message, { source, cause: error.code })
  }
  const module = { version: entry.version, hash: hash(bytes), bytes }
  sources.set(component, module)
  return module
}

const fingerprint = ({ version, hash }) => ({ version, hash })
const savePending = async (rows, row, module) => {
  row.pending = fingerprint(module)
  await saveRegistry(rows)
}
const complete = async (rows, row, installed) => {
  row.installed = installed
  delete row.pending
  await saveRegistry(rows)
}

async function synchronize(rows, row, { dryRun = false, reinstall = false } = {}) {
  const { file, bytes } = await findTarget(row.project, row.target)
  if (row.state === 'legacy') {
    const actual = bytes && hash(bytes)
    if (!actual) throw fail('TARGET_UNAVAILABLE', '原项目中的登记文件缺失', { target: file, cause: 'ENOENT' })
    return actual === row.sourceHash ? '待迁移' : '待迁移，来源已变化'
  }
  const module = await moduleFor(row.component)
  const actual = bytes && hash(lf(bytes))
  const installed = matches(row.installed?.hash, bytes, actual)
  const pending = matches(row.pending?.hash, bytes, actual)
  if (actual && !installed && !pending && actual !== module.hash) {
    throw fail('TARGET_MODIFIED', '文件内容与登记不一致，请先检查本地改动', {
      target: file, expectedHash: row.installed?.hash ?? row.pending?.hash, actualHash: actual,
    })
  }
  if (!actual && row.installed && !reinstall) throw fail('TARGET_UNAVAILABLE', '已安装的组件文件缺失', { target: file, cause: 'ENOENT' })
  if (actual === module.hash && installed && row.installed?.version === module.version && !row.pending) {
    return '无需变更'
  }
  if (dryRun) return actual === module.hash ? '拟补记版本' : '拟更新'
  // 先固化上次确认或部分完成的指纹，便于在下一个版本期间恢复中断。
  if (pending) row.installed = row.pending
  await savePending(rows, row, module)
  if (actual !== module.hash) {
    try { await atomicWrite(file, module.bytes) }
    catch (error) { throw fail('TARGET_WRITE_FAILED', '写入组件文件失败，可按原命令重试', { target: file, cause: error.code }) }
  }
  if (hash(lf(await readFile(file))) !== module.hash) throw fail('TARGET_VERIFY_FAILED', '写入后哈希与组件源不一致', { target: file })
  await complete(rows, row, fingerprint(module))
  return actual === module.hash ? '已补记版本' : '已同步'
}

function report(error, operation, row = {}) {
  const { message, code, cause, actualHash, expectedHash, registry, source } = error
  const target = error.target ?? (row.target && resolve(row.project, row.target))
  console.error(JSON.stringify({
    code: ['ENOENT', 'EACCES', 'EPERM', 'ENOTDIR'].includes(code) ? 'TARGET_UNAVAILABLE' : code ?? 'COMMAND_FAILED',
    component: row.component, operation, registrationId: row.id, target, message,
    cause: cause ?? (code && /^[A-Z]+$/.test(code) ? code : undefined), expectedHash, actualHash, registry, source,
  }))
}

function installOptions(args) {
  const result = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index], value = args[index + 1]
    if (!['--project', '--target'].includes(key) || !value || value.startsWith('--') || Object.hasOwn(result, key)) {
      throw fail('INVALID_ARGUMENTS', '接入命令只接受一次 --project 和一次 --target：' + key)
    }
    result[key] = value
  }
  if (!result['--project'] || !result['--target']) throw fail('INVALID_ARGUMENTS', '请指定 --project 和 --target')
  return result
}

function updateOptions(args) {
  const dryRun = args.includes('--dry-run')
  const names = args.filter(value => !value.startsWith('-'))
  if (names.length > 1 || args.length !== names.length + Number(dryRun)) {
    throw fail('INVALID_ARGUMENTS', '更新命令只接受一个组件名和可选的 --dry-run')
  }
  return { selection: names[0], dryRun }
}

const [command = 'list', component, ...args] = process.argv.slice(2)
try {
  const rows = await loadRegistry()
  if (command === 'list') {
    if (component !== undefined) throw fail('INVALID_ARGUMENTS', 'list 不接受参数')
    console.log(JSON.stringify(rows, null, 2))
  } else if (command === 'install' || command === 'register-existing') {
    const { '--project': project, '--target': target } = installOptions(args)
    await entryFor(component)
    const info = await findTarget(project, target)
    let row = rows.find(entry => samePath(resolve(entry.project, entry.target), info.file))
    if (row && row.component !== component) throw fail('TARGET_IN_USE', '目标已经登记给其他组件', { target: info.file })
    if (command === 'register-existing') {
      if (!info.bytes) throw fail('TARGET_UNAVAILABLE', '找不到既有文件', { target: info.file, cause: 'ENOENT' })
      if (!row) {
        row = { id: randomUUID(), component, project: info.base, target: relative(info.base, info.file),
          state: 'legacy', sourceHash: hash(info.bytes) }
        rows.push(row)
        await saveRegistry(rows)
      }
      console.log(row.id + ' · ' + (row.state === 'legacy' ? '已登记既有来源，等待迁移' : '已是托管目标'))
    } else {
      const module = await moduleFor(component)
      if (row?.state === 'legacy') {
        throw fail('LEGACY_TARGET', '这是既有宿主文件，请安装到独立模块路径，再切换宿主引用', { target: info.file })
      }
      if (!row && info.bytes && hash(lf(info.bytes)) !== module.hash) {
        throw fail('TARGET_MODIFIED', '现有文件来源不明，请选择独立的组件文件路径', { target: info.file })
      }
      if (!row) {
        row = { id: randomUUID(), component, project: info.base, target: relative(info.base, info.file), state: 'managed' }
        rows.push(row)
      }
      try { console.log(row.id + ' · ' + await synchronize(rows, row, { reinstall: true })) }
      catch (error) { report(error, command, row); process.exitCode = 1 }
    }
  } else if (command === 'update') {
    const { selection, dryRun } = updateOptions(process.argv.slice(3))
    const chosen = rows.filter(row => !selection || row.component === selection)
    if (selection) await entryFor(selection)
    const summary = { done: 0, unchanged: 0, pendingMigration: 0, planned: 0, failed: 0 }
    for (const row of chosen) {
      try {
        const result = await synchronize(rows, row, { dryRun })
        const group = result === '无需变更' ? 'unchanged' : result.startsWith('待迁移') ? 'pendingMigration' : dryRun ? 'planned' : 'done'
        summary[group]++
        console.log(row.component + ' · ' + result + ' · ' + resolve(row.project, row.target))
      } catch (error) { summary.failed++; report(error, command, row) }
    }
    console.log(JSON.stringify(summary))
    if (summary.failed) process.exitCode = 1
  } else if (command === 'unregister') {
    if (args.length) throw fail('INVALID_ARGUMENTS', 'unregister 只接受一个登记编号')
    if (!rows.some(row => row.id === component)) throw fail('UNKNOWN_REGISTRATION', '找不到该登记编号')
    await saveRegistry(rows.filter(row => row.id !== component))
    console.log('已移除登记 ' + component)
  } else throw fail('UNKNOWN_COMMAND', '未知命令：' + command)
} catch (error) {
  report(error, command, { component })
  process.exitCode = 1
}
