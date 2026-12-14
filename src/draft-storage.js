import {validateScore,note,gap,tuplet} from './score-model.js';
export const STORAGE_KEY='between-beats.draft';
const VERSION=1;
const MAX_LENGTH=2_000_000;
const MODES=['beat','subdivision','right','left','both'];
export function validateSettings(settings) {
  if(!settings || !Number.isInteger(settings.bpm) || settings.bpm<40 || settings.bpm>200 || !MODES.includes(settings.mode) || ![2,3,4].includes(settings.subdivision))throw Error('播放設定格式錯誤');
  const volume=settings?.volume===undefined?75:settings.volume;
  if(!Number.isInteger(volume)||volume<0||volume>100)throw Error('音量必須是 0–100 的整數');
  return {bpm:settings.bpm,mode:settings.mode,subdivision:settings.subdivision,volume};
}
export function restoredScore(score) {
  validateScore(score);
  const copyFraction=f=>({numerator:f.numerator,denominator:f.denominator});
  const copyNode=node=>{
    let result;
    if(node.kind==='gap')result=gap(copyFraction(node.duration));
    else if(node.kind==='tuplet') {
      result=tuplet(node.actual,node.normal,node.base);
      result.children=node.children.map(copyNode);
    } else result=note(node.denominator,node.kind==='hit',node.dots);
    if(node.tieNext)result.tieNext=true;
    return result;
  };
  // Fresh IDs prevent collisions with new events and exclude stored markup from HTML attributes.
  return validateScore({meter:{numerator:score.meter.numerator,denominator:score.meter.denominator},measures:score.measures,feel:score.feel??'straight',grouping:[...score.grouping],tempoUnit:copyFraction(score.tempoUnit),left:score.left.map(copyNode),right:score.right.map(copyNode)});
}
export function loadDraft(storage) {
  const raw=storage.getItem(STORAGE_KEY);
  if(raw===null)return null;
  if(raw.length>MAX_LENGTH)throw Error('儲存資料超過大小上限');
  const data=JSON.parse(raw);
  if(data?.version!==VERSION)throw Error('不支援此儲存版本');
  const settings=validateSettings(data.settings);
  return {score:restoredScore(data.score),settings};
}
export function saveDraft(storage,score,settings) {
  validateScore(score);
  const raw=JSON.stringify({version:VERSION,score,settings:validateSettings(settings)});
  if(raw.length>MAX_LENGTH)throw Error('儲存資料超過大小上限');
  storage.setItem(STORAGE_KEY,raw);
}
