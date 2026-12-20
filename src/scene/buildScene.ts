/**
 * Builds the full terrace scene as one SVG string (viewBox units: 0-1600 wide, sky 120-600, terrace below).
 * Animated layers (sky colours, sun, moon, clouds, windows, beacons, sky effects, the watering can)
 * have ids that runtime.ts updates every frame without rebuilding the scene.
 */
import type { PlantDef } from '../data/plants';
import { clamp } from '../game/rules';
import { mix } from './color';
import { drawPlant } from './plantArt';
import { potRW, potSVG } from './potArt';
import { BEACONS, CLOUDS, FAR, NEAR, STARS, VB, moonPath, nightness, skyAt, winsSVG } from './sky';

export interface SceneInput {
  hour: number;
  plant: PlantDef | null;
  /** growth fraction 0..1 */
  f: number;
  health: number;
  pot: string;
  /** soil moisture 0..1 */
  moist: number;
  moonPhase: number;
}

/** Watering can poses: resting off to the side (hidden) and tipped over the pot. */
export const REST={x:1170,y:720,a:10},POUR={x:1008,y:700,a:-31};
export function canT(u:number){const x=REST.x+(POUR.x-REST.x)*u,y=REST.y+(POUR.y-REST.y)*u-Math.sin(u*Math.PI)*30,a=REST.a+(POUR.a-REST.a)*u;return`translate(${x} ${y}) rotate(${a})`}
export function tipAt(u:number){const x=REST.x+(POUR.x-REST.x)*u,y=REST.y+(POUR.y-REST.y)*u-Math.sin(u*Math.PI)*30,a=(REST.a+(POUR.a-REST.a)*u)*Math.PI/180,lx=-156,ly=-70;return{x:x+lx*Math.cos(a)-ly*Math.sin(a),y:y+lx*Math.sin(a)+ly*Math.cos(a)}}

export function buildScene(inp:SceneInput):string{
  const h=inp.hour,n=nightness(h),[top,bot]=skyAt(h),p=inp.plant,f=inp.f,m=inp.moist;
  const day=1-n;
  const ts=(h-6)/12.5,sunX=VB.x+VB.w*.12+VB.w*.76*clamp(ts,0,1);
  const wallL=mix('#e6d6bd','#3a3f5c',n*.85),wallD=mix('#c9b597','#262a44',n*.85),cope=mix('#f1e6d3','#4a5072',n*.85);
  const floorA=mix('#c9a78a','#2e3150',n*.85),floorB=mix('#a8876b','#23253f',n*.85);
  const soil=mix('#a88560','#2e1c12',m),soilN=mix(soil,'#120c10',n*.5);
  const bldFar=mix(mix(bot,'#5b6b8a',.5),'#0b1028',n*.85),bldNear=mix('#6d7a92','#0a0e22',n*.9);
  const X0=-1900,XW=5400,mp=inp.moonPhase;
  let o=`<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop id="sk0" offset="0" stop-color="${top}"/><stop id="sk1" offset="1" stop-color="${bot}"/></linearGradient>
  <radialGradient id="sunG"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ffe08a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
  <radialGradient id="moonG"><stop offset="0" stop-color="#e9efff" stop-opacity=".5"/><stop offset="1" stop-color="#e9efff" stop-opacity="0"/></radialGradient>
  <radialGradient id="redG"><stop offset="0" stop-color="#ff4a3a" stop-opacity=".9"/><stop offset="1" stop-color="#ff2a1a" stop-opacity="0"/></radialGradient>
  <linearGradient id="street" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d4a" stop-opacity="0"/><stop offset="1" stop-color="#ffb060" stop-opacity=".55"/></linearGradient>
  <linearGradient id="trail" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
  <radialGradient id="lampG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd59a" stop-opacity=".5"/><stop offset=".35" stop-color="#ffb35c" stop-opacity=".18"/><stop offset=".7" stop-color="#ff9a3c" stop-opacity=".05"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
  <radialGradient id="bulb"><stop offset="0" stop-color="#fff3c4"/><stop offset=".3" stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wallL}"/><stop offset="1" stop-color="${wallD}"/></linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${floorB}"/><stop offset="1" stop-color="${floorA}"/></linearGradient>
  <linearGradient id="pot" x1="0" x2="1"><stop offset="0" stop-color="${mix('#9c4526','#2a1420',n*.6)}"/><stop offset=".3" stop-color="${mix('#d77a4b','#5a3030',n*.6)}"/><stop offset=".55" stop-color="${mix('#c8643b','#4a2628',n*.6)}"/><stop offset="1" stop-color="${mix('#7e3519','#1e0e18',n*.6)}"/></linearGradient>
  <linearGradient id="rim" x1="0" x2="1"><stop offset="0" stop-color="${mix('#b45a33','#3a1e24',n*.6)}"/><stop offset=".35" stop-color="${mix('#e8925f','#6a3a36',n*.6)}"/><stop offset="1" stop-color="${mix('#8f3f1f','#24121a',n*.6)}"/></linearGradient>
  <linearGradient id="zinc" x1="0" x2="1"><stop offset="0" stop-color="${mix('#7e8b95','#2a3048',n*.6)}"/><stop offset=".28" stop-color="${mix('#e4eaee','#8a94b8',n*.6)}"/><stop offset=".5" stop-color="${mix('#b3bec6','#4c5578',n*.6)}"/><stop offset="1" stop-color="${mix('#5f6a73','#1c2036',n*.6)}"/></linearGradient>
  <radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <clipPath id="mclip"><path d="${moonPath(mp,30)}"/></clipPath>
  </defs>
  <rect x="${X0}" y="-10" width="${XW}" height="1260" fill="url(#sky)"/>
  <g id="stars" opacity="${n}">${STARS.map(s=>`<circle${s.tw?' class="tw"':''} cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(2)}" fill="${s.c}"${s.tw?` style="animation-delay:${-s.d}s"`:''}/>`).join('')}</g>
  <g id="moon"><circle r="110" fill="url(#moonG)" id="moonGlow"/><circle r="30" fill="#8d96b8" opacity=".14"/><g clip-path="url(#mclip)"><circle r="30" fill="#eef1ff"/><circle cx="-9" cy="-6" r="6" fill="#cfd5ea"/><circle cx="10" cy="9" r="4.5" fill="#d6dbee"/><circle cx="4" cy="-14" r="3" fill="#d6dbee"/><circle cx="-13" cy="12" r="3.5" fill="#d9deef"/></g></g>
  <g id="sun"><circle r="140" fill="url(#sunG)"/><circle r="38" id="sunDisk" fill="#fff4cf"/></g>
  <g id="skyfx"></g>
  <g id="clouds">${CLOUDS.map(c=>`<g transform="translate(${c.x.toFixed(1)} ${c.y}) scale(${c.s})">${c.svg}</g>`).join('')}</g>
  <rect x="${X0}" y="430" width="${XW}" height="200" fill="${mix(bot,'#ffffff',.15)}" opacity="${.25*day}"/>`;
  FAR.forEach(b=>{o+=`<rect x="${b.x}" y="${b.top}" width="${b.w}" height="${b.h*.7+60}" fill="${bldFar}"/>`});
  NEAR.forEach(b=>{o+=`<rect x="${b.x}" y="${b.top}" width="${b.w}" height="${b.h+20}" fill="${bldNear}"/><rect x="${b.x+b.w*.72}" y="${b.top}" width="${b.w*.28}" height="${b.h+20}" fill="#000" opacity=".14"/><rect x="${b.x}" y="${b.top}" width="${b.w}" height="3" fill="#fff" opacity="${.18*day}"/>`;
    if(day>.5)o+=`<g fill="#fff" opacity=".13">${b.wins.filter((_,i)=>i%2===0).map(w=>`<rect x="${w.x}" y="${w.y}" width="8" height="10"/>`).join('')}</g>`});
  BEACONS.forEach(b=>{o+=`<path d="M${b.x} ${b.y+26}V${b.y}" stroke="${bldNear}" stroke-width="2.5"/>`});
  o+=`<g id="wins">${winsSVG(h)}</g><g id="beacons">${BEACONS.map(b=>`<g transform="translate(${b.x} ${b.y})"><circle r="16" fill="url(#redG)"/><circle r="2.8" fill="#ff5a48"/></g>`).join('')}</g>
  <rect x="${X0}" y="540" width="${XW}" height="72" fill="url(#street)" opacity="${n*.55}"/>
  <g id="birds"></g>`;
  /* parapet wall */
  o+=`<rect x="${X0}" y="612" width="${XW}" height="170" fill="url(#wall)"/>
  <rect x="${X0}" y="598" width="${XW}" height="20" fill="${cope}"/><rect x="${X0}" y="618" width="${XW}" height="6" fill="#000" opacity=".12"/>
  ${[-1500,-900,-300,120,520,1080,1480,1880,2400,3000].map(x=>`<rect x="${x}" y="624" width="2" height="158" fill="#000" opacity=".06"/>`).join('')}
  <rect x="${X0}" y="776" width="${XW}" height="8" fill="#000" opacity=".18"/>`;
  /* floor */
  o+=`<rect x="${X0}" y="782" width="${XW}" height="470" fill="url(#floor)"/>`;
  [812,850,900,965,1045,1145].forEach(y=>{o+=`<path d="M${X0} ${y}H${X0+XW}" stroke="#000" stroke-opacity=".1" stroke-width="2"/>`});
  for(let x=-3200;x<=4800;x+=150){const bx=800+(x-800)*1.9,ex=800+(x-800)*.38;o+=`<path d="M${ex} 784L${bx} 1250" stroke="#000" stroke-opacity=".08" stroke-width="2"/>`}
  /* string lights on the coping */
  o+=`<rect x="${X0}" y="590" width="${XW}" height="660" fill="#0a1030" opacity="${n*.25}"/>`;
  /* pot shadow + saucer + pot */
  o+=`<ellipse cx="${800+(ts>0&&ts<1?(800-sunX)*.06:0)}" cy="968" rx="170" ry="26" fill="url(#shadow)"/>
  <g transform="translate(800 804)">${potSVG(inp.pot,n,'P')}</g>
  <ellipse id="soil" cx="800" cy="804" rx="${potRW(inp.pot)-12}" ry="11" fill="${soilN}"/>
  <ellipse cx="770" cy="802" rx="40" ry="3" fill="#fff" opacity="${m>.75?.16:0}"/>`;
  o+=`<g id="plant" transform="translate(800 804) scale(1.85)"${n>.4?` opacity="${1-n*.12}"`:''}>${p?drawPlant(p,f,inp.health):''}</g>`;
  o+=`<path id="stream" d="" stroke="#a9dcff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0" stroke-dasharray="18 7"/><path id="stream2" d="" stroke="#fff" stroke-width="2" fill="none" opacity="0" stroke-dasharray="10 15"/><g id="splash"></g>`;
  o+=`<g id="can" transform="${canT(0)}" opacity="0">
    <ellipse cx="0" cy="58" rx="74" ry="11" fill="url(#shadow)" id="canSh"/>
    <path d="M-46 22L-142 -64L-150 -58L-56 34Z" fill="url(#zinc)"/>
    <g transform="translate(-150 -66) rotate(-42)"><ellipse cx="0" cy="0" rx="9" ry="16" fill="${mix('#9aa7b0','#3a4060',n*.6)}"/><ellipse cx="-2" cy="0" rx="5" ry="12" fill="${mix('#5f6a73','#22263c',n*.6)}"/></g>
    <path d="M-30 -48Q12 -122 54 -48" stroke="url(#zinc)" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="M52 -30Q92 -26 88 10Q86 36 52 40" stroke="url(#zinc)" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M-58 -46H58L54 52Q0 62 -54 52Z" fill="url(#zinc)"/>
    <ellipse cx="0" cy="-46" rx="58" ry="11" fill="${mix('#cfd8de','#5a6488',n*.6)}"/><ellipse cx="0" cy="-45" rx="50" ry="8" fill="${mix('#4a545c','#151829',n*.6)}"/>
    <path d="M-57 -10Q0 -2 57 -10M-55 30Q0 38 55 30" stroke="#000" stroke-opacity=".14" stroke-width="3" fill="none"/>
    <rect x="-40" y="-36" width="9" height="80" rx="4.5" fill="#fff" opacity=".28"/>
  </g>`;
  return o;
}

