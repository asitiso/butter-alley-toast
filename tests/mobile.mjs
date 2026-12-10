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
    assert.equal(await page.locator('.day:disabled').count(),4);
    await tap('book');assert.equal(await page.locator('.recipes article').count(),8);await tap('close');
    await tap('help');await tap('close');await tap('sound');assert.equal(await page.locator('[data-act=sound]').getAttribute('aria-pressed'),'false');
    await tap('start');await tap('pan',0);await advance(12000);
    let st=await state();assert.equal(st.state.elapsed,0);assert.equal(st.grill[0],'gold');
    await tap('pan',0);await tap('topping','cheese');await tap('serve');assert.equal((await state()).state.served,0);
    await tap('topping','cheese');await tap('topping','egg');await shot('lesson');await tap('serve');
    assert.equal((await state()).state.served,1);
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
    await tap('lobby');assert.equal((await state()).unlocked,5);
    await tap('daily');await tap('rushStart');const opening=(await state()).state.queue.map(o=>o.menu);
    await tap('pan',0);await advance(9000);assert.equal((await state()).grill[0],'burnt');
    await tap('pan',0);assert.equal((await state()).grill[0],'empty');
    await advance(60000);assert.ok((await state()).state.missed>0);
    await tap('retry');assert.deepEqual((await state()).state.queue.map(o=>o.menu),opening);
    await tap('pause');await tap('leave');await tap('day',0);await tap('replace');
    await tap('start');await advance(55000);assert.equal((await state()).mode,'result');assert.equal((await state()).state.served,0);
    await tap('lobby');await page.reload();assert.equal((await state()).unlocked,5);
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
    assert.deepEqual(errors,[]);console.log(name+' passed five shifts, two-grill service, mistakes, queue expiry, burn recovery, result, pause, restore, daily repeat and saved unlocks.');
  }finally{await browser.close();}
}
