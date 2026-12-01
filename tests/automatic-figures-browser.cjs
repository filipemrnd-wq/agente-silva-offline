const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');

(async () => {
  const useWebKit=process.env.SILVA_TEST_BROWSER==='webkit';
  const engine=useWebKit?webkit:chromium;
  const browser = await engine.launch();
  let page;
  const screenshots = process.env.VISUAL_OUT || 'visual-evidence';
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true});
    await context.addInitScript(() => {
      const encode = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
        if(type==='image/webp'&&window.noWebpBlob){queueMicrotask(()=>callback(null));return;}
        return encode.call(this, callback, type === 'image/webp' ? 'image/png' : type, quality);
      };
    });
    let webKitOffline=false;
    if(useWebKit){
      // WebKit's forced-offline protocol also disables reading local File/Blob URLs.
      // Block HTTP while keeping local file and cache operations available.
      await context.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{get:()=>sessionStorage.getItem('figureTestOffline')!=='1'});
      });
      await context.route(/^https?:/,route=>webKitOffline?route.abort('internetdisconnected'):route.fallback());
    }
    page = await context.newPage();
    async function setOffline(offline){
      if(!useWebKit)return context.setOffline(offline);
      webKitOffline=offline;
      await page.evaluate(offline=>{
        sessionStorage.setItem('figureTestOffline',offline?'1':'0');
        window.dispatchEvent(new Event(offline?'offline':'online'));
      },offline);
    }
    await page.goto(process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await setOffline(true);
    await page.evaluate(() => {window.noWebpBlob=true;nav('Biblioteca de exercícios')});
    await page.locator('#libraryQuery').fill('Supino articulado horizontal');
    const personal = page.locator('.library-exercise').filter({
      has:page.getByText('Supino articulado horizontal',{exact:true})
    });
    await personal.getByText('Gerenciar imagens',{exact:true}).click();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAF0lEQVR4nGM832jEQAgwEVQxqmgAFAEAsbsBmpIUtDAAAAAASUVORK5CYII=','base64');
    await personal.locator('input[data-visual-file="EX-0017:start"]').setInputFiles({
      name:'pessoal.png',mimeType:'image/png',buffer:png
    });
    await personal.getByText('Inicial · Pessoal',{exact:true}).waitFor();
    await page.evaluate(() => {window.noWebpBlob=false});
    let releaseCatalog;
    const catalogGate = new Promise(resolve => {releaseCatalog=resolve});
    await context.route('https://exercise-dataset.com/exercises.json',async route => {
      await catalogGate;
      await route.continue();
    });
    await page.evaluate(() => openFlowPicker('flowWorkout'));
    await page.locator('#routineQuery').fill('Supino articulado inclinado');
    const row = page.locator('.exercise-choice').filter({has:page.locator('[data-action="flowToggle"][data-arg="master:EX-0018"]')});
    await row.getByRole('button',{name:'Baixar figuras'}).waitFor();
    await setOffline(false);
    await row.getByText('Inicial · Free Exercise DB',{exact:true}).waitFor({timeout:12000});
    await row.getByText('Final · Free Exercise DB',{exact:true}).waitFor({timeout:12000});
    releaseCatalog();
    assert.equal(await row.getByRole('button',{name:'Baixar figuras'}).isVisible(),false);
    const type = await page.evaluate(async () => {
      const cache = await caches.open('silva-user-visual-v1');
      return (await cache.match(visualCacheKey('EX-0018','start'))).headers.get('Content-Type');
    });
    assert.equal(type,'image/png');
    await page.waitForFunction(async () => {
      const cache = await caches.open('silva-user-visual-v1');
      return !!await cache.match(visualCacheKey('EX-0017','end')) &&
        !!await cache.match(visualCacheKey('EX-0001','end'));
    });
    const priority = await page.evaluate(async () => {
      const cache = await caches.open('silva-user-visual-v1');
      return (await cache.match(visualCacheKey('EX-0017','start'))).headers.get('X-Silva-Figure-Origin');
    });
    assert.equal(priority,'personal');
    mkdirSync(screenshots,{recursive:true});
    await row.evaluate(element => element.scrollIntoView({block:'center'}));
    await page.screenshot({path:join(screenshots,'figuras-automaticas-390x844.png')});
    await setOffline(true);
    if(!useWebKit)await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && !!B);
    await page.evaluate(() => nav('Biblioteca de exercícios'));
    await page.locator('#libraryQuery').fill('Supino articulado inclinado');
    const entry=page.locator('.library-exercise').filter({has:page.getByText('Supino articulado inclinado',{exact:true})});
    await entry.getByText('Inicial · Free Exercise DB',{exact:true}).waitFor();
    const offlineImage=entry.locator('img[src^="blob:"]').first();
    await offlineImage.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img=document.querySelector('.library-exercise .visual-local[data-exercise-id="EX-0018"] img[src^="blob:"]');
      return img?.complete&&img.naturalWidth>0;
    });
    const snapshot = await page.evaluate(async () => {
      const pack = await visualPackSnapshot();
      const images = pack.images.filter(item => item.id === 'EX-0018');
      const rows = await visualPackRead(new Blob([JSON.stringify({...pack,images})]));
      const cache = await caches.open('silva-user-visual-v1');
      await cache.delete(visualCacheKey('EX-0018','start'));
      await cache.delete(visualCacheKey('EX-0018','end'));
      await visualPackRestore(rows);
      const restored = (await visualPackSnapshot()).images.filter(item => item.id === 'EX-0018');
      return {types:rows.map(row => row.blob.type),original:images,restored};
    });
    assert.deepEqual(snapshot.types,['image/png','image/png']);
    assert.deepEqual(snapshot.original,snapshot.restored);
    await page.locator('#libraryQuery').fill('Supino articulado horizontal');
    await personal.getByText('Gerenciar imagens',{exact:true}).click();
    page.once('dialog', dialog => dialog.accept());
    await personal.getByRole('button',{name:'Remover figuras locais'}).click();
    await personal.getByText('Inicial · Pessoal',{exact:true}).waitFor({state:'hidden'});
    await context.unroute('https://exercise-dataset.com/exercises.json');
    await context.route('https://exercise-dataset.com/exercises.json',route => route.fulfill({json:{exercises:[]}}));
    await page.evaluate(async () => {
      const cache=await caches.open('silva-user-visual-v1');
      await cache.delete(visualCacheKey('EX-0018','start'));
      await cache.delete(visualCacheKey('EX-0018','end'));
      nav('Treinar');
    });
    await page.locator('[data-action="start"]').first().click();
    await page.evaluate(() => {view.classicMode=true;view.advanced=true;render()});
    await page.locator('#search').fill('Supino articulado inclinado');
    const inline=page.locator('#results .visual-local[data-exercise-id="EX-0018"]');
    await inline.getByRole('button',{name:'Baixar figuras'}).waitFor();
    await page.evaluate(() => {
      let failure=true,offset=0;
      const nativeFetch=window.fetch,nativeTimeout=window.setTimeout,nativeNow=Date.now;
      window.fetch=(input,options)=>{
        if(failure&&String(input).endsWith('/Leverage_Incline_Chest_Press/0.jpg')){
          failure=false;
          return Promise.resolve(new Response('',{status:503}));
        }
        return nativeFetch(input,options);
      };
      Date.now=()=>nativeNow()+offset;
      window.setTimeout=(handler,delay,...args)=>handler===syncAutomaticFigures
        ?nativeTimeout(()=>{offset+=delay+10;handler(...args)},50)
        :nativeTimeout(handler,delay,...args);
    });
    await setOffline(false);
    await inline.getByText('Não foi possível baixar.',{exact:false}).waitFor();
    await inline.getByText('Inicial · Free Exercise DB',{exact:true}).waitFor();
    assert.equal(await page.evaluate(async () => {
      const cache=await caches.open('silva-user-visual-v1');
      return !!await cache.match(visualAutoOptOutKey('EX-0017')) &&
        !await cache.match(visualCacheKey('EX-0017','start')) &&
        !await cache.match(visualCacheKey('EX-0017','end'));
    }),true);
    console.log('PASS: automatic resume, transient retry, classic selector, intentional removal, personal priority, PNG fallback and exact offline backup.');
  } catch(error) {
    if(page){
      mkdirSync(screenshots,{recursive:true});
      await page.screenshot({path:join(screenshots,'erro-figuras-automaticas.png')}).catch(()=>{});
      console.error('Figure test state:',await page.evaluate(async()=>{
        const cache=await caches.open('silva-user-visual-v1');
        const photo=await cache.match(visualCacheKey('EX-0017','start'));
        return {screen,online:navigator.onLine,status:document.querySelector('#status')?.textContent,
          personalType:photo?.headers.get('Content-Type'),personalBytes:photo&&((await photo.blob()).size),
          bitmapDecoder:typeof createImageBitmap,library:document.body.innerText.slice(-650)};
      }).catch(()=>null));
    }
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
