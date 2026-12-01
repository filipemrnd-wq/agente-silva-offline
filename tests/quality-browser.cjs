const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const engine = process.env.SILVA_TEST_BROWSER === 'webkit' ? webkit : chromium;
const url = process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/';
const action = (name, arg) => `[data-action="${name}"]${arg ? `[data-arg="${arg}"]` : ''}`;

async function seedPhoto(page, corrupted = false) {
  return page.evaluate(async corrupted => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const context = canvas.getContext('2d');
    context.fillStyle = '#b33538';
    context.fillRect(0, 0, 4, 4);
    const photo = corrupted ? 'data:image/jpeg;base64,AAAA' : canvas.toDataURL('image/jpeg');
    await edit(data => {
      data.catalog.push({id:'QUALITY-GYM', masterId:'EX-0207', name:'Flexora auditada', group:'Posteriores', type:'Máquina', number:'07', settings:{}, photo});
    });
    return photo;
  }, corrupted);
}

async function selectPhotoExercise(page) {
  await page.locator(action('start')).click();
  await page.locator(action('flowPicker')).click();
  await page.locator('#routineQuery').fill('Flexora auditada');
  return page.locator('.exercise-choice').filter({has: page.locator(action('flowToggle', 'local:QUALITY-GYM'))});
}

async function picture(page) {
  const photo = await seedPhoto(page);
  const row = await selectPhotoExercise(page);
  await row.locator('img.intel-photo').waitFor({timeout:4000});
  assert.equal(await row.locator('img.intel-photo').getAttribute('src'), photo);
  const choice = row.locator(action('flowToggle'));
  await choice.focus();
  await choice.press('Space');
  await page.waitForFunction(() => document.querySelector('[data-arg="local:QUALITY-GYM"]').getAttribute('aria-pressed') === 'true');
  assert.equal(await choice.evaluate(button => button === document.activeElement), true);
  await page.locator(action('flowApply')).click();
  const training = page.locator('#flow-ex-0 .flow-figure-slot');
  assert.equal(await training.locator('img.intel-photo').getAttribute('src'), photo);
  await training.getByRole('button', {name:'Ampliar imagem de Flexora auditada'}).click();
  const dialog = page.getByRole('dialog', {name:'Flexora auditada'});
  assert.equal(await dialog.locator('img.intel-photo').getAttribute('src'), photo);
  await dialog.getByRole('button', {name:'Fechar'}).click();
  assert.equal(await training.getByRole('button').evaluate(button => button === document.activeElement), true);
  assert.deepEqual(await page.evaluate(() => B.draft.exercises.map(({catalogId, masterId}) => [catalogId, masterId])), [['QUALITY-GYM','EX-0207']]);
}

async function brokenPhoto(page) {
  await seedPhoto(page, true);
  const row = await selectPhotoExercise(page);
  await row.locator(action('flowToggle')).click();
  await page.locator(action('flowApply')).click();
  const thumbnail = page.locator('#flow-ex-0 .flow-figure-slot');
  await thumbnail.getByText('Sem figura instalada').waitFor({timeout:4000});
  assert.equal(await thumbnail.getByRole('button').count(), 0);
}

async function schematic(page) {
  await page.locator(action('start')).click();
  await page.locator(action('flowPicker')).click();
  await page.locator('#routineQuery').fill('Supino reto com barra');
  const choice = page.locator(action('flowToggle', 'master:EX-0001'));
  const row = page.locator('.exercise-choice').filter({has:choice});
  await row.getByRole('img', {name:'Posição inicial esquemática'}).waitFor();
  await choice.click();
  await page.locator(action('flowApply')).click();
  const slot = page.locator('#flow-ex-0 .flow-figure-slot');
  await slot.locator('.visual-schematic svg').waitFor();
  await slot.getByRole('button', {name:'Ampliar imagem de Supino reto com barra'}).click();
  await page.getByRole('dialog').getByRole('img', {name:'Posição final esquemática'}).waitFor();
}

async function keyboard(page) {
  await page.locator(action('start')).click();
  await page.locator(action('flowPicker')).click();
  const field = page.getByRole('textbox', {name:'Buscar exercício ou aparelho'});
  await field.fill('Supino');
  const nav = page.getByRole('navigation', {name:'Principal', includeHidden:true});
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', {configurable:true, get:()=>innerHeight - 280});
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await nav.waitFor({state:'hidden', timeout:4000});
  assert.equal(await field.evaluate(input => input === document.activeElement), true);
  await page.evaluate(() => {
    delete visualViewport.height;
    document.activeElement.blur();
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await nav.waitFor({state:'visible', timeout:4000});
  assert.equal(await field.inputValue(), 'Supino');
}

async function timer(page) {
  await page.clock.install();
  await page.locator(action('start')).click();
  await page.waitForFunction(() => !!B.draft);
  await page.evaluate(async () => {
    await edit(data => data.draft.exercises.push({name:'Série auditada', group:'Peito', catalogId:null, restSeconds:5,
      sets:[{load:18,reps:10,unit:'kg',warmup:false,rir:null,note:'',done:false}]}));
    render();
  });
  await page.locator(action('classicMode')).click();
  await page.locator(action('confirmSet', '0')).click();
  await page.waitForFunction(() => B.draft.timing.activeRest);
  const active = await page.evaluate(() => C.clone(B.draft.timing.activeRest));
  assert.equal(active.end - active.start, 5000);
  await page.clock.fastForward(6500);
  await page.locator('#restClock').getByText('Concluído').waitFor();
  await page.locator(action('endRest')).waitFor({state:'hidden', timeout:4000});
  await page.reload();
  await page.waitForFunction(() => typeof B !== 'undefined' && B?.draft);
  await page.locator(action('start')).click();
  await page.locator(action('classicMode')).click();
  await page.locator('#restClock').getByText('Concluído').waitFor();
  await page.locator(action('endRest')).waitFor({state:'hidden', timeout:4000});
  assert.deepEqual(await page.evaluate(() => B.draft.timing.activeRest), active);
  assert.equal(await page.evaluate(() => timeSummary(B.draft).rest), 5000);
}

(async () => {
  const browser = await engine.launch();
  try {
    for (const test of [picture, brokenPhoto, schematic, keyboard, timer]) {
      if (process.env.SILVA_CASE && process.env.SILVA_CASE !== test.name) continue;
      const context = await browser.newContext({viewport:{width:320,height:700}, isMobile:true, hasTouch:true});
      await context.addInitScript(() => Object.defineProperty(navigator, 'connection', {value:{saveData:true}}));
      try {
        const page = await context.newPage();
        await page.goto(url);
        await page.waitForFunction(() => typeof B !== 'undefined' && !!B && !!navigator.serviceWorker.controller);
        await test(page);
        console.log(`PASS: ${test.name}`);
      } catch (error) {
        console.error(`FAIL: ${test.name}`, error);
        process.exitCode = 1;
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
