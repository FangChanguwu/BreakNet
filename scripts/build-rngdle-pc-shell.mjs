// Preserve the accepted v2 AppShell and AJiaSu hook; only replace the game view.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,symlinkSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
const prod='/data/breaknet/BreakNet/dist'
assert.ok(process.env.RNGDLE_STAGE && process.env.RNGDLE_BUILD_OUT,'explicit isolated stage/build paths required')
const stage=resolve(process.env.RNGDLE_STAGE), view=resolve(process.env.RNGDLE_BUILD_OUT)
assert.ok(stage.startsWith('/data/breaknet-rngdle-') && stage!==prod)
mkdirSync(join(stage,'assets'),{recursive:true,mode:0o700})
for(const name of readdirSync(prod)) if(!['assets','index.html'].includes(name)&&!existsSync(join(stage,name)))symlinkSync(join(prod,name),join(stage,name))
const changed=['index-rngdle-v3.js','RngdleView-rngdle-v3.js','RngdleView-rngdle-v3.css','rngdle-emoji-v3.svg','rngdle-emoji-LICENSE.txt']
for(const name of readdirSync(join(prod,'assets'))) if(!changed.includes(name)&&!existsSync(join(stage,'assets',name)))symlinkSync(join(prod,'assets',name),join(stage,'assets',name))
let entry=readFileSync(join(prod,'assets/index-rngdle-v2.js'),'utf8')
assert.equal(entry.split('RngdleView-rngdle-v2.js').length,2)
entry=entry.replace('RngdleView-rngdle-v2.js','RngdleView-rngdle-v3.js')
assert.ok(entry.includes('AppShell-rngdle-v2.js')&&entry.includes('AdminDashboardView-ajiasu-v3.js'))
writeFileSync(join(stage,'assets/index-rngdle-v3.js'),entry)
for(const name of changed.slice(1,3))copyFileSync(join(view,name),join(stage,'assets',name))
copyFileSync('src/views/game/emoji/rngdle-emoji-v3.svg',join(stage,'assets/rngdle-emoji-v3.svg'))
copyFileSync('src/views/game/emoji/LICENSE-GRAPHICS.txt',join(stage,'assets/rngdle-emoji-LICENSE.txt'))
let html=readFileSync(join(prod,'index.html'),'utf8')
for(const [old,next] of [['index-rngdle-v2.js','index-rngdle-v3.js'],['RngdleView-rngdle-v2.css','RngdleView-rngdle-v3.css']]){
 assert.equal(html.split(old).length,2);html=html.replace(old,next)
}
writeFileSync(join(stage,'index.html'),html)
console.log('Staged v3 view; retained incumbent shell, CSS, dashboard, survey and navigation.')
