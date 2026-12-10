import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const url=process.env.BUTTER_URL||'http://127.0.0.1:4823/';
const output=path.resolve('output/butter-alley');
await fs.mkdir(output,{recursive:true});
for(const [name,engine] of Object.entries({chromium,webkit})){
  const browser=await engine.launch();
  try {
    const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    const tap=(act,value)=>page.locator('[data-act="'+act+'"]'+(value==null?'':'[data-value="'+value+'"]')).first().tap();
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const advance=ms=>page.evaluate(t=>window.advanceTime(t),ms);
    const shot=async label=>{
      await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      await page.screenshot({path:path.join(output,name+'-catalog-'+label+'.png')});
    };
    await page.goto(url);await tap('start');await tap('pan',1);await tap('pause');await tap('leave');
    await tap('book');
    for(const [i,count] of [24,25,7,7,4].entries()){
      await tap('menuGroup',i);assert.equal(await page.locator('.catalog-list button').count(),count);
    }
    await page.locator('#menuSearch').fill('없는메뉴');assert.equal(await page.locator('.catalog-list button').count(),0);
    await page.locator('#menuSearch').fill('새우');assert.equal(await page.locator('.catalog-list button').count(),4);
    await tap('menuGroup',1);await shot('menu');
    const select=async label=>{
      await page.locator('.catalog-list b').getByText(label,{exact:true}).tap();
      if(await page.locator('[data-act=replace]').isVisible())await tap('replace');
      assert.equal((await state()).current.name,label);
    };
    const cook=async()=>{
      await tap('pan',0);await advance(3300);await tap('pan',0);
      for(const item of (await state()).current.items)await tap('topping',item);
    };
    await select('잠봉 스페셜 베이글 세트');
    await cook();await tap('serve');assert.equal((await state()).state.served,0);
    await tap('side');await tap('serve');assert.equal((await state()).state.served,0);
    await tap('juice');await advance(2600);await shot('set');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tap('serve');assert.equal((await state()).state.served,1);
    await tap('book');await tap('menuGroup',1);await select('추억의 야채토스트팩');
    await tap('juice');await cook();await tap('serve');assert.ok((await state()).state.queue[0].packed);
    await tap('pause');await tap('leave');await page.reload();await tap('book');await tap('resumeMenu');
    assert.ok((await state()).state.queue[0].packed);
    await cook();await tap('serve');assert.equal((await state()).state.served,1);
    for(const [group,label] of [[2,'양송이 크림 컵스프'],[3,'제로 사이다'],[4,'키위잼']]){
      await tap('book');await tap('menuGroup',group);await select(label);
      const key=(await state()).current.base;
      await page.locator('[data-act=portion]:not([data-value="'+key+'"])').first().tap();
      await tap('serve');assert.equal((await state()).state.served,0);
      await tap('portion',key);if(group===2)await shot('soup');
      await tap('serve');assert.equal((await state()).state.served,1);
    }
    await advance(81000);assert.equal((await state()).mode,'result');await tap('menuLobby');
    await tap('start');const resumed=(await state()).state;
    assert.ok(resumed.lesson);assert.notEqual(resumed.pans[1],null);
    assert.deepEqual(errors,[]);console.log(name+' passed all menu counts, search, set, pack, sides, drinks, jars and independent save.');
  }finally{await browser.close();}
}
