/** Three account-local parameter presets. No audio, credentials, requests or task IDs. */
import {normalizeAdvancedValues,getAdvancedChanges} from './ai-chart-advanced-v20.js';

export const PARAMETER_PRESET_VERSION=1;
export const PARAMETER_PRESET_SLOTS=3;
const STORAGE_PREFIX='breaknet:ai-chart:parameter-presets:v1:';
const MAX_STORAGE_LENGTH=900000;
const MODEL_NAMES={prism_white:'Prism White',kaleidoscope_trial:'Kaleidoscope_Trial'};
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const clone=value=>JSON.parse(JSON.stringify(value));

export function parameterPresetStorageKey(userId){
  if(!['string','number'].includes(typeof userId)||typeof userId==='number'&&!Number.isSafeInteger(userId))throw new Error('请登录后使用个人预设');
  const id=String(userId).trim();
  if(!id||id.length>200)throw new Error('无法识别当前账号，请重新登录');
  return STORAGE_PREFIX+encodeURIComponent(id);
}

function boundedNumber(value,min,max,label){
  if(typeof value!=='number'&&typeof value!=='string'||typeof value==='string'&&!value.trim())throw new Error(`${label}无效，请先检查参数`);
  const number=Number(value);
  if(!Number.isFinite(number)||number<min||number>max)throw new Error(`${label}须在 ${min}–${max} 之间`);
  return number;
}

/** Whitelist and validate the exact restorable generation settings, retaining 0/false. */
export function normalizeParameterPreset(schema,raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('预设参数无效');
  if(!['low','medium','high'].includes(raw.quality))throw new Error('请选择有效的质量档位');
  if(!own(MODEL_NAMES,raw.model))throw new Error('预设中的模型不可识别，请重新保存');
  if(!['basic','advanced'].includes(raw.mode))throw new Error('请选择基础或高级设置');
  const level=boundedNumber(raw.level,12,15,'定数');
  const bpm=raw.bpm===null||raw.bpm===undefined||typeof raw.bpm==='string'&&!raw.bpm.trim()?null:boundedNumber(raw.bpm,20,500,'BPM');
  return {level,bpm,quality:raw.quality,model:raw.model,mode:raw.mode,advanced:normalizeAdvancedValues(schema,raw.advanced??{})};
}

export function createParameterPresetStore({userId,schema,storage,now=()=>Date.now()}){
  const key=parameterPresetStorageKey(userId);
  let slots=Array(PARAMETER_PRESET_SLOTS).fill(null);
  function read(){
    const text=storage.getItem(key);
    if(text===null){slots=Array(PARAMETER_PRESET_SLOTS).fill(null);return {slots:clone(slots),issue:null};}
    if(typeof text!=='string'||text.length>MAX_STORAGE_LENGTH)throw new Error('预设数据无法读取，可点“清空预设”后重新保存');
    let data;
    try{data=JSON.parse(text);}catch{throw new Error('预设数据已损坏，可点“清空预设”后重新保存');}
    if(data?.version!==PARAMETER_PRESET_VERSION||!Array.isArray(data.slots)||data.slots.length!==PARAMETER_PRESET_SLOTS)throw new Error('预设版本不兼容，可点“清空预设”后重新保存');
    let invalid=0;
    slots=data.slots.map(slot=>{
      if(slot===null)return null;
      try{
        if(!slot||typeof slot!=='object'||!Number.isSafeInteger(slot.savedAt)||slot.savedAt<0)throw new Error();
        return {savedAt:slot.savedAt,parameters:normalizeParameterPreset(schema,slot.parameters)};
      }catch{invalid++;return null;}
    });
    return {slots:clone(slots),issue:invalid?'部分预设已失效，可在对应空槽重新保存':null};
  }
  function write(next){
    storage.setItem(key,JSON.stringify({version:PARAMETER_PRESET_VERSION,slots:next}));
    slots=next;
  }
  function checkSlot(index){if(!Number.isInteger(index)||index<0||index>=PARAMETER_PRESET_SLOTS)throw new RangeError('预设位置无效');}
  return {
    key,read,
    get(index){checkSlot(index);return slots[index]?clone(slots[index].parameters):null;},
    save(index,raw){
      checkSlot(index);const parameters=normalizeParameterPreset(schema,raw);read();const next=clone(slots);
      next[index]={savedAt:now(),parameters};write(next);return clone(parameters);
    },
    clear(){storage.removeItem(key);slots=Array(PARAMETER_PRESET_SLOTS).fill(null);},
  };
}

function presetSummary(parameters,schema){
  const bpm=parameters.bpm===null?'自动 BPM':`${parameters.bpm} BPM`;
  const count=getAdvancedChanges(schema,parameters.advanced).length;
  const level=Number.isInteger(parameters.level)?parameters.level.toFixed(1):String(parameters.level);
  return `${level} · ${bpm} · ${parameters.quality} · ${parameters.mode==='advanced'?`高级 ${count} 项`:'基础'}`;
}

function readableError(error,fallback){
  if(error?.name==='SecurityError')return '浏览器未允许本机存储，请检查隐私设置后重试';
  if(error?.name==='QuotaExceededError')return '本机存储空间不足，可清空旧预设后重试';
  return error?.message||fallback;
}

/**
 * onApply receives a clean detached snapshot. The consumer owns model availability,
 * visible fallback messages and applying values. It must never submit a task here.
 */
export function mountParameterPresets(container,{userId,schema,getSnapshot,onApply,storage}){
  if(typeof getSnapshot!=='function'||typeof onApply!=='function')throw new TypeError('个人预设需要参数读取和应用回调');
  const document=container.ownerDocument,window=document.defaultView;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const root=el('section','ai-presets');root.setAttribute('aria-label','个人参数预设');
  const header=el('div','ai-presets-header'),heading=el('h3','ai-presets-title','个人预设'),local=el('span','ai-presets-local','仅当前账号 · 本机');header.append(heading,local);
  const grid=el('div','ai-presets-grid'),status=el('p','ai-presets-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
  const recovery=el('div','ai-presets-recovery'),retry=el('button','ai-presets-retry','重新读取'),clear=el('button','ai-presets-clear','清空预设');retry.type=clear.type='button';recovery.hidden=true;recovery.append(retry,clear);
  root.append(header,grid,status,recovery);container.replaceChildren(root);
  const listeners=[],rows=[];
  let store=null,disabled=false,busy=false,destroyed=false,readFailed=false,slots=Array(PARAMETER_PRESET_SLOTS).fill(null);
  const listen=(node,event,fn)=>{node.addEventListener(event,fn);listeners.push(()=>node.removeEventListener(event,fn));};
  function message(text,{error=false,recover=false}={}){status.textContent=text||'';status.hidden=!text;status.classList.toggle('is-error',error);recovery.hidden=!recover;}
  function render(){
    for(const [index,row] of rows.entries()){
      const slot=slots[index];row.slot.classList.toggle('is-saved',!!slot);row.model.textContent=slot?MODEL_NAMES[slot.parameters.model]:'未保存';row.summary.textContent=slot?presetSummary(slot.parameters,schema):'';row.summary.hidden=!slot;
      row.apply.disabled=disabled||busy||readFailed||!slot;row.save.disabled=disabled||busy||readFailed;row.save.textContent=slot?'覆盖保存':'保存';
      row.save.setAttribute('aria-label',`${slot?'覆盖保存':'保存'}预设 ${index+1}`);
    }
    retry.disabled=clear.disabled=disabled||busy;root.setAttribute('aria-busy',String(busy));
  }
  function setupStore(){
    if(!store)store=createParameterPresetStore({userId,schema,storage:storage??window.localStorage});
    return store;
  }
  function refresh(){
    if(destroyed||busy)return;
    try{const result=setupStore().read();slots=result.slots;readFailed=false;message(result.issue,{error:!!result.issue});}
    catch(error){readFailed=true;slots=Array(PARAMETER_PRESET_SLOTS).fill(null);message(readableError(error,'无法读取预设，请允许浏览器本地存储后重试'),{error:true,recover:true});}
    render();
  }
  async function apply(index){
    if(disabled||busy||readFailed||!slots[index]||destroyed)return;
    const value=normalizeParameterPreset(schema,slots[index].parameters);busy=true;message('');render();
    try{
      // A notice from the consumer (for example a disabled-model fallback) stays visible.
      const result=await onApply(clone(value),{slot:index});
      if(!destroyed)message(typeof result==='string'?result:result?.message||`已应用预设 ${index+1}`);
    }catch(error){if(!destroyed)message(error?.message||'未能应用参数，请检查后重试',{error:true});}
    finally{busy=false;if(!destroyed)render();}
  }
  async function save(index){
    if(disabled||busy||readFailed||destroyed)return;
    busy=true;message('');render();
    try{
      const value=await getSnapshot();if(destroyed)return;
      setupStore().save(index,value);const result=store.read();slots=result.slots;message(`已保存到预设 ${index+1}`);
    }catch(error){if(!destroyed)message(readableError(error,'保存失败，请允许浏览器本地存储后重试'),{error:true,recover:true});}
    finally{busy=false;if(!destroyed)render();}
  }
  for(let index=0;index<PARAMETER_PRESET_SLOTS;index++){
    const slot=el('div','ai-preset-slot'),title=el('span','ai-preset-label',`预设 ${index+1}`),model=el('strong','ai-preset-model'),summary=el('p','ai-preset-summary'),actions=el('div','ai-preset-actions'),applyButton=el('button','ai-preset-apply','应用'),saveButton=el('button','ai-preset-save','保存');
    applyButton.type=saveButton.type='button';applyButton.setAttribute('aria-label',`应用预设 ${index+1}`);actions.append(applyButton,saveButton);slot.append(title,model,summary,actions);grid.append(slot);rows.push({slot,model,summary,apply:applyButton,save:saveButton});
    listen(applyButton,'click',()=>apply(index));listen(saveButton,'click',()=>save(index));
  }
  listen(retry,'click',()=>{if(!disabled&&!busy)refresh();});
  listen(clear,'click',()=>{
    if(disabled||busy)return;
    try{setupStore().clear();readFailed=false;slots=Array(PARAMETER_PRESET_SLOTS).fill(null);message('已清空本机预设');}
    catch(error){message(readableError(error,'无法清空，请允许浏览器本地存储后重试'),{error:true,recover:true});}
    render();
  });
  listen(window,'storage',event=>{if(store&&(event.key===store.key||event.key===null))refresh();});
  refresh();
  return {
    setDisabled(value){disabled=!!value;render();},refresh,
    destroy(){if(destroyed)return;destroyed=true;for(const off of listeners)off();root.remove();},
  };
}
