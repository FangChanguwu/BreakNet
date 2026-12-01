// Extend the currently deployed entry without rebuilding its older source tree.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [baselineArg,sourceArg,outArg]=process.argv.slice(2);
assert.ok(baselineArg&&sourceArg&&outArg,'Explicit baseline, source and new output required');
const baseline=resolve(baselineArg),source=resolve(sourceArg),out=resolve(outArg);
assert.ok(!existsSync(out),'Do not overwrite a prior candidate');mkdirSync(out,{recursive:true});
const read=(root,name)=>readFileSync(join(root,name),'utf8');
const replace=(text,anchor,value)=>{assert.equal(text.split(anchor).length,2,`Unique anchor changed: ${anchor}`);return text.replace(anchor,value);};
const save=(name,value)=>writeFileSync(join(out,name),value);
const html=read(baseline,'index.html');
const entry=read(baseline,'index-ai-chart-v2.js');
const shell=read(baseline,'AppShell-ai-chart-v1.js');
const menu='t(r).isAdmin?(o(),f(s,{key:"ai-chart-nav"';
const memberMenu='t(r).isPremium?(o(),f(s,{key:"ai-chart-nav"';
const newShell=replace(shell,menu,memberMenu);
assert.equal(newShell.replace(memberMenu,menu),shell,'Other shell logic changed');
save('AppShell-ai-chart-v3.js',newShell);
const newEntry=replace(replace(entry,'./AppShell-ai-chart-v1.js','./AppShell-ai-chart-v3.js'),'./ai-chart-register-v2.js','./ai-chart-register-v3.js');
save('index-ai-chart-v3.js',newEntry);
save('index.html',replace(html,'/assets/index-ai-chart-v2.js','/assets/index-ai-chart-v3.js'));
for(const[from,to]of [['ai-chart-page.mjs','ai-chart-page-v3.js'],['ai-chart-register.mjs','ai-chart-register-v3.js'],
  ['ai-chart-widget.mjs','ai-chart-widget-v3.js'],['ai-chart.css','ai-chart-v3.css']])save(to,read(source,from));
const registration=read(source,'ai-chart-register.mjs');
assert.equal((registration.match(/minRole:'premium'/g)||[]).length,2);
assert.ok(!registration.includes("minRole:'admin'"));
assert.ok(read(source,'ai-chart-page.mjs').includes('ai-chart-widget-v3.js'));
console.log(JSON.stringify({entry:'index-ai-chart-v3.js',menu:'existing isPremium',router:'existing minRole premium',
  fee:100,charge_policy:'reserve on submit; refund failed',unrelated_shell_unchanged:true},null,2));
