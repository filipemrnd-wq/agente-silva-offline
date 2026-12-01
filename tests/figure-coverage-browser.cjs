const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => Object.defineProperty(navigator, 'connection', {value:{saveData:true}}));
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(() => nav('Biblioteca de exercícios'));

    async function verifyDownload(name, credit) {
      await page.locator('#libraryQuery').fill(name);
      const result = page.locator('.library-exercise').filter({ has: page.getByText(name, { exact: true }) });
      await result.getByRole('button', { name: /^Baixar figuras/ }).click();
      await result.getByText('Figuras disponíveis offline.').waitFor({ timeout: 12000 });
      await result.getByText('Inicial · ' + credit, { exact: true }).waitFor();
      await result.getByText('Final · ' + credit, { exact: true }).waitFor();
    }

    await verifyDownload('Supino inclinado com barra', 'RepDB');
    await verifyDownload('Supino declinado com halteres', 'Free Exercise DB');
    await page.locator('#libraryQuery').fill('Agachamento pendular');
    const pendulum = page.locator('.library-exercise').filter({ has: page.getByText('Agachamento pendular', { exact: true }) });
    const restoreFetch = await page.evaluateHandle(() => {
      const originalFetch = window.fetch;
      window.fetch = (input, options) => {
        if (String(input).endsWith('/figuras/wger/EX-0183-0.webp')) {
          return Promise.resolve(new Response('invalid WebP', { headers: { 'Content-Type': 'image/webp' } }));
        }
        return originalFetch(input, options);
      };
      return () => { window.fetch = originalFetch; };
    });
    await pendulum.getByRole('button', { name: 'Baixar figuras' }).click();
    await pendulum.getByText('Não foi possível baixar. Verifique a conexão e tente novamente.').waitFor();
    assert.equal(await page.evaluate(async () => {
      const cache = await caches.open('silva-user-visual-v1');
      return !!await cache.match(visualCacheKey('EX-0183', 'start'));
    }), false);
    await restoreFetch.evaluate(restore => restore());
    await restoreFetch.dispose();
    await pendulum.getByRole('button', { name: 'Baixar figuras' }).click();
    await pendulum.getByRole('link', { name: /polloperro.*CC BY-SA 4.0/ }).waitFor();
    assert.equal(await pendulum.locator('[data-action="repInstallExercise"]').isVisible(), false);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && !!B);
    await page.evaluate(() => nav('Biblioteca de exercícios'));
    await page.locator('#libraryQuery').fill('Supino declinado com halteres');
    await page.getByText('Inicial · Free Exercise DB', { exact: true }).waitFor();
    await page.locator('#libraryQuery').fill('Agachamento pendular');
    await page.getByRole('link', { name: /polloperro.*CC BY-SA 4.0/ }).waitFor();
    assert.equal(await pendulum.locator('[data-action="repInstallExercise"]').isVisible(), false);
    assert.equal(await page.evaluate(() => B.catalog.length), 0);
    console.log('PASS: previously missing variants show their reviewed source and remain available offline.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
