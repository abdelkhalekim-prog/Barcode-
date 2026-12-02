// IndexedDB: one record per data version. Both parts are written in one transaction and read in one,
// and the old version is deleted in the same write, so parts of different versions can never be mixed.
const DB='items-db',ST='prepared';
function db(){return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(ST);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('blocked'));});}
export async function getAll(ver){
  const d=await db();
  return new Promise((ok,no)=>{const tx=d.transaction(ST);const s=tx.objectStore(ST);const r=s.get('current');
    r.onsuccess=()=>{const v=r.result;ok(v&&v.ver===ver&&v.main&&v.idx?v:null);};tx.onerror=()=>no(tx.error);}).finally(()=>d.close());
}
export async function putAll(ver,out){
  const d=await db();
  return new Promise((ok,no)=>{const tx=d.transaction(ST,'readwrite');tx.objectStore(ST).put({ver,main:out.main,idx:out.idx,saved:Date.now()},'current');
    tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error||new Error('abort'));}).finally(()=>d.close());
}
