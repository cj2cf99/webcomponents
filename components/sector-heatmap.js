/* Dependency-free ES module. Data in; selection events out; no fetching or valuation calculation. */
/* Pure tooltip placement (no DOM). (x,y) is the pointer in viewport px, (w,h) the tooltip size, and (ox,oy) where
   left:0/top:0 really lands in the viewport: non-zero when an ancestor with transform/filter/backdrop-filter becomes the
   containing block of position:fixed, which is what used to push the tooltip far from the pointer. */
function tooltipPosition({ x, y, w, h, ox = 0, oy = 0, vw, vh, margin = 8, gap = 12 }) {
  let left = x + gap, top = y + gap;
  if (left + w > vw - margin) left = x - w - gap;
  if (top + h > vh - margin) top = y - h - gap;
  left = Math.max(margin, Math.min(left, vw - w - margin));
  top = Math.max(margin, Math.min(top, vh - h - margin));
  return { left: left - ox, top: top - oy };
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite = v => typeof v === 'number' && Number.isFinite(v);
export const PERIOD_THRESHOLDS = Object.freeze({daily:Object.freeze([1,2,3,5]),weekly:Object.freeze([2,4,6,10]),monthly:Object.freeze([3,6,9,15])});
export function returnColor(value, period='daily', status='valid') {
  if (!Object.hasOwn(PERIOD_THRESHOLDS,period)) throw new TypeError('未知涨跌周期：'+period);
  if (status==='missing'||!finite(value)) return {fill:'#e0e4e9',ink:'#283342',label:'N/A'};
  if (value===0) return {fill:'#d9dfe4',ink:'#283342',label:'0.00%'};
  const level=PERIOD_THRESHOLDS[period].filter(t=>Math.abs(value)>=t).length;
  return {fill:(value>0?['#d0eddd','#97d2b3','#55b580','#218d55','#11663b']:['#f5d7db','#eaa1ac','#db6878','#b93249','#85172c'])[level],ink:level>=3?'#fff':'#172b28',label:`${value>0?'+':''}${value.toFixed(2)}%`};
}
const base = `:host{display:block;color:var(--market-text,light-dark(#172b3b,#e6edf5));font:14px/1.5 system-ui,sans-serif;--surface:var(--market-surface,light-dark(#fff,#202936));--line:var(--market-border,light-dark(#dce4ea,#354354));--muted:var(--market-muted,light-dark(#536879,#a6b7c7))}*{box-sizing:border-box}button{font:inherit;cursor:pointer}small,.muted{color:var(--muted);font-size:12px}header{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}h3{font-size:16px;font-weight:500;margin:0}button:focus-visible{outline:3px solid var(--market-focus,#2275c5);outline-offset:2px}.error{color:light-dark(#a3293e,#ffb1bf)}[hidden]{display:none!important}`;
function partition(items,x,y,w,h,out=[]) {
  if(items.length===1){out.push({...items[0],x,y,w,h});return out;}
  const total=items.reduce((s,d)=>s+d.weight,0);let sum=0,k=0;
  while(k<items.length-1&&sum<total/2)sum+=items[k++].weight;
  const f=sum/total;
  if(w>=h){partition(items.slice(0,k),x,y,w*f,h,out);partition(items.slice(k),x+w*f,y,w*(1-f),h,out);}
  else{partition(items.slice(0,k),x,y,w,h*f,out);partition(items.slice(k),x,y+h*f,w,h*(1-f),out);}
  return out;
}
export class SectorHeatmap extends HTMLElement {
  #data=null;#selected=null;#observer;#size='';#tooltipEvents;
  constructor(){super();this.attachShadow({mode:'open'});}
  connectedCallback(){this.#observer=new ResizeObserver(entries=>{const box=entries[0].contentRect,key=Math.round(box.width)+':'+matchMedia('(pointer:coarse)').matches;if(key!==this.#size){this.#size=key;this.render();}});this.#observer.observe(this);this.render();}
  disconnectedCallback(){this.#observer?.disconnect();this.#tooltipEvents?.abort();}
  configure(value) {
    const invalid=(field,message)=>{const detail={code:'INVALID_HEATMAP_DATA',component:'sector-heatmap',operation:'configure',field,period:value?.period??'daily',market:value?.market};console.error('[sector-heatmap]',{...detail,message});return Object.assign(new Error(message),detail);};
    if(value!=null){
      if(!Array.isArray(value.sectors))throw invalid("sectors","sectors 必须是数组");
      if(!Object.hasOwn(PERIOD_THRESHOLDS,value.period??"daily"))throw invalid("period","周期须为 daily、weekly 或 monthly");
      if(value.height!=null&&(!finite(value.height)||value.height<=0))throw invalid("height","高度须为正数像素值");
      if(value.periodOptions!=null&&(!Array.isArray(value.periodOptions)||value.periodOptions.some(o=>typeof o?.value!=="string"||typeof o?.label!=="string")))throw invalid("periodOptions","期间选项须包含文本 value 和 label");
      const ids=new Set();
      value.sectors.forEach((row,i)=>{
        const field="sectors["+i+"]";
        if(typeof row?.id!=="string"||!row.id.trim()||ids.has(row.id))throw invalid(field+".id","行业编号须非空且唯一");
        if(typeof row.name!=="string"||!row.name.trim())throw invalid(field+".name","行业名称须为非空文本");
        for(const key of ["weight","returnPct"])if(row[key]!=null&&!finite(row[key]))throw invalid(field+"."+key,"须为有限数值或空值");
        ids.add(row.id);
      });
    }
    this.#data=value??null;
    if(!value?.sectors?.some(r=>r.id===this.#selected))this.#selected=null;
    this.render();
  }
  set data(value){
    try{this.configure(value);}catch(error){
      const {code,component,operation,field,message,period,market}=error;
      this.dispatchEvent(new CustomEvent("component-error",{bubbles:true,composed:true,detail:{code,component,operation,field,message,period,market}}));
    }
  }
  get data(){return this.#data;}
  set selectedId(value){this.#selected=value;this.render();}get selectedId(){return this.#selected;}
  render(){
    this.#tooltipEvents?.abort();
    const d=this.#data;if(!d?.sectors.length){this.shadowRoot.innerHTML=`<style>${base}</style><p class="muted">暂无行业数据</p>`;return;}
    const rows=d.sectors,period=d.period??'daily';
    const width=Math.max(this.clientWidth,240),touch=width<=420||matchMedia('(pointer:coarse)').matches,list=d.listMode===true;
    const height=touch?Math.max(d.height??0,rows.length>20?420:340):(d.height??260);
    const weighted=rows.filter(r=>finite(r.weight)&&r.weight>0),unweighted=rows.filter(r=>!finite(r.weight)||r.weight<=0),layout=weighted.length?partition(weighted,0,0,width,height):[];
    const valid=rows.filter(r=>finite(r.returnPct)&&r.status!=='missing');
    const tile=(r,rect)=>{
      const color=returnColor(r.returnPct,period,r.status),compact=rect&&(rect.w<80||rect.h<48),tiny=rect&&(rect.w<22||rect.h<20),valueFits=rect&&rect.w>=48&&rect.h>=38;
      const number=String(rows.findIndex(a=>a.id===r.id)+1).padStart(2,'0'),css=rect?`left:${rect.x/width*100}%;top:${rect.y/height*100}%;width:${rect.w/width*100}%;height:${rect.h/height*100}%;`:'';
      const warning=r.status&&r.status!=='valid'&&r.status!=='missing';
      return `<button type="button" data-id="${esc(r.id)}" aria-pressed="${r.id===this.#selected}" aria-label="${esc(number+' '+r.name)} ${color.label}${warning?' · '+esc(r.status):''}，${touch?'选择查看数值':'查看板块详情'}" class="tile ${compact?'compact':''} ${tiny?'tiny':''} ${valueFits?'has-value':''}" style="${css}background:${color.fill};color:${color.ink}"><span class="short">${esc(compact?number:r.name)}</span><span class="full">${esc(r.name)}</span><strong>${color.label}</strong>${warning?'<span class="flag" aria-hidden="true">!</span>':''}</button>`;
    };
    this.shadowRoot.innerHTML=`<style>${base}
      .map{position:relative;height:${height}px;background:var(--surface);touch-action:pan-y pinch-zoom}.map .tile{-webkit-tap-highlight-color:transparent;position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;border:${touch?'1':'2'}px solid var(--surface);border-radius:4px;padding:2px;overflow:hidden;line-height:1.25}.map .short{font-size:13px;overflow-wrap:anywhere}.map strong{font-weight:500;font-size:14px}.full{display:none}.compact strong{display:none}.compact.has-value strong{display:block;font-size:12px}.tiny .short,.tiny strong,.compact .flag{display:none}.tile[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--market-text,light-dark(#172b3b,#e6edf5))}.flag{position:absolute;right:4px;top:1px}.detail{min-height:40px;padding:8px 0;overflow-wrap:anywhere}.legend{display:flex;flex-wrap:wrap;gap:8px;font-size:11px;color:var(--muted)}.missing{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.missing button{border:1px solid var(--line);background:var(--surface);color:inherit;padding:7px}.rows{display:grid;gap:4px}.rows .tile{display:flex;justify-content:space-between;gap:8px;align-items:center;min-height:44px;padding:9px 12px;border:0;border-radius:4px}.rows .short{display:none}.rows .full{display:block}.rows strong{font-weight:500}.touch-controls{display:grid;gap:8px;margin-top:10px}.touch-controls label{font-size:12px;color:var(--muted)}select,.quick-date{display:block;width:100%;max-width:100%;min-height:44px;background:var(--surface);color:inherit;border:1px solid var(--line);border-radius:6px;font:inherit;padding:7px}.open-sector{min-height:44px;padding:9px 12px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:inherit;text-align:left}.open-sector:disabled{opacity:.6;cursor:default}.sector-tooltip{position:fixed;left:0;top:0;width:max-content;z-index:1000;pointer-events:none;max-width:min(310px,calc(100vw - 16px));padding:10px 13px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--market-text,light-dark(#172b3b,#e6edf5));box-shadow:0 4px 18px #0002;font-size:13px;line-height:1.6;overflow-wrap:anywhere}.sector-tooltip strong{display:block;font-size:14px}.sector-tooltip span{display:block}.touch-help{font-size:12px;color:var(--muted);margin:0}.date-nav{display:flex;justify-content:space-between;gap:8px;margin:6px 0}.date-nav button{min-height:32px;padding:4px 9px;background:var(--surface);color:inherit;border:1px solid var(--line);border-radius:5px;font-size:12px}.date-nav button:disabled{opacity:.4;cursor:default}@media(pointer:coarse){.date-nav button{min-height:44px}}
      </style><header><h3>${esc(d.title??'行业热力图')}</h3><small title="所选期间有涨跌幅的行业数 / 全部行业数；不代表历史天数或来源认证。缺少前收盘价时涨跌幅显示 N/A。">涨跌数据 ${valid.length}/${rows.length} 行业</small></header>${d.periodOptions?.length>1?`<label>${period==='daily'?'交易日期':'统计期间'}<select class="period-picker" aria-label="${esc(d.title??'行业')}${period==='daily'?'交易日期':'统计期间'}">${d.periodOptions.map(o=>`<option value="${esc(o.value)}" ${o.value===d.selectedPeriod?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label><label>快速跳转日期<input class="quick-date" type="date" value="${esc(d.selectedDate??'')}" aria-label="${esc(d.title)}快速选择日期"></label>${`<div class="date-nav"><button class="date-prev" type="button" ${d.periodOptions.findIndex(o=>o.value===d.selectedPeriod)>=d.periodOptions.length-1?'disabled':''}>← 前一${period==='daily'?'交易日':period==='weekly'?'周':'月'}</button><button class="date-next" type="button" ${d.periodOptions.findIndex(o=>o.value===d.selectedPeriod)<=0?'disabled':''}>后一${period==='daily'?'交易日':period==='weekly'?'周':'月'} →</button></div>`}`:''}${d.coverageLabel?`<p class="muted">${esc(d.coverageLabel)}</p>`:''}<small>${esc(d.periodLabel??'')} ${esc(d.asOf??'日期未知')}</small>
      <div class="${list?'rows':'map'}" aria-label="${esc(d.title??'行业')}，面积见图例">${list?rows.map(r=>tile(r)).join(''):layout.map(r=>tile(r,r)).join('')}</div>
      ${!list&&unweighted.length?`<div class="missing">${unweighted.map(r=>`<button type="button" data-id="${esc(r.id)}">${esc(r.name)} · 市值缺失 · ${returnColor(r.returnPct,period,r.status).label}</button>`).join('')}</div>`:''}
      ${touch?`<div class="touch-controls"><p class="touch-help">点色块查看数值；小块可用下方定位，再打开板块。</p><label>定位行业<select aria-label="${esc(d.title??'行业')}定位行业"><option value="">选择行业</option>${rows.map((r,i)=>`<option value="${esc(r.id)}" ${r.id===this.#selected?'selected':''}>${String(i+1).padStart(2,'0')} · ${esc(r.name)} · ${returnColor(r.returnPct,period,r.status).label}</option>`).join('')}</select></label></div>`:''}
      <div class="detail muted" aria-live="polite">${this.#selected?esc(this.#summary(rows.find(r=>r.id===this.#selected))):'选择行业查看名称、回报与数据状态'}</div>
      ${touch?`<button class="open-sector" type="button" ${this.#selected?'':'disabled'}>查看板块历史与监察对象 →</button>`:''}
      <div id="sector-tooltip" class="sector-tooltip" role="tooltip" hidden></div><div class="legend"><span>绿涨 / 红跌 · 0灰色 / 缺失N/A</span><span>分档 ${PERIOD_THRESHOLDS[period].join(' / ')}%</span><span>面积 ${esc(d.weightLabel??'市值权重')} · ${esc(d.weightAsOf??'权重日期未知')}</span></div>`;
    const tooltip=this.shadowRoot.querySelector('#sector-tooltip');let tooltipButton=null,dismissedButton=null;
    const hideTooltip=()=>{tooltip.hidden=true;tooltipButton?.removeAttribute('aria-describedby');tooltipButton=null;};
    // Measure at the origin first: its on-screen offset exposes any ancestor that re-bases position:fixed, and width:max-content
    // keeps the box from shrinking as it nears the right edge.
    const placeTooltip=(x,y)=>{tooltip.style.left='0px';tooltip.style.top='0px';const rect=tooltip.getBoundingClientRect(),p=tooltipPosition({x,y,w:rect.width,h:rect.height,ox:rect.left,oy:rect.top,vw:document.documentElement.clientWidth,vh:innerHeight});tooltip.style.left=p.left+'px';tooltip.style.top=p.top+'px';};
    const showTooltip=(button,x,y)=>{const r=rows.find(r=>r.id===button.dataset.id);if(!r)return;tooltipButton?.removeAttribute('aria-describedby');tooltipButton=button;tooltip.innerHTML=`<strong>板块：${esc(r.name)}</strong><span>时间范围：${esc(d.rangeLabel??d.asOf??'日期未核实')}</span><span>涨跌幅：${returnColor(r.returnPct,period,r.status).label}</span>`;tooltip.hidden=false;button.setAttribute('aria-describedby','sector-tooltip');placeTooltip(x,y);};
    this.shadowRoot.querySelectorAll('[data-id]').forEach(b=>{
      b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){dismissedButton=null;showTooltip(b,e.clientX,e.clientY);}});
      b.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&dismissedButton!==b){if(tooltip.hidden||tooltipButton!==b)showTooltip(b,e.clientX,e.clientY);else placeTooltip(e.clientX,e.clientY);}});
      b.addEventListener('pointerleave',()=>{dismissedButton=null;hideTooltip();});
      b.addEventListener('focus',()=>{const rect=b.getBoundingClientRect();showTooltip(b,rect.left+rect.width/2,rect.top+rect.height/2);});
      b.addEventListener('blur',hideTooltip);b.addEventListener('keydown',e=>{if(e.key==='Escape'){dismissedButton=b;hideTooltip();}});
      b.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hideTooltip();});
    });
    this.#tooltipEvents=new AbortController();window.addEventListener('scroll',hideTooltip,{capture:true,passive:true,signal:this.#tooltipEvents.signal});
    const select=id=>{
      hideTooltip();
      this.#selected=id||null;
      this.shadowRoot.querySelectorAll('[data-id]').forEach(a=>a.setAttribute('aria-pressed',a.dataset.id===this.#selected));
      this.shadowRoot.querySelector('.detail').textContent=this.#selected?this.#summary(rows.find(r=>r.id===this.#selected)):'选择行业查看名称、回报与数据状态';
      const picker=this.shadowRoot.querySelector('.touch-controls select');if(picker)picker.value=this.#selected??'';
      const open=this.shadowRoot.querySelector('.open-sector');if(open)open.disabled=!this.#selected;
    };
    const open=()=>{const sector=rows.find(r=>r.id===this.#selected);if(sector)this.dispatchEvent(new CustomEvent('sector-select',{detail:{id:sector.id,sector,market:d.market,period},bubbles:true,composed:true}));};
    // 有详情按钮的触屏布局先选中，其他布局与键鼠点击直接打开详情。
    this.shadowRoot.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',e=>{select(b.dataset.id);if(!touch||e.pointerType!=='touch')open();}));
    this.shadowRoot.querySelector('.touch-controls select')?.addEventListener('change',e=>select(e.target.value));
    const moveDate=step=>{const i=d.periodOptions.findIndex(o=>o.value===d.selectedPeriod),next=d.periodOptions[i+step];if(next)this.dispatchEvent(new CustomEvent('period-select',{detail:{period,value:next.value},bubbles:true,composed:true}));};
    if(d.periodOptions?.length>1){this.shadowRoot.querySelector('.date-prev')?.addEventListener('click',()=>moveDate(1));this.shadowRoot.querySelector('.date-next')?.addEventListener('click',()=>moveDate(-1));}
    this.shadowRoot.querySelector('.quick-date')?.addEventListener('change',e=>{if(e.target.value)this.dispatchEvent(new CustomEvent('period-select',{detail:{period,date:e.target.value},bubbles:true,composed:true}));});
    this.shadowRoot.querySelector('.period-picker')?.addEventListener('change',e=>this.dispatchEvent(new CustomEvent('period-select',{detail:{period,value:e.target.value},bubbles:true,composed:true})));
    this.shadowRoot.querySelector('.open-sector')?.addEventListener('click',open);
  }
  #summary(r){const area=finite(r?.weight)&&r.weight>0?`市值占比 ${r.weight.toFixed(2)}%`:'无可用市值权重';return r?`${r.name} · ${this.#data.rangeLabel??this.#data.asOf??'日期未核实'} · ${returnColor(r.returnPct,this.#data.period??'daily',r.status).label} · ${area} · ${{valid:'有效',missing:'缺失',stale:'陈旧',timestamp_unverified:'时效未核实',conflict:'冲突'}[r.status]??r.status??'未知'}${r.missingReason?' · '+r.missingReason:''}`:'所选行业已不在当前快照中';}
}

if(!customElements.get('sector-heatmap'))customElements.define('sector-heatmap',SectorHeatmap);
