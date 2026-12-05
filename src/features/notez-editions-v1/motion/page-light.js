const TAU=Math.PI*2,clamp=t=>Math.min(1,Math.max(0,t));
function gem(c,x,y,r,color,rot=0){
  c.save();c.translate(x,y);c.rotate(rot);c.fillStyle=color;c.beginPath();
  c.moveTo(0,-r);c.quadraticCurveTo(r*.13,-r*.14,r*.7,0);c.quadraticCurveTo(r*.12,r*.13,0,r);
  c.quadraticCurveTo(-r*.13,r*.13,-r*.7,0);c.quadraticCurveTo(-r*.12,-r*.14,0,-r);c.fill();c.restore();
}
function edgeBloom(c,w,h,color,fx,fy,r,opacity){
  const g=c.createRadialGradient(w*fx,h*fy,0,w*fx,h*fy,r);
  g.addColorStop(0,color+'ee');g.addColorStop(.42,color+'88');g.addColorStop(1,color+'00');
  c.save();c.globalAlpha=opacity;c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
}
function gold(c,w,h,t,p,release){
  const edge=Math.min(w*.22,175),s=Math.min(w,h);
  for(const side of [0,1]){
    c.save();if(side){c.translate(w,0);c.scale(-1,1);}
    // Tall ticket-foil arches: the notched spire and twin hairlines read at phone width.
    for(let i=0;i<3;i++){
      const x=edge*(.13+i*.20),top=h*(.17+.07*i)-p*h*.09,end=h*(.90-.08*i);
      const g=c.createLinearGradient(0,top,0,end);
      g.addColorStop(0,'#ca8f24cb');g.addColorStop(.38,'#f5d17e91');g.addColorStop(1,'#ac792328');
      c.strokeStyle=g;c.lineWidth=i===0?2.3:1.2;c.beginPath();c.moveTo(x,end);c.lineTo(x,top+edge*.7);
      c.quadraticCurveTo(x,top+edge*.34,x+edge*.34,top+edge*.23);c.lineTo(x+edge*.43,top);c.lineTo(x+edge*.47,top+edge*.18);c.stroke();
      gem(c,x+edge*.43,top-3,4+i*.6,'#d59b2c');
    }
    // Staggered foil leaves unfurl up the sides, with a fine stem running between them.
    const n=9;for(let i=0;i<n;i++){
      const k=clamp((p*1.5+release*.4-i*.056)*1.4),q=i/(n-1);
      const x=edge*(.04+.44*Math.sin(q*2.6)),y=h*(.88-.42*q);
      c.save();c.translate(x,y);c.rotate(-.35-q*.45);
      const l=edge*(.24+.16*(1-q))*k,ww=l*.23;
      const g=c.createLinearGradient(0,0,l,-ww);g.addColorStop(0,'#a77c2a6e');g.addColorStop(.53,'#f6d888b5');g.addColorStop(1,'#e4af4fb0');
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.6,-ww*1.8,l,-ww);c.quadraticCurveTo(l*.67,ww*.25,0,0);c.fill();c.restore();
    }
    for(let i=0;i<10;i++){
      const y=((i*.151+side*.058+1-t*.17)%1)*h,x=edge*(.19+(i*7%11)/12*.64);
      gem(c,x,y,s*(i%3?.004:.010),'#cc9b46',.12);
    }
    c.restore();
  }
}
function prism(c,w,h,t,p,release){
  const ink=['#9584eb','#68cbd6','#f296bb','#c9a2fc','#f4c681'],edge=Math.min(w*.25,213);
  for(const side of [0,1]){
    c.save();if(side){c.translate(w,0);c.scale(-1,1);}
    for(let i=0;i<5;i++){
      const x=edge*(.03+i*.115),sway=Math.sin(t*2.4+i*.43+side*.9)*edge*.19;
      const g=c.createLinearGradient(x,0,x+edge*.53,h);
      g.addColorStop(0,ink[(i+side)%5]+'99');g.addColorStop(.35,ink[(i+1)%5]+'68');g.addColorStop(.64,ink[(i+2)%5]+'23');g.addColorStop(1,ink[(i+3)%5]+'96');
      c.fillStyle=g;c.beginPath();c.moveTo(x-edge*.51,-6);c.bezierCurveTo(x+edge*(.65+.65*p),h*.19,x+edge*.80+sway,h*.3,x+edge*.13,h*.51);
      c.bezierCurveTo(x-edge*.45,h*.65,x+edge*.15,h*.86,x+edge*.8,h+5);c.lineTo(x+edge*.52,h+5);
      c.bezierCurveTo(x-edge*.26,h*.82,x-edge*.68,h*.65,x,h*.5);c.bezierCurveTo(x+edge*.45+sway,h*.29,x+edge*.48,h*.21,x-edge*.69,-6);c.fill();
    }
    for(let i=0;i<3;i++){
      c.strokeStyle=ink[(i+side)%5]+'9c';c.lineWidth=i===1?1.8:1;
      c.beginPath();c.ellipse(edge*.01,h*(.18+i*.24),edge*(.65+.25*release),h*.22,-.38+t*.17,TAU*.72,TAU*1.30);c.stroke();
    }
    for(let i=0;i<14;i++){const q=(i*.179+side*.19+t*.05)%1;gem(c,edge*(.07+(i*7%13)/12),q*h,i%4===0?7.2:3.5,ink[(i+2)%5],.12);}
    c.restore();
  }
}
function lesser(c,w,h,rank,t,p,ink){
  const edge=Math.min(w*.12,111),count=rank==='N'?3:rank==='R'?4:6;
  for(const side of [0,1]){
    c.save();if(side){c.translate(w,0);c.scale(-1,1);}
    for(let i=0;i<count;i++){
      const x=edge*(.09+.1*i),y=h*(.18+i*.12)+Math.sin(t*2+i)*9;
      c.strokeStyle=ink[i%ink.length]+'a0';c.lineWidth=1.25;
      if(rank==='R'){c.beginPath();c.ellipse(x,y,edge*(.38+p*.44),18+i*2,-.32,-1.28,1.45);c.stroke();}
      else if(rank==='SR'){c.beginPath();c.moveTo(x,y-13);c.lineTo(x+9,y);c.lineTo(x,y+13);c.lineTo(x-9,y);c.closePath();c.stroke();}
      else gem(c,x,y,3+i,ink[0],.09);
    }c.restore();
  }
}
export function pageLight(surface,rank,ink){
  const room=surface.closest('main.notez-idle-page');if(!room)return null;
  const portal=document.createElement('div');portal.className='nb-studio-air';portal.dataset.rarity=rank;portal.setAttribute('aria-hidden','true');
  const cv=document.createElement('canvas');portal.append(cv);room.prepend(portal);
  // The layer is painted directly above the page wallpaper, below the whole panel stacking context.
  // No screen blending, overlay canvas, or text masks; the mesh and card colors aren't modified.
  const c=cv.getContext('2d',{alpha:true});let w=0,h=0;
  function resize(){const r=portal.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);const dpi=Math.min(1,1152/w,900/h);cv.width=Math.max(1,Math.round(w*dpi));cv.height=Math.max(1,Math.round(h*dpi));c?.setTransform(cv.width/w,0,0,cv.height/h,0,0);}
  resize();const ro=new ResizeObserver(resize);ro.observe(portal);
  return {draw(t,release,fade=1){if(!c||!portal.isConnected)return;
    const p=clamp(t/.34),high=rank==='SSR'||rank==='UR',spread=Math.min(w*(high?.61:.45),h*(high?.69:.63));portal.style.opacity=String((.26+.74*p)*fade);c.clearRect(0,0,w,h);
    edgeBloom(c,w,h,ink[0],-.04,.31,spread,high?.67:.47);
    edgeBloom(c,w,h,ink[rank==='UR'?2:0],1.03,.61,spread*1.03,high?.54:.41);
    if(rank==='SSR')gold(c,w,h,t,p,release);else if(rank==='UR')prism(c,w,h,t,p,release);else lesser(c,w,h,rank,t,p,ink);
  },remove(){ro.disconnect();portal.remove();}};
}
