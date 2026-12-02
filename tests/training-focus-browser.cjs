const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium, webkit } = require('playwright');

const engine = process.env.SILVA_TEST_BROWSER === 'webkit' ? webkit : chromium;
const action = (name, arg) => `[data-action="${name}"]${arg == null ? '' : `[data-arg="${arg}"]`}`;
const click = (page, name, arg) => page.locator(action(name, arg)).first().click();
async function capture(page, name) {
  const out = process.env.VISUAL_OUT;
  if (!out) return;
  await mkdir(out, {recursive:true});
  await page.screenshot({path:join(out,name+'.png'),animations:'disabled'});
}

async function seed(page) {
  return page.evaluate(async () => {
    const plan = Array.from({length:3}, () => ({load:20, reps:10, unit:'kg', warmup:false}));
    const exercises = Array.from({length:6}, (_,i) => ({
      name:'Exercício de teste '+(i+1), group:'Peito', catalogId:'FOCUS-E'+i, restSeconds:15, plan:C.clone(plan)
    }));
    const first = exercises[0];
    await edit(data => {
      data.catalog = exercises.map(e => ({id:e.catalogId, name:e.name, group:e.group, number:'', settings:{}}));
      data.catalog.push({...data.catalog[0], id:'FOCUS-OTHER', number:'B'});
      for(let i=1;i<=5;i++){
        const historical = {...first, catalogId:i===5?'FOCUS-OTHER':first.catalogId,
          sets:[{load:i===4?18:10+i,reps:10,unit:'kg',warmup:false,rir:null,note:''},
            {load:99,reps:10,unit:'kg',warmup:true,rir:null,note:''},
            {load:90,reps:10,unit:'placas',warmup:false,rir:null,note:''},
            {load:80,reps:8,unit:'kg',warmup:false,rir:null,note:''}]};
        delete historical.plan;
        data.sessions.push({id:'FOCUS-H'+i,date:'2026-12-0'+i,groups:['Peito'],generalWarmup:false,notes:'',exercises:[historical]});
      }
      data.routines = [{id:'FOCUS-ROUTINE',name:'Ficha de foco',version:1,updatedAt:new Date().toISOString(),exercises,versions:[]}];
    });
    render();
    return C.clone(B.sessions);
  });
}

async function focusedWorkout(page) {
  const previous = await seed(page);
  await click(page,'startRoutine','FOCUS-ROUTINE');
  await click(page,'toggleWorkoutFocus');
  const first = page.locator('#flow-ex-0');
  const history = first.locator('.flow-history');
  await history.locator('summary').click();
  assert.equal(await history.locator('time').count(), 3);
  for(const date of ['2026-12-04','2026-12-03','2026-12-02'])
    assert.equal(await history.locator('time[datetime="'+date+'"]').count(), 1);
  assert.match(await history.innerText(), /\+2 kg/);
  assert.doesNotMatch(await first.locator('.v10-previous').allTextContents().then(values=>values.join(' ')), /99 kg|90 placas|80 kg/);
  await history.evaluate(node => node.scrollIntoView({block:'start'}));
  await capture(page,'foco-historico');
  await history.locator('summary').click();

  await page.locator('#flowJump').selectOption('2');
  await page.locator('#flow-ex-2 [data-flow-set="2:0:load"]').waitFor();
  await first.locator('[data-flow-set="0:0:load"]').waitFor({state:'hidden'});
  await page.reload();
  await click(page,'start');
  await page.locator('#flow-ex-2 [data-flow-set="2:0:load"]').waitFor();
  await page.locator('#flowJump').selectOption('0');
  await first.locator('[data-flow-set="0:0:load"]').fill('22');
  await click(page,'flowConfirm','0:0');
  await page.waitForFunction(() => B.draft.timing.activeRest?.source?.setNumber === 1);
  assert.equal(await page.evaluate(() => B.draft.exercises[0].sets[0].load), 22);
  await first.locator('#flow-0-series-0 summary').click();
  await click(page,'flowUndo','0:0');
  await page.waitForFunction(() => B.draft.exercises[0].sets[0].done === false && !B.draft.timing.activeRest);
  assert.equal(await page.evaluate(() => B.draft.exercises[0].sets[0].load), 22);
  await click(page,'flowConfirm','0:1');
  await page.waitForFunction(() => B.draft.timing.activeRest?.source?.setNumber===2);
  const details=first.locator('#flow-0-series-0 details');
  if(await details.getAttribute('open')===null)await details.locator('summary').click();
  await click(page,'flowRemoveSet','0:0');
  await page.waitForFunction(() => B.draft.exercises[0].sets.length===2);
  await first.locator('#flow-0-series-0 summary').click();
  await click(page,'flowUndo','0:0');
  await page.waitForFunction(() => B.draft.exercises[0].sets[0].done===false);
  assert.equal(await page.evaluate(() => B.draft.timing.activeRest),null);
  assert.deepEqual(await page.evaluate(() => B.sessions), previous);

  await click(page,'discardDraft');
  await page.waitForFunction(() => !B.draft);
  await page.evaluate(() => window.trustedClicks = 0);
  await page.locator(action('startRoutine','FOCUS-ROUTINE')).first().tap();
  let manualScrolls=0;
  for (let i=0;i<6;i++) {
    if(i>0) await page.waitForFunction(index => B.draft.activeIndex === index, i);
    for(let j=0;j<3;j++) {
      const confirm = page.locator(action('flowConfirm',i+':'+j));
      await confirm.waitFor();
      const centerIsReachable = await confirm.evaluate(button => {
        const box=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(box.x+box.width/2, box.y+box.height/2));
      });
      if(!centerIsReachable){
        manualScrolls++;
        await confirm.evaluate(button=>button.scrollIntoView({block:'center'}));
      }
      await confirm.tap();
      await page.waitForFunction(([x,y]) => B.draft.exercises[x].sets[y].done === true,[i,j]);
    }
    if(i<5) await page.locator('#flow-ex-'+i+' .v10-log').waitFor({state:'hidden'});
  }
  await page.locator(action('flowFinish')).tap();
  await page.waitForFunction(() => !B.draft && B.sessions.length===6);
  assert.equal(await page.evaluate(() => trustedClicks),20);
  assert.ok(manualScrolls<6, 'A jornada precisa ter menos rolagens manuais que a base');
  const summary=page.locator('.flow-completion-summary');
  assert.equal(await summary.getByText('18',{exact:true}).count(),1);
  await summary.evaluate(node => node.scrollIntoView({block:'start'}));
  await capture(page,'foco-resumo');
  assert.deepEqual(await page.evaluate(() => B.sessions.slice(0,-1)), previous);
  console.log('FOCO '+JSON.stringify({touches:20, manualScrolls}));
}

async function wakePreference(page) {
  await page.evaluate(() => {
    window.wakeCalls={requested:0,released:0};
    Object.defineProperty(navigator,'wakeLock',{value:{
      async request(type){
        if (type!=='screen') throw Error('Unexpected type');
        wakeCalls.requested++;
        const sentinel=new EventTarget();
        sentinel.release=async()=>{wakeCalls.released++;sentinel.dispatchEvent(new Event('release'))};
        return sentinel;
      }
    }});
  });
  await seed(page);
  await click(page,'startRoutine','FOCUS-ROUTINE');
  assert.deepEqual(await page.evaluate(() => wakeCalls),{requested:0,released:0});
  await page.locator('.flow-settings summary').click();
  await click(page,'toggleWorkoutWake');
  await page.waitForFunction(() => wakeCalls.requested===1);
  await click(page,'pause');
  await page.waitForFunction(() => wakeCalls.released===1);
}

(async () => {
  const browser = await engine.launch();
  try {
    for(const test of [focusedWorkout,wakePreference]){
      if(process.env.SILVA_CASE && process.env.SILVA_CASE!==test.name) continue;
      const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      await context.addInitScript(() => {
        Object.defineProperty(navigator,'connection',{value:{saveData:true}});
        window.trustedClicks=0;
        addEventListener('click',event=>{if(event.isTrusted&&event.target.closest('button')) trustedClicks++},true);
      });
      try{
        const page=await context.newPage();
        page.setDefaultTimeout(8000);
        page.on('dialog',dialog=>dialog.accept());
        await page.clock.install({time:new Date('2026-12-20T15:00:00Z')});
        await page.goto(process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/');
        await page.waitForFunction(() => typeof B !== 'undefined' && !!B && !!navigator.serviceWorker.controller);
        await test(page);
        console.log('PASS: '+test.name);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1});
