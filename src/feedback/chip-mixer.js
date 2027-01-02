import { SCC_COMPAT } from '../vendor/scc/core/config.js';
import { SccFast } from '../vendor/scc/core/scc-fast.js';
import { SccExtRegisters } from '../vendor/scc/core/scc-ext-registers.js';
import { PsgStage,PSG_GAIN } from '../vendor/scc/core/psg-stage.js';
import { PSG_TABLE,SCC_CLOCKS_PER_PSG_TICK } from '../vendor/scc/core/psg-ref.js';
import { WindowConverter } from '../vendor/scc/core/window-converter.js';
import { PostStage } from '../vendor/scc/core/post-stage.js';
import { PsgDrums,DRUM_ADDR,DRUM_STOP_ADDR } from '../vendor/scc/engine/psg-drums.js';

/** The chip sounds were balanced against quiet chip music. Recorded songs need them four times as loud;
 * the sonic boom and the spoken warning were already loud enough and keep their level. */
export const CHIP_LIFT=4;
/** Separate PSG chips share a sample clock, not registers, drums or noise. */
export class ChipMixer {
  constructor(rate=48000) {
    this.chip=new SccFast(SCC_COMPAT);this.regs=new SccExtRegisters(this.chip);
    this.musicPsg=new PsgStage();this.sfxPsg=new PsgStage();
    this.drums=new PsgDrums(this.musicPsg.psg);this.rate=rate;
    this.converter=new WindowConverter(SCC_COMPAT.clock,rate);this.post=new PostStage(rate,5);
    this.musicGain=0;this.sfxGain=1;this.post.setMaster(.25);this.post.clear();
    this.navigationPost=new PostStage(rate,5);this.navigationPost.setMaster(.25);this.navigationPost.clear();
    this.navigationBuffer=new Float32Array(0);this.navigationSplit=false;this.navigationSample=0;this.backgroundSample=0;this.stereoPeak=0;
    this.fmPrePostPeak=0;
  }
  writeSfx(registers){for(let i=0;i<registers.length;i++)this.sfxPsg.psg.writeReg(i,registers[i]);}
  writeMusic(addr,value){
    if(addr<DRUM_ADDR)this.regs.write(addr,value);
    else if(addr===DRUM_STOP_ADDR)this.drums.stopAll();
    else if(addr<DRUM_STOP_ADDR)this.drums.trigger(addr-DRUM_ADDR,value);
  }
  setVolume(volume){const gain=Math.max(0,Math.min(100,volume))/100;this.post.setMaster(gain);this.navigationPost.setMaster(gain);}
  cancelNavigation(){this.navigationPost.clear();this.navigationSplit=false;this.navigationSample=0;}
  stopSfx(){this.sfxPsg.reset();this.cancelNavigation();}
  stopMusic(){this.chip.reset();this.musicPsg.reset();this.drums.reset();}
  stop(){this.stopSfx();this.stopMusic();this.post.clear();this.stereoPeak=0;}
  takePeak(){const peak=Math.max(this.post.takePeak(),this.stereoPeak);this.stereoPeak=0;this.navigationPost.takePeak();return peak;}
  /** Split only navigation's channel C; engine/wind A stays in the common output.
   * The resistor table is nonlinear, so C's contribution is mixed minus background.
   * This advances the existing PSG once; no chip, register or clock is duplicated. */
  sampleNavigation(L){
    const stage=this.sfxPsg;
    if(!this.navigationSplit){this.backgroundSample=stage.last;this.navigationSample=0;this.navigationSplit=true;}
    stage.phase+=L;
    const n=Math.floor(stage.phase/SCC_CLOCKS_PER_PSG_TICK);stage.phase-=n*SCC_CLOCKS_PER_PSG_TICK;
    if(n>0){
      let mixed=0,background=0;
      for(let i=0;i<n;i++){const index=stage.psg.tick();mixed+=PSG_TABLE[index];background+=PSG_TABLE[index&0x30ff];}
      stage.last=(mixed/n-PSG_TABLE[0])*PSG_GAIN;
      this.backgroundSample=(background/n-PSG_TABLE[0])*PSG_GAIN;
      this.navigationSample=stage.last-this.backgroundSample;
    }
    return this.backgroundSample;
  }
  mixImpact(out,impact,duck){
    if(!impact)return;
    for(let i=0;i<out.length;i++){
      out[i]=out[i]*(duck?.[i]??1)+impact[i]*Math.min(1,this.sfxGain);
    }
  }
  processImpact(out){
    // Use the same DC filter and gain state as the normal path. Limit after
    // filtering: limiting before this filter can still overshoot and clip.
    const post=this.post;let {x1,y1,gain,peak}=post;
    for(let i=0;i<out.length;i++){
      const x=out[i],y=x-x1+post.r*y1;x1=x;y1=y;gain+=(post.target-gain)*post.smooth;
      const v=y*gain*post.headroom,a=Math.abs(v);
      out[i]=a<=.68?v:Math.sign(v)*(.68+.22*(1-Math.exp(-(a-.68)/.22)));
      peak=Math.max(peak,Math.abs(out[i]));
    }
    post.x1=x1;post.y1=y1;post.gain=gain;post.peak=peak;
  }
  renderNavigation(out,right,pan,fm=null,impact=null,duck=null){
    if(this.navigationBuffer.length!==out.length)this.navigationBuffer=new Float32Array(out.length);
    const navigation=this.navigationBuffer;
    for(let i=0;i<out.length;i++){
      const L=this.converter.nextL();
      const background=this.sampleNavigation(L)*this.sfxGain;
      navigation[i]=this.navigationSample*this.sfxGain;
      if(fm)out[i]=this.musicGain===0?background:(this.chip.sumTicks(L)/(L*1024)+this.musicPsg.sample(L)+fm[i])*this.musicGain+background;
      else out[i]=this.musicGain===0?background:(this.chip.sumTicks(L)/(L*1024)+this.musicPsg.sample(L))*this.musicGain+background;
      if(fm)this.fmPrePostPeak=Math.max(this.fmPrePostPeak,Math.abs(out[i]));
    }
    this.mixImpact(out,impact,duck);
    this.drums.tick(out.length/this.rate);if(impact)this.processImpact(out);else this.post.process(out);this.navigationPost.process(navigation);
    const p=Math.max(-1,Math.min(1,pan)),gainLeft=(1-p)/2,gainRight=(1+p)/2;
    for(let i=0;i<out.length;i++){
      // Limit the added cue uniformly for every pan; the existing common signal
      // stays untouched and the left+right cue sum remains constant at high levels.
      const common=out[i],limit=impact?.95:1,cue=Math.max(-limit-common,Math.min(limit-common,navigation[i]));
      if(right){
        out[i]=common+cue*gainLeft;
        right[i]=common+cue*gainRight;
        this.stereoPeak=Math.max(this.stereoPeak,Math.abs(out[i]),Math.abs(right[i]));
      }else{
        out[i]=common+cue*.5;this.stereoPeak=Math.max(this.stereoPeak,Math.abs(out[i]));
      }
    }
  }
  render(out,right=null,navigationPan=null,fm=null,impact=null,duck=null){
    if(Number.isFinite(navigationPan)){this.renderNavigation(out,right,navigationPan,fm,impact,duck);return;}
    this.cancelNavigation();
    // SCC stays silent in v0.1.17, reserved for the later MIDI player.
    if(this.musicGain===0) {
      for(let i=0;i<out.length;i++)out[i]=this.sfxPsg.sample(this.converter.nextL())*this.sfxGain;
    } else if(fm){
      for(let i=0;i<out.length;i++){
        const L=this.converter.nextL();
        out[i]=(this.chip.sumTicks(L)/(L*1024)+this.musicPsg.sample(L)+fm[i])*this.musicGain+this.sfxPsg.sample(L)*this.sfxGain;
        this.fmPrePostPeak=Math.max(this.fmPrePostPeak,Math.abs(out[i]));
      }
    } else {
      for(let i=0;i<out.length;i++){
        const L=this.converter.nextL();
        out[i]=(this.chip.sumTicks(L)/(L*1024)+this.musicPsg.sample(L))*this.musicGain+this.sfxPsg.sample(L)*this.sfxGain;
      }
    }
    this.mixImpact(out,impact,duck);
    this.drums.tick(out.length/this.rate);
    if(impact)this.processImpact(out);else this.post.process(out);
    if(right)right.set(out);
  }
}
