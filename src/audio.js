export class RhythmAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.volume = 75;
    this.nodes = new Set();
    this.timer = null;
    this.onInterrupt = () => {};
  }
  async ready() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw Error('此瀏覽器不支援 Web Audio，請使用最新版桌面瀏覽器');
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.setValueAtTime(this.volume / 50, this.context.currentTime);
      const limiter = this.context.createWaveShaper();
      // Preserve ordinary tones; cap only overlapping peaks without audio delay.
      limiter.curve = Float32Array.from({length:4097},(_,i)=>Math.max(-.8,Math.min(.8,i/2048-1)));
      this.master.connect(limiter).connect(this.context.destination);
      this.context.addEventListener('statechange', () => {
        if (this.timer && this.context.state !== 'running') this.onInterrupt();
      });
    }
    await this.context.resume();
    if (this.context.state !== 'running') throw Error('音訊無法啟動，請再次按開始');
  }
  setVolume(volume) {
    if (!Number.isInteger(volume) || volume < 0 || volume > 100) throw Error('音量必須是 0–100 的整數');
    this.volume = volume;
    if (this.master) this.master.gain.setTargetAtTime(volume / 50, this.context.currentTime, .01);
  }
  get now() { return this.context.currentTime; }
  tone(time, frequency, volume = .125) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + .003);
    gain.gain.exponentialRampToValueAtTime(.0001, time + .055);
    oscillator.connect(gain).connect(this.master);
    const entry = { oscillator, gain };
    this.nodes.add(entry);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.nodes.delete(entry); };
    oscillator.start(time);
    oscillator.stop(time + .06);
  }
  start(practice, mode, subdivision = 2) {
    this.stop();
    this.practice=practice;
    this.settings=[{beat:0,mode,subdivision}];
    this.origin=this.now+.15-practice.tempo.timeAt(-4)/1000;
    this.nextTick=-96;
    const schedule=()=>{
      const horizon=(this.now+.12-this.origin)*1000;
      while(practice.tempo.timeAt(this.nextTick/24)<horizon) {
        const beat=this.nextTick/24;
        const setting=this.settings.findLast(s=>s.beat<=beat) || this.settings[0];
        const time=this.origin+practice.tempo.timeAt(beat)/1000;
        if(time>=this.now) {
          if(beat<0) { if(this.nextTick%24===0) this.tone(time,this.nextTick%96===0?1100:800,.125); }
          else if(setting.mode==='beat' && this.nextTick%24===0) this.tone(time,this.nextTick%96===0?1100:800,.125);
          else if(setting.mode==='subdivision' && this.nextTick%(24/setting.subdivision)===0) this.tone(time,this.nextTick%24===0?1100:800,.125);
          else if(['left','right','both'].includes(setting.mode)) {
            for(const hand of ['left','right']) {
              if(setting.mode!=='both' && setting.mode!==hand) continue;
              if(practice.pattern[hand].some(e=>Math.abs((beat%8)-e.onset)<1e-7)) this.tone(time,hand==='left'?330:660);
            }
          }
        }
        this.nextTick++;
      }
    };
    this.timer=setInterval(schedule,25); schedule();
    return this.origin;
  }
  change(mode, subdivision, beat) {
    this.settings=this.settings.filter(s=>s.beat<beat);
    this.settings.push({beat,mode,subdivision});
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
    for (const { oscillator, gain } of this.nodes) {
      gain.gain.cancelScheduledValues(this.context.currentTime);
      gain.gain.setValueAtTime(0, this.context.currentTime);
      try { oscillator.stop(); } catch { /* The oscillator may already have ended. */ }
    }
    this.nodes.clear();
  }
}
