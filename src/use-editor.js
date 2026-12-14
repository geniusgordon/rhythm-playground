import {useEffect,useReducer,useRef} from 'react';
import {fraction as q,value,compare,equal,cycleLength,noteDuration} from './score-time.js';
import {blankScore,validateScore,timeline,tuplet,History} from './score-model.js';
import {writeAt,replaceAt,deleteEvent,tieEvent,resizeMeasures,changeMeter,clearScore,removalNeedsConfirmation} from './score-edit.js';
import {Practice,handForCode} from './practice.js';
import {acceptsPracticeKey} from './practice-keyboard.js';
import {RhythmAudio} from './editor-audio.js';
import {loadDraft,saveDraft} from './draft-storage.js';
import {readRhythms,saveRhythm,deleteRhythm} from './saved-rhythms.js';

function initialState() {
  let restored=null,error=false;
  try{restored=loadDraft(window.localStorage);}catch{error=true;}
  return {history:new History(restored?.score??blankScore()),settings:restored?.settings??{bpm:90,mode:'both',subdivision:2,volume:75},
    cursor:{hand:'right',position:q(0),groupId:null},selectedId:null,rest:false,dots:0,dotCount:1,tripletUnit:8,ratio:'2:3',tupletBase:8,
    message:'按音值直接新增。休止與附點維持開關設定；空白不計分。',error:false,storageError:error,
    storageStatus:error?'無法還原瀏覽器資料；目前使用空白樂段。下次編輯會嘗試儲存。':restored?'已還原瀏覽器中的樂段與設定。':'尚無儲存資料；編輯後自動保存。',
    practice:null,running:false,starting:false,origin:0,time:0,session:'準備好，再開始',displayCycle:0,feedbackCycle:'latest',summary:null,selectOpen:false,
    tempoStatus:'四拍預備 · 持續循環至停止',menu:null,focusEvent:null,
    rhythms:[],rhythmId:'',rhythmStatus:'',rhythmError:false};
}
export function useEditor() {
  const [,refresh]=useReducer(n=>n+1,0),state=useRef(null),runtime=useRef(null);
  if(!state.current)state.current=initialState();
  const s=state.current;
  const notify=()=>refresh();
  const message=(text,error=false)=>{s.message=text;s.error=error;};
  function persist() {
    try{saveDraft(window.localStorage,s.history.current,s.settings);s.storageStatus='草稿已自動儲存至此瀏覽器。';s.storageError=false;}
    catch{s.storageStatus='尚未儲存：瀏覽器儲存不可用、容量不足或設定無效。請勿關閉此頁。';s.storageError=true;}
  }
  function rhythmAction(operation) {
    if(s.running||s.starting)return false;
    try{operation();s.rhythmError=false;notify();return true;}
    catch(error){s.rhythmStatus=`未完成：${error.message}。原有節奏與目前草稿保留。`;s.rhythmError=true;notify();return false;}
  }
  function openRhythms() {
    rhythmAction(()=>{
      const items=readRhythms(window.localStorage);
      s.rhythms=items;
      if(!items.some(item=>item.id===s.rhythmId))s.rhythmId=items[0]?.id??'';
      s.rhythmStatus=items.length?`已儲存 ${items.length} 個節奏。`:'尚未儲存節奏。';
    });
  }
  function selectedRhythm() {
    const item=readRhythms(window.localStorage).find(item=>item.id===s.rhythmId);
    if(!item)throw Error('此節奏已不存在，請重新開啟清單');
    return item;
  }
  function saveNamedRhythm(name) {
    return rhythmAction(()=>{
      const items=saveRhythm(window.localStorage,name,s.history.current,s.settings);
      s.rhythms=items;s.rhythmId=items.at(-1).id;
      s.rhythmStatus=`節奏已儲存：${items.at(-1).name}。`;
    });
  }
  function loadNamedRhythm() {
    return rhythmAction(()=>{
      const item=selectedRhythm();
      if(!window.confirm(`載入「${item.name}」並取代目前草稿？尚未另存的修改會消失，且無法復原。`))return;
      const history=new History(item.score);
      saveDraft(window.localStorage,history.current,item.settings);
      s.history=history;s.settings=item.settings;
      s.cursor={hand:'right',position:q(0),groupId:null};s.selectedId=null;s.focusEvent=null;
      s.practice=null;s.summary=null;s.displayCycle=0;s.feedbackCycle='latest';s.time=0;s.origin=0;
      s.session='準備好，再開始';s.tempoStatus='四拍預備 · 持續循環至停止';
      s.storageStatus='草稿已自動儲存至此瀏覽器。';s.storageError=false;
      s.rhythmStatus=`已載入：${item.name}。`;message(`已載入「${item.name}」，可繼續編輯或練習。`);
    });
  }
  function deleteNamedRhythm() {
    return rhythmAction(()=>{
      const item=selectedRhythm();
      if(!window.confirm(`刪除「${item.name}」？此操作無法復原，目前草稿不受影響。`))return;
      const items=deleteRhythm(window.localStorage,item.id);
      s.rhythms=items;s.rhythmId=items[0]?.id??'';s.rhythmStatus=`已刪除：${item.name}。目前草稿不變。`;
    });
  }
  function normalizeCursor() {
    const length=cycleLength(s.history.current);
    if(compare(s.cursor.position,length)>0)s.cursor.position=length;
    if(s.cursor.groupId&&!timeline(s.history.current,s.cursor.hand).some(e=>e.groupId===s.cursor.groupId&&compare(s.cursor.position,e.groupStart)>=0&&compare(s.cursor.position,e.groupEnd)<0))s.cursor.groupId=null;
  }
  function change(operation,text) {
    if(s.running||s.starting)return false;
    try{s.history.apply(operation());persist();s.practice=null;s.summary=null;s.displayCycle=0;s.selectedId=null;normalizeCursor();message(text);notify();return true;}
    catch(error){message(error.message,true);notify();return false;}
  }
  function advanceCursor(end) {
    s.cursor.position=end;s.cursor.groupId=timeline(s.history.current,s.cursor.hand).find(e=>equal(e.start,end))?.groupId??null;notify();
  }
  function updateVolume(volume) {
    if(!Number.isInteger(volume)||volume<0||volume>100){message('音量必須是 0–100 的整數',true);notify();return;}
    s.settings={...s.settings,volume};runtime.current?.audio.setVolume(volume);persist();notify();
  }
  function updatePlayback(patch) {
    s.settings={...s.settings,...patch};
    const bpm=Number(s.settings.bpm);
    if(!Number.isInteger(bpm)||bpm<40||bpm>200){s.tempoStatus='BPM 必須是 40–200 的整數';notify();return;}
    s.settings.bpm=bpm;persist();
    if(s.running){
      const time=(runtime.current.audio.now-s.origin)*1000,p=s.practice;
      let boundary=p.tempo.boundary(time);
      const pending=runtime.current.audio.settings.find(setting=>p.tempo.timeAt(setting.beat)>time+120);
      if(pending)boundary=Math.min(boundary,pending.beat);
      p.setTempo(bpm,boundary);runtime.current.audio.change(s.settings.mode,s.settings.subdivision,boundary);
      s.tempoStatus=`${bpm} BPM · 於下一個安全拍點生效`;
    }
    notify();
  }
  function stop(reason='已停止') {
    const r=runtime.current;if(!r||(!s.running&&!s.starting))return;
    ++r.attempt;s.starting=false;
    const time=s.running?(r.audio.now-s.origin)*1000:-1,begun=s.running&&s.practice.tempo.beatAt(time)>=0;
    const summary=s.running?s.practice.stop(time):null;
    if(s.running)s.displayCycle=Math.max(0,Math.floor(s.practice.tempo.beatAt(time)/s.practice.length));
    s.running=false;cancelAnimationFrame(r.frame);r.audio.stop();r.held.clear();s.time=time;
    s.session=begun?reason:`${reason} · 尚未開始`;
    if(summary&&begun)s.summary=summary;
    message(`${reason}。時間軸保留最新兩輪的回饋。`);notify();
  }
  async function start() {
    const r=runtime.current;if(!r||s.running||s.starting)return;
    const token=++r.attempt;
    try{
      const next=new Practice(s.history.current,Number(s.settings.bpm));
      s.menu=null;s.selectOpen=false;s.starting=true;s.session='啟動音訊…';s.summary=null;notify();
      r.audio.setVolume(s.settings.volume);
      await r.audio.ready();if(!r.alive||!s.starting||token!==r.attempt)return;
      s.practice=next;s.origin=r.audio.start(next,s.settings.mode,s.settings.subdivision);s.running=true;s.starting=false;
      s.displayCycle=0;s.feedbackCycle='latest';r.held.clear();message('練習期間頁面接收字母鍵；輸入文字或操作選單時暫停接收。');
      const animate=()=>{
        if(!r.alive||!s.running)return;
        s.time=(r.audio.now-s.origin)*1000;next.advance(s.time);
        const position=next.tempo.beatAt(s.time),playing=position>=0;
        s.session=playing?'練習中 · 頁面字母鍵可敲擊':`預備 ${Math.max(1,Math.min(4,Math.ceil(-position/next.unit)))}`;
        if(playing)s.displayCycle=Math.floor(position/next.length);
        notify();r.frame=requestAnimationFrame(animate);
      };animate();
    }catch(error){if(!r.alive||token!==r.attempt)return;s.starting=false;s.running=false;r.audio.stop();s.session='尚未開始';message(error.message,true);notify();}
  }
  useEffect(()=>{
    const r={audio:new RhythmAudio(),held:new Set(),attempt:0,frame:null,alive:true};runtime.current=r;
    const lifetime=new AbortController(),listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:lifetime.signal});
    listen(window,'keydown',event=>{
      if(event.defaultPrevented||s.selectOpen)return;
      if(event.code==='Escape'){
        if(s.menu){s.menu=null;notify();}
        stop();return;
      }
      if(!s.running||s.menu||!acceptsPracticeKey(event)||r.held.has(event.code))return;
      const hand=handForCode(event.code);if(!hand)return;
      event.preventDefault();r.held.add(event.code);s.practice.tap(hand,(r.audio.now-s.origin)*1000);notify();
    });
    listen(window,'keyup',event=>r.held.delete(event.code));
    listen(window,'blur',()=>stop('視窗失焦，練習已中止'));
    listen(document,'visibilitychange',()=>{if(document.hidden)stop('頁面隱藏，練習已中止');});
    r.audio.onInterrupt=()=>stop('音訊暫停，練習已中止');
    return ()=>{
      r.alive=false;++r.attempt;s.starting=false;s.running=false;
      lifetime.abort();cancelAnimationFrame(r.frame);r.held.clear();r.audio.onInterrupt=()=>{};r.audio.stop();
      if(r.audio.context)void r.audio.context.close().catch(()=>{});
    };
  },[]);
  return {state:s,score:s.history.current,notify,change,start,stop,updatePlayback,updateVolume,
    openRhythms,saveNamedRhythm,loadNamedRhythm,deleteNamedRhythm,
    set:(key,value)=>{s[key]=value;notify();},
    select:(hand,event,fragmentStart=event.start)=>{if(s.running||s.starting)return;s.cursor={hand,position:event.kind==='gap'?fragmentStart:event.start,groupId:event.groupId};s.selectedId=event.id;notify();},
    setHand:hand=>{s.cursor={...s.cursor,hand,groupId:null};s.selectedId=null;notify();},
    move:direction=>{
      const events=timeline(s.history.current,s.cursor.hand),boundaries=[...events.map(e=>({position:e.start,id:e.id,groupId:e.groupId})),{position:cycleLength(s.history.current),id:null,groupId:null}];
      const next=direction>0?boundaries.find(e=>compare(e.position,s.cursor.position)>0):boundaries.findLast(e=>compare(e.position,s.cursor.position)<0);
      if(next){s.cursor.position=next.position;s.cursor.groupId=next.groupId;s.selectedId=next.id;notify();}
    },
    home:()=>{s.cursor.position=q(0);s.cursor.groupId=null;s.selectedId=null;notify();},
    write:denominator=>{
      if(s.running||s.starting)return;
      try{
        const result=writeAt(s.history.current,s.cursor.hand,s.cursor.position,denominator,!s.rest,s.dots,s.cursor.groupId);
        if(result.requiresConfirmation&&!window.confirm('覆寫目前手別此範圍的既有內容？可復原。'))return;
        if(change(()=>result.score,'已輸入，游標已前進。'))advanceCursor(result.end);
      }catch(error){message(error.message,true);notify();}
    },
    insertTuplet:(a,n,base)=>{
      if(s.running||s.starting)return;
      try{if(s.cursor.groupId)throw Error('請選連音群組外的位置，不支援巢狀連音');
        const result=replaceAt(s.history.current,s.cursor.hand,s.cursor.position,[tuplet(a,n,base)]);
        if(result.requiresConfirmation&&!window.confirm('覆寫目前手別此範圍的既有內容？可復原。'))return;
        if(change(()=>result.score,'已輸入連音，游標已移到整組後方。')){s.menu=null;advanceCursor(result.end);}
      }catch(error){message(error.message,true);notify();}
    },
    remove:()=>{
      if(!s.selectedId){message('先點選要刪除的事件。',true);notify();return;}
      const events=timeline(s.history.current,s.cursor.hand),i=events.findIndex(e=>e.id===s.selectedId),previous=events.slice(0,i).findLast(e=>e.kind!=='gap');
      if(change(()=>deleteEvent(s.history.current,s.cursor.hand,s.selectedId),'已刪除，保留原本時間；已選取前一事件。')){
        s.cursor.position=previous?.start??q(0);s.cursor.groupId=previous?.groupId??null;s.selectedId=previous?.id??null;s.focusEvent=previous?.id??null;normalizeCursor();notify();
      }
    },
    tie:()=>{if(!s.selectedId){message('先點選延音起點。',true);notify();return;}change(()=>tieEvent(s.history.current,s.cursor.hand,s.selectedId),'已切換延音線；續音不重複計分。');},
    addMeasure:()=>change(()=>resizeMeasures(s.history.current,s.history.current.measures+1),'已為兩手新增一個空白小節。'),
    removeMeasure:()=>{try{if(removalNeedsConfirmation(s.history.current)&&!window.confirm('刪除末小節及其中內容？可復原。'))return;change(()=>resizeMeasures(s.history.current,s.history.current.measures-1),'已刪除末小節。');}catch(error){message(error.message,true);notify();}},
    meter:(n,d)=>change(()=>changeMeter(s.history.current,n,d),'拍號已更新，事件絕對時間保持不變。'),
    feel:feel=>change(()=>validateScore({...s.history.current,feel}),'演奏方式已更新；原譜音值與 BPM 不變。'),
    timing:(grouping,d,dots)=>change(()=>validateScore({...structuredClone(s.history.current),grouping,tempoUnit:noteDuration(d,dots)}),'重音分組與 BPM 單位已更新。'),
    swap:()=>change(()=>({...s.history.current,left:s.history.current.right,right:s.history.current.left}),'已交換兩手，拍號與小節數不變。'),
    clear:()=>{if(window.confirm('清空兩手內容？保留拍號與小節數，可復原。'))change(()=>clearScore(s.history.current),'樂段已清空。');},
    history:command=>{if(s.running||s.starting)return;s.history[command]();persist();s.cursor.groupId=null;s.selectedId=null;s.practice=null;s.summary=null;normalizeCursor();message(command==='undo'?'已復原。':'已重做。');notify();},
  };
}
