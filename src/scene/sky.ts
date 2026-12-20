/** The living sky: gradient by hour, stars, moon phase, skyline with lit windows, clouds. */
import { mix } from './color';

/** Sky gradient keyframes: [hour, top colour, horizon colour] */
const KF:[number,string,string][]=[[0,'#040817','#0f1a40'],[4.8,'#060c26','#1d2552'],[5.8,'#25336e','#c77a73'],[6.6,'#4a78c0','#ffbf8c'],[8.5,'#3b8ee0','#b5defc'],[12,'#2d84e0','#c5e8ff'],[16,'#3a88d8','#d3ecff'],[17.4,'#4e72b8','#ffc58a'],[18.4,'#2c3674','#f2785a'],[19.3,'#141c4a','#43316a'],[20.5,'#070d2a','#16204c'],[24,'#040817','#0f1a40']];
export function skyAt(h:number):[string,string]{
  for(let i=0;i<KF.length-1;i++){const[a,t1,b1]=KF[i],[b,t2,b2]=KF[i+1];if(h>=a&&h<=b){const u=(h-a)/(b-a);return[mix(t1,t2,u),mix(b1,b2,u)]}}
  return[KF[0][1],KF[0][2]];
}
/** 0 = full day, 1 = full night, ramps through dawn (5-7) and dusk (17.8-19.8). */
export const nightness=(h:number)=>h<5?1:h<7?1-(h-5)/2:h<17.8?0:h<19.8?(h-17.8)/2:1;
/** Local time as a fractional hour. */
export const clockHour=(d=new Date())=>d.getHours()+d.getMinutes()/60+d.getSeconds()/3600+d.getMilliseconds()/3.6e6;

/* ---------- the living sky ---------- */
/* Seeded random so the skyline, stars and clouds are the same on every visit. */
let seed=7;export const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
export const POLE={x:800,y:-1100};
export interface Star{x:number;y:number;r:number;d:number;tw:boolean;c:string}
export const STARS:Star[]=[];for(let i=0;i<460;i++){const a=(rnd()*176-88)*Math.PI/180,r=Math.sqrt(1100**2+rnd()*(2350**2-1100**2)),big=rnd()<.06;STARS.push({x:POLE.x+r*Math.sin(a),y:POLE.y+r*Math.cos(a),r:big?2+rnd()*.8:.5+rnd()*1.1,d:rnd()*3,tw:big||rnd()<.3,c:rnd()<.15?'#ffe7c4':rnd()<.2?'#d6e4ff':'#fff'})}
export interface Win{x:number;y:number;far:boolean;part:boolean;on:number;off:number;all:boolean;mOn:number;mOff:number;col:string;tv:boolean}
function mkWin(x:number,y:number,far:boolean):Win{return{x,y,far,part:rnd()<.8,on:17.4+rnd()*2.8,off:rnd()<.1?24+rnd()*2.6:20.8+(rnd()**1.3)*3.4,all:rnd()<.045,mOn:rnd()<.25?4.9+rnd()*1.5:0,mOff:6.5+rnd()*1.2,col:rnd()<.62?'#ffcf73':rnd()<.65?'#fff0cf':'#d6e6ff',tv:rnd()<.06}}
export interface Building{x:number;w:number;h:number;far:boolean;wins:Win[];top:number}
export const BLD:Building[]=[];{let x=-1900;while(x<3500){const w=50+rnd()*110,h=60+rnd()*190,far=rnd()<.45,wins:Win[]=[],top=far?560-h*.7:610-h,sx=far?12:18,sy=far?14:20;
  for(let wy=top+12;wy<598;wy+=sy)for(let wx=x+8;wx<x+w-(far?8:12);wx+=sx)if(rnd()<.55)wins.push(mkWin(wx,wy,far));
  BLD.push({x,w,h,far,wins,top});x+=w+rnd()*18}}
export const NEAR=BLD.filter(b=>!b.far);
export const FAR=BLD.filter(b=>b.far);
export const BEACONS=[...NEAR].sort((a,b)=>b.h-a.h).slice(0,7).map((b,i)=>({x:b.x+b.w/2,y:b.top-26,ph:i*.37}));
function cloudShape(){const n=4+Math.floor(rnd()*3),w=80+rnd()*80;let base=`<ellipse cx="0" cy="0" rx="${w}" ry="${14+rnd()*6}"/>`,hi='';
  for(let k=0;k<n;k++){const cx=-w*.7+k*(w*1.4/(n-1))+(rnd()-.5)*14,r=18+rnd()*28*(1-Math.abs(k-(n-1)/2)/n);base+=`<circle cx="${cx}" cy="${-r*.55}" r="${r}"/>`;hi+=`<circle cx="${cx-r*.2}" cy="${-r*.8}" r="${r*.62}"/>`}
  return`${base}<g class="chi" fill="#fff">${hi}</g><ellipse cx="0" cy="7" rx="${w*.92}" ry="9" fill="#2a3050" opacity=".12"/>`}
export interface Cloud{x:number;y:number;s:number;v:number;svg:string}
export const CLOUDS:Cloud[]=Array.from({length:9},()=>({x:-1200+rnd()*3200,y:250+rnd()*190,s:.55+rnd()*.85,v:5+rnd()*8,svg:cloudShape()}));
/** Visible horizontal range of the scene in SVG units (updated on resize). */
export const VB={x:0,w:1600};
/** Fit the scene to the viewport: always show the full sky height and widen sideways on wide screens. */
export function setVB(svg:SVGSVGElement){const a=innerWidth/Math.max(1,innerHeight),w=Math.max(520,1120*a);VB.x=800-w/2;VB.w=w;svg.setAttribute('viewBox',`${VB.x} 120 ${w} 1120`)}

/* moon phase from the real date: 0 new, .5 full */
export const moonPhase=(offsetDays=0)=>((((Date.now()/864e5+offsetDays)-10962.7597)/29.530588853)%1+1)%1;
export function moonPath(p:number,r:number){const k=Math.cos(2*Math.PI*p),rx=Math.abs(k)*r;
  if(p<.5)return`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${p<.25?0:1} 0 ${-r}Z`;
  return`M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${p>.75?1:0} 0 ${-r}Z`}

/* which windows are lit at hour h: dusk on, most off before midnight, a few night owls, early risers */
function lit(w:Win,h:number,n:number){const hh=h<12?h+24:h;
  if(w.all&&n>.35)return true;
  if(w.part&&hh>=w.on&&hh<w.off)return true;
  if(w.mOn&&h>=w.mOn&&h<w.mOff)return true;
  return false}
export function winsSVG(h:number){const n=nightness(h);if(n<.02)return'';let o='',tv='';const op=.35+.65*n;
  for(const b of BLD)for(const w of b.wins){if(!lit(w,h,n))continue;
    const ww=w.far?5:8,wh=w.far?6:10;
    if(w.tv&&!w.far)tv+=`<rect class="tv" x="${w.x}" y="${w.y}" width="${ww}" height="${wh}" fill="#9cc2ff"/>`;
    else o+=`<rect x="${w.x}" y="${w.y}" width="${ww}" height="${wh}" fill="${w.col}" opacity="${w.far?.7:1}"/>`}
  return`<g opacity="${op}">${o}${tv}</g>`}

