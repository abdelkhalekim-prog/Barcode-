import {$,LS} from './state.js';
import {render} from './render.js';
import {openItem,openQ} from './sheet.js';
import {toast,net} from './misc.js';
import {t,setLang,LANG,applyLang,applyTheme,toggleTheme} from './i18n.js';

/* ---------- interactions ---------- */
let tmr=null;
const CHIPF=['all','express','global','sl','st','pm','offers'];
export function onInput(){const v=$('#q').value;$('#clear').classList.toggle('show',!!v);
  HLT=v.trim().split(/\s+/).filter(Boolean);
  if(!CHIPF.includes(filter))setChip('all');
  document.body.classList.toggle('q',!!v.trim());
  clearTimeout(tmr);tmr=setTimeout(render,90);}
$('#q').addEventListener('input',onInput);
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){openOnSingle=true;clearTimeout(tmr);render();$('#q').blur();}});
$('#clear').onclick=()=>{$('#q').value='';HLT=[];$('#clear').classList.remove('show');document.body.classList.remove('q');render();$('#q').focus();};
$('#chips').onclick=e=>{const c=e.target.closest('.chip');if(c)setFilter(filter===c.dataset.f&&c.dataset.f!=='all'?'all':c.dataset.f);};
export function setChip(f){filter=f;document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x.dataset.f===f));
  const tab=f==='cats'||f.startsWith('ourcat:')?'cats':f==='fav'?'fav':f==='recent'?'recent':f==='more'||f==='missing'?'more':'home';
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x.dataset.tab===tab));}
/** views are kept in the browser history, so the phone's back button returns to the previous one */
export function setFilter(f,push=true){if(push&&f!==filter)history.pushState({v:f},'');setChip(f);render();scrollTo({top:0});}
addEventListener('popstate',e=>{const v=(e.state&&e.state.v)||'all';if(v!==filter&&!document.querySelector('.modal.show,.qpop.show,.scanner.show')){setChip(v);render();}});
$('#tabbar').onclick=e=>{const b=e.target.closest('.tab');if(!b)return;const tb=b.dataset.tab;
  if(tb==='home'){$('#q').value='';HLT=[];$('#clear').classList.remove('show');document.body.classList.remove('q');setFilter('all');return;}
  setFilter(tb);};
$('#main').addEventListener('click',e=>{
  const s=e.target.closest('[data-star]');
  if(s){e.stopPropagation();const c=s.dataset.star;fav.has(c)?fav.delete(c):fav.add(c);LS.set('fav',[...fav]);s.classList.toggle('on',fav.has(c));
    toast(fav.has(c)?t('t_fav_on'):t('t_fav_off'));if(filter==='fav')render();return;}
  const qr=e.target.closest('[data-qr]');if(qr){e.stopPropagation();openQ(+qr.dataset.qr);return;}
  const go=e.target.closest('[data-go]');if(go){setFilter(go.dataset.go);return;}
  if(e.target.closest('[data-back]')){history.back();return;}
  if(e.target.closest('#mLang')){$('#langBtn').click();return;}
  if(e.target.closest('#mTheme')){toggleTheme();render();return;}
  const nh=e.target.closest('[data-nahdi]');if(nh){e.stopPropagation();return;}
  const dt=e.target.closest('[data-det]');if(dt){e.stopPropagation();openItem(+dt.dataset.det);return;}
  const cp=e.target.closest('[data-copy]');if(cp){copy(cp.dataset.copy);return;}
  const dl=e.target.closest('[data-del]');if(dl){missing=missing.filter(m=>m.q!==dl.dataset.del);LS.set('missing',missing);render();return;}
  const c=e.target.closest('[data-idx]');if(c)openItem(+c.dataset.idx);
});
export function copy(v){(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(()=>toast(t('t_copied',v))).catch(()=>{
  const a=document.createElement('textarea');a.value=v;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast(t('t_copied',v));}catch(e){}a.remove();});}
export function pushRecent(c){recent=[c,...recent.filter(x=>x!==c)].slice(0,50);LS.set('recent',recent);}
export function addMissing(q){if(!missing.some(m=>m.q===q))missing.push({q,t:Date.now()});LS.set('missing',missing);}
$('#exportMissing').onclick=()=>{
  const csv='﻿'+t('csv_h')+'\n'+missing.map(m=>`"${m.q}","${new Date(m.t).toLocaleString()}"`).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=t('csv_name');a.click();};
// language + theme (remembered)
$('#langBtn').onclick=()=>{setLang(LANG==='ar'?'en':'ar');net();if(ITEMS.length)$('#subcount').textContent=t('items',ITEMS.length.toLocaleString(LANG==='ar'?'ar-EG':'en-US'));render();};
$('#themeBtn').onclick=toggleTheme;
applyLang();applyTheme();
