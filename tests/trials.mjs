import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const url=process.env.BUTTER_URL || 'http://127.0.0.1:4823/';
const output=path.resolve('output/butter-alley');
await fs.mkdir(output,{recursive:true});
for(const [name,engine] of Object.entries({chromium,webkit})){
  const browser=await engine.launch();
  try {
    const context=await browser.newContext({viewport:{width:320,height:568},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('butter-alley-v1')));
    const tap=(act,value)=>page.locator(`[data-act="${act}"]${value?'[data-value="'+value+'"]':''}`).first().tap();
    const advance=ms=>page.evaluate(t=>window.advanceTime(t),ms);
    const shot=async label=>{
      await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode())));
      return page.screenshot({path:path.join(output,name+'-trial-'+label+'.png')});
    };
    const playToast=async()=>{
      const {current}=await state();
      await tap('pan','0');await tap('pan','2');await tap('pan','1');await advance(3700);await tap('pan','0');await tap('pan','2');
      for(const item of current.items.filter(k=>k!=='egg'))await tap('topping',item);
      await tap('pan','1');
      await tap('serve');
    };
    const complete=async()=>{
      while((await state()).mode==='play'){
        const {state:s}=await state();
        if(s.queue[0].drink && s.juice<0)await tap('juice');
        if(s.queue.length===1)assert.equal(await page.locator('#next').innerText(),'마지막 주문');
        await playToast();
        assert.ok((await state()).state.served>s.served || (await state()).state.queue[0].packed);
      }
      assert.equal((await state()).state.served,3);
    };
    await page.goto(url);
    await tap('start');await tap('pan','1');await tap('pause');await tap('leave');
    const original=(await profile()).shift;
    await tap('trials');await shot('courses');assert.equal(await page.locator('.course').count(),3);
    await tap('course','picnic');await advance(16000);assert.equal((await state()).state.elapsed,0);
    assert.deepEqual((await state()).waitingLine.map(person=>person.id),[1,2,3]);
    await tap('juice');await advance(6500);assert.equal((await state()).counter.mood,'wait');await playToast();
    await tap('pause');const paused=(await state()).state;await advance(12000);
    assert.deepEqual((await state()).state,paused);
    await tap('leave');await page.reload();await tap('trials');
    assert.match(await page.locator('.course-picnic').innerText(),/1\/3/);
    await tap('course','picnic');assert.equal((await state()).state.served,1);
    assert.deepEqual((await state()).waitingLine.map(person=>person.id),[2,3]);
    await complete();const first=(await profile()).trialBest.picnic;
    assert.equal(first.total,first.splits[2]);
    await tap('trialRetry');await complete();
    const improved=(await profile()).trialBest.picnic;
    assert.ok(improved.total<first.total);
    assert.equal(await page.locator('.receipt h1').innerText(),'최고 기록 경신!');
    await shot('record');
    await tap('trialRetry');await tap('juice');await advance(18000);await complete();
    assert.deepEqual((await profile()).trialBest.picnic,improved);

    await tap('otherCourses');await tap('course','lantern');
    await playToast();await playToast();
    const partial=(await state()).state.queue[0];assert.ok(partial.packed);
    await tap('pause');await tap('leave');await tap('trials');await tap('course','morning');
    await complete();await tap('otherCourses');await tap('course','lantern');
    assert.deepEqual((await state()).state.queue[0],partial);
    assert.ok(await page.evaluate(()=>document.querySelector('.bins').getBoundingClientRect().bottom<=innerHeight));
    await shot('packed');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await complete();
    assert.equal(Object.keys((await profile()).trialBest).length,3);
    await tap('lobby');await page.reload();
    const after=await profile();
    assert.deepEqual(after.shift,original);assert.deepEqual(after.records,[]);
    assert.equal(after.unlocked,0);assert.equal(after.lessonDone,false);assert.equal(after.daily,null);
    assert.deepEqual(after.trialRuns,{});
    await tap('start');assert.ok((await state()).state.lesson);
    assert.notEqual((await state()).state.pans[1],null);
    assert.deepEqual(errors,[]);
    console.log(name+' passed three trial courses at 320px, pause/reload, split records, replay and independent campaign save.');
  } finally {await browser.close();}
}
