// Compares the new worker search (app/src/core.js) with the original search (bench/fns.js, copied from the live index.html)
// on thousands of queries built from the real data. Usage: node tests/search_equiv.mjs [count]
import fs from 'fs';import zlib from 'zlib';import vm from 'vm';
import {build,buildWords,open,search} from '../app/src/core.js';
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync('data.pack')).toString());
// original engine, in its own context with the original globals
const ctx={console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('bench/fns.js','utf8')+`
;var ITEMS,HAY,bcMap,codeIndex;function setup(b){ITEMS=b.items;HAY=new Array(ITEMS.length);codeIndex=new Map();
for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];codeIndex.set(it[0],i);HAY[i]=' '+norm(it[2])+' '+(it[1]!==it[2]?norm(it[1])+' ':'')+(it[9]?norm(it[9])+' ':'')+it[0]+' ';}
bcMap=new Map(b.bc);}`,ctx);
ctx.setup(b);
const idx=build(b).idx;const Cscan=open(idx);buildWords(idx);const C=open(idx); // Cscan = before the word index exists, C = with it
const N=+process.argv[2]||3000;let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n;};
const items=b.items,qs=new Set(['panadol','بانادول','بانادول اكسترا','vitamin d 1000','unifres','سوم باي مي','omega 3','بندول','huggies 4','8809647390282','101914733','xyzqq','كريم','نيفيا','omega','0','a','1','ت','%','vit c','بنادل','pamprs','00101914733','5029053550039','05029053550039','29053550039']);
const word=s=>{const w=s.split(/\s+/).filter(Boolean);return w.length?w[rnd(w.length)]:'';};
while(qs.size<N){const it=items[rnd(items.length)],k=rnd(9);let q;
  if(k===0)q=word(it[1]);else if(k===1)q=word(it[2]);else if(k===2){const w=word(it[1]);q=w.slice(0,1+rnd(Math.max(1,w.length)));}
  else if(k===3)q=word(it[2])+' '+word(it[2]);else if(k===4)q=word(it[1])+' '+word(it[1])+' '+word(it[1]);
  else if(k===5){const w=word(it[2]);const i=rnd(Math.max(1,w.length));q=w.slice(0,i)+w.slice(i+1);} // missing letter
  else if(k===6){const w=word(it[1]);const i=rnd(Math.max(1,w.length));q=w.slice(0,i)+'x'+w.slice(i+1);} // wrong letter
  else if(k===7)q=it[0];else q=b.bc[rnd(b.bc.length)][0];
  if(q&&q.trim())qs.add(q);}
let bad=0,t0=0,t1=0,n=0;
for(const q of qs){let t=performance.now();const a=ctx.search(q);t0+=performance.now()-t;t=performance.now();const c=search(C,q);t1+=performance.now()-t;n++;const d=search(Cscan,q);
  if(d.length!==a.length||d.some((x,i)=>x!==a[i])){bad++;console.log('MISMATCH (scan mode)',JSON.stringify(q));}
  if(a.length!==c.length||a.some((x,i)=>x!==c[i])){bad++;if(bad<=5)console.log('MISMATCH',JSON.stringify(q),a.length,c.length,a.slice(0,5),c.slice(0,5));}}
console.log(`queries ${n} · identical ${n-bad} · different ${bad} · original ${(t0/n).toFixed(1)} ms/query · new ${(t1/n).toFixed(1)} ms/query`);
