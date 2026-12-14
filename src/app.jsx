import React from 'react';
import {value,cycleLength,barLength,equal} from './score-time.js';
import {useEditor} from './use-editor.js';
import {Toolbar} from './toolbar.jsx';
import {Feedback} from './feedback.jsx';
import {Score} from './score-view.jsx';
import {Button,Field,EditorContext} from './ui-controls.jsx';
import {TooltipProvider} from './components/ui/tooltip.jsx';
const names={left:'左手',right:'右手'},labels={early:'提早',late:'延後',accurate:'準確',extra:'未配對',miss:'漏打'};
function Results({summary}) {
  return <><table><thead><tr><th>範圍</th><th>命中</th><th>漏打</th><th>多打</th><th>平均誤差</th></tr></thead><tbody>{[['all','整體'],['left','左手'],['right','右手']].map(([key,label])=><tr key={key}><th>{label}</th><td>{summary[key].hit}</td><td>{summary[key].miss}</td><td>{summary[key].extra}</td><td>{summary[key].meanError===null?'無命中':`${Math.round(summary[key].meanError)} ms`}</td></tr>)}</tbody></table><p>多打指未配對敲擊；尚未到期的目標不算漏打。</p></>;
}
export function App() {
  const editor=useEditor(),{state:s,score}=editor;
  const bar=value(barLength(score)),position=value(s.cursor.position);
  const cursorLabel=equal(s.cursor.position,cycleLength(score))?'樂段終點，請新增小節':`${names[s.cursor.hand]} · 第 ${Math.floor(position/bar)+1} 小節 · ${Number((position%bar).toFixed(3))} 四分單位${s.cursor.groupId?' · 連音內':''}`;
  const selectedList=s.cursor.groupId?score[s.cursor.hand].find(node=>node.id===s.cursor.groupId)?.children??[]:score[s.cursor.hand];
  const selectedIndex=selectedList.findIndex(node=>node.id===s.selectedId),selected=selectedList[selectedIndex];
  const canDelete=selected&&selected.kind!=='gap';
  const canTie=selected?.kind==='hit'&&selectedList[selectedIndex+1]?.kind==='hit';
  const cycle=s.feedbackCycle==='previous'?Math.max(0,s.displayCycle-1):s.displayCycle;
  return <EditorContext.Provider value={editor}><TooltipProvider><main className="shell">
    <header className="masthead flex items-center justify-between"><a className="brand" href="/">節奏練習<span>Rhythm Practice</span></a><span className="edition">RHYTHM STUDIO / 自己的節奏</span><span id="storage-status" role="status" className={s.storageError?'error':''}>{s.storageStatus}</span></header>
    <Toolbar editor={editor}/>
    <div className="studio">
      <section className="panel workspace" aria-labelledby="editor-title"><div className="section-head flex items-center justify-between"><div><p className="eyebrow">01 / COMPOSE</p><h1 id="editor-title">編排你的節奏</h1></div><span id="meter-label" className="meter">{score.meter.numerator}/{score.meter.denominator} · {score.measures} 小節循環</span></div><p id="feel-indication">{score.feel==='swing'?'Swing 2:1 · 八分長短拍；含連音的同手整個四分音符拍維持 Straight。':'Straight · 等分演奏'}</p>
        <Score editor={editor}/><div className="cursor-bar edit-toolbar"><div className="cursor-navigation"><Button id="cursor-back" disabled={s.running||s.starting} aria-label="游標移至前一事件" onClick={()=>editor.move(-1)}>←</Button><Button id="cursor-forward" disabled={s.running||s.starting} aria-label="游標移至下一事件" onClick={()=>editor.move(1)}>→</Button><Button id="cursor-start" disabled={s.running||s.starting} onClick={editor.home}>回到起點</Button></div><strong id="cursor-label">{cursorLabel}</strong><div className="selection-actions"><Button id="delete-event" disabled={s.running||s.starting||!canDelete} onClick={editor.remove}>刪除選取</Button><Button id="tie-event" disabled={s.running||s.starting||!canTie} aria-pressed={!!selected?.tieNext} onClick={editor.tie}>延音線</Button><Button id="add-measure" disabled={s.running||s.starting} onClick={editor.addMeasure}>＋ 小節</Button></div></div><p id="editor-message" className={`message ${s.error?'error':''}`} role="status">{s.message}</p><p className="tie-help">跨小節長音會自動連接；只敲第一個音。上方「延音線」可連接相鄰音符。</p>
      </section>
      <section className={`session-strip ${s.summary?'show-results':''}`} id="practice" data-time-ms={s.time} aria-label="練習狀態"><div className="session-overview"><strong id="session-state" role="status">{s.session}</strong><span id="cycle">{s.running&&s.practice?.tempo.beatAt(s.time)<0?'四拍後開始':s.practice?`第 ${s.displayCycle+1} 輪 · ∞`:'無限循環 ∞'}</span><span className="key-guide">左手 QWERT / ASDFG / ZXCVB · 右手 YUIOP / HJKL / NM</span></div>
        <div className="feedback-grid">{['left','right'].map(hand=>{const result=s.practice?.latest[hand];return <div className={`feedback ${hand}`} key={hand}><span>{names[hand]}</span><strong id={`feedback-${hand}`}>{result?labels[result.kind]:'等待敲擊'}</strong><small id={`offset-${hand}`}>{result?result.offsetMs===undefined?'位置已留在時間軸':`${result.offsetMs>=0?'+':''}${Math.round(result.offsetMs)} ms`:s.running?'聽四拍預備':`${hand==='left'?'左':'右'}側字母鍵`}</small></div>;})}</div>
        <section id="results" hidden={!s.summary} aria-labelledby="results-title"><h2 id="results-title">截至停止時的結果</h2><div id="summary">{s.summary&&<Results summary={s.summary}/>}</div><Button id="back-to-practice" onClick={()=>editor.set('summary',null)}>返回練習</Button></section>
      </section>
    </div>
    <section className="panel feedback-history" aria-labelledby="feedback-title"><div className="feedback-heading flex items-center justify-between"><div><p className="eyebrow">02 / SEE YOUR TIMING</p><h2 id="feedback-title">看見每一次敲擊</h2></div><Field label="檢視輪次" id="feedback-cycle" value={s.feedbackCycle} onChange={value=>editor.set('feedbackCycle',value)} items={[{value:'latest',label:'最新輪次'},{value:'previous',label:'上一輪'}]}/><span id="feedback-caption">{s.practice?`第 ${cycle+1} 輪 · 保留最新兩輪及最多 2048 個未配對標記`:'開始練習後，標記留在時間軸上。'}</span></div><Feedback editor={editor}/><p className="feedback-legend">● 目標　│ 實際敲擊　連線：提早／延後　× 漏打　＋ 未配對（統計為多打）</p></section>
    <p className="hardware-note">誤差以瀏覽器收到按鍵的時間計算；藍牙與鍵盤硬體會影響結果。清除網站資料會刪除樂段，且不會跨裝置同步。</p>
  </main></TooltipProvider></EditorContext.Provider>;
}
