const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');

const browserType=process.env.SILVA_TEST_BROWSER==='webkit'?webkit:chromium;
const action=(name,arg)=>`[data-action="${name}"]${arg==null?'':`[data-arg="${arg}"]`}`;

(async()=>{
  const browser=await browserType.launch();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(process.env.SILVA_TEST_URL||'http://127.0.0.1:8765/');
    await page.waitForFunction(()=>typeof B!=='undefined'&&!!B&&!!navigator.serviceWorker.controller);
    const baseline=await page.evaluate(async()=>{
      await edit(b=>{
        const entry={id:'GYM-01',name:'Remada de referência',number:'A-03',type:'Polia alta',group:'Costas',masterId:'EX-0037',settings:{seat:'2'}};
        b.catalog.push(entry,{...entry,id:'GYM-02',name:'Puxada de referência',masterId:null},
          {...entry,id:'GYM-OLD',name:'Aparelho antigo',number:'B-09',masterId:'EX-7777'});
        b.sessions.push({id:'GYM-H',date:C.START,generalWarmup:false,notes:'',groups:['Costas'],
          exercises:[{name:entry.name,group:entry.group,catalogId:entry.id,masterId:entry.masterId,
            sets:[{load:30,reps:10,unit:'kg',warmup:false,rir:null,note:''}]}]});
      });
      nav('Minha academia');
      return C.clone(B);
    });
    await page.locator('#gymCoverage').getByText('1 de 3 cadastros com figura disponível',{exact:true}).waitFor();
    await page.locator('summary').filter({hasText:'Revisar vínculos e duplicidades'}).click();
    const audit=page.locator('#gymAudit');
    await audit.getByText(/Número compartilhado.*A-03/).waitFor();
    await audit.getByText(/Vínculo indisponível.*Aparelho antigo/).waitFor();
    await page.locator('#catalogSearch').fill('remada a-03 polia');
    assert.equal(await page.locator('#catalogRows button').count(),1);
    assert.equal(await page.locator('#catalogRows button').getAttribute('data-arg'),'GYM-01');

    await page.locator('#catalogSearch').fill('b-09');
    await page.locator(action('catalogForm','GYM-OLD')).click();
    await page.waitForSelector('#catMaster');
    assert.equal(await page.locator('#catMaster').inputValue(),'EX-7777');
    await page.locator('#cat_seat').fill('4');
    await page.locator(action('saveCatalog')).click();
    await page.waitForFunction(()=>B.catalog.find(c=>c.id==='GYM-OLD').settings.seat==='4');
    assert.equal(await page.evaluate(()=>B.catalog.find(c=>c.id==='GYM-OLD').masterId),'EX-7777');

    await page.locator(action('catalogForm','')).click();
    await page.locator('#catMaster').selectOption('EX-0037');
    await page.locator('#catName').fill('Remada no aparelho C');
    await page.locator('#catNumber').fill('C-12');
    await page.locator('#cat_seat').fill('3');
    await page.locator('#catPhoto').setInputFiles({name:'foto-sintetica.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAF0lEQVR4nGM832jEQAgwEVQxqmgAFAEAsbsBmpIUtDAAAAAASUVORK5CYII=','base64')});
    await page.locator(action('saveCatalog')).click();
    await page.waitForFunction(()=>B.catalog.length===4);
    const fresh=await page.evaluate(()=>C.clone(B.catalog.at(-1)));
    assert.equal(fresh.masterId,'EX-0037');
    assert.equal(fresh.settings.seat,'3');
    assert.match(fresh.photo,/^data:image\/jpeg;base64,/);
    assert.deepEqual(await page.evaluate(()=>B.sessions),baseline.sessions);
    await page.reload();
    await page.waitForFunction(()=>typeof B!=='undefined'&&B?.catalog.length===4);
    assert.deepEqual(await page.evaluate(()=>B.catalog.at(-1)),fresh);
    assert.deepEqual(await page.evaluate(()=>B.sessions),baseline.sessions);
    console.log('PASS: busca combinada, foto local, regulagem, vínculo explícito, cobertura, auditoria sem fusão e histórico intacto.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
