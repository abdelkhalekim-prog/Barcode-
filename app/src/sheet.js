import {$,LS,F} from './state.js';
import {esc,fmt,imgUrl,pct,pmTag,priceInfo,render,row,tagHTML} from './render.js';
import {copy,pushRecent} from './interactions.js';
import {closeScanner} from './scanner.js';
import {toast} from './misc.js';
import {barcodesOf} from './data.js';

/* ---------- item sheet ---------- */
let bc={idx:-1,list:[],cur:0,mode:LS.get('bcmode','qr')};
export function openItem(idx){
  const it=ITEMS[idx];if(!it)return;
  const list=barcodesOf(idx);if(!list.length)list.push(it[0]);
  bc.idx=idx;bc.list=list;bc.cur=0;
  $('#mName').textContent=it[2]||it[1];
  $('#mEn').textContent=it[1]&&it[1]!==it[2]?it[1]:'';
  const im=it[F.img];
  $('#mImg').innerHTML=im?`<img alt="" src="${imgUrl(im,400)}" onerror="this.replaceWith(document.querySelector('#tplbox').content.cloneNode(true))">`:'<svg class="i"><use href="#i-box"/></svg>';
  const pi=priceInfo(it);
  let tags=tagHTML(it[F.type]);
  if(it[F.pm])tags=pmTag(it[F.pm])+tags;
  $('#mTags').innerHTML=tags;
  const cat=CATS[it[F.cat]];
  const [cDiv,cSub]=(cat||'').split('|');
  $('#mCat').innerHTML=[cDiv?esc(cDiv):'',it[F.brand]?`<b dir="ltr">${esc(it[F.brand])}</b>`:'',cSub?`<span dir="ltr">${esc(cSub)}</span>`:''].filter(Boolean).join(' • ');
  const store=fmt(it[F.price]);
  let mainL='السعر',extra='';
  if(pi.src==='s'){
    if(pi.vat===1){mainL='شامل الضريبة';extra=row('قبل الضريبة',pi.pre);}
    if(pi.disc)extra+=row(`عرض أونلاين <span class="tag off">خصم ${pct(pi)}%</span>`,pi.disc,pi.on);
    else if(pi.on&&pi.on!==pi.v)extra+=row('أونلاين',pi.on);
  }else if(pi.src==='o'){mainL='أونلاين';if(pi.disc)extra=row(`عرض <span class="tag off">خصم ${pct(pi)}%</span>`,pi.disc,pi.on);}
  $('#mPrices').innerHTML=
    `<div class="pbox main"><div class="l">${mainL}</div><div class="v">${pi.v?pi.v+' <small>ر.س</small>':'<small>—</small>'}</div></div>`+
    `<div class="pbox code" data-copy="${esc(it[0])}"><div class="l">الكود</div><div class="v">${esc(it[0])}</div></div>`+extra;
  $('#bcOther').innerHTML=list.length>1?list.map((b,i)=>`<button class="bcchip${i?'':' on'}" data-i="${i}">${b}</button>`).join(''):'';
  const gBtn=im?'':`<a class="btn light" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(it[1]||it[2]||it[0])}"><svg class="i"><use href="#i-search"/></svg>صور جوجل</a>`;
  $('#mActs').innerHTML=`<button class="btn light" data-copy="${esc(list[0])}" id="cpBc"><svg class="i"><use href="#i-copy"/></svg>نسخ الباركود</button>`+gBtn+
    (it[F.type]||im?`<a class="btn" target="_blank" rel="noopener" href="https://www.nahdionline.com/ar-sa/x/pdp/${esc(it[0])}"><svg class="i"><use href="#i-ext"/></svg>النهدي أونلاين</a>`:
    `<button class="btn light" data-star2="${esc(it[0])}"><svg class="i"><use href="#i-heart"/></svg>${fav.has(it[0])?'شيله من المفضلة':'المفضلة'}</button>`);
  setMode(bc.mode);
  pushRecent(it[0]);
  $('#modal').classList.add('show');history.pushState({m:1},'');
}
export function draw(){
  const v=bc.list[bc.cur];$('#bcNum').textContent=v;const view=$('#bcView');view.innerHTML='';
  const cb=$('#cpBc');if(cb)cb.dataset.copy=v;
  try{
    if(bc.mode==='qr'){const q=qrcode(0,'M');q.addData(v);q.make();view.innerHTML=q.createSvgTag({cellSize:7,margin:2,scalable:true});}
    else{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');view.appendChild(s);
      const fmt13=/^\d{13}$/.test(v);
      try{JsBarcode(s,v,{format:fmt13?'EAN13':'CODE128',width:2.4,height:120,displayValue:false,margin:8});}
      catch(e){JsBarcode(s,v,{format:'CODE128',width:2.4,height:120,displayValue:false,margin:8});}}
  }catch(e){view.innerHTML='<div style="color:#b91c1c;font-weight:800">تعذّر عرض الباركود</div>';}
  document.querySelectorAll('.bcchip').forEach(c=>c.classList.toggle('on',+c.dataset.i===bc.cur));
}
export function setMode(m){bc.mode=m;LS.set('bcmode',m);$('#tgQR').classList.toggle('active',m==='qr');$('#tg1D').classList.toggle('active',m!=='qr');draw();}
$('#tgQR').onclick=()=>setMode('qr');$('#tg1D').onclick=()=>setMode('1d');
$('#tgBright').onclick=function(){$('#modal').classList.toggle('bright',this.classList.toggle('active'));};
$('#bcOther').onclick=e=>{const c=e.target.closest('.bcchip');if(c){bc.cur=+c.dataset.i;draw();}};
$('#sheet').addEventListener('click',e=>{const cp=e.target.closest('[data-copy]');if(cp)copy(cp.dataset.copy);
  const s=e.target.closest('[data-star2]');if(s){const c=s.dataset.star2;fav.has(c)?fav.delete(c):fav.add(c);LS.set('fav',[...fav]);toast(fav.has(c)?'اتضاف للمفضلة':'اتشال من المفضلة');openItem(bc.idx);history.back();}});
export function closeModal(){if($('#modal').classList.contains('show')){$('#modal').classList.remove('show','bright');$('#tgBright').classList.remove('active');
  if(filter==='recent')render();}}
$('#mClose').onclick=()=>history.back();
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')history.back();});
addEventListener('popstate',()=>{closeModal();closeScanner();});
