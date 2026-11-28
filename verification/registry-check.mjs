import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const parent = fileURLToPath(new URL('./', import.meta.url))
const temp = await mkdtemp(resolve(parent, 'registry-test-'))
const base = resolve(temp, 'kit')
const project = resolve(temp, 'project')
const registry = resolve(base, 'registrations.local.json')
const read = async file => readFile(resolve(project,file),'utf8')
const sum = value => createHash('sha256').update(value).digest('hex')
function run(args, want=0) {
  const result=spawnSync(process.execPath,['tools/components.mjs',...args],{cwd:base,encoding:'utf8'})
  if(result.status!==want)throw Error(JSON.stringify(result))
  return result
}
const expect=(test,label)=>{if(!test)throw Error(label);console.log('通过 '+label)}
try {
  await mkdir(base); await mkdir(project)
  for (const name of ['tools','components','catalog.json']) await cp(resolve(parent,'..',name),resolve(base,name),{recursive:true})
  const install=(component,target)=>run(['install',component,'--project',project,'--target',target])
  install('wipe-slider','a.js');install('flip-card','b.js');install('wipe-slider','a.js')
  expect(JSON.parse(await readFile(registry,'utf8')).length===2,'登记和重复安装去重')
  await writeFile(resolve(project,'legacy.js'),'既有宿主内容')
  run(['register-existing','txt-upload','--project',project,'--target','legacy.js'])
  const a=await read('a.js'),b=await read('b.js')
  const git=(...args)=>{
    const result=spawnSync('git',args,{cwd:project,encoding:'utf8'})
    if(result.status!==0)throw Error(result.stderr||result.error)
  }
  git('init','-q')
  git('config','core.autocrlf','true')
  git('add','--','a.js')
  await rm(resolve(project,'a.js'))
  git('checkout','--','a.js')
  expect((await read('a.js')).includes('\r\n')&&run(['update','--dry-run']).stdout.includes('"unchanged":2'),
    'Git CRLF 签出保持无需变更')
  install('wipe-slider','a.js')
  expect((await read('a.js')).includes('\r\n'),'重复安装保留等价的换行符')
  const prior=JSON.parse(await readFile(registry,'utf8'))
  prior.find(row=>row.target==='a.js').installed.hash=sum(await read('a.js'))
  await writeFile(registry,JSON.stringify(prior))
  await writeFile(resolve(project,'a.js'),a)
  expect(run(['update','--dry-run']).stdout.includes('"unchanged":2'),'既有原始 CRLF 指纹兼容 LF 文件')
  const catalogFile=resolve(base,'catalog.json')
  const catalog=JSON.parse(await readFile(catalogFile,'utf8'))
  for(const name of ['wipe-slider','flip-card']){
    const file=resolve(base,catalog[name].file)
    catalog[name].version='0.2.0'
    await writeFile(file,(await readFile(file,'utf8'))+'\n// 第二版')
  }
  await writeFile(catalogFile,JSON.stringify(catalog))
  const snapshot=await readFile(registry,'utf8')
  expect(run(['update','--dry-run']).stdout.includes('"planned":2')&&await readFile(registry,'utf8')===snapshot&&
    await read('a.js')===a&&await read('b.js')===b,'预览不写入')
  expect(run(['update','--dryrun'],1).stderr.includes('INVALID_ARGUMENTS')&&
    run(['update','--dry-run','wipe-slider']).stdout.includes('"planned":1')&&
    run(['update','wipe-slider','flip-card'],1).stderr.includes('INVALID_ARGUMENTS')&&
    run(['install','flip-card','--project',project,'--target','b.js','--extra','x'],1).stderr.includes('INVALID_ARGUMENTS')&&
    await readFile(registry,'utf8')===snapshot&&await read('a.js')===a&&await read('b.js')===b,'拼错选项拒绝执行，前置预演标记仍只筛选指定组件')
  const rows=JSON.parse(snapshot)
  const newA=await readFile(resolve(base,catalog['wipe-slider'].file),'utf8')
  rows.find(row=>row.target==='a.js').pending={version:'0.2.0',hash:sum(newA)}
  await writeFile(registry,JSON.stringify(rows))
  await writeFile(resolve(project,'a.js'),newA)
  const newCatalog=catalog['wipe-slider'];newCatalog.version='0.3.0'
  await writeFile(resolve(base,newCatalog.file),newA+'\n// 第三版')
  await writeFile(catalogFile,JSON.stringify(catalog))
  await writeFile(resolve(project,'b.js'),'用户改动')
  const result=run(['update'],1)
  expect(result.stderr.includes('TARGET_MODIFIED')&&result.stdout.includes('"pendingMigration":1')&&
    result.stdout.includes('"done":1')&&(await read('a.js')).includes('第三版')&&await read('b.js')==='用户改动'&&await read('legacy.js')==='既有宿主内容',
    '写入后中断可恢复，手改和既有来源保持，继续处理其他记录')
  await writeFile(resolve(project,'b.js'),b)
  expect(run(['update']).stdout.includes('"done":1')&&(await read('b.js')).includes('第二版'),'正常批量更新')
  const modulePath=resolve(base,catalog['wipe-slider'].file)
  await rename(modulePath,modulePath+'.bak')
  const moduleError=JSON.parse(run(['update'],1).stderr)
  expect(moduleError.code==='MODULE_READ_FAILED'&&moduleError.source===modulePath&&moduleError.target.endsWith('a.js'), '缺少组件源时定位到组件库文件')
  await rename(modulePath+'.bak',modulePath)
  const moduleEntry=catalog['wipe-slider'].file
  catalog['wipe-slider'].file='catalog.json'
  await writeFile(catalogFile,JSON.stringify(catalog))
  expect(run(['update','wipe-slider'],1).stderr.includes('INVALID_CATALOG_ENTRY'),'组件清单拒绝引用组件目录之外的文件')
  catalog['wipe-slider'].file=moduleEntry
  await writeFile(catalogFile,JSON.stringify(catalog))
  await rm(resolve(project,'b.js'))
  expect(run(['update'],1).stderr.includes('TARGET_UNAVAILABLE'),'目标缺失给出诊断')
  install('flip-card','b.js')
  expect((await read('b.js')).includes('第二版'),'显式 install 恢复缺失的托管文件')
  expect(run(['install','flip-card','--project',project,'--target','../outside.js'],1).stderr.includes('INVALID_TARGET'),'拒绝项目外路径')
  await writeFile(registry,'{bad')
  expect(run(['update'],1).stderr.includes('REGISTRY_READ_FAILED'),'损坏登记可定位')
} finally {
  await rm(temp,{recursive:true,force:true})
}

