import {a as computed, b as component, f as create, r as ref, A as mount, o as unmount, w as watch, a9 as router, a1 as Link, n as Teleport} from '../index-BNKpMkh4.js';
import {h as http} from '../http-51CftQgW.js';
import {posterURL,colorsFor} from './edition-style.js';

const base='/game/notez/',names={draw:'开包',codex:'图鉴',shop:'商店'};
// The bundled Vue export is createVNode, not h: a single element must be an array child.
const h=(tag,props,child)=>create(tag,props,child?.__v_isVNode?[child]:child);
const pageId=()=>({ 'notez-codex':'codex','notez-shop':'shop','notez-draw':'draw' }[router.currentRoute.value.name]||router.currentRoute.value.path.split('/').filter(Boolean).pop());
export const useArcadePage=()=>computed(pageId);
const button=(text,props)=>h('button',{type:'button',...props},text);
const count=n=>Number(n).toLocaleString('zh-CN');
const pct=n=>n>99.99&&n<100?'>99.99%':n>0&&n<.01?'<0.01%':`${new Intl.NumberFormat('zh-CN',{minimumFractionDigits:n>0&&n<1?2:0,maximumFractionDigits:4}).format(n)}%`;
const paths={draw:['M4.5 7.5 12 3l7.5 4.5v9L12 21l-7.5-4.5z','m5 7.7 7 4.1 7-4.1','M12 12v8','m8.2 5.5 7.5 4.2'],codex:['M12 6.5C8 3.5 4.5 4.5 3 5v13c2-.7 5.5-1.2 9 1.5 3.5-2.7 7-2.2 9-1.5V5c-1.5-.5-5-1.5-9 1.5Z','M12 6.5v13'],shop:['M3.5 10h17l-1.7-5h-13.6L3.5 10Z','M5 13v6.5h14V13','M3.5 10c0 3.2 4.25 3.2 4.25 0 0 3.2 4.25 3.2 4.25 0 0 3.2 4.25 3.2 4.25 0 0 3.2 4.25 3.2 4.25 0'],clock:['M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0','M12 6.8V12l3.8 2.2'],gift:['M3 9h18v4H3z','M5 13v7h14v-7','M12 9v11','M12 9C5 9 5.8 3.5 8.6 4c1.4.1 2.5 2.8 3.4 5 1.1-2.4 2-4.9 3.4-5C18.2 3.5 19 9 12 9'],arrow:['m9 5 7 7-7 7'],back:['M20 12H4','m10 5-7 7 7 7'],cross:['m6 6 12 12','M18 6 6 18'],receipt:['M6 3h12v18l-3-2-3 2-3-2-3 2z','M9 8h6','M9 12h4']};
function icon(key,sz=20){return h('svg',{viewBox:'0 0 24 24',width:sz,height:sz,fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'},paths[key].map(d=>h('path',{d})));}
function routeLink(id,children,props={}){return h(Link,{to:base+id,...props},{default:()=>children});}
export const openShopLink=()=>routeLink('shop','去补给商店',{class:'na-empty-link'});
export const ArcadeHeader=component({name:'NotezArcadeTitle',setup(){const page=useArcadePage();return ()=>h('div',{class:'na-toplinks'},[h('span',{'aria-current':'page'},names[page.value]),h(Link,{to:'/game/notez',class:'na-idle-link'},{default:()=>[icon('back',14),'挂机']})]);}});
const slot=(name,render)=>component({name,setup:()=>render});
const badges=(bag,id)=>id==='draw'?(bag?.packs||[]).reduce((n,p)=>n+(p.canOpen&&p.quantity>0?p.quantity:0),0):id==='shop'?bag?.shop?.availableCount||0:0;
const pad=n=>String(n).padStart(2,'0');
function countdown(ms){const t=Math.max(0,Math.ceil(ms/1000));return (t>=3600?pad(Math.floor(t/3600))+':':'')+pad(Math.floor(t/60)%60)+':'+pad(t%60);}
function color(sku){const c=colorsFor(sku);return {'--na-color':c[0],'--na-pip':c[2]};}
function pic(sku,alt=''){const url=posterURL(sku);return url?h('img',{src:url,alt,decoding:'async',draggable:false}):icon('receipt',24);}
function itemName(row,getName){return (row.items||[]).map(x=>`${x.name||getName(x.id)}${x.quantity>1?' ×'+x.quantity:''}`).join('、');}

export function arcadeTools({bag,page,blocked,act,getName,clock,now,toast}){
  const Nav=slot('NotezArcadeNav',()=>h(Teleport,{to:'body'},h('nav',{class:'na-dock','aria-label':'Notez 卡包导航'},Object.entries(names).map(([id,name])=>{
    const n=badges(bag.value,id);return routeLink(id,[h('span',{class:'na-nav-glyph'},[icon(id,22),n>0?h('b',{class:'na-badge','aria-hidden':'true'},count(n)):null]),h('span',{class:'na-nav-label'},name)],{class:['na-nav-link',{'is-current':page.value===id}],'data-page':id,'data-count':n,'aria-label':n?`${name}，${n} 个${id==='draw'?'可开启':'可领取'}的卡包`:name,'aria-current':page.value===id?'page':undefined});
  }))));
  const rewardFilter=ref('level'),showState=ref('ready'),rewardPage=ref(1),detailsRows=5;
  function rewardTab(id){rewardFilter.value=id;const b=bag.value?.rewardBook?.[id];showState.value=b?.ready?.length?'ready':'next';rewardPage.value=1;}
  function chooseState(key){showState.value=key;rewardPage.value=1;}
  function rewardLine(row){const taken=row.status==='claimed',ready=row.canClaim&&row.status==='ready',first=row.items?.[0];
    return h('li',{class:'na-reward-row',key:row.id,'data-reward':row.id},[first?h('div',{class:'na-mini-art',style:color(first.id)},[pic(first.id)]):null,
      h('div',{class:'na-reward-copy'},[h('strong',null,row.label),h('span',null,itemName(row,getName)),!ready&&!taken?h('progress',{value:Math.min(row.progress,row.target),max:Math.max(1,row.target),'aria-label':row.label}):null]),
      ready?button('领取',{class:'na-secondary','aria-label':`${row.label}，领取`,disabled:blocked.value,onClick:()=>act('claim',{rewardId:row.id})}):h('span',{class:'na-reward-meter'},taken?'已领取':`${count(row.progress)} / ${count(row.target)}${row.unit||''}`)
    ]);
  }
  const Rewards=slot('NotezRewardBook',()=>{
    const book=bag.value?.rewardBook;if(!book)return null;const group=book[rewardFilter.value]||{ready:[],claimed:[],next:[]},combined=(book.level?.readyCount||0)+(book.codex?.readyCount||0),key=showState.value,rows=group[key]||[],pg=Math.max(1,Math.min(Math.ceil(rows.length/detailsRows),rewardPage.value));
    return h('details',{class:'na-reward-book',onToggle:e=>{if(e.currentTarget.open&&!book[rewardFilter.value]?.ready?.length&&showState.value==='ready')chooseState('next');}},[
      h('summary',null,[icon('gift'),h('strong',null,'里程碑奖励'),h('span',{class:['na-ready-count',{'has-available':combined>0}]},combined?`${count(combined)} 包可领`:'查看进度'),icon('arrow',16)]),
      h('div',{class:'na-book-body'},[h('div',{class:'na-reward-top'},[h('div',{class:'na-segments',role:'group','aria-label':'奖励分类'},[['level','等级奖励'],['codex','图鉴奖励']].map(([id,name])=>button(name,{class:rewardFilter.value===id?'selected':'','aria-pressed':rewardFilter.value===id,onClick:()=>rewardTab(id)}))),group.ready?.length?button('一键领取',{class:'na-secondary','data-action':'claim-rewards',disabled:blocked.value,onClick:()=>act('rewards/claim',{rewardIds:group.ready.map(r=>r.id)})}):null]),
        h('div',{class:'na-reward-kinds',role:'group','aria-label':'奖励状态'},[['ready','可领取'],['next','进行中'],['claimed','已领取']].map(([id,name])=>button([name,id==='ready'&&group.readyCount>0?h('b',null,count(group.readyCount)):null],{'aria-pressed':id===key,onClick:()=>chooseState(id)}))),
        rows.length?h('ul',{class:'na-reward-list'},rows.slice((pg-1)*detailsRows,pg*detailsRows).map(rewardLine)):h('p',{class:'na-muted na-empty-rewards'},key==='ready'?'暂无可领取奖励':key==='next'?'已完成全部里程碑':'暂无领取记录'),
        rows.length>detailsRows?h('div',{class:'na-pagination'},[button('上一页',{disabled:pg===1,onClick:()=>rewardPage.value=pg-1}),h('span',null,`${pg} / ${Math.ceil(rows.length/detailsRows)}`),button('下一页',{disabled:pg*detailsRows>=rows.length,onClick:()=>rewardPage.value=pg+1})]):null])
    ]);
  });
  function shop(){const shop=bag.value?.shop;if(!shop)return null;const n=shop.availableCount,q=shop.capacity,at=Date.parse(shop.nextAt),left=at-(now.value+clock.value),items=shop.items;
    const claim=(ids)=>act('shop/claim',{stockIds:ids});
    return h('section',{class:'na-shop','aria-label':'免费补给商店'},[
      h('div',{class:'na-shop-intro'},[h('div',{class:'na-shop-head'},[h('div',{class:'na-shop-mark','aria-hidden':'true'},icon('shop',25)),h('h2',null,'补给商店')]),
        h('div',{class:'na-counter'},[h('span',null,n===q?'货架已满':'下次补给'),h('b',{'data-next-supply':shop.nextAt||'',role:'timer'},n===q?`${q} / ${q}`:left>0?countdown(left):'补货中')])]),
      h('div',{class:'na-stockline'},[h('span',null,[h('b',null,count(n)),` / ${q} 包`]),h('span',{class:'na-stock-meter','aria-hidden':'true'},Array.from({length:q},(_,i)=>h('i',{class:i<n?'on':''}))),n?button('全部领取',{class:'na-claim-all',disabled:blocked.value,'data-action':'shop-all',onClick:()=>claim(items.flatMap(row=>row.stockIds))}):null]),
      items.length?h('div',{class:'na-shelf'},items.map((row,i)=>h('article',{class:'na-stock',key:row.id,'data-sku':row.id,style:{...color(row.id),'--na-i':Math.min(i,6)}},[
        h('div',{class:'na-stock-art'},[h('i',{'aria-hidden':'true'}),pic(row.id),h('b',{class:'na-quantity'},`×${count(row.quantity)}`)]),h('div',{class:'na-stock-info'},[h('strong',null,row.name),h('small',null,`每包 ${row.cardsPerPack} 张`),button('领取',{class:'na-secondary','aria-label':`领取 ${row.name} ${row.quantity} 包`,disabled:blocked.value,onClick:()=>claim(row.stockIds)})])
      ]))):h('div',{class:'na-shop-empty'},[h('span',{class:'na-empty-stamp'},icon('clock',34)),h('strong',null,'补给准备中'),routeLink('draw','返回开包',{class:'na-text-link'})])
    ]);
  }
  return {Nav,Rewards,shop};
}

export function packDetails({pack,enabled}){const visible=ref(false),dlg=ref(null),info=ref(null),loading=ref(false),error=ref(''),rank=ref(''),pos=ref(0),poolOpen=ref(false);let seq=0,alive=true,request;
  const filtered=computed(()=>(info.value?.pool||[]).filter(row=>!rank.value||row[1]===rank.value));
  async function get(){const sku=pack.value?.id;if(!sku)return;const my=++seq;request?.abort();request=new AbortController();loading.value=true;error.value='';
    try{const r=await http.get(`/game/notez/bag/packs/${encodeURIComponent(sku)}`,{timeout:10000,signal:request.signal});const detail=r.data?.data?.pack;if(!detail||detail.id!==sku)throw Error();if(alive&&my===seq)info.value=detail;}
    catch(e){if(alive&&my===seq)error.value=e?.response?.status===404?'这个包已不在背包中':'曲池未能载入';}finally{if(alive&&my===seq)loading.value=false;}}
  function close(){visible.value=false;poolOpen.value=false;seq++;request?.abort();}
  function open(){if(!enabled()||!pack.value)return;info.value=null;error.value='';rank.value='';pos.value=0;poolOpen.value=false;visible.value=true;}
  watch(()=>pack.value?.id,()=>{if(visible.value)close();});
  unmount(()=>{alive=false;seq++;request?.abort();});
  const Modal=component({name:'OwnedPackOdds',setup(){mount(()=>{dlg.value.showModal();});return ()=>{const d=info.value||pack.value;if(!d)return null;const pool=filtered.value,pages=Math.ceil(pool.length/18);return h('dialog',{ref:dlg,class:'na-odds',onClose:close,onCancel:close,'aria-label':`${d.name} · 卡包详情`,onClick:e=>{const b=e.currentTarget.getBoundingClientRect();if(e.target===e.currentTarget&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))e.currentTarget.close();}},[
    h('header',null,[h('div',{class:'na-odds-id',style:color(d.id)},[pic(d.id),h('div',null,[h('h3',null,d.name),h('p',null,`${d.rule} · 每包 ${d.cardsPerPack} 张`)])]),button(icon('cross'),{class:'na-close','aria-label':'关闭卡包详情',onClick:()=>dlg.value.close()})]),
    h('table',null,[h('thead',null,h('tr',null,['稀有度','曲目数','单张概率','整包至少一张'].map(t=>h('th',{scope:'col'},t)))),h('tbody',null,d.tiers.map(row=>h('tr',{key:row.r},[h('th',{scope:'row','data-rank':row.r},row.r),h('td',null,`${row.n} 首`),h('td',null,pct(row.p)),h('td',null,pct(row.packP))])))]),
    h('details',{class:'na-pool',onToggle:e=>{poolOpen.value=e.currentTarget.open;if(poolOpen.value&&!info.value&&!loading.value&&!error.value)void get();}},[h('summary',null,[`查看曲池 · ${count(d.count)} 首`,icon('arrow',14)]),poolOpen.value?h('div',null,[error.value?h('p',{role:'alert'},[error.value,button('重试',{class:'na-text-link',onClick:get})]):loading.value?h('p',{role:'status'},'读取中…'):info.value?h('div',null,[h('div',{class:'na-pool-filters',role:'group','aria-label':'曲池稀有度'},['',...d.tiers.map(v=>v.r)].map(r=>button(r||'全部',{'aria-pressed':rank.value===r,onClick:()=>{rank.value=r;pos.value=0;}}))),h('ul',null,pool.slice(pos.value*18,(pos.value+1)*18).map(([name,r,id])=>h('li',{key:id},[h('span',null,name),h('b',{'data-rank':r},r)]))),pages>1?h('div',{class:'na-pagination'},[button('上一页',{disabled:pos.value===0,onClick:()=>pos.value--}),h('span',null,`${pos.value+1} / ${pages}`),button('下一页',{disabled:pos.value+1>=pages,onClick:()=>pos.value++})]):null]):null]):null])
  ]);};}});
  return {open,close,visible,Modal};
}
