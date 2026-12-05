import { b as component, r as ref, f as create, a as computed, q as nextTick, A as onMounted, o as onUnmount, w as watch,n as Teleport } from '../index-BNKpMkh4.js';
import { h as http } from '../http-51CftQgW.js';
import { box, retryable } from '../notez-bag-v3/bag-receipts.js';
import {posterURL,colorsFor,designFor,splitSKU} from '../notez-editions-v1/edition-style.js';
import {warmModel,cancelWarm} from './model-intent.js';
import {captureClaim,claimFlights} from './claim-flight.js';
import { openingLight } from './pack-light.js';
import {arcadeTools,useArcadePage,openShopLink} from './arcade.js';
export {ArcadeHeader} from './arcade.js';

const api='/game/notez/bag';
const h=(tag,props,child)=>create(tag,props,child?.__v_isVNode?[child]:child);
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const button=(text,props={})=>h('button',{type:'button',...props},text);
function tierName(id){const spec=splitSKU(id);if(!spec)return '历史卡包';const {base,tier}=spec;return base==='standard'?({low:'普通包',mid:'精选普通包',high:'超大普通包'}[tier]):designFor(base).name+({low:'包',mid:'精选包',high:'超大包'}[tier]);}
const textOf=(error,def)=>{const d=error?.response?.data?.detail;return typeof d==='string'?d:error?.message==='Network Error'?'网络暂不可用':def;};
function css(){if(document.querySelector('[data-notez-bag-css]'))return;const el=document.createElement('link');el.rel='stylesheet';el.href=new URL('../notez-editions-v1/room.css',import.meta.url).href;el.dataset.notezBagCss='';document.head.append(el);}
const motionVars=(p)=>{const c=colorsFor(p?.id||'standard-low');return {'--bag-tone':c[0],'--bag-mate':c[1],'--bag-pip':c[2]};};
function envelope(res){const e=res?.data;if(e?.returnCode!==0||!Array.isArray(e?.data?.bag?.packs)||!e.data.profile)throw Error('背包数据未能载入');return e.data;}
const knownKinds=new Set(['open','ack','claim','choose','shop/claim','rewards/claim']);
const standardSizes={'standard-low':1,'standard-mid':3,'standard-high':10};
function batchLimit(pack){const size=standardSizes[pack?.id];return size&&size===pack.cardsPerPack&&pack.canOpen!==false&&Number.isInteger(pack.quantity)?Math.min(10,Math.floor(50/size),pack.quantity):0;}
function isBatch(p){return p?.packCount>1&&standardSizes[p.packId]===p.cardsPerPack&&p.draws.length===p.packCount*p.cardsPerPack;}

export function useBag({props,account,Card,Mark,Back,uuid}){
  let light=null;
  function stopLight(){light?.stop();light=null;}
  css();const owner=account(),save=box(owner),bag=ref(null),profile=ref(null),want=ref(save.get().selected||''),loading=ref(true),busy=ref(false),error=ref(''),queued=ref(save.get().op||null),phase=ref('load'),pos=ref(0),animation=ref(false),enterKey=ref(0),pending=ref(null),candidate=ref(''),stage=ref(null),avatar=ref(null),av=ref(null),shelf=ref(null),slice=ref(null),mouth=ref({x:0,y:70}),heldModel=ref(null),gifts=ref(null),focusTarget=ref(null);
  const page=useArcadePage(),clock=ref(0),now=ref(Date.now()),notice=ref('');let Av=null,alive=true,readSeq=0,run=0,supplyTimer=0,giftTimer=0,advanceTimer=0,clockTimer=0,loadingAvatar,tabChannel=null;
  const flights=claimFlights();function clearCelebration(){flights.stop();clearTimeout(giftTimer);notice.value='';}
  if(queued.value&&!knownKinds.has(queued.value.kind)){queued.value=null;save.patch({op:null});}
  const owned=computed(()=>bag.value?.packs.filter(p=>p.quantity>0)||[]);
  const current=computed(()=>owned.value.find(p=>p.id===want.value)||owned.value[0]);
  const blocked=computed(()=>busy.value||props.busy||props.pending||!!queued.value);
  const plan=ref(null),sheetAll=ref(false),batchTrigger=ref(null),planGroup=ref(null),summaryPane=ref(null);
  // A store or codex visit only needs the poster. Never wander through the inventory preloading meshes.
  let hint='',hoverTimer=0;const hasHover=matchMedia('(any-hover: hover) and (any-pointer: fine)');
  function clearHint(){clearTimeout(hoverTimer);if(hint)cancelWarm(hint);hint='';}
  function warmCurrent(){const id=current.value?.id;if(!id||!alive||document.hidden||page.value!=='draw'||phase.value!=='idle')return;
    warmModel(id,'current');void loadAvatar();}
  function intent(id,hover=false){if(!alive||document.hidden||page.value!=='draw'||phase.value!=='idle'||blocked.value||current.value?.id===id||!owned.value.some(p=>p.id===id))return;
    if(hover&&!hasHover.matches)return;if(hint!==id)clearHint();hint=id;clearTimeout(hoverTimer);
    if(!hover){warmModel(id,'intent');return;}hoverTimer=setTimeout(()=>{if(hint===id&&!document.hidden)warmModel(id,'intent');},100);}
  function endIntent(id){if(hint===id)clearHint();}
  const focusEl=el=>nextTick(()=>el.value?.focus?.({preventScroll:true}));
  function closePlan(restore=false){plan.value=null;if(restore)focusEl(batchTrigger);}
  function openPlan(){const p=current.value;if(blocked.value||phase.value!=='idle'||batchLimit(p)<2)return;plan.value={sku:p.id,opened:p.openCount,count:2};focusEl(planGroup);}
  function adjustPlan(n){const q=plan.value,max=batchLimit(current.value);if(q&&max>=2)q.count=Math.max(2,Math.min(n,max));}
  function submitPlan(){const q=plan.value,p=current.value;if(!q||blocked.value)return;if(q.sku!==p?.id||q.opened!==p?.openCount||q.count>batchLimit(p)){closePlan();return;}closePlan();void act('open',{packId:q.sku,expectedOpened:q.opened,count:q.count});}
  function setSelection(id){if(!owned.value.some(p=>p.id===id))return;want.value=id;save.patch({selected:id});}
  function loadAvatar(){if(Av)return Promise.resolve();if(!loadingAvatar)loadingAvatar=import('./PackAvatar.js').then(m=>{Av=m.default;av.value=true;}).catch(()=>{/* Poster and fold remain interactive if the GPU module is unavailable. */}).finally(()=>loadingAvatar=null);return loadingAvatar;}
  function continueTimer(){clearTimeout(supplyTimer);const at=Date.parse(bag.value?.shop?.nextAt||'');if(!Number.isFinite(at)||!alive)return;const t=Math.max(800,at-Date.now()-clock.value+250);supplyTimer=setTimeout(()=>{if(!document.hidden&&!busy.value)void load(false);},Math.min(t,2147483647));}
  function syncClock(){clearInterval(clockTimer);now.value=Date.now();if(page.value==='shop'&&!document.hidden)clockTimer=setInterval(()=>now.value=Date.now(),1000);}
  function localProgress(){const p=save.get().revealed;return p?.id===pending.value?.id?Math.min(Math.max(0,p.index|0),pending.value.draws.length-1):0;}
  function apply(data,mode='read'){
    if(!alive||account()!==owner)return;
    if(!data.bag||!data.profile)throw Error('背包数据未能载入');
    const b=data.bag;bag.value=b;profile.value=data.profile;props.bagCommit?.(data.profile,data.draws||b.pending?.draws||[]);clock.value=Date.parse(b.shop.serverNow)-Date.now();now.value=Date.now();
    if(!b.inheritance&&b.pending?.id&&!Array.isArray(b.pending.draws))throw Error('待揭曲卡未能载入');
    if(mode!=='unpack'){
      if(b.inheritance){gifts.value=b.inheritance;phase.value='inherit';}
      else if(b.pending?.id&&b.pending.draws?.length){const same=pending.value?.id===b.pending.id;pending.value=b.pending;if(!same||phase.value!=='cards'){pos.value=localProgress();sheetAll.value=isBatch(b.pending)&&save.get().revealed?.id===b.pending.id&&save.get().revealed?.all===true;phase.value='cards';enterKey.value++;}}
      else if(data.profile.pendingPack?.candidates?.length){candidate.value='';phase.value='choose';}
      else{pending.value=null;heldModel.value=null;sheetAll.value=false;phase.value='idle';}
    }
    if(plan.value){const q=plan.value,p=current.value;if(phase.value!=='idle'||p?.id!==q.sku||p?.openCount!==q.opened||q.count>batchLimit(p))closePlan();}
    const op=queued.value;
    const due=new Set([...(b.rewardBook?.level?.ready||[]),...(b.rewardBook?.codex?.ready||[])].map(x=>x.id));const stock=new Set(b.shop.items.flatMap(p=>p.stockIds));
    if(op&&(op.kind==='open'&&(b.pending?.id===op.body.requestId||b.packs.some(p=>p.id===op.body.packId&&p.openCount>op.body.expectedOpened))||op.kind==='ack'&&(op.body.kind==='inheritance'?!b.inheritance:b.pending?.id!==op.body.id)||op.kind==='choose'&&b.pending?.id===op.body.requestId||op.kind==='claim'&&!due.has(op.body.rewardId)||op.kind==='rewards/claim'&&op.body.rewardIds.every(id=>!due.has(id))||op.kind==='shop/claim'&&op.body.stockIds.every(id=>!stock.has(id)))){queued.value=null;save.patch({op:null});}
    if(!want.value&&current.value)want.value=current.value.id;
    if(mode!=='unpack')warmCurrent();
    continueTimer();
  }
  async function load(show=true){if(!alive||busy.value)return;if(!owner||account()!==owner){error.value='请先登录';loading.value=false;return;}const seq=++readSeq;if(show)loading.value=true;
    try{const data=envelope(await http.get(api,{timeout:15000}));if(!alive||seq!==readSeq||busy.value||account()!==owner)return;error.value='';apply(data);}
    catch(e){if(alive&&seq===readSeq&&!busy.value){error.value=textOf(e,'卡包服务暂时无法连接');if(!document.hidden&&bag.value?.shop?.nextAt){clearTimeout(supplyTimer);supplyTimer=setTimeout(()=>load(false),12000);}}}finally{if(alive&&seq===readSeq)loading.value=false;}}
  function startAfterTick(p){pending.value=p;pos.value=localProgress();const saved=save.get().revealed;sheetAll.value=isBatch(p)&&saved?.id===p.id&&saved.all===true;phase.value='cards';animation.value=true;enterKey.value++;clearTimeout(advanceTimer);advanceTimer=setTimeout(()=>{animation.value=false;if(page.value==='draw')focusTarget.value?.focus?.({preventScroll:true});},reduce()?0:260);}
  function mouthSnapshot(){const b=stage.value?.getBoundingClientRect(),m=avatar.value?.getMouth?.();mouth.value=b&&m&&Number.isFinite(m.left)&&Number.isFinite(m.top)?{x:Math.round(m.left-(b.left+b.width/2)),y:Math.round(m.top-(b.top+b.height/2))}:{x:0,y:68};}
  async function unpack(pack){
    const id=++run;stopLight();phase.value='opening';await nextTick();
    if(!alive||id!==run)return;
    const model=avatar.value;
    const show=openingLight(stage.value,pack.draws,{
      sku:heldModel.value?.id||pack.packId,
      rumble:(on,rank)=>model?.rumble?.(on,rank),
      openModel:ms=>model?.playOpen?.(heldModel.value?.id,ms),
      skipModel:()=>model?.skip?.(),
    });
    light=show;await show.finished;
    if(!alive||id!==run)return;
    mouthSnapshot();startAfterTick(pack);await nextTick();if(page.value==='draw'&&!document.hidden&&light===show)show.land();
  }
  function next(){if(phase.value!=='cards'||animation.value||busy.value||queued.value||!pending.value)return;stopLight();const p=pending.value;if(pos.value+1>=p.draws.length){void act('ack',{kind:'opening',id:p.id});return;}animation.value=true;clearTimeout(advanceTimer);const n=pos.value+1;pos.value=n;enterKey.value++;save.patch({revealed:{id:p.id,index:n}});advanceTimer=setTimeout(()=>{animation.value=false;focusTarget.value?.focus?.({preventScroll:true});},reduce()?0:210);}
  function viewAll(on){const p=pending.value;if(!p||phase.value!=='cards'||blocked.value||!isBatch(p))return;stopLight();sheetAll.value=on;save.patch({revealed:{id:p.id,index:pos.value,all:on}});focusEl(on?summaryPane:focusTarget);}
  function collectAll(){const p=pending.value;if(!sheetAll.value||!isBatch(p)||blocked.value)return;void act('ack',{kind:'opening',id:p.id});}
  function seenInheritance(){if(phase.value==='inherit'&&bag.value?.inheritance)void act('ack',{kind:'inheritance',id:bag.value.inheritance.id});}
  async function act(kind,body={},retry=false,trigger=null){if(!alive||account()!==owner||busy.value||props.pending||(!retry&&queued.value)||!knownKinds.has(kind))return;if(props.busy&&!retry)return;
    const op=retry?queued.value:{kind,body:{...body,requestId:uuid()}};if(!op)return;
    if(op.kind==='open'&&!retry){const p=current.value;if(phase.value!=='idle'||p?.id!==op.body.packId||p.quantity<=0)return;const count=op.body.count;if(count!==undefined&&(!Number.isInteger(count)||count<2||count>batchLimit(p)))return;heldModel.value=p;}
    const before=bag.value,claimPage=page.value,ticket=flights.snapshot(),sources=trigger&&!retry?captureClaim(trigger,kind,body,before):[];
    const release=props.bagAcquire?.();if(!release)return;busy.value=true;++readSeq;error.value='';queued.value=op;save.patch({op});loading.value=false;
    try{const res=envelope(await http.post(`${api}/${op.kind}`,op.body,{timeout:20000}));if(!alive||account()!==owner)return;
      if((op.kind==='open'||op.kind==='choose')&&(!res.bag.pending||!res.bag.pending.draws?.length))throw Error('开包结果待确认');
      queued.value=null;save.patch({op:null});tabChannel?.postMessage('changed');
      if(op.kind==='open'||op.kind==='choose'){
        if(!heldModel.value&&op.kind==='open')heldModel.value=before?.packs.find(p=>p.id===op.body.packId)||{id:op.body.packId};
        apply(res,'unpack');if(op.kind==='choose'||retry||page.value!=='draw'){startAfterTick(res.bag.pending);}else{await unpack(res.bag.pending);}}
      else{if(op.kind==='ack'&&op.body.kind==='opening'){save.patch({revealed:null});avatar.value?.reset?.();}apply(res);
        if(!retry&&page.value===claimPage&&ticket===flights.snapshot()&&!document.hidden&&Array.isArray(res.granted)&&res.granted.length){const cnt=res.granted.reduce((t,x)=>t+(Number.isSafeInteger(x?.quantity)&&x.quantity>0?x.quantity:0),0);if(cnt>0){notice.value={id:op.body.requestId,text:`已领取 ${cnt} 个卡包`};clearTimeout(giftTimer);giftTimer=setTimeout(()=>notice.value='',2550);nextTick(()=>{if(alive&&account()===owner&&page.value===claimPage)flights.play(ticket,sources,res);});}}}
    }catch(e){if(!alive||account()!==owner)return;const safeRetry=retryable(e);if(!safeRetry){queued.value=null;save.patch({op:null});}error.value=textOf(e,'未能确认上次操作');if(!safeRetry)await reconcile();}
    finally{release();if(alive){busy.value=false;continueTimer();}}}
  async function reconcile(){try{const data=envelope(await http.get(api,{timeout:12000}));if(alive&&account()===owner)apply(data);}catch{/* Original error remains actionable. */}}
  function centerOwned(id,smooth){const rail=shelf.value,el=rail?.querySelector(`[data-id="${id}"]`);if(!el)return;const r=el.getBoundingClientRect(),s=rail.getBoundingClientRect();if(r.left<s.left||r.right>s.right)rail.scrollBy({left:r.left-(s.left+s.width/2-r.width/2),behavior:smooth&&!reduce()?'smooth':'instant'});}
  function choose(p){if(!blocked.value&&phase.value==='idle'&&p.quantity>0){if(plan.value&&plan.value.sku!==p.id)closePlan();setSelection(p.id);warmCurrent();clearHint();avatar.value?.reset?.();nextTick(()=>centerOwned(p.id,true));}}
  function sync(){syncClock();if(document.hidden){clearHint();clearCelebration();stopLight();avatar.value?.skip?.();}else if(!busy.value&&!loading.value){warmCurrent();void load(false);}}
  function skipKey(e){if(e.key!=='Escape'||page.value!=='draw')return;if(plan.value)closePlan(true);else if(phase.value==='opening')light?.skip?.();}
  onMounted(()=>{void load();if(page.value==='draw')void loadAvatar();syncClock();document.addEventListener('visibilitychange',sync);window.addEventListener('online',sync);window.addEventListener('keydown',skipKey);if(typeof BroadcastChannel==='function'&&owner){tabChannel=new BroadcastChannel('breaknet-notez-bag:'+owner);tabChannel.onmessage=sync;}});
  watch(page,(value,old)=>{clearCelebration();syncClock();if(old==='draw'){clearHint();closePlan();stopLight();avatar.value?.skip?.();}if(value==='draw'){warmCurrent();void loadAvatar();}if(!busy.value&&!loading.value)void load(false);});
  watch(()=>page.value==='draw'&&phase.value==='idle',visible=>{if(visible)nextTick(()=>{if(current.value)centerOwned(current.value.id,false);});});
  onUnmount(()=>{alive=false;run++;readSeq++;clearHint();clearCelebration();stopLight();avatar.value?.skip?.();clearTimeout(supplyTimer);clearTimeout(advanceTimer);clearInterval(clockTimer);document.removeEventListener('visibilitychange',sync);window.removeEventListener('online',sync);window.removeEventListener('keydown',skipKey);tabChannel?.close();});
  function getName(id){const b=bag.value;return heldModel.value?.id===id&&heldModel.value?.name||b?.packs.find(p=>p.id===id)?.name||b?.shop?.items.find(p=>p.id===id)?.name||b?.inheritance?.items.find(p=>p.id===id)?.name||tierName(id);}
  const tools=arcadeTools({bag,page,blocked,act,getName,clock,now});
  function itemsList(items){return h('ul',{class:'nb-gift-items'},(items||[]).map((g,i)=>h('li',{key:g.id,style:{...motionVars(g),'--order':Math.min(i,8)}},[h('img',{src:posterURL(g.id),alt:'',draggable:false}),h('span',null,g.name||getName(g.id)),h('b',{class:'nb-gqty'},'×'+g.quantity)])));}
  function inheritance(){const it=bag.value.inheritance;return h('section',{class:'nb-gift','aria-label':'继承奖励'},[h('div',{class:'nb-gift-orbit','aria-hidden':'true'},[h('i'),h('i'),h('i')]),h('div',{class:'nb-gift-head'},[h('span',{class:'nb-level'},`Lv.${it.level}`),h('h3',null,'继承奖励')]),itemsList(it.items),button('收下',{class:'nb-action',disabled:blocked.value,onClick:seenInheritance})]);}
  function curated(){const p=profile.value?.pendingPack;if(!p)return null;return h('section',{class:'nb-curated','aria-label':'继续精选选卡'},[h('h3',null,'继续精选选卡'),h('div',{class:'nb-candidates'},p.candidates.map(c=>h('div',{key:c.copyId,class:['nb-candidate',candidate.value===c.copyId?'is-chosen':'']},[h(Card,{card:c,actionLabel:`选择 ${c.name}`,onInspect:()=>candidate.value=c.copyId}),button(c.name,{'aria-pressed':candidate.value===c.copyId,onClick:()=>candidate.value=c.copyId})]))),button('选定',{class:'nb-action',disabled:blocked.value||!candidate.value,onClick:()=>act('choose',{packId:p.id,candidateId:candidate.value})})]);}
  function caps(p){return button([h('img',{src:posterURL(p.id),alt:'',draggable:false,decoding:'async'}),h('span',{class:'nb-caps-name'},p.name),h('b',{class:'nb-amount'},String(p.quantity))],{class:'nb-cap',key:p.id,'data-id':p.id,'aria-pressed':String(current.value?.id===p.id),'aria-label':`${p.name}，${p.quantity} 包，每包 ${p.cardsPerPack} 张`,disabled:blocked.value||phase.value!=='idle',style:motionVars(p),onPointerenter:e=>{if(e.pointerType==='mouse')intent(p.id,true);},onPointerleave:()=>endIntent(p.id),onPointerdown:e=>{if(e.isPrimary&&e.button===0)intent(p.id);},onPointercancel:()=>endIntent(p.id),onFocus:()=>intent(p.id),onBlur:()=>endIntent(p.id),onClick:()=>choose(p)});}
  function cardStack(){const p=pending.value,c=p?.draws[pos.value];if(!c)return null;const left=p.draws.length-pos.value-1;return h('div',{class:'nb-stack','aria-label':'开包卡片',style:{'--from-x':mouth.value.x+'px','--from-y':mouth.value.y+'px'}},[...Array.from({length:Math.min(3,left)},(_,i)=>h('div',{class:'nb-back',key:'back'+i,'aria-hidden':'true',style:{'--back':i+1}},[h(Back)])),h('div',{ref:slice,key:p.id+'-'+enterKey.value,'data-rarity':c.rarity,'data-index':pos.value,class:['nb-sheet',pos.value===0?'nb-emerge':'nb-deal',c.reveal?.upgraded?'nb-upgraded':'']},[h('i',{class:'nb-radiance','aria-hidden':'true'}),h(Card,{class:'nb-face',card:c,enlarged:true,newBadge:c.isNew,actionLabel:left?'下一张':'收下卡片',onInspect:next})])]);}
  function quantityControls(p){const max=batchLimit(p),n=plan.value.count;return h('div',{class:'nb-batch-pick',ref:planGroup,tabindex:'-1',role:'group','aria-label':`${p.name}批量开启`},[
    button('取消',{class:'nb-batch-cancel',onClick:()=>closePlan(true)}),h('div',{class:'nb-batch-step'},[
      button('−',{'aria-label':'减少一包',disabled:n<=2,onClick:()=>adjustPlan(n-1)}),h('output',{'aria-live':'polite'},`${n} 包`),button('＋',{'aria-label':'增加一包',disabled:n>=max,onClick:()=>adjustPlan(n+1)})]),
    button(`开启 ${n} 包`,{class:'nb-action',disabled:blocked.value,onClick:submitPlan})]);}
  function receiptShelf(p){const fresh=p.draws.filter(c=>c.isNew).length,stats=['UR','SSR'].map(r=>[r,p.draws.filter(c=>c.rarity===r).length]).filter(x=>x[1]);
    return h('section',{class:'nb-batch-receipt',ref:summaryPane,tabindex:'-1','aria-label':'本次开包结果'},[
      h('header',{class:'nb-receipt-head'},[h('h3',null,getName(p.packId)),h('strong',null,`${p.packCount} 包 · ${p.draws.length} 张`)]),
      fresh||stats.length?h('div',{class:'nb-receipt-stats'},[...stats.map(([r,n])=>h('b',{'data-rank':r},`${r} ×${n}`)),fresh?h('span',null,`新收录 ${fresh} 张`):null]):null,
      h('div',{class:'nb-receipt-groups',tabindex:'0',role:'region','aria-label':'按卡包查看卡片'},Array.from({length:p.packCount},(_,i)=>h('section',{key:i,class:'nb-receipt-pack','data-pack':i+1},[
        h('h4',null,`第 ${i+1} 包`),h('ul',null,p.draws.slice(i*p.cardsPerPack,(i+1)*p.cardsPerPack).map(c=>h('li',{key:c.copyId,'data-rank':c.rarity},[h('b',null,c.rarity),h('span',{class:'nb-receipt-title',title:c.name},c.name),c.isNew?h('small',{class:'nb-receipt-new'},'NEW'):null])))
      ]))) ]);}
  function actions(pack,p,state,all){if(state==='cards')return all?[
    button('逐张查看',{key:'return',class:'nb-batch-link nb-batch-back',onClick:()=>viewAll(false)}),button('收下卡片',{key:'ack-batch',class:'nb-action',disabled:blocked.value,ref:focusTarget,onClick:collectAll})]:[
    button(pos.value+1<p.draws.length?'下一张':'收下卡片',{key:'advance',class:'nb-action',ref:focusTarget,disabled:blocked.value||animation.value,onClick:next}),
    isBatch(p)?button('查看全部',{key:'summary',class:'nb-batch-link nb-batch-all',disabled:blocked.value,onClick:()=>viewAll(true)}):null];
    if(state==='opening')return [button('跳过',{class:'na-skip',onClick:()=>light?.skip?.()})];if(!pack)return [];
    if(plan.value&&plan.value.sku===pack.id)return [quantityControls(pack)];return [
      button('开启',{class:'nb-action',disabled:blocked.value||state!=='idle'||pack.canOpen===false,title:pack.canOpen===false?'当前曲库暂不支持开启，卡包将保留':undefined,'aria-busy':busy.value||state==='opening',onClick:()=>act('open',{packId:pack.id,expectedOpened:pack.openCount})}),
      batchLimit(pack)>=2?button('批量开启',{class:'nb-batch-link nb-batch-trigger',ref:batchTrigger,disabled:blocked.value,onClick:openPlan}):null];}
  function main(){const pack=phase.value==='opening'||phase.value==='cards'?heldModel.value:current.value;const shade=motionVars(pack);const isCards=phase.value==='cards';const p=pending.value,c=p?.draws[pos.value];const state=phase.value,all=isCards&&sheetAll.value&&isBatch(p);
    return h('section',{class:'nb-room','aria-label':'卡包背包',style:shade},[h('div',{ref:stage,class:['nb-stage','is-'+state], 'aria-label':isCards?'原地揭卡':pack?.name||'卡包'},[
      h('div',{class:'nb-dais','aria-hidden':'true'}),pack?h('div',{class:'nb-avatar'},[av.value&&Av?h(Av,{ref:avatar,sku:pack.id,base:pack.baseId,tier:pack.tier}):h('img',{class:'nb-poster',src:posterURL(pack.id),alt:pack.name||getName(pack.id)})]):null,
      isCards?(all?receiptShelf(p):cardStack()):!pack?h('div',{class:'nb-empty na-no-packs'},[h('strong',null,'背包空了'),openShopLink()]):null,
      isCards&&!all&&p?.draws.length>1?h('span',{class:'nb-progress','aria-label':`第 ${pos.value+1} 张，共 ${p.draws.length} 张`},`${pos.value+1} / ${p.draws.length}`):null]),
      isCards&&!all&&c?h('div',{class:'nb-card-skill'},[h(Mark,{card:c,compact:true}),h('span',null,c.skillName)]):null,
      h('div',{class:'nb-main-actions'},actions(pack,p,state,all)),
      owned.value.length?h('div',{class:'nb-rack',ref:shelf,role:'group','aria-label':'已拥有的卡包',onWheel:e=>{const t=e.currentTarget;if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||t.scrollWidth<=t.clientWidth+1)return;const before=t.scrollLeft;t.scrollLeft+=e.deltaY;if(t.scrollLeft!==before)e.preventDefault();},onKeydown:e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||blocked.value||phase.value!=='idle')return;const i=owned.value.findIndex(p=>p.id===current.value?.id),step=e.key==='ArrowRight'?1:-1,target=owned.value[Math.max(0,Math.min(i+step,owned.value.length-1))];if(!target)return;e.preventDefault();choose(target);shelf.value?.querySelector(`[data-id="${target.id}"]`)?.focus({preventScroll:true});}},owned.value.map(caps)):null]);}
  const Status=component({name:'NotezBagStatus',setup:()=>()=>{const retry=queued.value;return error.value||retry&&!busy.value?h('div',{class:'nb-alert',role:'alert'},[h('span',null,error.value||'上次操作待确认'),button(retry?'确认上次操作':'重试',{disabled:busy.value,onClick:()=>retry?act(retry.kind,retry.body,true):load()})]):notice.value?h(Teleport,{to:'body'},[h('div',{class:'ni-claimed-toast',key:notice.value.id,role:'status','aria-atomic':'true'},[h('span',{class:'ni-claimed-check','aria-hidden':'true'},'✓'),h('span',null,notice.value.text)])]):null;}});
  const screen=component({name:'NotezArcadeScreen',setup:()=>()=>{if(page.value==='codex')return null;if(!bag.value)return loading.value?h('div',{role:'status',class:'nb-load','aria-label':'读取中'},h('i')):null;if(page.value==='shop')return tools.shop();return h('div',{class:'nb-root','data-state':phase.value},[phase.value==='inherit'&&bag.value.inheritance?inheritance():phase.value==='choose'?curated():main()]);}});
  return {screen,Status,page,Nav:tools.Nav,Rewards:tools.Rewards};
}
