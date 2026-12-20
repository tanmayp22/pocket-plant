/** Plant species: care rhythm, growth length and grower's guide text. */
export interface PlantDef {
  id: string;
  name: string;
  sci: string;
  /** Difficulty 1-3 */
  lvl: 1 | 2 | 3;
  /** Water every N days */
  every: number;
  /** Drops per correct watering (also the free daily allotment) */
  dose: number;
  /** Care days needed to reach the final stage */
  days: number;
  leaf: string;
  /** Name of the final stage, e.g. "Flowering" */
  final: string;
  sun: string;
  soil: string;
  water: string;
  tip: string;
  mistake: string;
}

export const PLANTS: PlantDef[] = [
 {id:'tulsi',name:'Tulsi',sci:'Holy basil',lvl:1,every:1,dose:20,days:12,leaf:'#3f9a45',final:'Flowering',
  sun:'6 to 8 hours of direct sun. A south or east facing balcony is ideal.',soil:'Loose, well-drained loamy soil with a little compost.',water:'Water when the top soil feels dry: daily in hot weather, every 2 to 3 days in winter.',tip:'Pinch off flower spikes so the plant keeps making leaves and grows bushy.',mistake:'Waterlogged soil rots the roots. Always use a pot with drainage holes.'},
 {id:'money',name:'Money plant',sci:'Pothos',lvl:1,every:3,dose:30,days:15,leaf:'#3f9a45',final:'Lush vines',
  sun:'Bright, indirect light. Direct afternoon sun scorches leaves.',soil:'Any light potting mix; it also grows in a jar of water.',water:'Water when the top 2 to 3 cm of soil is dry, roughly every 3 to 5 days.',tip:'Give the vines a stick or wall to climb and the leaves grow larger.',mistake:'Yellow, soft leaves usually mean too much water, not too little.'},
 {id:'marigold',name:'Marigold',sci:'Genda',lvl:2,every:2,dose:25,days:10,leaf:'#3c8f3f',final:'In bloom',
  sun:'Full sun, at least 6 hours. More sun means more flowers.',soil:'Ordinary garden soil with good drainage. Avoid heavy feeding.',water:'Water at the base every 2 days once the topsoil dries. Keep the flowers dry.',tip:'Pick off faded flowers (deadheading) to get new blooms for weeks.',mistake:'Wet leaves and crowded pots invite fungus. Give plants air.'},
 {id:'cactus',name:'Cactus',sci:'Echinopsis',lvl:2,every:7,dose:15,days:14,leaf:'#4f9a5a',final:'Flowering',
  sun:'The brightest spot you have: a sunny window or terrace.',soil:'Gritty, sandy cactus mix that dries quickly.',water:'Soak lightly, then let the soil dry out completely: about once a week in summer, much less in winter.',tip:'Rotate the pot every few weeks so it grows straight towards the light.',mistake:'Overwatering is the top cactus killer. When in doubt, do not water.'},
 {id:'sunflower',name:'Sunflower',sci:'Helianthus',lvl:2,every:1,dose:40,days:10,leaf:'#3f9a45',final:'Full bloom',
  sun:'6 to 8 hours of direct sun. It will lean towards the light.',soil:'Deep pot with loose, rich soil for its long roots.',water:'Water deeply every day while it grows fast and the weather is warm.',tip:'Young buds follow the sun across the sky; open flowers settle facing east.',mistake:'A pot that is too small stunts the plant. Use one at least 30 cm deep.'},
 {id:'tomato',name:'Cherry tomato',sci:'Solanum',lvl:3,every:1,dose:35,days:16,leaf:'#367f37',final:'Fruiting',
  sun:'Full sun, 6 to 8 hours or more for sweet fruit.',soil:'Rich, compost-heavy soil in a large pot.',water:'Water deeply and evenly every day in summer. Uneven watering cracks fruit.',tip:'Tie the stem to a stake as it grows so fruit does not snap it.',mistake:'Watering on and off causes blossom-end rot (black bottoms on the fruit).'}
];

export const STAGES = ['Seed','Sprout','Seedling','Young plant','Mature'];

export const plantById = (id: string): PlantDef => PLANTS.find((p) => p.id === id) ?? PLANTS[0];
