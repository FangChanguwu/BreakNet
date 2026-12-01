// Build a bounded addition to the actual deployed shell. Never full-build the
// older source checkout over newer production features.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
const [distArg,outArg,sourceArg]=process.argv.slice(2);
assert.ok(distArg&&outArg&&sourceArg,'Explicit production, isolated output and source required');
const dist=resolve(distArg),out=resolve(outArg),source=resolve(sourceArg);
assert.notEqual(dist,out);assert.ok(!existsSync(out),'Build output must be new');mkdirSync(out,{recursive:true});
const read=(root,file)=>readFileSync(join(root,file),'utf8');
const patch=(text,anchor,replacement)=>{assert.equal(text.split(anchor).length,2,`Changed unique anchor: ${anchor}`);return text.replace(anchor,replacement);};
const save=(file,text)=>writeFileSync(join(out,file),text);
const html=read(dist,'index.html');
assert.ok(html.includes('src="/assets/index-song-preview-v2.js"'),'Inspect new production entry before release');
const incumbent=read(dist,'assets/index-song-preview-v2.js');
const oldShell=read(dist,'assets/AppShell-rngdle-v2.js');
const anchor='i("div",Rt,[i("div",{class:T(["nav-item group-title",{"is-active":k.value}])';
const menu='t(r).isAdmin?(o(),f(s,{key:"ai-chart-nav",to:"/ai-chart",class:"nav-item ai-chart-nav","active-class":"is-active",onClick:l},{default:d(()=>[i("span",{class:"nav-label"},[a(t(Ue),{"aria-hidden":"true"}),c("AI写谱")]),i("span",{class:"ai-beta"},"BETA")]),_:1})):m("",!0),';
const shell=patch(oldShell,anchor,menu+anchor);
assert.equal(shell.replace(menu,''),oldShell,'Unrelated sidebar or shell bytes changed');
assert.ok(oldShell.indexOf('c("附近机厅"')<oldShell.indexOf(anchor),'Nearby/menu order changed');
save('AppShell-ai-chart-v1.js',shell);
const entry=patch(incumbent,'./AppShell-rngdle-v2.js','./AppShell-ai-chart-v1.js')+'\nimport "./ai-chart-register-v1.js";\n';
save('index-ai-chart-v1.js',entry);
save('index.html',patch(html,'/assets/index-song-preview-v2.js','/assets/index-ai-chart-v1.js'));
for(const[from,to]of[
  ['ai-chart-page.mjs','ai-chart-page-v1.js'],['ai-chart-register.mjs','ai-chart-register-v1.js'],
  ['ai-chart-widget.mjs','ai-chart-widget-v1.js'],['ai-chart.css','ai-chart-v1.css'],
])save(to,read(source,from));
console.log(JSON.stringify({built:true,entry:'index-ai-chart-v1.js',route:'/ai-chart',menu:'nearby / AI / maimai',
  authorization:'minRole admin + server verify_admin',unchanged_shell_logic:true,preview_runtime:'miaview-web-2-c5f3211af09d'},null,2));
