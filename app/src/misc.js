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
  // a new version took over: load it right away (after the item sheet closes, if one is open),
  // so colleagues never keep running the old page and old data
  let reloaded=!navigator.serviceWorker.controller,pending=false;
  const reload=()=>{if(reloaded)return;if($('#modal').classList.contains('show')){pending=true;return;}reloaded=true;location.reload();};
  navigator.serviceWorker.addEventListener('controllerchange',reload);
  setInterval(()=>{if(pending&&!$('#modal').classList.contains('show'))reload();},1000);
  // an installed app can stay open for days: look for a new version each time it comes back to the screen
  let lastCheck=Date.now();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastCheck>60000){lastCheck=Date.now();
    navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{});}});}
