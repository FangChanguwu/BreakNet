const PLAY_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z" fill="currentColor"/></svg>';
const PAUSE_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor"/></svg>';
const REPLACE_ICON='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h11m-3-3 3 3-3 3M16 14H5m3-3-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const UNSUPPORTED='此格式暂不支持试听';

function numberValue(value){
  if(typeof value!=='number'&&typeof value!=='string')return null;
  if(typeof value==='string'&&!value.trim())return null;
  const result=Number(value);
  return Number.isFinite(result)?result:null;
}

/** Returns the adjusted BPM, or null when either BPM is outside 20–500. */
export function adjustedBpm(value,multiplier){
  const bpm=numberValue(value);
  if(bpm===null||bpm<20||bpm>500||![.5,2].includes(multiplier))return null;
  const result=bpm*multiplier;
  return Number.isFinite(result)&&result>=20&&result<=500?result:null;
}

function durationValue(value){
  return typeof value==='number'&&Number.isFinite(value)&&value>0?value:null;
}
function clock(value){
  const seconds=Number.isFinite(value)&&value>=0?Math.floor(value):0;
  return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}
function sizeLabel(value){
  if(typeof value!=='number'||!Number.isFinite(value)||value<0)return '';
  return value>=1048576?`${(value/1048576).toFixed(1)} MiB`:`${Math.max(1,Math.ceil(value/1024))} KiB`;
}

/** Local-only audio transport; this module never uploads or decodes the file. */
export function mountAudioSource(container,{onReplace,onError,onPlayback}={}){
  const document=container.ownerDocument,urls=document.defaultView?.URL||globalThis.URL;
  function element(tag,className,parent){
    const node=document.createElement(tag);node.className=className;parent?.append(node);return node;
  }
  const root=element('section','ai-source',container);
  root.hidden=true;root.setAttribute('aria-label','音频试听');
  const info=element('div','ai-source-info',root);
  const name=element('strong','ai-source-name',info);
  const metadata=element('span','ai-source-meta',info);
  const replace=element('button','ai-source-replace',root);
  replace.type='button';replace.innerHTML=REPLACE_ICON+'<span>替换音频</span>';replace.hidden=typeof onReplace!=='function';
  const transport=element('div','ai-source-transport',root);
  const toggle=element('button','ai-source-toggle',transport);
  toggle.type='button';toggle.innerHTML=PLAY_ICON;toggle.setAttribute('aria-label','试听音频');toggle.setAttribute('aria-pressed','false');
  const seek=element('input','ai-source-seek',transport);
  seek.type='range';seek.min='0';seek.max='0';seek.step='0.1';seek.value='0';seek.setAttribute('aria-label','音频播放位置');
  const time=element('span','ai-source-time',transport);
  time.setAttribute('aria-hidden','true');
  const status=element('div','ai-source-status',root);
  status.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  let destroyed=false,disabled=false,current=null;

  function active(session){return !destroyed&&current===session&&!session.closed;}
  function duration(){return current?.duration??durationValue(current?.audio.duration);}
  function render(){
    if(destroyed)return;
    const total=duration(),session=current;
    const position=session&&Number.isFinite(session.audio.currentTime)?Math.max(0,session.audio.currentTime):0;
    const elapsed=total===null?0:Math.min(total,position);
    const playing=!!session&&(session.playing||session.pending);
    root.hidden=!session;root.dataset.state=!session?'empty':session.unsupported?'unsupported':playing?'playing':'ready';
    root.setAttribute('aria-disabled',String(disabled));
    toggle.disabled=disabled||!session||session.unsupported;
    toggle.innerHTML=playing?PAUSE_ICON:PLAY_ICON;
    toggle.setAttribute('aria-label',playing?'暂停试听':'试听音频');
    toggle.setAttribute('aria-pressed',String(playing));
    replace.disabled=disabled;
    seek.disabled=disabled||!session||session.unsupported||total===null;
    seek.max=String(total??0);seek.value=String(elapsed);
    seek.setAttribute('aria-valuetext',`${clock(elapsed)} / ${total===null?'未知时长':clock(total)}`);
    seek.style.setProperty('--ai-source-position',`${total===null?0:Math.min(100,elapsed/total*100)}%`);
    time.textContent=`${clock(elapsed)} / ${total===null?'—:——':clock(total)}`;
    if(session)metadata.textContent=[sizeLabel(session.file.size),total===null?'时长识别中':clock(total)].filter(Boolean).join(' · ');
  }
  function showError(session,message,kind,error){
    if(!active(session))return;
    status.textContent=message;status.hidden=false;
    const detail=new Error(message);detail.kind=kind;if(error)detail.cause=error;
    onError?.(detail);
  }
  function stop(session){
    if(!session)return;
    session.playRevision++;session.wantsPlay=false;session.pending=false;session.playing=false;
    session.audio.pause();
  }
  function pause(){if(destroyed)return;stop(current);render();}
  function unsupported(session,error){
    if(!active(session))return;
    session.unsupported=true;stop(session);render();showError(session,UNSUPPORTED,'unsupported',error);
  }
  function release(){
    const session=current;current=null;
    if(!session)return;
    session.closed=true;
    for(const [type,listener]of session.listeners)session.audio.removeEventListener(type,listener);
    stop(session);session.audio.removeAttribute('src');session.audio.load();session.audio.remove();
    if(session.url)urls.revokeObjectURL(session.url);
  }
  function setFile(file,{durationSec,name:displayName}={}){
    if(destroyed)return;
    release();status.hidden=true;status.textContent='';
    if(!file){name.textContent='';metadata.textContent='';render();return;}
    const audio=element('audio','ai-source-media',root);
    audio.hidden=true;audio.preload='metadata';
    const session={file,audio,duration:durationValue(durationSec),url:null,listeners:[],closed:false,
      unsupported:false,playing:false,pending:false,wantsPlay:false,playRevision:0};
    current=session;name.textContent=displayName||file.name||'音频文件';name.title=name.textContent;
    function listen(type,handler){
      const listener=event=>{if(active(session))handler(event);};
      session.listeners.push([type,listener]);audio.addEventListener(type,listener);
    }
    listen('loadedmetadata',render);listen('durationchange',render);listen('timeupdate',render);
    listen('playing',()=>{
      if(disabled||!session.wantsPlay){stop(session);render();return;}
      const first=!session.playing;session.pending=false;session.playing=true;render();if(first)onPlayback?.();
    });
    listen('pause',()=>{if(!audio.paused)return;session.pending=false;session.playing=false;session.wantsPlay=false;render();});
    listen('ended',()=>{session.pending=false;session.playing=false;session.wantsPlay=false;render();});
    listen('error',()=>unsupported(session,audio.error));
    try{session.url=urls.createObjectURL(file);audio.src=session.url;audio.load();}
    catch(error){unsupported(session,error);}
    render();
  }
  function setDuration(seconds){
    const value=durationValue(seconds);
    if(destroyed||!current||value===null)return false;
    current.duration=value;render();return true;
  }
  async function togglePlayback(){
    const session=current;
    if(destroyed||disabled||!session||session.unsupported)return;
    if(session.playing||session.pending||!session.audio.paused){pause();return;}
    const revision=++session.playRevision;
    session.wantsPlay=true;session.pending=true;status.hidden=true;
    const total=duration();if(session.audio.ended||(total!==null&&session.audio.currentTime>=total))session.audio.currentTime=0;
    render();
    try{await session.audio.play();}
    catch(error){
      if(!active(session)||revision!==session.playRevision)return;
      session.pending=false;session.playing=false;session.wantsPlay=false;render();
      if(error?.name==='AbortError')return;
      if(error?.name==='NotSupportedError')unsupported(session,error);
      else showError(session,error?.name==='NotAllowedError'?'浏览器阻止了试听，请再次点击播放':'暂时无法试听，请重试','playback',error);
    }
  }
  function seekTo(){
    const session=current,total=duration(),value=numberValue(seek.value);
    if(destroyed||disabled||!session||session.unsupported||total===null||value===null)return;
    const nativeDuration=durationValue(session.audio.duration);
    try{session.audio.currentTime=Math.max(0,Math.min(value,total,nativeDuration??total));render();}
    catch(error){showError(session,'暂时无法跳转，请稍后重试','seek',error);}
  }
  function requestReplace(){if(!destroyed&&!disabled)onReplace?.();}
  toggle.addEventListener('click',togglePlayback);seek.addEventListener('input',seekTo);replace.addEventListener('click',requestReplace);
  render();
  return {
    setFile,setDuration,pause,
    setDisabled(value){if(destroyed)return;disabled=!!value;if(disabled)stop(current);render();},
    destroy(){
      if(destroyed)return;destroyed=true;release();
      toggle.removeEventListener('click',togglePlayback);seek.removeEventListener('input',seekTo);replace.removeEventListener('click',requestReplace);root.remove();
    },
  };
}
