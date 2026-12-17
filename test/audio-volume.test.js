import test from 'node:test';
import assert from 'node:assert/strict';
import {RhythmAudio} from '../src/audio.js';
test('master volume controls every tone without changing envelopes or disconnecting on stop',async()=>{
  const previous=globalThis.window,connections=[],ramps=[];
  let limiter;
  let gainIndex=0;
  const parameter=()=>({setValueAtTime(value,time){ramps.push(['set',value,time]);},setTargetAtTime(value,time,constant){ramps.push(['target',value,time,constant]);},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
  const node=name=>({name,gain:parameter(),frequency:{},connect(target){connections.push([name,target?.name]);return target;},disconnect(){},start(){},stop(){}});
  class Context {
    constructor(){this.currentTime=1;this.state='running';this.destination={name:'speaker'};}
    createGain(){return node(`gain-${++gainIndex}`);}
    createOscillator(){return node('oscillator');}
    createWaveShaper(){return limiter=node('limiter');}
    addEventListener(){}
    async resume(){}
  }
  globalThis.window={AudioContext:Context};
  try {
    const audio=new RhythmAudio();audio.setVolume(75);await audio.ready();
    assert.deepEqual(connections,[['gain-1','limiter'],['limiter','speaker']]);
    assert.deepEqual(ramps[0],['set',1.5,1]);
    assert.equal(limiter.curve.length,4097);
    assert.ok(Math.abs(limiter.curve[0]+.8)<1e-7);
    assert.equal(limiter.curve[2048],0);
    assert.equal(limiter.curve[2560],.25);
    assert.ok(Math.abs(limiter.curve.at(-1)-.8)<1e-7);
    audio.tone(2,330,.07);audio.tone(2,1100,.045);
    assert.ok(connections.some(([a,b])=>a==='gain-2'&&b==='gain-1'));
    assert.ok(connections.some(([a,b])=>a==='gain-3'&&b==='gain-1'));
    for(const volume of [0,50,100]){audio.setVolume(volume);assert.deepEqual(ramps.at(-1),['target',volume/50,1,.01]);}
    const before=audio.volume;
    for(const invalid of [-1,101,1.5,NaN,'50',null])assert.throws(()=>audio.setVolume(invalid));
    assert.equal(audio.volume,before);
    audio.stop();assert.ok(audio.master);assert.equal(audio.nodes.size,0);
    audio.setVolume(0);await audio.ready();assert.equal(gainIndex,3);
  } finally {globalThis.window=previous;}
});
