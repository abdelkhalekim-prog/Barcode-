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
  d.innerHTML=`<div class="thumb">${thumbHTML(it[F.img],160)}<button class="fav${on?' on':''}" data-star="${it[0]}" aria-label="${esc(t('fav_add'))}"><svg class="i"><use href="#i-heart"/></svg></button></div>
  <div class="info">
    <div class="nm">${hl(nm)}</div>
    <div class="sub">${it[F.brand]?`<span dir="auto">${esc(it[F.brand])}</span> · `:''}<span class="code">${hl(it[0])}</span></div>
    <div class="prow">
      ${pi.v?`<span class="price">${pi.v}<small>${t('cur')}</small></span>`:'<span class="price na">—</span>'}
      ${offerHTML(pi)}${indicators(it)}
    </div>
  </div>
  <div class="side">
    <button class="ibtn" data-qr="${idx}" aria-label="QR"><svg class="i"><use href="#i-qr"/></svg></button>
    <button class="ibtn" data-det="${idx}" aria-label="${esc(t('details'))}"><svg class="i"><use href="#i-doc"/></svg></button>
    ${it[F.type]||it[F.img]?`<a class="ibtn" data-nahdi target="_blank" rel="noopener" href="https://www.nahdionline.com/${isAr()?'ar':'en'}-sa/x/pdp/${encodeURIComponent(it[0])}" aria-label="${esc(t('nahdi'))}"><svg class="i"><use href="#i-ext"/></svg></a>`:''}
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
let FEAT=null,PMH=null;
function featured(){
  if(FEAT)return FEAT;
  // Smart List products to show first: with a photo, Product Mix priority, Express, then current offers
  const f=[];for(let i=0;i<ITEMS.length;i++){const x=ITEMS[i];if(x[F.sl]&&x[F.img])f.push(i);}
  f.sort((a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(ITEMS[b][F.type]==='e')-(ITEMS[a][F.type]==='e')||(+ITEMS[b][F.dp]>0)-(+ITEMS[a][F.dp]>0));
  return FEAT=f;
}
function pmHigh(){
  if(PMH)return PMH;
  const f=[];for(let i=0;i<ITEMS.length;i++){const x=ITEMS[i];if(x[F.pm]&&x[F.img])f.push(i);}
  f.sort((a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(ITEMS[b][F.type]==='e')-(ITEMS[a][F.type]==='e')||(+ITEMS[b][F.dp]>0)-(+ITEMS[a][F.dp]>0));
  return PMH=f;
}
/* ---------- homepage content synced from Nahdi Online (home.json, kept apart from the search data) ---------- */
export let HOME=null;
export function setHome(h){HOME=h;}
const L2=()=>isAr()?'ar':'en';
const tt=x=>(x&&(x['t_'+L2()]||x.t_ar||x.t_en))||'';
const img=x=>x&&(x['img_'+L2()]||x.img_ar||x.img_en)||'';
export function colItems(key){const c=HOME&&HOME.cols&&HOME.cols[key];if(!c)return[];const o=[];for(const s of c){const i=codeIndex.get(s);if(i!=null)o.push(i);}return o;}
export function colTitle(key){if(!HOME)return'';for(const g of ['sections','hero','promos','cats']){const x=(HOME[g]||[]).find(y=>y.key===key);if(x&&tt(x))return tt(x);}return t('from_nahdi');}
/* our own categories (from the Smart List classification) */
const CICON=[[/vitamin|supplement|health|wellness|general health|brain|immun/i,'activity','b'],[/skin|derm|face|sun/i,'drop','v'],[/hair/i,'scissors','a'],[/baby|feeding|diaper|kids|mother/i,'baby','r'],[/oral|tooth|dental/i,'smile','b'],[/sport|fitness|nutrition|protein/i,'dumbbell','g'],[/optical|lens|eye/i,'eye','b'],[/device|medical|wound|mobility|support|elderly/i,'steth','g'],[/fragrance|perfume|gift|lifestyle/i,'gift','a'],[/beauty|makeup|nail|accessor/i,'spark','v'],[/bath|shower|deodor|hygiene|fresh|body/i,'leaf','g']];
function cicon(name){for(const [re,ic,c] of CICON)if(re.test(name))return [ic,c];return ['box','b'];}
let OURCATS=null;
export function ourCats(){
  if(OURCATS)return OURCATS;
  const m=new Map();
  for(let i=0;i<ITEMS.length;i++){const c=ITEMS[i][F.cat];if(c<0||c==null)continue;const [div,path]=(CATS[c]||'').split('|');const cat=(path||'').split(' › ')[0];if(!cat)continue;
    const k=div+'|'+cat;let e=m.get(k);if(!e)m.set(k,e={div,cat,n:0,img:-1});e.n++;if(e.img<0&&ITEMS[i][F.img]&&ITEMS[i][F.pm])e.img=i;}
  return OURCATS=[...m.values()].filter(e=>e.n>=5).sort((a,b)=>b.n-a.n);
}
export function ourCatItems(k){const [div,cat]=k.split('|');const o=[];
  for(let i=0;i<ITEMS.length;i++){const c=ITEMS[i][F.cat];if(c<0||c==null)continue;const [d,path]=(CATS[c]||'').split('|');if(d===div&&(path||'').split(' › ')[0]===cat)o.push(i);}
  o.sort((a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(!!ITEMS[b][F.img])-(!!ITEMS[a][F.img]));return o;}
const chevIco='<svg class="i"><use href="#i-chev"/></svg>';
const head=(icon,title,go,n)=>`<div class="sech"><h3>${icon?`<svg class="i"><use href="#i-${icon}"/></svg>`:''}${esc(title)}</h3>${go?`<button data-go="${esc(go)}">${t('seeall')}${n?` · ${num(n)}`:''}${chevIco}</button>`:''}</div>`;
function catChip(e){const [ic,c]=cicon(e.cat);return `<button class="cat" data-go="ourcat:${esc(e.div+'|'+e.cat)}"><span class="cimg ${c}"><svg class="i"><use href="#i-${ic}"/></svg></span><b>${esc(e.cat)}</b></button>`;}
function home(){
  let h='';
  if(HOME&&HOME.hero&&HOME.hero.length){
    h+=`<div class="sec carousel" id="hero"><div class="slides">${HOME.hero.map(x=>`<button class="slide" data-go="col:${esc(x.key)}"><img loading="lazy" decoding="async" alt="${esc(tt(x))}" src="${esc(img(x))}"></button>`).join('')}</div>
      <div class="dots">${HOME.hero.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</div></div>`;
  }
  const nc=HOME&&HOME.cats&&HOME.cats.length?HOME.cats:null;
  if(nc)h+=`<div class="sec">${head('grid',t('cats_nahdi'),'cats')}<div class="hscroll cats">${nc.map(x=>`<button class="cat" data-go="col:${esc(x.key)}"><span class="cimg photo"><img loading="lazy" decoding="async" alt="" src="${esc(img(x))}"></span><b>${esc(tt(x))}</b></button>`).join('')}</div></div>`;
  else{const oc=ourCats().slice(0,12);if(oc.length)h+=`<div class="sec">${head('grid',t('cats_title'),'cats')}<div class="hscroll cats">${oc.map(catChip).join('')}</div></div>`;}
  if(HOME&&HOME.sections)for(const sct of HOME.sections.slice(0,4)){const its=colItems(sct.key);if(its.length<3)continue;
    h+=`<div class="sec">${head('',tt(sct),'col:'+sct.key,its.length)}<div class="hscroll">${its.slice(0,12).map(mini).join('')}</div></div>`;}
  if(HOME&&HOME.promos&&HOME.promos.length)h+=`<div class="sec"><div class="promos">${HOME.promos.slice(0,4).map(x=>`<button class="promo" data-go="col:${esc(x.key)}"><img loading="lazy" decoding="async" alt="${esc(tt(x))}" src="${esc(img(x))}"></button>`).join('')}</div></div>`;
  const ft=featured().slice(0,12);if(ft.length)h+=`<div class="sec">${head('spark',t('sl_sel'),'sl',nSL)}<div class="hscroll">${ft.map(mini).join('')}</div></div>`;
  const pm=pmHigh().slice(0,12);if(pm.length)h+=`<div class="sec">${head('link',t('pm_hi'),'pm',nPM)}<div class="hscroll">${pm.map(mini).join('')}</div></div>`;
  const rec=recent.map(c=>codeIndex.get(c)).filter(x=>x!=null).slice(0,12);
  if(rec.length)h+=`<div class="sec">${head('clock',t('viewed'),'recent',recent.length)}<div class="hscroll">${rec.map(mini).join('')}</div></div>`;
  h+=`<div class="foot">${BUILT?t('updated',BUILT):''}${HOME&&HOME.updated?'<br>'+t('home_upd',HOME.updated):''}</div>`;
  return h;
}
function catsView(){
  const oc=ourCats();let h=`<div class="vhead"><h2>${t('cats_title')}</h2></div>`;
  if(HOME&&HOME.cats&&HOME.cats.length)h+=`<div class="sec">${head('',t('cats_nahdi'))}<div class="cgrid">${HOME.cats.map(x=>`<button class="cat" data-go="col:${esc(x.key)}"><span class="cimg photo"><img loading="lazy" alt="" src="${esc(img(x))}"></span><b>${esc(tt(x))}</b></button>`).join('')}</div></div>`;
  const divs=[...new Set(oc.map(e=>e.div))];
  for(const d of divs)h+=`<div class="sec">${head('',d)}<div class="cgrid">${oc.filter(e=>e.div===d).map(catChip).join('')}</div></div>`;
  return h;
}
function moreView(){
  const row=(go,icon,cls,label,n)=>`<button class="mitem" data-go="${go}"><span class="mi ${cls}"><svg class="i"><use href="#i-${icon}"/></svg></span><b>${label}</b>${n!=null?`<span>${num(n)}</span>`:''}${chevIco}</button>`;
  return `<div class="vhead"><h2>${t('more_title')}</h2></div>
  <div class="mgroup"><div class="mlabel">${t('m_lists')}</div>
    ${row('offers','pct','g',t('f_offers'),offers().length)}${row('sl','spark','v','Smart List',nSL)}${row('pm','link','g','Product Mix',nPM)}
    ${row('express','bolt','a',t('f_express'),nExp)}${row('global','globe','b',t('f_global'),nGlob)}${row('missing','inbox','r',t('f_missing'),missing.length)}</div>
  <div class="mgroup"><div class="mlabel">${t('m_settings')}</div>
    <button class="mitem" id="mLang"><span class="mi b"><svg class="i"><use href="#i-globe"/></svg></span><b>${t('m_lang')}</b><span>${isAr()?'العربية':'English'}</span>${chevIco}</button>
    <button class="mitem" id="mTheme"><span class="mi v"><svg class="i"><use href="#i-moon"/></svg></span><b>${t('m_theme')}</b><span>${document.documentElement.dataset.theme==='dark'?'✓':''}</span>${chevIco}</button></div>
  <div class="mgroup"><div class="mlabel">${t('m_info')}</div><div class="minfo"><b>ITEM FINDER</b> · ${t('tagline')}<br>${num(ITEMS.length)} · ${BUILT?t('updated',BUILT):''}${HOME&&HOME.updated?'<br>'+t('home_upd',HOME.updated):''}</div></div>`;
}
export function vhead(title,sub){return `<div class="vhead"><button class="back" data-back aria-label="back"><svg class="i"><use href="#i-back"/></svg></button><div><h2>${esc(title)}</h2>${sub?`<small>${sub}</small>`:''}</div></div>`;}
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
  if(filter==='cats'){main.innerHTML=catsView();return;}
  if(filter==='more'){main.innerHTML=moreView();return;}
  let list,title='';
  if(filter.startsWith('col:')){const k=filter.slice(4);list=colItems(k);title=colTitle(k);
    main.innerHTML=vhead(title,`${t('from_nahdi')} · ${t('items_in',num(list.length))}`);
    if(!list.length){main.insertAdjacentHTML('beforeend',`<div class="empty"><svg class="i"><use href="#i-box"/></svg><p>${t('not_in_db')}</p><a class="btn" target="_blank" rel="noopener" href="https://www.nahdionline.com/${isAr()?'ar':'en'}-sa/${esc(k)}"><svg class="i"><use href="#i-ext"/></svg>${t('nahdi')}</a></div>`);return;}}
  else if(filter.startsWith('ourcat:')){const k=filter.slice(7);list=ourCatItems(k);main.innerHTML=vhead(k.split('|')[1],t('items_in',num(list.length)));}
  else if(filter==='fav'){list=[...fav].map(c=>codeIndex.get(c)).filter(x=>x!=null);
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
  }else if(!q&&(filter==='express'||filter==='global')){
    const ty=filter==='express'?'e':'g';list=[];for(let i=0;i<ITEMS.length;i++)if(ITEMS[i][F.type]===ty)list.push(i);
    list.sort((a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(!!ITEMS[b][F.img])-(!!ITEMS[a][F.img]));
  }else if(!q){main.innerHTML=home();startCarousel();return;}else{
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
  if(!filter.startsWith('col:')&&!filter.startsWith('ourcat:')){
    const ttl={fav:t('f_fav'),recent:t('f_recent'),offers:t('f_offers'),sl:'Smart List',pm:'Product Mix',express:t('f_express'),global:t('f_global')}[filter];
    if(ttl&&!q)main.insertAdjacentHTML('beforeend',vhead(ttl,t('items_in',num(list.length))));
    else main.insertAdjacentHTML('beforeend',`<div class="count"><span>${t('results',`<b>${num(list.length)}</b>`)}</span></div>`);}
  const box=document.createElement('div');box.className='list';main.appendChild(box);
  const more=()=>{const f=document.createDocumentFragment();const end=Math.min(list.length,shown+PAGE);
    for(;shown<end;shown++)f.appendChild(card(list[shown]));box.appendChild(f);
    const old=$('#moreBtn');if(old)old.remove();
    if(shown<list.length){const b=document.createElement('button');b.className='more';b.id='moreBtn';b.textContent=t('more',num(list.length-shown));b.onclick=more;main.appendChild(b);io.observe(b);}};
  more();
  if(list.length===1&&/^\d{6,}$/.test(q)&&openOnSingle){openOnSingle=false;openItem(list[0]);}
}
let CT=null;
function startCarousel(){clearInterval(CT);const c=document.querySelector('#hero .slides');if(!c)return;const dots=[...document.querySelectorAll('#hero .dots i')];let i=0,touch=0;
  const go=n=>{i=(n+dots.length)%dots.length;const w=c.clientWidth;c.scrollTo({left:(isAr()?-1:1)*i*w,behavior:'smooth'});};
  c.addEventListener('scroll',()=>{const k=Math.round(Math.abs(c.scrollLeft)/c.clientWidth);dots.forEach((d,j)=>d.classList.toggle('on',j===k));i=k;},{passive:true});
  c.addEventListener('touchstart',()=>{touch=Date.now();},{passive:true});
  CT=setInterval(()=>{if(!document.body.contains(c))return clearInterval(CT);if(Date.now()-touch>6000)go(i+1);},5000);}
export const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);e.target.click();}},{rootMargin:'400px'});
