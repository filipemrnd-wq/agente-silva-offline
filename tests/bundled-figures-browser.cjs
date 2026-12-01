const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && !!B);
    await page.locator('[data-action="start"]').first().click();
    await page.locator('[data-action="flowPicker"]').first().click();
    await page.locator('#routineQuery').fill('landmine row');
    const row = page.locator('.exercise-choice').filter({
      has: page.locator('[data-action="flowToggle"][data-arg="master:EX-0037"]')
    });
    await row.getByText('Inicial · Esquema Silva', { exact: true }).waitFor({ timeout: 5000 });
    await row.getByText('Final · Esquema Silva', { exact: true }).waitFor();
    await row.locator('img[src^="blob:"]').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    assert.equal(await row.getByRole('button', { name: /baixar figuras/i }).isVisible(), false);

    const screenshots = process.env.VISUAL_OUT || 'visual-evidence';
    mkdirSync(screenshots, { recursive: true });
    await row.scrollIntoViewIfNeeded();
    await row.evaluate(element => element.scrollIntoView({ block:'center' }));
    await page.screenshot({ path: join(screenshots, 'biblioteca-figuras-selecao-390x844.png') });

    await row.locator('[data-action="flowToggle"]').click();
    await page.locator('[data-action="flowApply"]').first().click();
    await page.waitForFunction(() => B.draft?.exercises.some(exercise => exercise.masterId === 'EX-0037'));
    await page.evaluate(() => nav('Biblioteca de exercícios'));
    await page.locator('#libraryQuery').fill('Remada unilateral com barra');
    const exercise = page.locator('.library-exercise').filter({ has: page.getByText('Remada unilateral com barra', { exact: true }) });
    await exercise.getByText('Inicial · Esquema Silva', { exact: true }).waitFor();

    const coverage = await page.evaluate(async () => {
      let frames = 0;
      const entries = Object.entries(SILVA_BUNDLED_FIGURES);
      const ids = new Set(MASTER_EXERCISES.map(exercise => exercise.id));
      for (const [id, entry] of entries) {
        if (!ids.has(id)) throw new Error('Unknown exercise: ' + id);
        for (const frame of entry.frames) {
          const response = await fetch(frame.path);
          if (!response.ok) throw new Error('Missing offline: ' + frame.path);
          const bitmap = await createImageBitmap(await response.blob());
          bitmap.close();
          frames++;
        }
      }
      return { exercises: entries.length, frames };
    });
    assert.deepEqual(coverage, { exercises: 69, frames: 131 });
    await exercise.getByText('Gerenciar imagens', { exact: true }).click();
    const raw = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAF0lEQVR4nGM83ujAQAgwEVQxqmgAFAEAvAEBoGQ6j48AAAAASUVORK5CYII=', 'base64');
    await exercise.locator('input[data-visual-file="EX-0037:start"]').setInputFiles({ name:'pessoal.png', mimeType:'image/png', buffer:raw });
    await exercise.getByText('Inicial · Pessoal', { exact: true }).waitFor();
    await exercise.getByText('Final · Esquema Silva', { exact: true }).waitFor();
    await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && !!B);
    await page.evaluate(() => nav('Biblioteca de exercícios'));
    await page.locator('#libraryQuery').fill('Remada unilateral com barra');
    await exercise.getByText('Inicial · Pessoal', { exact: true }).waitFor();
    await exercise.getByText('Final · Esquema Silva', { exact: true }).waitFor();
    await page.locator('#libraryQuery').fill('Tríceps testa inclinado');
    const single = page.locator('.library-exercise').filter({ has: page.getByText('Tríceps testa inclinado', { exact: true }) });
    await single.locator('figcaption').filter({ hasText: /^Referência/ }).waitFor();
    await single.getByRole('link', { name: /Open Exercise Art.*CC BY-SA 4.0/ }).waitFor();
    await page.evaluate(() => {
      const originalFetch = window.fetch;
      window.fetch = (input, options) => String(input).endsWith('/EX-0036-end.webp')
        ? Promise.resolve(new Response('invalid WebP', { headers: { 'Content-Type': 'image/webp' } }))
        : originalFetch(input, options);
    });
    await page.locator('#libraryQuery').fill('Remada Meadows');
    const meadows = page.locator('.library-exercise').filter({ has: page.getByText('Remada Meadows', { exact: true }) });
    await meadows.getByText('Não foi possível carregar esta figura.').waitFor();
    await meadows.getByRole('img', { name: 'Posição inicial' }).waitFor();
    assert.equal(await meadows.getByRole('img', { name: 'Posição final' }).count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: 69 bundled exercises and 131 decoded offline frames, picker, preserved personal priority and per-source credits.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
