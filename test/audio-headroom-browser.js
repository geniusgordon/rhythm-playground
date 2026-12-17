// Run with: agent-browser --session rhythm-audio eval "$(< test/audio-headroom-browser.js)"
(async()=>{
  const {RhythmAudio}=await import('/src/audio.js');
  const {soundEvents}=await import('/src/sound-events.js');
  const {Practice}=await import('/src/practice.js');
  const {blankScore,tuplet}=await import('/src/score-model.js');
  const {fraction}=await import('/src/score-time.js');
  const results=[];
  for(const frequency of [330,660,800,1100]) {
    const context=new OfflineAudioContext(1,38400,192000);
    const audio=new RhythmAudio();audio.setVolume(100);
    const Original=window.AudioContext;
    window.AudioContext=function(){return context;};
    try {await audio.ready().catch(error=>{if(error.name!=='InvalidStateError')throw error;});}
    finally {window.AudioContext=Original;}
    audio.tone(.05,frequency);
    const rendered=await context.startRendering();
    let peak=0,first=-1;
    const data=rendered.getChannelData(0);
    for(let i=0;i<data.length;i++) {
      peak=Math.max(peak,Math.abs(data[i]));
      if(first<0&&Math.abs(data[i])>1e-6)first=i/192000;
    }
    if(!(peak>.20&&peak<.26))throw Error(`Isolated ${frequency} Hz peak ${peak}`);
    if(Math.abs(first-.05)>.0001)throw Error(`Unexpected audio delay: ${first-.05}`);
    results.push({frequency,peakDBFS:Number((20*Math.log10(peak)).toFixed(2)),delayMs:Number(((first-.05)*1000).toFixed(3))});
  }
  for(const dense of [false,true]) {
    const score=blankScore(2,2);
    if(dense)score.tempoUnit=fraction(7);
    for(const hand of ['left','right'])score[hand]=Array.from({length:16},()=>tuplet(7,4,64));
    const practice=new Practice(score,200);
    for(const mode of ['beat','subdivision','left','right','both']) {
      const rate=192000,duration=practice.tempo.timeAt(practice.length*3)/1000+.15;
      const context=new OfflineAudioContext(1,Math.ceil(duration*rate),rate);
      const audio=new RhythmAudio();audio.setVolume(100);
      const Original=window.AudioContext;
      window.AudioContext=function(){return context;};
      try {await audio.ready().catch(error=>{if(error.name!=='InvalidStateError')throw error;});}
      finally {window.AudioContext=Original;}
      if(!audio.master)throw Error('Audio graph did not initialize');
      for(const event of soundEvents(practice,0,practice.length*3,mode,4)) {
        audio.tone(.05+practice.tempo.timeAt(event.position)/1000,event.frequency,event.volume);
      }
      const rendered=await context.startRendering();
      let peak=0,first=-1;
      const data=rendered.getChannelData(0);
      for(let i=0;i<data.length;i++) {
        peak=Math.max(peak,Math.abs(data[i]));
        if(first<0&&Math.abs(data[i])>1e-6)first=i/rate;
      }
      if(first<.05||first>.06)throw Error(`Unexpected audio onset ${first}`);
      if(!(peak>0&&peak<10**(-1/20)))throw Error(`${mode} dense=${dense}: peak ${peak}`);
      results.push({mode,dense,peakDBFS:Number((20*Math.log10(peak)).toFixed(2))});
    }
  }
  return results;
})()
