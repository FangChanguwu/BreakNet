// The draw route starts its normal authenticated bag read during navigation; only the room consumes it.
// Never preopen a physical pack here. A remembered SKU is only a lightweight visual, never stock.
const live='/assets/notez-instant-v1/',assets='/assets/notez-editions-v1/',speed='/assets/notez-speed-v1/';
let read=null,art=null;
function identity(){try{const a=JSON.parse(localStorage.getItem('auth'));return a?.token&&/^\d+$/.test(String(a.qq))?a:null}catch{return null}}
const visual=sku=>typeof sku==='string'&&/^(?:standard|v\d{3}|tag\d+)-(?:low|mid|high)$/.test(sku);
function saved(qq){try{return JSON.parse(sessionStorage.getItem('breaknet:notez:bag:v3:'+qq))||{}}catch{return {}}}
function here(){return /^\/game\/notez\/draw\/?$/.test(location.pathname)}
function image(url){const im=new Image();im.decoding='async';im.fetchPriority='high';im.src=url;return im}
export function pictures(sku){if(!visual(sku)||art?.sku===sku)return;const tag=sku.startsWith('tag');art={sku,poster:image((tag?'/assets/notez-tags-v1/':assets)+'posters/'+sku+'.webp'),turn:image((tag?'/assets/notez-tags-v1/':live)+'turn/'+sku+'.webp')};}
function preheat(entry,res){const a=identity();if(!here()||document.hidden||!a||a.token!==entry.token||String(a.qq)!==entry.qq)return;
  const data=res.data?.data,b=data?.bag;if(res.data?.returnCode!==0||!data.profile||!b||b.inheritance||b.pending||data.profile.pendingPack)return;
  const rows=Array.isArray(b.packs)?b.packs.filter(p=>p.quantity>0&&visual(p.id)):[];const id=rows.find(p=>p.id===saved(entry.qq).selected)?.id||rows[0]?.id;if(!id)return;
  pictures(id);void import('/assets/notez-instant-v1/model-intent.js').then(m=>{if(here()&&!document.hidden)m.warmModel(id,'current')}).catch(()=>{});
  void import('/assets/notez-instant-v1/pack-stage.js').catch(()=>{});
}
export function primeDraw(){const a=identity();if(!a||document.hidden)return;const qq=String(a.qq);
  if(read&&read.qq===qq&&read.token===a.token&&performance.now()-read.time<10000)return;
  const remembered=saved(qq);if(!remembered.op)pictures(remembered.preview);
  if(!document.querySelector('link[data-notez-bag-css]')){const css=Object.assign(document.createElement('link'),{rel:'stylesheet',href:assets+'room.css'});css.dataset.notezBagCss='';document.head.append(css)}
  void import('/assets/notez-speed-v1/PackAvatar.js').catch(()=>{});
  const ticket={qq,token:a.token,time:performance.now()};read=ticket;
  // Use the website's existing HTTP client, including its logout, ban and gateway handling.
  ticket.promise=import('/assets/http-51CftQgW.js').then(({h})=>{const cur=identity();if(!cur||cur.token!==ticket.token||String(cur.qq)!==qq)throw Error('登录账号已变更');return h.get('/game/notez/bag',{timeout:15000})});
  ticket.promise.then(r=>preheat(ticket,r),()=>{}).catch(()=>{});
}
export function takeRead(qq,fresh){const t=read;read=null;const a=identity();return t&&a&&t.qq===qq&&t.token===a.token&&performance.now()-t.time<10000?t.promise:fresh()}
export function onDrawClick(ev){if(ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;primeDraw()}
