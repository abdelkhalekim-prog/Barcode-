// Shared constants + the app's shared mutable state.
// Phase 1 keeps the original code unchanged, so the mutable state lives on globalThis exactly as the old single script's globals did.
export const $=s=>document.querySelector(s);
export const VER='٩';
Object.assign(globalThis,{ITEMS:[],IMGBASE:'',BUILT:'',HAYLEN:new Uint16Array(0),BCSTR:'',BCOFF:new Int32Array(0),codeIndex:new Map(),nExp:0,nGlob:0});
export const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
Object.assign(globalThis,{fav:new Set(LS.get('fav',[])),recent:LS.get('recent',[]),missing:LS.get('missing',[])});
Object.assign(globalThis,{filter:'all',lastQ:'',lastRes:[],shown:0,HLT:[],openOnSingle:false});
export const PAGE=40;
// item fields
export const F={code:0,en:1,ar:2,price:3,img:4,type:5,op:6,dp:7,vat:8,brand:9,cat:10,sl:11,pm:12,st:13,pmf:14};
Object.assign(globalThis,{CATS:[],nSL:0,nPM:0,nST:0});
export const VAT=1.15;
