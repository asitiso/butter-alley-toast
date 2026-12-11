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
    const shot=async label=>{
      await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
      return page.screenshot({path:path.join(out,name+'-'+label+'.png')});
    };
    const egg=k=>['egg','cornEgg','scramble'].includes(k);
    const deliver=async()=>{
      let st=await state(),s=st.state;
      if(s.queue[0].drink && s.juice<0)await tap('juice');
      await tap('pan',0);await tap('pan',2);await tap('pan',1);
      await advance(3750);await tap('pan',0);await tap('pan',2);
      for(const it of st.current.items.filter(k=>!egg(k)))await tap('topping',it);
      await tap('pan',1);
      if(s.queue[0].drink && (await state()).state.juice<2.5)await advance(2600);
      await tap('serve');
      assert.equal((await state()).state.served,s.served+1);
    };
    await page.goto(url);await page.evaluate(()=>document.fonts.ready);await shot('home');
    assert.equal(await page.locator('.stage-grid button:disabled').count(),29);
    await tap('book');assert.equal(await page.locator('.menu-board [data-act=recipe]').count(),67);await tap('close');
    await tap('help');await tap('close');await tap('sound');assert.equal(await page.locator('[data-act=sound]').getAttribute('aria-pressed'),'false');
    await tap('start');assert.equal(await page.locator('.griddle .pan').count(),4);
    await tap('pan',0);await tap('pan',1);await tap('pan',3);await advance(12000);await shot('four-grill');
    let st=await state();assert.equal(st.state.elapsed,0);assert.equal(st.grill[0],'gold');assert.equal(st.counter.mood,'wait'); assert.deepEqual(st.waitingLine.map(person=>person.id),[1,2]);
    assert.equal(await page.locator('#clock').innerText(),'1:15');
    await tap('pan',0);await tap('topping','cheese');await tap('serve');assert.equal((await state()).state.served,0);
    await tap('pan',3);for(const item of st.current.items.filter(k=>k!=='cheese'&&!egg(k)))await tap('topping',item);
    await tap('serve');assert.equal((await state()).state.served,0);
    await tap('pan',1);assert.equal(await page.locator('#board .lid').count(),1);await shot('lesson');
    const nextGuest=await page.locator('.queue-person[data-id="2"]').elementHandle();
    const oldLeft=await nextGuest.evaluate(person=>person.offsetLeft);
    await tap('serve');
    st=await state();
    assert.equal(st.state.served,1);assert.deepEqual(st.counter,{name:'영수',mood:'wait',speech:''});
    assert.deepEqual(st.waitingLine.map(person=>person.id),[2,3]);
    assert.equal(await nextGuest.getAttribute('data-place'),'0');
    assert.ok(await nextGuest.evaluate(person=>person.getAnimations().some(animation=>animation.transitionProperty==='left')));
    assert.match(await page.locator('.queue-person.leaving').getAttribute('src'),/commuter-happy\.webp$/);
    await page.locator('.queue-person.leaving').waitFor({state:'detached'});
    assert.ok(await nextGuest.evaluate((person,left)=>person.offsetLeft<left,oldLeft));
    await shot('queue-after-delivery');
    await tap('pan',0);await tap('pan',1);await tap('pan',2);await advance(3400);await tap('pan',0);
    st=await state();assert.ok(st.state.plate);assert.ok(['gold','cooked'].includes(st.grill[1]));
    await tap('pan',1);assert.notEqual((await state()).grill[1],'empty');
    await tap('pause');const atPause=(await state()).state.elapsed;await advance(8000);assert.equal((await state()).state.elapsed,atPause);
    await tap('leave');await page.reload();await tap('start');
    assert.equal((await state()).state.served,1);assert.ok((await state()).state.plate);
    await tap('pan',2);for(const it of st.current.items.filter(k=>!egg(k)))await tap('topping',it);
    await tap('pan',1);await tap('serve');await deliver();
    assert.equal((await state()).mode,'play');
    await deliver();
    assert.equal((await state()).waitingLine.length,1);
    assert.equal(await page.locator('#next').innerText(),'마지막 주문');
    await deliver();
    assert.equal((await state()).mode,'result');assert.equal((await state()).unlocked,2);
    // Drive every stage through the real click handlers and timers. Only the opening lesson uses a saved game.
    for(let day=1;day<30;day++){
      await tap('nextDay');
      const opening=await state();assert.equal(opening.state.day,day);
      const cfg=await page.evaluate(()=>Bakery.config(JSON.parse(window.render_game_to_text()).state));
      assert.equal(cfg.goal,day+5);
      assert.equal(opening.waitingLine.length,cfg.lineSize);
      assert.ok(cfg.additions.includes(opening.state.queue[0].menu));
      if(day===2){
        assert.ok(opening.current.items.includes('bacon'));
        assert.equal(await page.locator('[data-act=topping][data-value=bacon]').count(),0);
        assert.match(await page.locator('#pan3').innerText(),/베이컨/);
        for(const i of [0,1,2,3])await tap('pan',i);
        await advance(3350);await shot('bacon-grill');await tap('pan',0);await tap('pan',2);
        for(const k of opening.current.items.filter(k=>!egg(k)&&k!=='bacon'))await tap('topping',k);
        await tap('pan',1);await tap('serve');assert.equal((await state()).state.served,0);
        await tap('pause');await tap('leave');await page.reload();await tap('start');
        await tap('pan',3);await tap('pan',1);await tap('serve');assert.equal((await state()).state.served,1);
        await advance((cfg.seconds+5)*1000);
        const retry=(await state()).state;
        assert.equal(retry.day,day);assert.equal(retry.retryReady,true);assert.equal(retry.served,0);
        assert.equal(retry.elapsed,0);assert.equal(retry.score,0);assert.equal(retry.plate,null);
        assert.ok(retry.pans.every(p=>p===null));assert.deepEqual(retry.queue.map(t=>[t.id,t.menu]),opening.state.queue.map(t=>[t.id,t.menu]));
        await shot('stage-retry');await page.reload();await tap('start');await advance(15000);
        const restored=await state();assert.equal(restored.state.elapsed,0);assert.equal(restored.unlocked,3);
        assert.equal(restored.state.queue[0].id,1);assert.match(await page.locator('#tip').innerText(),/3단계 목표 미달/);
      }
      if([4,6,21,29].includes(day))await shot('stage-'+(day+1));
      await page.evaluate(()=>{
        const read=()=>JSON.parse(window.render_game_to_text());
        const click=(kind,key)=>document.querySelector('[data-act="'+kind+'"]'+(key==null?'':'[data-value="'+key+'"]')).click();
        for(let i=0;i<70 && read().mode==='play';i++){
          const st=read(),cur=st.state.queue[0],recipe=st.current;
          if(recipe.portion)click('portion',recipe.base);
          else {
            const grilled=recipe.items.filter(k=>Bakery.isEgg(k)||k==='bacon');
            click('pan',0);click('pan',1);grilled.forEach((_,i)=>click('pan',i+2));
            if(cur.drink&&st.state.juice<0)click('juice');
            if(recipe.side)click('side');
            window.advanceTime(3300);click('pan',0);
            grilled.forEach((_,i)=>click('pan',i+2));
            for(const k of recipe.items.filter(k=>!grilled.includes(k)))click('topping',k);
            click('pan',1);
          }
          click('serve');
        }
      });
      const result=await state();
      assert.equal(result.mode,'result');assert.equal(result.state.served,cfg.goal);
      assert.equal(result.unlocked,Math.min(day+2,30));
      assert.equal(await page.locator('[data-act=nextDay]').count(),day===29?0:1);
    }
    assert.equal(await page.locator('.receipt h1').innerText(),'30단계 완주!');
    await shot('stage-30-clear');await tap('lobby');await page.reload();
    assert.equal((await state()).unlocked,30);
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
    await tap('pause');await tap('leave');await page.locator('.stage-map summary').tap();
    await tap('day',0);await tap('replace');await tap('start');await advance(76000);
    assert.equal((await state()).mode,'play');assert.equal((await state()).state.retryReady,true);
    assert.equal((await state()).state.served,0);assert.equal((await state()).state.day,0);
    await tap('pause');await tap('leave');assert.equal(await page.locator('[data-act=sound]').getAttribute('aria-pressed'),'false');
    if(name==='chromium'){
      await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);await page.reload();
      await page.locator('.stage-map summary').tap();await tap('day',4);await tap('replace');await tap('start');
      await page.setViewportSize({width:320,height:568});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const recipe=(await state()).current;assert.ok(recipe.portion);await tap('portion',recipe.base);await tap('serve');
      assert.equal((await state()).state.served,1);await context.setOffline(false);
    }
    assert.deepEqual(errors,[]);console.log(name+' cleared all 30 stages, retried a failed shift, preserved records, and checked queue animation and daily rush.');
  }finally{await browser.close();}
}
