/** Pot styles the user can choose when planting or repotting. */
export interface PotDef {
  id: string;
  name: string;
  shape: 'taper' | 'glaze' | 'cyl' | 'bowl';
  /** Rim half-width in scene units (soil ellipse is rw-12) */
  rw: number;
  /** Body gradient stops: dark edge, highlight, mid, shadow edge */
  c: [string, string, string, string];
  top: string;
  sau?: string;
  foot?: string;
  pattern?: 1;
}

export const POTS: PotDef[] = [
 {id:'terra',name:'Terracotta',shape:'taper',rw:124,c:['#9c4526','#d77a4b','#c8643b','#7e3519'],top:'#d9824f',sau:'#9a4a28'},
 {id:'white',name:'White ceramic',shape:'glaze',rw:118,c:['#a9adb6','#ffffff','#e6e8ec','#9a9ea8'],top:'#f4f5f7',foot:'#8f939c'},
 {id:'indigo',name:'Indigo glaze',shape:'glaze',rw:118,c:['#0f1d45','#3d5fc0','#22388a','#0b1533'],top:'#2c4699',foot:'#0b1533',pattern:1},
 {id:'concrete',name:'Concrete',shape:'cyl',rw:110,c:['#5f6164','#bdbebb','#9c9d9a','#535558'],top:'#c9cac7'},
 {id:'brass',name:'Brass urn',shape:'bowl',rw:100,c:['#6e4a10','#f5d06a','#c99a2e','#5a3c0a'],top:'#e2b54a',foot:'#7a5414'}
];

export const potById = (id: string): PotDef => POTS.find((x) => x.id === id) ?? POTS[0];
