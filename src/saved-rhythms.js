import {restoredScore,validateSettings} from './draft-storage.js';
export const RHYTHMS_KEY='between-beats.rhythms';
const MAX_LENGTH=2_000_000,MAX_ITEMS=100;
function nameOf(name) {
  if(typeof name!=='string'||!name.trim()||name.trim().length>80)throw Error('名稱必須是 1–80 個字元');
  return name.trim();
}
function serialize(items) {
  if(items.length>MAX_ITEMS)throw Error('已達 100 個節奏上限');
  const raw=JSON.stringify({version:1,items});
  if(raw.length>MAX_LENGTH)throw Error('節奏資料超過大小上限');
  return raw;
}
export function readRhythms(storage) {
  const raw=storage.getItem(RHYTHMS_KEY);
  if(raw===null)return [];
  if(raw.length>MAX_LENGTH)throw Error('節奏資料超過大小上限');
  const data=JSON.parse(raw);
  if(data?.version!==1)throw Error('不支援此節奏儲存版本');
  if(!Array.isArray(data.items))throw Error('節奏清單格式錯誤');
  if(data.items.length>MAX_ITEMS)throw Error('已達 100 個節奏上限');
  const ids=new Set();
  return data.items.map(item=>{
    if(!item||typeof item.id!=='string'||!item.id.trim()||item.id.length>80||ids.has(item.id))throw Error('節奏識別碼格式錯誤');
    ids.add(item.id);
    return {id:item.id,name:nameOf(item.name),score:restoredScore(item.score),settings:validateSettings(item.settings)};
  });
}
export function saveRhythm(storage,name,score,settings) {
  const items=readRhythms(storage),id=crypto.randomUUID();
  if(items.some(item=>item.id===id))throw Error('節奏識別碼重複，請重試');
  serialize([...items,{id,name:nameOf(name),score,settings}]);
  const next=[...items,{id,name:nameOf(name),score:restoredScore(score),settings:validateSettings(settings)}];
  // shortcut: localStorage uses last-write-wins across tabs; use transactional storage if concurrent editing becomes required.
  storage.setItem(RHYTHMS_KEY,serialize(next));
  return next;
}
export function deleteRhythm(storage,id) {
  const items=readRhythms(storage);
  if(!items.some(item=>item.id===id))throw Error('此節奏已不存在，請重新開啟清單');
  const next=items.filter(item=>item.id!==id);
  storage.setItem(RHYTHMS_KEY,serialize(next));
  return next;
}
