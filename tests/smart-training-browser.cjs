const assert = require('node:assert/strict');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium, webkit } = require('playwright');

const useWebKit = process.env.SILVA_TEST_BROWSER === 'webkit';
const baseline = process.env.SILVA_SMART_BASELINE === '1';
const out = process.env.VISUAL_OUT || 'visual-evidence';
const size = { width: 390, height: 844 };

(async () => {
  const browser = await (useWebKit ? webkit : chromium).launch();
  try {
    const context = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
      window.confirmScroll = 0;
      window.interactions = { clicks: 0, fields: 0, menus: 0, scrollEvents: 0 };
      addEventListener('click', e => {
        if (e.isTrusted && e.target.closest('button')) interactions.clicks++;
        if (e.isTrusted && e.target.closest('summary')) interactions.menus++;
        if (e.isTrusted && e.target.closest('[data-action=flowConfirm]')) window.confirmScroll = scrollY;
      }, true);
      addEventListener('input', e => {
        if (e.isTrusted && e.target.matches('input, select, textarea')) interactions.fields++;
      }, true);
      addEventListener('scroll', () => interactions.scrollEvents++, { passive: true });
    });
    const page = await context.newPage();
    // WebKit's offline toggle blocks blob URLs. Abort HTTP on fallback instead.
    if (useWebKit) {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'onLine', { get: () => sessionStorage.getItem('silvaTestOffline') !== '1' });
      });
    }
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    await page.goto(process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller && typeof B !== 'undefined' && !!B);
    const version = (await page.locator('meta[name="silva-release"]').getAttribute('content')).replace(/\.0$/, '');
    let webkitReloading = false;
    if (useWebKit) {
      await page.evaluate(() => sessionStorage.setItem('silvaTestOffline', '1'));
      const origin=new URL(page.url()).origin;
      await context.route(/^https?:/, route => webkitReloading && new URL(route.request().url()).origin===origin?
        route.fallback():route.abort('internetdisconnected'));
    } else {
      await context.setOffline(true);
    }
    const reload = async () => {
      // The WebKit inspector intercepts navigations before the service worker.
      // Chromium exercises cold reload with network disabled. In WebKit, allow only the local origin during reload.
      webkitReloading=useWebKit;
      try { await page.reload(); }
      finally { webkitReloading=false; }
    };
    const click = selector => page.locator(selector).first().click();
    const action = (name, arg) => '[data-action="' + name + '"]' + (arg === undefined ? '' : '[data-arg="' + arg + '"]');
    const state = () => page.evaluate(() => C.clone(B));
    const shot = async (name, fullPage = false) => {
      mkdirSync(out, { recursive: true });
      await page.screenshot({ path: join(out, version + '-' + name + '.png'), fullPage, animations: 'disabled' });
    };
    const card = i => page.locator('#flow-ex-' + i);
    const center = locator => locator.evaluate(node => node.scrollIntoView({ block: 'center' }));
    const image = async (locator) => {
      await locator.waitFor();
      const panel = await locator.elementHandle();
      await page.waitForFunction(node => [...node.querySelectorAll('img[src^="blob:"]')].some(img =>
        img.complete && img.naturalWidth > 0 && img.getBoundingClientRect().width > 0), panel, {timeout: 9000});
      await panel.dispose();
    };

    await click(action('start'));
    await click(action('flowPicker'));
    await page.locator('#routineQuery').fill('cadeira flexora');
    const bilateral = page.locator('.exercise-choice').filter({ has: page.locator(action('flowToggle', 'master:EX-0207')) });
    const unilateral = page.locator('.exercise-choice').filter({ has: page.locator(action('flowToggle', 'master:EX-0210')) });
    await image(unilateral);
    await center(unilateral);
    await shot('01-selecao-flexora');
    await bilateral.locator(action('flowToggle')).click();
    await unilateral.locator(action('flowToggle')).click();
    await click(action('flowApply'));
    await card(0).waitFor();
    await center(card(1));
    if (!baseline) await image(card(1).locator('.flow-figure-slot'));
    await shot('02-inclusao');
    assert.deepEqual((await state()).draft.exercises.map(e => e.masterId), ['EX-0207', 'EX-0210']);
    if (!baseline) {
      assert.equal(await card(1).locator('.flow-figure-slot [data-exercise-id]').getAttribute('data-exercise-id'), 'EX-0210');
      await card(0).locator('.flow-figure-empty').waitFor();
      assert.equal(await card(0).locator('img[src]').count(), 0);
    }
    await click(action('discardDraft'));
    await page.waitForFunction(() => !B.draft);

    const fixture = await page.evaluate(async () => {
      const data = C.clone(B);
      const ids = ['EX-0207', 'EX-0210', 'EX-0037', 'EX-0014', 'EX-0032', 'EX-0005'];
      const plan = Array.from({ length: 3 }, () => ({ load: 19, reps: 9, unit: 'kg', warmup: false }));
      const exercises = ids.map((id, i) => {
        const master = masterById(id);
        const entry = masterCatalogEntry(data, master);
        if (i === 0) Object.assign(entry, { number: 'F-07', settings: { seat: '2', back: '4', handle: 'Neutra', position: 'Sentado' } });
        // The first entry exercises recovery of a legacy ficha carrying only catalogId.
        return { name: entry.name, group: entry.group, catalogId: entry.id, ...(i ? {masterId: id} : {}), restSeconds: i === 0 ? 120 : i === 1 ? 45 : 0, plan: C.clone(plan) };
      });
      const historical = { id: 'SMART-HISTORY', date: C.START, generalWarmup: false, notes: 'Sintético', groups: ['Posteriores'], exercises: [{ ...exercises[0], sets: [{ ...plan[0], rir: null, note: '' }] }] };
      delete historical.exercises[0].plan;
      data.sessions.push(historical);
      (data.routines??=[]).push({ id: 'SMART-ROUTINE', name: 'Ficha de teste', version: 1, updatedAt: new Date().toISOString(), exercises, versions: [] });
      await commit(data);
      render();
      return { routines: C.clone(data.routines), sessions: C.clone(data.sessions) };
    });
    await page.clock.install();
    await click(action('startRoutine', 'SMART-ROUTINE'));
    await card(5).waitFor();
    await center(card(0));
    await shot('03-treino-multiplo', true);
    const restValue = i => card(i).locator(action('flowRestEdit'));
    const close = () => page.locator('dialog[open] [data-close-dialog]').click();
    const box = page.locator('dialog[open]');
    if (!baseline) {
      await image(card(1).locator('.flow-figure-slot'));
      await center(card(1).locator('.flow-figure-slot'));
      const beforeZoom = await state();
      const scroll = await page.evaluate(() => scrollY);
      await card(1).locator(action('flowFigure')).click();
      await box.getByText('Inicial · Esquema Silva', { exact: true }).waitFor();
      await box.getByText('Final · Esquema Silva', { exact: true }).waitFor();
      await page.waitForFunction(() => {
        const figures=[...document.querySelectorAll('dialog[open] img[src]')];
        return figures.length===2 && figures.every(img=>img.complete && img.naturalWidth>0);
      });
      await shot('04-ampliacao');
      await close();
      await box.waitFor({state:'detached'});
      assert.equal(await page.evaluate(() => scrollY), scroll);
      assert.deepEqual(await state(), beforeZoom);
      await center(card(0).locator('.flow-figure-slot'));
      await shot('05-sem-figura');
      assert.equal(await card(0).locator('.flow-figure-slot [data-exercise-id]').getAttribute('data-exercise-id'), 'EX-0207');
      assert.equal(await card(0).locator('.flow-figure-slot img[src]').count(), 0);
      // Exercise selection and workout share the existing cache path. The fixture is a synthetic imported image.
      const reference = process.env.SILVA_FLEXORA_REFERENCE;
      if (reference) {
        const images = ['start','end'].map(phase => ({ phase, base64:readFileSync(join(reference,'flexora-'+phase+'.webp')).toString('base64') }));
        await page.evaluate(async images => {
          const items = images.map(({phase,base64}) => ({
            id:'EX-0207', phase, origin:'repdb',
            blob:new Blob([Uint8Array.from(atob(base64), ch=>ch.charCodeAt(0))], {type:'image/webp'})
          }));
          await visualPackApply(items);
        }, images);
      } else await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 20;
        canvas.getContext('2d').fillRect(2, 2, 16, 16);
        const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        await visualPackApply([{id:'EX-0207', phase:'start', blob:png, origin:'personal'}]);
      });
      await reload();
      await click(action('start'));
      await center(card(0));
      await image(card(0).locator('.flow-figure-slot'));
      await card(0).locator(action('flowFigure')).click();
      await box.getByText(reference?'Inicial · RepDB':'Inicial · Pessoal', { exact: true }).waitFor();
      if (reference) await shot('04-ampliacao-flexora-bilateral');
      await close();
      await box.waitFor({state:'detached'});
      await center(restValue(0));
      assert.match(await restValue(0).innerText(), /02:00/);
      await card(0).locator(action('flowRestPlus')).click();
      await page.waitForFunction(()=>B.draft.exercises[0].restSeconds===135);
      assert.match(await restValue(0).innerText(), /02:15/);
      assert.match(await restValue(1).innerText(), /00:45/);
      await restValue(0).click();
      await box.getByRole('spinbutton', {name:'Minutos'}).fill('60');
      await box.getByRole('spinbutton', {name:'Segundos'}).fill('1');
      await box.getByRole('button', {name:'Salvar', exact:true}).click();
      await box.getByRole('alert').waitFor();
      await box.getByRole('spinbutton', {name:'Minutos'}).fill('2');
      await box.getByRole('spinbutton', {name:'Segundos'}).fill('30');
      await box.getByRole('spinbutton', {name:'Segundos'}).press('Enter');
      await box.waitFor({state:'detached'});
      assert.equal((await state()).draft.exercises[0].restSeconds, 150);
      await shot('06-intervalo');
      await center(restValue(1));
      await restValue(1).click();
      await box.getByRole('button', {name:'Desligar intervalo'}).click();
      await box.waitFor({state:'detached'});
      assert.equal((await state()).draft.exercises[1].restSeconds, 0);

      const order = (await state()).draft.exercises.map(e => e.catalogId);
      await center(page.locator('#flowJump'));
      await page.selectOption('#flowJump', '2');
      await page.waitForFunction(() => B.draft.activeIndex === 2);
      assert.deepEqual((await state()).draft.exercises.map(e => e.catalogId), order);
      assert.equal((await state()).draft.exercises.flatMap(e => e.sets).filter(t => t.done).length, 0);
    } else {
      await card(1).locator('.visual-context > summary').click();
      await image(card(1).locator('.visual-context'));
      await center(card(1).locator('.visual-context .visual-frames').first());
      await shot('04-figura-no-copiloto');
      await card(1).locator('.visual-context > summary').click();
      await center(card(0));
      await shot('05-sem-figura');
      await page.locator('.companion > details > summary').click();
      await center(page.locator('#exerciseRest'));
      await shot('06-intervalo');
    }
    for (let i = 0; i < 3; i++) {
      const confirm = page.locator(action('flowConfirm', '0:' + i));
      await center(confirm);
      await confirm.click();
      await page.waitForFunction(i => B.draft.exercises[0].sets[i].done, i);
      if (!baseline) {
        await page.waitForFunction(i => document.querySelector('#flow-0-series-'+i+' .confirmed-series'), i);
        assert.deepEqual(await page.evaluate(() => [scrollY, confirmScroll]), await page.evaluate(() => [confirmScroll, confirmScroll]));
      }
    }
    const active = (await state()).draft.timing.activeRest;
    assert.ok(active.end > active.start);
    await shot('07-descanso-ativo');
    if (!baseline) {
      assert.equal(active.source.name, 'Cadeira flexora');
      assert.equal(active.source.setNumber, 3);
      assert.match(await page.locator('.flow-dock-source').innerText(), /Próxima série: Cadeira flexora unilateral · 1/);
      await click(action('adjustRest', 15));
      await page.waitForFunction(end=>B.draft.timing.activeRest.end===end, active.end+15000);
      assert.equal((await state()).draft.timing.activeRest.end, active.end + 15000);
      await center(restValue(0));
      await card(0).locator(action('flowRestMinus')).click();
      await page.waitForFunction(()=>B.draft.exercises[0].restSeconds===135);
      assert.equal((await state()).draft.timing.activeRest.end, active.end + 15000);
      await click(action('adjustRest', -15));
      await page.waitForFunction(end=>B.draft.timing.activeRest.end===end, active.end);
      assert.equal((await state()).draft.exercises[0].restSeconds, 135);
    }

    await reload();
    await click(action('start'));
    const restored = await state();
    assert.equal(restored.draft.timing.activeRest.start, active.start);
    assert.equal(restored.draft.timing.activeRest.end, active.end);
    if (!baseline) {
      assert.match(await restValue(0).innerText(), /02:15/);
      assert.match(await restValue(1).innerText(), /00:00/);
    }
    await page.clock.setSystemTime(active.end + 1000);
    await page.waitForFunction(() => document.querySelector('#flowRestMini')?.textContent === 'Concluído');
    await center(card(0));
    await shot('08-descanso-concluido');
    await shot('11-exercicio-concluido');

    if (!baseline) {
      await center(restValue(1));
      await card(1).locator(action('flowRestPlus')).click();
      await page.waitForFunction(()=>B.draft.exercises[1].restSeconds===15);
      const firstUnilateral=page.locator(action('flowConfirm', '1:0'));
      await center(firstUnilateral);
      await firstUnilateral.click();
      await page.waitForFunction(()=>B.draft.timing.activeRest?.source.name==='Cadeira flexora unilateral');
      await click(action('endRest'));
      await page.waitForFunction(()=>!B.draft.timing.activeRest);
      const restLog=(await state()).draft.timing.rests;
      assert.equal(restLog.at(-2).source.setNumber, 3);
      assert.equal(restLog.at(-2).end, active.end);
      assert.equal(restLog.at(-1).source.setNumber, 1);
      assert.ok(restLog.at(-1).end - restLog.at(-1).start < 15000);
      await click(action('pause'));
      await page.waitForFunction(()=>B.draft.timing.pausedAt!=null);
      await click(action('start'));
      await page.waitForFunction(()=>B.draft.timing.pausedAt==null);

      await center(card(0).locator(action('flowEquipment')));
      await card(0).locator(action('flowEquipment')).click();
      await box.getByText(/cadastro permanente/).waitFor();
      await box.getByLabel('Banco', {exact:true}).fill('3');
      await shot('09-regulagem');
      await box.getByRole('button', {name:'Salvar', exact:true}).click();
      await box.waitFor({state:'detached'});
      assert.match(await card(0).locator('.equipment-info').innerText(), /Banco: 3/);
      await reload();
      await click(action('start'));
      assert.match(await card(0).locator('.equipment-info').innerText(), /Banco: 3/);
    } else {
      await page.evaluate(() => { view.catalogId=B.draft.exercises[0].catalogId; nav('Cadastro aparelho'); });
      await shot('09-regulagem');
      await page.evaluate(() => nav('Meu treino'));
    }

    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({width, height:size.height});
      await center(card(0).locator('.v10-log'));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      if (!baseline) {
        const geometry = await page.evaluate(() => {
          const dock = document.querySelector('#flowDock').getBoundingClientRect();
          const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
          return { overlap: Math.max(0,dock.bottom-nav.top),
            small: [...document.querySelectorAll('.flow-exercise button, #flowDock button')].filter(b=>{
              const r=b.getBoundingClientRect();
              return r.width && (r.width<44 || r.height<44);
            }).map(b=>b.textContent.trim()) };
        });
        assert.ok(geometry.overlap <= 1, 'Barra sobreposta à navegação');
        assert.deepEqual(geometry.small, []);
        await center(card(5).locator('[data-flow-set="5:2:reps"]'));
        const clickTarget = await card(5).locator('[data-flow-set="5:2:reps"]').evaluate(field => {
          const r = field.getBoundingClientRect();
          return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) === field;
        });
        assert.equal(clickTarget, true, 'Última série acessível');
        await center(card(0).locator('.v10-log'));
      }
      await shot('12-barra-' + width);
    }

    await page.setViewportSize(size);
    await center(card(0).locator('[data-flow-set="0:0:load"]'));
    await card(0).locator('[data-flow-set="0:0:load"]').focus();
    if (!baseline) {
      // Emulate the visual viewport reduction reported by a software keyboard.
      await page.evaluate(() => {
        const v = visualViewport;
        Object.defineProperty(v, 'height', {configurable:true, get:()=>innerHeight - 280});
        v.dispatchEvent(new Event('resize'));
      });
      await page.locator('#flowDock').waitFor({state:'hidden'});
    }
    await page.setViewportSize({width:size.width, height:564});
    await shot('10-campo-focado-viewport-reduzida');
    await page.evaluate(() => {
      delete visualViewport.height;
      document.activeElement.blur();
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.setViewportSize(size);
    await center(page.locator(action('classicMode')));
    await click(action('classicMode'));
    await page.locator('#series-0').waitFor();
    await page.evaluate(() => scrollTo(0,0));
    await shot('13-fluxo-classico');
    await click(action('discardDraft'));
    await page.waitForFunction(() => !B.draft);
    await page.evaluate(() => nav('Treinar'));

    await page.evaluate(() => {
      Object.assign(interactions, { clicks: 0, fields: 0, menus: 0, scrollEvents: 0 });
    });
    const start = Date.now();
    let scrolls = 0;
    await click(action('startRoutine', 'SMART-ROUTINE'));
    for (let x = 0; x < 6; x++) {
      for (let y = 0; y < 3; y++) {
        const confirm = page.locator(action('flowConfirm', x + ':' + y));
        const clickable = await confirm.evaluate(button => {
          const r = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        });
        if (!clickable) {
          await center(confirm);
          scrolls++;
        }
        await confirm.click();
        await page.waitForFunction(([i, j]) => B.draft?.exercises[i].sets[j].done === true, [x, y]);
      }
    }
    await click(action('flowFinish'));
    await page.waitForFunction(() => !B.draft && B.sessions.length === 2);
    const metrics = await page.evaluate(() => interactions);
    assert.equal(metrics.clicks, 20);
    assert.equal(metrics.fields, 0);
    assert.equal(metrics.menus, 0);
    const saved = await state();
    assert.deepEqual(saved.sessions.slice(0, -1), fixture.sessions);
    assert.deepEqual(saved.routines, fixture.routines);
    console.log('Produtividade ' + JSON.stringify({ ...metrics, programmedScrolls: scrolls, durationMs: Date.now() - start }));
    if (!baseline) {
      // Export the actual backup, clear one synthetic session locally, then restore the downloaded file.
      const visualBefore=(await page.evaluate(()=>visualPackSnapshot())).images;
      await page.evaluate(() => nav('Meus dados'));
      const downloading=page.waitForEvent('download');
      await click(action('backup'));
      const backup=await downloading;
      const path=await backup.path();
      await page.evaluate(()=>edit(b=>{b.sessions.pop()}));
      await click(action('restore'));
      await page.locator('#import').setInputFiles(path);
      await page.waitForFunction(()=>B.sessions.length===2);
      const restored=await state();
      for(const key of ['sessions','routines','catalog','body','goals','recovery','checkpoints','preferences']){
        assert.deepEqual(restored[key],saved[key],key);
      }
      assert.deepEqual((await page.evaluate(()=>visualPackSnapshot())).images,visualBefore);
      console.log('PASS: imagens, cache offline, ampliação, navegação, descanso, regulagem, backup e restauração, fluxo clássico e quatro larguras.');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
