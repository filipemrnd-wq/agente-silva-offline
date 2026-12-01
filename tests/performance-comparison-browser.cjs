const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const engine=process.env.SILVA_TEST_BROWSER==='webkit'?webkit:chromium;

(async()=>{
  const browser=await engine.launch();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    await page.clock.install({time:new Date('2027-04-15T15:00:00Z')});
    await page.goto(process.env.SILVA_TEST_URL||'http://127.0.0.1:8765/');
    await page.waitForFunction(()=>typeof B!=='undefined'&&!!B&&!!navigator.serviceWorker.controller);
    const before=await page.evaluate(async()=>{
      await edit(b=>{
        b.catalog=['A','B'].map((key,i)=>({id:'COMPARE-'+key,name:'Remada',group:'Costas',number:String(i+1),type:'Polia',settings:{}}));
        const set=(load,reps,unit='kg',warmup=false)=>({load,reps,unit,warmup,rir:null,note:''});
        const ex=(key,sets)=>({name:'Remada',group:'Costas',catalogId:'COMPARE-'+key,sets});
        function record(id,date,exercises){
          return {id,date,generalWarmup:false,notes:'',groups:['Costas'],exercises};
        }
        b.sessions=[
          record('PRIOR','2027-01-10',[ex('A',[set(18,10),set(2,10,'placas')])]),
          record('LATE','2027-03-30',[ex('A',[set(70,5)])]),
          record('CURRENT','2027-04-10',[ex('A',[set(20,10),set(3,10,'placas'),set(99,10,'kg',true),set(60,1,'seg')]),
            ex('B',[set(5,10,'placas')])])
        ];
        b.recovery=[{id:'COM-REC',date:'2027-04-10',sleep:'Boa',energy:'Alta',fatigue:'Leve',pain:'Nenhum',notes:''}];
        b.body=[{id:'COM-B1',date:'2027-04-01',values:{weight:82,fat:20},notes:''},
          {id:'COM-B2',date:'2027-04-10',values:{weight:81,fat:19.5},notes:''}];
        b.goals.weekly=3;
        b.goals.weeklySince='2027-01-01';
      });
      nav('Central de inteligência');
      return C.clone(B);
    });
    const limits=await page.evaluate(()=>({
      week:C.bounds('2027-04-15','Semana'),month:C.bounds('2028-02-29','Mês'),
      quarter:C.bounds('2027-04-15','Trimestre'),year:C.bounds('2028-02-29','Ano')
    }));
    assert.deepEqual(limits,{week:['2027-04-12','2027-04-18'],month:['2028-02-01','2028-02-29'],
      quarter:['2027-04-01','2027-06-30'],year:['2028-01-01','2028-12-31']});

    const priorWindows=await page.evaluate(()=>['Semana','Mês','Trimestre','Ano'].map(period=>{
      const report=SilvaIntel.periodComparison(B,'2027-04-15',period);
      return [report.prevStart,report.prevEnd];
    }));
    assert.deepEqual(priorWindows,[['2027-04-05','2027-04-08'],['2027-03-01','2027-03-15'],
      ['2027-01-01','2027-01-15'],['2026-01-01','2026-04-15']]);

    await page.locator('#intelComparePeriod').selectOption('Trimestre');
    const summary=page.locator('#intelComparison');
    await summary.getByText('01/04/2027 a 15/04/2027',{exact:true}).waitFor();
    await summary.getByText('01/01/2027 a 15/01/2027',{exact:true}).waitFor();
    const volume=summary.getByRole('table',{name:'Volume por unidade'});
    assert.match(await volume.getByRole('row').filter({hasText:/^kg/}).innerText(), /200[\s\S]*180/);
    assert.equal(await volume.getByRole('row').filter({hasText:'placas'}).count(),2);
    assert.equal(await volume.getByRole('row').filter({hasText:'seg'}).count(),0);
    assert.match(await summary.getByRole('table',{name:'Força comparável'}).innerText(), /20 kg[\s\S]*18 kg[\s\S]*\+2 kg/);
    assert.match(await summary.innerText(), /Boa/);
    assert.match(await summary.innerText(), /19,5/);
    assert.match(await summary.innerText(), /Meta semanal/);
    const [report]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action="exportPeriodReport"]').click()]);
    const text=await fs.readFile(await report.path(),'utf8');
    assert.match(text,/01\/04\/2027 a 15\/04\/2027/);
    assert.match(text,/01\/01\/2027 a 15\/01\/2027/);
    assert.match(text,/kg × rep\.: 200 atual; 180 anterior/);
    assert.match(text,/10\/04\/2027/);
    assert.deepEqual(await page.evaluate(()=>B),before);
    console.log('PASS: limites, períodos equivalentes, força por identidade, volume por unidade, recuperação, avaliações, metas, exportação e leitura sem alterações.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
