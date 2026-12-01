import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit live v12 baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite an existing release');
const read=(root,name)=>readFileSync(join(root,name),'utf8');
function replace(text,anchor,value){assert.equal(text.split(anchor).length,2,`Unique anchor: ${anchor}`);return text.replace(anchor,value);}
const widget=read(source,'ai-chart-widget.mjs');
assert.equal(widget,replace(read(baseline,'ai-chart-widget-v12.js'),'min="10" max="15.9"','min="12.0" max="15.0"'));
assert.equal(read(source,'ai-chart.css'),read(baseline,'ai-chart-v12.css'));
assert.equal(read(source,'ai-chart-page.mjs').replace('-v13','-v12'),read(baseline,'ai-chart-page-v12.js'));
assert.equal(read(source,'ai-chart-register.mjs').replaceAll('-v13','-v12'),read(baseline,'ai-chart-register-v12.js'));
mkdirSync(out,{recursive:true});
const write=(name,text)=>writeFileSync(join(out,name),text);
write('index.html',replace(read(baseline,'index.html'),'/assets/index-ai-chart-v12.js','/assets/index-ai-chart-v13.js'));
write('index-ai-chart-v13.js',replace(read(baseline,'index-ai-chart-v12.js'),'./ai-chart-register-v12.js','./ai-chart-register-v13.js'));
for(const [from,to] of [['ai-chart-page.mjs','ai-chart-page-v13.js'],['ai-chart-register.mjs','ai-chart-register-v13.js'],['ai-chart-widget.mjs','ai-chart-widget-v13.js'],['ai-chart.css','ai-chart-v13.css']])write(to,read(source,from));
console.log(JSON.stringify({entry:'index-ai-chart-v13.js',level_min:12,level_max:15,step:.1,only_widget_change:'min/max attributes',backend_changes:false}));
