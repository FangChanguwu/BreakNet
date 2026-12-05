// Local model units, independent of rank and frame rate. The mechanism and its outer casing
// have separate motion: a latch takes tension, releases, and the casing rings down.
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
const mix=(a,b,x)=>a+(b-a)*x;
const weights={low:{hold:.23,hit:.50,weight:.73,turns:1.06},mid:{hold:.29,hit:.53,weight:.94,turns:1.26},high:{hold:.36,hit:.58,weight:1.14,turns:1.48}};
// These values are actual joint positions, not just easing applied to the carrier.
// A negative stroke takes up the latch; >1 is mechanical travel past the open detent.
// The impulse has zero starting velocity, peaks one third into its release, then rings down.
export function latch(t,tier='mid'){
  const {hold,hit,weight:k,turns}=weights[tier]||weights.mid,preload=.10*k,overtravel=.19*k;
  if(t<=0)return 0;if(t>=1)return 1;if(t<=hold)return -preload*smooth(t/hold);
  if(t<hit){const u=(t-hold)/(hit-hold);return mix(-preload,1+overtravel,1-(1-u)**3*(1+3*u));}
  const s=(t-hit)/(1-hit);return 1+overtravel*(1-s*s)**2*Math.exp(-3.8*s*s)*Math.cos(s*Math.PI*2*turns);
}
export function openingPose(time,tier='mid'){
  const t=clamp(time),{hold,hit,weight:k,turns}=weights[tier]||weights.mid;
  const pressure={y:-.135*k,pitch:.096*k,roll:-.064*k,squash:.039*k};
  const strike={y:.195*k,pitch:-.123*k,roll:.084*k,squash:-.043*k};
  const rest={y:-.092,pitch:-.021,roll:.016,squash:0};
  if(t<=hold){const u=smooth(t/hold);return {phase:'charge',hinge:latch(t,tier),y:pressure.y*u,pitch:pressure.pitch*u,roll:pressure.roll*u,squash:pressure.squash*u,shrink:1};}
  if(t<hit){const u=clamp((t-hold)/(hit-hold)),p=1-(1-u)**3*(1+3*u);return {phase:'release',hinge:latch(t,tier),y:mix(pressure.y,strike.y,p),pitch:mix(pressure.pitch,strike.pitch,p),roll:mix(pressure.roll,strike.roll,p),squash:mix(pressure.squash,strike.squash,p),shrink:mix(1,.975,p)};}
  const s=clamp((t-hit)/(1-hit)),env=(1-s)**2*Math.exp(-2.6*s)*Math.cos(s*Math.PI*2*turns);
  return {phase:'settle',hinge:latch(t,tier),y:rest.y+(strike.y-rest.y)*env,pitch:rest.pitch+(strike.pitch-rest.pitch)*env,roll:rest.roll+(strike.roll-rest.roll)*env,squash:strike.squash*env,shrink:mix(.975,.943,smooth(s))};
}
export function paperFrame(t,tier){const p=openingPose(t,tier);return `translateY(${-p.y*28}%) rotate(${p.roll*65+p.pitch*9}deg) scale(${p.shrink*(1+p.squash*.42)},${p.shrink*(1-p.squash)})`;}
