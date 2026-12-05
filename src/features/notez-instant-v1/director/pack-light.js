import {pageLight} from '../notez-editions-v1/page-light.js';
import {openingTime} from '../notez-editions-v1/edition-style.js';
for(const f of ['../notez-editions-v1/studio.css','./rarity.css','./mobile-header.css']){const href=new URL(f,import.meta.url).href;if(![...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.href===href))document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href}));}
const ink={N:['#849399','#d0d9db','#fff'],R:['#398ed5','#83ccf1','#d3edf4'],SR:['#8c75b9','#c8b4df','#e9dcef'],SSR:['#bd8730','#edbc51','#ffeeaa'],UR:['#9174da','#77dce9','#f6a4c6','#bba0ef','#efc58a']}, ranks=Object.keys(ink);
const times={N:1080,R:1240,SR:1450},intro={SSR:880,UR:980};const clamp=n=>Math.max(0,Math.min(1,n));
export const highestRarity=draws=>ranks[draws.reduce((a,c)=>Math.max(a,ranks.indexOf(c.rarity)),0)];
const entrances={v100:.74,v110:.78,v120:.74,v130:.71,v140:.73,v150:.79,v160:.75,v170:.71,v180:.76,v185:.80,v190:.75,v195:.76,v199:.84,v200:.78,v210:.76,v214:.80,v215:.71,v220:.78,v225:.82,v230:.80,v235:.84,v240:.73,v245:.72,v250:.78,v255:.74,v260:.72,v265:.82,v270:.78,standard:.75};
export function receiptBeat(sku){const [id,tier]=String(sku||'standard-mid').split('-');return (entrances[id]||.76)+({low:-.03,mid:0,high:.035}[tier]||0);}
function headline(stage,rank,ms){
  const layer=document.createElement('div');layer.className='ni-rank-flight';layer.dataset.rarity=rank;layer.setAttribute('aria-hidden','true');
  const mark=document.createElement('div');mark.className='ni-rank-mark';const word=document.createElement('strong');word.textContent=rank;mark.append(word);layer.append(mark);document.body.append(layer);
  const r=stage.getBoundingClientRect(),cx=r.left+r.width*.5;mark.style.left=cx+'px';mark.style.top=Math.min(innerHeight*.53,Math.max(85,r.top+r.height*.19))+'px';
  const transform=dx=>`translate3d(calc(-50% + ${dx}px),-50%,0) skewX(-11deg)`, w=mark.offsetWidth;
  const anim=mark.animate([{offset:0,transform:transform(innerWidth-cx+w*.65),opacity:.8,easing:'cubic-bezier(.08,.68,.25,1)'},{offset:.37,transform:transform(11),opacity:1,easing:'linear'},{offset:.68,transform:transform(-8),opacity:1,easing:'cubic-bezier(.65,.03,.98,.52)'},{offset:1,transform:transform(-cx-w*.70),opacity:.78}],{duration:ms,fill:'both'});
  return ()=>{anim.cancel();layer.remove();};
}
export function openingLight(surface,draws,{openModel,skipModel,rumble,sku}={}){
  const stage=surface?.closest('.nb-stage'),media=matchMedia('(prefers-reduced-motion: reduce)');
  if(!stage||document.hidden||media.matches){openModel?.(0);skipModel?.();return {finished:Promise.resolve(),land(){},skip(){},stop(){}};}
  const rank=highestRarity(draws),id=sku||stage.querySelector('[data-pack-avatar]')?.dataset.packAvatar||'standard-mid',pre=intro[rank]||0,ms=times[rank]||openingTime[id.split('-')[1]]||1100,wall=pageLight(stage,rank,ink[rank]);
  let resolve;const finished=new Promise(r=>resolve=r);let stopped=false,revealed=false,opened=false,shaking=false,removeWord=null,frame=0,last=-Infinity,start=performance.now(),openedAt=0,landed=null;const timers=[];
  const later=(fn,t)=>timers.push(setTimeout(fn,Math.max(0,t)));
  const reveal=()=>{if(!revealed){revealed=true;resolve();}};
  function clearPrelude(){if(removeWord){removeWord();removeWord=null;}if(shaking){rumble?.(false,rank);shaking=false;}}
  function open(){if(stopped||opened)return;clearPrelude();opened=true;openedAt=performance.now();openModel?.(ms);later(reveal,ms*receiptBeat(id));later(()=>skipModel?.(),ms);}
  function paint(now){if(stopped)return;const t=clamp((now-start)/(pre+ms)),fade=landed===null?1:1-clamp((now-landed)/350);if(now-last>=32){wall?.draw(t,clamp((t-.34)/.53),fade);last=now;}frame=requestAnimationFrame(paint);}
  function stop(){if(stopped)return;stopped=true;for(const t of timers)clearTimeout(t);cancelAnimationFrame(frame);clearPrelude();if(!opened)openModel?.(0);skipModel?.();wall?.remove();reveal();stage.removeEventListener('click',stop);document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',visibility);}
  function visibility(){if(document.hidden||media.matches)stop();}function key(e){if(!revealed&&e.key==='Escape'){e.preventDefault();stop();}}
  function land(){if(stopped||landed!==null)return;landed=performance.now();later(stop,Math.max(350,openedAt+ms-landed));}
  stage.addEventListener('click',stop);document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);media.addEventListener('change',visibility);
  if(pre){shaking=true;rumble?.(true,rank);removeWord=headline(stage,rank,pre);later(open,pre);}else open();paint(start);
  return {finished,land,skip:stop,stop};
}
