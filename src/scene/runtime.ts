/**
 * Imperative animation runtime for the scene SVG: wind-driven clouds, sky colours, sun and moon,
 * twinkling and slowly turning stars, window lights by schedule, TV flicker, rooftop beacons,
 * shooting stars, planes, birds, plant sway and the pour animation.
 * React renders the SVG string; this module animates it in place every frame.
 */
import { trickle } from '../audio/sound';
import { clamp } from '../game/rules';
import { canT, tipAt } from './buildScene';
import { mix } from './color';
import { BEACONS, CLOUDS, POLE, VB, moonPhase, nightness, rnd, skyAt, winsSVG } from './sky';

export interface RuntimeConfig {
  /** Current fractional hour (live clock or a preview value) */
  hour: () => number;
  /** Demo day offset, for the moon phase */
  offset: () => number;
  /** True while a pour is running (pauses idle plant sway) */
  busy: () => boolean;
}

let svg: SVGSVGElement | null = null;
let cfg: RuntimeConfig = { hour: () => 12, offset: () => 0, busy: () => false };
let running = false, raf = 0;
const g = (id: string) => svg!.querySelector('#' + id) as SVGElement;

export function attachRuntime(el: SVGSVGElement, c: RuntimeConfig) {
  svg = el; cfg = c;
  if (!running) { running = true; lastT = performance.now(); raf = requestAnimationFrame(frame); }
}
export function detachRuntime() { running = false; cancelAnimationFrame(raf); svg = null; }
/** Call right after React replaces the SVG content, so windows/sky are in sync immediately. */
export function refreshNow() { if (svg) { updSky(cfg.hour()); lastWins = performance.now(); } }

interface Shoot{t0:number;x:number;y:number;vx:number;vy:number}
interface Plane{t0:number;dir:number;y:number;dur:number}
interface Birds{t0:number;dir:number;y:number;dur:number;k:number}
const FX:{shoot:Shoot|null;plane:Plane|null;birds:Birds|null;nShoot:number;nPlane:number;nBirds:number}={shoot:null,plane:null,birds:null,nShoot:performance.now()+9000,nPlane:performance.now()+6000,nBirds:performance.now()+5000};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastT=performance.now(),lastSky=0,lastWins=0,lastTv=0,swayOn=false;
const gust=(t:number)=>1+.35*Math.sin(t/23)+.2*Math.sin(t/7.1)+.1*Math.sin(t/2.3);
/** Recolour the sky and move sun, moon, stars and clouds for hour h (cheap, runs ~1x per second). */
export function updSky(h:number){
  if(!svg)return;
  const n=nightness(h),[top,bot]=skyAt(h);
  const s0=g('sk0');if(!s0)return;
  s0.setAttribute('stop-color',top);g('sk1').setAttribute('stop-color',bot);
  g('stars').setAttribute('opacity',n.toFixed(3));
  g('stars').setAttribute('transform',`rotate(${(((h+12)%24)-12)*-3.5} ${POLE.x} ${POLE.y})`);
  const L=VB.x+VB.w*.1,W=VB.w*.8;
  const ts=(h-6)/12.5,sun=g('sun');
  if(ts>-.06&&ts<1.06){const y=600-330*Math.sin(Math.PI*clamp(ts,0,1))+(ts<0||ts>1?40:0);sun.setAttribute('transform',`translate(${L+W*ts} ${y})`);sun.setAttribute('opacity','1');
    g('sunDisk').setAttribute('fill',mix('#fff4cf','#ff9a5c',clamp(1-Math.sin(Math.PI*clamp(ts,0,1))*2.2,0,1)))}else sun.setAttribute('opacity','0');
  const mp=moonPhase(cfg.offset()),mt=(((h-mp*24.8)%24)+24)%24,tm=(mt-6)/12.5,moon=g('moon');
  if(tm>-.06&&tm<1.06){moon.setAttribute('transform',`translate(${L+W*tm} ${600-300*Math.sin(Math.PI*clamp(tm,0,1))})`);moon.setAttribute('opacity',(.35+.65*n).toFixed(2));g('moonGlow').setAttribute('opacity',(n*Math.sin(Math.PI*mp)).toFixed(2))}else moon.setAttribute('opacity','0');
  const cf=mix(mix('#ffffff',bot,.3),'#2e3658',n),cl=g('clouds');
  cl.setAttribute('fill',cf);cl.setAttribute('opacity',(.95-n*.45).toFixed(2));cl.style.setProperty('--hi',(.35*(1-n)+.06).toFixed(2));
}
function frame(now:number){
  if(!running)return;
  const dt=Math.min(.1,(now-lastT)/1000);lastT=now;
  const t=now/1000,h=cfg.hour(),n=nightness(h),G=RM?0:gust(t);
  const cl=g('clouds');
  if(cl){
    CLOUDS.forEach((c,i)=>{c.x+=c.v*c.s*G*dt*1.6;if(c.x-200*c.s>VB.x+VB.w+60){c.x=VB.x-260*c.s-rnd()*300;c.y=250+rnd()*190}
      const el=cl.children[i];if(el)el.setAttribute('transform',`translate(${c.x.toFixed(1)} ${c.y}) scale(${c.s})`)});
    if(now-lastSky>1000){lastSky=now;updSky(h)}
    if(now-lastWins>20000){lastWins=now;const w=g('wins');if(w)w.innerHTML=winsSVG(h)}
    if(n>.05&&now-lastTv>140){lastTv=now;svg!.querySelectorAll('#wins .tv').forEach(e=>e.setAttribute('opacity',(.35+Math.random()*.65).toFixed(2)))}
    const bc=g('beacons');if(bc){bc.setAttribute('opacity',(.25+.75*n).toFixed(2));[...bc.children].forEach((e,i)=>e.setAttribute('opacity',((t+BEACONS[i].ph)%1.6)<.55?'1':'.12'))}
    if(!swayOn&&!cfg.busy()&&!RM){const pl=g('plant');if(pl)pl.setAttribute('transform',`translate(800 804) rotate(${(Math.sin(t*1.15)*.9*G+Math.sin(t*2.9)*.25).toFixed(2)}) scale(1.85)`)}
    if(!RM)sky2(now,t,n);
  }
  raf=requestAnimationFrame(frame);
}
function sky2(now:number,t:number,n:number){
  const fx=g('skyfx'),bd=g('birds');if(!fx||!bd)return;
  let o='';
  /* shooting stars on dark nights */
  if(!FX.shoot&&n>.8&&now>FX.nShoot){const x=VB.x+VB.w*(.15+Math.random()*.7);FX.shoot={t0:now,x,y:160+Math.random()*180,vx:(Math.random()<.5?-1:1)*(520+Math.random()*260),vy:170+Math.random()*80}}
  if(FX.shoot){const k=(now-FX.shoot.t0)/900;if(k>=1){FX.shoot=null;FX.nShoot=now+14000+Math.random()*32000}else{const s=FX.shoot,hx=s.x+s.vx*k*.9,hy=s.y+s.vy*k*.9,len=Math.min(1,k*3)*.28,tx=hx-s.vx*len,ty=hy-s.vy*len;
    o+=`<line x1="${tx}" y1="${ty}" x2="${hx}" y2="${hy}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="${Math.sin(Math.PI*k).toFixed(2)}"/><circle cx="${hx}" cy="${hy}" r="2.2" fill="#fff" opacity="${Math.sin(Math.PI*k).toFixed(2)}"/>`}}
  /* a plane crossing: blinking lights at night, a contrail by day */
  if(!FX.plane&&now>FX.nPlane){const dir=Math.random()<.5?1:-1;FX.plane={t0:now,dir,y:200+Math.random()*120,dur:38000+Math.random()*14000}}
  if(FX.plane){const P2=FX.plane,k=(now-P2.t0)/P2.dur;if(k>=1){FX.plane=null;FX.nPlane=now+45000+Math.random()*70000}else{
    const x=P2.dir>0?VB.x-60+(VB.w+120)*k:VB.x+VB.w+60-(VB.w+120)*k,y=P2.y-k*40,el=(now-P2.t0)/1000;
    if(n>.4){const strobe=(el%1.4)<.07||((el-.18)%1.4+1.4)%1.4<.06;
      o+=`<circle cx="${x}" cy="${y}" r="1.8" fill="#ffffff" opacity=".8"/><circle cx="${x-6*P2.dir}" cy="${y+1}" r="${(el%1)<.5?2.2:1.4}" fill="#ff4a3a"/>${strobe?`<circle cx="${x+3*P2.dir}" cy="${y}" r="3.4" fill="#fff"/>`:''}`}
    else{const len=170;o+=`<path d="M${x-len*P2.dir} ${y+len*.12}L${x-14*P2.dir} ${y+1}" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/><g transform="translate(${x} ${y}) scale(${P2.dir} 1)" fill="#6a7690"><path d="M-12 0Q-12 -2 -8 -2H10Q14 -2 14 0Q14 2 10 2H-8Q-12 2 -12 0Z"/><path d="M-2 -1L-8 -9H-5L4 -1ZM-2 1L-8 9H-5L4 1ZM-11 -1L-14 -6H-12L-8 -1Z"/></g>`}}}
  fx.innerHTML=o;
  /* birds by day */
  let b='';
  if(!FX.birds&&n<.45&&now>FX.nBirds){const dir=Math.random()<.5?1:-1;FX.birds={t0:now,dir,y:380+Math.random()*120,dur:26000+Math.random()*10000,k:4+Math.floor(Math.random()*5)}}
  if(FX.birds){const B=FX.birds,k=(now-B.t0)/B.dur;if(k>=1){FX.birds=null;FX.nBirds=now+30000+Math.random()*50000}else{
    const cx=B.dir>0?VB.x-120+(VB.w+240)*k:VB.x+VB.w+120-(VB.w+240)*k;
    for(let i=0;i<B.k;i++){const ox=-B.dir*(i*22+(i%2)*6),oy=(i%2?-1:1)*i*7+Math.sin(t*1.3+i)*4,fl=4.5*Math.sin(t*11+i*1.7);
      b+=`<path d="M${cx+ox-7} ${B.y+oy}Q${cx+ox-3} ${B.y+oy-fl} ${cx+ox} ${B.y+oy}Q${cx+ox+3} ${B.y+oy-fl} ${cx+ox+7} ${B.y+oy}" stroke="#26303f" stroke-width="1.8" fill="none" stroke-linecap="round"/>`}}}
  bd.innerHTML=b;
}
/* ---------- pour animation ---------- */
const ease=(u:number)=>u<.5?2*u*u:1-((-2*u+2)**2)/2;
/** Float the can in, tip it, pour a stream onto the soil (darkening it), float away, then call after(). */
export function pourAnim(m0:number,after:()=>void){
  const can=g('can'),st=g('stream'),st2=g('stream2'),sp=g('splash'),soil=g('soil'),sh=g('canSh');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T=reduce?600:3200,n=nightness(cfg.hour());
  const s0=mix(mix('#a88560','#2e1c12',m0),'#120c10',n*.5),s1=mix('#2e1c12','#120c10',n*.5);
  const t0=performance.now();trickle(true,600);
  function fr(now:number){
    const k=clamp((now-t0)/T,0,1);
    const u=k<.22?ease(k/.22):k<.78?1:1-ease((k-.78)/.22);
    can.setAttribute('transform',canT(u));can.setAttribute('opacity',clamp(u*2.2,0,1).toFixed(2));sh.setAttribute('opacity','0');
    const flow=k>.24&&k<.8;
    if(flow){
      const tp=tipAt(1),g=clamp((k-.24)/.08,0,1),ex=812,ey=806,my=tp.y+(ey-tp.y)*g;
      const d=`M${tp.x} ${tp.y}Q${tp.x-26} ${tp.y+30} ${tp.x+(ex-tp.x)*g} ${my}`;
      st.setAttribute('d',d);st2.setAttribute('d',d);
      st.setAttribute('opacity','.85');st2.setAttribute('opacity','.6');
      st.setAttribute('stroke-dashoffset',String(-now/14));st2.setAttribute('stroke-dashoffset',String(-now/10));
      if(g>=1){let o='';for(let i=0;i<7;i++){const a=Math.random()*Math.PI,r=8+Math.random()*26;o+=`<circle cx="${ex+Math.cos(a)*r}" cy="${ey-Math.sin(a)*r*.6}" r="${1.5+Math.random()*2.5}" fill="#cde9ff" opacity=".85"/>`}sp.innerHTML=o;
        soil.setAttribute('fill',mix(s0,s1,clamp((k-.32)/.4,0,1)))}
    }else{st.setAttribute('opacity','0');st2.setAttribute('opacity','0');sp.innerHTML=''}
    if(k>.8&&k<.82)trickle(false);
    if(k<1)requestAnimationFrame(fr);else{trickle(false);sway();after()}
  }
  requestAnimationFrame(fr);
}
/** A happy wiggle after watering. */
export function sway(){
  const pl=g('plant');if(!pl||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const t0=performance.now();swayOn=true;
  function fr(now:number){const k=(now-t0)/1400;if(k>1){swayOn=false;pl.setAttribute('transform','translate(800 804) scale(1.85)');return}
    pl.setAttribute('transform',`translate(800 804) rotate(${Math.sin(k*Math.PI*4)*3*(1-k)}) scale(${1.85+Math.sin(k*Math.PI)*.05})`);requestAnimationFrame(fr)}
  requestAnimationFrame(fr);
}

