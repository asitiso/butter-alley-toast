(()=> {
  const B=Bakery,U=BakeryUI,A=BakerySound, key='butter-alley-v1';
  const screen=document.querySelector('#screen'),dialog=document.querySelector('#sheet'),content=document.querySelector('#sheetContent');
  const empty=()=>({version:1,unlocked:0,records:[],daily:null,lessonDone:false,sound:true,shift:null,trialRuns:{},trialBest:{}});
  let profile=empty();
  try {const old=JSON.parse(localStorage.getItem(key)); if(old?.version===1 && Array.isArray(old.records)) profile={...profile,...old};} catch {}
  const lastDay=B.days.length-1;
  const latestClear=profile.records.findLastIndex(record=>record?.stamps>0);
  profile.unlocked=Math.min(lastDay,Math.max(profile.unlocked,latestClear+1));
  let mode='home',sel=profile.shift?.dailyKey?profile.unlocked:(profile.shift?.day??profile.unlocked),s=profile.shift,modal='',pending=null,notice='',noticeUntil=0,last=performance.now(),banked=0,saveTime=0, ticketKey='',plateKey='', recentServe=false;
  const el=id=>document.getElementById(id);
  const today=()=>{const d=new Date(); return `${d.getFullYear()}-${U.num(d.getMonth()+1)}-${U.num(d.getDate())}`;};
  const fmt=n=>n.toLocaleString('ko-KR');
  function save() {
    if(s?.trial) {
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
    const oldGrill=s?.pans.length===2;
    sheet('help','버터의 조리 노트',`<ol class="instructions"><li>${U.img('golden')}<div><b>${oldGrill?'노릇할 때 한 번 더':'빵과 속재료 함께 굽기'}</b><p>${oldGrill?'철판에 빵을 올리고 노릇해지면 포장대로 옮겨요.':'왼쪽 두 칸에 빵 두 장, 오른쪽 칸에 달걀을 올려 함께 구워요. 다 익으면 빵 한 장을 먼저 포장대로 옮겨요.'}</p></div></li><li>${U.img('cheese')}<div><b>${oldGrill?'주문표대로 담기':'속을 채우고 빵 덮기'}</b><p>${oldGrill?'주문표에 있는 재료를 빵에 담아요.':'익은 달걀과 주문 재료를 아랫빵에 담아요. 베이컨 주문은 맨 오른쪽 칸에서 베이컨도 구워요. 달걀이 두 종류면 두 칸에서 구워요. 남은 구운 빵을 눌러 덮어요.'}</p></div></li><li>${U.img('wrapped')}<div><b>따뜻할 때 건네기</b><p>포장 버튼을 누르거나 포장대의 빵을 위로 밀어요. 주문표 아래 기다림 막대가 40% 넘게 남으면 연속 주문이 쌓여요.</p></div></li><li>${U.img('juice')}<div><b>기다리는 시간 활용하기</b><p>두 번째 철판에 빵을 미리 올려요. 7단계 세트부터는 빵이 익는 동안 음료를 따르고 감자 팝을 담아요.</p></div></li><li>${U.img('bread')}<div><b>두 장 주문은 첫 장부터</b><p>22단계부터 첫 장을 미리 포장할 수 있어요. 두 번째 장과 주문표의 음료가 준비되면 한꺼번에 건네요.</p></div></li></ol><p class="note">★ 목표 달성 · ★★ 목표의 절반 이상 연속 배달<br>★★★ 목표의 70% 이상 연속 배달, 탄 재료와 떠난 손님 0</p>`,`<button class="primary" data-act="close">알겠어요 ${U.icon('check')}</button>`);
  }
  function book() {
    const open=B.days[profile.unlocked].pool.length;
    const tools='<input id="menuSearch" type="search" placeholder="메뉴 검색" aria-label="전체 메뉴 검색">';
    sheet('book',`메뉴 수첩 <small class="dish-count">${open}/${B.catalogIds.length}종</small>`, '<p class="menu-status" role="status"></p><div class="menu-board"></div>','',tools);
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
    let count=0;
    for(const id of ids.filter(id=>B.menus[id].group===0)){
      const toast=B.menus[id],set=sets.get(toast.name);
      const options=[id,set].filter(option=>option!==undefined && matches(option));
      if(!options.length)continue;
      count+=options.length;
      const caption=U.img(toast.picture)+'<span>'+toast.name+'</span>';
      const ingredients=toast.items.map(k=>B.labels[k]).join(' · ');
      const single=options.includes(id)
        ? `<button class="dish-main" data-future="${toast.level>profile.unlocked+1}" data-act="recipe" data-value="${id}" aria-label="${toast.name}" title="${ingredients}">${caption}</button>`
        : `<label class="dish-main" for="dish-${set}">${caption}</label>`;
      const setButton=options.includes(set)
        ? `<button class="dish-set" data-future="${B.menus[set].level>profile.unlocked+1}" id="dish-${set}" data-act="recipe" data-value="${set}" aria-label="${B.menus[set].name}" title="${ingredients} + 감자 팝 · 콜라">세트</button>` : '';
      tiles.push(`<article class="toast-tile">${single}${setButton}</article>`);
    }
    const section=(key,title,cards)=>cards.length?`<section class="board-section ${key}" aria-label="${title}"><h3>${title}${key==='toast-board'?'<small>눌러서 조리법 보기</small>':''}</h3><div class="board-grid">${cards.join('')}</div></section>`:'';
    const groups=[['side-board','사이드 · 팩',r=>r.group===2||r.double],['drink-board','음료',r=>r.group===3],['jar-board','소스 · 잼',r=>r.group===4]];
    const extras=groups.map(([key,title,belongs])=>{
      const group=ids.filter(id=>belongs(B.menus[id])&&matches(id));
      count+=group.length;
      return section(key,title,group.map(id=>{
        const r=B.menus[id];
        return `<button data-act="recipe" data-future="${r.level>profile.unlocked+1}" data-value="${id}" aria-label="${r.name}">${U.img(r.picture||r.base)}<span>${r.name}</span></button>`;
      }));
    }).join('');
    content.querySelector('.menu-status').textContent=term?'검색 결과 '+count+'종':'';
    content.querySelector('.menu-board').innerHTML=section('toast-board','토스트',tiles)+extras;
  }
  function recipe(id){
    const r=B.menus[id];
    if(!r||!r.level)return;
    const instruction=r.portion?(r.group===3?'진열대에서 음료를 골라 컵에 따라요.':r.group===4?'진열대에서 병을 골라 포장해요.':'진열대에서 사이드를 골라 담아요.'):
      '아랫빵에 '+B.filling(s,r).map(k=>((B.isEgg(k)||k==='bacon')&&s?.pans.length!==2?'구운 ':'')+B.labels[k]).join(' · ')+'를 담아요.'+(s?.pans.length===2?'':' 구운 윗빵으로 덮어요.')+
      (r.double?' 두 장을 포장하고 아메리카노를 곁들여요.':r.side?' 감자 팝과 콜라를 곁들여요.':'');
    sheet('recipe',r.name,`<div class="recipe-preview">${U.img(r.picture||r.base)}<b>${r.level}단계부터 주문</b></div><p class="description">${instruction}</p>`,'<button class="soft" data-act="book">수첩으로</button><button class="primary" data-act="close">닫기</button>');
  }
  function play(){
    if(!s)return;mode='play';document.body.dataset.mode=mode; s.paused=false; notice='';recentServe=false; ticketKey='';plateKey='';banked=0;saveTime=0; last=performance.now();
    screen.innerHTML=U.station(s);window.scrollTo(0,0);draw();save();
  }
  function begin(day,dailyKey=''){
    sel=day;s=B.open(day,dailyKey,!profile.lessonDone);closeSheet(false);play();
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
    if(s.trial){
      const previous=profile.trialBest[s.trial],total=s.splits.at(-1);
      if(!previous || total<previous.total) profile.trialBest[s.trial]={total,splits:[...s.splits]};
      save(); A.play('end');
      screen.innerHTML=U.trialReceipt(s,previous,profile.trialBest[s.trial]);window.scrollTo(0,0);return;
    }
    const cfg=B.config(s),stars=B.stamps(s),success=stars>0;
    if(s.dailyKey){const old=profile.daily;profile.daily={date:s.dailyKey,score:Math.max(s.score,old?.date===s.dailyKey?old.score:0)};}
    else{const prev=profile.records[s.day];profile.records[s.day]={stamps:Math.max(prev?.stamps||0,stars),score:Math.max(prev?.score||0,s.score)};if(success)profile.unlocked=Math.max(profile.unlocked,Math.min(lastDay,s.day+1));}
    A.play('end');
    if(!s.dailyKey && !success){
      s=B.open(s.day,'',!profile.lessonDone,'',s.startSeed);
      s.retryReady=true;
      play();
      return;
    }
    save();
    const final=!s.dailyKey&&s.day===lastDay&&success, again=s.dailyKey?'러시 다시 도전':'다시 굽기';
    const headline=final?'30단계 완주!':s.dailyKey?'오늘의 러시 마감':`${s.day+1}단계 완료!`;
    const scores=[['건넨 주문',`${s.served} / ${cfg.goal}건`],['최고 연속 주문',`${s.bestCombo}건`],['황금 굽기',`${s.perfect}장`],['탄 재료 · 떠난 손님',`${s.burns}장 · ${s.missed}명`]];
    if(cfg.pair)scores.splice(1,0,['두 장 주문',`${s.pairsServed}건`]);
    screen.innerHTML=`<section class="receipt"><div class="receipt-head">${U.img('butter')}<small>${s.dailyKey?'DAILY RUSH':`${s.day+1} / ${B.days.length}단계`} ・ 영업 정산</small><h1>${headline}</h1><div class="stars" aria-label="별 ${stars}개">${'★'.repeat(stars)}<span>${'☆'.repeat(3-stars)}</span></div></div><div class="receipt-total"><span>매출 점수</span><b>${fmt(s.score)}<small>점</small></b></div><dl>${scores.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>${s.dailyKey?`오늘 내 최고 ${fmt(profile.daily.score)}점`:final?'67가지 메뉴를 모두 익혔어요. 수고했어요!':`다음 단계 새 메뉴 · ${B.days[s.day+1].additions.map(id=>B.menus[id].name).join(', ')}`}</p><div class="result-buttons"><button class="soft" data-act="lobby">가게로</button><button class="primary" data-act="${!s.dailyKey&&success&&!final?'nextDay':'retry'}">${!s.dailyKey&&success&&!final?`${s.day+2}단계 시작`:again} ${U.icon('arrow')}</button></div></section>`;
    window.scrollTo(0,0);
  }
  const feedback={grillBacon:'베이컨은 맨 오른쪽 철판에서 구워요.',baconReady:'이 주문의 베이컨은 다 담았어요.',baconAdded:'구운 베이컨을 담았어요!',clearPan:'철판을 비웠어요. 새 주문의 재료를 올려요.',needBase:'구운 아랫빵을 먼저 꺼내요.',eggReady:'이 주문의 달걀은 다 담았어요.',eggAdded:'구운 달걀을 담았어요!',grillEgg:'달걀은 오른쪽 철판에서 구워요.',fillFirst:'주문한 속재료를 채운 뒤 윗빵을 덮어요.',covered:'윗빵을 덮었어요!',needLid:'구운 빵을 한 장 더 눌러 덮어요.',alreadyCovered:'윗빵까지 덮었어요.',needPortion:'주문한 상품을 진열대에서 골라요.',portioned:'포장대에 준비했어요!',sideReady:'감자 팝을 담았어요.',needSide:'세트에 곁들일 감자 팝을 담아요.',wait:'아직 익는 중이에요. 조금만 기다려요.',occupied:'포장대의 토스트를 먼저 건네요.',discard:'탄 재료를 치웠어요. 다시 구워요.',needBread:'구운 빵을 포장대로 가져와요.',recipe:'주문표의 재료와 맞춰 주세요.',needDrink:'세트에는 완성된 주스가 필요해요.',pour:'주스를 따르는 중이에요.',pouring:'주스가 차고 있어요.',drinkReady:'주스 한 잔 준비됐어요.',perfect:'황금빛 토스트 배달 완료!',served:'따끈한 토스트 배달 완료!',removed:'재료를 뺐어요.',packed:'두 번째 빵을 준비해요.'};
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
    if(res==='perfect'||res==='served'){if(!s.trial&&!s.dailyKey)profile.lessonDone=true; recentServe=true;
      setTimeout(()=>{recentServe=false;},550); if(navigator.vibrate)navigator.vibrate(22);}
    if(['recipe','needDrink','needSide','needPortion','occupied','needBase','fillFirst','needLid'].includes(res)) {A.play('warning');const card=el('order');card.classList.remove('nudge');void card.offsetWidth;card.classList.add('nudge');}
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
    if(phases.some((v,i)=>v==='burnt'&&before[i]!=='burnt')){A.play('warning');tell('철판에서 탔어요. 눌러서 치워요.');}
    if(id!==s.queue[0].id){A.play('warning');tell('손님이 떠났어요. 다음 주문을 봐요.');}
    if(s.ended){finish();return;}
    saveTime+=dt;if(saveTime>1){saveTime=0;save();}
  }
  function draw(servedId=0){
    if(mode!=='play')return;
    const cfg=B.config(s),cur=s.queue[0],items=s.plate?.items||[];
    const rec=B.menus[B.activeMenu(cur)], filling=B.filling(s,rec);
    const sandwich=s.pans.length===4 && !rec.portion;
    const bacon=sandwich && rec.items.includes('bacon');
    const first=B.isPacking(cur), patience=s.trial?0:B.patience(s,cur);
    const late=!s.trial && !s.lesson && cur.left<patience*.4;
    const bins=el('bins'), layoutKey=cur.id+'.'+Number(!!cur.packed);
    if(bins.dataset.order!==layoutKey){
      bins.dataset.order=layoutKey;bins.innerHTML=U.ingredients(s);
      const shelf=el('portionShelf'), bench=bins.closest('.bench');
      bench.classList.toggle('portion-mode',!!rec.portion);
      shelf.hidden=!rec.portion;
      if(rec.portion)shelf.innerHTML=U.portionShelf(s);
      bench.querySelector('.bench-heading h2').innerHTML=U.icon(rec.portion?'ticket':'fire')+' '+(rec.portion?'상품 진열대':'버터 철판');
      bench.querySelector('.bench-heading>span').textContent=rec.portion?(rec.group===3?'주문한 음료를 골라 따라요':rec.group===4?'주문한 병을 골라 포장해요':'주문한 사이드를 담아요'):bacon?'왼쪽 빵 · 오른쪽 달걀과 베이컨':sandwich?'왼쪽 빵 두 칸 · 오른쪽 달걀 두 칸':'노릇해지면 꺼내요';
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
      el('clock').textContent=U.shiftTime(Math.ceil(cfg.seconds-s.elapsed),true);el('points').textContent=fmt(s.score);el('combo').textContent=`×${s.combo}`;
    }
    const phases=s.pans.map(t=>B.stage(s,t));
    const captions={empty:'＋ 빵 올리기',raw:'굽는 중',gold:'딱 좋아! 꺼내기',cooked:'어서 꺼내기',burnt:'탄 빵 치우기'};
    phases.forEach((p,i)=>{
      const label=el('pan'+i), kind=B.panFood(s,i), food=kind==='bread'?'빵':B.labels[kind];
      const mustClear=i===3 && kind!==B.fourthPanTarget(rec);
      const caption=mustClear?food+' 비우기':sandwich?food+' '+({empty:'올리기',raw:'굽는 중',gold:'꺼내기',cooked:'꺼내기',burnt:'치우기'})[p]:captions[p];
      label.textContent=caption;label.dataset.phase=p;label.parentNode.setAttribute('aria-label',`${i+1}번 철판 ${caption}`);
    });
    U.drawPan(el('panArt'),s);
    const pk=JSON.stringify([cur.id,!!cur.packed,s.plate,recentServe]);
    if(pk!==plateKey){
      el('board').innerHTML=s.plate&&(rec.portion||(!sandwich&&rec.picture&&B.matches(items,rec.items)))?U.img(rec.picture||rec.base,rec.name,'parcel'):s.plate?`<div class="stack">${U.img(rec.base||'golden','아랫빵')}${items.map((k,i)=>U.artKey(k)==='sauce'||k==='sugar'?`<i class="finish-topping ${k}" aria-label="${B.labels[k]}"></i>`:`<img src="art/${U.artKey(k)}.webp" alt="${B.labels[k]}" style="--layer:${i+1}">`).join('')}${s.plate.covered?`<img class="lid" src="art/${rec.base||'golden'}.webp" alt="윗빵" style="--layer:${items.length+1}">`:''}</div>`:recentServe?U.img('wrapped','포장한 토스트','parcel'):`<span>포장지</span>`;
      el('board').setAttribute('aria-label',s.plate?'위로 밀어 주문 건네기':'빈 포장지');plateKey=pk;
    }
    document.querySelectorAll('[data-act=topping]').forEach(b=>{const v=items.includes(b.dataset.value); b.classList.toggle('on',v);b.setAttribute('aria-pressed',String(v));});
    const side=bins.querySelector('[data-act=side]');
    if(side){side.classList.toggle('on',!!cur.sideReady);side.setAttribute('aria-pressed',String(!!cur.sideReady));}
    if(el('juiceText')){const drink=rec.drinkName||'주스';el('juiceText').textContent=s.juice<0?drink+' 따르기':s.juice>=2.5?drink+' 완성':`${Math.ceil(2.5-s.juice)}초 남음`;}
    if(rec.portion)el('portionShelf').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(items.includes(b.dataset.value))));
    const filled=B.matches(items,filling);
    const complete=(!sandwich||s.plate?.covered)&&(!rec.side||cur.sideReady)&&filled&&(first||!cur.drink||s.juice>=2.5);
    el('bag').hidden=!cur.packed;
    const serveLabel=first?'첫 장 포장하기':cur.packed?'주문 한꺼번에 건네기':'포장해서 건네기';
    if(el('serveLabel').textContent!==serveLabel)el('serveLabel').textContent=serveLabel;
    document.querySelector('[data-act=serve]').classList.toggle('ready',complete);
    let hint='빈 철판을 눌러 빵을 올려요.';
    if(s.plate)hint=complete?'다 됐어요! 따뜻할 때 건네요.':'주문표를 보고 재료를 담아요.';
    else if(phases.includes('gold')||phases.includes('cooked')) hint='노릇한 빵을 눌러 꺼내요!';
    else if(phases.includes('raw'))hint='빵이 익는 동안 다음 주문을 봐요.';
    if(sandwich){
      if(!s.plate)hint=phases.slice(0,2).some(p=>p==='gold'||p==='cooked')?'익은 빵 하나를 눌러 아랫빵을 놓아요.':(bacon?'네 칸에 빵 두 장, 달걀, 베이컨을 올려요.':'빵 두 장과 달걀을 함께 구워요.');
      else if(filling.some(k=>B.isEgg(k)&&!items.includes(k)))hint='오른쪽 철판에서 달걀을 구워 담아요.';
      else if(bacon&&!items.includes('bacon'))hint='맨 오른쪽 철판에서 베이컨을 구워 담아요.';
      else if(!filled)hint='아랫빵 위에 주문한 재료를 담아요.';
      else if(!s.plate.covered)hint='왼쪽 철판의 구운 빵을 눌러 덮어요.';
    }
    if(rec.portion)hint=s.plate?'준비됐어요. 손님에게 건네요.':'진열대에서 주문한 상품을 골라요.';
    if(rec.side && s.plate && filled && (!sandwich||s.plate.covered) && !complete)hint=!cur.sideReady?'곁들일 감자 팝을 담아요.':'콜라 한 잔도 준비해요.';
    if(first&&s.plate&&complete)hint='첫 장을 포장하고 다음 장을 준비해요.';
    if(s.lesson&&!s.plate&&!phases.includes('raw')&&!phases.includes('gold'))hint=sandwich?'첫 주문은 연습이에요. 빵 두 장과 달걀을 올려요.':'첫 주문은 연습이에요. 빵을 올려요.';
    if(s.trial && !s.started)hint=cfg.drink?'철판이나 주스를 누르면 기록 시작!':'철판에 올리면 기록 시작!';
    const text=s.retryReady?`${s.day+1}단계 목표 미달! 첫 주문부터 다시 해요. ${rec.portion?'상품을 고르면':'철판을 누르면'} 시간이 시작돼요.`:notice && performance.now()<noticeUntil?notice:hint;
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
      case 'recipe':recipe(Number(v));break;
      case 'help':help();break;
      case 'start': if(s)play();else begin(sel);break;
      case 'day':if(Number(v)>=0&&Number(v)<=profile.unlocked&&(Number(v)!==sel||s)){replace(()=>{s=null;sel=Number(v);save();closeSheet(false);home();});} break;
      case 'trials':courses();break;
      case 'course':startCourse(v);break;
      case 'trialRetry':startCourse(s.trial,true);break;
      case 'restartCourse':sheet('restart','이 코스를 처음부터 할까요?','<p class="description">지금까지 건넨 주문과 이번 시간이 초기화돼요.</p>','<button class="soft" data-act="close">이어서 굽기</button><button class="primary" data-act="trialRetry">처음부터</button>');break;
      case 'otherCourses':leaveTrial();courses();break;
      case 'daily':daily();break;case 'rushStart':replace(()=>begin(4,today()));break;
      case 'replace':{const go=pending;pending=null;go?.();break;}
      case 'pause':pause();break;case 'close':closeSheet();break;
      case 'leave':if(s.trial){leaveTrial();break;}closeSheet(false);if(s.dailyKey)sel=profile.unlocked;save();home();break;
      case 'lobby':if(s.trial){leaveTrial();break;}sel=s.dailyKey?profile.unlocked:Math.min(profile.unlocked,s.day+(B.stamps(s)>0?1:0));s=null;save();home();break;
      case 'retry':begin(s.day,s.dailyKey);break;case 'nextDay':if(s.ended&&!s.dailyKey&&s.day<profile.unlocked)begin(s.day+1);break;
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
  window.butterBack=()=>{if(dialog.open){closeSheet();return true;}if(mode==='play'){pause();return true;}if(mode==='result'){document.querySelector('[data-act=lobby]').click();return true;}return false;};
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!dialog.open&&mode==='play'){pause();return;}
    if(e.key.toLowerCase()==='f'&&!e.repeat){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});return;}
    if(mode!=='play'||dialog.open||e.repeat)return;
    if(/^[1-4]$/.test(e.key))act('pan',Number(e.key)-1);
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();act('serve');}
  });
  function counterState(){
    const people=[...el('queueLine').querySelectorAll('.queue-person:not(.leaving)')];
    const front=people.find(person=>person.dataset.place==='0');
    return {counter:{name:front.alt,mood:front.dataset.mood,speech:el('queueSpeech').textContent},
      waitingLine:people.map(person=>({id:Number(person.dataset.id),name:U.guest(Number(person.dataset.id)).name,place:Number(person.dataset.place)}))};
  }
  window.render_game_to_text=()=>JSON.stringify({mode,modal,day:sel+1,...(mode==='play'?counterState():{}),coordinates:'화면 왼쪽 위 원점, 오른쪽 +x 아래 +y',unlocked:profile.unlocked+1,...(s?{state:s,grill:s.pans.map(t=>B.stage(s,t)),current:s.queue[0]?{...B.menus[B.activeMenu(s.queue[0])],items:B.filling(s,B.menus[B.activeMenu(s.queue[0])])}:null,next:s.queue[1]?B.menus[s.queue[1].menu]:null}:{})});
  window.advanceTime=ms=>{for(let t=0;t<ms && mode==='play';t+=50)tick(Math.min(50,ms-t)/1000);draw();last=performance.now();};
  window.addEventListener('resize',()=>draw());
  if(s)s.paused=true;save();home();
  if(location.hash==='#menu')history.replaceState(history.state,'',location.href.split('#')[0]);
  requestAnimationFrame(frame);
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !location.hostname.endsWith('androidplatform.net')){
    const cacheGame=()=>navigator.serviceWorker.register('sw.js').catch(()=>{});
    if(navigator.onLine)cacheGame();else window.addEventListener('online',cacheGame,{once:true});
  }
})();
