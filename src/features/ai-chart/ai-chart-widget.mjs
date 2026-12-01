import {mountAdvancedFields,attachParameterHelp,normalizeAdvancedValues} from './ai-chart-advanced-v20.js';
import {mountParameterPresets} from './ai-chart-presets-v20.js';
import {mountAudioSource,adjustedBpm} from './ai-chart-audio-v20.js';

const API='/break/ai-chart';
const RUNTIME='/miaview/7f5af934946419d82bcc';
const TERMINAL=new Set(['completed','failed','interrupted','cancelled']);
const MAX_BYTES=33554432;
export const SERVICE_CLOSED_MESSAGE='服务暂时关闭，不定时开放。';

export function createAvailabilityMonitor({probe,onChange,timeoutMs=6000,confirmationDelayMs=5500,networkRetryMs=800,timers=globalThis}){
  let destroyed=false,available=null,pending=null,abort=null,revision=0,delayTimer=null,releaseDelay=null;
  function update(value){if(destroyed||value===available)return;available=value;onChange(value);}
  function cancelDelay(){if(delayTimer!==null)timers.clearTimeout(delayTimer);delayTimer=null;const release=releaseDelay;releaseDelay=null;release?.();}
  function delay(ms){return new Promise(resolve=>{releaseDelay=resolve;delayTimer=timers.setTimeout(()=>{delayTimer=null;releaseDelay=null;resolve();},ms);});}
  function check(){
    if(destroyed)return Promise.resolve(false);
    if(pending)return pending;
    const current=revision;
    pending=(async()=>{
      // The gateway caches a negative result for five seconds. A confirmation
      // must outlive that cache, rather than counting one failed probe twice.
      for(let attempt=0;attempt<2;attempt++){
        const controller=new AbortController();abort=controller;
        const timer=timers.setTimeout(()=>controller.abort(),timeoutMs);
        let retryDelay=networkRetryMs;
        try{
          const result=await probe(controller.signal);
          if(destroyed||current!==revision)return false;
          if(result?.available===true){update(true);return true;}
          retryDelay=confirmationDelayMs;
        }catch(error){
          if(destroyed||current!==revision)return false;
          if([401,403].includes(error.status)){update(null);return false;}
        }finally{timers.clearTimeout(timer);if(abort===controller)abort=null;}
        if(destroyed||current!==revision)return false;
        if(attempt===1){update(false);return false;}
        // Unknown blocks submission but does not assert that the computer is
        // off. An already-open closed-service dialog stays until recovery.
        if(available!==false)update(null);
        await delay(retryDelay);
        if(destroyed||current!==revision)return false;
      }
      return false;
    })().finally(()=>{pending=null;});
    return pending;
  }
  return {check,get available(){return available;},markUnavailable(){
    if(destroyed)return;revision++;abort?.abort();cancelDelay();if(available!==false)update(null);
    // A failed action/browser offline event is a reason to verify, not proof
    // of a closed generator. Superseded positive responses cannot win.
    void (pending||Promise.resolve()).then(()=>{if(!destroyed)return check();});
  },destroy(){if(destroyed)return;destroyed=true;revision++;abort?.abort();cancelDelay();}};
}

export function mountServiceClosedDialog(container,{onRetry}){
  const document=container.ownerDocument,dialog=document.createElement('dialog');
  const id=`ai-unavailable-${document.defaultView.crypto.randomUUID()}`;
  dialog.className='ai-unavailable-dialog';dialog.setAttribute('aria-labelledby',id);dialog.setAttribute('closedby','none');
  dialog.innerHTML=`<div class="ai-unavailable-content"><div class="ai-unavailable-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3v9M6.3 5.8a8 8 0 1 0 11.4 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></div><h2 id="${id}">${SERVICE_CLOSED_MESSAGE}</h2><div class="ai-unavailable-actions"><button type="button">重新检测</button><a href="/">返回首页</a></div></div>`;
  const button=dialog.querySelector('button'),overflow=document.body.style.overflow,previousFocus=document.activeElement;
  let destroyed=false;
  function cancel(event){event.preventDefault();}
  function keydown(event){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();}}
  function closed(){if(!destroyed&&!dialog.open)dialog.showModal();}
  function retry(){if(!button.disabled)onRetry();}
  dialog.addEventListener('cancel',cancel);dialog.addEventListener('keydown',keydown);dialog.addEventListener('close',closed);button.addEventListener('click',retry);
  document.body.append(dialog);document.body.style.overflow='hidden';dialog.showModal();button.focus();
  return {setChecking(value){if(destroyed)return;button.disabled=value;button.textContent=value?'正在检测…':'重新检测';button.setAttribute('aria-busy',String(value));},destroy(){if(destroyed)return;destroyed=true;dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('keydown',keydown);dialog.removeEventListener('close',closed);button.removeEventListener('click',retry);if(dialog.open)dialog.close();dialog.remove();document.body.style.overflow=overflow;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}};
}
export const QUALITY_OPTIONS=Object.freeze([
  {value:'low',label:'low',description:'（速度更快）',candidates:1},
  {value:'medium',label:'medium',description:'（中等）',candidates:2,default:true},
  {value:'high',label:'high',description:'（速度更慢）',candidates:4},
]);
export function qualityFee(quality,fees){
  if(!QUALITY_OPTIONS.some(option=>option.value===quality))return null;
  const fee=fees?.[quality];
  return typeof fee==='number'&&Number.isSafeInteger(fee)&&fee>0?fee:null;
}
export const MODEL_OPTIONS=Object.freeze([
  {value:'prism_white',label:'Prism White',description:'（默认）',default:true},
  {value:'kaleidoscope_trial',label:'Kaleidoscope_Trial',description:'（质量不稳定且生成速度慢，暂时关闭）',disabled:true},
]);
export function availableModel(value){return MODEL_OPTIONS.find(option=>option.value===value&&!option.disabled)?.value||MODEL_OPTIONS.find(option=>option.default).value;}
export function modelQualityFee(model,quality,modelFees){
  if(!MODEL_OPTIONS.some(option=>option.value===model))return null;
  return qualityFee(quality,modelFees?.[model]);
}
export function modelLabel(job){
  return MODEL_OPTIONS.find(option=>option.value===job?.model)?.label||'Prism White';
}
export function generationRequestPayload(values,mode,advanced){
  if(availableModel(values.model)!==values.model)throw new Error('Kaleidoscope_Trial 暂时关闭，请选择 Prism White。');
  const bpm=String(values.bpm??'').trim();
  const payload={audio_id:values.audioId,level:Number(values.level),bpm:bpm?Number(bpm):null,quality:values.quality,model:values.model};
  if(mode==='advanced'){
    if(!advanced)throw new Error('高级参数尚未读取');
    payload.advanced=advanced;
  }
  return payload;
}
export function restoredAudioFilename(job){
  const basename=String(job.original_filename||job.title||'track').replace(/\\/g,'/').split('/').pop();
  const name=basename.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,' ').trim().slice(0,140)||'track';
  const stem=name.replace(/\.[a-z0-9]{1,10}$/i,'')||'track';
  return `${stem}.mp3`;
}
export function restoredJobSettings(job){
  if(typeof job?.level!=='number'||!Number.isFinite(job.level))return null;
  return {level:job.level,
    bpm:[job.actual_bpm,job.bpm].find(value=>typeof value==='number'&&Number.isFinite(value)&&value>=20&&value<=500)??null,
    quality:QUALITY_OPTIONS.some(option=>option.value===job.quality)?job.quality:'medium',
    model:MODEL_OPTIONS.some(option=>option.value===job.model)?job.model:'prism_white'};
}

export function formatElapsed(seconds){
  const value=Math.max(0,Math.floor(Number(seconds)||0));
  return `${String(Math.floor(value/3600)).padStart(2,'0')}:${String(Math.floor(value/60)%60).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;
}
export function completedDurationLabel(job){
  if(job?.status!=='completed')return '';
  let seconds=job.elapsed_sec;
  if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0){
    const start=typeof job.started_at==='string'?Date.parse(job.started_at):NaN;
    const end=typeof job.finished_at==='string'?Date.parse(job.finished_at):NaN;
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return '';
    seconds=(end-start)/1000;
  }
  return `用时 ${formatElapsed(seconds)}`;
}
export function levelLabel(job){
  return typeof job?.level==='number'&&Number.isFinite(job.level)?job.level.toFixed(1):'—';
}
export function jobParameterSummary(job){
  const parts=[modelLabel(job)],quality=QUALITY_OPTIONS.find(option=>option.value===job?.quality);
  if(quality)parts.push(`${quality.label}（候选 ${quality.candidates}）`);
  const difficulty=job?.difficulty;
  if(Number.isInteger(difficulty)&&difficulty>=1&&difficulty<=6)
    parts.push(['EASY','BASIC','ADVANCED','EXPERT','MASTER','Re:MASTER'][difficulty-1]);
  return parts.join(' · ');
}
export function jobAdvancedSummary(job){
  const values=job?.advanced;
  if(!values||typeof values!=='object'||Array.isArray(values))return '';
  const parts=[],valid=(value,low,high)=>typeof value==='number'&&Number.isFinite(value)&&value>=low&&value<=high;
  // Older records receive current defaults in the gateway projection. Only a
  // versioned snapshot establishes these newer generation settings as history.
  if(job.advanced_version===1){
    const search={auto:'按模型自动',layout:'共享节奏比较配置',joint:'节奏与配置联合',hybrid:'共享拍点混合',event:'逐事件直接生成'}[values.phrase_search];
    if(search)parts.push(search);
    if(valid(values.temperature,0,1.5))parts.push(`温度 ${values.temperature}`);
    if(valid(values.top_p,Number.MIN_VALUE,1))parts.push(`Top-p ${values.top_p}`);
  }
  // Actual sampled seeds are retained in both old and new public snapshots.
  if(Number.isSafeInteger(values.seed)&&values.seed>=0)parts.push(`种子 ${values.seed}`);
  return parts.join(' · ');
}
export function estimatedTotalSeconds(job){
  const elapsed=job.elapsed_sec,progress=job.progress;
  if(typeof elapsed!=='number'||!Number.isFinite(elapsed)||elapsed<0)return null;
  if(job.status==='completed')return elapsed;
  if(!['generating','validating'].includes(job.status)||typeof progress!=='number'||
      !Number.isFinite(progress)||progress<=0||progress>=1)return null;
  const total=elapsed/progress;
  return Number.isFinite(total)&&total>0?total:null;
}
export function formatGenerationTime(elapsed,estimatedTotal){
  const validTotal=typeof estimatedTotal==='number'&&Number.isFinite(estimatedTotal)&&estimatedTotal>=0;
  const total=validTotal?formatElapsed(Math.ceil(Math.max(elapsed,estimatedTotal))):'--:--:--';
  return `${formatElapsed(elapsed)} / ${total}`;
}
export function estimatedWaitSeconds(job,now=Date.now()){
  if(job.status!=='queued'||typeof job.estimated_wait_sec!=='number'||
      !Number.isFinite(job.estimated_wait_sec)||job.estimated_wait_sec<0)return null;
  const measured=typeof job.wait_estimated_at==='string'?Date.parse(job.wait_estimated_at):NaN;
  if(!Number.isFinite(measured))return null;
  return Math.max(0,job.estimated_wait_sec-Math.max(0,(now-measured)/1000));
}
export function formatWaitTime(seconds){
  if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<0)return '预计等待时间估算中';
  const value=Math.ceil(seconds);
  return `预计等待 ${Math.floor(value/3600)}时${Math.floor(value/60)%60}分${value%60}秒`;
}
export function progressPercent(job){
  return job.status==='completed'?100:Math.min(99,Math.max(0,Math.floor((Number(job.progress)||0)*100)));
}
export function billingLabel(billing){
  if(!billing||!Number.isFinite(billing.fee)||billing.fee<=0)return '';
  const amount=Number(billing.fee).toLocaleString('zh-CN');
  if(billing.state==='charged')return `已扣除 ${amount} 积分`;
  if(billing.state==='refunded')return `已退回 ${amount} 积分`;
  if(billing.state==='reserved')return `已预扣 ${amount} 积分`;
  return '';
}
export function bpmLabel(job){
  const bpm=Number(job.actual_bpm??job.result?.timing?.effective_bpm??job.bpm);
  if(Number.isFinite(bpm)&&bpm>0)return `BPM ${Number(bpm.toFixed(2))}`;
  if(job.status==='queued')return 'BPM 待识别';
  return TERMINAL.has(job.status)?'BPM —':'BPM 识别中';
}
export function actorLabel(actor){
  if(!actor)return '';
  if(actor.source==='breaknet')return actor.name&&actor.qq&&actor.name!==`QQ ${actor.qq}`?`${actor.name} · QQ ${actor.qq}`:actor.qq?`QQ ${actor.qq}`:actor.name||'网站用户';
  if(actor.source==='local')return '本机';
  if(actor.source==='legacy')return '本机或历史API';
  return actor.user_id?`API · ${actor.user_id}`:'API';
}
export function sameOriginFile(value,id,origin,allowAdmin=false){
  if(typeof value!=='string')return null;
  try{
    const url=new URL(value,origin);
    return url.origin===origin&&new RegExp(`^/break/ai-chart/${allowAdmin?'(?:admin/)?':''}jobs/${id}/files/(track\\.mp3|maidata\\.txt)$`).test(url.pathname)?url.href:null;
  }catch{return null;}
}

// Keep the expensive iframe/WASM runtime for this page, not for each record.
// The SDK has a serial command queue but no public load-cancel/theme command.
// Only the latest request retains its fetched data; old loads finish hidden.
export function createReusablePreview({readChart,loadSDK,createPlayer,onLoading,onReady,onError,onHidden,onChart,onPlayback}){
  let destroyed=false,selected=null,visible=null,player=null,ready=null,hasLoaded=false,serial=Promise.resolve();
  const current=request=>!destroyed&&selected===request&&!request.abort.signal.aborted;
  function pause(){if(player&&hasLoaded)void player.pause().catch(()=>{});}
  function hide(){
    if(selected){selected.abort.abort();selected.payload=null;selected=null;}
    visible=null;pause();onHidden();
  }
  function reset(){
    hide();const old=player;player=null;ready=null;hasLoaded=false;serial=Promise.resolve();old?.destroy();
  }
  function show(job){
    if(destroyed)return Promise.resolve();
    if(job?.status!=='completed'){if(selected)hide();return Promise.resolve();}
    if(selected?.key===job.id)return selected.promise;
    hide();
    const request={key:job.id,job,abort:new AbortController(),payload:null,promise:null};selected=request;onLoading(job);
    request.promise=(async()=>{
      try{
        let [chart,sdk]=await Promise.all([readChart(job,request.abort.signal),loadSDK()]);
        if(!current(request))return;
        onChart?.(chart.maidata,job);
        request.payload=chart;chart=null;
        const run=serial.then(async()=>{
          if(!current(request))return;
          if(!player){
            const created=createPlayer(sdk);player=created;hasLoaded=false;
            created.on('error',event=>{if(player===created&&visible&&current(visible))onError(event,visible.job);});
            created.on('playing',()=>{if(player===created&&visible&&current(visible))onPlayback?.(visible.job);});
            ready=Promise.resolve(created.ready).then(()=>created).catch(error=>{
              if(player===created){player=null;ready=null;hasLoaded=false;created.destroy();}
              throw error;
            });
          }
          const active=await ready;if(!current(request)||player!==active)return;
          // The renderer rejects pause before the first successful chart load.
          if(hasLoaded)await active.pause();if(!current(request)||player!==active)return;
          const payload=request.payload;request.payload=null;
          hasLoaded=false;await active.load(payload);if(player===active)hasLoaded=true;
          if(!current(request)||player!==active)return;
          await active.setSettings({noteSkin:'DX'});if(!current(request)||player!==active)return;
          visible=request;onReady(job);
        });
        serial=run.catch(()=>{});
        await run;
      }catch(error){if(current(request))onError(error,job);}
      finally{request.payload=null;}
    })();
    return request.promise;
  }
  return {show,hide,reset,pause,get key(){return selected?.key??null;},destroy(){if(destroyed)return;destroyed=true;reset();}};
}

export const ENTRY_WARNING_VERSION='v1';
export function entryWarningKey(userId){
  const value=String(userId??'');
  return /^[1-9][0-9]{0,19}$/.test(value)?`breaknet:ai-chart:entry-warning:${ENTRY_WARNING_VERSION}:${value}`:null;
}
export function entryWarningAccepted(window,userId){
  const key=entryWarningKey(userId);
  if(!key)return false;
  try{return window.localStorage.getItem(key)==='1';}catch{return false;}
}

export function mountAIChartWarning(container,{userId,onAccept}){
  const document=container.ownerDocument,window=document.defaultView;
  const dialog=document.createElement('dialog');dialog.className='ai-entry-dialog';
  const id=`ai-entry-${window.crypto.randomUUID()}`;
  dialog.setAttribute('aria-labelledby',`${id}-title`);dialog.setAttribute('aria-describedby',`${id}-warning`);
  dialog.setAttribute('closedby','none');
  dialog.innerHTML=`<form class="ai-entry-form">
    <div class="ai-entry-icon" aria-hidden="true">!</div><h2 id="${id}-title">使用须知</h2>
    <p class="ai-entry-engine">生图引擎：<a href="https://github.com/baiqieji233/ChroMai" target="_blank" rel="noopener noreferrer">ChroMai<span aria-hidden="true"> ↗</span></a></p>
    <p class="ai-entry-warning" id="${id}-warning">该网页仅体验使用，并不代表完全认同由AI创作的Maimai谱面！</p>
    <div class="ai-entry-promises">
      <label><input type="checkbox" name="personal" required><span>本人承诺将生成的谱面仅供个人娱乐参考使用</span></label>
      <label><input type="checkbox" name="attribution" required><span>本人承诺将生成的谱面标注为AI创作并不以个人名义发布至视频网站/谱面站</span></label>
    </div>
    <button class="ai-entry-confirm" type="submit" disabled>同意并进入</button>
  </form>`;
  const form=dialog.querySelector('form'),confirm=dialog.querySelector('button');
  const checkboxes=[...dialog.querySelectorAll('input[type="checkbox"]')];
  let destroyed=false;
  const previousOverflow=document.body.style.overflow;
  function update(){confirm.disabled=!checkboxes.every(input=>input.checked);}
  function cancel(event){event.preventDefault();}
  function keydown(event){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();}}
  function closed(){
    if(destroyed||dialog.open)return;
    dialog.showModal();checkboxes[0].focus();
  }
  function destroy(){
    if(destroyed)return;destroyed=true;
    dialog.removeEventListener('cancel',cancel);form.removeEventListener('submit',submit);
    dialog.removeEventListener('keydown',keydown);dialog.removeEventListener('close',closed);
    for(const input of checkboxes)input.removeEventListener('change',update);
    if(dialog.open)dialog.close();dialog.remove();document.body.style.overflow=previousOverflow;
  }
  function submit(event){
    event.preventDefault();if(destroyed||!checkboxes.every(input=>input.checked))return;
    const key=entryWarningKey(userId);
    if(key)try{window.localStorage.setItem(key,'1');}catch{/* This visit remains accepted if browser storage is unavailable. */}
    destroy();onAccept();
  }
  form.addEventListener('submit',submit);dialog.addEventListener('cancel',cancel);
  dialog.addEventListener('keydown',keydown);dialog.addEventListener('close',closed);
  for(const input of checkboxes)input.addEventListener('change',update);
  document.body.append(dialog);document.body.style.overflow='hidden';dialog.showModal();
  checkboxes[0].focus();
  return {destroy};
}

export function mountAIChart(container,options){
  const window=container.ownerDocument.defaultView;
  if(entryWarningAccepted(window,options.userId))return mountAIChartContent(container,options);
  let content=null,destroyed=false;
  container.replaceChildren();
  const warning=mountAIChartWarning(container,{userId:options.userId,onAccept(){
    if(!destroyed){
      content=mountAIChartContent(container,options);
      const heading=container.querySelector('h1');heading.tabIndex=-1;heading.focus({preventScroll:true});
    }
  }});
  return {destroy(){if(destroyed)return;destroyed=true;warning.destroy();content?.destroy();container.replaceChildren();}};
}

function mountAIChartContent(container,options){
  const document=container.ownerDocument,window=document.defaultView;
  const element=(tag,cls,value)=>{const result=document.createElement(tag);if(cls)result.className=cls;if(value!==undefined)result.textContent=value;return result;};
  const root=element('section','ai-chart');
  // All server and filename content is inserted via textContent, never this template.
  root.innerHTML=`
    <header class="ai-heading"><div><div class="ai-heading-line"><h1>AI写谱</h1><span class="ai-beta">BETA</span></div><p class="ai-selected-model">Prism White</p></div><span class="ai-service" role="status">正在连接</span></header>
    <div class="ai-layout"><section class="ai-card ai-compose" aria-label="生成谱面"><h2>生成参数</h2>
      <div class="ai-settings-tabs" role="tablist" aria-label="参数设置"><button type="button" role="tab" data-settings-mode="basic" aria-selected="true">基础</button><button type="button" role="tab" data-settings-mode="advanced" aria-selected="false" aria-haspopup="dialog">高级<span class="ai-mode-count" hidden></span></button></div>
      <form class="ai-form"><label class="ai-drop"><input type="file" name="file" accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac" required>
        <span class="ai-upload-icon" aria-hidden="true">＋</span><strong class="ai-file-label">选择或拖入音频</strong><span class="ai-file-note">最多 32 MiB · 最长 4 分钟</span></label>
        <div class="ai-audio-source"></div><div class="ai-audio-state" role="status" hidden></div><button class="ai-audio-retry ai-retry" type="button" hidden>重新上传</button>
        <div class="ai-fields"><div class="ai-basic-field"><div class="ai-parameter-heading" data-basic-help="level"><label for="ai-basic-level">定数</label></div><input id="ai-basic-level" name="level" type="number" min="12.0" max="15.0" step="0.1" value="14.0" placeholder="14.0" required><small class="ai-parameter-hint">推荐 12.0–15.0 · 步长 0.1</small></div><div class="ai-basic-field"><div class="ai-parameter-heading" data-basic-help="bpm"><label for="ai-basic-bpm">BPM</label></div><input id="ai-basic-bpm" name="bpm" type="number" min="20" max="500" step="any" placeholder="自动识别"><div class="ai-bpm-actions"><button type="button" data-bpm-factor="0.5" aria-label="BPM 减半">÷2</button><button type="button" data-bpm-factor="2" aria-label="BPM 加倍">×2</button><small class="ai-parameter-hint">留空自动识别</small></div></div></div>
        <div class="ai-model"><span class="ai-quality-label ai-parameter-heading" data-basic-help="model">模型</span><input type="hidden" name="model" value="prism_white"><div class="ai-model-switch" role="radiogroup" data-model="prism_white"></div></div>
        <div class="ai-search-quality ai-quality"><span class="ai-quality-label ai-parameter-heading" data-basic-help="quality">质量</span><input type="hidden" name="quality" value="medium"><button class="ai-quality-trigger" type="button" aria-haspopup="listbox" aria-expanded="false"><span class="ai-quality-value"></span><span class="ai-quality-chevron" aria-hidden="true"></span></button><div class="ai-quality-menu" role="listbox" aria-label="质量" hidden></div></div>
        <button class="ai-advanced-edit" type="button" hidden><span>高级设置</span><span class="ai-advanced-summary">使用默认参数</span><span aria-hidden="true">›</span></button>
        <dialog class="ai-advanced-dialog" aria-labelledby="ai-advanced-title"><header class="ai-drawer-heading"><div><h2 id="ai-advanced-title">高级设置</h2><p class="ai-drawer-count">使用默认参数</p></div><button type="button" class="ai-drawer-close" aria-label="关闭高级设置">×</button></header><div class="ai-drawer-body"><div class="ai-presets-host"></div><div class="ai-advanced-panel" role="tabpanel" aria-label="高级设置"><div class="ai-advanced-toolbar"><span>生成参数</span><button class="ai-advanced-reset" type="button">全部恢复默认</button></div><div class="ai-advanced-loading" role="status">正在读取生成参数…</div><div class="ai-advanced-fields"></div></div></div><footer class="ai-drawer-footer"><span>设置将用于下一次生成</span><button type="button" class="ai-drawer-done">完成设置</button></footer></dialog>
        <div class="ai-billing"><span class="ai-credit-balance">余额 —</span><strong class="ai-generation-fee">正在读取价格…</strong></div>
        <div class="ai-form-error" role="alert" hidden></div><button class="ai-submit" type="submit" disabled>正在读取积分…</button>
      </form>
    </section><section class="ai-card ai-result" aria-label="生成结果" tabindex="-1">
      <div class="ai-result-heading"><h2>谱面预览</h2><span class="ai-job-status"></span></div>
      <button class="ai-current-task" type="button" hidden><span class="ai-current-copy"><strong>我的当前任务</strong><span class="ai-current-title"></span></span><span class="ai-current-state"></span></button>
      <div class="ai-empty"><span aria-hidden="true">✧</span><p>让音乐成为谱面</p></div>
      <div class="ai-job" hidden><div class="ai-job-heading"><strong class="ai-job-title"></strong><div class="ai-job-tags"><span class="ai-job-level"></span><span class="ai-job-bpm"></span></div></div>
        <div class="ai-job-model"></div><div class="ai-job-parameters" hidden></div><div class="ai-job-actor" hidden></div>
        <div class="ai-queued" role="status" hidden><span class="ai-queue-position"></span><span class="ai-queue-wait"></span></div>
        <div class="ai-progress" hidden><div class="ai-progress-hero"><div class="ai-progress-orbit" aria-hidden="true"><svg viewBox="0 0 120 120"><circle class="ai-orbit-track" cx="60" cy="60" r="53"/><circle class="ai-orbit-value" cx="60" cy="60" r="53" pathLength="100"/></svg></div><span class="ai-percent">0%</span></div><span class="ai-elapsed" title="已用时 / 预计总用时（根据当前生成进度估算）">00:00:00 / --:--:--</span><div class="ai-progress-track" role="progressbar" aria-label="生成进度" aria-valuemin="0" aria-valuemax="100"><span></span></div></div>
        <div class="ai-job-billing" role="status" hidden></div><div class="ai-job-error" role="alert" hidden></div><div class="ai-view-toolbar" hidden><div class="ai-view-tabs" role="tablist" aria-label="预览方式"><button type="button" role="tab" data-preview-view="board" aria-selected="true">盘面</button><button type="button" role="tab" data-preview-view="source" aria-selected="false">谱文</button></div><button type="button" class="ai-copy-source" hidden disabled>复制谱文</button></div><div class="ai-preview-state" role="status" hidden></div><div class="ai-preview" role="tabpanel" aria-label="盘面" hidden></div><pre class="ai-chart-source" role="tabpanel" aria-label="谱文" tabindex="0" hidden></pre><div class="ai-copy-state" role="status" hidden></div>
        <div class="ai-output" hidden><span class="ai-output-time"></span><div><button class="ai-restore" type="button">恢复参数</button><button class="ai-download-zip" type="button">下载压缩包</button><button class="ai-download-chart" type="button">下载谱面</button><button class="ai-download-audio" type="button">下载音频</button></div></div>
        <div class="ai-download-state" role="status" hidden></div>
        <div class="ai-restore-state" role="status" hidden></div>
        <div class="ai-player-credit" hidden><a href="https://github.com/Team-MiaCode/MiaView_Web" target="_blank" rel="noreferrer">MiaView / MiaCode</a><a href="${RUNTIME}/renderer/LICENSE_SCOPE.md" target="_blank" rel="noreferrer">许可</a></div>
      </div>
    </section></div>
    <section class="ai-history" aria-label="生成记录"><div class="ai-history-heading"><h2>生成记录</h2><span class="ai-history-count">0</span><div class="ai-history-scope" role="group" aria-label="记录范围" hidden><button type="button" data-scope="all" aria-pressed="false">全部任务</button><button type="button" data-scope="mine" aria-pressed="true">我的任务</button></div></div><div class="ai-history-list"></div><button class="ai-more" type="button" hidden>加载更多</button></section>`;
  container.replaceChildren(root);
  const $=selector=>root.querySelector(selector);
  const state={destroyed:false,jobs:[],total:0,limit:20,selected:null,loading:false,uploading:false,abort:new AbortController(),
    elapsedStart:null,elapsedBase:0,elapsedKey:null,estimatedTotal:null,
    submissionKey:window.crypto.randomUUID(),fileKey:null,pollTimer:null,timer:null,preferenceTimer:null,preferencesReady:false,formDirty:false,downloadBusy:false,downloadKind:null,downloadAbort:null,
    modelFees:null,fee:null,balance:null,audioId:null,audioBusy:false,audioRevision:0,audioAbort:null,bpmRevision:0,analysisFailed:false,
    ownJobs:[],canViewAll:false,capabilityReady:false,scope:'mine',viewRevision:0,loadedCount:0,restoring:false,restoreAbort:null,
    settingsMode:'basic',advanced:null,advancedSchema:null,advancedReady:false,serviceAvailable:null,
    previewView:'board',chartText:'',chartKey:null,previewReady:false};
  let availability=null,closedDialog=null,healthTimer=null,reconnectTimer=null,settingsLoaded=false,settingsRequest=null;
  let presets=null,audioControl=null,drawerFocus=null,drawerOverflow=null;
  const setText=(selector,value)=>{const node=$(selector);if(node.textContent!==String(value))node.textContent=value;};
  const fileInput=$('input[name="file"]'),form=$('.ai-form');
  const choices=[];
  function choiceControl(selector,name,items){
    const wrapper=$(selector),trigger=wrapper.querySelector('.ai-quality-trigger'),menu=wrapper.querySelector('.ai-quality-menu');
    const label=wrapper.querySelector('.ai-quality-label'),value=wrapper.querySelector('.ai-quality-value');
    const id=`ai-${name}-${window.crypto.randomUUID()}`;
    label.id=id;menu.id=`${id}-options`;value.id=`${id}-value`;
    trigger.setAttribute('aria-labelledby',`${label.id} ${value.id}`);trigger.setAttribute('aria-controls',menu.id);
    function content(target,option){
      target.replaceChildren(element('span','ai-quality-name',option.label));
      if(option.description)target.append(element('span','ai-quality-description',option.description));
      if(option.default)target.append(element('small','ai-quality-default','（默认）'));
    }
    function set(selectedValue){
      const selected=items.find(option=>option.value===selectedValue)||items.find(option=>option.default);
      form.elements[name].value=selected.value;content(value,selected);
      for(const option of menu.children)option.setAttribute('aria-selected',String(option.dataset.value===selected.value));
      if(name==='quality')updatePrice();
    }
    function close(restoreFocus=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restoreFocus)trigger.focus();}
    function open(index=items.findIndex(option=>option.value===form.elements[name].value)){
      if(trigger.disabled)return;for(const control of choices)control.close();
      menu.hidden=false;trigger.setAttribute('aria-expanded','true');menu.children[Math.max(0,index)].focus();
    }
    for(const option of items){
      const button=element('button','ai-quality-option');button.type='button';button.dataset.value=option.value;
      button.setAttribute('role','option');button.tabIndex=-1;content(button,option);menu.append(button);
    }
    trigger.addEventListener('click',()=>{if(menu.hidden)open();else close();});
    trigger.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();open(event.key==='ArrowUp'?items.length-1:undefined);}});
    menu.addEventListener('click',event=>{const option=event.target.closest('[role="option"]');if(!option||!menu.contains(option))return;set(option.dataset.value);close(true);preferenceChanged();});
    menu.addEventListener('keydown',event=>{
      const index=[...menu.children].indexOf(document.activeElement);let next=null;
      if(event.key==='ArrowDown')next=(index+1)%items.length;if(event.key==='ArrowUp')next=(index+items.length-1)%items.length;
      if(event.key==='Home')next=0;if(event.key==='End')next=items.length-1;
      if(next!==null){event.preventDefault();menu.children[next].focus();}else if(event.key==='Escape'){event.preventDefault();close(true);}else if(event.key==='Tab')close();
    });
    wrapper.addEventListener('focusout',event=>{if(!wrapper.contains(event.relatedTarget))close();});
    const control={wrapper,triggers:[trigger],set,close};choices.push(control);set(items.find(option=>option.default).value);return control;
  }
  function modelSwitchControl(){
    const wrapper=$('.ai-model'),group=wrapper.querySelector('.ai-model-switch'),label=wrapper.querySelector('.ai-quality-label');
    label.id=`ai-model-${window.crypto.randomUUID()}`;group.setAttribute('aria-labelledby',label.id);
    const buttons=MODEL_OPTIONS.map(option=>{
      const button=element('button','ai-model-option');button.type='button';button.dataset.value=option.value;
      button.dataset.unavailable=String(!!option.disabled);button.disabled=!!option.disabled;
      button.setAttribute('role','radio');button.setAttribute('aria-label',`${option.label}${option.description}`);
      const name=element('span','ai-model-name');
      const [first,...rest]=option.label.split('_');name.textContent=first+(rest.length?'_':'');
      if(rest.length)name.append(document.createElement('wbr'),document.createTextNode(rest.join('_')));
      button.append(name,element('small','ai-model-description',option.description));group.append(button);return button;
    });
    function set(value){
      const selected=MODEL_OPTIONS.find(option=>option.value===availableModel(value));
      form.elements.model.value=selected.value;group.dataset.model=selected.value;
      for(const button of buttons){
        const active=button.dataset.value===selected.value;button.setAttribute('aria-checked',String(active));button.tabIndex=active?0:-1;
      }
      setText('.ai-selected-model',selected.label);updatePrice();return selected.value;
    }
    function choose(button){
      if(button.disabled||button.dataset.value===form.elements.model.value)return;
      set(button.dataset.value);preferenceChanged();
    }
    buttons.forEach((button,index)=>{
      button.addEventListener('click',()=>choose(button));
      button.addEventListener('keydown',event=>{
        if(button.disabled)return;
        const enabled=buttons.filter(item=>!item.disabled),position=enabled.indexOf(button);let next;
        if(event.key==='ArrowRight'||event.key==='ArrowDown')next=(position+1)%enabled.length;
        if(event.key==='ArrowLeft'||event.key==='ArrowUp')next=(position+enabled.length-1)%enabled.length;
        if(event.key==='Home')next=0;if(event.key==='End')next=enabled.length-1;
        if(next===undefined)return;event.preventDefault();enabled[next].focus();choose(enabled[next]);
      });
    });
    const control={wrapper,triggers:buttons,set,close(){}};choices.push(control);
    set(MODEL_OPTIONS.find(option=>option.default).value);return control;
  }
  const modelChoice=modelSwitchControl();
  const qualityChoice=choiceControl('.ai-search-quality','quality',QUALITY_OPTIONS);
  const basicHelp={
    level:{label:'定数',help:'目标谱面定数，不是音符数量的硬性保证。当前支持12.0–15.0，数值越高通常越密集、配置越复杂。默认14.0。'},
    bpm:{label:'BPM',help:'音乐每分钟的拍数。音频上传后自动识别并填入，仍可手动修改；留空会在生成时分析。高级节拍表填写后，以节拍表为准。'},
    model:{label:'模型',help:'当前使用Prism White生成。Kaleidoscope_Trial因质量不稳定且生成速度慢暂时关闭；旧任务仍显示原模型，可继续预览和下载。'},
    quality:{label:'质量',help:'候选搜索预算：low为1，medium为2，high为4。数量越多通常越慢，不保证一定更好；费用随模型和档位变化。高级模式不会改变此计费规则。'},
  };
  const helpControls=[...root.querySelectorAll('[data-basic-help]')].map(heading=>attachParameterHelp(heading,basicHelp[heading.dataset.basicHelp]));
  const advancedDialog=$('.ai-advanced-dialog');
  function updateAdvancedSummary(){
    const count=state.advanced?.getModifiedCount()||0,label=count?`已修改 ${count} 项`:'使用默认参数';
    setText('.ai-advanced-summary',label);setText('.ai-drawer-count',label);
    setText('.ai-mode-count',count);$('.ai-mode-count').hidden=!count;
  }
  function closeAdvanced({restoreFocus=true}={}){
    if(!advancedDialog.open)return;
    advancedDialog.close();
    if(drawerOverflow!==null){document.body.style.overflow=drawerOverflow;drawerOverflow=null;}
    if(restoreFocus&&drawerFocus?.isConnected)drawerFocus.focus({preventScroll:true});
    drawerFocus=null;
  }
  function openAdvanced(){
    if(state.serviceAvailable!==true||state.uploading||state.restoring||advancedDialog.open)return;
    for(const control of choices)control.close();
    drawerFocus=document.activeElement;drawerOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';advancedDialog.showModal();
    $('.ai-drawer-close').focus({preventScroll:true});
  }
  advancedDialog.addEventListener('cancel',event=>{event.preventDefault();closeAdvanced();});
  advancedDialog.addEventListener('click',event=>{if(event.target===advancedDialog){const r=advancedDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeAdvanced();}});
  $('.ai-drawer-close').addEventListener('click',()=>closeAdvanced());
  $('.ai-drawer-done').addEventListener('click',()=>{if(!state.advanced||state.advanced.validate({report:true}))closeAdvanced();});
  $('.ai-advanced-edit').addEventListener('click',openAdvanced);
  function setSettingsMode(mode){
    if(!['basic','advanced'].includes(mode))return;
    state.settingsMode=mode;root.classList.toggle('is-advanced',mode==='advanced');
    $('.ai-advanced-edit').hidden=mode!=='advanced';
    if(mode==='basic')closeAdvanced();
    for(const button of root.querySelectorAll('[data-settings-mode]')){const active=button.dataset.settingsMode===mode;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;}
    state.submissionKey=window.crypto.randomUUID();updateSubmit();
  }
  const modeButtons=[...root.querySelectorAll('[data-settings-mode]')];
  modeButtons.forEach((button,index)=>{
    button.addEventListener('click',()=>{setSettingsMode(button.dataset.settingsMode);if(button.dataset.settingsMode==='advanced')openAdvanced();});
    button.addEventListener('keydown',event=>{let next;if(['ArrowLeft','ArrowUp','Home'].includes(event.key))next=0;if(['ArrowRight','ArrowDown','End'].includes(event.key))next=1;if(next===undefined)return;event.preventDefault();modeButtons[next].focus();setSettingsMode(modeButtons[next].dataset.settingsMode);if(next===1)openAdvanced();});
  });
  $('.ai-advanced-reset').addEventListener('click',()=>{state.advanced?.reset();updateAdvancedSummary();preferenceChanged();});
  function parameterSnapshot(){
    if(!form.elements.level.checkValidity()||!form.elements.bpm.checkValidity())throw Error('请先填写有效的定数与 BPM');
    if(!state.advanced?.validate({report:true}))throw Error('请先修正高级参数');
    return {level:Number(form.elements.level.value),bpm:form.elements.bpm.value.trim()?Number(form.elements.bpm.value):null,quality:form.elements.quality.value,model:form.elements.model.value,mode:state.settingsMode,advanced:state.advanced.getValue()};
  }
  function applyParameterSnapshot(snapshot){
    if(state.uploading||state.restoring||state.serviceAvailable!==true)throw Error('请等待当前操作完成');
    const advanced=normalizeAdvancedValues(state.advancedSchema,snapshot.advanced||{});
    form.elements.level.value=String(snapshot.level);form.elements.bpm.value=snapshot.bpm===null?'':String(snapshot.bpm);
    state.bpmRevision++;modelChoice.set(snapshot.model);qualityChoice.set(snapshot.quality);state.advanced.setValue(advanced);
    setSettingsMode(snapshot.mode);updateAdvancedSummary();preferenceChanged();
    return {message:availableModel(snapshot.model)!==snapshot.model?'已应用预设；原模型暂时关闭，已改用 Prism White。':'已应用预设'};
  }
  function configureAdvanced(data){
    if(state.advanced)return;
    if(!data.advanced_schema||!Array.isArray(data.advanced_schema.fields))return;
    state.advancedSchema=data.advanced_schema;
    state.advanced=mountAdvancedFields($('.ai-advanced-fields'),{schema:data.advanced_schema,onChange(){updateAdvancedSummary();preferenceChanged();}});
    state.advanced.setValue(data.settings?.advanced||{});
    state.advancedReady=true;$('.ai-advanced-loading').hidden=true;
    presets=mountParameterPresets($('.ai-presets-host'),{userId:options.userId,schema:data.advanced_schema,getSnapshot:parameterSnapshot,onApply:applyParameterSnapshot});
    updateAdvancedSummary();updateSubmit();
  }
  function preferenceChanged(){
    state.formDirty=true;state.submissionKey=window.crypto.randomUUID();
    clearTimeout(state.preferenceTimer);state.preferenceTimer=setTimeout(()=>{void savePreferences();},500);
  }
  const outsideChoice=event=>{for(const control of choices)if(!control.wrapper.contains(event.target))control.close();};
  document.addEventListener('pointerdown',outsideChoice);
  const token=()=>options.token?.()||'';
  async function fetchResource(path,init={}){
    let response;
    try{response=await window.fetch(path,{...init,signal:init.signal||state.abort.signal,cache:'no-store',credentials:'same-origin',
      headers:{...init.headers,Authorization:`Bearer ${token()}`}});}
    catch(error){if(path!==API+'/health'&&!state.destroyed&&!init.signal?.aborted)void checkAvailability();throw error;}
    if(response.status===401||response.status===403){
      if(state.scope==='all'){state.jobs=[];state.canViewAll=false;state.scope='mine';state.viewRevision++;disposePreview();render();}
      options.onUnauthorized?.();const error=new Error(response.status===403?'当前账号没有使用权限':'登录已失效，请重新登录');error.status=response.status;throw error;
    }
    if(!response.ok){const body=await response.json().catch(()=>({}));const message=body.detail||body.error;if(message===SERVICE_CLOSED_MESSAGE)availability?.markUnavailable();else if(response.status>=500&&path!==API+'/health')void checkAvailability();const error=new Error(typeof message==='string'?message:`服务暂时不可用 (${response.status})`);error.status=response.status;throw error;}
    return response;
  }
  async function json(path,init){return(await fetchResource(API+path,init)).json();}
  function pending(){return state.ownJobs.find(job=>!TERMINAL.has(job.status));}
  audioControl=mountAudioSource($('.ai-audio-source'),{onReplace(){if(!fileInput.disabled)fileInput.click();},onPlayback(){previewController.pause();}});
  function updateBilling(data){
    if(MODEL_OPTIONS.every(model=>QUALITY_OPTIONS.every(quality=>modelQualityFee(model.value,quality.value,data?.model_fees)!==null)))
      state.modelFees=Object.fromEntries(MODEL_OPTIONS.map(model=>[model.value,{...data.model_fees[model.value]}]));
    if(Number.isFinite(data?.balance)&&data.balance>=0){
      const previous=state.balance;state.balance=data.balance;
      if(previous!==null&&previous!==state.balance)window.dispatchEvent(new window.CustomEvent('breaknet:credit-updated'));
    }
    setText('.ai-credit-balance',state.balance===null?'余额 —':`余额 ${state.balance.toLocaleString('zh-CN')} 积分`);
    updatePrice();
  }
  function updatePrice(){
    state.fee=modelQualityFee(form.elements.model.value,form.elements.quality.value,state.modelFees);
    setText('.ai-generation-fee',state.fee===null?'正在读取价格…':`${state.fee.toLocaleString('zh-CN')} 积分 / 张`);
    updateSubmit();
  }
  function updateSubmit(){
    const insufficient=state.fee!==null&&state.balance!==null&&state.balance<state.fee;
    const locked=state.uploading||state.restoring||state.serviceAvailable!==true;
    const advancedUnavailable=state.settingsMode==='advanced'&&!state.advancedReady;
    $('.ai-submit').disabled=locked||advancedUnavailable||availableModel(form.elements.model.value)!==form.elements.model.value||state.audioBusy||!state.audioId||!!pending()||state.balance===null||state.fee===null||insufficient;
    setText('.ai-submit',state.uploading?'正在提交…':state.restoring?'正在恢复…':pending()?'已有任务进行中':state.balance===null?'正在读取积分…':state.fee===null?'正在读取价格…':insufficient?'积分不足':state.audioBusy?'正在识别 BPM…':'开始生成');
    fileInput.disabled=locked;
    for(const input of form.querySelectorAll('input:not([type=file])'))if(!input.closest('.ai-advanced-fields'))input.disabled=locked;
    for(const control of choices){for(const trigger of control.triggers)trigger.disabled=locked||trigger.dataset.unavailable==='true';if(locked)control.close();}
    state.advanced?.setDisabled(locked||state.settingsMode!=='advanced');
    audioControl?.setDisabled(locked);presets?.setDisabled(locked||!state.advancedReady);
    for(const button of root.querySelectorAll('[data-settings-mode]'))button.disabled=locked;
    $('.ai-advanced-edit').disabled=locked;
    for(const button of root.querySelectorAll('[data-bpm-factor]'))button.disabled=locked||adjustedBpm(form.elements.bpm.value,Number(button.dataset.bpmFactor))===null;
    $('.ai-advanced-reset').disabled=locked||!state.advancedReady;
    $('.ai-audio-retry').disabled=locked||state.audioBusy;
    $('.ai-restore').disabled=locked||state.audioBusy||!!pending();
    $('.ai-restore').setAttribute('aria-busy',String(state.restoring));
    setText('.ai-restore',state.restoring?'恢复中…':'恢复参数');
  }
  function fileChanged(){
    const file=fileInput.files?.[0];
    const revision=++state.audioRevision;
    state.audioAbort?.abort();state.audioAbort=null;state.audioId=null;state.audioBusy=false;state.analysisFailed=false;
    form.elements.bpm.value='';state.bpmRevision++;
    state.submissionKey=window.crypto.randomUUID();
    setText('.ai-file-label',file?.name||'选择或拖入音频');
    setText('.ai-file-note',file?`${(file.size/1048576).toFixed(2)} MiB`:'最多 32 MiB · 最长 4 分钟');
    $('.ai-drop').classList.toggle('has-file',!!file);
    $('.ai-form-error').hidden=true;$('.ai-audio-state').hidden=true;$('.ai-audio-retry').hidden=true;
    const valid=!!file&&file.size>0&&file.size<=MAX_BYTES;
    root.classList.toggle('has-audio',valid);audioControl.setFile(valid?file:null);
    if(file&&(!file.size||file.size>MAX_BYTES)){setText('.ai-form-error','请选择不超过 32 MiB 的有效音频');$('.ai-form-error').hidden=false;}
    else if(file)void prepareAudio(file,revision);
    updateSubmit();
  }
  async function prepareAudio(file,revision){
    const abort=new AbortController();state.audioAbort=abort;state.audioBusy=true;
    const bpmRevision=state.bpmRevision;
    const current=()=>!state.destroyed&&revision===state.audioRevision;
    setText('.ai-audio-state','正在上传并识别 BPM…');$('.ai-audio-state').hidden=false;$('.ai-audio-retry').hidden=true;$('.ai-form-error').hidden=true;updateSubmit();
    try{
      if(!await checkAvailability()){if(current()){$('.ai-audio-state').hidden=true;$('.ai-audio-retry').hidden=false;}return;}
      if(!current()||abort.signal.aborted)return;
      const body=new window.FormData();body.append('file',file);
      const data=await json('/audio',{method:'POST',body,signal:abort.signal});
      if(!current())return;
      if(typeof data.audio_id!=='string'||!data.audio_id)throw new Error('音频上传失败，请重新选择文件');
      state.audioId=data.audio_id;updateBilling(data);
      audioControl.setDuration(data.duration_sec);
      const bpm=Number(data.actual_bpm);
      state.analysisFailed=!Number.isFinite(bpm)||bpm<=0;
      if(!state.analysisFailed){
        if(state.bpmRevision===bpmRevision){form.elements.bpm.value=String(Number(bpm.toFixed(2)));preferenceChanged();}
        setText('.ai-audio-state',`已识别 BPM ${Number(bpm.toFixed(2))} · 可修改`);
      }else setText('.ai-audio-state',data.analysis_error||'未能识别 BPM，可手动填写或留空重试');
    }catch(error){
      if(!current()||abort.signal.aborted)return;
      state.audioId=null;$('.ai-audio-state').hidden=true;
      setText('.ai-form-error',error.message||'音频上传失败，请重新选择文件');$('.ai-form-error').hidden=false;
      $('.ai-audio-retry').hidden=false;
    }finally{
      if(current()){state.audioBusy=false;state.audioAbort=null;updateSubmit();}
    }
  }
  async function savePreferences(){
    if(state.restoring||!state.preferencesReady||!state.formDirty)return;
    const level=Number(form.elements.level.value),bpm=form.elements.bpm.value.trim();
    if(!form.elements.level.checkValidity()||!form.elements.bpm.checkValidity())return;
    if(state.advanced&&!state.advanced.validate({report:false}))return;
    const advanced=state.advanced?.getValue();
    try{const data=await json('/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({level,bpm:bpm?Number(bpm):null,quality:form.elements.quality.value,model:form.elements.model.value,...(advanced?{advanced}:{})})});if(!state.destroyed)updateBilling(data);}catch{/* Generation errors are shown on submission; preferences never block it. */}
  }
  for(const input of form.querySelectorAll('.ai-basic-field input'))input.addEventListener('input',preferenceChanged);
  form.elements.bpm.addEventListener('input',()=>{state.bpmRevision++;updateSubmit();});
  for(const button of root.querySelectorAll('[data-bpm-factor]'))button.addEventListener('click',()=>{
    const value=adjustedBpm(form.elements.bpm.value,Number(button.dataset.bpmFactor));if(value===null||button.disabled)return;
    form.elements.bpm.value=String(Number(value.toFixed(4)));state.bpmRevision++;preferenceChanged();updateSubmit();
  });
  fileInput.addEventListener('change',fileChanged);
  $('.ai-audio-retry').addEventListener('click',()=>{const file=fileInput.files?.[0];if(file&&!state.audioBusy&&!state.restoring&&!state.uploading)void prepareAudio(file,state.audioRevision);});
  const drop=$('.ai-drop');
  for(const name of ['dragenter','dragover'])drop.addEventListener(name,event=>{event.preventDefault();if(!state.uploading&&!state.restoring)drop.classList.add('dragging');});
  for(const name of ['dragleave','drop'])drop.addEventListener(name,event=>{event.preventDefault();drop.classList.remove('dragging');});
  drop.addEventListener('drop',event=>{if(state.uploading||state.restoring||!event.dataTransfer.files.length)return;const transfer=new window.DataTransfer();transfer.items.add(event.dataTransfer.files[0]);fileInput.files=transfer.files;fileChanged();});
  // Native number constraints run before submit. Reveal any collapsed group
  // before the browser tries to focus its invalid input.
  form.addEventListener('invalid',event=>{
    if(state.settingsMode==='advanced'&&event.target.closest('.ai-advanced-fields')){openAdvanced();state.advanced?.validate({report:true});}
  },true);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(advancedDialog.open){if(state.advanced?.validate({report:true}))closeAdvanced();return;}
    if(state.uploading||state.restoring||state.audioBusy||!state.audioId||pending()||state.balance===null||state.fee===null||state.balance<state.fee)return;
    if(state.settingsMode==='advanced'){
      if(!state.advancedReady)return;
      if(!state.advanced.validate({report:false})){openAdvanced();state.advanced.validate({report:true});return;}
    }
    const advanced=state.settingsMode==='advanced'?state.advanced.getValue():null;
    state.uploading=true;updateSubmit();$('.ai-form-error').hidden=true;
    const body=JSON.stringify(generationRequestPayload({audioId:state.audioId,level:form.elements.level.value,bpm:form.elements.bpm.value,quality:form.elements.quality.value,model:form.elements.model.value},state.settingsMode,advanced));
    try{
      if(!await checkAvailability()||state.destroyed)return;
      const response=await json('/jobs',{method:'POST',body,headers:{'Content-Type':'application/json','Idempotency-Key':state.submissionKey,'X-AI-Pricing-Version':'model-quality-v3'}});
      if(state.destroyed)return;
      updateBilling(response);
      const job=response.job||response;
      if(!job.id)throw new Error('服务没有返回任务编号');
      state.ownJobs=[job,...state.ownJobs.filter(item=>item.id!==job.id)];
      state.jobs=[job,...state.jobs.filter(item=>item.id!==job.id)];state.total=Math.max(state.total,state.jobs.length);
      cancelDownload();hidePreview();state.selected=job.id;state.submissionKey=window.crypto.randomUUID();
      fileInput.value='';fileChanged();render();focusResult();void refresh();
    }catch(error){if(!state.destroyed){setText('.ai-form-error',error.message);$('.ai-form-error').hidden=false;void refresh();}}
    finally{state.uploading=false;if(!state.destroyed)updateSubmit();}
  });
  const previewController=createReusablePreview({
    loadSDK:()=>import(`${RUNTIME}/sdk/index.mjs`),
    async readChart(job,signal){
      const chart=sameOriginFile(job.files?.maidata,job.id,window.location.origin,state.canViewAll),audio=sameOriginFile(job.files?.audio,job.id,window.location.origin,state.canViewAll);
      if(!chart||!audio)throw new Error('生成文件暂不可用');
      const [chartResponse,audioResponse]=await Promise.all([
        fetchResource(chart,{signal}),fetchResource(audio,{signal}),
      ]);
      if(chartResponse.status!==200||audioResponse.status!==200)throw new Error('未能读取完整预览文件，请重试');
      const [maidata,audioBlob]=await Promise.all([chartResponse.text(),audioResponse.blob()]);
      if(!maidata.trim()||!audioBlob.size||audioBlob.size>MAX_BYTES)throw new Error('预览文件无效或音频超过32 MiB');
      return {maidata,audio:audioBlob,difficulty:job.difficulty??job.advanced?.difficulty??5};
    },
    createPlayer(sdk){
      const explicit=document.documentElement.getAttribute('data-theme');
      return sdk.createPreview($('.ai-preview'),{rendererUrl:`${RUNTIME}/renderer/breaknet-v2.html`,resolution:{width:1280,height:720},maxFps:60,theme:explicit==='dark'?'dark':'light',diagnostics:false});
    },
    onChart(text,job){
      state.chartKey=job.id;state.chartText=text;$('.ai-chart-source').textContent=text;
      updatePreviewView();
    },
    onPlayback(){audioControl.pause();},
    onLoading(){
      state.previewReady=false;
      $('.ai-preview-state').hidden=false;setText('.ai-preview-state','正在加载谱面…');
    },
    onReady(){
      state.previewReady=true;updatePreviewView();
      if(state.previewView==='source')previewController.pause();
      $('.ai-preview-state').hidden=true;$('.ai-player-credit').hidden=false;
    },
    onError(error,job){
      $('.ai-preview').hidden=true;$('.ai-player-credit').hidden=true;$('.ai-preview-state').hidden=false;
      $('.ai-preview-state').replaceChildren(document.createTextNode(error.message||'预览加载失败'));
      const retry=element('button','ai-retry','重试');retry.type='button';retry.addEventListener('click',()=>{hidePreview();void preview(job);});$('.ai-preview-state').append(' ',retry);
    },
    onHidden(){
      state.previewReady=false;state.chartKey=null;state.chartText='';$('.ai-chart-source').textContent='';
      $('.ai-preview').hidden=true;$('.ai-player-credit').hidden=true;$('.ai-preview-state').hidden=true;
      $('.ai-chart-source').hidden=true;$('.ai-copy-source').disabled=true;$('.ai-copy-state').hidden=true;
    },
  });
  function updatePreviewView(){
    const source=state.previewView==='source',hasSource=state.chartKey===state.selected&&!!state.chartText;
    for(const button of root.querySelectorAll('[data-preview-view]')){const active=button.dataset.previewView===state.previewView;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;}
    $('.ai-preview').hidden=source||!state.previewReady;
    $('.ai-chart-source').hidden=!source||!hasSource;
    $('.ai-copy-source').hidden=!source;$('.ai-copy-source').disabled=!hasSource;
  }
  function setPreviewView(value){
    state.previewView=value;
    if(value==='source')previewController.pause();
    $('.ai-copy-state').hidden=true;updatePreviewView();
  }
  const viewButtons=[...root.querySelectorAll('[data-preview-view]')];
  for(const button of viewButtons){
    button.addEventListener('click',()=>setPreviewView(button.dataset.previewView));
    button.addEventListener('keydown',event=>{let index;if(['ArrowLeft','ArrowUp','Home'].includes(event.key))index=0;if(['ArrowRight','ArrowDown','End'].includes(event.key))index=1;if(index===undefined)return;event.preventDefault();viewButtons[index].focus();setPreviewView(viewButtons[index].dataset.previewView);});
  }
  $('.ai-copy-source').addEventListener('click',async()=>{
    const key=state.chartKey,text=state.chartText;if(!text||key!==state.selected)return;
    try{
      if(window.navigator.clipboard?.writeText)await window.navigator.clipboard.writeText(text);
      else {const field=element('textarea');field.value=text;field.className='ai-copy-fallback';document.body.append(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw Error('copy unavailable');}
      if(!state.destroyed&&state.chartKey===key){setText('.ai-copy-state','已复制谱文');$('.ai-copy-state').hidden=false;}
    }catch{if(!state.destroyed&&state.chartKey===key){setText('.ai-copy-state','无法自动复制，请选中谱文后复制');$('.ai-copy-state').hidden=false;$('.ai-chart-source').focus();}}
  });
  function hidePreview(){previewController.hide();}
  function disposePreview(){previewController.reset();}
  function preview(job){return previewController.show(job);}
  function selectedJob(){return state.jobs.find(item=>item.id===state.selected)||state.ownJobs.find(item=>item.id===state.selected);}
  function focusResult(){const result=$('.ai-result');result.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});result.focus({preventScroll:true});}
  function renderCurrentTask(){
    const job=pending(),show=!!job&&job.id!==state.selected;
    $('.ai-current-task').hidden=!show;if(!show)return;
    setText('.ai-current-title',job.title||'未命名音频');
    setText('.ai-current-state',job.status==='queued'?`排队中 · 第 ${job.queue_position??'—'} 位`:`${progressPercent(job)}%`);
  }
  $('.ai-current-task').addEventListener('click',()=>{const job=pending();if(!job)return;cancelDownload();cancelRestore();hidePreview();state.selected=job.id;render();focusResult();});
  const observer=new window.MutationObserver(()=>{const job=selectedJob();disposePreview();if(job?.status==='completed')void preview(job);});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  function renderHistory(){
    setText('.ai-history-count',state.total);
    $('.ai-history-scope').hidden=!state.canViewAll;
    for(const button of root.querySelectorAll('[data-scope]'))button.setAttribute('aria-pressed',String(button.dataset.scope===state.scope));
    const list=$('.ai-history-list'),existing=new Map([...list.children].map(item=>[item.dataset.id,item]));
    for(const[index,job]of state.jobs.entries()){
      let card=existing.get(job.id);
      if(!card){card=element('button','ai-history-item');card.type='button';card.dataset.id=job.id;const tags=element('span','ai-history-level'),song=element('span','ai-history-song'),status=element('span','ai-history-status');song.append(element('strong'),element('small','ai-history-actor'),element('small','ai-history-model'),element('small','ai-history-parameters'));tags.append(element('span'),element('span','ai-history-bpm'));status.append(element('span'),element('span','ai-history-wait'),element('span','ai-history-duration'));card.append(song,tags,element('span','ai-history-date'),status);card.addEventListener('click',()=>{if(state.selected!==job.id){cancelDownload();cancelRestore();hidePreview();state.selected=job.id;render();}});}
      existing.delete(job.id);card.setAttribute('aria-current',String(state.selected===job.id));card.classList.toggle('is-queued',job.status==='queued');
      card.children[0].children[0].textContent=job.title||'未命名音频';const actor=state.canViewAll&&state.scope==='all'?actorLabel(job.actor):'';card.children[0].children[1].textContent=actor;card.children[0].children[1].hidden=!actor;
      card.children[0].children[2].textContent=jobParameterSummary(job);
      const parameters=jobAdvancedSummary(job);card.children[0].children[3].textContent=parameters;card.children[0].children[3].hidden=!parameters;
      card.children[1].children[0].textContent=`定数 ${levelLabel(job)}`;card.children[1].children[1].textContent=bpmLabel(job);
      const date=new Date(job.created_at);card.children[2].textContent=Number.isNaN(date.getTime())?'':date.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      card.children[3].children[0].textContent=job.status==='completed'?'已完成':job.status==='queued'?`排队中 · 第 ${job.queue_position??'—'} 位`:TERMINAL.has(job.status)?'未完成':`${progressPercent(job)}%`;
      card.children[3].children[1].hidden=job.status!=='queued';
      const duration=completedDurationLabel(job);card.children[3].children[2].textContent=duration;card.children[3].children[2].hidden=!duration;
      if(list.children[index]!==card)list.insertBefore(card,list.children[index]||null);
    }
    for(const card of existing.values())card.remove();
    $('.ai-more').hidden=state.loadedCount>=state.total;
  }
  function renderElapsed(){
    for(const card of $('.ai-history-list').children){
      const queued=state.jobs.find(job=>job.id===card.dataset.id);
      if(queued?.status==='queued')card.querySelector('.ai-history-wait').textContent=formatWaitTime(estimatedWaitSeconds(queued));
    }
    const job=selectedJob();if(!job)return;
    if(job.status==='queued')setText('.ai-queue-wait',formatWaitTime(estimatedWaitSeconds(job)));
    const seconds=state.elapsedBase+(state.elapsedStart===null?0:(performance.now()-state.elapsedStart)/1000);
    setText('.ai-elapsed',formatGenerationTime(seconds,state.estimatedTotal));
  }
  function render(){
    updateSubmit();renderHistory();renderCurrentTask();updateDownloadButtons();
    const job=selectedJob();
    if(job?.status!=='completed'&&previewController.key!==null)hidePreview();
    $('.ai-empty').hidden=!!job;$('.ai-job').hidden=!job;
    $('.ai-view-toolbar').hidden=job?.status!=='completed';if(!job)return;
    setText('.ai-job-title',job.title||'未命名音频');setText('.ai-job-level',levelLabel(job));setText('.ai-job-bpm',bpmLabel(job));
    setText('.ai-job-model',jobParameterSummary(job));
    const parameters=jobAdvancedSummary(job);setText('.ai-job-parameters',parameters);$('.ai-job-parameters').hidden=!parameters;
    const actor=state.canViewAll&&state.scope==='all'?actorLabel(job.actor):'';setText('.ai-job-actor',actor?`发起人 ${actor}`:'');$('.ai-job-actor').hidden=!actor;
    setText('.ai-job-status',job.status==='completed'?'已完成':job.status==='queued'?'排队中':TERMINAL.has(job.status)?'生成失败':'生成中');
    const queued=job.status==='queued',terminal=TERMINAL.has(job.status);
    $('.ai-queued').hidden=!queued;setText('.ai-queue-position',`排队中 · 第 ${job.queue_position??'—'} 位`);
    $('.ai-progress').hidden=queued||terminal;
    const percent=progressPercent(job);setText('.ai-percent',`${percent}%`);$('.ai-progress-track span').style.width=`${percent}%`;$('.ai-progress-track').setAttribute('aria-valuenow',String(percent));
    $('.ai-orbit-value').style.strokeDashoffset=String(100-percent);
    const elapsedKey=`${job.id}:${job.elapsed_sec}:${job.status}`;
    if(elapsedKey!==state.elapsedKey){state.elapsedKey=elapsedKey;state.elapsedBase=Number(job.elapsed_sec)||0;state.elapsedStart=terminal||queued?null:performance.now();}
    // Calibrate from the server snapshot, not the interpolated one-second clock.
    state.estimatedTotal=estimatedTotalSeconds(job);
    renderElapsed();
    $('.ai-job-error').hidden=!job.error;setText('.ai-job-error',job.error||'');
    const charge=billingLabel(job.billing);setText('.ai-job-billing',charge);$('.ai-job-billing').hidden=!charge;
    $('.ai-output').hidden=job.status!=='completed';
    const duration=completedDurationLabel(job);setText('.ai-output-time',duration);$('.ai-output-time').hidden=!duration;
    if(job.status==='completed')void preview(job);
  }
  async function refresh(){
    if(state.destroyed||state.loading||state.serviceAvailable!==true)return;state.loading=true;
    let revision=state.viewRevision;
    try{
      const own=await json('/jobs?limit=20&offset=0');if(state.destroyed)return;
      state.ownJobs=own.jobs||[];updateBilling(own);
      if(revision!==state.viewRevision)return;
      const canViewAll=own.can_view_all===true;
      if(!state.capabilityReady){state.capabilityReady=true;state.scope=canViewAll?'all':'mine';}
      if(!canViewAll&&state.scope==='all'){state.scope='mine';state.viewRevision++;disposePreview();}
      state.canViewAll=canViewAll;revision=state.viewRevision;
      const path=state.scope==='all'?'/admin/jobs':'/jobs';
      const first=state.scope==='all'?await json(`${path}?limit=20&offset=0`):own;
      const jobs=first.jobs||[];
      while(jobs.length<Math.min(state.limit,first.total??jobs.length)){
        const next=await json(`${path}?limit=20&offset=${jobs.length}`);if(!next.jobs?.length)break;jobs.push(...next.jobs);
      }
      if(state.destroyed||revision!==state.viewRevision)return;
      state.loadedCount=jobs.length;
      const pendingRows=state.scope==='all'&&Array.isArray(first.pending)?first.pending:[];
      state.jobs=[...pendingRows.filter(item=>!jobs.some(job=>job.id===item.id)),...jobs];state.total=first.total??jobs.length;
      if(!selectedJob()){cancelDownload();cancelRestore();hidePreview();state.selected=pending()?.id||state.jobs[0]?.id||null;}
      setText('.ai-service','');render();
    }catch(error){if(!state.destroyed)setText('.ai-service',error.message);}
    finally{state.loading=false;if(!state.destroyed&&revision!==state.viewRevision)void refresh();}
  }
  for(const button of root.querySelectorAll('[data-scope]'))button.addEventListener('click',()=>{
    if(!state.canViewAll||state.scope===button.dataset.scope)return;
    cancelDownload();cancelRestore();state.scope=button.dataset.scope;state.viewRevision++;state.limit=20;state.loadedCount=0;state.selected=null;state.jobs=[];state.total=0;
    hidePreview();render();void refresh();
  });
  $('.ai-more').addEventListener('click',()=>{state.limit+=20;void refresh();});
  function cancelRestore(){
    state.restoreAbort?.abort();state.restoreAbort=null;state.restoring=false;
    $('.ai-restore-state').hidden=true;updateSubmit();
  }
  async function restoreParameters(){
    if(state.restoring||state.uploading||state.audioBusy||pending())return;
    const job=selectedJob();if(job?.status!=='completed')return;
    const settings=restoredJobSettings(job);
    const url=sameOriginFile(job.files?.audio,job.id,window.location.origin,state.canViewAll);
    if(!settings||!url){setText('.ai-restore-state','本次任务的参数或音频不可用');$('.ai-restore-state').hidden=false;return;}
    let advanced=null;
    if(job.advanced){
      try{if(!state.advancedSchema)throw Error('高级参数尚未读取，请刷新重试');advanced=normalizeAdvancedValues(state.advancedSchema,job.advanced);}
      catch(error){setText('.ai-restore-state',error.message||'本次任务的高级参数不可用');$('.ai-restore-state').hidden=false;return;}
    }
    const abort=new AbortController();state.restoreAbort=abort;state.restoring=true;
    const current=()=>!state.destroyed&&state.restoreAbort===abort&&state.selected===job.id;
    $('.ai-restore-state').hidden=true;updateSubmit();
    try{
      if(!await checkAvailability()||!current()||abort.signal.aborted)return;
      const response=await fetchResource(url,{signal:abort.signal});
      if(response.status!==200)throw new Error('未能读取完整音频，请重试');
      const blob=await response.blob();if(!current())return;
      if(!blob.size||blob.size>MAX_BYTES)throw new Error('历史音频须为不超过32 MiB的有效文件');
      const file=new window.File([blob],restoredAudioFilename(job),{type:'audio/mpeg'});
      const transfer=new window.DataTransfer();transfer.items.add(file);
      const body=new window.FormData();body.append('file',file);
      const data=await json('/audio',{method:'POST',body,signal:abort.signal});if(!current())return;
      if(typeof data.audio_id!=='string'||!data.audio_id)throw new Error('音频恢复失败，请重试');
      const detected=typeof data.actual_bpm==='number'&&Number.isFinite(data.actual_bpm)&&data.actual_bpm>=20&&data.actual_bpm<=500?data.actual_bpm:null;
      // Commit together only after the authenticated, free upload succeeds.
      // Until this point an error or selection change leaves the old form intact.
      fileInput.files=transfer.files;
      root.classList.add('has-audio');audioControl.setFile(file,{durationSec:data.duration_sec});
      state.audioAbort?.abort();state.audioAbort=null;state.audioRevision++;state.bpmRevision++;
      state.audioId=data.audio_id;state.analysisFailed=detected===null;
      form.elements.level.value=String(settings.level);form.elements.bpm.value=String(settings.bpm??detected??'');
      modelChoice.set(settings.model);qualityChoice.set(settings.quality);
      if(state.advanced){state.advanced.setValue(advanced||{});setSettingsMode(advanced?'advanced':'basic');}
      updateAdvancedSummary();
      preferenceChanged();
      setText('.ai-file-label',file.name);setText('.ai-file-note',`${(file.size/1048576).toFixed(2)} MiB`);drop.classList.add('has-file');
      $('.ai-form-error').hidden=true;$('.ai-audio-retry').hidden=true;
      setText('.ai-audio-state',availableModel(settings.model)!==settings.model?'已恢复音频及参数；原模型暂时关闭，已改用 Prism White。':'已恢复音频及参数');$('.ai-audio-state').hidden=false;
      updateBilling(data);
    }catch(error){
      if(current()&&!abort.signal.aborted){setText('.ai-restore-state',error.message||'恢复失败，请重试');$('.ai-restore-state').hidden=false;}
    }finally{
      if(current()){
        state.restoreAbort=null;state.restoring=false;updateSubmit();
        if(!$('.ai-restore-state').hidden)return;
        if(!form.elements.level.checkValidity())setText('.ai-audio-state','已恢复音频及参数，请将定数调整至12.0–15.0');
        $('.ai-compose').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
        form.elements.level.focus({preventScroll:true});
      }
    }
  }
  $('.ai-restore').addEventListener('click',()=>{void restoreParameters();});
  function updateDownloadButtons(){
    const ready=selectedJob()?.status==='completed';
    for(const [kind,selector,label] of [['zip','.ai-download-zip','下载压缩包'],['maidata','.ai-download-chart','下载谱面'],['audio','.ai-download-audio','下载音频']]){
      const button=$(selector),active=state.downloadBusy&&state.downloadKind===kind;
      button.disabled=state.downloadBusy||!ready;button.setAttribute('aria-busy',String(active));
      setText(selector,active?(kind==='zip'?'打包中…':'下载中…'):label);
    }
  }
  function cancelDownload(){
    state.downloadAbort?.abort();state.downloadAbort=null;state.downloadBusy=false;state.downloadKind=null;
    $('.ai-download-state').hidden=true;updateDownloadButtons();
  }
  async function download(kind){
    if(state.downloadBusy)return;
    const job=selectedJob();if(job?.status!=='completed')return;
    const keys=kind==='zip'?['maidata','audio']:[kind];
    const urls=keys.map(key=>sameOriginFile(job.files?.[key],job.id,window.location.origin,state.canViewAll));
    if(urls.some(url=>!url)){setText('.ai-download-state','生成文件暂不可用');$('.ai-download-state').hidden=false;return;}
    const abort=new AbortController();state.downloadAbort=abort;state.downloadBusy=true;state.downloadKind=kind;
    const current=()=>!state.destroyed&&state.downloadAbort===abort&&state.selected===job.id;
    $('.ai-download-state').hidden=true;updateDownloadButtons();
    try{
      const files=await Promise.all(urls.map(async url=>{
        const response=await fetchResource(url,{signal:abort.signal});
        if(response.status!==200)throw new Error('未能读取完整文件，请重试');
        const blob=await response.blob();if(!blob.size)throw new Error('下载文件为空，请重试');return blob;
      }));
      if(!current())return;
      let blob=files[0],filename=kind==='audio'?'track.mp3':'maidata.txt';
      if(kind==='zip'){
        const {archiveFilename,createChartArchive}=await import('./ai-chart-archive-v15.js');
        const bytes=await Promise.all(files.map(file=>file.arrayBuffer()));if(!current())return;
        blob=createChartArchive(...bytes);filename=archiveFilename(job.original_filename,job.title);
      }
      if(!current())return;
      const href=window.URL.createObjectURL(blob),link=element('a');link.href=href;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>window.URL.revokeObjectURL(href),15000);
    }catch(error){if(current()&&!abort.signal.aborted){setText('.ai-download-state',error.message||'下载失败，请重试');$('.ai-download-state').hidden=false;abort.abort();}}
    finally{if(current()){state.downloadAbort=null;state.downloadBusy=false;state.downloadKind=null;updateDownloadButtons();}}
  }
  $('.ai-download-zip').addEventListener('click',()=>{void download('zip');});
  $('.ai-download-chart').addEventListener('click',()=>{void download('maidata');});
  $('.ai-download-audio').addEventListener('click',()=>{void download('audio');});
  async function checkAvailability(){
    if(state.destroyed||!availability)return false;
    clearTimeout(reconnectTimer);reconnectTimer=null;
    closedDialog?.setChecking(true);
    try{const ok=await availability.check();if(ok&&!settingsLoaded)void loadSettings();return ok;}
    finally{if(!state.destroyed){closedDialog?.setChecking(false);clearTimeout(reconnectTimer);reconnectTimer=null;if(state.serviceAvailable===false)reconnectTimer=setTimeout(()=>{if(!document.hidden)void checkAvailability();},5000);}}
  }
  availability=createAvailabilityMonitor({
    probe:signal=>json('/health',{signal}),timers:window,
    onChange(value){
      state.serviceAvailable=value;updateSubmit();
      if(value===false){
        previewController.pause();audioControl.pause();closeAdvanced({restoreFocus:false});cancelDownload();cancelRestore();for(const control of choices)control.close();
        closedDialog??=mountServiceClosedDialog(container,{onRetry:()=>{void checkAvailability();}});
      }else{
        closedDialog?.destroy();closedDialog=null;
        if(value===true){setText('.ai-service','');void refresh();}
        else setText('.ai-service','正在确认服务状态…');
      }
    },
  });
  const visibility=()=>{if(document.hidden){previewController.pause();audioControl.pause();}else{void checkAvailability().then(ok=>{if(ok)void refresh();});}};
  const online=()=>{void checkAvailability();};
  const offline=()=>availability.markUnavailable();
  const creditsUpdated=()=>{void refresh();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('online',online);window.addEventListener('offline',offline);
  window.addEventListener('breaknet:credit-updated',creditsUpdated);
  function loadSettings(){
    if(state.destroyed||settingsLoaded)return Promise.resolve();
    if(settingsRequest)return settingsRequest;
    settingsRequest=json('/settings').then(data=>{if(state.destroyed)return;configureAdvanced(data);updateBilling(data);if(!state.formDirty&&!state.restoring){form.elements.level.value=data.settings?.level??14;if(!fileInput.files?.length)form.elements.bpm.value=data.settings?.bpm??'';qualityChoice.set(data.settings?.quality??'medium');modelChoice.set('prism_white');state.advanced?.setValue(data.settings?.advanced||{});}updateAdvancedSummary();settingsLoaded=true;state.preferencesReady=true;updateSubmit();if(state.formDirty)void savePreferences();}).catch(()=>{if(!state.destroyed){state.preferencesReady=true;setText('.ai-advanced-loading','正在等待服务恢复…');}}).finally(()=>{settingsRequest=null;});
    return settingsRequest;
  }
  void loadSettings();
  void checkAvailability();healthTimer=setInterval(()=>{if(!document.hidden)void checkAvailability();},15000);state.pollTimer=setInterval(()=>{void refresh();},2500);state.timer=setInterval(renderElapsed,1000);
  return {destroy(){state.destroyed=true;availability.destroy();closeAdvanced({restoreFocus:false});closedDialog?.destroy();clearInterval(healthTimer);clearTimeout(reconnectTimer);state.abort.abort();state.audioAbort?.abort();state.restoreAbort?.abort();state.downloadAbort?.abort();state.advanced?.destroy();presets?.destroy();audioControl.destroy();for(const help of helpControls)help.destroy();clearInterval(state.pollTimer);clearInterval(state.timer);clearTimeout(state.preferenceTimer);observer.disconnect();document.removeEventListener('visibilitychange',visibility);document.removeEventListener('pointerdown',outsideChoice);window.removeEventListener('breaknet:credit-updated',creditsUpdated);window.removeEventListener('online',online);window.removeEventListener('offline',offline);previewController.destroy();root.remove();}};
}
