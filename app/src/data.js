import {$} from './state.js';
import {bcRank,norm} from './text.js';
import {wordIndex} from './search.js';
import {render} from './render.js';
import {onInput} from './interactions.js';

/* ---------- load ---------- */
export async function load(){
  const fill=$('#lfill'),ltxt=$('#ltxt');
  try{
    const res=await fetch('data.pack');
    const len=+res.headers.get('Content-Length')||6000000;
    const reader=res.body.getReader();let got=0,chunks=[];
    for(;;){const{done,value}=await reader.read();if(done)break;chunks.push(value);got+=value.length;fill.style.width=Math.min(60,got/len*60)+'%';}
    ltxt.textContent='جاري فك الضغط…';fill.style.width='70%';
    const txt=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    ltxt.textContent='جاري التجهيز…';fill.style.width='85%';
    await new Promise(r=>setTimeout(r,20));
    const b=JSON.parse(txt);
    ITEMS=b.items;IMGBASE=b.imgBase||'';BUILT=b.built||'';CATS=b.cats||[];
    HAY=new Array(ITEMS.length);
    for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];codeIndex.set(it[0],i);
      HAY[i]=' '+norm(it[2])+' '+(it[1]!==it[2]?norm(it[1])+' ':'')+(it[9]?norm(it[9])+' ':'')+it[0]+' ';
      if(it[11])nSL++;if(it[12])nPM++;
      if(it[5]==='e')nExp++;else if(it[5]==='g')nGlob++;}
    bcMap=new Map(b.bc);
    itemBc=Array.from({length:ITEMS.length},()=>[]);
    for(const p of b.bc){if(itemBc[p[1]])itemBc[p[1]].push(p[0]);}
    // internal barcodes are numbered in order of creation: show the newest first (older ones may be expired)
    for(const a of itemBc)a.sort((x,y)=>bcRank(x)-bcRank(y)||x.length-y.length||(x<y?1:x>y?-1:0));
    fill.style.width='100%';
    $('#subcount').textContent=ITEMS.length.toLocaleString('ar-EG')+' صنف';
    $('#loader').style.opacity=0;setTimeout(()=>$('#loader').remove(),350);
    // prepare the misspelling index in the background so the first typo search is quick
    setTimeout(()=>{if(!WORDS)wordIndex();},1500);
    const p=new URLSearchParams(location.search).get('q');
    if(p){$('#q').value=p;onInput();}else render();
  }catch(e){ltxt.textContent='تعذّر تحميل الداتا — افتح الصفحة تاني وانت متصل بالنت';console.error(e);}
}
