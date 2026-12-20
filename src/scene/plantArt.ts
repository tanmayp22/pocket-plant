/**
 * Procedural SVG plants. Origin (0,0) is the soil surface; plants grow towards negative y.
 * f = growth fraction 0..1, health 0..100 (low health droops and yellows the leaves).
 */
import type { PlantDef } from '../data/plants';
import { stageOf } from '../game/rules';
import { mix } from './color';

const lf=(x:number,y:number,l:number,w:number,a:number,c:string)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0Q${l*.5} ${-w} ${l} 0Q${l*.5} ${w} 0 0Z" fill="${c}"/><path d="M0 0Q${l*.5} ${w} ${l} 0Q${l*.5} ${w*.25} 0 0Z" fill="#000" opacity=".16"/><path d="M1 0L${l*.85} 0" stroke="#fff" stroke-opacity=".22" stroke-width=".8"/></g>`;
const ht=(x:number,y:number,s:number,a:number,c:string)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C${-s*.15} ${-s*.6} ${s*.55} ${-s*.75} ${s} 0C${s*.55} ${s*.75} ${-s*.15} ${s*.6} 0 0Z" fill="${c}"/><path d="M0 0C${-s*.15} ${s*.6} ${s*.55} ${s*.75} ${s} 0Z" fill="#000" opacity=".15"/><path d="M1 0L${s*.75} 0" stroke="#fff" stroke-opacity=".22" stroke-width=".8"/></g>`;
const stem=(h:number,w:number,c='#5b7a3a',bend=-5)=>`<path d="M0 0Q${bend} ${-h/2} 0 ${-h}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
function flower(x:number,y:number,r:number,petal:string,center:string,n=12){let o='';for(let i=0;i<n;i++){const a=i*360/n;o+=`<ellipse cx="${x}" cy="${y-r}" rx="${r*.38}" ry="${r*.75}" fill="${petal}" transform="rotate(${a} ${x} ${y})"/>`}return o+`<circle cx="${x}" cy="${y}" r="${r*.62}" fill="${center}"/><circle cx="${x-r*.18}" cy="${y-r*.2}" r="${r*.25}" fill="#fff" opacity=".15"/>`}

export function drawPlant(p:PlantDef,f:number,health:number):string{
  const s=stageOf(f),dr=health<45?(45-health)/45:0,c=health<35?'#9aa84a':p.leaf,c2=health<35?'#b5b25a':'#7cc35a';
  if(f<0.06)return `<ellipse cx="0" cy="-2" rx="10" ry="4" fill="#4a3020"/><ellipse cx="2" cy="-5" rx="4" ry="3" fill="#d8b075"/>`;
  if(s===0){const h=6+f*60;return stem(h,2.5,'#6b8f3a',2)+lf(0,-h,10+f*30,5,-35+dr*50,c2)+lf(0,-h,10+f*30,5,-145-dr*50,c2)}
  let o='';
  if(p.id==='tulsi'){
    const H=20+f*140;o+=stem(H,2+f*3);
    const n=2+Math.round(f*6);
    for(let i=0;i<n;i++){const y=-H*(i+1)/(n+.4),l=12+f*16*(1-i/(n*1.5));o+=lf(0,y,l,l*.42,-28+dr*55,i%2?c:c2)+lf(0,y,l,l*.42,-152-dr*55,i%2?c2:c)}
    o+=lf(0,-H,10,4,-60,c2)+lf(0,-H,10,4,-120,c2);
    if(s>=4){const k=s===5?3:1;for(let j=0;j<k;j++){const x=(j-(k-1)/2)*16,y0=-H+(j===1?-4:6);for(let t=0;t<6;t++)o+=`<circle cx="${x}" cy="${y0-8-t*6}" r="${3-t*.25}" fill="#8b4fa8"/>`}}
  }else if(p.id==='money'){
    const k=1+Math.round(f*4);
    for(let i=0;i<k;i++){const dir=i%2?1:-1,L=30+f*110*(1-i*.12),ex=dir*(30+L*.55),ey=-L*.75+f*f*L*1.1;
      o+=`<path d="M0 0Q${dir*L*.15} ${-L*.9} ${ex} ${ey}" stroke="#5b7a3a" stroke-width="2.5" fill="none"/>`;
      const m=2+Math.round(f*5);
      for(let j=1;j<=m;j++){const t=j/(m+.3),x=2*(1-t)*t*dir*L*.15+t*t*ex,y=2*(1-t)*t*(-L*.9)+t*t*ey;o+=ht(x,y,12+f*9,(dir>0?-20:-160)+(j%2?-30:30)+dr*40*dir,j%3===0?'#a8c94a':c)}}
  }else if(p.id==='marigold'){
    const H=18+f*100;o+=stem(H,2+f*3,'#4f7a35');
    if(f>.35)o+=`<path d="M0 ${-H*.45}Q-20 ${-H*.6} -28 ${-H*.82}" stroke="#4f7a35" stroke-width="2.5" fill="none"/><path d="M0 ${-H*.4}Q20 ${-H*.55} 30 ${-H*.78}" stroke="#4f7a35" stroke-width="2.5" fill="none"/>`;
    const n=3+Math.round(f*6);
    for(let i=0;i<n;i++){const y=-H*(i+.5)/n,l=10+f*12;o+=lf(0,y,l,3.5,-35+dr*50,c)+lf(0,y,l,3.5,-145-dr*50,c)}
    const tips=f>.35?[[0,-H],[-28,-H*.82],[30,-H*.78]]:[[0,-H]];
    tips.forEach(([x,y],i)=>{if(s===4)o+=`<circle cx="${x}" cy="${y-4}" r="6" fill="#6fa83c"/><circle cx="${x}" cy="${y-6}" r="3" fill="#f6a623"/>`;else if(s===5)o+=flower(x,y-8,11+(i?0:3),i%2?'#ffc21a':'#f78a1e',i%2?'#f2a20c':'#d9650e',14)});
  }else if(p.id==='cactus'){
    const h=16+f*100,w=22+f*16,g=health<35?'#8aa055':'#4f9a5a';
    o+=`<rect x="${-w/2}" y="${-h}" width="${w}" height="${h+2}" rx="${w/2}" fill="${g}"/><rect x="${w*.05}" y="${-h}" width="${w*.45}" height="${h+2}" rx="${w*.22}" fill="#000" opacity=".15"/><rect x="${-w/2+3}" y="${-h+4}" width="${w*.22}" height="${h-6}" rx="${w*.11}" fill="#fff" opacity=".14"/>`;
    o+=`<path d="M${-w/6} ${-h+6}V-2M${w/6} ${-h+6}V-2" stroke="rgba(0,0,0,.18)" stroke-width="2"/>`;
    if(f>.45){const ah=16+f*34;o+=`<path d="M${-w/2+2} ${-h*.42}H${-w/2-12}V${-h*.42-ah}" stroke="${g}" stroke-width="${w*.55}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      if(f>.7)o+=`<path d="M${w/2-2} ${-h*.6}H${w/2+12}V${-h*.6-ah*.7}" stroke="${mix(g,'#000000',.15)}" stroke-width="${w*.5}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`}
    for(let y=-h+10;y<-6;y+=12)for(const x of[-w/3,0,w/3])o+=`<circle cx="${x}" cy="${y+(x?5:0)}" r="1.4" fill="#f4f1d6"/>`;
    if(s===4)o+=`<ellipse cx="0" cy="${-h-3}" rx="5" ry="7" fill="#e86a9a"/>`;
    if(s===5)o+=flower(0,-h-8,13,'#f37aa6','#ffe082',10);
  }else if(p.id==='sunflower'){
    const H=24+f*180;o+=stem(H,3+f*4,'#5f8a32',-8);
    const n=1+Math.round(f*4);
    for(let i=0;i<n;i++){const y=-H*(i+.6)/(n+1),sz=20+f*18-i*3,r=i%2;o+=ht(0,y,sz,r?(-20+dr*55):(-160-dr*55),c)}
    if(s<4)o+=lf(0,-H,12,6,-55,c2)+lf(0,-H,12,6,-125,c2);
    if(s===4)o+=`<circle cx="0" cy="${-H-6}" r="11" fill="#5e8f33"/><path d="M-9 ${-H-10}L0 ${-H-20}L9 ${-H-10}" fill="#ffc531"/>`;
    if(s===5)o+=`<g transform="rotate(${-8+dr*30} 0 ${-H})">${flower(0,-H-14,20,'#ffc531','#6b3f1d',18)}${[[-5,-4],[4,-6],[0,3],[-6,5],[6,4],[1,-11]].map(([x,y])=>`<circle cx="${x}" cy="${-H-14+y}" r="1.6" fill="#3d2410"/>`).join('')}</g>`;
  }else{
    const H=20+f*125;
    if(f>.3)o+=`<path d="M16 2V${-H-8}" stroke="#a77b4f" stroke-width="4" stroke-linecap="round"/><path d="M0 ${-H*.4}L16 ${-H*.42}M0 ${-H*.75}L16 ${-H*.77}" stroke="#d9c48a" stroke-width="1.5"/>`;
    o+=`<path d="M0 0L-3 ${-H*.33}L3 ${-H*.66}L0 ${-H}" stroke="#4f7a35" stroke-width="${2.5+f*3}" fill="none" stroke-linejoin="round"/>`;
    const n=2+Math.round(f*5);
    for(let i=0;i<n;i++){const y=-H*(i+.7)/(n+.5),dir=i%2?1:-1,l=16+f*14;
      o+=`<path d="M0 ${y}l${dir*l} ${-6+dr*18}" stroke="#4f7a35" stroke-width="2"/>`;
      o+=lf(dir*l,y-6+dr*18,9+f*5,4.5,dir>0?(-20+dr*50):(-160-dr*50),c)+lf(dir*l*.5,y-3+dr*9,8+f*3,4,dir>0?(-70+dr*60):(-110-dr*60),c)+lf(dir*l*.5,y-3+dr*9,8+f*3,4,dir>0?(30+dr*30):(150-dr*30),c)}
    if(s>=4){const pts=[[-14,-H*.55],[12,-H*.8],[-10,-H*.9]];pts.forEach(([x,y])=>{o+=s===4?flower(x,y,5,'#ffd23f','#e8a800',6):`<circle cx="${x}" cy="${y+6}" r="7.5" fill="#e23b2e"/><circle cx="${x+7}" cy="${y+12}" r="6.5" fill="#c92c1c"/><circle cx="${x-2}" cy="${y+4}" r="2" fill="#fff" opacity=".6"/><path d="M${x-3} ${y-1}l3 -3l3 3" stroke="#3f7a2b" stroke-width="2" fill="none"/>`})}
  }
  return o;
}
