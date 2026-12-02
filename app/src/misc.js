import {$} from './state.js';
import {t} from './i18n.js';

/* ---------- misc ---------- */
let tt=null;
export function toast(m){const el=$('#toast');el.textContent=m;el.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>el.classList.remove('show'),1700);}
export function net(){const n=$('#net'),on=navigator.onLine;n.classList.toggle('on',on);n.querySelector('span').textContent=on?t('online'):t('offline');}
addEventListener('online',net);addEventListener('offline',net);net();
// On the very first visit the Service Worker downloads data.pack while it installs. The data is loaded only
// after that (from its copy), so the file is not downloaded twice on a slow connection.
let swDone;export const swReady=new Promise(ok=>{swDone=ok;});
if(!('serviceWorker' in navigator))swDone('none');
else if(navigator.serviceWorker.controller)swDone('controlled');
else setTimeout(()=>swDone('timeout'),120000);
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(r=>{
    const w=r.installing||r.waiting;if(!w){swDone('none');return;}
    w.addEventListener('statechange',()=>{if(w.state==='redundant')swDone('failed');});
  }).catch(()=>swDone('failed'));
  navigator.serviceWorker.addEventListener('controllerchange',()=>swDone('claimed'));
  let reloaded=!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloaded&&!$('#modal').classList.contains('show')){reloaded=true;toast(t('t_updated'));}});}
