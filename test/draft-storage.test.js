import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDraft,saveDraft,STORAGE_KEY,validateSettings} from '../src/draft-storage.js';
import {blankScore,compileScore,tuplet,fraction as q} from '../src/score-model.js';
import {writeAt,replaceAt,tieEvent} from '../src/score-edit.js';
const settings={bpm:90,mode:'both',subdivision:2,volume:75};
test('volume preserves legacy settings and validates persisted gain controls',()=>{
  const {volume,...legacy}=settings;
  assert.equal(validateSettings(legacy).volume,75);
  const storage=memory();
  for(const value of [0,50,75,100]) {
    saveDraft(storage,blankScore(),{...settings,volume:value});
    assert.equal(loadDraft(storage).settings.volume,value);
  }
  for(const value of [-1,101,NaN,Infinity,null,'75',1.5])assert.throws(()=>validateSettings({...settings,volume:value}),/音量/);
});
const memory=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
test('draft roundtrip preserves score timing and settings but regenerates safe event IDs',()=>{
  const storage=memory();let score=replaceAt(blankScore(6,8,2),'left',q(0),[tuplet()]).score;
  score=writeAt(score,'right',q(0),8).score;score=writeAt(score,'right',q(1,2),8).score;
  score=tieEvent(score,'right',score.right[0].id);
  saveDraft(storage,score,settings);
  const loaded=loadDraft(storage);
  assert.deepEqual(loaded.settings,settings);
  assert.deepEqual(loaded.score.meter,score.meter);
  assert.equal(loaded.score.measures,2);
  for(const hand of ['left','right'])assert.deepEqual(compileScore(loaded.score)[hand].map(e=>e.onsetBeats),compileScore(score)[hand].map(e=>e.onsetBeats));
  assert.notEqual(loaded.score.right[0].id,score.right[0].id);
  assert.doesNotThrow(()=>writeAt(loaded.score,'right',q(1),8));
});
test('missing, corrupt, unsupported and invalid drafts never return an unchecked score',()=>{
  const storage=memory();assert.equal(loadDraft(storage),null);
  for(const raw of ['{','null',JSON.stringify({version:2}),JSON.stringify({version:1,score:blankScore(),settings:{...settings,bpm:0}}),JSON.stringify({version:1,score:{},settings}),'x'.repeat(2_000_001)]) {
    storage.setItem(STORAGE_KEY,raw);assert.throws(()=>loadDraft(storage));
    assert.equal(storage.getItem(STORAGE_KEY),raw);
  }
});
test('storage failures propagate without modifying the score',()=>{
  const score=blankScore(),before=structuredClone(score);
  const blocked={getItem(){throw Error('SecurityError');},setItem(){throw Error('QuotaExceededError');}};
  assert.throws(()=>loadDraft(blocked),/SecurityError/);
  assert.throws(()=>saveDraft(blocked,score,settings),/QuotaExceededError/);
  assert.deepEqual(score,before);
});
test('untrusted IDs never reach the restored renderer and unknown fields are discarded',()=>{
  const storage=memory(),score=blankScore();score.left[0].id='"><img src=x onerror=alert(1)>';
  score.secret='not part of score';
  storage.setItem(STORAGE_KEY,JSON.stringify({version:1,score,settings}));
  const loaded=loadDraft(storage);
  assert.match(loaded.score.left[0].id,/^event-\d+$/);
  assert.equal(loaded.score.secret,undefined);
});
