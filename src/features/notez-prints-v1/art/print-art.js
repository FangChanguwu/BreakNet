// The print belongs to a physical copy. No rarity, gameplay effect or song is consulted here.
const names={press:'浮雕压纹',ink:'珠光专墨',foil:'金属烫印',prism:'镭射分光',depth:'透镜叠层'};
const levels=['','Ⅰ','Ⅱ','Ⅲ'],order=Object.keys(names);
export const craftName=id=>Object.hasOwn(names,id)?names[id]:'';
export const hasArtPrint=card=>!!card?.artPrint&&card.artPrint.v===1&&Array.isArray(card.artPrint.fx);
function catalog(card){if(!hasArtPrint(card))return [];const grades=new Map();for(const item of card.artPrint.fx){if(Object.hasOwn(names,item?.id)&&Number.isInteger(item.grade)&&item.grade>=1&&item.grade<=3)grades.set(item.id,Math.max(grades.get(item.id)||0,item.grade));}return order.filter(k=>grades.has(k)).map(k=>({id:k,grade:grades.get(k)}));}
export const printNames=card=>card?.rarity?catalog(card).map(x=>names[x.id]+' '+levels[x.grade]):[];
function pattern(input){let x=5381;for(const ch of String(input))x=(((x<<5)+x)^ch.charCodeAt(0))>>>0;return x;}
const css=new URL('./print-art.css',import.meta.url).href;
export function ensurePrintCSS(){if(typeof document==='undefined'||document.querySelector('link[data-notez-physical-print]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href=css;link.dataset.notezPhysicalPrint='';document.head.append(link);}
const token=n=>Number(n.toFixed(2));
function torus(cx,cy,rx,ry,period,ripples,phase,steps=120){let d='';for(let i=0;i<=steps;i++){const a=Math.PI*2*i/steps,q=1+ripples*Math.cos(period*a+phase);d+=(i?'L':'M')+token(cx+rx*q*Math.cos(a))+' '+token(cy+ry*q*Math.sin(a));}return d+'Z';}
function components(h,item,seed){const g=item.grade,v=seed%3,f=seed%19,angle=seed%2?-1:1,pt=(d,more={})=>h('path',{d,...more}),svg=(cls,content,box='0 0 100 140')=>h('svg',{class:cls,viewBox:box,preserveAspectRatio:'none',focusable:'false','aria-hidden':'true'},content);
  if(item.id==='press'){
    // Matched bright/shadow offsets behave like an actual punched die. Nested spindle curves
    // run along the stock; the raised seal sits on the jacket lip, not across the subject.
    const seal=[];for(let i=0;i<g+2;i++)seal.push(torus(0,0,5.5+i*.68,5.0+i*.63,5+v,.105+.014*i,f*.13+i*.49,76));
    let ribbons='';for(let j=0;j<g+1;j++){const o=j*.92;ribbons+=`M ${5.8+o},39 Q ${3+o},59 ${5.1+o},75 T ${11+o},104 Q ${15+o},109 ${22+o},108 M${91.5-o},22 Q${96-o},35 ${93-o},50 T${95-o},67 `;}
    if(g>=2)ribbons+=`M11 102 Q22 110 31 104 T48 105 M59 106 Q72 100 81 108 T94 106`;
    if(g===3)ribbons+=`M7.4 35 Q19 30 24 22 T39 14 M67 17 Q77 13 88 21 M75 101 Q84 103 92 91`;
    const impression=()=>[pt(ribbons),h('g',{transform:`translate(${v===0?84:16},99) rotate(${angle*(f+8)})`},[...seal.map(d=>pt(d)),pt('M-3.9 0Q-.9-.8 0-4.2Q.9-.8 3.9 0Q.85.8 0 4.2Q-.85.8-3.9 0Z')])];
    return [svg('np-die',[h('g',{class:'np-recess',transform:'translate(.48,.57)'},impression()),h('g',{class:'np-raised'},impression())])];
  }
  if(item.id==='ink'){
    // Isolated screen-printed shell shapes and halftone eddies; light travels across the spot plate.
    const jaw=g===1?'M0 75C8 84 15 91 34 94Q18 98 0 93Z M98 5Q92 13 88 27Q99 19 100 14Z':g===2?'M0 64C6 77 16 90 41 91C33 97 15 96 0 88Z M100 7C91 13 86 22 85 38Q94 25 100 22Z':'M0 47C2 65 13 84 37 87Q48 89 52 84Q46 97 26 94Q9 91 0 81Z M100 3C88 9 82 19 80 43Q90 26 100 23Z';
    const stipple=[];for(let j=0;j<(g+1)*5;j++){const t=j/((g+1)*5),x=4+30*t,y=79+12*Math.sin(t*1.7)+Math.sin(t*5+f)*1.6;stipple.push(h('circle',{cx:token(x),cy:token(y),r:token(.24+.37*Math.sin(Math.PI*t))}));}
    const shell=['M2 78 Q11 92 29 93','M1 68 Q15 94 37 92 M98 12 Q90 21 87 32','M1 54 Q9 84 35 89 M2 61 Q15 89 38 90 M99 9 Q85 22 83 36 M98 15 Q89 23 86 32'][g-1];
    return [h('span',{class:'np-jacket-window'},[svg('np-ink-screen',[pt(jaw,{class:'np-ink-field'}),h('g',{class:'np-ink-grain'},stipple),pt(shell,{class:'np-shell-contour'})],'0 0 100 100'),h('i',{class:'np-ink-lustre'}),h('i',{class:'np-ink-lustre np-north'})])];
  }
  if(item.id==='foil'){
    // A foil die has positive AND negative space: solid medallion, punched holes and a true
    // stepped edge. Chrome is clipped to these shapes — never screen-blended across a whole image.
    const pieces=['M5 31V19L11 13H19L17.2 15H12.6L7.4 20.2V29Z M95 109V118L88 125H79L81 122.7H87.1L92.6 117.1V111Z'];
    if(g>=2)pieces.push('M8.7 30V21.2L13 17H18.4L17 18.3H14L10.1 22V28.6Z M91.5 109.6V116.4L86 121.6H80.5L82 120.1H85.3L90.1 115.6V111Z M4.7 48H6V79H4.7Z M93.6 61H95V90H93.6Z');
    if(g===3)pieces.push('M8 112.3 13.7 106.6 19.4 112.3 13.7 118Z M8.5 112.3 13.7 115.9 17.1 112.3 13.7 108.8Z M72 16.3 78 14.3 84.2 16.3 78 18.3Z M22 109H44L42 110.3H21Z M56 22H72L70.7 23.3H55Z');
    return [svg('np-metal-die',pieces.map(d=>pt(d,{'fill-rule':'evenodd'}))),h('i',{class:'np-metal-rail'})];
  }
  if(item.id==='prism'){
    const count=2+g,fans=[];for(let j=0;j<count;j++)fans.push(h('i',{class:'np-diffraction-rib',style:{'--n':j,'--a':`${(-35+v*9+j*(6+g))}deg`}}));
    return [h('span',{class:'np-jacket-window'},[h('i',{class:'np-rainbow-plate'}),h('span',{class:'np-diffraction-fan'},fans),...(g===3?[h('i',{class:'np-interference-wheel'})]:[])])];
  }
  // A lenticular window reuses the same jacket URL under narrow angled apertures. No need
  // to fetch/decode another bitmap. Even with motion off the optical slice and bevel read.
  const lenses=[],edges=[];for(let k=0;k<g+1;k++){
    const left=k%2===0?7+k*4+v:73-k*3-v,slice=11+g*1.8;
    lenses.push(h('i',{class:'np-lens',style:{'--left':left+'%','--slice':slice+'%','--a':(k%2===0?30+v*3:-21-v*4)+'deg'}}));
    edges.push(pt(`M${left+slice},0L${left-4},100`,{class:'np-glass-cut'}));
    if(g>1)edges.push(pt(`M${left+slice+1.1},0L${left-2.9},100`,{class:'np-glass-refract'}));
  }
  return [h('span',{class:'np-jacket-window np-lens-window'},[...lenses,svg('np-lens-seams',edges,'0 0 100 100')]),h('i',{class:'np-bezel'})];
}
export function printLayers(h,card,src){if(!card?.rarity)return null;const fx=catalog(card);if(!fx.length)return null;const seed=pattern(card.copyId||fx.map(k=>k.id+k.grade).join('|')),tones=[['#f2b9be','#c6f8e3','#b9c8ff'],['#d3baf2','#8debd5','#ffc8a7'],['#a8d9fa','#f3cac7','#a9ead4']][seed%3];
  const jacket=fx.some(k=>k.id==='depth')&&src?`url("${String(src).replace(/["\\\n\r]/g,'')}")`:null;
  return h('span',{class:'np-surface','aria-hidden':'true',style:{'--np-pearl':tones[0],'--np-mint':tones[1],'--np-lilac':tones[2],'--np-phase':(seed%31-15)+'deg',...(jacket?{'--np-jacket':jacket}:{})}},fx.map((p,i)=>h('span',{class:'np-print np-'+p.id,'data-grade':p.grade,'data-process':p.id,key:p.id},components(h,p,(seed+i*2299)>>>0))));
}
