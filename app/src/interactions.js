import {$,LS} from './state.js';
import {render} from './render.js';
import {openItem} from './sheet.js';
import {toast} from './misc.js';

/* ---------- interactions ---------- */
let tmr=null;
export function onInput(){const v=$('#q').value;$('#clear').classList.toggle('show',!!v);
  HLT=v.trim().split(/\s+/).filter(Boolean);
  if(filter==='fav'||filter==='recent'||filter==='missing')setChip('all');
  clearTimeout(tmr);tmr=setTimeout(render,90);}
$('#q').addEventListener('input',onInput);
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){openOnSingle=true;clearTimeout(tmr);render();$('#q').blur();}});
$('#clear').onclick=()=>{$('#q').value='';HLT=[];$('#clear').classList.remove('show');render();$('#q').focus();};
$('#chips').onclick=e=>{const c=e.target.closest('.chip');if(c)setFilter(c.dataset.f);};
export function setChip(f){filter=f;document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x.dataset.f===f));}
export function setFilter(f){setChip(f);render();scrollTo({top:0});}
$('#main').addEventListener('click',e=>{
  const s=e.target.closest('[data-star]');
  if(s){e.stopPropagation();const c=s.dataset.star;fav.has(c)?fav.delete(c):fav.add(c);LS.set('fav',[...fav]);s.classList.toggle('on',fav.has(c));
    toast(fav.has(c)?'اتضاف للمفضلة':'اتشال من المفضلة');if(filter==='fav')render();return;}
  const cp=e.target.closest('[data-copy]');if(cp){copy(cp.dataset.copy);return;}
  const dl=e.target.closest('[data-del]');if(dl){missing=missing.filter(m=>m.q!==dl.dataset.del);LS.set('missing',missing);render();return;}
  const c=e.target.closest('.card[data-idx]');if(c)openItem(+c.dataset.idx);
});
export function copy(t){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('اتنسخ: '+t)).catch(()=>{
  const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('اتنسخ: '+t);}catch(e){}a.remove();});}
export function pushRecent(c){recent=[c,...recent.filter(x=>x!==c)].slice(0,50);LS.set('recent',recent);}
export function addMissing(q){if(!missing.some(m=>m.q===q))missing.push({q,t:Date.now()});LS.set('missing',missing);}
$('#exportMissing').onclick=()=>{
  const csv='\ufeffالباركود/الكود,التاريخ\n'+missing.map(m=>`"${m.q}","${new Date(m.t).toLocaleString('ar-EG')}"`).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='اصناف_مش_موجودة.csv';a.click();};
