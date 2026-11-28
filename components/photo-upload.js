// One serial upload queue and deadline, including later selections.
export function clipboardPhotos(data){
 const files=data?.files?.length?Array.from(data.files):Array.from(data?.items||[]).filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean);
 const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'};
 return files.flatMap(file=>{
  if(file.type?.startsWith('image/'))return[file];
  const type=types[file.name?.split('.').at(-1).toLowerCase()];
  return (!file.type||file.type==='application/octet-stream')&&type?[new File([file],file.name,{type,lastModified:file.lastModified})]:[];
 });
}
export async function fetchPhotoURL(raw,{signal}={}){
 let url;try{url=new URL(raw);}catch{throw Error('请输入完整的 HTTPS 图片网址');}
 if(url.protocol==='blob:')throw Error('blob 是来源网页的临时地址，请复制图片后在这里粘贴');
 if(url.protocol!=='https:'||url.username||url.password)throw Error('仅支持不含账号密码的 HTTPS 图片网址');
 let response;
 try{response=await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});}catch(error){if(signal?.aborted)throw error;throw Error('网址无法跨站读取，请复制图片后粘贴');}
 if(!response.ok)throw Object.assign(Error('图片网址读取失败（HTTP '+response.status+'）'),{status:response.status});
 const type=(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
 if(!['image/jpeg','image/png','image/webp','image/gif'].includes(type))throw Error('网址必须直接返回 JPG、PNG、WebP 或 GIF 图片');
 const max=8*1024*1024;if(Number(response.headers.get('Content-Length'))>max){await response.body?.cancel();throw Error('图片须小于 8 MB');}
 const reader=response.body?.getReader();if(!reader)throw Error('图片内容为空');
 const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('图片须小于 8 MB');}chunks.push(value);}}finally{reader.releaseLock();}
 if(!size)throw Error('图片内容为空');return new Blob(chunks,{type});
}
export function createPhotoUploads({onChange,onPhoto,photoCount,createRequest=()=>new XMLHttpRequest(),endpoint='/api/records/photos',fetchImage=fetchPhotoURL,schedule=setTimeout,cancel=clearTimeout}){
 const entries=[];let deadline=null,active=null,expiring=false,order=0;
 const pending=()=>entries.filter(item=>!item.done).length;
 const notify=()=>onChange(entries,pending());
 function finish(item,error,url,status){
  if(item.done)return;
  if(active===item)active=null;
  item.request=null;item.controller=null;
  if(error&&!expiring&&item.attempts<3){item.error=error;item.started=false;item.stage='retry-wait';item.progress=0;item.order=++order;notify();pump();return;}
  item.done=true;item.error=error;item.status=status;item.progress=error?item.progress:100;
  if(!error)onPhoto(url);
  if(!pending()&&deadline!==null){cancel(deadline);deadline=null;}
  notify();
  schedule(()=>{entries.splice(entries.indexOf(item),1);notify();},3000);
  pump();
 }
 function expire(){
  deadline=null;expiring=true;
  for(const item of entries.filter(item=>!item.done)){
   const controller=item.controller,request=item.request;
   finish(item,'传输超时');
   try{controller?.abort();request?.abort();}catch{/* Already ended; an abort failure must not block other items. */}
  }
  expiring=false;
  pump();
 }
 function start(files){
  // Reserve slots before sending any request so concurrent selections cannot exceed 20.
  const available=Math.max(0,20-photoCount()-pending());
  const added=Array.from(files).map((file,index)=>({file,progress:0,attempts:0,order:++order,started:false,done:index>=available,error:index>=available?'最多 20 张照片':''}));
  entries.push(...added);
  if(pending()&&deadline===null)deadline=schedule(expire,20000);
  notify();
  for(const item of added)if(item.done)schedule(()=>{entries.splice(entries.indexOf(item),1);notify();},3000);
  pump();
 }
 function pump(){
  if(active||expiring)return;
  // Fresh selections first; failures rejoin the tail of the retry queue.
  const item=entries.filter(entry=>!entry.done&&!entry.started).sort((a,b)=>Number(a.attempts>0)-Number(b.attempts>0)||a.order-b.order)[0];if(!item)return;
  active=item;item.started=true;item.attempts++;item.error='';const attempt=item.attempts;notify();
  if(item.file.url&&!item.payload){
   item.stage='fetching';item.controller=new AbortController();notify();
   const signal=item.controller.signal,current=()=>!item.done&&active===item&&item.attempts===attempt;
   Promise.resolve().then(()=>fetchImage(item.file.url,{signal})).then(blob=>{if(!current())return;item.payload=blob;send(item,blob);},error=>{if(current())finish(item,error.message||'图片读取失败',undefined,error.status);});
  }else send(item,item.payload||item.file);
 }
 function send(item,file){
  item.stage='uploading';notify();
   try{
    const request=item.request=createRequest();
    const current=()=>!item.done&&active===item&&item.request===request;
    request.upload.onprogress=event=>{if(!current())return;item.progress=event.lengthComputable?Math.min(100,Math.round(event.loaded/event.total*100)):null;notify();};
    request.onload=()=>{
     if(!current())return;
     let result;
     try{result=JSON.parse(request.responseText);}catch{}
     const status=request.status;
     if(status<200||status>=300){finish(item,'HTTP '+status+' · '+(typeof result?.error==='string'?result.error:'图片上传失败'),undefined,status);return;}
     if(typeof result?.url!=='string'||!result.url.trim()){finish(item,'图片上传响应缺少有效 URL',undefined,status);return;}
     if(typeof result.name==='string')item.uploadedName=result.name;
     finish(item,'',result.url);
    };
    request.onerror=()=>{if(current())finish(item,'图片上传网络请求失败');};
    request.onabort=()=>{if(current())finish(item,'传输已中止');};
    request.ontimeout=()=>{if(current())finish(item,'传输超时');};
    request.open('POST',endpoint);
    request.setRequestHeader('Content-Type',file.type);
    request.setRequestHeader('X-Photo-Name',encodeURIComponent(item.file.name||file.name||'image'));
    request.send(file);
   }catch(error){finish(item,'无法发送图片：'+(error.name||'未知错误'));}
 }
 return {start,pending};
}

const photoTag = 'photo-upload'
function photoError(code, operation, message, details = {}) {
 return Object.assign(new Error(message), {code, component:photoTag, operation, ...details});
}

class PhotoUpload extends HTMLElement {
 #queue;
 #configuration;
 #images=[];
 #previewUrl=value=>value;
 #reported=new WeakSet();

 constructor(){
  super();
  const root=this.attachShadow({mode:'open'});
  root.innerHTML=' <style>:host{display:block;color:inherit}fieldset{border:0;padding:0;margin:0}label,.controls{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}button,input{font:inherit}input[type=url]{width:min(100%,22rem);min-width:0}ul{list-style:none;padding:0;margin:.5rem 0;display:flex;gap:5px;flex-wrap:wrap}li{font-size:.82rem}img{width:64px;height:48px;object-fit:cover;border-radius:5px;vertical-align:middle}progress{width:4rem;margin-left:5px}.error{color:var(--photo-error,#a3293e)}</style>'+
   '<fieldset disabled><div class="controls"><button type="button" class="choose">上传图片</button><input class="files" type="file" accept="image/*" multiple hidden><label>HTTPS 图片网址 <input class="url" type="url" placeholder="回车获取"></label></div><ul class="photos"></ul><ul class="queue" aria-live="polite"></ul></fieldset>';
  const files=root.querySelector('.files'),url=root.querySelector('.url');
  root.querySelector('.choose').onclick=()=>files.click();
  files.onchange=()=>{this.addFiles(files.files);files.value='';};
  url.onkeydown=event=>{
   if(event.key!=='Enter')return;
   event.preventDefault();
   if(url.value.trim()){this.addUrl(url.value.trim());url.value='';}
  };
  root.addEventListener('paste',event=>{
   if(this.paste(event.clipboardData))event.preventDefault();
  });
 }

 configure(options){
  if(this.pending)throw photoError('UPLOAD_IN_PROGRESS','configure','请等图片传输结束后再修改配置');
  const {endpoint, images=[], previewUrl=value=>value}=options??{};
  let url;
  try{if(typeof endpoint==='string'&&endpoint.trim())url=new URL(endpoint,document.baseURI);}
  catch{}
  if(!url||url.origin!==location.origin||!['http:','https:'].includes(url.protocol)||url.username||url.password)
   throw photoError('INVALID_CONFIG','configure','endpoint 必须是同源上传地址',{field:'endpoint'});
  if(!Array.isArray(images)||images.length>20||images.some(item=>typeof item!=='string'))
   throw photoError('INVALID_CONFIG','configure','images 须为最多 20 条图片引用',{field:'images'});
  if(typeof previewUrl!=='function')throw photoError('INVALID_CONFIG','configure','previewUrl 必须是函数',{field:'previewUrl'});
  this.#images=[...images];
  this.#previewUrl=previewUrl;
  this.#reported=new WeakSet();
  const configuration=this.#configuration=Symbol();
  this.#queue=createPhotoUploads({
   endpoint:url.href,photoCount:()=>this.#images.length,
   onPhoto:url=>{this.#images.push(url);this.#renderPhotos();this.#announce();},
   onChange:(items,pending)=>{
    if(this.#configuration!==configuration)return;
    this.#renderQueue(items);this.#emit('photo-queue-change',{pending});
   },
  });
  this.shadowRoot.querySelector('fieldset').disabled=false;
  this.#renderPhotos();
  this.#renderQueue([]);
  this.#emit('photo-queue-change',{pending:0});
 }

 get pending(){return this.#queue?.pending()??0;}
 get images(){return [...this.#images];}
 addFiles(files){
  if(!this.#queue)throw photoError('NOT_CONFIGURED','addFiles','请先配置图片上传入口');
  this.#queue.start(files);
 }
 addUrl(url){
  if(!this.#queue)throw photoError('NOT_CONFIGURED','addUrl','请先配置图片上传入口');
  this.#queue.start([{url,name:'网址图片'}]);
 }
 paste(data){
  const files=clipboardPhotos(data);
  if(!files.length||!this.#queue)return false;
  this.addFiles(files);
  return true;
 }

 #announce(){this.#emit('photo-change',{images:this.images});}
 #emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true}));}
 #renderPhotos(){
  const list=this.shadowRoot.querySelector('.photos');
  list.replaceChildren(...this.#images.map((url,index)=>{
   const row=document.createElement('li'),image=document.createElement('img'),button=document.createElement('button');
   image.alt='图片 '+(index+1);
   try{image.src=this.#previewUrl(url);}
   catch(error){
    this.#emit('component-error',{code:'PHOTO_PREVIEW_FAILED',component:photoTag,operation:'preview',index,
     cause:error.name,message:'第 '+(index+1)+' 张图片的预览地址生成失败'});
   }
   button.type='button';
   button.textContent='×';
   button.setAttribute('aria-label','移除图片 '+(index+1));
   button.onclick=()=>{this.#images.splice(index,1);this.#renderPhotos();this.#announce();};
   row.append(image,button);
   return row;
  }));
 }
 #renderQueue(items){
  const list=this.shadowRoot.querySelector('.queue');
  list.replaceChildren(...items.map(item=>{
   const row=document.createElement('li');
   const name=item.uploadedName||item.file.name||'图片';
   row.textContent=name+' · '+(item.done ? item.error||'传输完成' : ({fetching:'获取中','retry-wait':'重试中'})[item.stage]||'传输中');
   if(!item.done){
    const bar=document.createElement('progress');
    bar.max=100;
    if(item.progress!=null)bar.value=item.progress;
    row.append(bar);
   }
   if(item.done&&item.error){
    row.className='error';
    if(!this.#reported.has(item)){
     this.#reported.add(item);
     const code=item.attempts===0&&item.error.startsWith('最多')?'PHOTO_LIMIT':'PHOTO_UPLOAD_FAILED';
     this.#emit('component-error',{code,component:photoTag,operation:'upload',fileName:name,status:item.status,
      stage:item.stage??'queue',attempts:item.attempts,message:item.error});
    }
   }
   return row;
  }));
 }
}

if (!customElements.get(photoTag)) customElements.define(photoTag,PhotoUpload);
