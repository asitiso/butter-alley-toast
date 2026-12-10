import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
const url=process.env.BUTTER_URL || 'http://127.0.0.1:4823/';
const out=path.resolve('output/butter-alley');
await fs.mkdir(out,{recursive:true});
for (const [name,engine] of Object.entries({chromium,webkit})) {
  const browser=await engine.launch();
  try {
    const context=await browser.newContext({viewport:{width:375,height:667},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const advance=v=>page.evaluate(t=>window.advanceTime(t),v);
    const tap=(a,v)=>page.locator('[data-act="'+a+'"]'+(v===undefined?'':'[data-value="'+v+'"]')).first().tap();
    const shot=label=>page.screenshot({path:path.join(out,name+'-'+label+'.png')});
    const deliver=async(slot=0)=>{
      let st=await state(),s=st.state;
      if(s.queue[0].drink && s.juice<0)await tap('juice');
      if(st.grill[slot]==='empty')await tap('pan',slot);
      if(st.grill[slot]==='empty'||st.grill[slot]==='raw')await advance(3750);
      await tap('pan',slot);
      for(const it of st.current.items)await tap('topping',it);
      if(s.queue[0].drink && (await state()).state.juice<2.5)await advance(2600);
      await tap('serve');
      assert.equal((await state()).state.served,s.served+1);
    };
    await page.goto(url);await page.evaluate(()=>document.fonts.ready);await shot('home');
    assert.equal(await page.locator('.day:disabled').count(),6);
    await tap('book');assert.equal(await page.locator('.menu-board [data-act=pickMenu]').count(),67);await tap('close');
    await tap('help');await tap('close');await tap('sound');assert.equal(await page.locator('[data-act=sound]').getAttribute('aria-pressed'),'false');
    await tap('start');await tap('pan',0);await advance(12000);
    let st=await state();assert.equal(st.state.elapsed,0);assert.equal(st.grill[0],'gold');assert.equal(st.counter.mood,'wait'); assert.deepEqual(st.waitingLine.map(person=>person.id),[1,2,3,4,5]);
    await tap('pan',0);await tap('topping','cheese');await tap('serve');assert.equal((await state()).state.served,0);
    await tap('topping','cheese');await tap('topping','egg');await shot('lesson');
    const nextGuest=await page.locator('.queue-person[data-id="2"]').elementHandle();
    const oldLeft=await nextGuest.evaluate(person=>person.offsetLeft);
    await tap('serve');
    st=await state();
    assert.equal(st.state.served,1);assert.deepEqual(st.counter,{name:'영수',mood:'wait',speech:''});
    assert.deepEqual(st.waitingLine.map(person=>person.id),[2,3,4,5,6]);
    assert.equal(await nextGuest.getAttribute('data-place'),'0');
    assert.ok(await nextGuest.evaluate(person=>person.getAnimations().some(animation=>animation.transitionProperty==='left')));
    assert.match(await page.locator('.queue-person.leaving').getAttribute('src'),/commuter-happy\.webp$/);
    await page.locator('.queue-person.leaving').waitFor({state:'detached'});
    assert.ok(await nextGuest.evaluate((person,left)=>person.offsetLeft<left,oldLeft));
    await shot('queue-after-delivery');
    await tap('pan',0);await tap('pan',1);await advance(3400);await tap('pan',0);
    st=await state();assert.ok(st.state.plate);assert.ok(['gold','cooked'].includes(st.grill[1]));
    await tap('pan',1);assert.notEqual((await state()).grill[1],'empty');
    await tap('pause');const atPause=(await state()).state.elapsed;await advance(8000);assert.equal((await state()).state.elapsed,atPause);
    await tap('leave');await page.reload();await tap('start');
    assert.equal((await state()).state.served,1);assert.ok((await state()).state.plate);
    for(const it of st.current.items)await tap('topping',it);
    await tap('serve');await deliver(1);
    for(let day=0;day<5;day++){
      if(day>0)await tap('nextDay');
      const cfg=await page.evaluate(()=>window.Bakery.config(JSON.parse(window.render_game_to_text()).state));
      while((await state()).state.served<cfg.goal+2)await deliver();
      if(day===4)await shot('festival');
      await advance(70000);st=await state();assert.equal(st.mode,'result');assert.equal(st.state.day,day);
      assert.ok(st.state.served>=cfg.goal);assert.equal(st.state.burns,0);
      if(day===4)await shot('closing');
    }
    await tap('lobby');assert.equal((await state()).unlocked,6);
    await tap('daily');await tap('rushStart');const opening=(await state()).state.queue.map(o=>o.menu);
    await tap('pan',0);await advance(9000);assert.equal((await state()).grill[0],'burnt');
    await tap('pan',0);assert.equal((await state()).grill[0],'empty');
    await advance(60000);assert.ok((await state()).state.missed>0);
    await tap('retry');assert.deepEqual((await state()).state.queue.map(o=>o.menu),opening);
    await advance(6500);
    const impatient=(await state()).counter;
    assert.deepEqual(impatient,{name:'유진',mood:'late',speech:'빨리 부탁해요!'});
    await page.locator('.queue-person[data-place="0"]:not(.leaving)').evaluate(img=>img.decode());
    assert.ok((await page.locator('.queue-person[data-place="0"]:not(.leaving)').getAttribute('src')).endsWith('commuter-late.webp'));
    await shot('queue-hurry');
    await advance(4000);
    assert.deepEqual((await state()).counter,{name:'영수',mood:'wait',speech:''});
    await advance(6100);
    assert.deepEqual((await state()).counter,{name:'영수',mood:'late',speech:'내 토스트 다 됐어요?'});
    assert.equal(await page.locator('.queue-person[data-mood=late]:not(.leaving)').count(),1);
    await tap('pause');await tap('leave');await tap('day',0);await tap('replace');
    await tap('start');await advance(55000);assert.equal((await state()).mode,'result');assert.equal((await state()).state.served,0);
    await tap('lobby');await page.reload();assert.equal((await state()).unlocked,6);
    assert.equal(await page.locator('[data-act=sound]').getAttribute('aria-pressed'),'false');
    const imagesOK=await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth));assert.ok(imagesOK);
    if(name==='chromium'){
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await context.setOffline(true);await page.reload();await tap('day',4);await tap('start');
      await page.setViewportSize({width:320,height:568});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await deliver();
      await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth));
      assert.equal((await state()).state.served,1);
      console.log('Offline reload, festival order and artwork passed at 320 px.');
    }
    await context.setOffline(false);
    if((await state()).mode==='play'){await tap('pause');await tap('leave');}
    await page.evaluate(()=>{
      // The last old-format record unlocked only day five.
      const records=Array.from({length:5},()=>({stamps:1,score:1800}));
      localStorage.setItem('butter-alley-v1',JSON.stringify({version:1,unlocked:4,lessonDone:true,sound:false,records}));
    });
    await page.reload();
    assert.equal((await state()).unlocked,6);
    assert.equal(await page.locator('.day.chosen b').textContent(),'노을 장터');
    assert.equal(await page.locator('.day[data-value="4"] small').textContent(),'★');
    if(name==='chromium')await context.setOffline(true);
    await tap('start');
    const cook=async (wait=true)=>{
      if(wait){await tap('pan',0);await advance(3700);}
      await tap('pan',0);
      for(const item of (await state()).current.items)await tap('topping',item);
    };
    const finishPairingDay=async(day)=>{
      const goal=await page.evaluate(()=>window.Bakery.config(JSON.parse(window.render_game_to_text()).state).goal);
      while((await state()).state.served<goal){
        const before=await state(), order=before.state.queue[0];
        if(order.drink&&before.state.juice<0)await tap('juice');
        await cook();
        await tap('serve');
        if(order.second!==undefined&&!order.packed){
          assert.equal((await state()).state.served,before.state.served);
          assert.deepEqual((await state()).waitingLine,before.waitingLine);
          await cook();await tap('serve');
        }
        assert.equal((await state()).state.served,before.state.served+1);
      }
      await advance(80000);
      assert.equal((await state()).mode,'result');
      assert.equal((await state()).state.day,day);
      assert.equal(await page.getByText('두 장 주문',{exact:true}).count(),1);
    };
    const original=(await state()).state.queue[0];
    assert.notEqual(original.second,undefined);
    assert.ok((await page.locator('.alley').evaluate(e=>getComputedStyle(e).backgroundImage)).includes('walk-evening.webp'));
    assert.ok(await page.evaluate(async()=>{const img=new Image();img.src='art/walk-evening.webp';await img.decode();return img.naturalWidth>0;}));
    const hasVisibleBins=()=>page.evaluate(()=>{
      window.scrollTo(0,0);
      return document.querySelector('.bins').getBoundingClientRect().bottom<=innerHeight;
    });
    assert.ok(await hasVisibleBins());
    await shot('pair-first');
    await cook();await tap('serve');
    await page.waitForFunction(()=>!document.querySelector('#bag').hidden);
    assert.equal((await state()).state.score,0);
    assert.equal((await state()).state.queue[0].id,original.id);
    assert.equal(await page.locator('.pair-step').textContent(),'2 / 2');
    assert.ok(await hasVisibleBins());
    await shot('pair-packed');
    await tap('pause');await tap('leave');await page.reload();await tap('start');
    assert.ok((await state()).state.queue[0].packed);
    assert.equal(await page.locator('.pair-step').textContent(),'2 / 2');
    await finishPairingDay(5);await tap('nextDay');
    await cook();await tap('serve');await cook();await tap('serve');
    assert.equal((await state()).state.served,0);
    await tap('juice');await advance(2600);await tap('serve');
    assert.equal((await state()).state.pairsServed,1);
    await finishPairingDay(6);
    assert.equal(await page.locator('.receipt h1').textContent(),'등불 거리까지 완주!');
    await shot('evening-result');
    assert.deepEqual(errors,[]);console.log(name+' passed seven shifts, old save migration, saved partial tickets, set juice, burn recovery, and daily repeat.');
  }finally{await browser.close();}
}
