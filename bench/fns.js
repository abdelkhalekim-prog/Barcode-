function norm(s){return (s||'').toString().toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[^a-z0-9\u0621-\u064a.%+]+/g,' ').replace(/\s+/g,' ').trim();}
function bcRank(b){if(b.startsWith('7777'))return 0;if(b.startsWith('8888'))return 1;if(b.startsWith('5555'))return 2;if(b.startsWith('9990'))return 3;if(b.length===13)return 4;return 5;}

function findBarcode(raw){
  let i=bcMap.get(raw);if(i!=null)return i;
  if(codeIndex.has(raw))return codeIndex.get(raw);
  const s=raw.replace(/^0+/,'');i=bcMap.get(s);if(i!=null)return i;
  i=bcMap.get('0'+raw);if(i!=null)return i;
  return null;
}
function search(q){
  const raw=(q||'').trim();if(!raw)return[];
  if(/^\d{6,}$/.test(raw)){const i=findBarcode(raw);if(i!=null)return[i];}
  const nq=norm(raw);if(!nq)return[];
  const toks=nq.split(' ');
  const res=[];
  for(let i=0;i<HAY.length;i++){
    const h=HAY[i];let ok=true;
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
    res.sort((a,b)=>(a&63)-(b&63)||(ITEMS[b>>6][12]||0)-(ITEMS[a>>6][12]||0)||HAY[a>>6].length-HAY[b>>6].length);
    return res.map(x=>x>>6);
  }
  return fuzzy(toks);
}
function lev(a,b,max){
  const m=a.length,n=b.length;if(Math.abs(m-n)>max)return max+1;
  let prev=new Array(n+1);for(let j=0;j<=n;j++)prev[j]=j;
  for(let i=1;i<=m;i++){const cur=new Array(n+1);cur[0]=i;let best=i;const ai=a.charCodeAt(i-1);
    for(let j=1;j<=n;j++){let v=prev[j]+1;const d=cur[j-1]+1;if(d<v)v=d;const e=prev[j-1]+(ai===b.charCodeAt(j-1)?0:1);if(e<v)v=e;cur[j]=v;if(v<best)best=v;}
    if(best>max)return max+1;prev=cur;}
  return prev[n];
}
function th(t){const n=t.length;return n<=3?0:n<=5?1:n<=8?2:3;}
// Arabic spelling skeleton: drop long vowels so «بندول» ≈ «بانادول»
const isAr=s=>/[ء-ي]/.test(s);
const skel=s=>s.replace(/[اويىءه]/g,'');
let WORDS=null;

function wordIndex(){
  // unique words -> items that contain them (built once, on the first misspelled search)
  WORDS=new Map();
  for(let i=0;i<HAY.length;i++){for(const w of HAY[i].trim().split(' ')){if(!w)continue;let a=WORDS.get(w);if(!a)WORDS.set(w,a=[]);if(a[a.length-1]!==i)a.push(i);}}
  WORDS=[...WORDS].map(([w,a])=>[w,skel(w),a]);
}
function fuzzy(toks){
  if(!WORDS)wordIndex();
  let acc=null;
  for(const t of toks){
    const m=th(t),sk=isAr(t)&&skel(t).length>=3?skel(t):'',lim=Math.max(m,sk?1:0);
    const best=new Map();
    for(const [w,ws,items] of WORDS){
      let d;
      if(w.includes(t))d=0;
      else if(sk&&ws.startsWith(sk))d=1;
      else if(m===0)continue;
      else{d=lev(t,w,m);if(w.length>t.length){const d2=lev(t,w.slice(0,t.length),m);if(d2<d)d=d2;}}
      if(d>lim)continue;
      for(const i of items){const o=best.get(i);if(o===undefined||d<o)best.set(i,d);}
    }
    if(acc===null)acc=best;
    else{const nx=new Map();for(const [i,d] of best){const o=acc.get(i);if(o!==undefined)nx.set(i,o+d);}acc=nx;}
    if(!acc.size)return[];
  }
  const out=[...acc];
  out.sort((a,b)=>a[1]-b[1]||(ITEMS[b[0]][12]||0)-(ITEMS[a[0]][12]||0)||HAY[a[0]].length-HAY[b[0]].length);
  const cut=out[0][1]+1; // keep only the closest matches, drop noise
  return out.filter(x=>x[1]<=cut).map(x=>x[0]);
}
