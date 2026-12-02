import {$} from './state.js';
import {render} from './render.js';
import {onInput} from './interactions.js';
import {swReady} from './misc.js';

/* ---------- load ---------- */
// The data is loaded and prepared in a Web Worker (worker/data.worker.js); the page only receives
// what it needs to draw cards and the item sheet. Searches are sent to the worker (searchAsync).
let W=null,seq=0;const waiting=new Map();
export const PERF={};
export function searchAsync(q){return new Promise(ok=>{const id=++seq;waiting.set(id,ok);W.postMessage({t:'search',id,q});});}
export function barcodesOf(idx){const s=globalThis.BCSTR,o=globalThis.BCOFF;if(!s||idx<0||idx>=o.length-1)return[];const t=s.slice(o[idx],o[idx+1]-1);return t?t.split('\n'):[];}
export async function load(){
  const fill=$('#lfill'),ltxt=$('#ltxt');
  const fail=e=>{ltxt.textContent='تعذّر تحميل الداتا — افتح الصفحة تاني وانت متصل بالنت';console.error(e);};
  try{
    // the worker is created only once the Service Worker controls the page, so its download goes through the SW copy
    PERF.sw=await swReady;
    W=new Worker(new URL('./worker/data.worker.js',import.meta.url));
    W.onerror=e=>fail(e.message||e);
    W.postMessage({t:'start',url:new URL('data.pack',location.href).href});
    W.onmessage=e=>{const m=e.data;
      if(m.t==='progress'){fill.style.width=m.pct+'%';if(m.txt==='unpack')ltxt.textContent='جاري فك الضغط…';if(m.txt==='prepare')ltxt.textContent='جاري التجهيز…';return;}
      if(m.t==='result'){const ok=waiting.get(m.id);if(ok){waiting.delete(m.id);PERF.lastSearch=m.ms;ok(m.list);}return;}
      if(m.t==='error'){fail(m.msg);return;}
      if(m.t==='note'){console.warn(m.msg);return;}
      if(m.t==='stored'){Object.assign(PERF,m.T,{stored:true});return;}
      if(m.t==='ready'){const d=m.main;
        ITEMS=d.items;IMGBASE=d.imgBase;BUILT=d.built;CATS=d.cats;HAYLEN=d.hayLen;BCSTR=d.itemBcStr;BCOFF=d.bcOff;
        ({nSL,nPM,nExp,nGlob}=d.counts);
        codeIndex=new Map();for(let i=0;i<ITEMS.length;i++)codeIndex.set(ITEMS[i][0],i);
        Object.assign(PERF,m.T,{ver:m.ver,page:Math.round(performance.now())});globalThis.PERF=PERF;
        fill.style.width='100%';
        $('#subcount').textContent=ITEMS.length.toLocaleString('ar-EG')+' صنف';
        $('#loader').style.opacity=0;setTimeout(()=>{const l=$('#loader');if(l)l.remove();},350);
        const p=new URLSearchParams(location.search).get('q');
        if(p){$('#q').value=p;onInput();}else render();
      }
    };
  }catch(e){fail(e);}
}
