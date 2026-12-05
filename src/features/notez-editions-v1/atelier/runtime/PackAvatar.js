import { b as defineComponent,r as ref,w as watch,A as onMounted,R as onUnmounted,f as h } from '../index-BNKpMkh4.js';
import { posterURL,colorsFor,splitSKU,material,openingTime } from './edition-style.js';
import {paperFrame} from './open-pose.js';
export {posterURL,colorsFor};
const imageStyle={position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',objectFit:'contain',pointerEvents:'none',userSelect:'none'};
const canvasStyle={position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',touchAction:'none'};
export default defineComponent({name:'NotezPackAvatar',props:{sku:String,base:String,tier:String,opening:Boolean},setup(props,{expose}){
  const box=ref(null),canvas=ref(null),live=ref(false),closed=ref(true);let stage=null,mounted=false,gen=0,flight=null,animation=null,latest='',vis=null;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),current=()=>props.sku||((props.base&&props.tier)?`${props.base}-${props.tier}`:'standard-mid');
  function done(){if(!flight)return;const f=flight;flight=null;animation?.cancel();animation=null;f.resolve();}
  function skip(){stage?.skip();done();}
  function reset(){skip();closed.value=true;stage?.reset();}
  function getMouth(){if(live.value&&stage)return stage.getMouth();const r=box.value?.getBoundingClientRect()||{left:0,top:0,width:0,height:0},x=.50,y=.41;return{x,y,left:r.left+r.width*x,top:r.top+r.height*y};}
  function playOpen(id=current(),duration){
    if(flight)return flight.promise;if(!mounted||!splitSKU(id))return Promise.resolve();if(latest!==id)pick(id);closed.value=false;
    let resolve;const promise=new Promise(r=>{resolve=r;});const me={resolve,promise};flight=me;
    if(live.value&&stage){stage.playOpen(id,duration).then(()=>{if(flight===me)done();});}
    else if(media.matches||document.hidden||!box.value?.getClientRects().length||!box.value.animate)done();
    else{const p=box.value.querySelector('img');if(!p){done();return promise;}const tier=splitSKU(id).tier,frames=Array.from({length:31},(_,i)=>({offset:i/30,transform:paperFrame(i/30,tier)}));animation=p.animate(frames,{duration:duration||openingTime[tier],easing:'linear'});animation.finished.then(()=>{if(flight===me)done();},()=>{});}
    return promise;
  }
  async function bind(key){const expected=stage;live.value=false;const ok=await expected.select(key);if(mounted&&expected===stage&&latest===key){live.value=ok;if(ok&&!closed.value)stage.setProgress(1);}}
  function pick(key=current()){if(!splitSKU(key)||latest===key)return;reset();latest=key;if(stage){void bind(key);}}
  function failed(err){gen++;live.value=false;const s=stage;stage=null;s?.dispose();if(flight)done();if(err)console.warn('Notez 3D 卡包不可用',err);}
  async function mount3D(){const my=++gen;try{const module=await import('./pack-stage.js');if(!mounted||my!==gen||!canvas.value)return;stage=module.createStage(canvas.value);if(stage){await bind(latest||current());}}catch(err){if(mounted)failed(err);}}
  function visibility(){if(document.hidden||media.matches)skip();}
  function keyTurn(e){if(!stage||!closed.value)return;if(['+','=','-'].includes(e.key)){e.preventDefault();stage.magnify(e.key==='-'?.92:1.085);return;}if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();stage.turn(e.key==='ArrowLeft'?-.35:.35);}
  watch(()=>current(),key=>pick(key));onMounted(()=>{mounted=true;pick(current());document.addEventListener('visibilitychange',visibility);media.addEventListener('change',visibility);vis=new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting)||!mounted)return;vis.disconnect();vis=null;void mount3D();});vis.observe(box.value);});
  onUnmounted(()=>{mounted=false;gen++;vis?.disconnect();skip();failed();document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',visibility);});
  const getOpenDuration=()=>live.value?openingTime[splitSKU(current())?.tier]||350:350;
  expose({playOpen,skip,reset,getMouth,getOpenDuration});
  return()=>h('div',{ref:box,class:'nb-pack-avatar',role:'group',style:{position:'relative',width:'100%',height:'100%',minWidth:'0',isolation:'isolate',overflow:'hidden'},'data-pack-avatar':current(),'data-renderer':live.value?'webgl':'poster','data-pose':closed.value?'sealed':'open'},[
    h('img',{src:posterURL(current()),alt:live.value?'':material(current()),draggable:false,style:{...imageStyle,visibility:live.value?'hidden':'visible',transform:!closed.value&&!live.value?paperFrame(1,splitSKU(current())?.tier):'none'}}),
    h('canvas',{ref:canvas,tabindex:live.value?0:null,role:'img','aria-hidden':!live.value,'aria-label':`${material(current())}，拖动或按左右方向键旋转，双指或加减键缩放`,style:{...canvasStyle,visibility:live.value?'visible':'hidden',cursor:closed.value?'grab':'default'},onKeydown:keyTurn,onWebglcontextlost:()=>{if(stage)failed();}})]);
}});
