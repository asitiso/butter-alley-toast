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
    assert.equal((await state()).mode,'home');assert.equal((await state()).modal,'');
    assert.equal(await page.locator('#start').innerText(),'1단계 시작');
    await tap('book');const recipes=page.locator('.menu-board [data-act=recipe]');
    assert.equal(await recipes.count(),67);
    const clipped=await recipes.evaluateAll(buttons=>buttons.filter(button=>{
      const r=button.getBoundingClientRect();
      return r.top<0 || r.bottom>innerHeight || r.left<0 || r.right>innerWidth ||
        !button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(button=>button.getAttribute('aria-label')));
    assert.deepEqual(clipped,[]);
    assert.equal(await page.locator('.menu-board [data-future=false]').count(),2);
    assert.equal(await page.locator('[data-act=pickMenu]').count(),0);
    const search=page.getByRole('searchbox',{name:'전체 메뉴 검색'});
    await search.fill('새우');assert.equal(await recipes.count(),4);
    await page.getByRole('button',{name:'리얼 칠리 새우 세트',exact:true}).tap();
    assert.equal((await state()).modal,'recipe');assert.match(await page.locator('.recipe-preview').innerText(),/26단계/);
    await tap('close');assert.equal((await state()).mode,'home');
    await tap('start');const original=(await state()).state.queue[0];await tap('book');await tap('recipe',10);
    await advance(90000);await tap('close');assert.equal((await state()).state.queue[0].id,original.id);
    await tap('pause');await tap('leave');
    // Existing seven-day campaign and partially packed order, as saved by 1.4.
    await page.evaluate(()=>{
      const shift={day:6,seed:3395674051,serial:2,lastMenu:4,officialToasts:true,dailyKey:'',
        queue:[{id:1,menu:9,second:8,packed:{gold:true},drink:true,left:13},{id:2,menu:4,left:11,drink:false}],
        pans:[null,null],plate:null,juice:-1,elapsed:30,served:8,score:1700,bestCombo:4,combo:2,missed:0,burns:0,perfect:5,pairsServed:1,lesson:false,paused:true,ended:false};
      localStorage.setItem('butter-alley-v1',JSON.stringify({version:1,unlocked:6,lessonDone:true,sound:false,shift,
        records:Array.from({length:6},()=>({stamps:2,score:1400})),trialBest:{morning:{total:140,splits:[45,92,140]}}}));
    });
    await page.reload();await tap('start');assert.equal((await state()).state.served,8);
    assert.equal(await page.locator('.pair-step').innerText(),'2 / 2');
    const cook=async()=>{
      const st=await state(), modern=st.state.pans.length===4;
      await tap('pan',0);
      if(modern){await tap('pan',2);await tap('pan',1);}
      await advance(3750);await tap('pan',0);
      if(modern)await tap('pan',2);
      for(const item of st.current.items)if(!modern||item!=='cornEgg')await tap('topping',item);
      if(modern)await tap('pan',1);
    };
    await tap('juice');await cook();await tap('serve');
    assert.equal((await state()).state.pairsServed,2);await advance(80000);
    assert.equal((await state()).unlocked,8);await tap('nextDay');
    assert.equal((await state()).state.campaign,true);assert.equal((await state()).state.day,7);
    await tap('pause');await tap('leave');
    const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem('butter-alley-v1')));
    assert.equal(profile.records[0].score,1400);assert.equal(profile.trialBest.morning.total,140);
    // Return to a new campaign pack after interruption between slices.
    await page.evaluate(()=>{
      const p=JSON.parse(localStorage.getItem('butter-alley-v1'));
      p.unlocked=21;p.records[20]={stamps:2,score:2000};p.shift=null;
      localStorage.setItem('butter-alley-v1',JSON.stringify(p));
    });
    await page.reload();await tap('start');
    assert.equal((await state()).current.name,'추억의 야채토스트팩');await tap('juice');await cook();await tap('serve');
    assert.equal((await state()).state.served,0);await tap('pause');await tap('leave');await page.reload();await tap('start');
    assert.ok((await state()).state.queue[0].packed);
    await shot('saved-pack');await cook();await tap('serve');assert.equal((await state()).state.served,1);
    assert.deepEqual(errors,[]);console.log(name+' passed automatic entry, recipe unlocks, legacy migration, set drink and saved pack.');
  }finally{await browser.close();}
}
