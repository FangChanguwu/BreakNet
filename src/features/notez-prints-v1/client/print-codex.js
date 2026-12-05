import {b as defineComponent,r as ref,a as computed,w as watch,q as nextTick,f as vnode} from '../index-BNKpMkh4.js';
import {ranks,heldPrints,bestFirst} from './copies.js';
import {printNames} from './print-art.js';

const h=(tag,props,child)=>vnode(tag,props,child?.__v_isVNode?[child]:child);
const btn=(text,action,props={})=>h('button',{type:'button',onClick:action,...props},text);
const stamp=card=>printNames(card).join(' · ')||(card.artPrint?'素面印刷':'工艺未存档');
const suffix=card=>card.copyId.slice(-6);
export function createPrintCodex(Card,finishName) {
  return defineComponent({name:'NotezHeldPrintCodex',props:{cards:Array,profile:Object,owned:Array,bag:Object},setup(props){
    const query=ref(''),rank=ref(''),page=ref(1),active=ref(''),dialog=ref(null);
    const inventory=computed(()=>heldPrints(props.cards||[],props.profile||{},props.owned||[]));
    const byId=computed(()=>new Map(inventory.value.map(c=>[c.copyId,c]))), current=computed(()=>byId.value.get(active.value));
    const counts=computed(()=>{const out={};for(const c of inventory.value)out[c.rarity]=(out[c.rarity]||0)+1;return out});
    const songCount=computed(()=>new Set(inventory.value.map(c=>c.id)).size);
    const filtered=computed(()=>{const q=query.value.trim().toLocaleLowerCase();return inventory.value.filter(c=>(!rank.value||c.rarity===rank.value)&&(!q||`${c.name} ${c.artist||''} ${c.id} ${(c.musicIds||[]).join(' ')} ${c.artId||''} ${c.copyId}`.toLocaleLowerCase().includes(q))).sort((a,b)=>bestFirst(a,b)||Number(a.artId)-Number(b.artId)||a.copyId.localeCompare(b.copyId))});
    const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/24))), list=computed(()=>filtered.value.slice((page.value-1)*24,page.value*24));
    const related=computed(()=>current.value?inventory.value.filter(c=>c.id===current.value.id&&(!rank.value||c.rarity===rank.value)).sort(bestFirst):[]);
    watch([query,rank],()=>page.value=1);watch(pages,n=>page.value=Math.min(page.value,n));watch(counts,rs=>{if(rank.value&&!rs[rank.value])rank.value=''});
    watch(current,card=>{if(!card&&active.value){active.value='';if(dialog.value?.open)dialog.value.close()}});
    async function inspect(card){if(!byId.value.has(card.copyId))return;active.value=card.copyId;await nextTick();if(current.value&&dialog.value&&!dialog.value.open)dialog.value.showModal()}
    const close=()=>{if(dialog.value?.open)dialog.value.close()};
    function outside(ev){const d=dialog.value;if(ev.target!==d||!d)return;const {left,right,top,bottom}=d.getBoundingClientRect();if(ev.clientX<left||ev.clientX>right||ev.clientY<top||ev.clientY>bottom) close()}
    function detail(){const c=current.value;if(!c)return[];const others=related.value;
      return [h('header',{class:'codex-detail-heading'},[h('div',null,[h('small',null,`${c.rarity||''} · #${suffix(c)}`),h('h3',{id:'codex-detail-title'},c.name)]),btn('×',close,{class:'codex-close','aria-label':'关闭卡牌图鉴'})]),h('div',{class:'codex-detail-layout'},[
        h('div',{class:'codex-preview'},[h(Card,{card:c,enlarged:true})]),
        h('div',{class:'codex-detail-copy'},[others.length>1?h('label',{class:'print-copy-picker'},['同曲副本',h('select',{class:'print-copy-select',value:c.copyId,'aria-label':'选择持有副本',onChange:ev=>{if(byId.value.has(ev.target.value))active.value=ev.target.value}},others.map(o=>h('option',{key:o.copyId,value:o.copyId},`${o.rarity||'未存档'} · #${suffix(o)}`)))]):null,
          h('div',{class:'print-identity','data-copy-id':c.copyId},[h('h4',null,'卡面工艺'),h('strong',null,stamp(c)),!c.artPrint&&c.finish?h('small',null,finishName(c.finish)||c.finish):null]),
          c.skillName||c.effectText?h('div',{class:'print-skill'},[h('h4',null,c.skillName||'技能'),h('p',null,c.effectText||'')]):null,
          c.artist?h('p',{class:'codex-detail-note'},c.artist):null])])];
    }
    function chip(r){const selected=rank.value===r;return btn([r||'全部',h('small',null,String(r?counts.value[r]:inventory.value.length))],()=>rank.value=r,{key:r||'all',class:{selected},'aria-pressed':selected,'data-rarity':r||null})}
    return ()=>h('section',{class:'card-codex print-codex','aria-label':'卡牌图鉴'},[
      h('header',{class:'codex-heading'},[h('h3',null,'卡牌图鉴'),h('span',{class:'print-tally'},`持有 ${inventory.value.length} 张 · ${songCount.value} 首`)]),
      inventory.value.length?h('div',{class:'codex-rarities',role:'group','aria-label':'按持有印次筛选'},['',...ranks.filter(r=>counts.value[r])].map(chip)):null,
      inventory.value.length?h('div',{class:'codex-filters'},[h('label',{class:'codex-search'},['搜索卡片',h('input',{type:'search',class:'placeholder-search',placeholder:'曲名、曲师或 ID',value:query.value,onInput:ev=>query.value=ev.target.value})]),h('span',{'aria-live':'polite'},`显示 ${filtered.value.length} 张`)]):null,
      list.value.length?h('div',{class:'codex-grid'},list.value.map(c=>h('article',{key:c.copyId,class:'codex-entry','data-song-id':c.id,'data-copy-id':c.copyId},[h(Card,{class:'codex-card',card:c,actionLabel:`查看 ${c.rarity||''} ${c.name} #${suffix(c)}`,onInspect:inspect}),h('div',{class:'codex-caption'},[h('span',null,c.skillName||'印次'),h('small',null,`#${suffix(c)}`)])]))):h('p',{class:'codex-empty',role:'status'},inventory.value.length?'没有符合筛选条件的持有卡片。':'还没有持有的卡片。'),
      pages.value>1?h('nav',{class:'codex-pagination','aria-label':'图鉴分页'},[btn('上一页',()=>page.value--,{disabled:page.value<=1}),h('span',null,`${page.value} / ${pages.value}`),btn('下一页',()=>page.value++,{disabled:page.value>=pages.value})]):null,
      h('dialog',{ref:dialog,class:'codex-dialog print-codex-dialog','aria-labelledby':'codex-detail-title',onClose:()=>active.value='',onClick:outside},detail())]);
  }});
}
