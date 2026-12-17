import test from 'node:test';
import assert from 'node:assert/strict';
import {soundEvents} from '../src/sound-events.js';
import {Practice} from '../src/practice.js';
import {blankScore,tuplet} from '../src/score-model.js';
import {fraction} from '../src/score-time.js';

test('count-in, beat, subdivisions and both hands reach the agreed 0.25 envelope at 100%',()=>{
  const score=blankScore(2,2);
  score.tempoUnit=fraction(7);
  for(const hand of ['left','right'])score[hand]=Array.from({length:16},()=>tuplet(7,4,64));
  const practice=new Practice(score,200);
  for(const mode of ['beat','subdivision','left','right','both']) {
    const events=soundEvents(practice,-4*practice.unit,practice.length,mode,4);
    assert.ok(events.length>0);
    assert.ok(events.every(event=>event.volume*2===.25),mode);
  }
});
