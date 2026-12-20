import {$,LS,F} from './state.js';
import {esc,fmt,imgUrl,pct,priceInfo,render,badges,seals,pmFactors} from './render.js';
import {copy,pushRecent} from './interactions.js';
import {closeScanner} from './scanner.js';
import {toast} from './misc.js';
import {barcodesOf} from './data.js';
import {t,names,isAr,num} from './i18n.js';

/* ---------- product sheet ---------- */
let bc={idx:-1,list:[],cur:0,mode:LS.get('bcmode','qr')};
const nahdiUrl=code=>`https://www.nahdionline.com/${isAr()?'ar':'en'}-sa/x/pdp/${encodeURIComponent(code)}`;
function pbox(label,val,extra,cls){return `<div class="pbox ${cls||''}"><div class="l">${label}</div><div class="v">${val?`${val} <small>${t('cur')}</small>`:'<small>—</small>'}</div>${extra?`<div class="s2">${extra}</div>`:''}</div>`;}
export function openItem(idx,keepOpen){
  const it=ITEMS[idx];if(!it)return;
  const list=barcodesOf(idx);if(!list.length)list.push(it[0]);
  bc.idx=idx;bc.list=list;bc.cur=0;
  const [nm,alt]=names(it);
  $('#mName').textContent=nm;$('#mEn').textContent=alt;
  const im=it[F.img];
  $('#mImg').innerHTML=(im?`<img alt="" src="${imgUrl(im,400)}" onerror="this.replaceWith(document.querySelector('#tplbox').content.cloneNode(true))">`:'<svg class="i ph"><use href="#i-pill"/></svg>')+seals(it,1);
  $('#mPmf').outerHTML=pmFactors(it).replace('class="pmf"','class="pmf" id="mPmf"')||'<div class="pmf" id="mPmf"></div>';
  $('#mTags').innerHTML=badges(it);
  const cat=CATS[it[F.cat]];const [cDiv,cSub]=(cat||'').split('|');
  $('#mCat').innerHTML=[it[F.brand]?`<b dir="auto">${esc(it[F.brand])}</b>`:'',cDiv?esc(cDiv):'',cSub?`<span dir="ltr">${esc(cSub)}</span>`:''].filter(Boolean).join(' · ');
  // prices: shelf price first (incl. VAT where it applies), the Nahdi Online price / offer beside it
  const pi=priceInfo(it);let h='';
  if(pi.src==='s')h+=pbox(pi.vat===1?t('p_incl'):t('p_price'),pi.v,pi.vat===1?`${t('p_pre')} <span class="num">${pi.pre}</span>`:'');
  if(pi.disc&&pi.on)h+=pbox(t('p_offer'),pi.disc,`<s class="num">${pi.on}</s> · <b class="num" dir="ltr">−${pct(pi)}%</b>`,'deal');
  else if(pi.on&&(pi.src==='o'||pi.on!==pi.v))h+=pbox(t('p_online'),pi.on);
  if(!h)h+=pbox(t('p_price'),'');
  h+=`<div class="pbox code" data-copy="${esc(it[0])}"><div class="l">${t('code')}</div><div class="v">${esc(it[0])}</div></div>`;
  $('#mPrices').innerHTML=h;
  $('#bcOther').innerHTML=list.length>1?list.map((b,i)=>`<button class="bcchip${i?'':' on'}" data-i="${i}">${b}</button>`).join(''):'';
  const isFav=fav.has(it[0]);
  $('#mActs').innerHTML=
    `<button class="btn line" data-star2="${esc(it[0])}"><svg class="i" style="${isFav?'fill:#e0245e;color:#e0245e':''}"><use href="#i-heart"/></svg>${isFav?t('fav_del'):t('fav_add')}</button>`+
    (im?'':`<a class="btn line" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(it[1]||it[2]||it[0])}"><svg class="i"><use href="#i-search"/></svg>${t('google')}</a>`)+
    (it[F.type]||im?`<a class="btn line ico" target="_blank" rel="noopener" href="${nahdiUrl(it[0])}" aria-label="${t('nahdi')}" title="${t('nahdi')}"><svg class="i"><use href="#i-ext"/></svg></a>`:'');
  setMode(bc.mode);
  intel(idx);
  pushRecent(it[0]);
  if(!keepOpen){$('#modal').classList.add('show');history.pushState({m:1},'');}
  $('#sheet').scrollTop=0;
}
function qrSvg(v,cell){const q=qrcode(0,'M');q.addData(v);q.make();return q.createSvgTag({cellSize:cell,margin:1,scalable:true});}
export function draw(){
  const v=bc.list[bc.cur];$('#bcNum').textContent=v;const view=$('#bcView');view.innerHTML='';
  $('#cpBc').dataset.copy=v;
  $('.pcode').classList.toggle('lin',bc.mode!=='qr');
  try{
    if(bc.mode==='qr'){view.innerHTML=qrSvg(v,6);}
    else{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');view.appendChild(s);
      const fmt13=/^\d{13}$/.test(v);
      try{JsBarcode(s,v,{format:fmt13?'EAN13':'CODE128',width:2.4,height:110,displayValue:false,margin:6});}
      catch(e){JsBarcode(s,v,{format:'CODE128',width:2.4,height:110,displayValue:false,margin:6});}}
  }catch(e){view.innerHTML=`<div style="color:var(--red);font-weight:700;font-size:12px">${t('bc_fail')}</div>`;}
  document.querySelectorAll('.bcchip').forEach(c=>c.classList.toggle('on',+c.dataset.i===bc.cur));
}
export function setMode(m){bc.mode=m;LS.set('bcmode',m);$('#tgQR').classList.toggle('active',m==='qr');$('#tg1D').classList.toggle('active',m!=='qr');draw();}
$('#tgQR').onclick=()=>setMode('qr');$('#tg1D').onclick=()=>setMode('1d');
$('#tgBig').onclick=function(){$('#modal').classList.toggle('big',this.classList.toggle('active'));};
$('#tgBright').onclick=function(){$('#modal').classList.toggle('bright',this.classList.toggle('active'));};
$('#bcOther').onclick=e=>{const c=e.target.closest('.bcchip');if(c){bc.cur=+c.dataset.i;draw();}};
$('#sheet').addEventListener('click',e=>{
  const cp=e.target.closest('[data-copy]');if(cp){copy(cp.dataset.copy);return;}
  const s=e.target.closest('[data-star2]');if(s){const c=s.dataset.star2;fav.has(c)?fav.delete(c):fav.add(c);LS.set('fav',[...fav]);toast(fav.has(c)?t('t_fav_on'):t('t_fav_off'));openItem(bc.idx,true);return;}
  const m=e.target.closest('.mini[data-idx]');if(m){openItem(+m.dataset.idx,true);}
});
export function closeModal(){if($('#modal').classList.contains('show')){$('#modal').classList.remove('show','bright','big');$('#tgBright').classList.remove('active');$('#tgBig').classList.remove('active');
  if(filter==='recent'||(filter==='all'&&!$('#q').value.trim()))render();}}
$('#mClose').onclick=()=>history.back();
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')history.back();});
addEventListener('popstate',()=>{closeQ();closeModal();closeScanner();});

/* ---------- quick QR from a card ---------- */
let qIdx=-1;
export function openQ(idx){
  const it=ITEMS[idx];if(!it)return;qIdx=idx;
  const v=barcodesOf(idx)[0]||it[0];
  $('#qName').textContent=names(it)[0];$('#qNum').textContent=v;
  try{$('#qView').innerHTML=qrSvg(v,6);}catch(e){$('#qView').textContent=v;}
  $('#qpop').classList.add('show');history.pushState({q:1},'');
}
function closeQ(){$('#qpop').classList.remove('show');}
$('#qClose').onclick=()=>history.back();
$('#qpop').addEventListener('click',e=>{if(e.target.id==='qpop')history.back();});
$('#qOpen').onclick=()=>{closeQ();openItem(qIdx,true);$('#modal').classList.add('show');};

/* ---------- product information (loaded only when a product is opened) ---------- */
const DET=new Map();let intelSeq=0;
async function detailsFor(code){
  const k=code.slice(0,5);
  if(!DET.has(k))DET.set(k,fetch(`details/${k}.json`).then(r=>r.ok?r.json():{}).catch(()=>null));
  const all=await DET.get(k);if(all===null){DET.delete(k);return null;}
  return all[code]||{};
}
const SECS=[['desc','doc'],['use','hand'],['feat','star'],['ingr','leaf'],['warn','shield']];
async function intel(idx){
  const my=++intelSeq,it=ITEMS[idx],box=$('#mIntel');
  box.innerHTML=`<div class="intel"><div class="ld">${t('intel_loading')}</div></div>${related(idx)}`;
  const d=await detailsFor(it[0]);if(my!==intelSeq)return;
  const L=isAr()?'ar':'en',O=isAr()?'en':'ar';
  let h='';
  if(d===null)h=`<div class="ld">${t('intel_offline')}</div>`;
  else{
    const x=d[L]||d[O];
    if(!x)h=`<div class="ld">${t('intel_none')}</div>`;
    else{
      const dirAttr=(d[L]?L:O)==='ar'?'rtl':'ltr';
      SECS.forEach(([k,icon],i)=>{if(x[k])h+=`<details class="isec ${k}"${i<2?' open':''}><summary><span class="si"><svg class="i"><use href="#i-${icon}"/></svg></span>${t('s_'+k)}<svg class="i ch"><use href="#i-chev"/></svg></summary><div class="ib" dir="${dirAttr}">${esc(x[k])}</div></details>`;});
      if(x.facts&&x.facts.length)h+=`<details class="isec"><summary><span class="si"><svg class="i"><use href="#i-tag"/></svg></span>${t('s_facts')}<svg class="i ch"><use href="#i-chev"/></svg></summary><div class="facts" dir="${dirAttr}">${x.facts.map(([a,b])=>`<span class="fact"><b>${esc(a)}:</b> ${esc(b)}</span>`).join('')}</div></details>`;
      if(d.u)h+=`<div class="src">${t('src_date',esc(d.u))}</div>`;
    }
  }
  box.querySelector('.intel').innerHTML=h;
}
/** related products from our own data: Product Mix items in the same sub-category, then the same brand */
function related(idx){
  const it=ITEMS[idx],cat=it[F.cat]>=0?it[F.cat]:null,brand=it[F.brand];
  // no brand on file: the first word of the English name (usually the brand / product line)
  const w0=s=>((s||'').toLowerCase().match(/^[a-z][a-z0-9'-]{2,}/)||[''])[0];
  const key=brand?'':w0(it[F.en]);
  if(cat==null&&!brand&&!key)return '';
  const recs=[],same=[];
  for(let i=0;i<ITEMS.length;i++){if(i===idx)continue;const x=ITEMS[i];
    if(cat!=null&&x[F.cat]===cat&&x[F.pm])recs.push(i);
    else if(brand?x[F.brand]===brand:(key&&w0(x[F.en])===key))same.push(i);}
  const byPm=(a,b)=>(ITEMS[b][F.pm]||0)-(ITEMS[a][F.pm]||0)||(ITEMS[b][F.type]==='e')-(ITEMS[a][F.type]==='e')||(!!ITEMS[b][F.img])-(!!ITEMS[a][F.img]);
  recs.sort(byPm);same.sort(byPm);
  const mini=i=>{const x=ITEMS[i],pi=priceInfo(x),[n]=names(x),im=x[F.img];
    return `<div class="mini" data-idx="${i}"><div class="im">${im?`<img loading="lazy" alt="" src="${imgUrl(im,160)}" onerror="this.remove()">`:'<svg class="i ph"><use href="#i-pill"/></svg>'}</div><div class="n">${esc(n)}</div><div class="p">${pi.v||'—'}</div></div>`;};
  let h='';
  if(recs.length)h+=`<div class="rel"><div class="sech"><h3><svg class="i"><use href="#i-link"/></svg>${t('recs')}</h3></div><div class="hscroll">${recs.slice(0,12).map(mini).join('')}</div></div>`;
  if(same.length)h+=`<div class="rel"><div class="sech"><h3><svg class="i"><use href="#i-box"/></svg>${brand?t('same_brand'):t('related')}</h3></div><div class="hscroll">${same.slice(0,12).map(mini).join('')}</div></div>`;
  return h;
}
