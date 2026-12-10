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
    await page.goto(new URL('#menu',url).href);
    assert.equal(await page.locator('.menu-board [data-act=pickMenu]').count(),67);
    await tap('close');assert.equal(new URL(page.url()).hash,'');
    await page.evaluate(()=>{location.hash='menu';});
    await page.locator('.menu-board').waitFor();await tap('close');await tap('start');await tap('pan',1);await tap('pause');await tap('leave');
    await tap('book');
    const orderButtons=page.locator('.menu-board [data-act=pickMenu]');
    await page.evaluate(()=>document.fonts.ready);
    const expected=await page.evaluate(()=>Bakery.catalogIds.map(id=>Bakery.menus[id].name).sort());
    const names=await orderButtons.evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label')).sort());
    assert.deepEqual(names,expected);assert.equal(names.length,67);
    assert.equal(await page.locator('.toast-tile').count(),24);
    for(const [width,height] of [[320,568],[360,640],[390,844],[568,320],[768,550],[1280,720]]) {
      await page.setViewportSize({width,height});
      const hidden=await orderButtons.evaluateAll(buttons=>buttons.filter(b=>{
        const box=b.getBoundingClientRect();
        const target=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
        return box.top<0||box.bottom>innerHeight||box.left<0||box.right>innerWidth||
          box.height<24||box.width<24||!b.contains(target);
      }).map(b=>b.getAttribute('aria-label')));
      assert.deepEqual(hidden,[],width+'×'+height);
    }
    await page.setViewportSize({width:320,height:568});
    await shot('menu');
    const search=page.getByRole('searchbox',{name:'전체 메뉴 검색'});
    await search.fill('없는메뉴');assert.equal(await orderButtons.count(),0);
    assert.equal(await page.getByRole('status').innerText(),'검색 결과 0종');
    await search.fill('새우');assert.equal(await orderButtons.count(),4);
    await search.fill('베이글세트');assert.equal(await orderButtons.count(),2);
    await search.fill('');assert.equal(await orderButtons.count(),67);
    const select=async label=>{
      await page.getByRole('button',{name:label,exact:true}).tap();
      if(await page.locator('[data-act=replace]').isVisible())await tap('replace');
      assert.equal((await state()).current.name,label);
    };
    const cook=async()=>{
      await tap('pan',0);await advance(3300);await tap('pan',0);
      for(const item of (await state()).current.items)await tap('topping',item);
    };
    await select('잠봉 스페셜 베이글');await tap('book');
    await select('잠봉 스페셜 베이글 세트');
    await cook();await tap('serve');assert.equal((await state()).state.served,0);
    await tap('side');await tap('serve');assert.equal((await state()).state.served,0);
    await tap('juice');await advance(2600);await shot('set');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tap('serve');assert.equal((await state()).state.served,1);
    await tap('book');await select('추억의 야채토스트팩');
    await tap('juice');await cook();await tap('serve');assert.ok((await state()).state.queue[0].packed);
    await tap('pause');await tap('leave');await page.reload();await tap('book');await tap('resumeMenu');
    assert.ok((await state()).state.queue[0].packed);
    await cook();await tap('serve');assert.equal((await state()).state.served,1);
    for(const label of ['양송이 크림 컵스프','제로 사이다','키위잼']){
      await tap('book');await select(label);
      const key=(await state()).current.base;
      await page.locator('[data-act=portion]:not([data-value="'+key+'"])').first().tap();
      await tap('serve');assert.equal((await state()).state.served,0);
      await tap('portion',key);if(label==='양송이 크림 컵스프')await shot('soup');
      await tap('serve');assert.equal((await state()).state.served,1);
    }
    await advance(81000);assert.equal((await state()).mode,'result');await tap('menuLobby');
    await tap('start');const resumed=(await state()).state;
    assert.ok(resumed.lesson);assert.notEqual(resumed.pans[1],null);
    assert.deepEqual(errors,[]);console.log(name+' passed all menu counts, search, set, pack, sides, drinks, jars and independent save.');
  }finally{await browser.close();}
}
