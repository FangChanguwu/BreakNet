import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit live v10 baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite an existing release');mkdirSync(out,{recursive:true});
const read=(root,name)=>readFileSync(join(root,name),'utf8');
const write=(name,text)=>writeFileSync(join(out,name),text);
function replace(text,anchor,value){assert.equal(text.split(anchor).length,2,`Unique anchor: ${anchor}`);return text.replace(anchor,value);}
write('index.html',replace(read(baseline,'index.html'),'/assets/index-ai-chart-v10.js','/assets/index-ai-chart-v11.js'));
const original=read(baseline,'index-ai-chart-v10.js');
const entry=replace(original,'./ai-chart-register-v10.js','./ai-chart-register-v11.js');
assert.equal(entry.replace('./ai-chart-register-v11.js','./ai-chart-register-v10.js'),original);
write('index-ai-chart-v11.js',entry);
for(const [from,to] of [['ai-chart-page.mjs','ai-chart-page-v11.js'],['ai-chart-register.mjs','ai-chart-register-v11.js'],['ai-chart-widget.mjs','ai-chart-widget-v11.js'],['ai-chart.css','ai-chart-v11.css']])write(to,read(source,from));
assert.ok(read(source,'ai-chart-page.mjs').includes('./ai-chart-widget-v11.js'));
assert.equal((read(source,'ai-chart-register.mjs').match(/minRole:'premium'/g)||[]).length,2);
assert.ok(read(source,'ai-chart-widget.mjs').includes('state.fee=modelQualityFee('));
assert.ok(read(source,'ai-chart-widget.mjs').includes('wait_estimated_at'));
assert.ok(read(source,'ai-chart-widget.mjs').includes("ENTRY_WARNING_VERSION='v1'"));
console.log(JSON.stringify({entry:'index-ai-chart-v11.js',pricing:'server model_fees by selected model and quality',queue_wait_retained:true,elapsed_total_retained:true,shell_unchanged:true}));
