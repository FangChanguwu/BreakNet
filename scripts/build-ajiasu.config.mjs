import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
const exports = { computed:'a', ref:'r', onMounted:'A', onUnmounted:'R', defineComponent:'b', openBlock:'p', createElementBlock:'h', createElementVNode:'k', createVNode:'f', createBlock:'e', toDisplayString:'t', createCommentVNode:'i', normalizeClass:'v', Fragment:'F', renderList:'l', withDirectives:'D', vModelText:'O', vModelSelect:'P', unref:'u', createTextVNode:'m', toRefs:'a8', withModifiers:'j' }
export default defineConfig({
  plugins: [vue(), { name:'production-vue-runtime', enforce:'pre', resolveId(id) { if(id==='vue') return '\0production-vue' }, load(id) { if(id==='\0production-vue') return `export { ${Object.entries(exports).map(([name, alias])=>`${alias} as ${name}`).join(',')} } from '/assets/index-BNKpMkh4.js'` } }],
  build: { outDir:process.env.AJIASU_BUILD_OUT || 'dist', emptyOutDir:true, lib:{ entry:'RuntimeAjiasu.vue', formats:['es'], fileName:()=> 'RuntimeAjiasu-v3.js', cssFileName:'RuntimeAjiasu-v3' }, rollupOptions:{ external:['/assets/index-BNKpMkh4.js'] }, minify:true },
})
