import { potById } from '../data/pots';
import type { PlantDef } from '../data/plants';
import { mix } from './color';
import { drawPlant } from './plantArt';

let gidN=0;
/** Pot drawn with origin at the soil centre; n = night factor 0..1 darkens it; g = unique gradient id prefix. */
export function potSVG(id:string,n:number,g:string):string{
  const Q=potById(id),d=(c:string)=>mix(c,'#141020',n*.6),c=Q.c;
  let o=`<defs><linearGradient id="${g}b" x1="0" x2="1"><stop offset="0" stop-color="${d(c[0])}"/><stop offset=".3" stop-color="${d(c[1])}"/><stop offset=".55" stop-color="${d(c[2])}"/><stop offset="1" stop-color="${d(c[3])}"/></linearGradient></defs>`;
  if(Q.shape==='taper')o+=`<ellipse cx="0" cy="154" rx="118" ry="14" fill="${d(Q.sau!)}"/><path d="M-118 146Q0 168 118 146L112 156Q0 176 -112 156Z" fill="#000" opacity=".2"/>
    <path d="M-112 24L-84 148Q0 162 84 148L112 24Z" fill="url(#${g}b)"/><path d="M-100 66Q0 80 100 66" stroke="#000" stroke-opacity=".08" stroke-width="3" fill="none"/><path d="M-92 101Q0 114 92 101" stroke="#fff" stroke-opacity=".06" stroke-width="3" fill="none"/>
    <path d="M-124 -4H124Q130 -4 129 4L122 30Q0 42 -122 30L-129 4Q-130 -4 -124 -4Z" fill="url(#${g}b)"/><path d="M-128 2H128L127 8Q0 16 -127 8Z" fill="#fff" opacity=".12"/><ellipse cx="0" cy="-2" rx="124" ry="14" fill="${d(Q.top)}"/>`;
  else if(Q.shape==='glaze')o+=`<ellipse cx="0" cy="150" rx="78" ry="9" fill="${d(Q.foot!)}"/><path d="M-118 -2Q-117 84 -86 146Q0 160 86 146Q117 84 118 -2Z" fill="url(#${g}b)"/>
    ${Q.pattern?`<path d="M-114 46Q-95 34 -76 46T-38 46T0 46T38 46T76 46T114 46" stroke="${d('#e8eefc')}" stroke-width="3.5" fill="none" opacity=".9"/><g fill="${d('#e8eefc')}" opacity=".85">${[-80,-48,-16,16,48,80].map(x=>`<circle cx="${x}" cy="82" r="5"/><circle cx="${x+16}" cy="104" r="2.5"/>`).join('')}</g><path d="M-100 124Q0 138 100 124" stroke="${d('#e8eefc')}" stroke-width="2.5" fill="none" opacity=".7"/>`:''}
    <path d="M-96 16Q-98 80 -76 132" stroke="#fff" stroke-opacity=".5" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-78 20Q-80 50 -72 72" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-2" rx="118" ry="13" fill="${d(Q.top)}"/>`;
  else if(Q.shape==='cyl')o+=`<rect x="-96" y="146" width="20" height="10" rx="2" fill="${d('#4a4c4f')}"/><rect x="76" y="146" width="20" height="10" rx="2" fill="${d('#4a4c4f')}"/><path d="M-110 -2V142Q-110 150 -100 150H100Q110 150 110 142V-2Z" fill="url(#${g}b)"/>
    <g fill="#000" opacity=".12">${[[-70,40],[-30,90],[20,60],[60,120],[-80,118],[84,30],[0,130],[40,20]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</g><path d="M-110 6Q0 22 110 6" stroke="#000" stroke-opacity=".12" stroke-width="3" fill="none"/>
    <ellipse cx="0" cy="-2" rx="110" ry="12" fill="${d(Q.top)}"/>`;
  else o+=`<rect x="-54" y="146" width="108" height="12" rx="4" fill="${d(Q.foot!)}"/><path d="M-94 12C-162 40 -152 130 -70 150H70C152 130 162 40 94 12Z" fill="url(#${g}b)"/>
    <path d="M-132 60Q0 84 132 60M-128 110Q0 132 128 110" stroke="${d('#6e4a10')}" stroke-opacity=".5" stroke-width="3" fill="none"/><path d="M-130 66Q0 90 130 66" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/>
    <ellipse cx="-74" cy="70" rx="12" ry="34" fill="#fff" opacity=".35" transform="rotate(14 -74 70)"/>
    <path d="M-104 -4H104L98 16Q0 24 -98 16Z" fill="url(#${g}b)"/><ellipse cx="0" cy="-2" rx="104" ry="12" fill="${d(Q.top)}"/>`;
  return o;
}
export const potRW=(id:string)=>potById(id).rw;
/** Small pot-only thumbnail (used in pot pickers). */
export const potOnly=(id:string)=>`<svg viewBox="-140 -24 280 190" aria-hidden="true">${potSVG(id,0,'q'+(++gidN))}<ellipse cx="0" cy="0" rx="${potRW(id)-12}" ry="11" fill="#4a3020"/></svg>`;
/** Plant-in-pot thumbnail. With cls set, the viewBox hugs the plant's current height. */
export const miniPot=(p:PlantDef,pot?:string,f=1,hp=90,cls='')=>{pot=pot||'terra';const tp=cls?-(55+f*205):-255;return`<svg${cls?` class="${cls}"`:''} viewBox="${cls?-95:-110} ${tp} ${cls?190:220} ${cls?100-tp:350}" aria-hidden="true"><g transform="scale(.54)">${potSVG(pot,0,'m'+(++gidN))}<ellipse cx="0" cy="0" rx="${potRW(pot)-12}" ry="11" fill="#4a3020"/></g>${drawPlant(p,f,hp)}</svg>`};

