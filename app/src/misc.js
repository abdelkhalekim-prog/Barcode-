import {$} from './state.js';
import {load} from './data.js';

/* ---------- misc ---------- */
let tt=null;
export function toast(m){const el=$('#toast');el.textContent=m;el.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>el.classList.remove('show'),1700);}
export function net(){const n=$('#net'),on=navigator.onLine;n.classList.toggle('on',on);n.textContent=on?'متصل':'أوفلاين';}
addEventListener('online',net);addEventListener('offline',net);net();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});
  let reloaded=!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloaded&&!$('#modal').classList.contains('show')){reloaded=true;toast('تم التحديث لآخر إصدار');}});}
