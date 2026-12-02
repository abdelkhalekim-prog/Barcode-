import {$,PAGE,F,VAT} from './state.js';
import {searchAsync} from './data.js';
import {addMissing,setFilter} from './interactions.js';
import {openItem} from './sheet.js';
import {toast} from './misc.js';

/* ---------- render ---------- */
export function esc(s){return (s??'').toString().replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export function imgUrl(p,size){if(p&&p.startsWith('http')){const [f,t]=p.split('|');return t||f;}return p?IMGBASE+p+`?width=${size}&height=${size}&canvas=${size},${size}&optimize=high&bg-color=255,255,255&fit=bounds`:'';}
export function fmt(v){const n=parseFloat(v);if(!(n>0))return'';return (Math.round(n*100)/100).toString();}
export function priceInfo(it){
  const store=fmt(it[F.price]),on=fmt(it[F.op]),disc=fmt(it[F.dp]);
  // vat: 1 = 15% applies (not a medicine), 0 = medicine (no VAT), '' = unknown
  const vat=it[F.vat];
  if(store){
    if(vat===1)return{v:fmt(store*VAT),pre:store,src:'s',vat,on,disc};
    return{v:store,pre:store,src:'s',vat,on,disc};
  }
  if(on)return{v:on,src:'o',vat,on,disc};
  return{v:'',src:'',vat,on,disc};
}
export function pct(pi){return Math.round((1-pi.disc/pi.on)*100);}
export function offTag(pi){return pi.disc&&pi.on?`<span class="tag off">خصم ${pct(pi)}%</span>`:'';}
export function row(l,v,old){return `<div class="pbox" style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center"><div class="l">${l}</div><div class="v" style="font-size:17px">${v} <small>ر.س</small>${old?`<s>${old}</s>`:''}</div></div>`;}
export function pmTag(p){return p?`<span class="pmi${p===3?' top':''}"><svg class="i"><use href="#i-star"/></svg></span>`:'';}
export function tagHTML(t){return t==='e'?'<span class="tag e"><svg class="i"><use href="#i-bolt"/></svg>إكسبريس</span>':t==='g'?'<span class="tag g"><svg class="i"><use href="#i-globe"/></svg>جلوبال</span>':'';}
export function card(idx){
  const it=ITEMS[idx],pi=priceInfo(it),on=fav.has(it[0]);
  const d=document.createElement('div');d.className='card'+(it[F.pm]===3?' pm3':it[F.pm]?' pm':'');d.dataset.idx=idx;
  const im=it[F.img];
  d.innerHTML=`<div class="thumb${im?'':' none'}">${im?`<img loading="lazy" decoding="async" alt="" src="${imgUrl(im,160)}" onload="this.classList.add('ok')" onerror="this.parentNode.classList.add('none');this.replaceWith(document.querySelector('#tplbox').content.cloneNode(true))">`:'<svg class="i"><use href="#i-box"/></svg>'}</div>
  <div class="info">
    <div class="nm">${hl(it[2]||it[1])}</div>
    ${it[1]&&it[1]!==it[2]?`<div class="en">${hl(it[1])}</div>`:''}
    <div class="row">
      ${pi.v?`<span class="price">${pi.v}<small>ر.س</small></span>`:'<span class="price na">—</span>'}
      ${offTag(pi)}${pmTag(it[F.pm])}${tagHTML(it[F.type])}
      <span class="code">${esc(it[0])}</span>
    </div>
  </div>
  <button class="star${on?' on':''}" data-star="${it[0]}" aria-label="مفضلة"><svg class="i"><use href="#i-heart"/></svg></button>`;
  return d;
}
export function hl(s){
  let e=esc(s);if(!HLT.length)return e;
  // highlight raw query tokens in display text (case-insensitive, latin/digits only + arabic exact)
  for(const t of HLT){if(t.length<2)continue;
    const re=new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');e=e.replace(re,'<mark>$1</mark>');}
  return e;
}
export function applyType(list){
  if(filter==='express')return list.filter(i=>ITEMS[i][F.type]==='e');
  if(filter==='global')return list.filter(i=>ITEMS[i][F.type]==='g');
  if(filter==='pm')return list.filter(i=>ITEMS[i][F.pm]);
  return list;
}
export function hint(icon,title,sub){return `<div class="hint"><div class="ic"><svg class="i"><use href="#i-${icon}"/></svg></div><b>${title}</b><br>${sub}</div>`;}
export function startScreen(){
  return `<div class="hint"><div class="ic"><svg class="i"><use href="#i-search"/></svg></div>
  اكتب الاسم أو الكود أو امسح الباركود
  <div class="ver">${BUILT?'تحديث الأسعار: '+BUILT:''}</div></div>`;
}
let RSEQ=0;
export async function render(){
  // the search runs in the worker; a newer render (the user kept typing) makes this one stop
  const my=++RSEQ;
  {const q=$('#q').value.trim();
   if(q&&filter!=='missing'&&filter!=='fav'&&filter!=='recent'&&q!==lastQ){const r=await searchAsync(q);if(my!==RSEQ)return;lastRes=r;lastQ=q;}}
  const main=$('#main');main.innerHTML='';shown=0;
  $('#exportMissing').style.display=filter==='missing'&&missing.length?'inline-flex':'none';
  const q=$('#q').value.trim();
  if(filter==='missing'){
    if(!missing.length){main.innerHTML=hint('inbox','القائمة فاضية','');return;}
    main.insertAdjacentHTML('beforeend',`<div class="count"><span><b>${missing.length}</b> صنف مش موجود</span></div>`);
    missing.slice().reverse().forEach(m=>{main.insertAdjacentHTML('beforeend',`<div class="card" style="cursor:default"><div class="info">
      <div class="nm" style="direction:ltr;text-align:right">${esc(m.q)}</div><div class="en">${new Date(m.t).toLocaleString('ar-EG')}</div>
      <div class="row"><button class="btn ghost" style="padding:7px 12px;font-size:13px" data-copy="${esc(m.q)}">نسخ</button>
      <button class="btn ghost" style="padding:7px 12px;font-size:13px;color:var(--danger)" data-del="${esc(m.q)}">حذف</button></div></div></div>`);});
    return;
  }
  let list;
  if(filter==='fav'){list=[...fav].map(c=>codeIndex.get(c)).filter(x=>x!=null);
    if(!list.length){main.innerHTML=hint('heart','مفيش مفضلة','');return;}}
  else if(filter==='recent'){list=recent.map(c=>codeIndex.get(c)).filter(x=>x!=null);
    if(!list.length){main.innerHTML=hint('clock','مفيش أصناف','');return;}}
  else{
    if(!q&&filter==='pm'){
      list=[];for(let i=0;i<ITEMS.length;i++)if(ITEMS[i][12])list.push(i);
      list.sort((a,b)=>ITEMS[b][12]-ITEMS[a][12]||HAYLEN[a]-HAYLEN[b]);
    }else if(!q){const H={express:['bolt',`${nExp.toLocaleString('ar-EG')} صنف إكسبريس`],global:['globe',`${nGlob.toLocaleString('ar-EG')} صنف جلوبال`]};
      main.innerHTML=filter==='all'?startScreen():hint(H[filter][0],H[filter][1],'');return;}
    else{
    // (results were fetched from the worker at the top of render)
    list=applyType(lastRes);
    if(!list.length){
      const isNum=/^\d{6,}$/.test(q);
      main.innerHTML=`<div class="notfound"><svg class="i" style="width:40px;height:40px;color:var(--mut2)"><use href="#i-inbox"/></svg>
        <h3>${lastRes.length?'مفيش نتايج من النوع ده':'الصنف مش موجود'}</h3><p>${esc(q)}</p>
        ${lastRes.length?'<button class="btn ghost" id="toAll">اعرض كل الأنواع</button>':`<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn" id="recMiss">سجّله</button>
        ${isNum?`<a class="btn ghost" target="_blank" rel="noopener" href="https://www.nahdionline.com/ar-sa/x/pdp/${encodeURIComponent(q)}"><svg class="i"><use href="#i-ext"/></svg>النهدي أونلاين</a>`:''}</div>`}</div>`;
      const r=$('#recMiss');if(r)r.onclick=()=>{addMissing(q);toast('اتسجّل في «مش موجود»');};
      const a=$('#toAll');if(a)a.onclick=()=>setFilter('all');
      return;
    }
    }
  }
  main.insertAdjacentHTML('beforeend',`<div class="count"><span><b>${list.length.toLocaleString('ar-EG')}</b> نتيجة</span><span></span></div>`);
  const box=document.createElement('div');main.appendChild(box);
  const more=()=>{const f=document.createDocumentFragment();const end=Math.min(list.length,shown+PAGE);
    for(;shown<end;shown++)f.appendChild(card(list[shown]));box.appendChild(f);
    const old=$('#moreBtn');if(old)old.remove();
    if(shown<list.length){const b=document.createElement('button');b.className='btn ghost more';b.id='moreBtn';b.textContent='عرض المزيد ('+(list.length-shown).toLocaleString('ar-EG')+')';b.onclick=more;main.appendChild(b);io.observe(b);}};
  more();
  if(list.length===1&&/^\d{6,}$/.test(q)&&filter==='all'&&openOnSingle){openOnSingle=false;openItem(list[0]);}
}
export const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);e.target.click();}},{rootMargin:'400px'});
