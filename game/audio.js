(()=> {
  let ctx, active=true;
  function tone(freq, time, duration, type='sine', gain=.065, end=freq) {
    const osc=ctx.createOscillator(), amp=ctx.createGain(), start=ctx.currentTime+time;
    osc.type=type; osc.frequency.setValueAtTime(freq,start); osc.frequency.exponentialRampToValueAtTime(end,start+duration);
    amp.gain.setValueAtTime(.0001,start); amp.gain.exponentialRampToValueAtTime(gain,start+.012); amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(amp).connect(ctx.destination); osc.start(start); osc.stop(start+duration+.01);
  }
  function play(kind) {
    if (!active || !ctx || ctx.state!=='running') return;
    if (['place','pour','lift','discard'].includes(kind)) {
      const duration=kind==='place' ? .32 : .14;
      const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate), channel=noise.getChannelData(0);
      for(let i=0;i<channel.length;i++) channel[i]=(Math.random()*2-1)*(1-i/channel.length)**2;
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), amp=ctx.createGain();
      src.buffer=noise; filter.type=kind==='pour'?'lowpass':'highpass'; filter.frequency.value=kind==='pour'?1200:3900; amp.gain.value=.17;
      src.connect(filter).connect(amp).connect(ctx.destination); src.start();
    } else if (kind==='perfect'||kind==='served'||kind==='end') {
      (kind==='perfect'?[523,659,784,1047]:[523,659,784]).forEach((f,i)=>tone(f,i*.07,.22,'triangle'));
    } else if (kind==='ready') { tone(932,0,.11); tone(1175,.1,.13); }
    else if (kind==='warning') {tone(280,0,.09,'triangle');tone(220,.12,.12,'triangle');}
    else tone(kind==='added'?580:410,0,.1,'triangle',.055,kind==='added'?780:365);
  }
  window.BakerySound={play, enable(flag){active=flag;}, unlock(){try {ctx ||= new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state==='suspended') ctx.resume().catch(()=>{});} catch {} }};
})();
