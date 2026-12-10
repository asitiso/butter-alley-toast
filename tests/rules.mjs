import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const box={window:{}};
vm.runInNewContext(fs.readFileSync(new URL('../game/catalog.js',import.meta.url),'utf8'),box);
vm.runInNewContext(fs.readFileSync(new URL('../game/rules.js',import.meta.url),'utf8'),box);
const B=box.window.Bakery;
function step(s,t) { while(t>0&&!s.ended){const dt=Math.min(.05,t);B.tick(s,dt);t-=dt;} }
test('first order waits for the learner and exact toppings',()=>{
  const s=B.open(0,'',true);B.action(s,'pan',1);step(s,60);
  assert.equal(s.elapsed,0);assert.equal(B.stage(s,s.pans[1]),'gold');
  B.action(s,'pan',1);B.action(s,'topping','cheese');assert.equal(B.action(s,'serve'),'recipe');
  B.action(s,'topping','cheese');B.action(s,'topping','egg');
  assert.equal(B.action(s,'serve'),'perfect');assert.equal(s.score,165);
  assert.equal(B.action(s,'serve'),'needBread');step(s,1);assert.ok(s.elapsed>.99);
});
test('an early lift does not consume the bread and burnt toast counts once',()=>{
  const s=B.open(1);B.action(s,'pan',0);assert.equal(B.action(s,'pan',0),'wait');
  step(s,9);step(s,1);assert.equal(s.burns,1);assert.equal(B.action(s,'pan',0),'discard');
  assert.equal(s.pans[0],null);
});
test('an unfinished drink blocks dispatch but preserves the sandwich',()=>{
  const s=B.open(2);assert.ok(s.queue[0].drink);B.action(s,'pan',0);step(s,3.7);B.action(s,'pan',0);
  for(const k of B.menus[s.queue[0].menu].items)B.action(s,'topping',k);
  B.action(s,'juice');assert.equal(B.action(s,'serve'),'needDrink');assert.ok(s.plate);step(s,2.6);
  assert.equal(B.action(s,'serve'),'perfect');assert.equal(s.juice,-1);
});
test('pause freezes both pans, the drink, the queue and the clock',()=>{
  const s=B.open(3); B.action(s,'pan',0);B.action(s,'juice');step(s,1);s.paused=true;
  const before=JSON.stringify(s);step(s,60);B.action(s,'pan',1);assert.equal(JSON.stringify(s),before);
});
test('one, two and three stamp thresholds, bronze on meeting only the target',()=>{
  const s=B.open(4);Object.assign(s,{served:9,perfect:9,bestCombo:9});assert.equal(B.stamps(s),0);
  s.served=10;assert.equal(B.stamps(s),1);s.served=11;assert.equal(B.stamps(s),2);s.served=12;assert.equal(B.stamps(s),3);
  s.burns=1;assert.equal(B.stamps(s),2);s.burns=0;s.missed=1;assert.equal(B.stamps(s),2);
});
function work(parallel) {
  const s=B.open(4);let pan=0;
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
  s.plate={gold,items:[...B.menus[menu].items]};
  return B.action(s,'serve');
}

test('a two-toast ticket pays once, after both toasts and the juice are ready',()=>{
  const s=B.open(6);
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
  const s=B.open(5);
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

test('all 67 products can be selected, prepared and handed to a customer',()=>{
  const ids=B.catalogIds;
  assert.deepEqual([0,1,2,3,4].map(group=>ids.filter(id=>B.menus[id].group===group).length),[24,25,7,7,4]);
  assert.equal(new Set(ids.map(id=>B.menus[id].name)).size,67);
  for(const id of ids){
    const s=B.open(0,'',false,'',{selectedMenu:id}), ticket=s.queue[0], recipe=B.menus[id];
    assert.equal(ticket.menu,id);
    for(const item of recipe.items)assert.ok(B.labels[item],item);
    if(recipe.portion){
      assert.equal(B.action(s,'serve'),'needPortion');
      assert.equal(B.action(s,'portion','wrong'),'recipe');
      B.action(s,'portion',recipe.base);
    } else {
      const cook=()=>{
        B.action(s,'pan',0);step(s,3.4);B.action(s,'pan',0);
        for(const item of recipe.items)B.action(s,'topping',item);
      };
      cook();
      if(recipe.double){assert.equal(B.action(s,'serve'),'packed');assert.equal(s.served,0);cook();}
      if(recipe.side){assert.equal(B.action(s,'serve'),'needSide');B.action(s,'side');}
      if(ticket.drink){assert.equal(B.action(s,'serve'),'needDrink');B.action(s,'juice');step(s,2.6);}
    }
    assert.ok(['perfect','served'].includes(B.action(s,'serve')),recipe.name);
    assert.equal(s.served,1,recipe.name);assert.equal(s.queue[0].id,2);
  }
});
test('a menu shift rotates through the whole catalogue once and works after JSON restore',()=>{
  let s=B.open(0,'',false,'',{selectedMenu:B.catalogIds[53]});
  const seen=new Set();
  for(let i=0;i<67;i++){
    const id=s.queue[0].menu;
    assert.ok(!seen.has(id));seen.add(id);
    s.elapsed=0;s.queue[0].left=.1;B.tick(s,.2);
    s=JSON.parse(JSON.stringify(s));
  }
  assert.equal(s.queue[0].menu,B.catalogIds[53]);
});
