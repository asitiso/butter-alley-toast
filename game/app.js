(()=> {
  const B=Bakery,U=BakeryUI,A=BakerySound, key='butter-alley-v1';
  const screen=document.querySelector('#screen'),dialog=document.querySelector('#sheet'),content=document.querySelector('#sheetContent');
  const empty=()=>({version:1,unlocked:0,records:[],daily:null,lessonDone:false,sound:true,shift:null,trialRuns:{},trialBest:{}});
  let profile=empty();
  try {const old=JSON.parse(localStorage.getItem(key)); if(old?.version===1 && Array.isArray(old.records)) profile={...profile,...old};} catch {}
  if(profile.shift&&!profile.shift.dailyKey)profile.shift.officialToasts=true;
  const lastDay=B.days.length-1;
  const latestClear=profile.records.findLastIndex(record=>record?.stamps>0);
  profile.unlocked=Math.min(lastDay,Math.max(profile.unlocked,latestClear+1));
  let mode='home',sel=profile.shift?.dailyKey?profile.unlocked:(profile.shift?.day??profile.unlocked),s=profile.shift,modal='',pending=null,notice='',noticeUntil=0,last=performance.now(),banked=0,saveTime=0, ticketKey='',plateKey='', recentServe=false;
  const el=id=>document.getElementById(id);
  const today=()=>{const d=new Date(); return `${d.getFullYear()}-${U.num(d.getMonth()+1)}-${U.num(d.getDate())}`;};
  const fmt=n=>n.toLocaleString('ko-KR');
  function save() {
    if(s && B.isMenuShift(s)) profile.catalogShift=s.ended?null:s;
    else if(s?.trial) {
      if(s.ended) delete profile.trialRuns[s.trial];
      else profile.trialRuns[s.trial]=s;
    } else profile.shift=s&&!s.ended?s:null;
    try{localStorage.setItem(key,JSON.stringify(profile));}catch {}}
  function soundIcon() {
    A.enable(profile.sound); const b=document.querySelector('[data-act=sound]');
    b.innerHTML=U.icon(profile.sound?'sound':'mute'); b.setAttribute('aria-label',profile.sound?'소리 끄기':'소리 켜기'); b.setAttribute('aria-pressed',String(profile.sound));
  }
  document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=U.icon(n.dataset.icon)); soundIcon();
  function home(){mode='home';document.body.dataset.mode=mode;screen.innerHTML=U.home(sel,profile,!!s);window.scrollTo(0,0);}
  function closeSheet(resume=true){if(dialog.open)dialog.close();modal='';
    if(location.hash==='#menu')history.replaceState(history.state,'',location.href.split('#')[0]);
    if(mode==='play'&&s && resume){s.paused=false;last=performance.now();save();}}
  function sheet(type,title,body,buttons='',tools='') {
    modal=type;if(mode==='play'&&s){syncTrial();s.paused=true;save();}
    content.innerHTML=`<div class="sheet-top"><h2 id="sheetTitle"${tools?' tabindex="-1" autofocus':''}>${title}</h2>${tools}<button data-act="close" class="round" aria-label="닫기">${U.icon('close')}</button></div>${body}${buttons?`<div class="sheet-actions">${buttons}</div>`:''}`;
    if(!dialog.open)dialog.showModal();
  }
  function help() {
    sheet('help','버터의 조리 노트',`<ol class="instructions"><li>${U.img('golden')}<div><b>노릇할 때 한 번 더</b><p>빈 철판을 눌러 빵을 올려요. ‘딱 좋아!’가 뜰 때 눌러 포장대로 옮기면 굽기 보너스를 받아요.</p></div></li><li>${U.img('cheese')}<div><b>주문표대로 담기</b><p>재료를 누르면 올라가요. 잘못 담았으면 같은 재료를 한 번 더 눌러 빼세요.</p></div></li><li>${U.img('wrapped')}<div><b>따뜻할 때 건네기</b><p>포장 버튼을 누르거나 포장대의 빵을 위로 밀어요. 주문표 아래 기다림 막대가 40% 넘게 남으면 연속 주문이 쌓여요.</p></div></li><li>${U.img('juice')}<div><b>기다리는 시간 활용하기</b><p>두 번째 철판에 빵을 미리 올려요. 3일차부터는 주스도 미리 따라 둘 수 있어요.</p></div></li><li>${U.img('bread')}<div><b>두 장 주문은 첫 장부터</b><p>6일차부터 첫 장을 미리 포장할 수 있어요. 두 번째 장과 주문한 주스가 준비되면 한꺼번에 건네요.</p></div></li></ol><p class="note">★ 목표 달성 · ★★ 목표보다 1건 더, 연속 3건<br>★★★ 목표보다 2건 더, 목표 절반 이상 황금 굽기, 탄 빵과 떠난 손님 0</p>`,`<button class="primary" data-act="close">알겠어요 ${U.icon('check')}</button>`);
  }
  function book() {
    const saved=profile.catalogShift;
    const resume=saved&&!saved.ended?`<button class="catalog-resume" data-act="resumeMenu" title="${B.menus[B.activeMenu(saved.queue[0])].name}">이어하기</button>`:'';
    const tools=`<input id="menuSearch" type="search" placeholder="메뉴 검색" aria-label="전체 메뉴 검색">${resume}`;
    sheet('book',`전 메뉴 <small class="dish-count">${B.catalogIds.length}종</small>`, `<p class="menu-status" role="status"></p><div class="menu-board"></div>`,'',tools);
    const search=el('menuSearch');
    search.addEventListener('input',()=>showMenuBoard(search.value));
    showMenuBoard('');
    dialog.scrollTop=0;
  }
  function showMenuBoard(query) {
    const normalize=value=>value.replace(/\s+/g,'');
    const term=normalize(query);
    const matches=id=>normalize(B.menus[id].name).includes(term);
    const ids=B.catalogIds;
    const sets=new Map(ids.filter(id=>B.menus[id].setOf).map(id=>[B.menus[id].setOf,id]));
    const tiles=[];
    let hasSingles=false;
    let count=0;
    for(const id of ids.filter(id=>B.menus[id].group===0)){
      const toast=B.menus[id],set=sets.get(toast.name);
      const options=[id,set].filter(option=>option!==undefined && matches(option));
      if(!options.length)continue;
      count+=options.length;
      const caption=U.img(toast.picture)+'<span>'+toast.name+'</span>';
      const ingredients=toast.items.map(k=>B.labels[k]).join(' · ');
      if(options.includes(id))hasSingles=true;
      const single=options.includes(id)
        ? `<button class="dish-main" data-act="pickMenu" data-value="${id}" aria-label="${toast.name}" title="${ingredients}">${caption}</button>`
        : `<label class="dish-main" for="dish-${set}">${caption}</label>`;
      const setButton=options.includes(set)
        ? `<button class="dish-set" id="dish-${set}" data-act="pickMenu" data-value="${set}" aria-label="${B.menus[set].name}" title="${ingredients} + 감자 팝 · 콜라">세트</button>` : '';
      tiles.push(`<article class="toast-tile">${single}${setButton}</article>`);
    }
    const section=(key,title,cards)=>cards.length?`<section class="board-section ${key}" aria-label="${title}"><h3>${title}${key==='toast-board'&&hasSingles?'<small>이름을 누르면 단품</small>':''}</h3><div class="board-grid">${cards.join('')}</div></section>`:'';
    const groups=[['side-board','사이드 · 팩',r=>r.group===2||r.double],['drink-board','음료',r=>r.group===3],['jar-board','소스 · 잼',r=>r.group===4]];
    const extras=groups.map(([key,title,belongs])=>{
      const group=ids.filter(id=>belongs(B.menus[id])&&matches(id));
      count+=group.length;
      return section(key,title,group.map(id=>{
        const r=B.menus[id];
        return `<button data-act="pickMenu" data-value="${id}" aria-label="${r.name}">${U.img(r.picture||r.base)}<span>${r.name}</span></button>`;
      }));
    }).join('');
    content.querySelector('.menu-status').textContent=term?'검색 결과 '+count+'종':'';
    content.querySelector('.menu-board').innerHTML=section('toast-board','토스트',tiles)+extras;
  }
  function startMenu(id) {
    const open=()=>{s=B.open(0,'',false,'',{selectedMenu:id});closeSheet(false);play();};
    const old=profile.catalogShift;
    if(old && !old.ended) {
      pending=open;
      sheet('replace','새 메뉴로 시작할까요?',`<p class="description">‘${B.menus[id].name}’ 주문부터 새로 시작해요. 지금까지 전 메뉴 영업에서 건넨 주문은 ${old.served}건이에요.</p>`,'<button class="soft" data-act="resumeMenu">하던 영업 이어하기</button><button class="primary" data-act="replace">새 메뉴로 시작</button>');
    } else open();
  }
  function play(){
    if(!s)return;mode='play';document.body.dataset.mode=mode; s.paused=false; notice='';recentServe=false; ticketKey='';plateKey='';banked=0;saveTime=0; last=performance.now();
    screen.innerHTML=U.station(s);window.scrollTo(0,0);draw();save();
  }
  function begin(day,dailyKey=''){
    sel=day;s=B.open(day,dailyKey,!profile.lessonDone,'',{officialToasts:true});closeSheet(false);play();
  }
  function courses(){sheet('courses','세 주문 챌린지',U.courses(profile));}
  function startCourse(key, fresh=false){
    s=(!fresh && profile.trialRuns[key]) || B.open(0,'',false,key);
    closeSheet(false);play();
  }
  function leaveTrial(){
    save();s=profile.shift;closeSheet(false);home();
  }
  function daily(){
    const date=today(), score=profile.daily?.date===date?profile.daily.score:0;
    sheet('daily','오늘의 러시',`<div class="daily-cover">${U.img('miso')}<b>${date.replaceAll('-','.')}</b></div><p class="description">60초 동안 골목의 기본 메뉴 여덟 가지를 구워요. 오늘은 다시 도전해도 같은 주문 순서예요.</p><p class="note">오늘 내 최고 점수　${fmt(score)}점</p>`,`<button class="primary" data-act="rushStart">러시 시작 ${U.icon('arrow')}</button>`);
  }
  function replace(task){if(!s){task();return;}pending=task;sheet('replace','새 영업을 열까요?',`<p class="description">진행 중인 영업은 여기서 끝나요. 완료한 날짜와 최고 기록은 보관해요.</p>`,`<button class="soft" data-act="close">돌아가기</button><button class="primary" data-act="replace">새로 시작</button>`);}
  function pause(){sheet('pause','잠깐 쉬어가요',`<div class="pause-art">${U.img('butter')}</div><p class="description">철판과 주문을 잠시 멈췄어요.</p>`,`${s.trial?'<button class="soft" data-act="restartCourse">처음부터</button>':''}<button class="soft" data-act="leave">가게로</button><button class="primary" data-act="close">이어서 굽기 ${U.icon('arrow')}</button>`);}
  function finish(){
    mode='result';document.body.dataset.mode=mode;
    if(B.isMenuShift(s)){
      save();A.play('end');
      screen.innerHTML=`<section class="receipt"><div class="receipt-head">${U.img('wrapped')}<small>전 메뉴 영업</small><h1>오늘의 주문 마감</h1></div><div class="receipt-total"><span>건넨 주문</span><b>${s.served}건</b></div><p>매출 ${fmt(s.score)}점 · 최고 연속 주문 ${s.bestCombo}건</p><div class="result-buttons"><button class="soft" data-act="menuLobby">가게로</button><button class="primary" data-act="book">다른 메뉴 고르기</button></div></section>`;
      window.scrollTo(0,0);return;
    }
    if(s.trial){
      const previous=profile.trialBest[s.trial],total=s.splits.at(-1);
      if(!previous || total<previous.total) profile.trialBest[s.trial]={total,splits:[...s.splits]};
      save(); A.play('end');
      screen.innerHTML=U.trialReceipt(s,previous,profile.trialBest[s.trial]);window.scrollTo(0,0);return;
    }
    const cfg=B.config(s),stars=B.stamps(s),success=stars>0;
    if(s.dailyKey){const old=profile.daily;profile.daily={date:s.dailyKey,score:Math.max(s.score,old?.date===s.dailyKey?old.score:0)};}
    else{const prev=profile.records[s.day];profile.records[s.day]={stamps:Math.max(prev?.stamps||0,stars),score:Math.max(prev?.score||0,s.score)};if(success)profile.unlocked=Math.max(profile.unlocked,Math.min(lastDay,s.day+1));}
    save(); A.play('end');
    const final=!s.dailyKey&&s.day===lastDay&&success, again=s.dailyKey?'러시 다시 도전':'다시 굽기';
    const headline=final?'등불 거리까지 완주!':success&&s.day===4&&!s.dailyKey?'골목 축제 대성공!':success?'오늘도 잘 구웠어요!':'오늘의 영업 마감';
    const scores=[['건넨 주문',`${s.served} / ${cfg.goal}건`],['최고 연속 주문',`${s.bestCombo}건`],['황금 굽기',`${s.perfect}장`],['탄 빵 · 떠난 손님',`${s.burns}장 · ${s.missed}명`]];
    if(cfg.pair)scores.splice(1,0,['두 장 주문',`${s.pairsServed}건`]);
    screen.innerHTML=`<section class="receipt"><div class="receipt-head">${U.img('butter')}<small>${s.dailyKey?'DAILY RUSH':`DAY ${U.num(s.day+1)}`} ・ 영업 정산</small><h1>${headline}</h1><div class="stars" aria-label="별 ${stars}개">${'★'.repeat(stars)}<span>${'☆'.repeat(3-stars)}</span></div></div><div class="receipt-total"><span>매출 점수</span><b>${fmt(s.score)}<small>점</small></b></div><dl>${scores.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>${s.dailyKey?`오늘 내 최고 ${fmt(profile.daily.score)}점`:final?'늦은 저녁까지 찾아온 손님들이 인사해요.':success?`다음 영업은 ‘${B.days[s.day+1].name}’예요.`:`${cfg.goal-s.served}건 더 건네면 다음 도장을 받아요.`}</p><div class="result-buttons"><button class="soft" data-act="lobby">가게로</button><button class="primary" data-act="${!s.dailyKey&&success&&!final?'nextDay':'retry'}">${!s.dailyKey&&success&&!final?'다음 영업':again} ${U.icon('arrow')}</button></div></section>`;
    window.scrollTo(0,0);
  }
  const feedback={needPortion:'주문한 상품을 진열대에서 골라요.',portioned:'포장대에 준비했어요!',sideReady:'감자 팝을 담았어요.',needSide:'세트에 곁들일 감자 팝을 담아요.',wait:'아직 속이 하얘요. 조금만 기다려요.',occupied:'포장대의 토스트를 먼저 건네요.',discard:'탄 빵을 치웠어요. 새 빵을 올려요.',needBread:'구운 빵을 포장대로 가져와요.',recipe:'주문표의 재료와 맞춰 주세요.',needDrink:'세트에는 완성된 주스가 필요해요.',pour:'주스를 따르는 중이에요.',pouring:'주스가 차고 있어요.',drinkReady:'주스 한 잔 준비됐어요.',perfect:'황금빛 토스트 배달 완료!',served:'따끈한 토스트 배달 완료!',removed:'재료를 뺐어요.',packed:'두 번째 빵을 준비해요.'};
  function tell(msg,seconds=1.7){notice=msg;noticeUntil=performance.now()+seconds*1000;}
  function act(kind,value){
    if(!s||mode!=='play'||s.paused)return;
    syncTrial();
    const servedId=s.queue[0].id, rec=B.menus[B.activeMenu(s.queue[0])];
    const res=B.action(s,kind,value);if(!res)return;
    const drink=rec.drinkName;
    const msg=drink&&['pour','needDrink','pouring','drinkReady'].includes(res)?
      ({pour:drink+' 따르기 시작!',needDrink:drink+' 한 잔을 준비해 주세요.',pouring:drink+'를 따르는 중이에요.',drinkReady:drink+' 한 잔 준비됐어요.'})[res]:
      rec.portion&&res==='served'?rec.name+' 배달 완료!':feedback[res];
    if(msg)tell(msg);else notice='';
    if(res==='perfect'||res==='served'){if(!s.trial&&!B.isMenuShift(s))profile.lessonDone=true; recentServe=true;
      setTimeout(()=>{recentServe=false;},550); if(navigator.vibrate)navigator.vibrate(22);}
    if(['recipe','needDrink','occupied'].includes(res)) {A.play('warning');const card=el('order');card.classList.remove('nudge');void card.offsetWidth;card.classList.add('nudge');}
    else A.play(res);
    if(s.ended){finish();return;}
    draw(res==='perfect'||res==='served'?servedId:0);save();
  }
  function tick(dt){
    if(mode!=='play'||s.paused||s.ended)return;
    const before=s.pans.map(t=>B.stage(s,t)),id=s.queue[0].id,juice=s.juice;
    B.tick(s,dt);
    const phases=s.pans.map(t=>B.stage(s,t));
    if(phases.some((v,i)=>v==='gold'&&before[i]==='raw') || (juice>=0&&juice<2.5&&s.juice===2.5))A.play('ready');
    if(phases.some((v,i)=>v==='burnt'&&before[i]!=='burnt')){A.play('warning');tell('빵이 탔어요. 눌러서 치워요.');}
    if(id!==s.queue[0].id){A.play('warning');tell('손님이 떠났어요. 다음 주문을 봐요.');}
    if(s.ended){finish();return;}
    saveTime+=dt;if(saveTime>1){saveTime=0;save();}
  }
  function draw(servedId=0){
    if(mode!=='play')return;
    const cfg=B.config(s),cur=s.queue[0],items=s.plate?.items||[];
    const rec=B.menus[B.activeMenu(cur)];
    const first=B.isPacking(cur), patience=s.trial?0:B.patience(s,cur);
    const late=!s.trial && !s.lesson && cur.left<patience*.4;
    const bins=el('bins'), layoutKey=cur.id+'.'+Number(!!cur.packed);
    if(bins.dataset.order!==layoutKey){
      bins.dataset.order=layoutKey;bins.innerHTML=U.ingredients(s);
      const shelf=el('portionShelf'), bench=bins.closest('.bench');
      bench.classList.toggle('portion-mode',!!rec.portion);
      shelf.hidden=!rec.portion;
      if(rec.portion)shelf.innerHTML=U.portionShelf(cur);
      bench.querySelector('.bench-heading h2').innerHTML=U.icon(rec.portion?'ticket':'fire')+' '+(rec.portion?'상품 진열대':'버터 철판');
      bench.querySelector('.bench-heading>span').textContent=rec.portion?(rec.group===3?'주문한 음료를 골라 따라요':rec.group===4?'주문한 병을 골라 포장해요':'주문한 사이드를 담아요'):'노릇해지면 꺼내요';
    }
    const tk=[cur.id,!!cur.packed,!!cur.sideReady,...items,s.juice>=2.5,late].join('.');
    if(tk!==ticketKey){
      U.drawLine(el('queueLine'),s,late,servedId);
      el('order').innerHTML=U.ticket(s,late);const n=s.queue[1];
      el('next').innerHTML=n?`<span>다음 주문</span><b>${n.second!==undefined?'토스트 두 장':B.menus[n.menu].name}${n.drink&&!B.menus[n.menu].drinkName?' + 주스':''}</b>`:'<b>마지막 주문</b>';ticketKey=tk;
    }
    el('served').textContent=`${s.served}/${cfg.goal}`;
    if(s.trial){
      const best=profile.trialBest[s.trial];
      el('clock').textContent=U.seconds(Math.round(s.elapsed*10));
      el('pace').textContent=best && s.served ? '직전 배달 · '+U.pace(s.splits[s.served-1]-best.splits[s.served-1]) : best ? '내 최고 '+U.seconds(best.total) : '첫 기록 도전';
    } else {
      el('patience').style.width=`${Math.max(0,cur.left/patience*100)}%`;
      el('patience').className=late?'low':'';
      el('clock').textContent=`${Math.ceil(cfg.seconds-s.elapsed)}초`;el('points').textContent=fmt(s.score);el('combo').textContent=`×${s.combo}`;
    }
    const phases=s.pans.map(t=>B.stage(s,t));
    const captions={empty:'＋ 빵 올리기',raw:'굽는 중',gold:'딱 좋아! 꺼내기',cooked:'어서 꺼내기',burnt:'탄 빵 치우기'};
    phases.forEach((p,i)=>{const label=el('pan'+i); label.textContent=captions[p];label.dataset.phase=p;label.parentNode.setAttribute('aria-label',`${i+1}번 철판 ${captions[p]}`);});
    U.drawPan(el('panArt'),s);
    const pk=JSON.stringify([cur.id,!!cur.packed,s.plate,recentServe]);
    if(pk!==plateKey){
      el('board').innerHTML=s.plate&&(rec.portion||(rec.picture&&B.matches(items,rec.items)))?U.img(rec.picture||rec.base,rec.name,'parcel'):s.plate?`<div class="stack">${U.img(rec.base||'golden')}${items.map((k,i)=>U.artKey(k)==='sauce'||k==='sugar'?`<i class="finish-topping ${k}" aria-label="${B.labels[k]}"></i>`:`<img src="art/${U.artKey(k)}.webp" alt="${B.labels[k]}" style="--layer:${i+1}">`).join('')}</div>`:recentServe?U.img('wrapped','포장한 토스트','parcel'):`<span>포장지</span>`;
      el('board').setAttribute('aria-label',s.plate?'위로 밀어 주문 건네기':'빈 포장지');plateKey=pk;
    }
    document.querySelectorAll('[data-act=topping]').forEach(b=>{const v=items.includes(b.dataset.value); b.classList.toggle('on',v);b.setAttribute('aria-pressed',String(v));});
    const side=bins.querySelector('[data-act=side]');
    if(side){side.classList.toggle('on',!!cur.sideReady);side.setAttribute('aria-pressed',String(!!cur.sideReady));}
    if(el('juiceText')){const drink=rec.drinkName||'주스';el('juiceText').textContent=s.juice<0?drink+' 따르기':s.juice>=2.5?drink+' 완성':`${Math.ceil(2.5-s.juice)}초 남음`;}
    if(rec.portion)el('portionShelf').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(items.includes(b.dataset.value))));
    const complete=(!rec.side||cur.sideReady)&&B.matches(items,rec.items)&&(first||!cur.drink||s.juice>=2.5);
    el('bag').hidden=!cur.packed;
    const serveLabel=first?'첫 장 포장하기':cur.packed?'주문 한꺼번에 건네기':'포장해서 건네기';
    if(el('serveLabel').textContent!==serveLabel)el('serveLabel').textContent=serveLabel;
    document.querySelector('[data-act=serve]').classList.toggle('ready',complete);
    let hint='빈 철판을 눌러 빵을 올려요.';
    if(s.plate)hint=complete?'다 됐어요! 따뜻할 때 건네요.':'주문표를 보고 재료를 담아요.';
    else if(phases.includes('gold')||phases.includes('cooked')) hint='노릇한 빵을 눌러 꺼내요!';
    else if(phases.includes('raw'))hint='빵이 익는 동안 다음 주문을 봐요.';
    if(rec.portion)hint=s.plate?'준비됐어요. 손님에게 건네요.':'진열대에서 주문한 상품을 골라요.';
    if(rec.side && s.plate && B.matches(items,rec.items) && !complete)hint=!cur.sideReady?'곁들일 감자 팝을 담아요.':'콜라 한 잔도 준비해요.';
    if(first&&s.plate&&complete)hint='첫 장을 포장하고 다음 장을 준비해요.';
    if(s.lesson&&!s.plate&&!phases.includes('raw')&&!phases.includes('gold'))hint='첫 주문은 연습이에요. 빵을 올려요.';
    if(s.trial && !s.started)hint=cfg.drink?'빵이나 주스를 누르면 기록 시작!':'빵을 올리면 기록 시작!';
    const text=notice && performance.now()<noticeUntil?notice:hint;
    if(el('tip').textContent!==text)el('tip').textContent=text;
  }
  function syncTrial(){
    if(mode!=='play'||!s?.trial||s.paused||s.ended)return;
    const now=performance.now();tick(Math.max(0,(now-last)/1000));last=now;
  }
  function frame(now){const delta=Math.max(0,(now-last)/1000),dt=s?.trial?delta:Math.min(.15,delta);last=Math.max(last,now);
    if(mode==='play'&&!s.paused){tick(dt);banked+=dt;if(banked>=1/15){draw();banked=0;}}requestAnimationFrame(frame);}
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const action=b.dataset.act,v=b.dataset.value;
    A.unlock();
    switch(action){
      case 'sound':profile.sound=!profile.sound;soundIcon();save();A.play('tap');break;
      case 'book':book();break;
      case 'pickMenu':startMenu(Number(v));break;
      case 'resumeMenu':s=profile.catalogShift;closeSheet(false);play();break;
      case 'menuLobby':leaveTrial();break;case 'help':help();break;
      case 'start': if(s)play();else begin(sel);break;
      case 'day':if(Number(v)!==sel||s){replace(()=>{s=null;sel=Number(v);save();closeSheet(false);home();});} break;
      case 'trials':courses();break;
      case 'course':startCourse(v);break;
      case 'trialRetry':startCourse(s.trial,true);break;
      case 'restartCourse':sheet('restart','이 코스를 처음부터 할까요?','<p class="description">지금까지 건넨 주문과 이번 시간이 초기화돼요.</p>','<button class="soft" data-act="close">이어서 굽기</button><button class="primary" data-act="trialRetry">처음부터</button>');break;
      case 'otherCourses':leaveTrial();courses();break;
      case 'daily':daily();break;case 'rushStart':replace(()=>begin(4,today()));break;
      case 'replace':{const go=pending;pending=null;go?.();break;}
      case 'pause':pause();break;case 'close':closeSheet();break;
      case 'leave':if(s.trial||B.isMenuShift(s)){leaveTrial();break;}closeSheet(false);if(s.dailyKey)sel=profile.unlocked;save();home();break;
      case 'lobby':if(s.trial){leaveTrial();break;}sel=s.dailyKey?profile.unlocked:Math.min(profile.unlocked,s.day+(B.stamps(s)>0?1:0));s=null;save();home();break;
      case 'retry':begin(s.day,s.dailyKey);break;case 'nextDay':begin(s.day+1);break;
      case 'pan':act(action,Number(v));break;case 'side':case 'portion':case 'topping':case 'juice':case 'serve':act(action,v);break;
    }
  });
  let touchStart=null;
  document.addEventListener('pointerdown',e=>{if(e.target.closest('#board')&&mode==='play'){touchStart={id:e.pointerId,y:e.clientY};e.target.closest('#board').setPointerCapture(e.pointerId);}});
  document.addEventListener('pointerup',e=>{if(touchStart?.id===e.pointerId){if(touchStart.y-e.clientY>28)act('serve');touchStart=null;}});
  document.addEventListener('pointercancel',()=>touchStart=null);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeSheet();});
  function interrupt(){if(mode==='play'&&!dialog.open)pause();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
  window.addEventListener('pagehide',()=>{if(mode==='play'){syncTrial();s.paused=true;save();}});
  window.addEventListener('pageshow',()=>{if(mode==='play'&&s.paused&&!dialog.open)pause();});
  window.butterPause=interrupt;
  window.butterBack=()=>{if(dialog.open){closeSheet();return true;}if(mode==='play'){pause();return true;}if(mode==='result'){document.querySelector('[data-act=lobby],[data-act=menuLobby]').click();return true;}return false;};
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!dialog.open&&mode==='play'){pause();return;}
    if(e.key.toLowerCase()==='f'&&!e.repeat){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});return;}
    if(mode!=='play'||dialog.open||e.repeat)return;
    if(e.key==='1'||e.key==='2')act('pan',Number(e.key)-1);
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();act('serve');}
  });
  function counterState(){
    const people=[...el('queueLine').querySelectorAll('.queue-person:not(.leaving)')];
    const front=people.find(person=>person.dataset.place==='0');
    return {counter:{name:front.alt,mood:front.dataset.mood,speech:el('queueSpeech').textContent},
      waitingLine:people.map(person=>({id:Number(person.dataset.id),name:U.guest(Number(person.dataset.id)).name,place:Number(person.dataset.place)}))};
  }
  window.render_game_to_text=()=>JSON.stringify({mode,modal,day:sel+1,...(mode==='play'?counterState():{}),coordinates:'화면 왼쪽 위 원점, 오른쪽 +x 아래 +y',unlocked:profile.unlocked+1,...(s?{state:s,grill:s.pans.map(t=>B.stage(s,t)),current:s.queue[0]?B.menus[B.activeMenu(s.queue[0])]:null,next:s.queue[1]?B.menus[s.queue[1].menu]:null}:{})});
  window.advanceTime=ms=>{for(let t=0;t<ms && mode==='play';t+=50)tick(Math.min(50,ms-t)/1000);draw();last=performance.now();};
  window.addEventListener('resize',()=>draw());
  if(s)s.paused=true;save();home();
  if(location.hash==='#menu')book();
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#menu')book();else if(modal==='book')closeSheet();
  });
  requestAnimationFrame(frame);
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !location.hostname.endsWith('androidplatform.net')){
    const cacheGame=()=>navigator.serviceWorker.register('sw.js').catch(()=>{});
    if(navigator.onLine)cacheGame();else window.addEventListener('online',cacheGame,{once:true});
  }
})();
