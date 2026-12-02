// Measurement code shared by the page and the worker (Phase 0 baseline + prototypes of Phase 2)
const QUERIES=['panadol','بانادول','بانادول اكسترا','vitamin d 1000','unifres','سوم باي مي','omega 3','بندول','huggies 4','8809647390282'];
const DATA='../data.pack';
async function loadCurrent(nocache){
  const T={};let t=performance.now();
  const res=await fetch(DATA,nocache?{cache:'no-store'}:{});const buf=await res.arrayBuffer();T.download=performance.now()-t;T.mb=buf.byteLength/1e6;t=performance.now();
  const txt=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();T.gunzip=performance.now()-t;t=performance.now();
  const b=JSON.parse(txt);T.parse=performance.now()-t;t=performance.now();
  ITEMS=b.items;HAY=new Array(ITEMS.length);codeIndex=new Map();
  for(let i=0;i<ITEMS.length;i++){const it=ITEMS[i];codeIndex.set(it[0],i);HAY[i]=' '+norm(it[2])+' '+(it[1]!==it[2]?norm(it[1])+' ':'')+(it[9]?norm(it[9])+' ':'')+it[0]+' ';}
  T.norm=performance.now()-t;t=performance.now();
  bcMap=new Map(b.bc);const itemBc=Array.from({length:ITEMS.length},()=>[]);for(const p of b.bc){if(itemBc[p[1]])itemBc[p[1]].push(p[0]);}
  for(const a of itemBc)a.sort((x,y)=>bcRank(x)-bcRank(y)||x.length-y.length||(x<y?1:x>y?-1:0));
  T.barcodes=performance.now()-t;
  T.prepare=T.gunzip+T.parse+T.norm+T.barcodes;
  return T;
}
function timeAll(fn){const out={};for(const q of QUERIES){const t=performance.now();const r=fn(q);out[q]=[Math.round(performance.now()-t),r.length];}return out;}
let W=null;
function buildW(){const m=new Map();for(let i=0;i<HAY.length;i++){for(const w of HAY[i].trim().split(' ')){if(!w)continue;let a=m.get(w);if(!a)m.set(w,a=[]);if(a[a.length-1]!==i)a.push(i);}}W={words:[...m.keys()],lists:[...m.values()]};}
function wsearch(q){const raw=q.trim();if(/^\d{6,}$/.test(raw)){const i=bcMap.get(raw);if(i!=null)return[i];}
  const toks=norm(raw).split(' ');let acc=null;
  for(const t of toks){const s=new Set();const ws=W.words;for(let j=0;j<ws.length;j++){if(ws[j].indexOf(t)>=0)for(const i of W.lists[j])s.add(i);}
    if(acc===null)acc=s;else{const n=new Set();for(const i of s)if(acc.has(i))n.add(i);acc=n;}if(!acc.size)break;}
  return acc?[...acc]:[];}
function idb(){return new Promise((ok,no)=>{const r=indexedDB.open('bench',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
function idbPut(db,k,v){return new Promise((ok,no)=>{const tx=db.transaction('k','readwrite');tx.objectStore('k').put(v,k);tx.oncomplete=ok;tx.onerror=()=>no(tx.error);});}
function idbGet(db,k){return new Promise((ok,no)=>{const r=db.transaction('k').objectStore('k').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
