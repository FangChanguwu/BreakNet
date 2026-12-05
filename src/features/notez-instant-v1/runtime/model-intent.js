// Shelf/bag entry point. This module intentionally does not download Vue or Three.
import {splitSKU} from '../notez-editions-v1/edition-style.js';
export const modelURL=k=>new URL('../notez-editions-v1/models/'+k+'.glb',import.meta.url).href;
export const turnURL=k=>new URL('./turn/'+k+'.webp',import.meta.url).href;
const network=()=>navigator.connection||{},slow=()=>network().saveData||/2g/.test(network().effectiveType||'');
const slots=new Map(),resident=new Map();let selected='',guess='',timer=0,generation=0,expires=0;
const valid=k=>!!splitSKU(k);
function boundSlots(){let list=[...slots.values()].filter(e=>e.data);while(list.length>2||list.length>1&&list.reduce((sum,e)=>sum+e.data.byteLength,0)>10*1024*1024){const i=list.findIndex(e=>e.key!==selected);if(i===-1)break;remove(list.splice(i,1)[0].key);}}
function remove(k){const e=slots.get(k);if(!e)return;slots.delete(k);if(!e.data)e.ctrl.abort();}
function cancelGuess(){generation++;clearTimeout(timer);timer=0;if(guess&&guess!==selected)remove(guess);guess='';}
function wake(key,priority,force=false){if(!force&&resident.has(key))return;const old=slots.get(key);if(old)return old;const ctrl=new AbortController(),e={key,ctrl,data:null,promise:null};slots.set(key,e);
  e.promise=fetch(modelURL(key),{priority,signal:ctrl.signal,credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('GLB '+r.status);return r.arrayBuffer();}).then(buffer=>{if(slots.get(key)===e){e.data=buffer;boundSlots();}return buffer;},err=>{if(slots.get(key)===e)slots.delete(key);throw err;});
  e.promise.catch(()=>{});return e;
}
function choose(key){if(selected===key){if(guess===key){clearTimeout(timer);timer=0;guess='';}return;}const previous=selected;selected=key;generation++;clearTimeout(timer);timer=0;if(guess&&guess!==key&&!slots.get(guess)?.data)remove(guess);guess='';if(previous&&previous!==key&&!slots.get(previous)?.data)remove(previous);}
export function warmModel(key,mode='intent'){
  if(!valid(key)||document.hidden)return;
  if(mode==='current'){clearTimeout(expires);choose(key);wake(key,'high');return;}
  if(key===selected||resident.has(key)||slots.get(key)?.data||slow())return;
  if(guess===key)return;cancelGuess();guess=key;const seq=generation;
  const start=()=>{if(seq!==generation||document.hidden||guess!==key||slow())return;const curr=slots.get(selected);if(curr&&!curr.data){curr.promise.then(start,()=>{});return;}if(!resident.has(key))wake(key,'low');};
  timer=setTimeout(()=>{timer=0;start();},mode==='neighbor'?850:95);
}
export function cancelWarm(key){if(key===guess&&key!==selected)cancelGuess();}
export function selectModel(key){choose(key);}
export function readModel(key){choose(key);const e=slots.get(key)||wake(key,'high',true);return e.promise;}
export function retainModel(key){resident.set(key,(resident.get(key)||0)+1);const e=slots.get(key);if(e?.data)slots.delete(key);}
export function releaseModel(key){const n=resident.get(key)||0;if(n<=1)resident.delete(key);else resident.set(key,n-1);}
export function leaveModel(key){if(key!==selected)return;selected='';cancelGuess();clearTimeout(expires);for(const [k,e] of slots)if(!e.data)remove(k);expires=setTimeout(()=>{if(!selected)for(const k of [...slots.keys()])remove(k);},5000);}

// One gesture owner from the first poster frame through the live renderer. Native wheel
// scrolling remains available unless the stage has focus or the user is pinch-zooming.
export function bindGestures(el,{enabled,turn,zoom,grab,release}){
  const points=new Map();let pointer=null,distance=0;
  const space=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  function down(e){if(!enabled()||e.button!==0)return;el.focus?.({preventScroll:true});points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{el.setPointerCapture(e.pointerId);}catch{}if(points.size===1){pointer=e.pointerId;grab?.();}else{pointer=null;distance=space();}}
  function move(e){const before=points.get(e.pointerId);if(!before||!enabled())return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size>=2){const n=space();if(n&&distance)zoom(n/distance);distance=n;return;}if(pointer===e.pointerId)turn((e.clientX-before.x)*.012,(e.clientY-before.y)*.004);}
  function up(e){if(!points.delete(e.pointerId))return;if(!points.size){pointer=null;distance=0;release?.();}else{pointer=points.size===1?points.keys().next().value:null;distance=space();}}
  function wheel(e){if(!enabled()||(!e.ctrlKey&&document.activeElement!==el))return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0017));}
  function key(e){if(!enabled())return;switch(e.key){case 'ArrowLeft':turn(-Math.PI/4,0);break;case 'ArrowRight':turn(Math.PI/4,0);break;case '+':case '=':zoom(1.085);break;case '-':zoom(.92);break;default:return;}e.preventDefault();}
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up,keydown:key};for(const [n,f]of Object.entries(events))el.addEventListener(n,f);el.addEventListener('wheel',wheel,{passive:false});
  return()=>{for(const [n,f]of Object.entries(events))el.removeEventListener(n,f);el.removeEventListener('wheel',wheel);for(const id of points.keys())try{el.releasePointerCapture(id);}catch{}if(points.size)release?.();points.clear();};
}
