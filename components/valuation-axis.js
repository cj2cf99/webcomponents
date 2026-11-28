/* Standard four-scenario valuation axis (<valuation-axis>). Dependency-free and syntax-neutral:
   load it as an ES module import or a classic <script>. Data via the .data property, or as JSON in
   data-axis (plus a compact attribute) when rows are built from HTML strings.
   Extracted from stockcheck/web/valuation-axis.js; retain classic script and module compatibility. */
(()=>{
const displayJst=value=>{if(!value)return '时间未记录';const text=String(value);if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text;if(!/(?:Z|[+-]\d{2}:?\d{2})$/.test(text))return text+'（原始时间，时区未注明）';const date=new Date(text);return Number.isFinite(date.valueOf())?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date)+' JST':text;};

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite = v => typeof v === 'number' && Number.isFinite(v);
const base = `:host{display:block;color:var(--market-text,light-dark(#172b3b,#e6edf5));font:14px/1.5 system-ui,sans-serif;--surface:var(--market-surface,light-dark(#fff,#202936));--line:var(--market-border,light-dark(#dce4ea,#354354));--muted:var(--market-muted,light-dark(#536879,#a6b7c7))}*{box-sizing:border-box}button{font:inherit;cursor:pointer}small,.muted{color:var(--muted);font-size:12px}header{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}h3{font-size:16px;font-weight:500;margin:0}button:focus-visible{outline:3px solid var(--market-focus,#2275c5);outline-offset:2px}.error{color:light-dark(#a3293e,#ffb1bf)}[hidden]{display:none!important}`;
const names={bear:'悲观',base:'基准',bull:'乐观',extreme_bull:'极乐观'};
const COLORS=['#7f9bb8','#508eaf','#4b9c89','#bd9652'];
const TIP_CSS=':host{position:relative}.tip{position:absolute;z-index:5;pointer-events:none;min-width:170px;max-width:260px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);box-shadow:0 4px 14px #0002;font-size:12px;line-height:1.55;white-space:normal}.tip b{display:block;font-weight:600}.tip span{display:block;color:var(--muted)}';
const rowTip=(b,d,nf)=>{const complete=finite(b.lower)&&finite(b.upper)&&finite(b.point);return [names[b.key],complete?`区间 ${nf.format(b.lower)} – ${nf.format(b.upper)}`:finite(b.point)?'区间待补':'待建模',...(finite(b.point)?[`点值 ${nf.format(b.point)}`]:[]),...(finite(b.point)&&finite(d.price)&&b.point>0?[`现价相对点值 ${(d.price/b.point*100-100).toFixed(1)}%`]:[])];};
const priceTip=(d,nf)=>['现价 C',`${nf.format(d.price)} ${d.currency??''}`,...(d.priceAsOf?[`行情 ${displayJst(d.priceAsOf)}`]:[]),...[d.priceNotes??[]].flat()];
const refTip=(r,nf)=>[r.label??'参照区间',`价格 ${nf.format(r.lower)} – ${nf.format(r.upper)}`,...[r.detail??[]].flat()];
class ValuationAxis extends HTMLElement {
  #data=null;#observer;#error;#errorDispatched=false;#assigned=false;
  // compact: short rows with point values in the label column; ranges move to hover titles.
  compact=false;
  // Reference bands (historical PE bands) are opt-in per page: set the reference-bands attribute or
  // this property. Pages that do not opt in (e.g. the heatmap) never draw them. See PE_BAND_AI_SPEC.md.
  referenceBands=false;
  // tall: compact layout with taller rows and thicker bars (stockcheck list); plain compact stays small (heatmap).
  tall=false;
  constructor(){super();this.attachShadow({mode:'open'});}
  connectedCallback(){
    if(this.hasAttribute('compact'))this.compact=true;
    if(this.hasAttribute('reference-bands'))this.referenceBands=true;
    if(this.hasAttribute('tall'))this.tall=true;
    let width=this.clientWidth;
    this.#observer=new ResizeObserver(()=>{
      const next=this.clientWidth;
      if(next===width)return;
      width=next;
      if(this.#data!=null&&!this.#error)this.render();
    });
    this.#observer.observe(this);
    if(this.#data==null&&!this.#assigned&&!this.#error&&this.hasAttribute('data-axis')){
      try{this.#data=JSON.parse(this.dataset.axis);}
      catch{this.#dataError('data-axis','估值数据 JSON 格式无效');return;}
    }
    this.render();
  }
  disconnectedCallback(){this.#observer?.disconnect();}
  set data(value){
    this.#assigned=true;
    this.#data=value;
    this.#error=undefined;
    this.#errorDispatched=false;
    this.render();
  }
  get data(){return this.#data;}
  #dispatchError(){
    if(!this.isConnected||this.#errorDispatched)return;
    this.#errorDispatched=true;
    this.dispatchEvent(new CustomEvent("component-error",{bubbles:true,composed:true,detail:this.#error}));
  }
  #dataError(field,message){
    this.shadowRoot.innerHTML="<style>"+base+"</style><p role=alert class=error></p>";
    this.shadowRoot.querySelector("p").textContent=message;
    this.#error={code:"INVALID_VALUATION_DATA",component:this.localName,operation:"render",field,message,title:this.#data?.title};
    console.error('['+this.localName+']',this.#error);
    this.#dispatchError();
  }
  render(){
    if(this.#error){this.#dispatchError();return;}
    const d=this.#data;if(d!=null&&(typeof d!=='object'||Array.isArray(d))){this.#dataError('data','估值数据须为对象');return;}if(!d){this.shadowRoot.innerHTML=`<style>${base}</style><p class="muted">暂无估值数据</p>`;return;}
    if(d.scenarios!=null&&(typeof d.scenarios!=='object'||Array.isArray(d.scenarios))){
      this.#dataError('scenarios','四情景须为按情景名称索引的对象');return;
    }
    const bands=[];
    for(const key of Object.keys(names)){
      const band=d.scenarios?.[key];
      if(band!=null&&(typeof band!=='object'||Array.isArray(band))){
        this.#dataError('scenarios.'+key,'情景须包含 lower、point、upper 字段，或为空');return;
      }
      const {lower,point,upper}=band??{};
      bands.push({key,lower,point,upper});
    }
    for(const {key,lower,point,upper} of bands){
      const prefix="scenarios."+key;
      for(const [field,value] of [["lower",lower],["point",point],["upper",upper]]){
        if(value!=null&&(!finite(value)||value<0)){this.#dataError(prefix+"."+field,"估值字段 "+prefix+"."+field+" 须为非负有限值");return;}
      }
      if(finite(lower)&&finite(upper)&&lower>upper){this.#dataError(prefix+".upper","估值上界须大于等于下界："+key);return;}
      if(finite(point)&&((finite(lower)&&point<lower)||(finite(upper)&&point>upper))){
        this.#dataError(prefix+".point","估值点值须位于已知边界内："+key);return;
      }
    }
    if(d.price!=null&&(!finite(d.price)||d.price<0)){
      this.#dataError("price","现价须为非负有限值");return;
    }
    const values=bands.flatMap(b=>[b.lower,b.point,b.upper]).concat(d.price).filter(finite);
    if(!values.length){this.shadowRoot.innerHTML=`<style>${base}</style><p class="muted">${esc(d.title)} · 估值与现价待补</p>`;return;}
    // Optional reference bands (e.g. historical PE percentile price bands), drawn behind every row,
    // outermost first. Fail closed: anything not explicitly eligible is not drawn and does not move
    // the axis; the valuation itself never depends on them.
    const refs=this.#eligibleReferences(d);
    values.push(...refs.flatMap(r=>[r.lower,r.upper]));
    let nf;
    try{nf=new Intl.NumberFormat(d.locale??'zh-CN',{maximumFractionDigits:2});}
    catch{this.#dataError('locale','数字格式的语言区域无效');return;}
    if(this.compact)return this.#renderCompact(d,bands,values,refs,nf);
    const width=Math.max(this.clientWidth,280),left=112,right=14,plot=width-left-right,top=42,rowH=44,bottom=top+bands.length*rowH;
    let min=Math.min(...values),max=Math.max(...values);const pad=(max-min||Math.max(max,1))*.07;min=Math.max(0,min-pad);max+=pad;
    const x=v=>left+(v-min)/(max-min)*plot,ink='var(--market-text,light-dark(#172b3b,#e6edf5))';
    const priceLabel=finite(d.price)?`C ${nf.format(d.price)}`:'现价待补',tips=[];
    const hit=(lines,attrs)=>{tips.push(lines);return `<rect data-tip="${tips.length-1}" fill="transparent" ${attrs}/>`;};
    const span=r=>`x="${x(r.lower)}" y="${top}" width="${Math.max(1,x(r.upper)-x(r.lower))}" height="${bottom-top}"`;
    const reference=refs.map((r,i)=>`<rect ${span(r)} fill="#7f77dd" fill-opacity="${i===0&&refs.length>1?.12:.2}"/>${i===0&&r.edgeLabels?`<text class="value" x="${x(r.lower)-4}" y="${top-6}" text-anchor="end">${esc(r.edgeLabels[0])}</text><text class="value" x="${x(r.upper)+4}" y="${top-6}">${esc(r.edgeLabels[1])}</text>`:''}`).join('')
      +refs.map(r=>hit(refTip(r,nf),span(r))).join('');
    const graphic=bands.map((b,i)=>{const y=top+i*rowH+rowH/2,complete=finite(b.lower)&&finite(b.upper)&&finite(b.point),c=COLORS[i];
      const lines=rowTip(b,d,nf);
      return `<line x1="${left}" x2="${width-right}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width=".5"/><text x="0" y="${y+4}">${names[b.key]}</text><text class="value" x="${left-10}" y="${y+4}" text-anchor="end">${finite(b.point)?nf.format(b.point):'待建模'}</text>`
        +(complete?`<rect x="${x(b.lower)}" y="${y-8}" width="${Math.max(1,x(b.upper)-x(b.lower))}" height="16" rx="3" fill="${c}" fill-opacity=".85"/><path d="M${x(b.lower)},${y-11}v22M${x(b.upper)},${y-11}v22" stroke="${c}" stroke-width="1.5"/>`:'')
        +(finite(b.point)?`<circle cx="${x(b.point)}" cy="${y}" r="4.5" fill="${ink}" stroke="var(--surface)" stroke-width="1.5"/>${complete?'':`<text class="value" x="${x(b.point)+9}" y="${y+4}">区间待补</text>`}`:'')
        +hit(lines,`x="0" y="${y-rowH/2}" width="${left-4}" height="${rowH}"`)+(complete?hit(lines,`x="${x(b.lower)-3}" y="${y-12}" width="${x(b.upper)-x(b.lower)+6}" height="24"`):'');}).join('');
    const ticks=[0,.25,.5,.75,1].map(t=>min+(max-min)*t),flip=finite(d.price)&&x(d.price)>width-90;
    const price=finite(d.price)?`<line x1="${x(d.price)}" x2="${x(d.price)}" y1="${top-14}" y2="${bottom}" stroke="${ink}" stroke-dasharray="4 3"/><path d="M${x(d.price)},${top-24}l5,5 -5,5 -5,-5z" fill="${ink}"/><text class="strong" x="${flip?x(d.price)-9:x(d.price)+9}" y="${top-14}" text-anchor="${flip?'end':'start'}">${esc(priceLabel)}</text>`
      +hit(priceTip(d,nf),`x="${x(d.price)-5}" y="${top-26}" width="10" height="${bottom-top+26}"`):'';
    this.shadowRoot.innerHTML=`<style>${base}:host{position:relative}svg{display:block;width:100%;height:auto}text{fill:${ink};font-size:12px}.value{fill:var(--muted);font-size:11px;font-variant-numeric:tabular-nums}.strong{font-weight:600}.caption{display:flex;gap:10px;flex-wrap:wrap;margin-top:5px}${TIP_CSS}</style><header><h3>${esc(d.title??'四情景估值')}</h3><small>${esc(d.method??'方法未标注')} · ${esc(d.currency??'币种未知')} / 股</small></header>
      <svg viewBox="0 0 ${width} ${bottom+30}" role="img" aria-label="${esc(d.title??'估值')}，四情景区间与点值${refs.length?'，含'+refs.map(r=>esc(r.label??'参照区间')).join('、'):''}；${esc(priceLabel)}；每股${esc(d.currency??'未知币种')}">${reference}${graphic}${price}<line x1="${left}" x2="${width-right}" y1="${bottom+6}" y2="${bottom+6}" stroke="var(--line)"/>${ticks.map((v,i)=>`<text class="value" x="${x(v)}" y="${bottom+22}" text-anchor="${i===0?'start':i===4?'end':'middle'}">${nf.format(Math.round(v))}</text>`).join('')}</svg>
      <div class="tip" hidden></div>
      <div class="caption"><small>估值版本 ${esc(d.version??'未知')} · ${esc(displayJst(d.valuationAsOf))}</small><small>行情 ${esc(displayJst(d.priceAsOf))}</small>${refs.length&&d.referenceBands.note?`<small>${esc(d.referenceBands.note)}</small>`:''}</div>${d.status?`<small>${esc(d.status)}</small>`:''}`;
    this.#wireTips(tips);
  }
  // Hover tooltip shared by both layouts; hit targets carry data-tip indexes into `tips`.
  #wireTips(tips){
    const tip=this.shadowRoot.querySelector('.tip'),svg=this.shadowRoot.querySelector('svg');
    svg.addEventListener('pointermove',e=>{const i=e.target?.dataset?.tip;if(i==null){tip.hidden=true;return;}const [head,...rest]=tips[i];tip.innerHTML=`<b>${esc(head)}</b>`+rest.map(t=>`<span>${esc(t)}</span>`).join('');tip.hidden=false;const box=this.getBoundingClientRect(),limit=Math.min(box.width,innerWidth-box.left-8);let lx=e.clientX-box.left+14;if(lx+tip.offsetWidth>limit)lx=e.clientX-box.left-tip.offsetWidth-10;tip.style.left=Math.max(0,lx)+'px';let ty=e.clientY-box.top+14;if(ty+tip.offsetHeight>box.height)ty=Math.max(0,e.clientY-box.top-tip.offsetHeight-10);tip.style.top=ty+'px';});
    svg.addEventListener('pointerleave',()=>{tip.hidden=true;});
  }
  // Gate 1: the page opted in. Gate 2: the producer marked the set eligible. Gate 3: same currency as
  // the valuation and computed within maxAgeDays (default 14) of the quote; both dates must parse.
  #eligibleReferences(d){
    const set=d.referenceBands;
    if(!this.referenceBands||!set||set.eligible!==true||!Array.isArray(set.bands)||set.currency!==d.currency)return [];
    // Fixed index PE reference shares the valuation earnings anchor; quote time may be unknown.
    const asOf=Date.parse(set.asOf),quoted=Date.parse(set.basis==='valuation_anchor'&&d.currency==='POINTS'?d.valuationAsOf:d.priceAsOf);
    if(!Number.isFinite(asOf)||!Number.isFinite(quoted)||Math.abs(asOf-quoted)>(set.maxAgeDays??14)*864e5)return [];
    return set.bands.filter(r=>finite(r?.lower)&&finite(r?.upper)&&r.lower>=0&&r.lower<=r.upper);
  }
  #renderCompact(d,bands,values,refs,nf){
    const tall=this.tall,rowH=tall?32:20,bar=tall?12:5,dot=tall?4:3,font=tall?12:11,left=tall?104:96;
    const width=Math.max(this.clientWidth,200),right=8,plot=width-left-right,top=tall?20:16,axisY=top+bands.length*rowH+2;
    let min=Math.min(...values),max=Math.max(...values);const pad=(max-min||Math.max(max,1))*.07;min=Math.max(0,min-pad);max+=pad;
    const x=v=>left+(v-min)/(max-min)*plot,ink='var(--market-text,light-dark(#172b3b,#e6edf5))';
    const priceLabel=finite(d.price)?`C ${nf.format(d.price)}`:'现价待补',tips=[];
    const hit=(lines,attrs)=>{tips.push(lines);return `<rect data-tip="${tips.length-1}" fill="transparent" ${attrs}/>`;};
    const span=r=>`x="${x(r.lower)}" y="${top}" width="${Math.max(1,x(r.upper)-x(r.lower))}" height="${bands.length*rowH}"`;
    const reference=refs.map((r,i)=>`<rect ${span(r)} fill="#7f77dd" fill-opacity="${i===0&&refs.length>1?.12:.2}"/>`).join('')+refs.map(r=>hit(refTip(r,nf),span(r))).join('');
    const graphic=bands.map((b,i)=>{const y=top+i*rowH+rowH/2,complete=finite(b.lower)&&finite(b.upper)&&finite(b.point),c=COLORS[i],lines=rowTip(b,d,nf);
      return `${tall?`<line x1="${left}" x2="${width-right}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width=".5"/>`:''}<text x="0" y="${y+4}">${names[b.key]}</text><text class="value" x="${left-8}" y="${y+4}" text-anchor="end">${finite(b.point)?nf.format(b.point):'—'}</text>`
        +(complete?(tall?`<rect x="${x(b.lower)}" y="${y-bar/2}" width="${Math.max(1,x(b.upper)-x(b.lower))}" height="${bar}" rx="2" fill="${c}" fill-opacity=".85"/><path d="M${x(b.lower)},${y-bar/2-2}v${bar+4}M${x(b.upper)},${y-bar/2-2}v${bar+4}" stroke="${c}" stroke-width="1.5"/>`:`<line x1="${x(b.lower)}" x2="${x(b.upper)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="${bar}"/>`):'')
        +(finite(b.point)?`<circle cx="${x(b.point)}" cy="${y}" r="${dot}" fill="${ink}"${tall?' stroke="var(--surface)" stroke-width="1.2"':''}/>`:'')
        +hit(lines,`x="0" y="${y-rowH/2}" width="${left-2}" height="${rowH}"`)+(complete?hit(lines,`x="${x(b.lower)-3}" y="${y-bar/2-4}" width="${x(b.upper)-x(b.lower)+6}" height="${bar+8}"`):'');}).join('');
    const price=finite(d.price)?`<line x1="${x(d.price)}" x2="${x(d.price)}" y1="${top-2}" y2="${axisY}" stroke="${ink}" stroke-dasharray="3 3"/>`+hit(priceTip(d,nf),`x="${x(d.price)-5}" y="${top-14}" width="10" height="${axisY-top+14}"`):'';
    this.shadowRoot.innerHTML=`<style>${base}svg{display:block;width:100%;height:auto}text{fill:${ink};font-size:${font}px}.value{fill:var(--muted);font-variant-numeric:tabular-nums}small{display:block;line-height:1.45;white-space:normal;overflow-wrap:anywhere}${TIP_CSS}</style>
      <svg viewBox="0 0 ${width} ${axisY+14}" role="img" aria-label="${esc(d.title??'估值')}，四情景区间与点值${refs.length?'，含'+refs.map(r=>esc(r.label??'参照区间')).join('、'):''}；${esc(priceLabel)}；每股${esc(d.currency??'未知币种')}">${reference}${graphic}${price}<line x1="${left}" x2="${width-right}" y1="${axisY}" y2="${axisY}" stroke="var(--line)"/><text class="value" x="${left}" y="${axisY+12}">${nf.format(min)}</text><text class="value" x="${width-right}" y="${axisY+12}" text-anchor="end">${nf.format(max)}</text><text x="${Math.max(left,Math.min(width-right,x(d.price??min)))}" y="${top-5}" text-anchor="${finite(d.price)&&x(d.price)>width-70?'end':'start'}">${esc(priceLabel)}</text></svg>
      <div class="tip" hidden></div>
      ${tall?'':`<small title="估值版本 ${esc(d.version??'未知')} · 行情 ${esc(displayJst(d.priceAsOf))}${d.status?' · '+esc(d.status):''}">${esc(d.method??'方法未标注')} · ${esc(d.currency??'币种未知')}/股 · 估值 ${esc(displayJst(d.valuationAsOf))}${d.status?' · '+esc(d.status):''}</small>`}`;
    this.#wireTips(tips);
  }
}
if(!customElements.get('valuation-axis'))customElements.define('valuation-axis',ValuationAxis);
})();
