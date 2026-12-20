/** Tiny Web Audio sound effects (no audio files needed). Must be triggered from a user gesture first. */
let ac:AudioContext|null=null,noise:AudioBufferSourceNode|null=null,ng:GainNode|null=null;
function ctx(){try{ac=ac||new (window.AudioContext||(window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}return ac}
/** Three-note chime for growth and rewards. */
export function chime(){const a=ctx();if(!a)return;[660,880,1320].forEach((fq,i)=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=fq;g.gain.setValueAtTime(0,a.currentTime+i*.09);g.gain.linearRampToValueAtTime(.07,a.currentTime+i*.09+.02);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+i*.09+.5);o.connect(g).connect(a.destination);o.start(a.currentTime+i*.09);o.stop(a.currentTime+i*.09+.55)})}
/** Looping water noise while pouring. */
export function trickle(on:boolean,delay=0){const a=ctx();if(!a)return;
  if(on){const len=a.sampleRate,buf=a.createBuffer(1,len,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(Math.random()<.3?1:.3);
    const src=a.createBufferSource();src.buffer=buf;src.loop=true;const fl=a.createBiquadFilter();fl.type='bandpass';fl.frequency.value=1700;fl.Q.value=.8;ng=a.createGain();ng.gain.setValueAtTime(0,a.currentTime);ng.gain.linearRampToValueAtTime(.05,a.currentTime+delay/1000+.15);src.connect(fl).connect(ng).connect(a.destination);src.start();noise=src}
  else if(noise){try{ng!.gain.linearRampToValueAtTime(0,a.currentTime+.2);noise.stop(a.currentTime+.25)}catch(e){}noise=null}}