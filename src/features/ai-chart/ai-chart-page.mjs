import {b as defineComponent,r as ref,A as onMounted,R as onUnmounted,f as h,y as useAuth,w as watch} from './index-BNKpMkh4.js';
import {mountAIChart} from './ai-chart-widget-v21.js';

export default defineComponent({
  name:'AIChartPage',
  setup(){
    const container=ref(null),auth=useAuth();
    let widget;
    function mountForUser(){
      widget?.destroy();widget=null;
      if(!container.value||!auth.isLoggedIn||!auth.qq)return;
      widget=mountAIChart(container.value,{
        userId:String(auth.qq),
        token:()=>auth.token,
        onUnauthorized:()=>{void auth.refreshStatus();},
      });
    }
    onMounted(mountForUser);
    watch(()=>[auth.isLoggedIn,auth.qq],mountForUser);
    onUnmounted(()=>{widget?.destroy();widget=null;});
    return()=>h('div',{class:'ai-chart-page',ref:container});
  },
});
