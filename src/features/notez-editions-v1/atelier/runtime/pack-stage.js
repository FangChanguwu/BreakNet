import * as T from '../notez-candy-v1/three-r160.js';
import {splitSKU,openingTime} from './edition-style.js';
import {GLTFLoader} from './GLTFLoader.js';
import {studio} from './studio-rig.js';
import {openingPose} from './open-pose.js';
export function createStage(canvas,{still=false}={}) {
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:still});}catch{return null;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-2,2,2,-2,.01,40);cam.position.set(0,0,8);cam.lookAt(0,0,0);
  const rig=new T.Group();scene.add(rig);
  const lighting=studio(T,renderer,scene),hdri=lighting.environment;
  const pm=new T.PMREMGenerator(renderer), env=pm.fromScene(hdri,.04,.1,30);scene.environment=env.texture;hdri.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});pm.dispose();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let node=null,pose=()=>{},zoom=1,yaw=-.23,pitch=.10,tick=0,w=1,h=1,sku='',base='',tier='',idling=0,off=still?false:true,disposed=false,cycle=null,frame=0,last=-100,lastGesture=-10_000,drag=null;
  const loader=new GLTFLoader();let assetsReady=Promise.resolve(false),mouthNode=null,pending=null,serial=0,requested=0,mixer=null,action=null,zFactor=1,triangles=0;
  function free(root){if(!root)return;const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[])){ms.add(m);for(const t of Object.values(m))if(t?.isTexture&&t!==env.texture)ts.add(t);}});for(const v of [...gs,...ts,...ms])v.dispose();}
  function clean(){if(!node)return;if(mixer){mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());}rig.remove(node);free(node);node=mouthNode=mixer=action=null;pose=()=>{};}
  function select(key){const parsed=splitSKU(key);if(!parsed||disposed)return Promise.resolve(false);if(key===sku)return assetsReady;finish();pending?.abort();clean();sku=key;requested=tick=0;tier=parsed.tier;base=parsed.base;idling=0;const mine=++serial,c=new AbortController();pending=c;
    const url=new URL('./models/'+key+'.glb',import.meta.url);assetsReady=(async()=>{
      const res=await fetch(url,{signal:c.signal});if(!res.ok)throw Error(`GLB ${key} (${res.status})`);const raw=await res.arrayBuffer();if(disposed||mine!==serial)return false;
      const gltf=await loader.parseAsync(raw,url.href);if(disposed||mine!==serial){free(gltf.scene);return false;}const obj=gltf.scene, clip=gltf.animations.find(a=>a.name==='Open')||gltf.animations[0];mouthNode=obj.getObjectByName('CardMouth');if(!clip||!mouthNode){free(obj);throw Error('Missing opening clip or CardMouth: '+key);}
      node=new T.Group();node.add(obj);rig.add(node);mixer=new T.AnimationMixer(obj);action=mixer.clipAction(clip);action.play();action.paused=true;pose=p=>{action.time=p*clip.duration;mixer.update(0);};pose(0);
      const bb=new T.Box3().setFromObject(obj,true),sz=bb.getSize(new T.Vector3()),center=bb.getCenter(new T.Vector3());obj.position.sub(center);zoom=Math.min(2.86/sz.y,2.92/sz.x,3.35/sz.z);zFactor=1;yaw=-.34;pitch=.22;lighting.frame(sz.x*zoom,sz.y*zoom);triangles=0;
      obj.traverse(o=>{if(o.isMesh){const m=o.material; o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;if(m.transparent){m.depthWrite=false;}triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});setProgress(requested);size();schedule();return true;
    })().catch(e=>{if(c.signal.aborted||disposed||mine!==serial)return false;clean();console.warn('Notez 卡包模型未能加载',e);return false;});return assetsReady;
  }
  function size(){const r=canvas.parentElement.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;renderer.setSize(w,h,false);const aspect=w/h, range=Math.max(1.82,1.7/aspect);cam.left=-range*aspect;cam.right=range*aspect;cam.top=range;cam.bottom=-range;cam.updateProjectionMatrix();draw();}
  function draw(){if(!node||!w||!h)return;const breathing=!still&&!motion.matches&&tick===0&&!drag,u=breathing?idling:0,e=openingPose(tick,tier);rig.rotation.y=yaw+Math.sin(u*.58)*.21;rig.rotation.x=pitch+Math.sin(u*.83)*.029+e.pitch;rig.rotation.z=-.02+e.roll;rig.position.set(0,(breathing?Math.sin(u*1.03)*.047:0)+e.y,0);const s=zoom*zFactor*e.shrink;node.scale.set(s*(1+e.squash*.42),s*(1-e.squash),s*(1+e.squash*.42));lighting.ground(e);renderer.render(scene,cam);}
  function setProgress(p){requested=Math.max(0,Math.min(1,p));if(!node)return;tick=requested;pose(tick);draw();}
  function getMouth(){const r=canvas.getBoundingClientRect();let x=.5,y=.39;if(mouthNode){rig.updateMatrixWorld(true);const v=mouthNode.getWorldPosition(new T.Vector3()).project(cam);x=Math.max(.08,Math.min(.92,(v.x+1)/2));y=Math.max(.12,Math.min(.85,(1-v.y)/2));}return {x,y,left:r.left+x*r.width,top:r.top+y*r.height};}
  function turn(dx,dy=0){if(!node||cycle)return;yaw+=dx;pitch=Math.max(-.53,Math.min(.58,pitch+dy));lastGesture=performance.now();draw();}
  function finish(){if(!cycle)return;const done=cycle.done;cycle=null;setProgress(1);done();schedule();}
  function playOpen(key=sku,duration=openingTime[tier]){if(key&&key!==sku)select(key);if(!node||disposed)return Promise.resolve();if(cycle)return cycle.promise;idling=0;setProgress(0);let done;const promise=new Promise(r=>done=r);cycle={promise,done,start:performance.now(),duration};if(motion.matches||document.hidden||(!still&&off))finish();else schedule();return promise;}
  function reset(){finish();idling=0;setProgress(0);schedule();}
  function step(now){frame=0;if(disposed||off||document.hidden||!node)return;if(cycle){const t=Math.min(1,(now-cycle.start)/cycle.duration);if(t>=1)finish();else if(now-last>=27){setProgress(t);last=now;}}else if(!motion.matches&&!still&&!drag&&tick===0&&now-last>=80){if(now-lastGesture>850){idling+=last<0?.08:Math.min(.15,(now-last)/1000);draw();}last=now;}schedule();}
  function schedule(){if(still||disposed||!node||document.hidden||off||(!cycle&&(motion.matches||tick>0||drag))){if(frame)cancelAnimationFrame(frame);frame=0;return;}if(!frame)frame=requestAnimationFrame(step);}
  function magnify(k){if(!node||cycle)return;zFactor=Math.max(.80,Math.min(1.24,zFactor*k));draw();}
  const touches=new Map();let pinch=0;
  function wheel(e){if(!e.ctrlKey&&document.activeElement!==canvas)return;e.preventDefault();magnify(Math.exp(-e.deltaY*.0017));}
  function down(e){if(e.pointerType==='touch'){touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2){const [a,b]=[...touches.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null;return;}}if(!node||cycle||tick>0||e.button!==0)return;drag={x:e.clientX,y:e.clientY,p:e.pointerId};canvas.setPointerCapture(e.pointerId);lastGesture=performance.now();schedule();}
  function move(e){if(touches.has(e.pointerId)){touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2){const [a,b]=[...touches.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>0)magnify(d/pinch);pinch=d;return;}}if(!drag||e.pointerId!==drag.p)return;turn((e.clientX-drag.x)*.012,(e.clientY-drag.y)*.004);drag.x=e.clientX;drag.y=e.clientY;}
  function up(e){touches.delete(e.pointerId);pinch=0;if(!drag)return;drag=null;lastGesture=performance.now();schedule();}
  function activeState(){if(document.hidden||off){finish();drag=null;}if(motion.matches){finish();idling=0;draw();}schedule();}
  canvas.addEventListener('wheel',wheel,{passive:false});const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};for(const [k,f]of Object.entries(events))canvas.addEventListener(k,f);
  const vis=!still&&new IntersectionObserver(es=>{off=!es[es.length-1].isIntersecting;activeState();},{threshold:0});if(vis)vis.observe(canvas);
  const rsize=new ResizeObserver(size);rsize.observe(canvas.parentElement);size();if(!still){document.addEventListener('visibilitychange',activeState);motion.addEventListener('change',activeState);}
  return {select,magnify,stats:()=>({sku,meshes:renderer.info.render.calls,triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,clip:action?.getClip().name}),ready:()=>assetsReady,playOpen,skip:finish,reset,setProgress,getMouth,turn,render:draw,size,dispose(){if(disposed)return;disposed=true;serial++;pending?.abort();canvas.removeEventListener('wheel',wheel);finish();if(frame)cancelAnimationFrame(frame);rsize.disconnect();vis?.disconnect?.();document.removeEventListener('visibilitychange',activeState);motion.removeEventListener('change',activeState);for(const [k,f] of Object.entries(events))canvas.removeEventListener(k,f);clean();scene.environment=null;lighting.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
