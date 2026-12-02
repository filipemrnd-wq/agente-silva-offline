const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const useWebKit = process.env.SILVA_TEST_BROWSER === 'webkit';

const previousRelease = process.env.SILVA_PREVIOUS_RELEASE || '10.4.3';
const candidateHtml = require('node:fs').readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const release = candidateHtml.match(/name="silva-release" content="(\d+\.\d+\.\d+)"/)[1];

const python = `
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

root = Path(sys.argv[1])
class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".webp": "image/webp"}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root / "site"), **kwargs)

    def do_GET(self):
        if self.path == "/intelligence.js" and (root / "stale").exists():
            body = (root / "legacy" / "intelligence.js").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/figuras/biblioteca-10.4.3/EX-0037-start.webp" and (root / "corrupt").exists():
            self.send_response(200)
            self.send_header("Content-Type", "image/webp")
            self.end_headers()
            self.wfile.write(b"RIFF invalid WebP")
            return
        super().do_GET()

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
print(server.server_port, flush=True)
server.serve_forever()
`;

(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'silva-update-'));
  let browser, server;
  try {
    const baseline=process.env.SILVA_BASELINE || '/tmp/silva-baseline';
    await fs.symlink(baseline, path.join(root,'site'));
    await fs.symlink(baseline, path.join(root,'legacy'));
    server = spawn('python3', ['-u','-c',python,root], {stdio:['ignore','pipe','ignore']});
    const [chunk] = await Promise.race([
      once(server.stdout,'data'),
      once(server,'exit').then(([code]) => { throw new Error('Test server exited: '+code); }),
    ]);
    const port = Number(chunk.toString().trim());
    assert.ok(port > 0);
    browser = await (useWebKit ? webkit : chromium).launch({headless:true});
    const context = await browser.newContext({ viewport:{width:390,height:844} });
    await context.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto('http://127.0.0.1:' + port + '/');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller && typeof B !== 'undefined' && !!B);
    assert.equal(await page.evaluate(() => SILVA_RELEASE), previousRelease);
    const snapshot = await page.evaluate(async () => {
      const data = C.empty();
      data.catalog = [{id:'MIGRATION-APPARATUS',masterId:'EX-0037',name:'Remada do teste',group:'Costas',equipment:'Barra',number:'3',type:'Barra',aliases:[],settings:{seat:'3'}}];
      data.sessions = [{id:'MIGRATION-SESSION',date:C.START,generalWarmup:false,notes:'Fixture teste',groups:['Costas'],exercises:[{name:data.catalog[0].name,group:'Costas',catalogId:data.catalog[0].id,masterId:'EX-0037',sets:[{load:57.5,reps:8,unit:'kg',warmup:false,rir:null,note:''}]}]}];
      data.routines = [{
        id:'MIGRATION-ROUTINE',name:'Ficha anterior',version:1,updatedAt:new Date().toISOString(),
        exercises:[{name:data.catalog[0].name,group:'Costas',catalogId:data.catalog[0].id,plan:[{load:57.5,reps:8,unit:'kg',warmup:false}]}],
        versions:[]
      }];
      C.validate(data);
      await new Promise((resolve,reject) => {
        const tx = db.transaction('state','readwrite');
        tx.objectStore('state').put(data,'main');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 10;
      canvas.getContext('2d').fillRect(0,0,10,10);
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp'));
      await visualPackApply([{id:'EX-0037',phase:'start',origin:'personal',blob}]);
      return {data, visual:(await visualPackSnapshot()).images};
    });
    await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && B?.sessions.length === 1);
    await fs.symlink(process.cwd(), path.join(root,'candidate'));
    await fs.writeFile(path.join(root,'stale'),'');
    await fs.rename(path.join(root,'candidate'), path.join(root,'site'));
    const observeCandidate = () => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const rejected = new Promise(resolve => registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => {
          if (['redundant','installed'].includes(worker.state))resolve(worker.state);
        });
      }, {once:true}));
      await registration.update();
      return rejected;
    });
    for(const defect of ['stale','corrupt']){
      if(defect==='corrupt')await fs.writeFile(path.join(root,defect),'');
      assert.equal(await observeCandidate(), 'redundant', defect+' candidate must be rejected');
      assert.equal(await page.evaluate(() => SILVA_RELEASE), previousRelease);
      assert.equal(await page.evaluate(version => caches.has('silva-offline-'+version+'-r1'), release), false);
      await fs.unlink(path.join(root,defect));
    }

    await page.evaluate(() => nav('Atualizações'));
    await page.locator('[data-action="checkUpdate"]').click();
    await page.locator('[data-action="applyUpdate"]').waitFor();
    assert.equal(await page.evaluate(() => SILVA_RELEASE), previousRelease);
    await page.evaluate(() => nav('Treinar'));
    await page.locator('[data-action="start"]').click();
    await page.waitForFunction(() => !!B.draft);
    const draftId=await page.evaluate(() => B.draft.id);
    await page.evaluate(() => nav('Atualizações'));
    assert.equal(await page.locator('[data-action="applyUpdate"]').count(),0);
    assert.equal(await page.evaluate(() => readUpdatePoint()),undefined);
    assert.ok(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting));
    await page.evaluate(() => nav('Meu treino'));
    await page.locator('[data-action="discardDraft"]').first().click();
    await page.waitForFunction(() => !B.draft);
    await page.evaluate(() => nav('Atualizações'));
    await page.locator('[data-action="applyUpdate"]').click();
    await page.waitForFunction(version => typeof SILVA_RELEASE !== 'undefined' && SILVA_RELEASE === version && !!B, release);
    if(useWebKit){
      // Shut down the app server so local Blob URLs stay readable without any HTTP fallback.
      const closed=once(server,'exit');
      server.kill();
      await closed;
    }else await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => typeof B !== 'undefined' && B?.sessions.length === 1);
    const after = await page.evaluate(async () => ({main:B,point:await readUpdatePoint(),images:(await visualPackSnapshot()).images}));
    assert.deepEqual(after.main.sessions,snapshot.data.sessions);
    assert.deepEqual(after.main.catalog,snapshot.data.catalog);
    assert.deepEqual(after.main.routines,snapshot.data.routines);
    assert.deepEqual(after.point.data.sessions,snapshot.data.sessions);
    assert.deepEqual(after.point.data.catalog,snapshot.data.catalog);
    assert.deepEqual(after.point.data.routines,snapshot.data.routines);
    assert.ok(after.point.data.checkpoints.some(checkpoint=>checkpoint.draft.id===draftId));
    assert.deepEqual(after.main.checkpoints,after.point.data.checkpoints);
    assert.deepEqual(after.images,snapshot.visual);
    await page.evaluate(() => nav('Biblioteca de exercícios'));
    await page.locator('#libraryQuery').fill('Remada unilateral com barra');
    const row = page.locator('.library-exercise').filter({has:page.getByText('Remada unilateral com barra',{exact:true})});
    await row.getByText('Inicial · Pessoal',{exact:true}).waitFor();
    await row.getByText('Final · Esquema Silva',{exact:true}).waitFor();
    await page.evaluate(() => nav('Treinar'));
    await page.locator('[data-action="startRoutine"][data-arg="MIGRATION-ROUTINE"]').click();
    await page.waitForFunction(() => {
      const img=document.querySelector('.flow-figure-slot [data-visual-src$="EX-0037/start.webp"]');
      return img?.complete && img.naturalWidth===10;
    });
    assert.deepEqual(errors,[]);
    console.log('PASS: recurso antigo e WebP inválido rejeitados antes da atualização, '+previousRelease+' → '+release+', bloqueio com rascunho ativo, recuperação, histórico, cargas, repetições, aparelhos, ponto de recuperação e imagem pessoal intactos após reabrir offline.');
  } finally {
    await browser?.close();
    if(server && server.exitCode===null){
      const closed=once(server,'exit');
      server.kill();
      await closed;
    }
    await fs.rm(root,{recursive:true,force:true});
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
