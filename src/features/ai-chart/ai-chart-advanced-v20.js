/** Schema-driven generation controls. No API calls or generation side effects. */
const HELP_MANAGERS=new WeakMap();
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const numeric=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

export class AdvancedValueError extends Error{
  constructor(errors){super(Object.values(errors)[0]||'请检查高级参数');this.name='AdvancedValueError';this.errors=errors;}
}

function choiceRows(field){
  return (field.choices||[]).map(choice=>choice&&typeof choice==='object'&&own(choice,'value')?choice:{value:choice,label:String(choice)});
}

function finiteNumber(value,low,high,label,{integer=false}={}){
  if(typeof value!=='number'||!Number.isFinite(value)||integer&&!Number.isInteger(value)||value<low||value>high)throw new Error(`${label}超出允许范围`);
  return value;
}

function beatNumber(value,label){
  if(typeof value==='boolean'||typeof value!=='number'&&typeof value!=='string')throw new Error(`${label}拍位无效`);
  const text=String(value);
  if(typeof value==='string'&&(text.length>40||/^(?:\d{1,9}(?:\.\d{1,12})?|\.\d{1,12}|\d{1,9}\/\d{1,9})$/.exec(text)?.[0]!==text))throw new Error(`${label}拍位须为非负十进制数或整数分数`);
  if(typeof value==='number'&&(!Number.isFinite(value)||value<0||value>20000))throw new Error(`${label}拍位超出允许范围`);
  let numerator,denominator;
  if(text.includes('/'))[numerator,denominator]=text.split('/').map(part=>BigInt(part));
  else{
    // JSON numbers may stringify in scientific notation; string inputs may not.
    const [mantissa,exponent='0']=text.toLowerCase().split('e'),[whole,decimal='']=mantissa.split('.');
    const shift=Number(exponent)-decimal.length,power=10n**BigInt(Math.abs(shift));
    numerator=BigInt((whole||'0')+decimal)*(shift>0?power:1n);denominator=shift<0?power:1n;
  }
  if(denominator===0n)throw new Error(`${label}拍位格式无效`);
  let left=numerator,right=denominator;
  while(right!==0n)[left,right]=[right,left%right];
  numerator/=left;denominator/=left;
  if(numerator<0n||numerator>20000n*denominator||denominator>19200n)throw new Error(`${label}拍位超出允许范围`);
  return Number(numerator)/Number(denominator);
}

/** Lightweight structural validation mirroring the schema's three JSON editors. */
export function validateStructuredValue(field,value){
  const label=field.label||field.key;
  if(field.format==='tempo_map'||field.format==='meter_map'){
    if(!Array.isArray(value)||!value.length||value.length>(field.max_items||256))throw new Error(`${label}须为非空控制点数组`);
    let previous=-1;
    for(const row of value){
      if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(`${label}控制点须为对象`);
      const keys=field.format==='tempo_map'?['beat','bpm']:['beat','numerator','denominator','grouping'];
      if(Object.keys(row).some(key=>!keys.includes(key)))throw new Error(`${label}包含未知字段`);
      const position=beatNumber(row.beat,label);
      if(position<=previous||previous<0&&position!==0)throw new Error(`${label}须从第0拍开始并严格递增`);
      previous=position;
      if(field.format==='tempo_map')finiteNumber(row.bpm,20,500,label);
      else{
        finiteNumber(row.numerator,1,32,label,{integer:true});finiteNumber(row.denominator,1,32,label,{integer:true});
        if(![1,2,4,8,16,32].includes(row.denominator))throw new Error('拍号分母须为1、2、4、8、16或32');
        if(row.grouping!==undefined&&(!Array.isArray(row.grouping)||!row.grouping.length||row.grouping.length>32||row.grouping.some(part=>!Number.isInteger(part)||part<1||part>32)||row.grouping.reduce((sum,part)=>sum+part,0)!==row.numerator))throw new Error('拍号分组之和须等于分子');
      }
    }
  }else if(field.format==='intensity_curve'){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==1||!Array.isArray(value.points)||!value.points.length||value.points.length>(field.max_items||256))throw new Error(`${label}须为包含points数组的对象`);
    let previous=-1;
    for(const point of value.points){
      if(!point||typeof point!=='object'||Array.isArray(point)||Object.keys(point).length!==3||!['time_sec','event_rate','object_rate'].every(key=>own(point,key)))throw new Error('曲线控制点须包含time_sec、event_rate和object_rate');
      finiteNumber(point.time_sec,0,240,'曲线时间');finiteNumber(point.event_rate,0,64,'出音密度');finiteNumber(point.object_rate,0,64,'音符物量');
      if(point.time_sec<=previous)throw new Error('曲线时间须严格递增');
      if(point.object_rate<point.event_rate||point.event_rate===0&&point.object_rate>0)throw new Error('物量不能低于出音密度，出音为0时物量也须为0');
      previous=point.time_sec;
    }
  }
  return value;
}

/** Parse one visible value without replacing meaningful 0 or false. */
export function parseAdvancedField(field,raw){
  const empty=raw===undefined||raw===null||typeof raw==='string'&&!raw.trim();
  if(empty)return copy(field.nullable?null:field.default);
  const label=field.label||field.key;
  if(field.type==='boolean'){
    if(typeof raw!=='boolean')throw new Error(`${label}请选择开启或关闭`);
    return raw;
  }
  if(field.type==='choice'){
    const choice=choiceRows(field).find(item=>same(item.value,raw)||typeof raw==='string'&&String(item.value)===raw);
    if(!choice)throw new Error(`${label}请选择有效选项`);
    return copy(choice.value);
  }
  if(field.type==='number'||field.type==='integer'){
    if(typeof raw==='boolean'||typeof raw!=='number'&&(typeof raw!=='string'||!numeric.test(raw.trim())))throw new Error(`${label}请输入有效数字`);
    const value=Number(raw);
    if(!Number.isFinite(value)||field.type==='integer'&&!Number.isSafeInteger(value))throw new Error(`${label}请输入${field.type==='integer'?'整数':'有限数字'}`);
    if(own(field,'min')&&(value<field.min||field.exclusive_min&&value===field.min))throw new Error(`${label}须${field.exclusive_min?'大于':'不小于'} ${field.min}`);
    if(own(field,'max')&&value>field.max)throw new Error(`${label}须不大于 ${field.max}`);
    return value;
  }
  if(field.type==='json'){
    let value=raw;
    if(typeof raw==='string'){
      try{value=JSON.parse(raw);}catch{throw new Error(`${label}请输入有效 JSON`);}
    }
    if(value===null&&field.nullable)return null;
    if(!value||typeof value!=='object')throw new Error(`${label}须为 JSON 数组或对象`);
    if(new TextEncoder().encode(JSON.stringify(value)).length>(field.max_length||65536))throw new Error(`${label}内容过长`);
    return copy(validateStructuredValue(field,value));
  }
  if(field.type==='string'){
    if(typeof raw!=='string')throw new Error(`${label}须为文本`);
    if(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/.test(raw)||raw.length>(field.max_length||160))throw new Error(`${label}须为不超过 ${field.max_length||160} 字的单行文本`);
    return raw.trim();
  }
  if(field.type==='object'){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error(`${label}须为参数对象`);
    const result={};
    for(const child of field.fields||[]){
      const value=parseAdvancedField(child,raw[child.key]);
      if(value!==null&&value!==undefined)result[child.key]=value;
    }
    return result;
  }
  throw new Error(`不支持的参数类型：${field.type}`);
}

export function defaultAdvancedValues(schema){
  return Object.fromEntries((schema.fields||[]).map(field=>[field.key,field.type==='object'?parseAdvancedField(field,field.default||{}):copy(field.default)]));
}

/** Returns complete canonical UI values. Server remains the final contract owner. */
export function normalizeAdvancedValues(schema,raw={}){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new AdvancedValueError({_form:'高级参数须为对象'});
  const result={},errors={};
  for(const field of schema.fields||[]){
    try{result[field.key]=parseAdvancedField(field,own(raw,field.key)?raw[field.key]:copy(field.default));}
    catch(error){errors[field.key]=error.message;}
  }
  if(Number.isFinite(result.phrase_beats)&&Number.isFinite(result.phrase_commit_beats)&&result.phrase_commit_beats>result.phrase_beats)
    errors.phrase_commit_beats='定稿长度不能大于试写长度';
  if(Object.keys(errors).length)throw new AdvancedValueError(errors);
  return result;
}

export function advancedHasOverrides(schema,value){
  return !same(normalizeAdvancedValues(schema,value),defaultAdvancedValues(schema));
}

function leafFields(schema){
  const result=[];
  function visit(field,key,group,initial){
    if(field.type==='object'){
      for(const child of field.fields||[])visit(child,`${key}.${child.key}`,group,initial?.[child.key]??child.default);
    }else result.push({field,key,group,defaultValue:parseAdvancedField(field,initial)});
  }
  for(const field of schema.fields||[])visit(field,field.key,field.group||'other',field.default);
  return result;
}
const valueAt=(value,path)=>path.split('.').reduce((current,key)=>current?.[key],value);
const stable=value=>value&&typeof value==='object'?Array.isArray(value)?value.map(stable):Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
const valueIdentity=value=>JSON.stringify(stable(value));

/** Leaf-level draft changes. Invalid edits count as modified so they stay visible. */
export function getAdvancedChanges(schema,raw={}){
  return leafFields(schema).flatMap(({field,key,group,defaultValue})=>{
    const input=valueAt(raw,key);
    let value,invalid=false;
    try{value=parseAdvancedField(field,input);}catch{value=input;invalid=true;}
    if(!invalid&&valueIdentity(value)===valueIdentity(defaultValue))return [];
    return [{key,group,label:field.label||field.key,value:copy(value),defaultValue:copy(defaultValue),invalid}];
  });
}

function helpManager(document){
  if(HELP_MANAGERS.has(document))return HELP_MANAGERS.get(document);
  const window=document.defaultView,entries=new Map();
  const tip=document.createElement('div');tip.className='ai-param-tooltip';tip.id=`ai-param-tip-${window.crypto.randomUUID()}`;tip.hidden=true;tip.setAttribute('role','tooltip');document.body.append(tip);
  let active=null,pinned=null;
  function close(){
    if(active){active.removeAttribute('aria-describedby');active.setAttribute('aria-expanded','false');}
    active=pinned=null;tip.hidden=true;
  }
  function position(){
    if(!active)return;
    const rect=active.getBoundingClientRect(),width=document.documentElement.clientWidth,height=window.innerHeight;
    tip.style.maxWidth=`${Math.max(120,Math.min(330,width-24))}px`;
    const bounds=tip.getBoundingClientRect();
    tip.style.left=`${Math.max(12,Math.min(rect.left-12,width-bounds.width-12))}px`;
    const below=rect.bottom+9,top=below+bounds.height<=height-12?below:rect.top-bounds.height-9;
    tip.style.top=`${Math.max(12,Math.min(top,height-bounds.height-12))}px`;
  }
  function show(button,pin=false){
    if(active!==button)close();
    active=button;if(pin)pinned=button;
    // Modal dialogs are a separate top layer: body-level tooltips sit behind them.
    const host=button.closest('dialog')||document.body;if(tip.parentElement!==host)host.append(tip);
    tip.textContent=entries.get(button).text;tip.hidden=false;
    button.setAttribute('aria-describedby',tip.id);button.setAttribute('aria-expanded','true');position();
  }
  const outside=event=>{if(active&&!active.contains(event.target)&&!tip.contains(event.target))close();};
  const escape=event=>{if(event.key==='Escape'&&active){event.preventDefault();event.stopPropagation();close();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape,true);
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  const manager={
    add(button,text){
      const enter=()=>{if(!pinned||pinned===button)show(button);};
      const leave=()=>{if(active===button&&pinned!==button&&document.activeElement!==button)close();};
      const focus=()=>show(button);
      const blur=()=>{if(active===button&&pinned!==button)close();};
      const click=event=>{event.preventDefault();event.stopPropagation();if(pinned===button)close();else show(button,true);};
      const listeners={pointerenter:enter,pointerleave:leave,focus,blur,click};
      entries.set(button,{text,listeners});
      for(const [name,fn] of Object.entries(listeners))button.addEventListener(name,fn);
      return ()=>{
        if(active===button)close();
        for(const [name,fn] of Object.entries(listeners))button.removeEventListener(name,fn);
        entries.delete(button);
        if(!entries.size){
          document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape,true);
          window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);
          tip.remove();HELP_MANAGERS.delete(document);
        }
      };
    },close,
  };
  HELP_MANAGERS.set(document,manager);return manager;
}

/** Append a reusable question-mark help button to any parameter title row. */
export function attachParameterHelp(container,{label,help}){
  const document=container.ownerDocument,button=document.createElement('button');
  button.type='button';button.className='ai-param-help';button.textContent='?';
  button.setAttribute('aria-label',`${label}说明`);button.setAttribute('aria-expanded','false');
  container.append(button);const remove=helpManager(document).add(button,help||label);
  return {button,destroy(){remove();button.remove();}};
}

export function mountAdvancedFields(container,{schema,onChange=()=>{}}){
  if(!schema||!Array.isArray(schema.fields))throw new TypeError('Advanced parameter schema is unavailable');
  const document=container.ownerDocument,window=document.defaultView;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const root=el('div','ai-advanced-fields'),controls=new Map(),groups=new Map(),helps=[],listeners=[];
  const overview=el('div','ai-advanced-overview'),total=el('span','ai-advanced-total');total.setAttribute('role','status');total.setAttribute('aria-live','polite');total.setAttribute('aria-atomic','true');overview.append(total);root.append(overview);
  const leaves=leafFields(schema);
  let destroyed=false,disabled=false,lastIdentity='',changes=[];
  const listen=(node,name,fn)=>{node.addEventListener(name,fn);listeners.push(()=>node.removeEventListener(name,fn));};
  const declared=Array.isArray(schema.groups)?schema.groups:[];
  const groupSpecs=declared.map(group=>typeof group==='string'?{id:group,label:group}:group);
  for(const field of schema.fields)if(!groupSpecs.some(group=>group.id===field.group))groupSpecs.push({id:field.group||'other',label:field.group||'其他参数'});
  for(const [index,group] of groupSpecs.entries()){
    const details=el('details','ai-advanced-group');details.open=group.open??(group.id==='sampling'||!groupSpecs.some(item=>item.id==='sampling')&&index===0);
    const summary=el('summary'),count=el('span','ai-advanced-group-count');summary.append(el('span','ai-advanced-group-name',group.label),count);
    const body=el('div','ai-advanced-grid');details.append(summary,body);root.append(details);groups.set(group.id,{details,body,count});
    listen(details,'toggle',()=>{if(!details.open){for(const control of controls.values())control.close?.();helpManager(document).close();}});
  }
  function changed(){
    if(destroyed||disabled)return;
    validate({report:false});
    const identity=updateIndicators();
    if(identity!==lastIdentity){lastIdentity=identity;onChange();}
  }
  function fieldControl(field,host,key=field.key){
    const wrapper=el('div','ai-advanced-field');wrapper.dataset.key=key;
    const title=el('div','ai-param-title'),label=el('label','ai-param-label',field.label||field.key);
    title.append(label);helps.push(attachParameterHelp(title,{label:field.label||field.key,help:field.help||field.hint||field.label||field.key}));
    const reset=el('button','ai-param-reset',field.nullable?'恢复自动':'恢复默认');reset.type='button';reset.setAttribute('aria-label',`${field.label||field.key}：${reset.textContent}`);title.append(reset);
    const id=`ai-advanced-${key.replace(/[^a-z0-9_-]/gi,'-')}-${window.crypto.randomUUID()}`;
    const hint=el('small','ai-param-hint',field.hint||''),error=el('small','ai-param-error');hint.id=id+'-hint';error.id=id+'-error';error.hidden=true;error.setAttribute('role','alert');
    let input,get,set,close=()=>{},setDisabled;
    if(field.type==='choice'){
      const rows=choiceRows(field),choice=el('div','ai-advanced-choice'),trigger=el('button','ai-advanced-choice-trigger');
      trigger.type='button';trigger.id=id;trigger.setAttribute('role','combobox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-autocomplete','none');
      const value=el('span'),chevron=el('span','ai-param-chevron');chevron.setAttribute('aria-hidden','true');trigger.append(value,chevron);
      const menu=el('div','ai-advanced-choice-menu');menu.id=id+'-options';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label',field.label||field.key);trigger.setAttribute('aria-controls',menu.id);
      let selected=copy(field.default);
      const buttons=rows.map(row=>{const button=el('button','ai-advanced-choice-option');button.type='button';button.setAttribute('role','option');button.tabIndex=-1;button.append(el('span','',row.label));if(same(row.value,field.default))button.append(el('small','','默认'));menu.append(button);return button;});
      set=next=>{
        const row=rows.find(row=>same(row.value,next))||rows.find(row=>same(row.value,field.default))||rows[0];
        selected=copy(row?.value);value.textContent=row?.label||'';
        buttons.forEach((button,index)=>button.setAttribute('aria-selected',String(same(rows[index].value,selected))));
      };
      close=focus=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();};
      function open(index=rows.findIndex(row=>same(row.value,selected))){
        if(disabled)return;for(const control of controls.values())control.close?.();
        menu.hidden=false;trigger.setAttribute('aria-expanded','true');
        choice.classList.toggle('opens-up',trigger.getBoundingClientRect().bottom+Math.min(menu.scrollHeight,280)>window.innerHeight-12);
        buttons[Math.max(0,index)]?.focus();
      }
      listen(trigger,'click',()=>menu.hidden?open():close());
      listen(trigger,'keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();open(event.key==='ArrowUp'?rows.length-1:undefined);}});
      buttons.forEach((button,index)=>listen(button,'click',()=>{set(rows[index].value);close(true);changed();}));
      listen(menu,'keydown',event=>{
        const index=buttons.indexOf(document.activeElement);let next;
        if(event.key==='ArrowDown')next=(index+1)%buttons.length;if(event.key==='ArrowUp')next=(index+buttons.length-1)%buttons.length;
        if(event.key==='Home')next=0;if(event.key==='End')next=buttons.length-1;
        if(next!==undefined){event.preventDefault();buttons[next].focus();}else if(event.key==='Escape'){event.preventDefault();close(true);}else if(event.key==='Tab')close();
      });
      listen(choice,'focusout',event=>{if(!choice.contains(event.relatedTarget))close();});
      const outside=event=>{if(!choice.contains(event.target))close();};listen(document,'pointerdown',outside);
      choice.append(trigger,menu);wrapper.append(title,choice);input=trigger;get=()=>copy(selected);setDisabled=value=>{trigger.disabled=value;if(value)close();};
    }else if(field.type==='boolean'){
      input=el('button','ai-param-switch');input.type='button';input.id=id;input.setAttribute('role','switch');
      input.append(el('span','ai-param-switch-track'),el('span','ai-param-switch-state'));
      let value=false;
      set=next=>{value=next===true;input.setAttribute('aria-checked',String(value));input.lastChild.textContent=value?'开启':'关闭';};get=()=>value;
      listen(input,'click',()=>{set(!value);changed();});setDisabled=value=>input.disabled=value;wrapper.append(title,input);
    }else{
      input=el(field.type==='json'?'textarea':'input','ai-param-input');input.id=id;
      if(field.type==='number'||field.type==='integer'){
        input.type='number';input.step=field.type==='integer'?'1':'any';
        if(field.step!==undefined)input.dataset.suggestedStep=String(field.step);
        if(own(field,'min'))input.min=String(field.min);if(own(field,'max'))input.max=String(field.max);
        input.inputMode=field.type==='integer'?'numeric':'decimal';
      }else if(field.type!=='json'){input.type='text';input.maxLength=field.max_length||160;}
      if(field.type==='json'){input.rows=4;input.spellcheck=false;wrapper.classList.add('is-wide');}
      input.placeholder=field.placeholder||(field.nullable?'自动（默认）':String(field.default??''));
      set=value=>{input.value=value===null||value===undefined?'':field.type==='json'?JSON.stringify(value,null,2):String(value);};get=()=>input.value;
      listen(input,'input',changed);
      listen(input,'blur',()=>{if(!input.value.trim()&&!field.nullable){set(copy(field.default));changed();}});
      setDisabled=value=>input.disabled=value;wrapper.append(title,input);
    }
    label.htmlFor=id;input.setAttribute('aria-labelledby',id+'-label');label.id=id+'-label';
    input.setAttribute('aria-describedby',hint.id+' '+error.id);
    wrapper.append(hint,error);host.append(wrapper);
    const control={field,key,wrapper,input,get,set,close,setDisabled,error,reset,
      showError(message){error.textContent=message||'';error.hidden=!message;input.setAttribute('aria-invalid',String(!!message));},
    };
    controls.set(key,control);set(copy(field.default));
    listen(reset,'click',()=>{if(disabled||reset.disabled)return;set(copy(leaves.find(leaf=>leaf.key===key).defaultValue));close();control.showError('');changed();});
    return control;
  }
  for(const field of schema.fields){
    const host=groups.get(field.group||'other').body;
    if(field.type==='object'){
      const object=el('section','ai-advanced-object');object.dataset.key=field.key;
      const title=el('div','ai-advanced-object-title'),heading=el('h4','',field.label||field.key);title.append(heading);
      helps.push(attachParameterHelp(title,{label:field.label||field.key,help:field.help||field.label||field.key}));
      object.append(title);if(field.hint)object.append(el('p','ai-param-hint',field.hint));
      const grid=el('div','ai-advanced-object-grid');object.append(grid);host.append(object);
      for(const child of field.fields||[])fieldControl(child,grid,`${field.key}.${child.key}`);
    }else fieldControl(field,host);
  }
  container.replaceChildren(root);
  function rawValue(){
    const raw={};
    for(const field of schema.fields){
      if(field.type==='object'){
        raw[field.key]=Object.fromEntries((field.fields||[]).map(child=>[child.key,controls.get(`${field.key}.${child.key}`).get()]));
      }else raw[field.key]=controls.get(field.key).get();
    }
    return raw;
  }
  function updateIndicators(){
    const raw=rawValue();changes=getAdvancedChanges(schema,raw);
    const modified=new Set(changes.map(change=>change.key));
    total.textContent=`已修改 ${changes.length} 项`;root.dataset.modifiedCount=String(changes.length);total.classList.toggle('is-modified',changes.length>0);
    for(const [key,control] of controls){const active=modified.has(key);control.wrapper.classList.toggle('is-modified',active);control.reset.disabled=disabled||!active;}
    for(const [id,group] of groups){const count=changes.filter(change=>change.group===id).length;group.count.textContent=`已修改 ${count} 项`;group.count.dataset.modifiedCount=String(count);group.details.classList.toggle('is-modified',count>0);}
    return valueIdentity(leaves.map(({field,key})=>{const value=valueAt(raw,key);try{return {key,value:parseAdvancedField(field,value)};}catch{return {key,invalid:true,value};}}));
  }
  function validate({report=true}={}){
    const errors={},previouslyVisible=new Set([...controls.values()].filter(control=>!control.error.hidden).map(control=>control.key));
    for(const control of controls.values()){
      try{parseAdvancedField(control.field,control.get());control.showError('');}
      catch(error){errors[control.key]=error.message;if(report||previouslyVisible.has(control.key))control.showError(error.message);}
    }
    let canonical;
    try{canonical=normalizeAdvancedValues(schema,rawValue());}
    catch(error){Object.assign(errors,error.errors||{_form:error.message});}
    if(canonical&&canonical.phrase_commit_beats>canonical.phrase_beats)errors.phrase_commit_beats='定稿长度不能大于试写长度';
    for(const [key,message] of Object.entries(errors)){
      const control=controls.get(key);if(control&&(report||previouslyVisible.has(key)))control.showError(message);
    }
    if(report&&Object.keys(errors).length){
      const first=controls.get(Object.keys(errors)[0]);
      if(first){first.wrapper.closest('details').open=true;first.input.focus();}
    }
    return !Object.keys(errors).length;
  }
  function setValue(value={}){
    const canonical=normalizeAdvancedValues(schema,value);
    for(const field of schema.fields){
      if(field.type==='object')for(const child of field.fields||[])controls.get(`${field.key}.${child.key}`).set(canonical[field.key]?.[child.key]??null);
      else controls.get(field.key).set(canonical[field.key]);
    }
    for(const control of controls.values())control.showError('');
    lastIdentity=updateIndicators();
  }
  lastIdentity=updateIndicators();
  return {
    getValue(){return normalizeAdvancedValues(schema,rawValue());},
    setValue,
    setDisabled(value){disabled=!!value;for(const control of controls.values())control.setDisabled(disabled);updateIndicators();},
    getChanges(){updateIndicators();return copy(changes);},
    getModifiedCount(){updateIndicators();return changes.length;},
    validate,
    hasOverrides(){try{return advancedHasOverrides(schema,rawValue());}catch{return true;}},
    reset(){setValue(defaultAdvancedValues(schema));},
    destroy(){if(destroyed)return;destroyed=true;for(const off of listeners)off();for(const help of helps)help.destroy();root.remove();},
  };
}
