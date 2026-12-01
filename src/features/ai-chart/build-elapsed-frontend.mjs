import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit live v7 baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite an existing release');mkdirSync(out,{recursive:true});
const read=(root,name)=>readFileSync(join(root,name),'utf8');
const write=(name,text)=>writeFileSync(join(out,name),text);
function replace(text,anchor,value){assert.equal(text.split(anchor).length,2,`Unique anchor: ${anchor}`);return text.replace(anchor,value);}
write('index.html',replace(read(baseline,'index.html'),'/assets/index-ai-chart-v7.js','/assets/index-ai-chart-v8.js'));
const original=read(baseline,'index-ai-chart-v7.js');
const entry=replace(original,'./ai-chart-register-v7.js','./ai-chart-register-v8.js');
assert.equal(entry.replace('./ai-chart-register-v8.js','./ai-chart-register-v7.js'),original);
write('index-ai-chart-v8.js',entry);
for(const [from,to] of [['ai-chart-page.mjs','ai-chart-page-v8.js'],['ai-chart-register.mjs','ai-chart-register-v8.js'],['ai-chart-widget.mjs','ai-chart-widget-v8.js'],['ai-chart.css','ai-chart-v8.css']])write(to,read(source,from));
assert.equal(read(source,'ai-chart-page.mjs').replace('./ai-chart-widget-v8.js','./ai-chart-widget-v7.js'),read(baseline,'ai-chart-page-v7.js'));
assert.equal(read(source,'ai-chart-register.mjs').replaceAll('-v8','-v7'),read(baseline,'ai-chart-register-v7.js'));
assert.ok(read(source,'ai-chart-widget.mjs').includes('estimatedTotalSeconds(job)'));
assert.ok(read(source,'ai-chart-widget.mjs').includes("ENTRY_WARNING_VERSION='v1'"));
console.log(JSON.stringify({entry:'index-ai-chart-v8.js',display:'elapsed / estimated total',estimate:'elapsed_sec / progress',backend_changes:false,shell_unchanged:true}));
