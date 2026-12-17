import {swingPosition} from './swing.js';
const EPSILON=1e-9;
function lowerBound(events,position) {
  let lo=0,hi=events.length;
  while(lo<hi) {const mid=(lo+hi)>>>1;if(events[mid].onset<position-EPSILON) lo=mid+1;else hi=mid;}
  return lo;
}
function pulses(from,to,step,emit) {
  for(let i=Math.floor(from/step)-1;i*step<to;i++) if(i*step>=from) emit(i*step);
}
export function soundEvents(practice,from,to,mode,subdivision=2) {
  const result=[],unit=practice.unit;
  if (from<0) pulses(Math.max(from,-4*unit),Math.min(to,0),unit,position=>result.push({position,frequency:position===-4*unit?1100:800,volume:.125}));
  from=Math.max(0,from);
  if (to<=from) return result;
  if (['left','right','both'].includes(mode)) {
    for (const hand of ['left','right']) {
      if (mode!=='both' && mode!==hand) continue;
      const events=practice.pattern[hand];
      if (!events.length) continue;
      const firstCycle=Math.floor(from/practice.length),lastCycle=Math.floor(to/practice.length);
      for(let cycle=firstCycle;cycle<=lastCycle;cycle++) {
        const base=cycle*practice.length;
        for(let i=lowerBound(events,from-base);i<events.length && base+events[i].onset<to;i++) {
          if(base+events[i].onset<from)continue;
          result.push({position:base+events[i].onset,frequency:hand==='left'?330:660,volume:.125});
        }
      }
    }
  } else {
    const clicks=new Map();
    const addClick=(position,accent=false)=>{
      const key=Math.round(position*1e9);
      const previous=clicks.get(key);
      clicks.set(key,{position,frequency:accent||previous?.frequency===1100?1100:800,volume:.125});
    };
    if (mode==='subdivision') {
      if (![2,3,4].includes(subdivision)) throw Error('固定細分須為 2、3、4');
      if(practice.score.feel==='swing' && subdivision===2 && unit===1) {
        const first=Math.floor(from),last=Math.floor(to);
        for(let quarter=first;quarter<=last;quarter++)for(const fraction of [0,.5]) {
          const position=swingPosition(quarter+fraction);
          if(position>=from && position<to)addClick(position,fraction===0);
        }
      } else pulses(from,to,unit/subdivision,position=>addClick(position,Math.abs(position/unit-Math.round(position/unit))<EPSILON));
    } else if (mode==='beat') {
      pulses(from,to,unit,position=>addClick(position));
      const {meter,grouping}=practice.score, bar=meter.numerator*4/meter.denominator;
      let offset=0;
      for(const group of grouping) {
        const shift=offset*4/meter.denominator;
        pulses(from-shift,to-shift,bar,position=>addClick(position+shift,true));
        offset+=group;
      }
    } else throw Error('不支援的提示音模式');
    result.push(...clicks.values());
  }
  return result.sort((a,b)=>a.position-b.position);
}
