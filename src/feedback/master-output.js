const RANGE=4,POINTS=8193,KNEE=.85,CEILING=.98;
/** Untouched below the knee; only rare pile-ups of loud sounds are rounded instead of clipping. */
export function protectSample(value){const size=Math.abs(value),room=CEILING-KNEE;return size<=KNEE?value:Math.sign(value)*(KNEE+room*(1-Math.exp((KNEE-size)/room)));}
const outputs=new WeakMap();
/** Every sound of the game leaves through one place, so their sum cannot crackle. */
export function masterOutput(context){
  if(!context?.createWaveShaper||!context.createGain)return context?.destination;
  let input=outputs.get(context);
  if(!input){
    const shaper=context.createWaveShaper();input=context.createGain();input.gain.value=1/RANGE;
    shaper.curve=Float32Array.from({length:POINTS},(_,i)=>protectSample((i/(POINTS-1)*2-1)*RANGE));
    input.connect(shaper);shaper.connect(context.destination);outputs.set(context,input);
  }
  return input;
}
