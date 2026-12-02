// Web Worker: loads data.pack, prepares it once per data version, keeps it in IndexedDB, answers searches.
// Nothing here touches the page, so the screen never freezes while it works.
import {build,buildWordsAsync,search} from '../core.js';
import {open} from '../core.js';
import {getAll,putAll} from './store.js';

let C=null;
const say=(pct,txt)=>postMessage({t:'progress',pct,txt});
const now=()=>performance.now();

async function sha(buf){
  if(self.crypto&&crypto.subtle){const h=await crypto.subtle.digest('SHA-256',buf);return 's:'+[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);}
  // no WebCrypto (plain http): FNV-1a over every byte + the length
  const u=new Uint8Array(buf);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,0x01000193);}return 'f:'+(h>>>0).toString(16)+'-'+u.length;}

async function start(url){
  const T={};const t0=now();let t=t0;const lap=k=>{const n=now();T[k]=Math.round(n-t);t=n;};
  // 1. the data file (from the Service Worker cache once the app is installed)
  const res=await fetch(url);if(!res.ok)throw new Error('data.pack '+res.status);
  // 2. the version. The server's ETag (or Last-Modified) + size identify the exact file; the copy kept by the
  //    Service Worker keeps the same headers. Prepared data is used only when it was made from that same file,
  //    so parts of two versions can never be mixed.
  const hv=res.headers.get('ETag')||res.headers.get('Last-Modified');
  const len=+res.headers.get('Content-Length')||0;
  let ver=hv?'h:'+hv+':'+len:null;
  let rec=null;
  if(ver){try{rec=await getAll(ver);}catch(e){}}
  lap('check');
  if(rec){
    try{res.body.cancel();}catch(e){}
    T.source='cache';say(85,'');
    C=open(rec.idx);lap('open');
    postMessage({t:'ready',main:rec.main,T,ver});
    return;
  }
  const reader=res.body.getReader();let got=0;const chunks=[];const total=len||6300000;
  for(;;){const{done,value}=await reader.read();if(done)break;chunks.push(value);got+=value.length;say(Math.min(55,got/total*55),'');}
  const blob=new Blob(chunks);lap('download');
  if(!ver){ver=await sha(await blob.arrayBuffer());lap('hash');}
  T.source='build';say(60,'unpack');
  const txt=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();lap('gunzip');
  say(70,'prepare');
  const b=JSON.parse(txt);lap('parse');
  const out=build(b);lap('prepare');
  C=open(out.idx);
  postMessage({t:'ready',main:out.main,T,ver});
  // 3. after the app is usable: the word index (until it is ready, the search scans all items, as before),
  //    then keep everything for the next open. A failure here only means a slower next open.
  await buildWordsAsync(out.idx,()=>new Promise(r=>setTimeout(r,0)));
  C.words=out.idx.words.split('\n');C.skels=out.idx.skels.split('\n');C.wOff=out.idx.wOff;C.post=out.idx.post;T.words=Math.round(now()-t);
  try{await putAll(ver,out);}catch(e){postMessage({t:'note',msg:'idb-save-failed '+e});}
  postMessage({t:'stored',T});
}

onmessage=e=>{
  const m=e.data;
  if(m.t==='start'){start(m.url).catch(err=>postMessage({t:'error',msg:String(err&&err.stack||err)}));return;}
  if(m.t==='search'){
    if(!C){postMessage({t:'result',id:m.id,q:m.q,list:[],notReady:true});return;}
    const t=now();const list=search(C,m.q);
    postMessage({t:'result',id:m.id,q:m.q,list,ms:now()-t});
  }
};
