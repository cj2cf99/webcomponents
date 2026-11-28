const photoTag = 'photo-upload'

function uploadFailure(item) {
 return {code:item.limit?'PHOTO_LIMIT':'PHOTO_UPLOAD_FAILED',component:photoTag,operation:'upload',
  fileName:item.uploadedName||item.file.name||'图片',status:item.status,stage:item.stage??'queue',
  attempts:item.attempts,message:item.error};
}

// 每批图片共用一个串行队列和截止时间。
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
  if(error)console.error('[photo-upload]',uploadFailure(item));
  else onPhoto(url);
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
  const added=Array.from(files,(file,index)=>{
   const limit=index>=available;
   return {file,progress:0,attempts:0,order:++order,started:false,limit,done:limit,error:limit?'最多 20 张照片':''};
  });
  entries.push(...added);
  if(pending()&&deadline===null)deadline=schedule(expire,20000);
  notify();
  for(const item of added)if(item.limit){
   console.error('[photo-upload]',uploadFailure(item));
   schedule(()=>{entries.splice(entries.indexOf(item),1);notify();},3000);
  }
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

function photoError(code, operation, message, details = {}) {
 const detail={code,component:photoTag,operation,...details};
 console.error('[photo-upload]',{...detail,message});
 return Object.assign(new Error(message),detail);
}

// 网址弹窗：确认返回合法的 HTTPS 地址，取消返回 null。样式由宿主提供。
export function askPhotoURL(container){
 const doc=container?.ownerDocument;
 if(!doc||typeof container.append!=='function')throw photoError('INVALID_CONFIG','askPhotoURL','请指定网址弹窗所在的容器',{field:'container'});
 const opener=doc.activeElement,dialog=doc.createElement('dialog');
 dialog.className='photo-url-dialog';
 dialog.setAttribute('aria-label','从网址添加图片');
 dialog.innerHTML='<div class="photo-url-body"><h3>从网址添加图片</h3>'+
  '<label>图片直链<input type="text" inputmode="url" placeholder="https://…" autocomplete="off" autofocus></label>'+
  '<small>跨站读取受限时，请复制图片后粘贴</small><p role="alert" hidden></p>'+
  '<div class="photo-url-actions"><button type="button" data-url="cancel">取消</button>'+
  '<button type="button" class="primary" data-url="add">添加图片</button></div></div>';
 const input=dialog.querySelector('input'),alert=dialog.querySelector('[role=alert]');
 let result=null,outside=false;
 const confirm=()=>{
  let url;try{url=new URL(input.value.trim());}catch{}
  const message=url?.protocol==='blob:'?'blob 是来源网页的临时地址，请复制图片后粘贴'
   :url?.protocol!=='https:'||url.username||url.password?'请输入不含账号密码的完整 HTTPS 图片网址':'';
  if(message){alert.textContent=message;alert.hidden=false;input.focus();return;}
  result=url.href;
  dialog.close();
 };
 dialog.querySelector('[data-url=cancel]').addEventListener('click',()=>dialog.close());
 dialog.querySelector('[data-url=add]').addEventListener('click',confirm);
 input.addEventListener('input',()=>{alert.hidden=true;});
 // 宿主在表单或 document 上监听这两类事件，弹窗内的操作到此为止；默认行为（含 Esc）保留。
 dialog.addEventListener('paste',event=>event.stopPropagation());
 dialog.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(event.key!=='Enter'||event.target!==input)return;
  event.preventDefault();
  if(!event.isComposing&&event.keyCode!==229)confirm();
 });
 // 按下和松开都落在弹窗外才算点击外部，框内拖选文字不会误关。
 dialog.addEventListener('pointerdown',event=>{outside=event.target===dialog;});
 dialog.addEventListener('click',event=>{if(outside&&event.target===dialog)dialog.close();});
 container.append(dialog);
 dialog.showModal();
 return new Promise(resolve=>dialog.addEventListener('close',()=>{
  dialog.remove();
  if(opener?.isConnected)opener.focus();
  resolve(result);
 },{once:true}));
}

if (typeof HTMLElement !== 'undefined' && !customElements.get(photoTag)) {
 class PhotoUpload extends HTMLElement {
  #queue;
  #configuration;
  #images=[];
  #previewUrl=value=>value;
  #reported=new WeakSet();

  #controls;
  #previewFailures=new Set();

  connectedCallback(){
   const doc=this.ownerDocument;
   if(!doc.querySelector('style[data-photo-upload-display]')){
    const style=doc.createElement('style');
    style.dataset.photoUploadDisplay='';
    style.textContent=':where(photo-upload:not([hidden])){display:block}';
    (doc.head??doc.documentElement).prepend(style);
   }
   this.#initialize();
  }

  #initialize(){
   if(this.#controls)return;
   this.innerHTML='<div class="photos attach-photos"></div><div class="row attach-photo">'+
    '<button type="button" class="photo-choose" disabled>添加图片</button>'+
    '<button type="button" class="photo-url-open" aria-haspopup="dialog" disabled>图片网址</button>'+
    '<small class="lbl attach-hint"><kbd>Ctrl</kbd>+<kbd>V</kbd> 粘贴</small>'+
    '<input class="photo-files" type="file" accept="image/*" multiple hidden disabled></div>'+
    '<div class="queue attach-queue" aria-live="polite"></div>';
   const choose=this.querySelector('.photo-choose'),files=this.querySelector('.photo-files'),open=this.querySelector('.photo-url-open');
   this.#controls=[choose,files,open];
   choose.onclick=()=>files.click();
   files.onchange=()=>{this.addFiles(files.files);files.value='';};
   open.onclick=async()=>{
    const queue=this.#queue,url=await askPhotoURL(this);
    // 弹窗期间被移除、重新配置或设为不可用时丢弃输入。
    if(url&&queue===this.#queue&&this.isConnected&&!this.closest('[inert]'))this.addUrl(url);
   };
   this.addEventListener('paste',event=>{
    if(!event.defaultPrevented&&this.paste(event.clipboardData))event.preventDefault();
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
   this.#initialize();
   this.#images=[...images];
   this.#previewUrl=previewUrl;
   this.#previewFailures.clear();
   const configuration=this.#configuration=Symbol();
   this.#queue=createPhotoUploads({
    endpoint:url.href,photoCount:()=>this.#images.length,
    onPhoto:url=>{this.#images.push(url);this.#renderPhotos();this.#announce();},
    onChange:(items,pending)=>{
     if(this.#configuration!==configuration)return;
     this.#renderQueue(items);this.#emit('photo-queue-change',{pending});
    },
   });
   for(const control of this.#controls)control.disabled=false;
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
   if(!files.length||!this.#queue||this.closest('[inert]'))return false;
   this.addFiles(files);
   return true;
  }

  #announce(){this.#emit('photo-change',{images:this.images});}
  #emit(type,detail){
   this.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true}));
  }
  #renderPhotos(){
   const list=this.querySelector('.photos');
   list.replaceChildren(...this.#images.map((url,index)=>{
    const row=document.createElement('span'),image=document.createElement('img'),button=document.createElement('a');
    row.className='ph attach-thumb';
    image.alt='图片 '+(index+1);
    try{image.src=this.#previewUrl(url);}
    catch(error){
     if(!this.#previewFailures.has(url)){
      this.#previewFailures.add(url);
      const detail={code:'PHOTO_PREVIEW_FAILED',component:photoTag,operation:'preview',index,
       cause:error.name,message:'第 '+(index+1)+' 张图片的预览地址生成失败'};
      console.error('[photo-upload]',detail);
      this.#emit('component-error',detail);
     }
    }
    button.href='#';
    button.className='rm attach-remove';
    button.textContent='×';
    button.setAttribute('aria-label','移除图片 '+(index+1));
    button.onclick=event=>{
     event.preventDefault();
     this.#images.splice(index,1);
     this.#renderPhotos();
     this.#announce();
    };
    row.append(image,button);
    return row;
   }));
  }
  #renderQueue(items){
   const list=this.querySelector('.queue');
   list.replaceChildren(...items.map(item=>{
    const row=document.createElement('div');
    row.className='attach-item '+(item.done?(item.error?'qi bad':'qi ok'):'qi');
    row.dataset.state=item.done?(item.error?'failed':'done'):item.stage==='retry-wait'?'retry':'upload';
    const name=document.createElement('span'),status=document.createElement('span');
    const bar=document.createElement('span'),fill=document.createElement('i');
    name.className='attach-item-name';
    status.className='attach-item-status';
    name.textContent=item.uploadedName||item.file.name||'图片';
    status.textContent=item.done ? item.error||'传输完成' : ({fetching:'获取中','retry-wait':'重试中'})[item.stage]||'传输中';
    bar.className='bar attach-progress';
    fill.style.width=(item.progress??0)+'%';
    bar.append(fill);
    row.append(name,status,bar);
    if(item.done&&item.error&&!this.#reported.has(item)){
     this.#reported.add(item);
     this.#emit('component-error',uploadFailure(item));
    }
    return row;
   }));
  }
 }

 customElements.define(photoTag,PhotoUpload);
}
