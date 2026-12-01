import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite prior candidate');mkdirSync(out,{recursive:true});
function replace(text,anchor,value){assert.equal(text.split(anchor).length,2,`Unique anchor changed: ${anchor}`);return text.replace(anchor,value);}
const read=(root,name)=>readFileSync(join(root,name),'utf8');
const write=(name,text)=>writeFileSync(join(out,name),text);
write('index.html',replace(read(baseline,'index.html'),'/assets/index-ai-chart-v5.js','/assets/index-ai-chart-v7.js'));
const before=read(baseline,'index-ai-chart-v5.js');
const after=replace(before,'./ai-chart-register-v5.js','./ai-chart-register-v7.js');
assert.equal(after.replace('./ai-chart-register-v7.js','./ai-chart-register-v5.js'),before);
write('index-ai-chart-v7.js',after);
for(const [from,to] of [['ai-chart-page.mjs','ai-chart-page-v7.js'],['ai-chart-register.mjs','ai-chart-register-v7.js'],['ai-chart-widget.mjs','ai-chart-widget-v7.js'],['ai-chart.css','ai-chart-v7.css']])write(to,read(source,from));
assert.ok(read(source,'ai-chart-page.mjs').includes("'./ai-chart-widget-v7.js'"));
const registration=read(source,'ai-chart-register.mjs');
assert.ok(registration.includes("'./AppShell-ai-chart-v3.js'"));
assert.equal((registration.match(/minRole:'premium'/g)||[]).length,2);
console.log(JSON.stringify({entry:'index-ai-chart-v7.js',default_model:'kaleidoscope_trial',models:['kaleidoscope_trial','prism_white'],entry_warning:'v1',shell_unchanged:true}));
