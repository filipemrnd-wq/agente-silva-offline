const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => Object.defineProperty(navigator, 'connection', {value:{saveData:true}}));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);

    const click = selector => page.locator(selector).first().click();
    await click('nav [data-go="Perfil"]');
    await click('[data-go="Minha academia"]');
    await click('[data-action="openLibrary"]');
    await page.locator('#libraryQuery').fill('bench press');
    const result = page.locator('.library-exercise').filter({ has: page.getByText('Supino reto com barra', { exact: true }) });
    await result.getByRole('img', { name: 'Posição inicial esquemática' }).waitFor({ timeout: 5000 });
    await result.getByRole('img', { name: 'Posição final esquemática' }).waitFor({ timeout: 5000 });
    const catalogUrl = 'https://exercise-dataset.com/exercises.json';
    const download = result.getByRole('button', { name: 'Baixar figuras' });
    await context.route(catalogUrl, route => route.abort('connectionfailed'));
    await download.click();
    await result.getByText('Não foi possível baixar. Verifique a conexão e tente novamente.').waitFor();
    await context.unroute(catalogUrl);
    let releaseDownload, reachedNetwork;
    const waitForDownload = new Promise(resolve => { reachedNetwork = resolve; });
    const pausedDownload = new Promise(resolve => { releaseDownload = resolve; });
    await context.route(catalogUrl, async route => {
      reachedNetwork();
      await pausedDownload;
      await route.continue();
    });
    await download.click();
    await waitForDownload;
    try {
      await click('nav [data-go="Perfil"]');
      await click('[data-go="Minha academia"]');
      await click('[data-action="openLibrary"]');
    } finally {
      releaseDownload();
    }
    const image = result.locator('.exercise-preview img[src^="blob:"]').first();
    await image.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.exercise-preview img')].some(img => img.complete && img.naturalWidth === 512));
    assert.equal(await result.locator('[data-action="addMaster"]').count(), 1);
    assert.equal(await page.evaluate(() => B.catalog.length), 0);

    await context.setOffline(true);
    await page.reload();
    await click('[data-action="start"]');
    await click('[data-action="flowPicker"]');
    await page.locator('#routineQuery').fill('bench press');
    const choice = page.locator('.exercise-choice').filter({ has: page.locator('[data-action="flowToggle"][data-arg="master:EX-0001"]') });
    await choice.locator('.exercise-preview img[src^="blob:"]').first().waitFor();
    const screenshots = process.env.VISUAL_OUT || 'visual-evidence';
    mkdirSync(screenshots, { recursive: true });
    await choice.scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(screenshots, 'selecao-com-figuras-offline-390x844.png') });
    await choice.locator('[data-action="flowToggle"]').click();
    await click('[data-action="flowApply"]');
    await page.waitForFunction(() => B.draft?.exercises.some(exercise => exercise.masterId === 'EX-0001'));
    assert.deepEqual(errors, []);
    console.log('PASS: visible figure before selection, direct RepDB download and offline selection of the same exercise.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
