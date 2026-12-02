import {$,PAGE,F,VAT} from './state.js';
import {searchAsync} from './data.js';
import {addMissing,setFilter} from './interactions.js';
import {openItem} from './sheet.js';
import {toast} from './misc.js';
import {t,num,names,isAr} from './i18n.js';

/* ---------- render ---------- */
export function esc(s){return (s??'').toString().replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export function imgUrl(p,size){if(p&&p.startsWith('http')){const [f,tb]=p.split('|');return tb||f;}return p?IMGBASE+p+`?width=${size}&height=${size}&canvas=${size},${size}&optimize=high&bg-color=255,255,255&fit=bounds`:'';}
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
const ico=(n,c,title)=>`<i class="${c}" title="${esc(title)}"><svg class="i"><use href="#i-${n}"/></svg></i>`;
/** small indicators: Express / Global, Smart List, Product Mix (level 3 = priority) */
export function indicators(it){
  let h='';
  if(it[F.type]==='e')h+=ico('bolt','e',t('b_express'));else if(it[F.type]==='g')h+=ico('globe','g',t('b_global'));
  if(it[F.sl])h+=ico('spark','sl',t('b_sl'));
  if(it[F.pm])h+=ico('link','pm'+(it[F.pm]===3?' pm3':''),t('b_pm')+(it[F.pm]===3?' · '+t('b_pm3'):''));
  return h?`<span class="ind">${h}</span>`:'';
}
export function badges(it){
  let h='';
  if(it[F.type]==='e')h+=`<span class="badge e"><svg class="i"><use href="#i-bolt"/></svg>${t('b_express')}</span>`;
  else if(it[F.type]==='g')h+=`<span class="badge g"><svg class="i"><use href="#i-globe"/></svg>${t('b_global')}</span>`;
  if(it[F.sl])h+=`<span class="badge sl"><svg class="i"><use href="#i-spark"/></svg>${t('b_sl')}</span>`;
  if(it[F.pm])h+=`<span class="badge pm"><svg class="i"><use href="#i-link"/></svg>${t('b_pm')}${it[F.pm]===3?' · '+t('b_pm3'):''}</span>`;
  return h;
}
function thumbHTML(im,size,cls){
  return im?`<img loading="lazy" decoding="async" alt="" src="${imgUrl(im,size)}" onload="this.classList.add('ok')" onerror="this.replaceWith(document.querySelector('#tplbox').content.cloneNode(true))">`:'<svg class="i ph"><use href="#i-pill"/></svg>';
}
function offerHTML(pi){return pi.disc&&pi.on?`<span class="off"><svg class="i"><use href="#i-pct"/></svg>${t('p_online')} <bdi>${pi.disc}</bdi> · <bdi dir="ltr">−${pct(pi)}%</bdi></span>`:'';}
export function card(idx){
  const it=ITEMS[idx],pi=priceInfo(it),on=fav.has(it[0]);
  const [nm]=names(it);
  const d=document.createElement('div');d.className='card';d.dataset.idx=idx;
  d.innerHTML=`<div class="thumb">${thumbHTML(it[F.img],160)}</div>
  <div class="info">
    <div class="nm">${hl(nm)}</div>
    <div class="sub">${it[F.brand]?`<span dir="auto">${esc(it[F.brand])}</span> · `:''}<span class="code">${hl(it[0])}</span></div>
    <div class="prow">
      ${pi.v?`<span class="price">${pi.v}<small>${t('cur')}</small></span>`:'<span class="price na">—</span>'}
      ${offerHTML(pi)}${indicators(it)}
    </div>
  </div>
  <div class="side">
    <button class="ibtn fav${on?' on':''}" data-star="${it[0]}" aria-label="${esc(t('fav_add'))}"><svg class="i"><use href="#i-heart"/></svg></button>
    <button class="ibtn" data-qr="${idx}" aria-label="QR"><svg class="i"><use href="#i-qr"/></svg></button>
  </div>`;
  return d;
}
function mini(idx){
  const it=ITEMS[idx],pi=priceInfo(it),[nm]=names(it),deal=pi.disc&&pi.on;
  return `<div class="mini" data-idx="${idx}">${deal?`<span class="tagx" dir="ltr">−${pct(pi)}%</span>`:''}<div class="im">${thumbHTML(it[F.img],160)}</div><div class="n">${esc(nm)}</div>
    <div class="p">${deal?`${pi.disc}<s>${pi.on}</s>`:pi.v||'—'}</div></div>`;
}
export function hl(s){
  let e=esc(s);if(!HLT.length)return e;
  for(const tk of HLT){if(tk.length<2)continue;
    const re=new RegExp('('+tk.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');e=e.replace(re,'<mark>$1</mark>');}
  return e;
}
let OFFERS=null;
export function offers(){
  if(OFFERS)return OFFERS;
  const o=[];for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];if(+it[F.dp]>0&&+it[F.op]>+it[F.dp])o.push(i);}
  // Express first, then priority products, then the biggest discount
  const r=i=>1-ITEMS[i][F.dp]/ITEMS[i][F.op];
  o.sort((a,b)=>(ITEMS[b][F.type]==='e')-(ITEMS[a][F.type]==='e')||(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||r(b)-r(a));
  return OFFERS=o;
}
export function applyType(list){
  if(filter==='express')return list.filter(i=>ITEMS[i][F.type]==='e');
  if(filter==='global')return list.filter(i=>ITEMS[i][F.type]==='g');
  if(filter==='pm')return list.filter(i=>ITEMS[i][F.pm]);
  if(filter==='sl')return list.filter(i=>ITEMS[i][F.sl]);
  if(filter==='offers')return list.filter(i=>+ITEMS[i][F.dp]>0);
  return list;
}
export function empty(icon,title,sub){return `<div class="empty"><div class="ic"><svg class="i"><use href="#i-${icon}"/></svg></div><h3>${title}</h3>${sub?`<p>${sub}</p>`:''}</div>`;}
let FEAT=null;
function featured(){
  if(FEAT)return FEAT;
  // Smart List products to show first: with a photo, Product Mix priority, Express
  const f=[];for(let i=0;i<ITEMS.length;i++){const x=ITEMS[i];if(x[F.sl]&&x[F.img])f.push(i);}
  f.sort((a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(ITEMS[b][F.type]==='e')-(ITEMS[a][F.type]==='e')||(+ITEMS[b][F.dp]>0)-(+ITEMS[a][F.dp]>0));
  return FEAT=f;
}
const chevIco='<svg class="i"><use href="#i-chev"/></svg>';
function home(){
  const ft=featured().slice(0,12),of=offers().slice(0,12);
  const tile=(f,icon,cls,label,n)=>`<button class="qt ${cls}" data-go="${f}"><span class="ic"><svg class="i"><use href="#i-${icon}"/></svg></span><b>${label}</b><span>${num(n)}</span></button>`;
  const head=(icon,title,go,n)=>`<div class="sech"><h3><svg class="i"><use href="#i-${icon}"/></svg>${title}</h3><button data-go="${go}">${t('seeall')}${n?` · ${num(n)}`:''}${chevIco}</button></div>`;
  return `<div class="sec"><div class="quick">
    ${tile('sl','spark','','Smart List',nSL)}${tile('fav','heart','r',t('f_fav'),fav.size)}${tile('recent','clock','a',t('q_recent'),recent.length)}${tile('missing','inbox','g',t('f_missing'),missing.length)}
  </div></div>
  ${ft.length?`<div class="sec">${head('spark',t('featured'),'sl',nSL)}<div class="hscroll">${ft.map(mini).join('')}</div></div>`:''}
  ${of.length?`<div class="sec">${head('pct',t('offers'),'offers',offers().length)}<div class="hscroll">${of.map(mini).join('')}</div></div>`:''}
  <div class="foot">${BUILT?t('updated',BUILT):''}</div>`;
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
    if(!missing.length){main.innerHTML=empty('inbox',t('e_missing'),'');return;}
    main.insertAdjacentHTML('beforeend',`<div class="count"><span>${t('missing_n',`<b>${num(missing.length)}</b>`)}</span></div><div class="list" id="mlist"></div>`);
    $('#mlist').innerHTML=missing.slice().reverse().map(m=>`<div class="mrow"><div class="q">${esc(m.q)}<small>${new Date(m.t).toLocaleString()}</small></div>
      <button class="btn line" data-copy="${esc(m.q)}">${t('copy')}</button><button class="btn line" style="color:var(--red)" data-del="${esc(m.q)}">${t('del')}</button></div>`).join('');
    return;
  }
  let list;
  if(filter==='fav'){list=[...fav].map(c=>codeIndex.get(c)).filter(x=>x!=null);
    if(!list.length){main.innerHTML=empty('heart',t('e_fav'),'');return;}}
  else if(filter==='recent'){list=recent.map(c=>codeIndex.get(c)).filter(x=>x!=null);
    if(!list.length){main.innerHTML=empty('clock',t('e_recent'),'');return;}}
  else if(!q&&filter==='offers'){list=offers();if(!list.length){main.innerHTML=empty('tag',t('e_offers'),'');return;}}
  else if(!q&&filter==='pm'){
    list=[];for(let i=0;i<ITEMS.length;i++)if(ITEMS[i][12])list.push(i);
    list.sort((a,b)=>ITEMS[b][12]-ITEMS[a][12]||HAYLEN[a]-HAYLEN[b]);
  }else if(!q&&filter==='sl'){
    list=[];for(let i=0;i<ITEMS.length;i++)if(ITEMS[i][F.sl])list.push(i);
    list.sort((a,b)=>(ITEMS[b][12]||0)-(ITEMS[a][12]||0)||HAYLEN[a]-HAYLEN[b]);
  }else if(!q){
    if(filter==='all'){main.innerHTML=home();return;}
    main.innerHTML=empty(filter==='express'?'bolt':'globe',t('hint_'+filter,num(filter==='express'?nExp:nGlob)),'');return;
  }else{
    list=applyType(lastRes);
    if(!list.length){
      const isNum=/^\d{6,}$/.test(q);
      main.innerHTML=`<div class="empty"><div class="ic"><svg class="i"><use href="#i-inbox"/></svg></div>
        <h3>${lastRes.length?t('nf_type'):t('nf')}</h3><p>${esc(q)}</p>
        ${lastRes.length?`<button class="btn soft" id="toAll">${t('showall')}</button>`:`<div class="rowbtns">
        <button class="btn" id="recMiss">${t('record')}</button>
        ${isNum?`<a class="btn line" target="_blank" rel="noopener" href="https://www.nahdionline.com/${isAr()?'ar':'en'}-sa/x/pdp/${encodeURIComponent(q)}"><svg class="i"><use href="#i-ext"/></svg>${t('nahdi')}</a>`:''}</div>`}</div>`;
      const r=$('#recMiss');if(r)r.onclick=()=>{addMissing(q);toast(t('t_recorded'));};
      const a=$('#toAll');if(a)a.onclick=()=>setFilter('all');
      return;
    }
  }
  main.insertAdjacentHTML('beforeend',`<div class="count"><span>${t('results',`<b>${num(list.length)}</b>`)}</span></div>`);
  const box=document.createElement('div');box.className='list';main.appendChild(box);
  const more=()=>{const f=document.createDocumentFragment();const end=Math.min(list.length,shown+PAGE);
    for(;shown<end;shown++)f.appendChild(card(list[shown]));box.appendChild(f);
    const old=$('#moreBtn');if(old)old.remove();
    if(shown<list.length){const b=document.createElement('button');b.className='more';b.id='moreBtn';b.textContent=t('more',num(list.length-shown));b.onclick=more;main.appendChild(b);io.observe(b);}};
  more();
  if(list.length===1&&/^\d{6,}$/.test(q)&&filter==='all'&&openOnSingle){openOnSingle=false;openItem(list[0]);}
}
export const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);e.target.click();}},{rootMargin:'400px'});
