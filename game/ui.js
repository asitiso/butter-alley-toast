(()=> {
  const {days,menus,labels,config,stage}=Bakery;
  const shapes={
    sound:'<path d="M4 9h4l5-4v14l-5-4H4zM16 8q5 4 0 8m2-11q8 7 0 14"/>',mute:'<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6m0-6-5 6"/>',
    book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9q.5-4 4-2 3 2-.5 4.4-1 .5-1 2M12 17h.01"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',pause:'<path stroke-width="3.5" d="M8 5v14m8-14v14"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m4 12 5 5L20 6"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    ticket:'<path d="M4 3h16v18l-3-2-2 2-3-2-3 2-2-2-3 2zM8 8h8M8 12h6"/>',
    fire:'<path d="M12 2c2 6 7 7 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8q0 4 2 4 3-3 1-9z"/>',
    paw:'<ellipse cx="6" cy="8" rx="2" ry="3"/><ellipse cx="12" cy="5.5" rx="2" ry="3"/><ellipse cx="18" cy="8" rx="2" ry="3"/><path d="M5 17c0-3 5-7 7-7s7 4 7 7-3 3-7 2c-4 1-7 1-7-2z"/>'
  };
  const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[k]||''}</svg>`;
  const artKey=k=>window.ToastCatalog.artwork[k]||k;
  const img=(key,alt='',cl='')=>`<img class="${cl}" src="art/${artKey(key)}.webp" alt="${alt}" draggable="false">`;
  const num=n=>String(n).padStart(2,'0');
  function shiftTime(total,compact=false) {
    const minutes=Math.floor(total/60), rest=total%60;
    if(!minutes)return total+'초';
    if(compact)return minutes+':'+num(rest);
    return minutes+'분'+(rest?' '+rest+'초':'');
  }
  function home(day,profile,resume) {
    const cfg=days[day], cleared=profile.records.filter(r=>r?.stamps>0).length;
    const current=resume?config(profile.shift):cfg;
    const newDishes=cfg.additions.map(id=>{
      const r=menus[id];
      return `<span>${img(r.picture||r.base)}${r.name}</span>`;
    }).join('');
    const stages=days.map((d,i)=>{
      const locked=i>profile.unlocked,stars=profile.records[i]?.stamps||0;
      return `<button data-act="day" data-value="${i}" aria-label="${i+1}단계 ${d.name}${locked?' 잠김':''}" aria-pressed="${i===day}" ${locked?'disabled':''}><b>${num(i+1)}</b><small>${locked?icon('lock'):stars?'★'.repeat(stars):'도전'}</small></button>`;
    }).join('');
    return `<section class="poster"><div class="poster-art" role="img" aria-label="앞치마를 두른 고양이 버터가 토스트를 굽는다"></div><div class="poster-copy"><div class="english"><span></span>BUTTER ALLEY TOAST<span></span></div><h1>버터골목<br><em>토스트</em><i class="spark">✦</i></h1><p>${resume?`‘${current.name}’ 영업 중 · ${profile.shift.served}/${current.goal}건 배달`:`${cfg.name} · 주문 메뉴 ${cfg.pool.length}종 · ${shiftTime(cfg.seconds)} 안에 손님 ${cfg.goal}명에게 건네요.`}</p><button id="start" class="primary" data-act="start">${resume?(profile.shift.retryReady?(day+1)+'단계 다시 시작':'영업 이어하기'):(day+1)+'단계 시작'}${icon('arrow')}</button></div></section>
    <section class="journal stage-journal"><div class="section-title"><h2>${icon('book')} ${day+1}단계 새 메뉴</h2><span>${cleared} / ${days.length}단계 완료</span></div><div class="new-dishes">${newDishes}</div><details class="stage-map"><summary>단계 기록 보기</summary><div class="stage-grid">${stages}</div></details></section>
    <button class="trial-banner" data-act="trials"><span class="trial-seal">${img('trial-clock')}</span><span><strong>세 주문 챌린지</strong><small>${Object.keys(profile.trialRuns).length?'진행 중인 코스 이어하기':'세 주문을 건네고 내 기록에 도전해요'}</small></span>${icon('arrow')}</button><button data-act="daily" class="text-btn stage-daily">${icon('fire')} 오늘의 러시 ${icon('arrow')}</button>`;
  }
  function station(s) {
    const cfg=config(s);

    return `<div class="shift-bar${s.trial?' trial-shift':s.dailyKey?' rush-shift':''}"><div><small>${s.trial?'기록전':s.dailyKey?'DAILY RUSH':`${s.day+1}단계`}</small><h1>${cfg.name}</h1></div><div class="meters"><span>${icon('clock')}<b id="clock"></b></span><span>${icon('ticket')}<b id="served"></b></span><button class="round" data-act="pause" aria-label="잠시 멈추기">${icon('pause')}</button></div></div>
    <div class="station"><section class="window"><div class="alley${cfg.pair?' evening':''}" role="group" aria-label="${cfg.pair?'등불이 켜진 저녁':'아침'} 골목, 토스트 가게 밖으로 이어진 손님 줄"><div id="queueLine" class="queue-line"></div><span id="queueSpeech" class="queue-speech" aria-live="polite"></span></div><div class="rail"></div><article class="order" id="order"></article><div class="next-order" id="next"></div><div class="scoreline">${s.trial?'<span id="pace"></span>':'<span>매출 점수 <b id="points"></b></span><span>연속 주문 <b id="combo"></b></span>'}</div></section>
    <section class="bench"><div class="bench-heading"><h2>${icon('fire')} 버터 철판</h2><span>노릇해지면 꺼내요</span></div>
    <div id="portionShelf" class="portion-shelf" hidden></div><div class="griddle"><canvas id="panArt" aria-hidden="true"></canvas>${s.pans.map((_,i)=>`<button class="pan" data-act="pan" data-value="${i}"><span class="pan-label" id="pan${i}"></span></button>`).join('')}</div>
    <div class="prep"><div class="board" id="board"></div><div class="pack"><div class="pack-label"><small>포장대</small><span id="bag" hidden>${img('wrapped')} 첫 장 포장 완료</span></div><div id="tip" aria-live="polite"></div><button class="primary" data-act="serve"><span id="serveLabel">포장해서 건네기</span> ${icon('arrow')}</button></div></div>
    <div class="topping-head"><h2>재료통</h2><span>한 번 더 누르면 빼기</span></div><div class="bins" id="bins"></div></section></div>`;
  }
  function ingredients(s) {
    const cur=s.queue[0], rec=menus[Bakery.activeMenu(cur)], cfg=config(s);
    let available=[];
    if(!rec.portion){
      if(s.campaign){
        const pantry=cfg.pantry;
        const other=pantry.filter(key=>!rec.items.includes(key));
        const slots=6-rec.items.length-Number(!!rec.side)-Number(!!cur.drink);
        const extraCount=Math.min(slots,other.length,cfg.level<4?0:cfg.level<11?1:2);
        const selected=new Set(rec.items);
        for(let i=0;i<extraCount;i++)selected.add(other[(cur.menu+i)%other.length]);
        available=pantry.filter(key=>selected.has(key));
      } else {
        available=rec.group!==undefined?[...new Set([...rec.items,'cheese'])]:
          Object.keys(labels).filter(key=>cfg.pool.some(id=>menus[id].items.includes(key)));
      }
    }
    if(s.pans.length===4)available=available.filter(key=>!Bakery.isEgg(key)&&key!=='bacon');
    const bins=available.map(k=>`<button data-act="topping" data-value="${k}">${img(k)}<span>${labels[k]}</span></button>`);
    if(rec.side)bins.push(`<button data-act="side">${img('tots')}<span>팝 담기</span></button>`);
    if(cfg.drink||cur.drink)bins.push(`<button data-act="juice" class="juice-bin">${img(drinkArt(rec))}<span id="juiceText"></span></button>`);
    return bins.join('');
  }
  function portionShelf(s) {
    const cur=s.queue[0],rec=menus[cur.menu];
    const choices=(s.campaign?config(s).pool:Bakery.catalogIds).map(i=>menus[i]).filter(r=>r.group===rec.group);
    const index=choices.indexOf(rec), start=(index-Math.min(index,cur.id%3));
    return choices.slice(0,3).map((_,n)=>{
      const item=choices[(start+n)%choices.length];
      return `<button data-act="portion" data-value="${item.base}">${img(item.base)}<span>${item.name}</span></button>`;
    }).join('');
  }
  const drinkArt=rec=>rec.drinkName==='콜라'?'soda':rec.drinkName?'coffee':'juice';
  const guests=[
    {key:'commuter',name:'유진',hurry:'빨리 부탁해요!'},
    {key:'neighbor',name:'영수',hurry:'내 토스트 다 됐어요?'},
    {key:'student',name:'소라',hurry:'저 곧 수업이에요!'},
    {key:'grandma',name:'순자',hurry:'따뜻할 때 좀 주세요!'},
    {key:'worker',name:'민호',hurry:'곧 일하러 가야 해요!'},
    {key:'reader',name:'은지',hurry:'제 것도 곧 나와요?'}
  ];
  function guest(id){return guests[(id-1)%guests.length];}
  function drawLine(line,s,late,servedId) {
    const firstId=s.queue[0].id, count=(s.trial || config(s).lineSize)?s.queue.length:5;
    const key=firstId+':'+late;
    if(line.dataset.state===key)return;
    line.dataset.state=key;
    const people=new Map([...line.querySelectorAll('.queue-person:not(.leaving)')].map(person=>[Number(person.dataset.id),person]));
    for (const [id,person] of people) {
      if(id>=firstId && id<firstId+count)continue;
      if(person.dataset.place!=='0'){person.remove();continue;}
      if(id===servedId)person.src='art/'+guest(id).key+'-happy.webp';
      person.alt='';
      person.classList.add('leaving');
      person.addEventListener('animationend',()=>person.remove(),{once:true});
    }
    for(let place=0;place<count;place++){
      const id=firstId+place, who=guest(id);
      let person=people.get(id);
      if(!person){
        person=new Image();
        person.className='queue-person';
        person.dataset.id=id;
        person.draggable=false;
        if(people.size)person.classList.add('arriving');
        line.append(person);
      }
      const mood=place===0&&late?'late':'wait';
      person.dataset.place=place;
      person.dataset.mood=mood;
      person.alt=place===0?who.name:'';
      const src='art/'+who.key+'-'+mood+'.webp';
      if(person.getAttribute('src')!==src)person.src=src;
    }
    const speech=late?guest(firstId).hurry:'';
    const bubble=line.nextElementSibling;
    if(bubble.textContent!==speech)bubble.textContent=speech;
  }
  function ticket(s,late) {
    const cur=s.queue[0], rec=menus[Bakery.activeMenu(cur)], who=guest(cur.id);
    const pair=cur.second!==undefined;
    const orderLabel=pair?'두 장 주문':'주문표';
    const next=pair
      ? `<p class="pair-next">${cur.packed?`✓ ${menus[cur.menu].name} 포장 완료`:`이어서 ${menus[cur.second].name}`}</p>`
      : '';
    const step=pair?`<span class="pair-step">${cur.packed?'2 / 2':'1 / 2'}</span>`:'';
    return `<div class="order-no"><span>${icon('ticket')} ${orderLabel}</span><b>NO. ${String(cur.id).padStart(3,'0')}</b></div><div class="ticket-body">${img(who.key+'-'+(late?'late':'wait'),who.name,'guest')}<div><h2>${rec.name}${cur.drink&&!pair&&!rec.drinkName?' 세트':''}${step}</h2><div class="order-items">${Bakery.filling(s,rec).map(k=>`<span class="req ${s.plate?.items.includes(k)?'picked':''}">${img(k)}${labels[k]}</span>`).join('')}${rec.side?`<span class="req ${cur.sideReady?'picked':''}">${img('tots')}감자 팝</span>`:''}${cur.drink?`<span class="req ${s.juice>=2.5?'picked':''}">${img(drinkArt(rec))}${rec.drinkName||'주스'}</span>`:''}</div>${next}</div></div>${s.trial?'':'<div class="patience"><i id="patience"></i></div>'}`;
  }
  const sprite={};
  for(const key of ['bread','golden','burnt','bagel','brioche','egg','bacon']) { const im=new Image(); im.src=`art/${key}.webp`; sprite[key]=im; }
  function drawPan(canvas,s) {
    const ctx=canvas.getContext('2d'), rect=canvas.getBoundingClientRect(), ratio=Math.min(window.devicePixelRatio||1,2);
    const W=rect.width,H=rect.height;
    if(!W||!H)return;
    if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);
    // Cast iron, seasoning marks and a rivet in each corner.
    const metal=ctx.createLinearGradient(0,0,0,H);metal.addColorStop(0,'#4d514c');metal.addColorStop(.7,'#3b403b');metal.addColorStop(1,'#343932');ctx.fillStyle=metal;ctx.fillRect(0,0,W,H);
    for(let i=0;i<85;i++){const x=(i*59.141)%W,y=(i*42.57)%H;ctx.fillStyle=i%2?'#ffffff0b':'#231e1c20';ctx.fillRect(x,y,3+i%8,1);}
    for(const x of [7,W-7])for(const y of [7,H-7]){ctx.fillStyle='#a59e89';ctx.beginPath();ctx.arc(x,y,2.3,0,Math.PI*2);ctx.fill();}
    s.pans.forEach((time,i)=>{
      const slotWidth=W/s.pans.length, x=slotWidth*(i+.5), y=H*.4, phase=stage(s,time);
      if(phase==='empty'){
        ctx.strokeStyle='#bcb89c77'; ctx.lineWidth=1.6;ctx.setLineDash([5,5]);
        ctx.beginPath();ctx.ellipse(x,y,Math.min(48,slotWidth*.33),H*.21,0,0,2*Math.PI);ctx.stroke();ctx.setLineDash([]);
        ctx.strokeStyle='#e4d7b4';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);ctx.moveTo(x,y-6);ctx.lineTo(x,y+6);ctx.stroke();return;
      }
      const base=menus[Bakery.activeMenu(s.queue[0])].base;
      const special=i>=2||base==='bagel'||base==='brioche';
      const im=sprite[i>=2?Bakery.panFood(s,i):special?base:phase==='raw'?'bread':phase==='burnt'?'burnt':'golden'];
      const width=Math.min(H*.80,slotWidth*.84), height=width*.83;
      if(im.complete&&im.naturalWidth){ctx.save();if(i>=2 && phase==='raw')ctx.globalAlpha=.47+.53*Math.min(1,time/config(s).interval);if(special)ctx.filter=phase==='burnt'?'brightness(.38) sepia(.6)':phase==='raw'?'saturate(.6) brightness(1.13)':'none';ctx.drawImage(im,x-width/2,y-height*.48,width,height);ctx.restore();}
      if(!special&&phase==='raw'&&sprite.golden.complete&&sprite.golden.naturalWidth){ctx.globalAlpha=Math.min(.87,time/config(s).interval);ctx.drawImage(sprite.golden,x-width/2,y-height*.48,width,height);ctx.globalAlpha=1;}
      if(phase!=='raw'){ctx.strokeStyle=phase==='burnt'?'#bfbaa5':'#fff4c1';ctx.lineWidth=2;
        for(let j=0;j<3;j++){const sway=Math.sin(s.elapsed*4+time*3+j)*3;const left=x-13+j*13;ctx.beginPath();ctx.moveTo(left,y-height*.3);ctx.bezierCurveTo(left-6,y-height*.45,left+sway+4,y-height*.45,left+sway,y-height*.57);ctx.stroke();}}
      const gaugeW=Math.min(84,slotWidth*.70),gY=H*.71;ctx.fillStyle='#262a25';ctx.fillRect(x-gaugeW/2,gY,gaugeW,4);ctx.fillStyle=phase==='burnt'?'#e58a6d':phase==='raw'?'#e8be69':'#a8d584';ctx.fillRect(x-gaugeW/2,gY,gaugeW*Math.min(1,time/config(s).interval),4);
    });
  }
  const seconds = tenths => (tenths / 10).toFixed(1) + '초';
  const pace = difference => difference === 0 ? '최고 기록과 같아요' : seconds(Math.abs(difference)) + (difference < 0 ? ' 빨라요' : ' 늦어요');
  const trialArt = { morning:'cat', picnic:'bunny', lantern:'pup' };
  function courses(profile) {
    return `<div class="course-intro">${img('trial-clock')}<p class="description">철판이나 주스를 처음 누르면 시간을 재요. 세 주문을 모두 건네면 내 기록이 돼요.</p></div><div class="course-list">${Object.entries(Bakery.trials).map(([key,course])=>{
      const record=profile.trialBest[key], run=profile.trialRuns[key];
      const feature=course.pair?'두 장 포장과 주스':course.drink?'토스트와 주스':run?.pans.length===2?'철판 두 칸':'빵과 달걀 굽기';
      return `<button class="course course-${key}" data-act="course" data-value="${key}"><span class="course-portrait">${img(trialArt[key]+'-wait')}</span><span class="course-copy"><b>${course.name}</b><small>${feature}</small>${record?`<small>최고 ${seconds(record.total)}</small>`:''}</span><span class="course-link">${run?`이어서<br>${run.served}/3`:icon('arrow')}</span></button>`;
    }).join('')}</div>`;
  }
  function trialReceipt(s, old, best) {
    const time=s.splits.at(-1), diff=old ? time-old.total : 0;
    const headline=!old?'첫 기록 완성!':diff<0?'최고 기록 경신!':diff===0?'최고 기록과 동률!':'세 주문 배달 완료!';
    const rows=Bakery.trials[s.trial].tickets.map((t,i)=>`<div><dt>${i+1}. ${menus[t.menu].name}${t.second!==undefined?' 외 1장':''}${t.drink?' + 주스':''}</dt><dd>${seconds(s.splits[i])}</dd></div>`).join('');
    return `<section class="receipt trial-receipt"><div class="receipt-head"><span class="trial-prize">${img('trial-clock')}${img(trialArt[s.trial]+'-happy')}</span><small>${Bakery.trials[s.trial].name} · 세 주문 챌린지</small><h1>${headline}</h1></div><div class="receipt-total"><span>완주 시간</span><b>${seconds(time)}</b></div><p>${old?(diff===0?'지난 최고 기록과 같은 시간이에요.':'이전 최고보다 '+pace(diff)+'.'):'다음 도전부터 이번 기록과 비교해요.'} 내 최고 ${seconds(best.total)}</p><h2>주문을 건넨 시각</h2><dl>${rows}</dl><div class="result-buttons"><button class="soft" data-act="otherCourses">코스 선택</button><button class="primary" data-act="trialRetry">다시 도전 ${icon('arrow')}</button></div><button class="text-btn trial-home" data-act="lobby">가게로</button></section>`;
  }
  window.BakeryUI={home,station,ticket,drawPan,icon,img,artKey,ingredients,portionShelf,num,guest,drawLine,courses,trialReceipt,seconds,shiftTime,pace};
})();
