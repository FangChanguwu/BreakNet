// Inventory is authoritative; this module only draws what the player actually saw being collected.
const styles=new URL('./claim-flight.css',import.meta.url).href;
if(![...document.querySelectorAll('link[rel="stylesheet"]')].some(x=>x.href===styles))document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:styles}));
const motion=matchMedia('(prefers-reduced-motion: reduce)'),clips=/^(hidden|clip|scroll|auto)$/;
const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
const viewport=()=>{const v=window.visualViewport;return {l:v?.offsetLeft||0,t:v?.offsetTop||0,w:v?.width||document.documentElement.clientWidth,h:v?.height||document.documentElement.clientHeight};};
function displayedImage(img){
  if(!img?.isConnected||!img.complete||!img.naturalWidth||!img.getClientRects().length||img.closest('details:not([open])'))return;
  const r=img.getBoundingClientRect(),v=viewport(),p=center(r);if(r.width<5||r.height<5)return;
  // The shop poster sits inside a rotated object-fit:contain frame. Its real image, not the letterbox, should fly.
  const style=getComputedStyle(img),boxW=img.clientWidth,boxH=img.clientHeight,scale=Math.min(boxW/img.naturalWidth,boxH/img.naturalHeight);
  let w=scale*img.naturalWidth,h=scale*img.naturalHeight;if(!w||!h)return;let rot=0;
  if(style.transform!=='none'){const m=new DOMMatrixReadOnly(style.transform);rot=Math.atan2(m.b,m.a);w*=Math.hypot(m.a,m.b);h*=Math.hypot(m.c,m.d);}
  const hw=(Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*h)/2,hh=(Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*h)/2;
  const x=p.x-hw,y=p.y-hh,x2=p.x+hw,y2=p.y+hh;
  if(x<v.l-1||y<v.t-1||x2>v.l+v.w+1||y2>v.t+v.h+1)return;
  for(let el=img;el;el=el.parentElement){const st=getComputedStyle(el);if(st.visibility!=='visible'||st.contentVisibility==='hidden'||Number(st.opacity)<.02)return;
    if(el===img||(!clips.test(st.overflowX)&&!clips.test(st.overflowY)))continue;
    const b=el.getBoundingClientRect(),left=b.left+el.clientLeft,top=b.top+el.clientTop;
    if(clips.test(st.overflowX)&&(x<left-1||x2>left+el.clientWidth+1)||clips.test(st.overflowY)&&(y<top-1||y2>top+el.clientHeight+1))return;}
  // The fixed bottom navigation, dialogs and sticky headers can cover otherwise in-bounds rows.
  for(const [dx,dy] of [[0,0],[0,-hh*.79],[0,hh*.79],[-hw*.79,0],[hw*.79,0]]){const hit=document.elementFromPoint(p.x+dx,p.y+dy);if(!hit||!(img.parentElement.contains(hit)||hit.contains(img)))return;}
  return {...p,w,h,rot,url:img.currentSrc||img.src};
}
export function captureClaim(button,kind,body,bag){
  if(!button?.isConnected||document.hidden||motion.matches)return [];
  const shop=kind==='shop/claim',book=kind==='claim'||kind==='rewards/claim';if(!shop&&!book)return [];
  const scope=button.closest(shop?'.na-shop':'.na-reward-book');if(!scope)return [];
  const requested=new Set(shop?body.stockIds:body.rewardIds||[body.rewardId]),stock=new Map((bag.shop?.items||[]).map(a=>[a.id,a.stockIds]));
  const found=[];for(const el of scope.querySelectorAll(shop?'.na-stock[data-sku]':'.na-reward-row[data-reward][data-ready="true"]')){
    const sku=shop?el.dataset.sku:el.dataset.claimSku,ids=shop?(stock.get(sku)||[]).filter(v=>requested.has(v)):[el.dataset.reward].filter(v=>requested.has(v));if(!ids.length||!sku)continue;
    const img=el.querySelector(shop?'.na-stock-art img':'.na-mini-art img'),spot=displayedImage(img);if(spot)found.push({...spot,sku,ids,shop});
  }return found;
}
function confirmed(captured,granted,bag){
  const budget=new Map;for(const x of granted)if(x?.quantity>0)budget.set(x.id,(budget.get(x.id)||0)+x.quantity);
  const stock=new Set((bag.shop?.items||[]).flatMap(row=>row.stockIds)),ready=new Set(Object.values(bag.rewardBook||{}).flatMap(b=>(b.ready||[]).map(x=>x.id)));
  // The server atomically consumes the identifiers in this request and reports quantities by SKU.
  // A row is a visual source at most once, even when it contained a bundle of many units.
  return captured.filter(s=>{if(!(budget.get(s.sku)>0)||!s.ids.every(id=>!(s.shop?stock:ready).has(id)))return false;budget.set(s.sku,budget.get(s.sku)-1);return true;});
}
function frames(s,target,idx){
  const dx=target.x-s.x,dy=target.y-s.y,len=Math.max(1,Math.hypot(dx,dy)),bend=Math.min(137,Math.max(43,len*.22));
  const side=dx<-14?-1:dx>14?1:idx%2?-1:1,ctrlX=s.x+dx*.31+side*Math.min(102,bend*.74),ctrlY=s.y+dy*.18-bend;
  const arr=[];for(let i=0;i<=24;i++){const f=i/24,t=f**1.55,q=1-t,x=q*q*s.x+2*q*t*ctrlX+t*t*target.x,y=q*q*s.y+2*q*t*ctrlY+t*t*target.y,shrink=1-.92*t,ang=s.rot+side*(.16*Math.sin(Math.PI*t)-.09*t);
    arr.push({offset:f,transform:`translate3d(${x-s.w/2}px,${y-s.h/2}px,0) rotate(${ang}rad) scale(${shrink})`,opacity:f<.86?1:Math.max(0,(1-f)/.14)});}
  return arr;
}
export function claimFlights(){let layer=null,epoch=0,live=new Set(),controller=null;
  function stop(){epoch++;for(const a of live){a.onfinish=null;a.cancel();}live.clear();layer?.remove();layer=null;controller?.abort();controller=null;}
  function play(ticket,captured,res){if(ticket!==epoch||motion.matches||document.hidden||!captured?.length||!Array.isArray(res.granted)||!Element.prototype.animate)return;
    const list=confirmed(captured,res.granted,res.bag),glyph=document.querySelector('.na-dock [data-page="draw"] .na-nav-glyph');if(!list.length||!glyph)return;
    const r=glyph.getBoundingClientRect();if(!r.height)return;const target=center(r),v=viewport();if(target.y<v.t||target.y>v.t+v.h)return;
    if(!layer){layer=document.createElement('div');layer.className='ni-claim-flight';layer.setAttribute('aria-hidden','true');layer.inert=true;document.body.append(layer);controller=new AbortController();const o={signal:controller.signal};window.addEventListener('resize',stop,o);window.addEventListener('pagehide',stop,o);motion.addEventListener('change',stop,o);}
    const delayStep=Math.min(94,445/Math.max(1,list.length-1));list.forEach((s,i)=>{const img=new Image();img.alt='';img.src=s.url;img.draggable=false;img.dataset.claimSku=s.sku;img.style.width=s.w+'px';img.style.height=s.h+'px';layer.append(img);
      const a=img.animate(frames(s,target,i),{duration:565+Math.min(170,Math.hypot(target.x-s.x,target.y-s.y)*.19),delay:i*delayStep,easing:'linear',fill:'forwards'});live.add(a);
      a.onfinish=()=>{live.delete(a);a.cancel();img.remove();if(!live.size){layer?.remove();layer=null;controller?.abort();controller=null;}};
    });}
  return {snapshot:()=>epoch,play,stop};
}
