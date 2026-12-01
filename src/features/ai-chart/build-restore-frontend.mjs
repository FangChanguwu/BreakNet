import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit live v13 baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite an existing release');
const read=(root,name)=>readFileSync(join(root,name),'utf8');
function replace(text,anchor,value){assert.equal(text.split(anchor).length,2,`Unique anchor: ${anchor}`);return text.replace(anchor,value);}
assert.equal(read(source,'ai-chart-page.mjs').replace('-v14','-v13'),read(baseline,'ai-chart-page-v13.js'));
assert.equal(read(source,'ai-chart-register.mjs').replaceAll('-v14','-v13'),read(baseline,'ai-chart-register-v13.js'));
const widget=read(source,'ai-chart-widget.mjs');
assert.ok(widget.includes('min="12.0" max="15.0"'));
assert.ok(widget.includes('class="ai-restore"'));
assert.ok(widget.includes("'X-AI-Pricing-Version':'model-quality-v3'"));
mkdirSync(out,{recursive:true});
const write=(name,text)=>writeFileSync(join(out,name),text);
write('index.html',replace(read(baseline,'index.html'),'/assets/index-ai-chart-v13.js','/assets/index-ai-chart-v14.js'));
write('index-ai-chart-v14.js',replace(read(baseline,'index-ai-chart-v13.js'),'./ai-chart-register-v13.js','./ai-chart-register-v14.js'));
for(const [from,to] of [['ai-chart-page.mjs','ai-chart-page-v14.js'],['ai-chart-register.mjs','ai-chart-register-v14.js'],['ai-chart-widget.mjs','ai-chart-widget-v14.js'],['ai-chart.css','ai-chart-v14.css']])write(to,read(source,from));
console.log(JSON.stringify({entry:'index-ai-chart-v14.js',feature:'restore task settings and audio',backend_changes:false,shell_unchanged:true}));
