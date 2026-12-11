import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const box={window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../game/catalog.js',import.meta.url),'utf8'),box);
vm.runInNewContext(fs.readFileSync(new URL('../game/rules.js',import.meta.url),'utf8'),box);
const B=box.window.Bakery;
// Queued orders from the 1.4 save format must finish under their original rules.
function oldShift(day) {
  const openings={2:[3,0,14,3979666727],3:[5,6,12,612443086],4:[7,6,11,1540186741],
    5:[8,3,13,2467930396,5],6:[9,4,11,3395674051,8]};
  const [a,b,left,seed,second]=openings[day];
  const s={day,dailyKey:'',seed,lastMenu:b,serial:2,pans:[null,null],plate:null,juice:-1,
    elapsed:0,served:0,score:0,bestCombo:0,combo:0,missed:0,burns:0,perfect:0,pairsServed:0,
    lesson:false,paused:false,ended:false,
    queue:[{id:1,menu:a,drink:day!==5,left:left+(second===undefined?0:4)},{id:2,menu:b,drink:false,left}]};
  if(second!==undefined)s.queue[0].second=second;
  return s;
}
function step(s,t) { while(t>0&&!s.ended){const dt=Math.min(.05,t);B.tick(s,dt);t-=dt;} }
test('first order waits for the learner and exact toppings',()=>{
  const s=B.open(0,'',true);for(const i of [0,1,2])B.action(s,'pan',i);step(s,60);
  assert.equal(s.elapsed,0);assert.equal(B.stage(s,s.pans[1]),'gold');
  B.action(s,'pan',1);B.action(s,'topping','cheese');assert.equal(B.action(s,'serve'),'recipe');
  assert.equal(B.action(s,'topping','cornEgg'),'grillEgg');
  assert.equal(B.action(s,'pan',0),'fillFirst');
  assert.equal(B.action(s,'pan',2),'eggAdded');
  for(const k of B.menus[s.queue[0].menu].items.filter(k=>k!=='cheese'&&!B.isEgg(k)))B.action(s,'topping',k);
  assert.equal(B.action(s,'serve'),'needLid');assert.equal(B.action(s,'pan',0),'covered');
  assert.equal(B.action(s,'serve'),'perfect');assert.equal(s.score,195);
  assert.equal(B.action(s,'serve'),'needBread');step(s,1);assert.ok(s.elapsed>.99);
});
test('an early lift does not consume the bread and burnt toast counts once',()=>{
  const s=B.open(1);B.action(s,'pan',0);assert.equal(B.action(s,'pan',0),'wait');
  step(s,9);step(s,1);assert.equal(s.burns,1);assert.equal(B.action(s,'pan',0),'discard');
  assert.equal(s.pans[0],null);
});
test('both egg burners cook independently and a covered sandwich survives a reload',()=>{
  const s=B.open(7), cur=s.queue[0];
  cur.menu=B.menus.findIndex(menu=>menu.name==='계란후라이 햄치즈');
  for(const i of [0,1,2,3])assert.equal(B.action(s,'pan',i),'place');
  assert.equal(B.action(s,'pan',3),'wait');step(s,3.7);
  assert.equal(B.action(s,'pan',3),'needBase');
  B.action(s,'pan',0);B.action(s,'pan',3);
  assert.equal(s.pans[3],null);assert.notEqual(s.pans[2],null);
  assert.equal(B.action(s,'pan',1),'fillFirst');
  B.action(s,'pan',2);B.action(s,'topping','ham');B.action(s,'topping','cheese');
  assert.equal(B.action(s,'serve'),'needLid');assert.equal(B.action(s,'pan',1),'covered');
  const resumed=JSON.parse(JSON.stringify(s));
  assert.equal(B.action(resumed,'topping','ham'),'alreadyCovered');
  assert.equal(B.action(resumed,'serve'),'perfect');assert.equal(resumed.served,1);
});
test('raw, burnt and uncooked bacon cannot fill a bacon ticket',()=>{
  const s=B.open(2,'',false,'',19);
  const rec=B.menus[s.queue[0].menu];
  assert.ok(rec.items.includes('bacon'));
  s.plate={gold:true,items:B.filling(s,rec).filter(key=>key!=='bacon')};
  assert.equal(B.action(s,'topping','bacon'),'grillBacon');
  assert.equal(B.action(s,'pan',3),'place');assert.equal(B.action(s,'pan',3),'wait');
  assert.equal(B.action(s,'serve'),'recipe');
  step(s,7.3);assert.equal(B.action(s,'pan',3),'discard');assert.equal(B.action(s,'serve'),'recipe');
  B.action(s,'pan',3);B.action(s,'pan',1);step(s,3.4);
  assert.equal(B.action(s,'pan',1),'fillFirst');assert.equal(B.action(s,'pan',3),'baconAdded');
  assert.equal(B.action(s,'serve'),'needLid');assert.equal(B.action(s,'pan',1),'covered');
  assert.equal(B.action(s,'serve'),'perfect');assert.equal(s.served,1);
});
test('the fourth pan retains its food across a handoff and older saves retain their egg',()=>{
  const s=B.open(2);
  B.action(s,'pan',3);const next=B.menus.findIndex(r=>r.name==='햄치즈 토스트');
  s.queue[0].menu=next;
  assert.equal(B.panFood(s,3),'bacon');assert.equal(B.action(s,'pan',3),'clearPan');
  assert.equal(B.panFood(s,3),'egg');
  B.action(s,'pan',3);delete s.fourthPanFood;
  s.queue[0].menu=B.menus.findIndex(r=>r.name==='스크램블 베이컨');
  assert.equal(B.panFood(s,3),'egg');assert.equal(B.action(s,'pan',3),'clearPan');
  assert.equal(B.panFood(s,3),'bacon');
});
test('an unfinished drink blocks dispatch but preserves the sandwich',()=>{
  const s=oldShift(2);assert.ok(s.queue[0].drink);B.action(s,'pan',0);step(s,3.7);B.action(s,'pan',0);
  for(const k of B.menus[s.queue[0].menu].items)B.action(s,'topping',k);
  B.action(s,'juice');assert.equal(B.action(s,'serve'),'needDrink');assert.ok(s.plate);step(s,2.6);
  assert.equal(B.action(s,'serve'),'perfect');assert.equal(s.juice,-1);
});
test('pause freezes both pans, the drink, the queue and the clock',()=>{
  const s=oldShift(3); B.action(s,'pan',0);B.action(s,'juice');step(s,1);s.paused=true;
  const before=JSON.stringify(s);step(s,60);B.action(s,'pan',1);assert.equal(JSON.stringify(s),before);
});
test('one, two and three stamp thresholds, bronze on meeting only the target',()=>{
  const s=oldShift(4);Object.assign(s,{served:9,perfect:9,bestCombo:9});assert.equal(B.stamps(s),0);
  s.served=10;assert.equal(B.stamps(s),1);s.served=11;assert.equal(B.stamps(s),2);s.served=12;assert.equal(B.stamps(s),3);
  s.burns=1;assert.equal(B.stamps(s),2);s.burns=0;s.missed=1;assert.equal(B.stamps(s),2);
});
function work(parallel) {
  const s=oldShift(4);let pan=0;
  // Each action uses the same 0.45 seconds in both runs.
  const touch=(kind,v)=>{B.action(s,kind,v);step(s,.45);};
  while(!s.ended){
    const cur=s.queue[0],recipe=B.menus[cur.menu];
    if(s.pans[pan]===null)touch('pan',pan);
    if(parallel && cur.drink && s.juice<0)touch('juice');
    while(!s.ended && B.stage(s,s.pans[pan])==='raw')step(s,.05);
    if(s.ended)break;
    touch('pan',pan);
    if(parallel)touch('pan',1-pan);
    for(const k of recipe.items)touch('topping',k);
    if(cur.drink && s.juice<0)touch('juice');
    while(!s.ended && cur.drink && s.juice<2.5)step(s,.05);
    touch('serve');if(parallel)pan=1-pan;
  }
  return {orders:s.served,score:s.score,burns:s.burns};
}
test('the same festival orders reward advance prep on two burners',()=>{
  const single=work(false),paired=work(true);
  console.log(JSON.stringify({sequential:single,parallel:paired}));
  assert.ok(paired.orders>single.orders);assert.ok(paired.score>single.score);assert.equal(paired.burns,0);
});

function toast(s, menu, gold=true) {
  s.plate={gold,items:[...B.filling(s,B.menus[menu])]};
  if(s.pans.length===4)s.plate.covered=true;
  return B.action(s,'serve');
}

test('a two-toast ticket pays once, after both toasts and the juice are ready',()=>{
  const s=oldShift(6);
  const first=s.queue[0];
  assert.notEqual(first.menu,first.second);
  assert.equal(first.drink,true);
  assert.equal(toast(s,first.menu),'packed');
  assert.equal(s.queue[0].id,first.id);
  assert.equal(s.plate,null);
  assert.equal(s.served,0);
  assert.equal(s.score,0);
  assert.equal(s.combo,0);
  const resumed=JSON.parse(JSON.stringify(s));
  assert.equal(B.activeMenu(resumed.queue[0]),first.second);
  assert.equal(toast(resumed,first.second),'needDrink');
  B.action(resumed,'juice');step(resumed,2.6);
  assert.equal(B.action(resumed,'serve'),'perfect');
  assert.equal(resumed.served,1);
  assert.equal(resumed.perfect,2);
  assert.equal(resumed.combo,1);
  assert.equal(resumed.pairsServed,1);
  assert.equal(resumed.juice,-1);
  assert.notEqual(resumed.queue[0].id,first.id);
  assert.equal(B.action(resumed,'serve'),'needBread');
});

test('an abandoned two-toast ticket loses its packed toast and pays nothing',()=>{
  const s=oldShift(5);
  const first=s.queue[0];
  assert.equal(toast(s,first.menu),'packed');
  step(s,first.left+.1);
  assert.equal(s.missed,1);
  assert.notEqual(s.queue[0].id,first.id);
  assert.equal(s.served,0);
  assert.equal(s.perfect,0);
  assert.equal(s.score,0);
});

test('each time trial starts on the first useful input, allows pauses and retains its order',()=>{
  const s=B.open(0,'',false,'picnic');
  const tickets=JSON.stringify(s.queue);
  B.action(s,'topping','egg'); B.action(s,'serve'); step(s,20);
  assert.equal(s.elapsed,0);
  B.action(s,'juice'); step(s,1); s.paused=true;
  const paused=JSON.stringify(s); step(s,25); assert.equal(JSON.stringify(s),paused);
  s.paused=false; B.action(s,'pan',0); step(s,90);
  assert.ok(s.elapsed>90); assert.equal(s.burns,1); assert.equal(s.missed,0);
  assert.equal(JSON.stringify(s.queue),tickets);
  assert.equal(JSON.stringify(B.open(0,'',false,'picnic').queue),tickets);
});

test('every course ends on its third full delivery and records cumulative tenths',()=>{
  for(const key of Object.keys(B.trials)){
    let s=B.open(0,'',false,key);
    for(let n=0;n<3;n++){
      const t=s.queue[0];
      B.action(s,'pan',0); step(s,1);
      if(t.second!==undefined){
        assert.equal(toast(s,t.menu),'packed'); assert.equal(s.splits.length,n);
        s=JSON.parse(JSON.stringify(s));
      }
      if(t.drink){
        assert.equal(toast(s,B.activeMenu(s.queue[0])),'needDrink');
        B.action(s,'juice'); step(s,3);
      }
      assert.equal(toast(s,B.activeMenu(s.queue[0])),'perfect');
      assert.equal(s.served,n+1); assert.equal(s.splits[n],Math.round(s.elapsed*10));
      assert.equal(s.ended,n===2);
    }
    assert.equal(s.queue.length,0);
    const final=JSON.stringify(s);step(s,5);B.action(s,'serve');assert.equal(JSON.stringify(s),final);
    assert.ok(s.splits[0]<s.splits[1] && s.splits[1]<s.splits[2]);
  }
});


test('each of the 30 stages adds dishes, raises the required pace and keeps earlier dishes',()=>{
  assert.equal(B.days.length,30);
  const all=new Set();
  for(const [day,cfg] of B.days.entries()){
    assert.equal(cfg.goal,day+5);
    assert.ok(cfg.additions.length>0);
    for(const id of cfg.additions){assert.ok(!all.has(id));all.add(id);assert.equal(B.menus[id].level,day+1);}
    assert.deepEqual(new Set(cfg.pool),all);
    if(day){const prev=B.days[day-1];assert.ok(cfg.seconds>prev.seconds && cfg.patience<prev.patience && cfg.seconds/cfg.goal<prev.seconds/prev.goal);}
  }
  assert.equal(B.days[0].pool.length,2);
  assert.equal(B.days[0].seconds,75);
  assert.equal(B.days[29].seconds,293);
  assert.deepEqual(all,new Set(B.catalogIds));assert.equal(all.size,67);
});
function prepare(s,cost){
  const cur=s.queue[0],rec=B.menus[B.activeMenu(cur)];
  const touch=(kind,value)=>{B.action(s,kind,value);step(s,cost);};
  if(rec.portion){touch('portion',rec.base);}
  else{
    const modern=s.pans.length===4, items=B.filling(s,rec);
    const grilled=modern?items.filter(key=>B.isEgg(key)||key==='bacon'):[];
    touch('pan',0);
    if(modern){for(const [i] of grilled.entries())touch('pan',2+i);touch('pan',1);}
    if(cur.drink && s.juice<0)touch('juice');
    if(rec.side)touch('side');
    while(!s.ended && B.stage(s,s.pans[0])==='raw')step(s,.05);
    touch('pan',0);
    for(const [i] of grilled.entries()){
      while(!s.ended && B.stage(s,s.pans[2+i])==='raw')step(s,.05);
      touch('pan',2+i);
    }
    for(const key of items)if(!grilled.includes(key))touch('topping',key);
    if(modern){while(!s.ended && B.stage(s,s.pans[1])==='raw')step(s,.05);touch('pan',1);}
  }
  touch('serve');
}
test('all stages can be cleared with timed controls over different order sequences',()=>{
  const cooked=new Set();
  for(let day=0;day<30;day++)for(let seed=0;seed<20;seed++){
    const s=B.open(day,'',false,'',seed*39827);
    const cfg=B.config(s), opening=new Set();
    while(!s.ended){
      assert.equal(s.queue.length,Math.min(cfg.lineSize,cfg.goal-s.served));
      const t=s.queue[0],id=B.activeMenu(t);
      assert.ok(cfg.pool.includes(id));cooked.add(id);
      if(t.id<=2*cfg.additions.length-1)opening.add(t.menu);
      prepare(s,.38);
    }
    for(const id of cfg.additions)assert.ok(opening.has(id),'opening order on stage '+cfg.level);
    assert.equal(s.served,cfg.goal,'stage '+cfg.level+' seed '+seed);
    assert.equal(s.queue.length,0);
    assert.equal(s.missed,0);assert.ok(B.stamps(s)>0);
  }
  assert.deepEqual(cooked,new Set(B.catalogIds));
});
test('a 1.5.0 shift finishes on its saved terms and the next shift uses the larger goal',()=>{
  const s=JSON.parse(JSON.stringify(B.open(0,'',false,'',421)));
  delete s.campaignVersion;s.pans=[null,null];
  assert.equal(B.config(s).goal,3);assert.equal(B.config(s).seconds,45);
  for(let i=0;i<3;i++){assert.equal(s.ended,false);prepare(s,.3);}
  assert.ok(s.ended);assert.equal(s.served,3);assert.ok(B.stamps(s)>0);
  assert.equal(B.config(B.open(1)).goal,6);
});
test('a late departure on the last order leaves one replacement to serve',()=>{
  const s=B.open(0);
  while(s.served<B.config(s).goal-1)prepare(s,.3);
  const last=s.queue[0].id;
  step(s,s.queue[0].left+.1);
  assert.equal(s.missed,1);assert.equal(s.served,4);
  assert.equal(s.queue.length,1);assert.equal(s.queue[0].id,last+1);
  prepare(s,.3);assert.equal(s.served,5);assert.equal(s.ended,true);
});
test('saving mid-stage restores the same upcoming orders and timeouts fail the goal',()=>{
  const s=B.open(29,'',false,'',1234);
  prepare(s,.25);
  const resumed=JSON.parse(JSON.stringify(s));
  for(let i=0;i<4;i++){prepare(s,.25);prepare(resumed,.25);}
  assert.equal(JSON.stringify(s),JSON.stringify(resumed));
  const idle=B.open(0);step(idle,91);assert.equal(idle.ended,true);assert.equal(B.stamps(idle),0);
});
