const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const engine=process.env.SILVA_TEST_BROWSER==='webkit'?webkit:chromium;
const control=(name,arg)=>`[data-action="${name}"]${arg==null?'':`[data-arg="${arg}"]`}`;
const click=(page,name,arg)=>page.locator(control(name,arg)).first().click();

(async()=>{
  const browser=await engine.launch();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('dialog',dialog=>dialog.type()==='prompt'?dialog.accept('Ficha duplicada'):dialog.accept());
    await page.clock.install({time:new Date('2026-12-20T15:00:00Z')});
    await page.goto(process.env.SILVA_TEST_URL||'http://127.0.0.1:8765/');
    await page.waitForFunction(()=>typeof B!=='undefined'&&!!B&&!!navigator.serviceWorker.controller);
    const history=await page.evaluate(async()=>{
      await edit(data=>{
        const main=masterCatalogEntry(data,masterById('EX-0037'));
        const other=masterCatalogEntry(data,masterById('EX-0001'));
        const exercise=(entry,load)=>({catalogId:entry.id,masterId:entry.masterId,name:entry.name,group:entry.group,
          restSeconds:40,plan:[{load,reps:8,unit:'kg',warmup:false}]});
        const exercises=[exercise(main,30),exercise(other,35)];
        const old={id:'BUILDER-R',name:'Ficha anterior',version:1,updatedAt:'2026-12-02T12:00:00Z',exercises:C.clone(exercises)};
        const current={...old,name:'Ficha de teste',version:2,updatedAt:'2026-12-03T12:00:00Z',exercises,versions:[old]};
        data.routines=[current];
        const {plan,...meta}=C.clone(exercises[0]);
        data.sessions=[{id:'BUILDER-H',date:'2026-12-02',groups:[meta.group],generalWarmup:false,notes:'',
          routineId:old.id,routineVersion:1,exercises:[{...meta,sets:plan}]}];
      });
      render();
      return C.clone(B.sessions);
    });

    await click(page,'goto','Minhas fichas');
    await click(page,'editRoutine','BUILDER-R');
    const mini=page.locator('.routine-editor-preview [data-exercise-id="EX-0037"]');
    await mini.locator('img[src^="blob:"]').first().waitFor();
    await page.getByText('Editar em lote',{exact:true}).click();
    await click(page,'routineBulkSelectAll');
    await page.locator('#routineBatchRest').fill('90');
    await click(page,'routineBulkApplyRest');
    await page.waitForFunction(()=>view.routineEdit.exercises.every(e=>e.restSeconds===90));
    await click(page,'routineBulkReplicate');
    await page.waitForFunction(()=>view.routineEdit.exercises.every(e=>e.plan.length===2));
    assert.deepEqual(await page.evaluate(()=>view.routineEdit.exercises.map(e=>e.plan.map(set=>Number(set.load)))),[[30,30],[35,35]]);
    await click(page,'routineMove','1:-1');
    await click(page,'saveRoutine');
    await page.waitForFunction(()=>B.routines[0].version===3);
    assert.deepEqual(await page.evaluate(()=>B.routines[0].exercises.map(e=>e.masterId)),['EX-0001','EX-0037']);

    await click(page,'editRoutine','BUILDER-R');
    await page.getByText('Versões anteriores',{exact:true}).click();
    await click(page,'restoreRoutineVersion','1');
    await page.waitForFunction(()=>B.routines[0].version===4);
    assert.deepEqual(await page.evaluate(()=>B.routines[0].exercises.map(e=>[e.masterId,e.restSeconds,e.plan.length])),
      [['EX-0037',40,1],['EX-0001',40,1]]);
    assert.deepEqual(await page.evaluate(()=>B.routines[0].versions.map(v=>v.version)),[1,2,3]);

    await click(page,'duplicateRoutine','BUILDER-R');
    await page.waitForFunction(()=>B.routines.length===2);
    const duplicate=await page.evaluate(()=>B.routines.find(r=>r.id!=='BUILDER-R'));
    assert.equal(duplicate.name,'Ficha duplicada');
    assert.equal(duplicate.version,1);
    assert.deepEqual(duplicate.versions,[]);
    await page.getByText('Agenda semanal',{exact:true}).click();
    assert.equal(await page.locator('#routineWeekDay6').inputValue(),'');
    await page.locator('#routineWeekDay6').selectOption(duplicate.id);
    await click(page,'saveRoutineWeek');
    await page.waitForFunction(()=>B.preferences.routineWeek?.[6]!=null);
    await page.reload();
    await page.getByRole('button',{name:'Iniciar ficha de hoje'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Iniciar ficha de hoje'}).getAttribute('data-arg'),duplicate.id);

    await click(page,'goto','Minhas fichas');
    await page.getByText('Importar ficha',{exact:true}).click();
    await page.locator('#intelRoutineJson').fill(JSON.stringify({type:'silva-routine-v1',name:'Ficha importada',
      exercises:[{name:'Exercício informado',group:'Peito',plan:[{load:12,reps:10,unit:'kg',warmup:false}]}]}));
    await click(page,'intelRoutineReview');
    await page.locator('#routineName').waitFor();
    assert.equal(await page.locator('#routineName').inputValue(),'Ficha importada');
    assert.equal(await page.evaluate(()=>B.routines.length),2);
    await click(page,'saveRoutine');
    await page.waitForFunction(()=>B.routines.length===3);
    assert.deepEqual(await page.evaluate(()=>B.sessions),history);
    console.log('PASS: miniaturas; dois exercícios editados por uma ação de intervalo e uma de replicação; reordenação, recuperação, duplicação, agenda, importação revisada e histórico preservado.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
