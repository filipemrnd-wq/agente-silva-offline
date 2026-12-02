const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const browserType=process.env.SILVA_TEST_BROWSER==='webkit'?webkit:chromium;

(async()=>{
  const browser=await browserType.launch();
  try{
    const context=await browser.newContext({viewport:{width:320,height:700},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(process.env.SILVA_TEST_URL||'http://127.0.0.1:8765/');
    await page.waitForFunction(()=>typeof B!=='undefined'&&!!B&&!!navigator.serviceWorker.controller);
    const navbar=page.getByRole('navigation',{name:'Principal'});
    const panels=['Hoje','Treinar','Evolução','Academia','Perfil'];
    assert.deepEqual(await navbar.getByRole('button').allTextContents(),panels);
    assert.equal(await navbar.getByRole('button',{name:'Hoje'}).getAttribute('aria-current'),'page');
    assert.equal(await page.locator('#screen').getAttribute('data-page'),'Hoje');
    const skip=page.getByRole('link',{name:'Pular para o conteúdo'});
    await skip.focus();
    await skip.press('Enter');
    await page.waitForFunction(()=>document.activeElement.id==='screen');

    const destinations={Hoje:'Hoje',Treinar:'Treinar',Evolução:'Evolução',Academia:'Minha academia',Perfil:'Perfil'};
    for(const width of [320,375,390,430]){
      await page.setViewportSize({width,height:780});
      for(const label of panels){
        const button=navbar.getByRole('button',{name:label,exact:true});
        await button.press('Enter');
        await page.waitForFunction(route=>document.querySelector('#screen').dataset.page===route,destinations[label]);
        assert.equal(await navbar.locator('[aria-current=page]').count(),1);
        assert.equal(await button.getAttribute('aria-current'),'page');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'screen');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        const box=await button.boundingBox();
        assert.ok(box.width>=44&&box.height>=44,label+' alvo de toque');
      }
    }
    assert.equal(await page.locator('#screen [data-go="Minha academia"]').count(),0);
    assert.equal(await page.locator('#screen [data-go="Minhas fichas"]').count(),0);
    await navbar.getByRole('button',{name:'Academia'}).click();
    await page.locator('[data-action="openLibrary"]').click();
    await page.waitForFunction(()=>document.querySelector('#screen').dataset.page==='Biblioteca de exercícios');
    assert.equal(await navbar.getByRole('button',{name:'Academia'}).getAttribute('aria-current'),'page');

    await navbar.getByRole('button',{name:'Treinar',exact:true}).click();
    await page.locator('[data-action="start"]').click();
    await page.waitForFunction(()=>!!B.draft);
    await page.evaluate(async()=>{
      await edit(b=>b.draft.exercises.push({name:'Descanso auditado',group:'Peito',catalogId:null,restSeconds:2,
        sets:[{load:20,reps:10,unit:'kg',warmup:false,rir:null,note:'',done:false}]}));
      render();
    });
    await page.locator('[data-action="flowConfirm"]').click();
    await page.waitForFunction(()=>document.querySelector('#restAnnouncement').textContent==='Descanso concluído.');
    assert.equal(await page.locator('#restAnnouncement').getAttribute('role'),'status');
    assert.ok(await page.evaluate(()=>!!B.draft.timing.activeRest));
    console.log('PASS: cinco áreas e subrotas, foco de teclado, alvos em quatro larguras e anúncio acessível do descanso.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
