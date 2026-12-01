import {a9 as router} from './index-BNKpMkh4.js';

const href='/assets/ai-chart-v20.css';
if(![...document.querySelectorAll('link[rel="stylesheet"]')].some(link=>link.href===new URL(href,location.origin).href)){
  const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);
}
router.addRoute({
  path:'/ai-chart',component:()=>import('./AppShell-ai-chart-v3.js'),
  meta:{minRole:'premium'},
  children:[{path:'',name:'ai-chart',component:()=>import('./ai-chart-page-v21.js'),meta:{minRole:'premium'}}],
});
// The shared app starts navigation before this extension is evaluated. Match
// again before committing that stale catch-all, not after rendering the 404.
router.beforeEach(to=>{
  if(to.name==='not-found'&&router.resolve(to.fullPath).name==='ai-chart')
    return {path:to.path,query:to.query,hash:to.hash,replace:true};
});
