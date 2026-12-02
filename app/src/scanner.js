import {$} from './state.js';
import {render} from './render.js';
import {setChip} from './interactions.js';
import {toast} from './misc.js';
import {t} from './i18n.js';

/* ---------- scanner ---------- */
let stream=null,scanning=false,zx=null,track=null;
$('#scan').onclick=openScanner;$('#closeScan').onclick=()=>history.back();
export async function openScanner(){
  $('#scanner').classList.add('show');history.pushState({s:1},'');$('#scanHint').textContent=t('scan_hint');
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}});
    const v=$('#video');v.srcObject=stream;await v.play();scanning=true;
    track=stream.getVideoTracks()[0];
    try{const c=track.getCapabilities&&track.getCapabilities();if(c&&c.torch)$('#torch').style.display='grid';
      if(c&&c.focusMode&&c.focusMode.includes('continuous'))track.applyConstraints({advanced:[{focusMode:'continuous'}]});}catch(e){}
    if('BarcodeDetector' in window){
      const det=new BarcodeDetector({formats:['ean_13','ean_8','code_128','code_39','upc_a','upc_e','itf','codabar','qr_code','data_matrix']});
      const loop=async()=>{if(!scanning)return;try{const r=await det.detect(v);if(r.length)return onScan(r[0].rawValue);}catch(e){}setTimeout(loop,80);};loop();
    }else{
      await loadScript('zxing.min.js');
      zx=new ZXing.BrowserMultiFormatReader();
      zx.decodeFromVideoElementContinuously(v,(r)=>{if(r&&scanning)onScan(r.getText());});
    }
  }catch(e){$('#scanHint').textContent=t('scan_fail');console.error(e);}
}
export function loadScript(src){return new Promise((ok,no)=>{if(window.ZXing)return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s);});}
$('#torch').onclick=async function(){if(!track)return;const on=!this.classList.contains('on');try{await track.applyConstraints({advanced:[{torch:on}]});this.classList.toggle('on',on);}catch(e){}};
export function onScan(val){
  if(!scanning)return;scanning=false;
  navigator.vibrate&&navigator.vibrate(70);
  history.back();
  setTimeout(async()=>{$('#q').value=val;HLT=[];$('#clear').classList.add('show');document.body.classList.add('q');setChip('all');lastQ='';openOnSingle=true;await render();
    if(!lastRes.length)toast(t('t_nf'));},60);
}
export function closeScanner(){
  if(!$('#scanner').classList.contains('show'))return;
  scanning=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
  if(zx){try{zx.reset();}catch(e){}zx=null;}
  $('#video').srcObject=null;$('#torch').style.display='none';$('#torch').classList.remove('on');
  $('#scanner').classList.remove('show');
}
