import * as T from '/assets/notez-candy-v1/three-r160.js';
import {GLTFLoader} from '/assets/notez-editions-v1/GLTFLoader.js';
import {splitSKU,openingTime} from '/assets/notez-editions-v1/edition-style.js';
import {openingPose} from '/assets/notez-editions-v1/open-pose.js';
import {studio,makeEnvironment} from './studio-rig.js';
import {bindGestures,readModel,selectModel,retainModel,releaseModel,leaveModel,modelURL} from '/assets/notez-instant-v1/model-intent.js';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// The same five-panel studio and its complete CubeUV roughness chain, filtered once at build time.
// Share decoded pixels across avatar mounts; each renderer owns and disposes its own GL texture.
const atlasURL='/assets/notez-speed-v1/studio/softbox-r1.webp';
let pixels;
function studioPixels(){if(!pixels){const image=new Image();image.decoding='async';image.src=atlasURL;pixels=image.decode().then(()=>image,e=>{pixels=null;throw e;});}return pixels;}
const narrow=()=>matchMedia('(max-width:700px)').matches||((navigator.deviceMemory||8)<=4);
export function createStage(canvas,{still=false,input=true,visibility=true}={}){
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:still});}catch{return null;}
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.01,40);camera.position.set(0,0,8);camera.lookAt(0,0,0);const rig=new T.Group();scene.add(rig);
  const light=studio(T,renderer,scene);let env=null,envTarget=null,radiance=4;
  const lighting=studioPixels().then(image=>{if(disposed)return;env=new T.Texture(image);env.name='Notez baked studio';env.mapping=T.CubeUVReflectionMapping;env.flipY=false;env.colorSpace=T.NoColorSpace;env.minFilter=env.magFilter=T.LinearFilter;env.generateMipmaps=false;env.needsUpdate=true;scene.environment=env;},()=>{
    if(disposed)return;const room=makeEnvironment(T),pm=new T.PMREMGenerator(renderer);try{envTarget=pm.fromScene(room,.04,.1,30);scene.environment=env=envTarget.texture;radiance=1;}finally{room.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});pm.dispose();}
  });lighting.catch(()=>{});
  const media=matchMedia('(prefers-reduced-motion: reduce)'),loader=new GLTFLoader(),cache=new Map(),maxModels=narrow()?2:3,maxBytes=(narrow()?18:36)*1024*1024;
  let active=null,sku='',tier='mid',serial=0,ready=Promise.resolve(false),disposed=false,loading=false,cacheHits=0,parseCount=0,cacheBytes=0;
  let yaw=0,pitch=0,zoom=1,idle=0,drag=false,lastGesture=-10000,tick=0,rumbleRank='',rumbleSince=0,externalOff=false;
  let frame=0,lastPaint=-Infinity,cycle=null,w=0,h=0;const vec=new T.Vector3();
  function free(obj){if(!obj)return;const gs=new Set(),ms=new Set(),ts=new Set();obj.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[])){ms.add(m);for(const t of Object.values(m))if(t?.isTexture&&t!==env)ts.add(t);}});for(const v of [...gs,...ms,...ts])v.dispose();}
  function drop(k,e){cache.delete(k);cacheBytes-=e.bytes;releaseModel(k);e.mixer.stopAllAction();e.mixer.uncacheRoot(e.obj);e.node.removeFromParent();free(e.obj);}
  function trim(){for(const [k,e] of cache){if(cache.size<=maxModels&&cacheBytes<=maxBytes)break;if(e!==active)drop(k,e);}}
  function materialize(gltf,bytes){const obj=gltf.scene,mouth=obj.getObjectByName('CardMouth'),clip=gltf.animations.find(c=>c.name==='Open')||gltf.animations[0];if(!clip||!mouth){free(obj);throw Error('Missing clip or CardMouth');}
    const mixer=new T.AnimationMixer(obj),action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;action.time=0;mixer.update(0);
    const box=new T.Box3().setFromObject(obj),sz=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());obj.position.sub(center);const node=new T.Group();node.add(obj);let triangles=0;const stores=new Set(),lit=new Set();obj.traverse(o=>{if(!o.isMesh)return;for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(m.transparent)m.depthWrite=false;if(!lit.has(m)&&'envMapIntensity' in m){m.envMapIntensity*=radiance;lit.add(m);}}o.castShadow=o.receiveShadow=!(Array.isArray(o.material)?o.material.some(m=>m.transparent):o.material.transparent);triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;for(const a of [o.geometry.index,...Object.values(o.geometry.attributes)]){const arr=a?.array??a?.data?.array;if(arr)stores.add(arr.buffer);}});
    // These animated joint groups carry moving geometry. Tiny signed offsets are applied
    // to their sealed transforms for the rare prelude; the Open track never advances here.
    const shivers=[],seen=new Set();for(const track of clip.tracks){const key=track.name.slice(0,track.name.lastIndexOf('.'));if(seen.has(key))continue;seen.add(key);const joint=obj.getObjectByName(key);if(!joint||joint===obj||!joint.children.length)continue;shivers.push({j:joint,x:joint.position.x,z:joint.rotation.z});if(shivers.length===4)break;}
    const scale=Math.min(2.86/sz.y,2.92/sz.x,3.35/sz.z);return {obj,node,mouth,mixer,action,clip,shivers,scale,sw:sz.x*scale,sh:sz.y*scale,bytes:Math.max(bytes,[...stores].reduce((s,a)=>s+a.byteLength,0)),triangles};}
  function clearJitter(e){if(e?.jittered){for(const q of e.shivers){q.j.position.x=q.x;q.j.rotation.z=q.z;}e.jittered=false;}}
  function sample(e,p){clearJitter(e);e.action.time=e.clip.duration*p;e.mixer.update(0);}
  function attach(k,e){active=e;cache.delete(k);cache.set(k,e);rig.add(e.node);light.frame(e.sw,e.sh);sample(e,tick);draw();schedule();trim();}
  function release(){if(!active)return;clearJitter(active);rig.remove(active.node);active=null;}
  function select(key){const spec=splitSKU(key);if(!spec||disposed)return Promise.resolve(false);if(key===sku&&(active||loading))return ready;
    finish();release();rumbleRank='';sku=key;tier=spec.tier;tick=0;idle=0;yaw=pitch=0;zoom=1;drag=false;selectModel(key);const seq=++serial,hit=cache.get(key);loading=false;
    if(hit){cacheHits++;attach(key,hit);ready=Promise.resolve(true);return ready;}
    loading=true;ready=(async()=>{const raw=await readModel(key);if(disposed||seq!==serial)return false;parseCount++;const gltf=await loader.parseAsync(raw,modelURL(key));try{await lighting;}catch(error){free(gltf.scene);throw error;}if(disposed||seq!==serial){free(gltf.scene);return false;}const e=materialize(gltf,raw.byteLength);cacheBytes+=e.bytes;retainModel(key);attach(key,e);return true;})().catch(err=>{if(!disposed&&seq===serial&&err.name!=='AbortError')console.warn('Notez 卡包 3D 暂不可用',err);return false;}).finally(()=>{if(seq===serial)loading=false;});return ready;
  }
  function size(){const b=canvas.parentElement?.getBoundingClientRect();if(!b?.width||!b.height||b.width===w&&b.height===h)return;w=b.width;h=b.height;renderer.setSize(w,h,false);const ar=w/h,range=Math.max(1.82,1.7/ar);camera.left=-range*ar;camera.right=range*ar;camera.top=range;camera.bottom=-range;camera.updateProjectionMatrix();draw();}
  function draw(now=performance.now()){if(!active||!w||!h||disposed||externalOff)return;const e=openingPose(tick,tier),breath=!still&&!media.matches&&tick===0&&!drag&&!rumbleRank,id=breath?idle:0,dt=Math.max(0,now-rumbleSince)/1000,rr=rumbleRank&&!media.matches?Math.min(1,dt*8)*(rumbleRank==='UR'?1:.70):0;
    if(rr){const strength=.0033*rr;active.shivers.forEach((p,i)=>{const a=dt*(33+i*1.8)+i*1.31,v=Math.sin(a)+.22*Math.sin(a*1.73);p.j.position.x=p.x+v*strength;p.j.rotation.z=p.z+Math.sin(a+.75)*.011*rr;});active.jittered=true;}else clearJitter(active);
    rig.rotation.y=-.34+yaw+Math.sin(id*.58)*.21;rig.rotation.x=.22+pitch+Math.sin(id*.83)*.029+e.pitch;rig.rotation.z=-.02+e.roll+Math.sin(dt*29)*.013*rr;rig.position.set(Math.sin(dt*35)*.009*rr,(breath?Math.sin(id*1.03)*.047:0)+e.y+Math.sin(dt*39)*.004*rr,0);const s=active.scale*zoom*e.shrink;active.node.scale.set(s*(1+e.squash*.42),s*(1-e.squash),s*(1+e.squash*.42));light.ground(e);renderer.render(scene,camera);}
  function setProgress(p){tick=clamp(p,0,1);if(tick>0&&rumbleRank)rumble(false);if(active)sample(active,tick);draw();}
  function setView(view){if(!view)return;yaw=Number.isFinite(view.yaw)?view.yaw:yaw;pitch=clamp(Number.isFinite(view.pitch)?view.pitch:pitch,-.75,.36);zoom=clamp(Number.isFinite(view.zoom)?view.zoom:zoom,.80,1.24);lastGesture=performance.now();draw();}
  function getView(){return {yaw,pitch,zoom};}
  function turn(dx,dy=0){if(cycle)return;setView({yaw:yaw+dx,pitch:pitch+dy});}
  function magnify(n){if(!cycle)setView({zoom:zoom*n});}
  function getMouth(){const r=canvas.getBoundingClientRect();let x=.5,y=.4;if(active){rig.updateMatrixWorld(true);active.mouth.getWorldPosition(vec).project(camera);x=clamp((vec.x+1)/2,.08,.92);y=clamp((1-vec.y)/2,.12,.85);}return{x,y,left:r.left+x*r.width,top:r.top+y*r.height};}
  function rumble(on,rank='SSR'){const next=on&&!cycle&&!tick&&!media.matches&&!document.hidden&&(rank==='SSR'||rank==='UR')?rank:'';if(next===rumbleRank)return;rumbleRank=next;rumbleSince=performance.now();draw(rumbleSince);schedule();}
  function beginDrag(){drag=true;lastGesture=performance.now();schedule();}function endDrag(){drag=false;lastGesture=performance.now();schedule();}
  function finish(){if(!cycle)return;const done=cycle.done;cycle=null;setProgress(1);done();schedule();}
  function playOpen(key=sku,duration=openingTime[tier],from=0){if(key!==sku)select(key);if(disposed)return Promise.resolve();if(cycle)return cycle.promise;rumble(false);const ms=Math.max(0,duration??1000),fraction=clamp(from,0,1);idle=0;setProgress(fraction);let done;const promise=new Promise(r=>done=r);cycle={promise,done,start:performance.now()-ms*fraction,duration:ms};if(still||media.matches||document.hidden||externalOff||!ms||fraction===1)finish();else schedule();return promise;}
  function reset(){finish();rumble(false);idle=0;setProgress(0);schedule();}
  function step(now){frame=0;if(disposed||externalOff||document.hidden)return;if(cycle){const t=Math.min(1,(now-cycle.start)/cycle.duration);if(t>=1)finish();else if(now-lastPaint>=27){setProgress(t);lastPaint=now;}}else if(rumbleRank&&now-lastPaint>=27){draw(now);lastPaint=now;}else if(active&&!drag&&!media.matches&&tick===0&&now-lastPaint>=80){if(now-lastGesture>850){idle+=(lastPaint<0?.08:Math.min(.15,(now-lastPaint)/1000));draw(now);}lastPaint=now;}schedule();}
  function schedule(){if((still&&!rumbleRank)||disposed||document.hidden||externalOff||(!cycle&&!rumbleRank&&(!active||media.matches||tick>0||drag))){if(frame)cancelAnimationFrame(frame);frame=0;}else if(!frame)frame=requestAnimationFrame(step);}
  function setVisible(v){externalOff=!v;if(externalOff||document.hidden||media.matches){finish();rumble(false);drag=false;if(media.matches){idle=0;draw();}}schedule();}
  const state=()=>setVisible(!externalOff),unwire=input?bindGestures(canvas,{enabled:()=>!cycle&&!tick,turn,zoom:magnify,grab:beginDrag,release:endDrag}):null,ro=new ResizeObserver(size);ro.observe(canvas.parentElement);size();let io=null;
  if(visibility&&!still){io=new IntersectionObserver(e=>setVisible(e[e.length-1].isIntersecting));io.observe(canvas);document.addEventListener('visibilitychange',state);media.addEventListener('change',state);}
  return{select,ready:()=>ready,isReady:key=>!!active&&key===sku,setView,getView,beginDrag,endDrag,turn,magnify,setVisible,getMouth,rumble,playOpen,skip:finish,reset,setProgress,render:draw,size,
    stats:()=>({sku,clip:active?.clip?.name,triangles:active?.triangles||0,meshes:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,parseCount,cacheHits,cacheSize:cache.size,cacheBytes,cacheLimit:maxModels,rumble:rumbleRank,studio:envTarget?"procedural":env?"baked":"loading"}),
    dispose(){if(disposed)return;disposed=true;serial++;finish();unwire?.();leaveModel(sku);if(frame)cancelAnimationFrame(frame);ro.disconnect();io?.disconnect();document.removeEventListener('visibilitychange',state);media.removeEventListener('change',state);release();for(const [k,e] of cache)drop(k,e);scene.environment=null;light.dispose();if(envTarget)envTarget.dispose();else env?.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
