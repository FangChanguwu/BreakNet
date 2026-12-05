import {pageLight} from './page-light.js';
const url=new URL('./studio.css',import.meta.url).href;
if(![...document.querySelectorAll('link[rel="stylesheet"]')].some(l=>l.href===url))document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:url}));

const ink={N:['#849399','#d0d9db','#fff'],R:['#398ed5','#83ccf1','#d3edf4'],SR:['#8c75b9','#c8b4df','#e9dcef'],SSR:['#bd8730','#edbc51','#ffeeaa'],UR:['#9174da','#77dce9','#f6a4c6','#bba0ef','#efc58a']};
const ranks=['N','R','SR','SSR','UR'];
export const programs={N:{duration:1080,catch:300},R:{duration:1240,catch:360},SR:{duration:1450,catch:430},SSR:{duration:2400,catch:520},UR:{duration:3260,catch:620}};
export function highestRarity(draws){return ranks[draws.reduce((highest,card)=>Math.max(highest,ranks.indexOf(card.rarity)),0)];}
const clamp=t=>Math.min(1,Math.max(0,t));
// Open top / hinged enclosure / double-wing or moving carriage expose the first card at
// different points of the ring-down, without prematurely snapping the mesh to its end pose.
const entrances={v100:.74,v110:.78,v120:.74,v130:.71,v140:.73,v150:.79,v160:.75,v170:.71,v180:.76,v185:.80,v190:.75,v195:.76,v199:.84,v200:.78,v210:.76,v214:.80,v215:.71,v220:.78,v225:.82,v230:.80,v235:.84,v240:.73,v245:.72,v250:.78,v255:.74,v260:.72,v265:.82,v270:.78,standard:.75};
export function receiptBeat(sku){const [id,tier]=String(sku||'standard-mid').split('-');return (entrances[id]||.76)+({low:-.03,mid:0,high:.035}[tier]||0);}
export function openingLight(surface,draws,{openModel,skipModel,sku}={}){
  const stage=surface?.closest('.nb-stage'),media=matchMedia('(prefers-reduced-motion: reduce)');
  if(!stage||document.hidden||media.matches){if(stage)openModel?.(0);skipModel?.();return {finished:Promise.resolve(),land(){},skip(){},stop(){}};}
  const rank=highestRarity(draws),plan=programs[rank],wall=pageLight(stage,rank,ink[rank]),start=performance.now();
  const beat=receiptBeat(sku||stage.querySelector('[data-pack-avatar]')?.dataset.packAvatar);
  let resolve;const finished=new Promise(r=>resolve=r);let frame=0,last=-Infinity,finishTimer=0,resetTimer=0,modelTimer=0,landed=null,ended=false,stopped=false;
  function finish(){if(ended)return;ended=true;resolve();}
  function paint(now){const t=clamp((now-start)/plan.duration),p=clamp((t-.34)/.53),fade=landed===null?1:1-clamp((now-landed)/plan.catch);wall?.draw(t,p,fade);}
  function loop(n){if(stopped)return;if(n-last>=32){paint(n);last=n;}frame=requestAnimationFrame(loop);}
  function stop(){if(stopped)return;stopped=true;cancelAnimationFrame(frame);clearTimeout(finishTimer);clearTimeout(modelTimer);clearTimeout(resetTimer);wall?.remove();skipModel?.();finish();stage.removeEventListener('click',stop);document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',change);}
  function visibility(){if(document.hidden)stop();}function change(){if(media.matches)stop();}function key(e){if(!ended&&e.key==='Escape'){e.preventDefault();stop();}}
  function land(){if(stopped||landed!==null)return;landed=performance.now();paint(landed);resetTimer=setTimeout(stop,Math.max(plan.catch,start+plan.duration-landed));}
  stage.addEventListener('click',stop);document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);media.addEventListener('change',change);
  // Start the real mechanism now, not after a timer. Turn it down to its final pose if
  // the tab missed the last rAF: neither frame rate nor user input can delay the receipt.
  openModel?.(plan.duration);paint(start);frame=requestAnimationFrame(loop);finishTimer=setTimeout(finish,Math.round(plan.duration*beat));modelTimer=setTimeout(()=>{if(!stopped)skipModel?.();},plan.duration);
  return {finished,land,stop,skip:stop};
}
