// Search engine, used inside the Web Worker.
// The ranking, matching and spelling rules are the original ones from search.js, unchanged.
// What is new: the candidates are taken from a word index (each unique word -> the items that contain it)
// instead of scanning all 108k items; the original scoring then runs on those candidates in the same order,
// so the results and their order are identical.
import {norm,bcRank} from './text.js';

export const isAr=s=>/[ء-ي]/.test(s);
export const skel=s=>s.replace(/[اويىءه]/g,'');

// ---- build: data.pack -> {main: what the page needs, idx: what the worker needs} ----
export function build(b){
  const items=b.items,n=items.length;
  const hay=new Array(n),hayLen=new Uint16Array(n),pm=new Uint8Array(n);
  let nSL=0,nPM=0,nExp=0,nGlob=0,nST=0;
  for(let i=0;i<n;i++){const it=items[i];
    hay[i]=' '+norm(it[2])+' '+(it[1]!==it[2]?norm(it[1])+' ':'')+(it[9]?norm(it[9])+' ':'')+it[0]+' ';
    hayLen[i]=Math.min(65535,hay[i].length);pm[i]=it[12]||0;
    if(it[11])nSL++;if(it[13])nST++;if(it[12])nPM++;if(it[5]==='e')nExp++;else if(it[5]==='g')nGlob++;}
  // barcodes: sorted keys for exact lookup, and each item's own list in the original display order
  const bc=b.bc.slice().sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);
  const bcKeys=bc.map(p=>p[0]).join('\n'),bcVals=Int32Array.from(bc,p=>p[1]);
  const per=Array.from({length:n},()=>[]);for(const p of b.bc){if(per[p[1]])per[p[1]].push(p[0]);}
  for(const a of per)a.sort((x,y)=>bcRank(x)-bcRank(y)||x.length-y.length||(x<y?1:x>y?-1:0));
  const bcOff=new Int32Array(n+1);let s='';const parts=[];let o=0;
  for(let i=0;i<n;i++){bcOff[i]=o;const t=per[i].join('\n');parts.push(t);o+=t.length+1;}bcOff[n]=o;
  const itemBcStr=parts.join('\n');
  const codes=items.map(it=>it[0]).join('\n');
  return {
    main:{items,cats:b.cats||[],built:b.built||'',imgBase:b.imgBase||'',counts:{nSL,nPM,nExp,nGlob,nST},hayLen,itemBcStr,bcOff},
    idx:{hay,hayLen,pm,words:null,skels:null,wOff:null,post:null,bcKeys,bcVals,codes},
  };
}

// word index (same construction as the original wordIndex()): each unique word -> the items containing it
function wordsFrom(hay,wm,from,to){for(let i=from;i<to;i++){for(const w of hay[i].trim().split(' ')){if(!w)continue;let a=wm.get(w);if(!a)wm.set(w,a=[]);if(a[a.length-1]!==i)a.push(i);}}}
// same index, built in slices so searches typed meanwhile are answered between slices
export async function buildWordsAsync(x,pause){
  const hay=x.hay,n=hay.length,wm=new Map();
  for(let i=0;i<n;i+=8000){wordsFrom(hay,wm,i,Math.min(n,i+8000));await pause();}
  finishWords(x,wm);
}
export function buildWords(x){
  const hay=x.hay,n=hay.length,wm=new Map();
  wordsFrom(hay,wm,0,n);
  finishWords(x,wm);
}
function finishWords(x,wm){
  const words=[...wm.keys()],wOff=new Int32Array(words.length+1);let tot=0;
  for(let j=0;j<words.length;j++){wOff[j]=tot;tot+=wm.get(words[j]).length;}wOff[words.length]=tot;
  const post=new Int32Array(tot);for(let j=0;j<words.length;j++)post.set(wm.get(words[j]),wOff[j]);
  x.words=words.join('\n');x.skels=words.map(skel).join('\n');x.wOff=wOff;x.post=post;
}

// ---- open: stored/build output -> in-memory search context ----
export function open(x){
  const codeIndex=new Map();x.codes.split('\n').forEach((c,i)=>codeIndex.set(c,i));
  const C={hay:x.hay,hayLen:x.hayLen,pm:x.pm,words:null,skels:null,wOff:null,post:null,bcKeys:x.bcKeys.split('\n'),bcVals:x.bcVals,codeIndex};
  if(x.words){C.words=x.words.split('\n');C.skels=x.skels.split('\n');C.wOff=x.wOff;C.post=x.post;}
  return C;
}
// until the word index exists: the original scan over all items (identical results, slower)
function allItems(C,toks){
  const out=[];for(let i=0;i<C.hay.length;i++){const h=C.hay[i];let ok=true;for(const t of toks)if(h.indexOf(t)<0){ok=false;break;}if(ok)out.push(i);}
  return out;
}

function bcGet(C,k){let lo=0,hi=C.bcKeys.length-1;while(lo<=hi){const m=(lo+hi)>>1,v=C.bcKeys[m];if(v===k)return C.bcVals[m];if(v<k)lo=m+1;else hi=m-1;}return undefined;}
export function findBarcode(C,raw){
  let i=bcGet(C,raw);if(i!=null)return i;
  if(C.codeIndex.has(raw))return C.codeIndex.get(raw);
  const s=raw.replace(/^0+/,'');i=bcGet(C,s);if(i!=null)return i;
  i=bcGet(C,'0'+raw);if(i!=null)return i;
  return null;
}
// items whose text contains every token (a token has no spaces, so it sits inside one word)
function candidates(C,toks){
  if(!C.words)return allItems(C,toks);
  let acc=null;
  for(const t of toks){
    const mark=new Uint8Array(C.hay.length);let any=false;
    for(let j=0;j<C.words.length;j++){if(C.words[j].indexOf(t)<0)continue;
      for(let k=C.wOff[j],e=C.wOff[j+1];k<e;k++){mark[C.post[k]]=1;}any=true;}
    if(!any)return [];
    if(acc===null)acc=mark;else for(let i=0;i<acc.length;i++)acc[i]&=mark[i];
  }
  const out=[];for(let i=0;i<acc.length;i++)if(acc[i])out.push(i);
  return out;
}
export function search(C,q){
  const raw=(q||'').trim();if(!raw)return[];
  if(/^\d{6,}$/.test(raw)){const i=findBarcode(C,raw);if(i!=null)return[i];}
  const nq=norm(raw);if(!nq)return[];
  const toks=nq.split(' ');
  const res=[];
  for(const i of candidates(C,toks)){
    const h=C.hay[i];let ok=true;
    let score=toks.length<2?0:h.indexOf(' '+nq+' ')>=0?0:h.indexOf(' '+nq)>=0?1:3;
    for(let k=0;k<toks.length;k++){
      const t=toks[k];
      // prefer a whole-word hit, then a word-start hit, then anywhere
      let p=h.indexOf(' '+t+' ');
      if(p>=0){score+=0;continue;}
      p=h.indexOf(' '+t);
      if(p>=0){score+=2;continue;}
      if(h.indexOf(t)<0){ok=false;break;}
      score+=5;
    }
    if(ok)res.push(i*64+Math.min(63,score));
  }
  if(res.length){
    // sort by score, then name length
    res.sort((a,b)=>(a&63)-(b&63)||(C.pm[b>>6]||0)-(C.pm[a>>6]||0)||C.hay[a>>6].length-C.hay[b>>6].length);
    return res.map(x=>x>>6);
  }
  return fuzzy(C,toks);
}
export function lev(a,b,max){
  const m=a.length,n=b.length;if(Math.abs(m-n)>max)return max+1;
  let prev=new Array(n+1);for(let j=0;j<=n;j++)prev[j]=j;
  for(let i=1;i<=m;i++){const cur=new Array(n+1);cur[0]=i;let best=i;const ai=a.charCodeAt(i-1);
    for(let j=1;j<=n;j++){let v=prev[j]+1;const d=cur[j-1]+1;if(d<v)v=d;const e=prev[j-1]+(ai===b.charCodeAt(j-1)?0:1);if(e<v)v=e;cur[j]=v;if(v<best)best=v;}
    if(best>max)return max+1;prev=cur;}
  return prev[n];
}
export function th(t){const n=t.length;return n<=3?0:n<=5?1:n<=8?2:3;}
export function fuzzy(C,toks){
  if(!C.words){const x={hay:C.hay};buildWords(x);C.words=x.words.split('\n');C.skels=x.skels.split('\n');C.wOff=x.wOff;C.post=x.post;}
  let acc=null;
  for(const t of toks){
    const m=th(t),sk=isAr(t)&&skel(t).length>=3?skel(t):'',lim=Math.max(m,sk?1:0);
    const best=new Map();
    for(let j=0;j<C.words.length;j++){const w=C.words[j],ws=C.skels[j];
      let d;
      if(w.includes(t))d=0;
      else if(sk&&ws.startsWith(sk))d=1;
      else if(m===0)continue;
      else{d=lev(t,w,m);if(w.length>t.length){const d2=lev(t,w.slice(0,t.length),m);if(d2<d)d=d2;}}
      if(d>lim)continue;
      for(let k=C.wOff[j],e=C.wOff[j+1];k<e;k++){const i=C.post[k];const o=best.get(i);if(o===undefined||d<o)best.set(i,d);}
    }
    if(acc===null)acc=best;
    else{const nx=new Map();for(const [i,d] of best){const o=acc.get(i);if(o!==undefined)nx.set(i,o+d);}acc=nx;}
    if(!acc.size)return[];
  }
  const out=[...acc];
  out.sort((a,b)=>a[1]-b[1]||(C.pm[b[0]]||0)-(C.pm[a[0]]||0)||C.hay[a[0]].length-C.hay[b[0]].length);
  const cut=out[0][1]+1; // keep only the closest matches, drop noise
  return out.filter(x=>x[1]<=cut).map(x=>x[0]);
}
