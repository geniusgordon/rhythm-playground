import React, {useEffect,useState} from 'react';
import {DENOMINATORS,METERS,equal,fraction as q} from './score-time.js';
import {durationLabel} from './duration-label.js';
import {rhythmSymbol,tupletPreview} from './notation-view.js';
import {Button,Field} from './ui-controls.jsx';
import {Popover,PopoverTrigger,PopoverContent} from './components/ui/popover.jsx';
const durations=DENOMINATORS.map(d=>({value:String(d),label:durationLabel(d)}));
function Menu({name,title,editor,children}) {
  const {state:s}=editor;
  return <Popover open={s.menu===name} onOpenChange={open=>editor.set('menu',open?name:null)}>
    <PopoverTrigger asChild><Button id={`${name}-trigger`} disabled={s.running||s.starting}>{title} ▾</Button></PopoverTrigger>
    <PopoverContent className="menu-panel" align="start" sideOffset={8} collisionPadding={12} aria-label={title}>
      <div className="menu-heading"><strong>{title}</strong><Button className="menu-close" onClick={()=>editor.set('menu',null)}>關閉 ×</Button></div>
      {children}
    </PopoverContent>
  </Popover>;
}
function DurationButton({editor,denominator,secondary=false}) {
  const {state:s}=editor,kind=s.rest?'rest':'hit';
  const label=`新增${durationLabel(denominator,s.dots)}${s.rest?'休止符':''}`;
  return <Button id={`duration-${denominator}`} className={`duration-button ${secondary?'secondary-duration':''}`} disabled={s.running||s.starting} aria-label={label} onClick={()=>{editor.write(denominator);if(secondary)editor.set('menu',null);}}>
    <span dangerouslySetInnerHTML={{__html:rhythmSymbol(kind,denominator,s.dots)}}/>
    <span>{durationLabel(denominator).replace('音符','')}</span>
  </Button>;
}
function RhythmLibrary({editor}) {
  const {state:s}=editor,disabled=s.running||s.starting;
  const [name,setName]=useState('');
  return <Popover open={s.menu==='rhythms'} onOpenChange={open=>{editor.set('menu',open?'rhythms':null);if(open)editor.openRhythms();}}>
    <PopoverTrigger asChild><Button id="rhythms-trigger" disabled={disabled}>我的節奏 ▾</Button></PopoverTrigger>
    <PopoverContent className="menu-panel rhythm-library" align="start" sideOffset={8} collisionPadding={12} aria-label="我的節奏">
      <Button className="menu-close" onClick={()=>editor.set('menu',null)}>關閉 ×</Button>
      <form onSubmit={event=>{event.preventDefault();if(editor.saveNamedRhythm(name))setName('');}}>
        <label htmlFor="rhythm-name">名稱<input id="rhythm-name" maxLength={80} required value={name} disabled={disabled} onChange={event=>setName(event.target.value)}/></label>
        <Button type="submit" className="primary" id="save-rhythm" disabled={disabled||!name.trim()}>儲存為新節奏</Button>
      </form>
      <hr/>
      {s.rhythms.length?<><Field label="已存節奏" id="saved-rhythm" value={s.rhythmId} onChange={id=>editor.set('rhythmId',id)} disabled={disabled} items={s.rhythms.map((item,index)=>({value:item.id,label:`${index+1}. ${item.name}`}))}/><Button id="load-rhythm" disabled={disabled||!s.rhythmId} onClick={editor.loadNamedRhythm}>載入</Button><Button id="delete-rhythm" disabled={disabled||!s.rhythmId} onClick={editor.deleteNamedRhythm}>刪除</Button></>:null}
      <p id="rhythm-status" role="status" className={s.rhythmError?'message error':'message'}>{s.rhythmStatus}</p>
      <p>修改只更新草稿，不改已存副本。再次儲存會建立新副本。</p>
      <p>僅儲存在此瀏覽器，不跨裝置同步。清除網站資料會刪除所有節奏。</p>
    </PopoverContent>
  </Popover>;
}
export function Toolbar({editor}) {
  const {state:s,score}=editor,disabled=s.running||s.starting;
  return <section className="command-bar" aria-label="編輯與練習工具列">
    <div className="toolbar-row playback-toolbar" role="group" aria-label="練習控制">
      <div className="transport-actions"><Button id="start" className="primary" disabled={disabled} onClick={editor.start}>開始練習</Button><Button id="stop" disabled={!disabled} onClick={()=>editor.stop()}>停止 · Esc</Button></div>
      <div className="tempo-inline"><Button id="slower" aria-label="降低速度" onClick={()=>editor.updatePlayback({bpm:Math.max(40,Math.min(200,Number(s.settings.bpm)-5))})}>−</Button><label htmlFor="bpm">BPM<input id="bpm" type="number" min="40" max="200" value={s.settings.bpm} onChange={e=>editor.updatePlayback({bpm:e.target.value})}/></label><Button id="faster" aria-label="提高速度" onClick={()=>editor.updatePlayback({bpm:Math.max(40,Math.min(200,Number(s.settings.bpm)+5))})}>＋</Button><span id="bpm-unit-label">{tempoUnitLabel(score)} / BPM</span></div>
      <label className="volume-control" htmlFor="volume">音量<input id="volume" type="range" min="0" max="100" step="1" value={s.settings.volume??75} aria-valuetext={`${s.settings.volume??75}%${s.settings.volume===0?'，靜音':''}`} onChange={event=>editor.updateVolume(Number(event.target.value))}/><output htmlFor="volume">{s.settings.volume??75}%</output></label>
      <div className="audio-controls"><Field label="提示音" id="audio-mode" value={s.settings.mode} onChange={mode=>editor.updatePlayback({mode})} items={[{value:'beat',label:'BPM 拍點＋分組重音'},{value:'subdivision',label:'固定細分'},{value:'right',label:'右手實際節奏'},{value:'left',label:'左手實際節奏'},{value:'both',label:'雙手實際節奏'}]}/>
        {s.settings.mode==='subdivision'&&<Field label="細分" id="audio-division" value={s.settings.subdivision} onChange={v=>editor.updatePlayback({subdivision:Number(v)})} items={[{value:'2',label:score.feel==='swing'&&equal(score.tempoUnit,q(1))?'每拍 2 分 · Swing 2:1':'每拍 2 等分 · Straight'},{value:'3',label:'每拍 3 等分 · Straight'},{value:'4',label:'每拍 4 等分 · Straight'}]}/>}
      </div>
    </div>
    <div className="toolbar-row score-toolbar" role="group" aria-label="樂段管理">
      <span className="score-summary">{score.meter.numerator}/{score.meter.denominator} · {score.measures} 小節 · {score.feel==='swing'?'Swing 2:1':'Straight'}</span>
      <div className="score-actions"><RhythmLibrary editor={editor}/><Menu name="score-settings" title="樂段設定" editor={editor}><ScoreSettings editor={editor}/></Menu></div>
    </div>
    <div className="toolbar-row entry-toolbar" role="group" aria-label="音符輸入工具">
      <div className="entry-target"><span className="toolbar-caption">輸入手別</span><div className="hand-switch" role="group" aria-label="輸入手別">{['right','left'].map(hand=><Button key={hand} id={`hand-${hand}`} disabled={disabled} aria-pressed={s.cursor.hand===hand} onClick={()=>editor.setHand(hand)}>{hand==='right'?'右手':'左手'}</Button>)}</div><div className="history-actions"><Button id="undo" title="復原" disabled={disabled||!s.history.canUndo} onClick={()=>editor.history('undo')}>↶</Button><Button id="redo" title="重做" disabled={disabled||!s.history.canRedo} onClick={()=>editor.history('redo')}>↷</Button></div></div>
      <div className="duration-tools"><span className="toolbar-caption">按音值新增</span><div className="duration-row">{[2,4,8,16].map(d=><DurationButton key={d} editor={editor} denominator={d}/>)}<Menu name="more-notes" title="更多" editor={editor}><p>按音值立即新增，成功後游標前進。</p><div className="extra-durations">{[1,32,64].map(d=><DurationButton key={d} editor={editor} denominator={d} secondary/>)}</div><Field label="附點種類" id="dot-count" value={s.dotCount} disabled={disabled} onChange={value=>{const count=Number(value);editor.set('dotCount',count);if(s.dots)editor.set('dots',count);}} items={[{value:'1',label:'單附點'},{value:'2',label:'雙附點'}]}/><p>種類只改設定。主列附點開關決定是否套用。</p></Menu></div></div>
      <div className="modifier-tools"><Button id="rest-toggle" disabled={disabled} aria-pressed={s.rest} onClick={()=>editor.set('rest',!s.rest)}>休止：{s.rest?'開':'關'}</Button><Button id="dot-toggle" disabled={disabled} aria-pressed={s.dots>0} onClick={()=>editor.set('dots',s.dots?0:s.dotCount)}>{s.dotCount===2?'雙附點':'附點'}：{s.dots?'開':'關'}</Button></div>
      <div className="tuplet-tools"><Button id="insert-triplet" disabled={disabled||!!s.cursor.groupId} aria-label={`新增${durationLabel(s.tripletUnit)}三連音，三個音符`} onClick={()=>editor.insertTuplet(3,2,s.tripletUnit)}>＋ {durationLabel(s.tripletUnit).replace('音符','')}三連音</Button><Menu name="tuplets" title="連音設定" editor={editor}>
        <Field label="三連音單位" id="triplet-unit" value={s.tripletUnit} disabled={disabled} onChange={v=>editor.set('tripletUnit',Number(v))} items={durations}/><p id="triplet-preview">{tupletPreview(3,2,s.tripletUnit)}</p><p>主列三連音新增三個音符，不套用休止或附點開關。</p><hr/>
        <Field label="其他連音" id="ratio" value={s.ratio} disabled={disabled} onChange={v=>editor.set('ratio',v)} items={['2:3','5:4','7:4']}/><Field label="連音單位" id="tuplet-base" value={s.tupletBase} disabled={disabled} onChange={v=>editor.set('tupletBase',Number(v))} items={durations}/><p id="tuplet-preview">{tupletPreview(...s.ratio.split(':').map(Number),s.tupletBase)}</p><Button id="insert-tuplet" disabled={disabled||!!s.cursor.groupId} onClick={()=>editor.insertTuplet(...s.ratio.split(':').map(Number),s.tupletBase)}>＋ 輸入此連音</Button>
      </Menu></div>
    </div>
    <div className="entry-status">{s.cursor.hand==='right'?'右手':'左手'} · {s.cursor.groupId?'連音內覆寫':'游標處輸入'} · {s.rest?'休止符':'音符'} · {s.dots?`${s.dots===2?'雙':'單'}附點`:'無附點'}<span>開關保持設定，直到手動關閉。</span><span id="tempo-status" role="status">{s.tempoStatus}</span></div>
  </section>;
}
const tempoUnits=DENOMINATORS.flatMap(d=>[0,1,2].map(dots=>({value:`${d}:${dots}`,label:durationLabel(d,dots)})));
function tempoUnitValue(score) {
  return tempoUnits.find(item=>{const[d,dots]=item.value.split(':').map(Number);return equal(q(4*(2**(dots+1)-1),d*2**dots),score.tempoUnit);})?.value??'4:0';
}
function tempoUnitLabel(score) {return tempoUnits.find(item=>item.value===tempoUnitValue(score)).label;}
function ScoreSettings({editor}) {
  const {state:s,score}=editor,disabled=s.running||s.starting;
  const meter=`${score.meter.numerator}/${score.meter.denominator}`,appliedGrouping=score.grouping.join('+'),appliedUnit=tempoUnitValue(score);
  const [custom,setCustom]=useState(!METERS.includes(meter)),[numerator,setNumerator]=useState(score.meter.numerator),[denominator,setDenominator]=useState(score.meter.denominator);
  const [grouping,setGrouping]=useState(appliedGrouping),[tempoUnit,setTempoUnit]=useState(appliedUnit);
  useEffect(()=>{setNumerator(score.meter.numerator);setDenominator(score.meter.denominator);setCustom(!METERS.includes(meter));},[meter]);
  useEffect(()=>{setGrouping(appliedGrouping);setTempoUnit(appliedUnit);},[appliedGrouping,appliedUnit]);
  const field=(label,id,value,onChange,items)=><Field label={label} id={id} value={value} onChange={onChange} items={items} disabled={disabled}/>;
  return <>
    {field('拍號','meter-preset',custom?'custom':meter,v=>{if(v==='custom'){setCustom(true);return;}editor.meter(...v.split('/').map(Number));},[...METERS,{value:'custom',label:'自訂'}])}
    {custom&&<div id="custom-meter" className="custom-meter"><label>分子<input id="numerator" type="number" min="1" max="32" disabled={disabled} value={numerator} onChange={e=>setNumerator(e.target.value)}/></label>{field('分母','denominator',denominator,setDenominator,['2','4','8','16'])}<Button id="apply-meter" disabled={disabled} onClick={()=>editor.meter(Number(numerator),Number(denominator))}>套用拍號</Button></div>}
    <label>重音分組<input id="grouping" disabled={disabled} value={grouping} onChange={e=>setGrouping(e.target.value)} aria-label="重音分組，以加號分隔"/></label>
    {field('BPM 單位','tempo-unit',tempoUnit,setTempoUnit,tempoUnits)}<Button id="apply-timing" disabled={disabled} onClick={()=>editor.timing(grouping.trim().split('+').map(Number),...tempoUnit.split(':').map(Number))}>套用分組與單位</Button>
    {field('演奏','feel',score.feel??'straight',editor.feel,[{value:'straight',label:'Straight'},{value:'swing',label:'Swing 2:1'}])}
    <p>拍號與演奏選項立即套用。關閉面板會捨棄未套用的欄位。</p><hr/>
    <Button id="remove-measure" disabled={disabled||score.measures<=1} onClick={editor.removeMeasure}>刪除末小節</Button><Button id="swap" disabled={disabled} onClick={editor.swap}>左右交換</Button><Button id="clear" className="destructive" disabled={disabled} onClick={editor.clear}>清空兩手內容</Button>
  </>;
}
