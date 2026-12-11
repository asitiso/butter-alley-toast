(() => {
  const labels = { egg: '달걀', cheese: '치즈', ham: '햄', lettuce: '양상추', tomato: '토마토' };
  const menus = [
    ['해님 달걀', ['egg']], ['사르르 치즈', ['cheese']], ['햄치즈 짝꿍', ['ham', 'cheese']],
    ['초록 정원', ['lettuce', 'egg']], ['토마토 소풍', ['tomato', 'cheese']],
    ['든든한 아침', ['egg', 'ham', 'cheese']], ['골목 클럽', ['ham', 'lettuce', 'tomato']],
    ['버터네 스페셜', ['egg', 'cheese', 'tomato', 'lettuce']],
    ['노을 토마토', ['egg', 'tomato']], ['햄 샐러드', ['ham', 'cheese', 'lettuce']]
  ].map(([name, items]) => ({name, items}));
  const catalog = window.ToastCatalog;
  const catalogStart = menus.length;
  Object.assign(labels,catalog.labels);
  menus.push(...catalog.entries);
  const catalogIds = catalog.entries.map((_,i)=>catalogStart+i);
  const toastIds = catalogIds.filter(id=>menus[id].group===0);
  const legacyDays = [
    { name: '첫 손님', detail: '첫 손님과 굽기를 익히고 다양한 토스트를 주문받아요.', seconds: 50, goal: 4, patience: 19, pool: [0,1], interval: 3.2, drink: 0 },
    { name: '등굣길', detail: '철판 두 칸에 빵을 번갈아 올려요.', seconds: 55, goal: 6, patience: 15, pool: [2,0,1], interval: 3.4, drink: 0 },
    { name: '소풍 가는 날', detail: '주스는 빵이 익는 동안 미리 따라요.', seconds: 60, goal: 7, patience: 14, pool: [3,4,2,0], interval: 3.5, drink: 3 },
    { name: '점심 종소리', detail: '세 가지 재료를 찾는 손님이 찾아와요.', seconds: 60, goal: 8, patience: 12, pool: [5,6,3,4,2], interval: 3.6, drink: 2 },
    { name: '골목 축제', detail: '다양한 토스트로 골목 축제 손님을 맞아요.', seconds: 65, goal: 10, patience: 11, pool: [7,5,6,2,4,3], interval: 3.7, drink: 2 },
    { name: '노을 장터', detail: '토스트 두 장을 한 영수증에 포장해요.', seconds: 70, goal: 8, patience: 13, pool: [8,2,9,3,4,5], interval: 3.5, drink: 0, pair: 3 },
    { name: '등불 거리', detail: '두 장 주문에 주스까지 곁들여요.', seconds: 75, goal: 9, patience: 11, pool: [9,8,6,7,4,2], interval: 3.6, drink: 3, pair: 2 }
  ];
  const stageNames = [
    '첫 손님','햄과 달걀','베이컨 아침','감자 굽는 날','음료 개시',
    '곁들임 한 접시','첫 세트','달걀후라이','피자 토스트','숯불 향기',
    '치킨 두 가지','커피 타임','치즈 듬뿍','새우 굽는 날','베이글 아침',
    '브리오슈 가게','감자 브리오슈','바삭한 간식','병 포장','시즈닝 골목',
    '따끈한 수프','두 장 포장','제로 음료','오후 카페','과일잼 가게',
    '매콤한 세트','딥치즈 세트','베이글 장터','브리오슈 축제','골목 총출동'
  ];
  // Shifts saved in 1.5.0 finish with the goal and deadline shown when they opened.
  const previousCampaignDays=stageNames.map((name,index)=>{
    const level=index+1, goal=3+Math.floor(index*11/29);
    const pool=catalogIds.filter(id=>menus[id].level<=level);
    const additions=pool.filter(id=>menus[id].level===level);
    const pantry=Object.keys(labels).filter(key=>pool.some(id=>!menus[id].portion&&menus[id].items.includes(key)));
    return {name,level,pool,additions,pantry,goal,seconds:Math.round(goal*(15-index*.3)),
      patience:26-index*.52,interval:3.2,pair:level>=22};
  });
  const days=previousCampaignDays.map((stage,index)=>{
    const goal=stage.level+4;
    return {...stage, goal, seconds:Math.round(goal*(15-index*.22)),
      lineSize:Math.min(5,2+Math.floor(index/6))};
  });
  const daily = { ...legacyDays[4], name: '오늘의 러시', detail: '같은 날에는 같은 순서로 주문해요.', seconds: 60, goal: 10, patience: 10, pool: [7,6,5,4,3,2,1,0] };
  const trials = {
    morning: {name:'아침 세 손님', interval:3.2, tickets:[{menu:0},{menu:1},{menu:2}]},
    picnic: {name:'소풍 도시락', interval:3.5, tickets:[{menu:3,drink:true},{menu:4},{menu:2,drink:true}]},
    lantern: {name:'등불 아래 둘이', interval:3.6, tickets:[{menu:8},{menu:2,second:9},{menu:4,second:3,drink:true}]}
  };
  for (const course of Object.values(trials)) {
    course.goal = course.tickets.length;
    course.pool = [...new Set(course.tickets.flatMap(t => t.second === undefined ? [t.menu] : [t.menu,t.second]))];
    course.drink = course.tickets.some(t => t.drink);
    course.pair = course.tickets.some(t => t.second !== undefined);
  }
  function config(s) {
    if(s.trial)return trials[s.trial];
    if(s.dailyKey)return daily;
    if(!s.campaign)return legacyDays[s.day];
    return (s.campaignVersion===2 ? days : previousCampaignDays)[s.day];
  }
  const isPacking = order => order.second !== undefined && !order.packed;
  const activeMenu = order => order.packed ? order.second : order.menu;
  const matches = (items, recipe) => items.length === recipe.length && recipe.every(item => items.includes(item));
  const isEgg = key => key==='egg' || key==='cornEgg' || key==='scramble';
  const fourthPanTarget = recipe => recipe.items.includes('bacon')?'bacon':'egg';
  // The fourth burner keeps the food that was placed, even if the customer leaves.
  function panFood(s,slot) {
    if(slot<2)return 'bread';
    if(slot===2)return 'egg';
    if(s.pans[3]!==null)return s.fourthPanFood || 'egg';
    return fourthPanTarget(menus[activeMenu(s.queue[0])]);
  }
  function filling(s,recipe) {
    if((s?.pans.length??4)===4 && !recipe.portion && !recipe.items.some(isEgg))return ['egg',...recipe.items];
    return recipe.items;
  }
  function random(s) {
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function shuffled(s,ids) {
    const deck=[...ids];
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(random(s)*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function campaignOrder(s,cfg,id) {
    if(!s.deck.length){
      if(id===1){
        const fresh=shuffled(s,cfg.additions);
        const known=shuffled(s,cfg.pool.filter(menu=>menus[menu].level<cfg.level));
        // Introduce the new recipes among familiar orders before drawing the rest of the pool.
        for(const menu of fresh){s.deck.push(menu);if(known.length)s.deck.push(known.pop());}
        s.deck.push(...known);
        if(s.lesson)s.deck.sort((a,b)=>Number(menus[b].name==='햄치즈 토스트')-Number(menus[a].name==='햄치즈 토스트'));
      } else {
        s.deck=shuffled(s,cfg.pool);
        if(s.deck[0]===s.lastMenu)[s.deck[0],s.deck[1]]=[s.deck[1],s.deck[0]];
      }
    }
    const menu=s.deck.shift(),recipe=menus[menu];
    s.lastMenu=menu;
    const ticket={id,menu,drink:!!recipe.drinkName};
    if(recipe.double)ticket.second=menu;
    else if(cfg.pair && recipe.group===0 && id%(cfg.level<27?5:3)===0){
      const other=cfg.pool.filter(choice=>choice!==menu&&menus[choice].group===0);
      ticket.second=other[Math.floor(random(s)*other.length)];
    }
    ticket.left=patience(s,ticket);
    return ticket;
  }
  function order(s) {
    const cfg=config(s),id=++s.serial;
    if(s.campaign)return campaignOrder(s,cfg,id);
    random(s);
    const pool = s.officialToasts ? toastIds : cfg.pool;
    let index = id === 1 && !s.dailyKey ? (s.officialToasts ? (s.day*7+3)%pool.length : 0) : Math.floor(s.seed / 4294967296 * pool.length);
    if (pool[index] === s.lastMenu && pool.length > 1) index = (index + 1) % pool.length;
    s.lastMenu = s.lesson && id===1 ? 0 : pool[index];
    const ticket = { id, menu: s.lastMenu, drink: !!cfg.drink && (id % cfg.drink === 1), left: cfg.patience };
    if (cfg.pair && id % cfg.pair === 1) {
      const offset = 1 + ((s.seed >>> 16) % (pool.length - 1));
      ticket.second = pool[(index + offset) % pool.length];
      ticket.left += 4;
    }
    return ticket;
  }
  function open(day, dailyKey='', lesson=false, trial='', seed=Math.floor(Math.random()*4294967296)) {
    const s = { day, dailyKey, seed: dailyKey ? Number(dailyKey.replaceAll('-','')) : (day+1)*719,
      serial: 0, lastMenu: -1, queue: [], pans: [null,null,null,null], plate: null, juice: -1,
      elapsed: 0, served: 0, score: 0, bestCombo: 0, combo: 0, missed: 0, burns: 0, perfect: 0, pairsServed: 0,
      lesson: !trial && !dailyKey && day === 0 && lesson, paused: false, ended: false };
    if (!trial && !dailyKey){s.campaign=true;s.campaignVersion=2;s.deck=[];s.startSeed=s.seed=seed>>>0;}
    if (trial) {
      s.trial = trial;
      s.started = false;
      s.splits = [];
      s.queue = trials[trial].tickets.map((ticket,index) => ({id:index+1, ...ticket}));
    } else {
      const count=config(s).lineSize ?? 2;
      for(let i=0;i<count;i++)s.queue.push(order(s));
    }
    return s;
  }
  function stage(s,t) {
    if (t === null) return 'empty';
    const ready = config(s).interval;
    if (t < ready) return 'raw';
    if (t < ready + 1.6) return 'gold';
    return t < ready + 4 ? 'cooked' : 'burnt';
  }
  function tick(s,dt) {
    if (s.ended || s.paused || s.retryReady || dt <= 0) return;
    const cfg = config(s);
    if (s.trial && !s.started) return;
    if (!s.trial && !s.lesson) dt = Math.min(dt, cfg.seconds - s.elapsed);
    if (!menus[activeMenu(s.queue[0])].portion) s.pans = s.pans.map(t => {
      if (t === null) return null;
      const next = Math.min(cfg.interval + (s.lesson ? .5 : 4), t + dt);
      if (stage(s,next) === 'burnt' && stage(s,t) !== 'burnt') { s.burns++; s.combo = 0; }
      return next;
    });
    if (s.juice >= 0) s.juice = Math.min(2.5,s.juice + dt);
    if (s.lesson) return;
    s.elapsed += dt;
    if (s.trial) return;
    s.queue[0].left -= dt;
    if (s.queue[0].left <= 0) {
      if (s.campaign) s.juice=-1;
      s.missed++; s.combo = 0; s.queue.shift(); s.queue.push(order(s)); s.plate = null;
    }
    if (s.elapsed >= cfg.seconds) s.ended = true;
  }
  function action(s,kind,value) {
    if (s.ended || s.paused) return;
    const cur=s.queue[0], recipe=menus[activeMenu(cur)];
    if (kind==='portion' && recipe.portion) {
      if (value!==recipe.items[0]) return 'recipe';
      delete s.retryReady;s.plate={gold:false,items:[value]};return 'portioned';
    }
    if (kind==='side' && recipe.side) {delete s.retryReady;cur.sideReady=true;return 'sideReady';}
    if (kind === 'pan' && Number.isInteger(value) && value>=0 && value<s.pans.length) {
      if (recipe.portion) return;
      const phase = stage(s,s.pans[value]);
      const food=panFood(s,value);
      if (phase === 'empty') {
        delete s.retryReady;
        if(s.trial)s.started=true;
        if(value===3)s.fourthPanFood=food;
        s.pans[value]=0;return 'place';
      }
      if(value===3 && food!==fourthPanTarget(recipe)){s.pans[value]=null;return 'clearPan';}
      if (phase === 'raw') return 'wait';
      if (phase === 'burnt') { s.pans[value]=null; return 'discard'; }
      if (value>=2) {
        if(!s.plate)return 'needBase';
        if(food==='bacon'){
          if(s.plate.covered || s.plate.items.includes('bacon'))return 'baconReady';
          s.plate.items.push('bacon');s.pans[value]=null;return 'baconAdded';
        }
        const missing=filling(s,recipe).find(key=>isEgg(key) && !s.plate.items.includes(key));
        if(!missing || s.plate.covered)return 'eggReady';
        s.plate.items.push(missing);s.pans[value]=null;
        return 'eggAdded';
      }
      if (s.plate) {
        if(s.pans.length===2 || s.plate.covered)return 'occupied';
        if(!matches(s.plate.items,filling(s,recipe)))return 'fillFirst';
        s.plate.covered=true;s.plate.gold=s.plate.gold && phase==='gold';s.pans[value]=null;
        return 'covered';
      }
      s.plate={ gold: phase==='gold', items: [] }; s.pans[value]=null; return 'lift';
    }
    if (kind === 'topping' && !recipe.portion && Object.hasOwn(labels,value)) {
      if (!s.plate) return 'needBread';
      if (s.plate.covered) return 'alreadyCovered';
      if (s.pans.length===4 && isEgg(value)) return 'grillEgg';
      if (s.pans.length===4 && value==='bacon') return 'grillBacon';
      const i = s.plate.items.indexOf(value);
      if (i >= 0) { s.plate.items.splice(i,1); return 'removed'; }
      s.plate.items.push(value); return 'added';
    }
    if (kind === 'juice' && (config(s).drink || cur.drink)) {
      if (s.juice < 0) { delete s.retryReady;if (s.trial) s.started=true; s.juice=0; return 'pour'; }
      return s.juice >= 2.5 ? 'drinkReady' : 'pouring';
    }
    if (kind !== 'serve') return;
    if (!s.plate) return recipe.portion?'needPortion':'needBread';
    if (!matches(s.plate.items, filling(s,recipe))) return 'recipe';
    if (s.pans.length===4 && !recipe.portion && !s.plate.covered) return 'needLid';
    if (isPacking(cur)) {
      cur.packed = { gold: s.plate.gold };
      s.plate = null;
      return 'packed';
    }
    if (recipe.side && !cur.sideReady) return 'needSide';
    if (cur.drink && s.juice < 2.5) return 'needDrink';
    const quick = s.trial || cur.left > patience(s,cur) * .4;
    const gold = s.plate.gold;
    s.served++; if (gold) s.perfect++;
    s.combo = quick ? s.combo + 1 : 0; s.bestCombo=Math.max(s.bestCombo,s.combo);
    s.score += 100 + recipe.items.length * 15 + (gold ? 40 : 0) + (cur.drink ? 30 : 0) + Math.min(6,s.combo)*10;
    if (cur.packed) {
      s.pairsServed = (s.pairsServed ?? 0) + 1;
      if (cur.packed.gold) s.perfect++;
      s.score += 70 + menus[cur.menu].items.length * 15 + (cur.packed.gold ? 40 : 0);
    }
    if (cur.drink) s.juice=-1;
    s.plate=null; s.lesson=false; s.queue.shift();
    if (s.trial) {
      s.splits.push(Math.round(s.elapsed*10));
      s.ended = s.queue.length === 0;
    } else {
      const cfg=config(s);
      if(s.campaign && s.served>=cfg.goal)s.ended=true;
      else if(!cfg.lineSize || s.queue.length<cfg.goal-s.served)s.queue.push(order(s));
    }
    return gold ? 'perfect' : 'served';
  }
  const patience = (s, ticket) => config(s).patience + (ticket.second !== undefined ? 4 : 0) + (s.campaign && menus[ticket.menu].side ? 2 : 0);
  function stamps(s) {
    const goal=config(s).goal;
    if (s.served < goal) return 0;
    if (s.campaign){
      if(!s.burns && !s.missed && s.bestCombo>=Math.ceil(goal*.7))return 3;
      return s.bestCombo>=Math.ceil(goal/2)?2:1;
    }
    if (s.served >= goal+2 && s.perfect >= Math.ceil(goal/2) && !s.burns && !s.missed) return 3;
    return s.served >= goal+1 && s.bestCombo >= 3 ? 2 : 1;
  }
  window.Bakery = { catalogIds, labels, menus, days, daily, trials, config, open, action, tick, stage, stamps, isPacking, activeMenu, matches, patience, filling, isEgg, panFood, fourthPanTarget };
})();
