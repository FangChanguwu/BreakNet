export function studio(T,renderer,scene){
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.add(new T.HemisphereLight(0xf4f8ff,0xb3a197,1.18));
  function lamp(color,intensity,x,y,z){
    const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);return l;
  }
  const key=lamp(0xfff6ec,1.36,-3.5,5.1,4.4);key.castShadow=true;
  const shadowSize=matchMedia('(max-width:600px)').matches?512:1024;key.shadow.mapSize.set(shadowSize,shadowSize);
  const softbox=new T.PointLight(0xfff8ee,10,0,2);softbox.position.set(-1.8,2.75,3);scene.add(softbox);
  Object.assign(key.shadow.camera,{left:-2.25,right:2.25,top:2.25,bottom:-2.25,near:.8,far:14});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.0005;key.shadow.normalBias=.013;
  lamp(0xcde8ff,.43,3.5,.6,2.0);lamp(0xffe6be,1.04,1.4,2.3,-3.6);
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const brush=canvas.getContext('2d');brush.scale(1,.5);
  const wash=brush.createRadialGradient(128,128,0,128,128,125);
  for(const [at,alpha]of [[0,.43],[.26,.34],[.6,.13],[1,0]])wash.addColorStop(at,`rgba(44,36,49,${alpha})`);
  brush.fillStyle=wash;brush.fillRect(0,0,256,256);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const foot=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  foot.renderOrder=-1;scene.add(foot);let width=1,bottom=-1.35;
  return {frame(w,h){width=w;bottom=-h/2;},ground(e){const lift=Math.max(0,e.y);foot.scale.set(width*(1.15-lift*.32),.28+lift*.11,1);foot.position.set(.05,bottom-.035+Math.min(0,e.y)*.55,-1.35);foot.material.opacity=.78-lift*.81;},dispose(){map.dispose();foot.material.dispose();foot.geometry.dispose();key.shadow.dispose();}};
}

export function makeEnvironment(T){
  const environment=new T.Scene();environment.background=new T.Color('#76777d');
  // A broad key softbox, a narrow edge strip, and a black flag give polished
  // surfaces light and dark bands without increasing the scene's ambient level.
  for(const [x,y,z,w,h,p] of [[-3,3.8,2.5,3.8,4.8,3.5],[3.9,1.4,1.9,1.02,4,2.1],[1,4,-3,4.3,2.8,2.6],[0,-3,2,3.7,1.5,.25],[3,-.3,-2,2.2,3,.09]]){
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(p,p*.98,p*.95),side:T.DoubleSide}));
    panel.position.set(x,y,z);panel.lookAt(0,0,0);environment.add(panel);
  }
  return environment;
}
