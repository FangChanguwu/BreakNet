import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'
// Verified against incumbent export table and compiler-sfc output for this view.
const runtime = { unref:'u', createVNode:'f', createBlock:'e', withCtx:'g', computed:'a', ref:'r', onMounted:'A', onUnmounted:'R', defineComponent:'b', openBlock:'p', createElementBlock:'h', createElementVNode:'k', toDisplayString:'t', createCommentVNode:'i', normalizeClass:'v', normalizeStyle:'M', withKeys:'W', withModifiers:'j', Fragment:'F', renderList:'l', withDirectives:'D', vModelText:'O', vModelSelect:'P', createTextVNode:'m', createStaticVNode:'G' }
const incumbent=readFileSync('/data/breaknet/BreakNet/dist/assets/index-BNKpMkh4.js','utf8')
for(const alias of Object.values(runtime)) if(!incumbent.slice(incumbent.lastIndexOf('export{')).includes(' as '+alias+',')) throw Error('Missing verified runtime export '+alias)
export default defineConfig({
 plugins:[vue(),{name:'rngdle-incumbent-runtime',enforce:'pre',resolveId(id){if(id==='vue')return '\0rngdle-vue';if(id.endsWith('/utils/http'))return '\0rngdle-http'},load(id){if(id==='\0rngdle-vue')return `export { ${Object.entries(runtime).map(([name,alias])=>`${alias} as ${name}`).join(',')} } from '/assets/index-BNKpMkh4.js'`;if(id==='\0rngdle-http')return "export { h as default } from '/assets/http-51CftQgW.js'"}}],
 build:{outDir:process.env.RNGDLE_BUILD_OUT||'/data/breaknet-rngdle-redesign-20261125T054536Z/view-build',emptyOutDir:true,lib:{entry:'src/views/game/RngdleView.vue',formats:['es'],fileName:()=> 'RngdleView-rngdle-v4.js',cssFileName:'RngdleView-rngdle-v4'},rollupOptions:{external:['/assets/index-BNKpMkh4.js','/assets/http-51CftQgW.js']},minify:true}
})
