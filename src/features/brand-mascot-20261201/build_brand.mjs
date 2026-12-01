import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url)),baseline=join(root,'audit/baseline'),out=join(root,'build');
const read=name=>readFileSync(join(baseline,name),'utf8');
const logo='/images/breaknet-mascot-20261201.png';
function replace(text,from,to){
  const anchor=text.includes(from)?from:from.replaceAll('\n','\r\n');
  assert.equal(text.split(anchor).length,2,`Unique anchor: ${from}`);
  return text.replace(anchor,to);
}
assert.ok(!existsSync(out),'Immutable build exists');
mkdirSync(join(out,'assets'),{recursive:true});mkdirSync(join(out,'images'));
const write=(name,text)=>writeFileSync(join(out,name),text);
const mappings={
  '/assets/index-BNKpMkh4.js':'/assets/index-brand-20261201.js',
  '/assets/AppShell-DlhhcwcT.js':'/assets/AppShell-brand-base-20261201.js',
  '/assets/AppShell-rngdle-v2.js':'/assets/AppShell-brand-rngdle-20261201.js',
  '/assets/AppShell-ai-chart-v3.js':'/assets/AppShell-brand-ai-20261201.js',
  '/assets/LayoutFooter-BamVpzLe.js':'/assets/LayoutFooter-brand-20261201.js',
};
let runtime=read('assets/index-BNKpMkh4.js');
runtime=replace(runtime,'ea="/images/breaknet-logo-180.webp"',`ea="${logo}"`);
const picture='F[3]||(F[3]=z("picture",null,[z("source",{type:"image/avif",srcset:Sd,sizes:"(max-width: 680px) 148px, 180px"}),z("source",{type:"image/webp",srcset:Rd,sizes:"(max-width: 680px) 148px, 180px"}),z("img",{src:ea,class:"login-logo",alt:"BreakNet",width:"180",height:"117",loading:"eager",decoding:"async",fetchpriority:"high"})],-1))';
const image='F[3]||(F[3]=z("img",{src:ea,class:"login-logo",alt:"BreakNet",width:"576",height:"576",loading:"eager",decoding:"async",fetchpriority:"high"},null,-1))';
runtime=replace(runtime,picture,image);write('assets/index-brand-20261201.js',runtime);
assert.equal(runtime.replace(image,picture).replace(`ea="${logo}"`,'ea="/images/breaknet-logo-180.webp"'),read('assets/index-BNKpMkh4.js'));
for(const name of ['AppShell-DlhhcwcT.js','AppShell-rngdle-v2.js','AppShell-ai-chart-v3.js']){
  const anchor='a(t(Oe),{class:"brand-mark","aria-hidden":"true"})';
  const replacement=`i("img",{src:"${logo}",class:"brand-mark",alt:"",width:"46",height:"46",decoding:"async"})`;
  const updated=replace(read('assets/'+name),anchor,replacement);
  write(mappings['/assets/'+name].slice(1),updated);
  assert.equal(updated.replace(replacement,anchor),read('assets/'+name),'Only the brand mark may change');
}
const footerBefore='class:"footer-logo",width:"180",height:"117"';
const footerAfter='class:"footer-logo",width:"576",height:"576"';
write('assets/LayoutFooter-brand-20261201.js',replace(read('assets/LayoutFooter-BamVpzLe.js'),footerBefore,footerAfter));
write('assets/Brand-mascot-20261201.css',readFileSync(join(root,'brand.css'),'utf8'));
copyFileSync(join(root,'assets/breaknet-mascot-original.png'),join(out,logo.slice(1)));
let html=read('index.html');
assert.ok(!html.includes('type="importmap"'),'Existing importmap needs integration');
html=replace(html,'<link rel="icon" type="image/svg+xml" href="/break.svg" />',`<link rel="icon" type="image/png" href="${logo}" />`);
const oldPreload='    <link\n      rel="preload"\n      as="image"\n      type="image/avif"\n      href="/images/breaknet-logo-180.avif"\n      imagesrcset="/images/breaknet-logo-180.avif 180w, /images/breaknet-logo-300.avif 300w"\n      imagesizes="(max-width: 680px) 148px, 180px"\n      fetchpriority="high"\n    />';
html=replace(html,oldPreload,`    <link rel="preload" as="image" type="image/png" href="${logo}" fetchpriority="high" />`);
html=replace(html,'    <script type="module" crossorigin src="/assets/index-ai-chart-v21.js"></script>',
  `    <script type="importmap">${JSON.stringify({imports:mappings})}</script>\n    <script type="module" crossorigin src="/assets/index-ai-chart-v21.js"></script>`);
html=replace(html,'  </head>','    <link rel="stylesheet" href="/assets/Brand-mascot-20261201.css">\n  </head>');
write('index.html',html);
write('brand-release.json',JSON.stringify({logo,mappings,entry:'/assets/index-ai-chart-v21.js',original_artwork_unchanged:true},null,2));

// Maintain the older source checkout without rebuilding it or replacing its
// unrelated sidebar edits. The deployed byte-bounded patches above are exact.
const source=join(root,'audit/source'),maintained=join(root,'source');
for(const rel of ['src/views/HomeView.vue','src/components/layout/LayoutFooter.vue','src/components/layout/LayoutSidebar.vue','index.html']){
  let text=readFileSync(join(source,rel),'utf8');
  if(rel.endsWith('HomeView.vue')){
    text=replace(text,'<img src="../assets/pic/logo.png" class="login-logo" />',`<img src="${logo}" class="login-logo" alt="BreakNet" width="576" height="576" />`);
    text=replace(text,'    height: 64px;','    height: 88px;');
  }else if(rel.endsWith('LayoutFooter.vue')){
    text=replace(text,'src="@/assets/pic/logo.png"',`src="${logo}"\n        width="576"\n        height="576"`);
    text=replace(text,'  height: 56px;\n  width: auto;','  height: 52px;\n  width: 52px;\n  object-fit: contain;');
    text=replace(text,'  opacity: 0.86;','  opacity: 1;');
    text=replace(text,'    height: 40px;','    height: 52px;');
  }
  else if(rel.endsWith('LayoutSidebar.vue')){
    text=replace(text,'<h1 class="brand-title">Break Net.</h1>',`<img src="${logo}" class="brand-mark" alt="" width="46" height="46" decoding="async" />\n        <h1 class="brand-title">Break Net.</h1>`);
    text=replace(text,'.brand-link {\n  text-decoration: none;','.brand-link {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  text-decoration: none;');
    text=replace(text,'.brand-title {\n  margin: 0;','.brand-mark {\n  display: block;\n  width: 46px;\n  height: 46px;\n  object-fit: contain;\n  flex: 0 0 46px;\n}\n\n.brand-title {\n  margin: 0;');
  }else text=replace(text,'<link rel="icon" type="image/svg+xml" href="/break.svg" />',`<link rel="icon" type="image/png" href="${logo}" />`);
  mkdirSync(dirname(join(maintained,rel)),{recursive:true});writeFileSync(join(maintained,rel),text);
}
console.log('Built immutable brand assets, one-runtime importmap and minimal maintained source changes. Original PNG and all unrelated live logic preserved.');
