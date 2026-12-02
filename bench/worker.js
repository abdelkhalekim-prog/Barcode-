importScripts('fns.js');let ITEMS,HAY,bcMap,codeIndex;importScripts('bench.js');
loadCurrent(false).then(T=>postMessage(T),e=>postMessage({error:String(e)}));
