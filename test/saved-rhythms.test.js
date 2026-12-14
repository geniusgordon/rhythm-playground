import test from 'node:test';
import assert from 'node:assert/strict';
import {readRhythms,saveRhythm,deleteRhythm,RHYTHMS_KEY} from '../src/saved-rhythms.js';
import {loadDraft,saveDraft,STORAGE_KEY} from '../src/draft-storage.js';
import {blankScore,compileScore,tuplet,fraction as q} from '../src/score-model.js';
import {writeAt,replaceAt,tieEvent} from '../src/score-edit.js';
const settings={bpm:105,mode:'left',subdivision:3,volume:75};
test('legacy named rhythms default volume while new snapshots preserve selected volume',()=>{
  const storage=memory(),{volume,...legacy}=settings;
  const item=saveRhythm(storage,'legacy',blankScore(),legacy)[0];
  storage.setItem(RHYTHMS_KEY,JSON.stringify({version:1,items:[{...item,settings:legacy}]}));
  assert.equal(readRhythms(storage)[0].settings.volume,75);
  assert.equal(saveRhythm(storage,'quiet',blankScore(),{...settings,volume:20})[1].settings.volume,20);
});
const memory=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
test('named snapshots roundtrip all musical data and settings with fresh safe IDs',()=>{
  const storage=memory();
  let score=replaceAt(blankScore(4,4,2),'left',q(0),[tuplet()]).score;
  score=writeAt(score,'right',q(0),8).score;
  score=writeAt(score,'right',q(1,2),8).score;
  score=tieEvent(score,'right',score.right[0].id);score.feel='swing';
  const items=saveRhythm(storage,'  練習 A  ',score,settings);
  assert.equal(items[0].name,'練習 A');
  const loaded=readRhythms(storage)[0];
  for(const key of ['meter','measures','feel','grouping','tempoUnit'])assert.deepEqual(loaded.score[key],score[key]);
  assert.deepEqual(loaded.settings,settings);
  for(const hand of ['left','right'])assert.deepEqual(compileScore(loaded.score)[hand].map(e=>e.onsetBeats),compileScore(score)[hand].map(e=>e.onsetBeats));
  assert.equal(loaded.score.right[0].tieNext,true);
  assert.notEqual(loaded.score.right[0].id,score.right[0].id);
  loaded.score.left[0].id='"><img src=x onerror=alert(1)>';
  loaded.score.secret='discard';
  storage.setItem(RHYTHMS_KEY,JSON.stringify({version:1,items:[loaded]}));
  const safe=readRhythms(storage)[0];
  assert.match(safe.score.left[0].id,/^event-\d+$/);
  assert.equal(safe.score.secret,undefined);
});
test('duplicate names create independent snapshots; deletion never changes the draft',()=>{
  const storage=memory(),score=blankScore();
  assert.deepEqual(readRhythms(storage),[]);
  saveDraft(storage,score,settings);const draft=storage.getItem(STORAGE_KEY);
  saveRhythm(storage,'同名',score,settings);
  score.feel='swing';settings.bpm=110;
  const items=saveRhythm(storage,'同名',score,settings);settings.bpm=105;
  assert.equal(items.length,2);assert.notEqual(items[0].id,items[1].id);
  assert.equal(items[0].score.feel,'straight');assert.equal(items[0].settings.bpm,105);
  assert.equal(items[1].score.feel,'swing');
  assert.equal(deleteRhythm(storage,items[0].id).length,1);
  assert.equal(readRhythms(storage)[0].id,items[1].id);
  assert.equal(storage.getItem(STORAGE_KEY),draft);
  assert.deepEqual(loadDraft(storage).settings,settings);
  assert.throws(()=>deleteRhythm(storage,items[0].id),/不存在/);
});
test('invalid names, settings, and scores preserve the library',()=>{
  const storage=memory();saveRhythm(storage,'valid',blankScore(),settings);
  const before=storage.getItem(RHYTHMS_KEY);
  for(const name of ['','   ','x'.repeat(81),null])assert.throws(()=>saveRhythm(storage,name,blankScore(),settings));
  assert.throws(()=>saveRhythm(storage,'valid',{},settings));
  assert.throws(()=>saveRhythm(storage,'valid',blankScore(),{...settings,bpm:0}));
  assert.equal(storage.getItem(RHYTHMS_KEY),before);
});
test('malformed, unsupported, oversized and duplicate-ID libraries are never overwritten',()=>{
  const storage=memory();const item=saveRhythm(storage,'valid',blankScore(),settings)[0];
  const invalid=['{','null',JSON.stringify({version:2,items:[]}),JSON.stringify({version:1,items:{}}),
    JSON.stringify({version:1,items:[{...item,name:' '}]}),JSON.stringify({version:1,items:[{...item,settings:{}}]}),
    JSON.stringify({version:1,items:[item,item]}),'x'.repeat(2_000_001)];
  for(const raw of invalid){
    storage.setItem(RHYTHMS_KEY,raw);
    assert.throws(()=>readRhythms(storage));
    assert.throws(()=>saveRhythm(storage,'new',blankScore(),settings));
    assert.throws(()=>deleteRhythm(storage,item.id));
    assert.equal(storage.getItem(RHYTHMS_KEY),raw);
  }
});
test('library count and serialized-size limits reject writes without data loss',()=>{
  const storage=memory(),item=saveRhythm(storage,'valid',blankScore(),settings)[0];
  const items=Array.from({length:100},(_,i)=>({...item,id:`item-${i}`}));
  storage.setItem(RHYTHMS_KEY,JSON.stringify({version:1,items}));
  const before=storage.getItem(RHYTHMS_KEY);
  assert.throws(()=>saveRhythm(storage,'one too many',blankScore(),settings),/上限/);
  assert.equal(storage.getItem(RHYTHMS_KEY),before);
  storage.setItem(RHYTHMS_KEY,JSON.stringify({version:1,items:[...items,{...item,id:'extra'}]}));
  assert.throws(()=>readRhythms(storage),/上限/);
  storage.setItem(RHYTHMS_KEY,before);
  const large=blankScore();large.extra='x'.repeat(2_000_001);
  assert.throws(()=>saveRhythm(storage,'large',large,settings),/上限/);
  assert.equal(storage.getItem(RHYTHMS_KEY),before);
});
test('writes read the latest records and storage errors preserve old bytes',()=>{
  const storage=memory();saveRhythm(storage,'first',blankScore(),settings);
  saveRhythm(storage,'other tab',blankScore(),settings);
  assert.equal(saveRhythm(storage,'third',blankScore(),settings).length,3);
  const before=storage.getItem(RHYTHMS_KEY),id=readRhythms(storage)[0].id;
  const blocked={getItem:storage.getItem,setItem(){throw Error('QuotaExceededError');}};
  assert.throws(()=>saveRhythm(blocked,'fourth',blankScore(),settings),/QuotaExceeded/);
  assert.throws(()=>deleteRhythm(blocked,id),/QuotaExceeded/);
  assert.equal(storage.getItem(RHYTHMS_KEY),before);
  assert.throws(()=>readRhythms({getItem(){throw Error('SecurityError');}}),/SecurityError/);
});
