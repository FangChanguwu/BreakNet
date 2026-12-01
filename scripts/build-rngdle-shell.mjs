// Additive release only. Incumbent assets are read, never modified.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, symlinkSync, existsSync, copyFileSync, lstatSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
const prod='/data/breaknet/BreakNet/dist'
const stage=resolve(process.env.RNGDLE_STAGE || '/data/breaknet-rngdle-redesign-20261125T054536Z/staged-dist')
assert.ok(stage.startsWith('/data/breaknet-rngdle-redesign-20261125T054536Z/'),'stage must remain in isolated release')
mkdirSync(join(stage,'assets'),{recursive:true,mode:0o700})
for(const item of readdirSync(prod)) if(!['assets','index.html'].includes(item)&&!existsSync(join(stage,item)))symlinkSync(join(prod,item),join(stage,item))
for(const item of readdirSync(join(prod,'assets'))) if(!existsSync(join(stage,'assets',item)))symlinkSync(join(prod,'assets',item),join(stage,'assets',item))
function save(name,text){const path=join(stage,name);assert.ok(!existsSync(path)||!lstatSync(path).isSymbolicLink(),'never overwrite incumbent symlink');writeFileSync(path,text)}
let shell=readFileSync(join(prod,'assets/AppShell-DlhhcwcT.js'),'utf8')
function once(old,next){assert.equal(shell.split(old).length,2,'incumbent shell changed: '+old.slice(0,90));shell=shell.replace(old,next)}
const links=[
 'a(s,{to:"/wmti",class:"nav-item","active-class":"is-active",onClick:l},{default:d(()=>[i("span",Bt,[a(t(Ne),{"aria-hidden":"true"}),e[7]||(e[7]=c("WMTI",-1))]),a(t(I),{class:"nav-outward","aria-hidden":"true"})]),_:1})',
 't(r).isPremium?(o(),f(s,{key:0,to:"/game/spy",class:"nav-item","active-class":"is-active",onClick:l},{default:d(()=>[i("span",Vt,[a(t(qe),{"aria-hidden":"true"}),e[8]||(e[8]=c("谁是卧底？！",-1))]),a(t(I),{class:"nav-outward","aria-hidden":"true"})]),_:1})):m("",!0)',
 'a(s,{to:"/game/notez",class:"nav-item","active-class":"is-active",onClick:l},{default:d(()=>[i("span",Nt,[a(t(ye),{"aria-hidden":"true"}),e[9]||(e[9]=c("Notez",-1))]),a(t(I),{class:"nav-outward","aria-hidden":"true"})]),_:1})'
]
for(const link of links)once(link+',','')
once('S=A(!1),D=','S=A(!1),rngGamesOpen=A(!1),rngGamesActive=N(()=>u.path==="/wmti"||u.path.startsWith("/game/")),D=')
once('return R(()=>p.value<=1200','return R(()=>rngGamesActive.value,x=>{x&&(rngGamesOpen.value=!0)},{immediate:!0}),R(()=>p.value<=1200')
const child=(path,label)=>`a(s,{to:"${path}",class:"sub-item","active-class":"sub-active",onClick:l},{default:d(()=>[c("${label}")]),_:1})`
const spy='t(r).isPremium?(o(),f(s,{key:0,to:"/game/spy",class:"sub-item","active-class":"sub-active",onClick:l},{default:d(()=>[c("谁是卧底？！")]),_:1})):m("",!0)'
const games=`i("div",{class:"nav-group rngdle-games"},[i("div",{role:"button",tabindex:"0",class:T(["nav-item group-title",{"is-active":rngGamesActive.value}]),"aria-expanded":rngGamesOpen.value,onClick:()=>{rngGamesOpen.value=!rngGamesOpen.value},onKeydown:event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();rngGamesOpen.value=!rngGamesOpen.value}}},[i("span",{class:"nav-label"},[a(t(ye),{"aria-hidden":"true"}),c("小游戏")]),a(t(se),{class:T(["arrow",{"arrow-down":rngGamesOpen.value}]),"aria-hidden":"true"},null,8,["class"])],10,["aria-expanded"]),a(W,{name:"expand"},{default:d(()=>[q(i("div",{class:"sub-menu"},[${child('/wmti','WMTI')},${spy},${child('/game/notez','Notez')},${child('/game/rngdle','RNGdle')}]),[[j,rngGamesOpen.value]])]),_:1})]),`
once('t(r).isAdmin?(o(),b("div",Ft,[',games+'t(r).isAdmin?(o(),b("div",Ft,[')
assert.ok(shell.indexOf('c("Maimai"')<shell.indexOf('小游戏')&&shell.indexOf('小游戏')<shell.indexOf('c("管理后台"'))
save('assets/AppShell-rngdle-v2.js',shell)
const incumbentEntry=readFileSync(join(prod,'assets/index-ajiasu-v3.js'),'utf8')
assert.ok(incumbentEntry.includes('AdminDashboardView-ajiasu-v3.js')&&incumbentEntry.includes('a9 as router'))
const entry=incumbentEntry+`
const loadAppShell = () => import('./AppShell-rngdle-v2.js');
for (const record of router.getRoutes()) {
  if (record.path === '/' && record.children.some(child => child.name === 'panel')) {
    record.components.default = loadAppShell;
  }
}
router.addRoute({ path: '/game/rngdle', component: loadAppShell, children: [
  { path: '', name: 'game-rngdle', component: () => import('./RngdleView-rngdle-v2.js') }
] });
const rematchRngdle = () => {
  if (window.location.pathname === '/game/rngdle' && router.currentRoute.value.name === 'not-found') {
    router.replace(window.location.pathname + window.location.search + window.location.hash);
  }
};
router.isReady().then(rematchRngdle);
`
save('assets/index-rngdle-v2.js',entry)
let html=readFileSync(join(prod,'index.html'),'utf8')
for (const [old, next] of [['/assets/index-rngdle-v1.js','/assets/index-rngdle-v2.js'],['/assets/RngdleView-rngdle-v1.css','/assets/RngdleView-rngdle-v2.css']]) {
  assert.equal(html.split(old).length,2,'exactly one incumbent '+old)
  html=html.replace(old,next)
}
const view=process.env.RNGDLE_BUILD_OUT||'/data/breaknet-rngdle-redesign-20261125T054536Z/view-build'
for(const name of ['RngdleView-rngdle-v2.js','RngdleView-rngdle-v2.css']){assert.ok(existsSync(join(view,name)),name+' must be built');const target=join(stage,'assets',name);assert.ok(!existsSync(target)||!lstatSync(target).isSymbolicLink());copyFileSync(join(view,name),target)}
assert.notEqual(realpathSync(stage),realpathSync(prod))
for (const css of ['index-lDN27M7w.css','AdminDashboardView-IXA5aUX4.css','RuntimeAjiasu-v3.css','AppShell-Dkysum5u.css','LayoutFooter-BMYo3Hrw.css']) {
  assert.ok(existsSync(join(prod,'assets',css)), 'incumbent stylesheet missing');
  assert.equal(html.split(`href="/assets/${css}"`).length,2,'exactly one incumbent stylesheet '+css)
}
save('index.html',html)
console.log('Staged additive RNGdle release: '+stage)
