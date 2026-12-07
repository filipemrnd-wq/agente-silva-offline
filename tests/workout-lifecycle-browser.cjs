const assert = require('node:assert/strict');
const {mkdir} = require('node:fs/promises');
const {join} = require('node:path');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {chromium,webkit} = require('playwright');

const engine = process.env.SILVA_TEST_BROWSER === 'webkit' ? webkit : chromium;
const webkitMode = engine === webkit;
const url = process.env.SILVA_TEST_URL || 'http://127.0.0.1:8765/';
const serverCode = `
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
print(server.server_port, flush=True)
server.serve_forever()
`;

async function stopServer(server) {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const closed = once(server,'exit');
  server.kill();
  await closed;
}
const selector = (action,arg) => '[data-action="'+action+'"]'+(arg==null?'':'[data-arg="'+arg+'"]');
const shot = async (page,name,focus) => {
  if (!process.env.VISUAL_OUT) return;
  await mkdir(process.env.VISUAL_OUT,{recursive:true});
  if(focus)await focus.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:join(process.env.VISUAL_OUT,name+'.png'),animations:'disabled'});
};

async function run() {
  const browser=await engine.launch({headless:true,executablePath:process.env.SILVA_BROWSER_EXECUTABLE||undefined});
  let server;
  try{
    let testUrl = url;
    if(webkitMode){
      // WebKit's offline emulation can fail the navigation before the service worker handles it.
      server = spawn('python3',['-u','-c',serverCode],{cwd:join(__dirname,'..'),stdio:['ignore','pipe','inherit']});
      const [port] = await Promise.race([
        once(server.stdout,'data'),
        once(server,'exit').then(([code])=>{throw Error('Servidor de teste encerrou: '+code)})
      ]);
      testUrl = 'http://127.0.0.1:'+Number(port.toString().trim())+'/';
    }
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    let essential=0;
    const tap=async(locator,count=false)=>{
      await locator.first().tap();
      if(count)essential++;
      await page.waitForFunction(()=>!pendingAction);
    };
    const action=(name,arg,count)=>tap(page.locator(selector(name,arg)+':visible'),count);
    const text=phrase=>page.getByText(phrase,{exact:false}).first().waitFor();
    const exercise=index=>page.locator('#flow-ex-'+index);
    const complete=(index,count)=>tap(exercise(index).locator(selector('exerciseFinish')),count);
    const home=()=>tap(page.locator('[data-go="Hoje"]'));
    const watch=(phrase,count)=>tap(page.getByRole('button',{name:phrase,exact:true}),count);

    await page.goto(testUrl);
    await text('Seu treino começa no pulso');
    await shot(page,'01-hoje');
    for(const width of [320,375,390,430]){
      await page.setViewportSize({width,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      const control=page.getByRole('button',{name:'Já iniciei no relógio'});
      await control.focus();
      assert.ok(await control.evaluate(node=>document.activeElement===node));
      assert.ok((await control.boundingBox()).height>=44);
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(async()=>{
      await edit(b=>{
        const exercises=Array.from({length:6},(_,i)=>({
          name:'Exercício de exemplo '+(i+1),group:'Peito',catalogId:'LC-E'+i,restSeconds:30,
          plan:Array.from({length:3},()=>({load:20,reps:10,unit:'kg',warmup:false}))
        }));
        b.catalog=exercises.map(e=>({id:e.catalogId,name:e.name,group:e.group,settings:{}}));
        b.catalog.push({id:'LC-extra',name:'Exercício adicional demonstrativo',group:'Peito',settings:{}});
        b.routines=[{id:'LC-R',name:'Ficha demonstrativa',version:1,exercises,versions:[]}];
        b.preferences.workoutFocus=true;
      });
      render();
    });
    await watch('Já iniciei no relógio',true);
    await text('Início no Apple Watch confirmado por você.');
    await shot(page,'02-relogio-inicio-confirmado');
    await action('startRoutine','LC-R',true);
    assert.equal(await page.evaluate(()=>L.watchState(B.draft)),'started');
    await action('flowConfirm','0:0',true);
    await exercise(0).locator('.flow-exercise-status').getByText('Em andamento',{exact:false}).waitFor();
    await shot(page,'03-exercicio-em-andamento');
    await action('flowConfirm','0:1',true);
    await action('flowConfirm','0:2',true);
    await exercise(0).getByText('Séries realizadas · falta concluir').waitFor();
    await shot(page,'04-series-realizadas',exercise(0).locator('.flow-exercise-status'));
    await shot(page,'05-botao-concluir',exercise(0).locator(selector('exerciseFinish')));
    await complete(0,true);
    await text('Ainda vai treinar? Mantenha o Apple Watch registrando.');
    await shot(page,'06-exercicio-concluido',exercise(0).locator('.flow-exercise-status'));
    await exercise(0).locator('summary').tap();
    await exercise(0).getByText('Tempo efetivo de execução').waitFor();
    await shot(page,'07-resumo-individual',exercise(0).getByText('Duração decorrida desde o primeiro registro'));
    for(let i=1;i<6;i++){
      for(let j=0;j<3;j++)await action('flowConfirm',i+':'+j,true);
      await complete(i,true);
    }
    await text('Vai encerrar o treino ou adicionar outro exercício?');
    await shot(page,'08-ultimo-exercicio',page.getByText('Vai encerrar o treino ou adicionar outro exercício?',{exact:false}));
    await action('flowFinish',null,true);
    await text('Treino salvo');
    await text('Não esqueça seu Apple Watch!');
    await shot(page,'09-resumo-final',page.getByRole('heading',{name:'Resumo do treino'}));
    await shot(page,'10-lembrete-encerramento',page.locator('.watch-card'));
    await watch('Já finalizei no Apple Watch',true);
    assert.equal(essential,28);
    await text('Encerramento no Apple Watch confirmado por você.');
    await shot(page,'11-relogio-encerrado',page.locator('.watch-card'));
    await watch('Corrigir confirmação');
    await tap(page.locator('[data-go="Evolução"]'));
    await tap(page.locator('[data-go="Histórico de treinos"]'));
    await action('detail');
    await page.getByText('Linha do tempo do treino',{exact:true}).waitFor();
    await tap(page.getByText('Linha do tempo do treino',{exact:true}));
    await text('Primeiro exercício registrado');
    await home();
    await text('Não esqueça seu Apple Watch!');
    await page.reload();
    await text('Não esqueça seu Apple Watch!');
    await watch('Dispensar');
    await text('Seu treino começa no pulso');
    await watch('Lembrar depois');
    assert.equal(await page.getByText('Seu treino começa no pulso',{exact:false}).count(),0);
    await page.evaluate(async()=>{await edit(b=>b.preferences.nextWorkoutWatch.at-=16*60000);render()});
    await text('Seu treino começa no pulso');
    await watch('Vou treinar sem relógio');
    await action('startRoutine','LC-R');
    assert.equal(await page.evaluate(()=>L.watchState(B.draft)),'without');
    await watch('Alterar escolha');
    await watch('Vou treinar sem relógio');
    await action('flowConfirm','0:0');
    const original=await page.evaluate(()=>B.draft.exercises[0].sets[0]);
    page.once('dialog',dialog=>dialog.dismiss());
    await complete(0);
    assert.equal(await page.evaluate(()=>L.status(B.draft,B.draft.exercises[0])),'in-progress');
    page.once('dialog',dialog=>dialog.accept());
    await complete(0);
    await exercise(0).getByText('Parcialmente concluído',{exact:false}).waitFor();
    await shot(page,'12-exercicio-parcial',exercise(0).locator('.flow-exercise-status'));
    assert.equal(await page.getByText('Mantenha o Apple Watch registrando.').count(),0);
    await tap(exercise(0).locator(selector('exerciseReopen')));
    assert.equal(await page.evaluate(()=>B.draft.exercises[0].sets[0].seriesId),original.seriesId);
    await action('flowPicker');
    await page.getByRole('button',{name:/Exercício adicional demonstrativo/}).tap();
    await action('flowApply');
    assert.equal(await page.evaluate(()=>B.draft.exercises.length),7);
    await action('pause');
    await page.waitForFunction(()=>B.draft?.timing?.pausedAt!=null);
    assert.equal(await page.evaluate(()=>L.status(B.draft,B.draft.exercises[0])),'paused');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
    if(webkitMode)await stopServer(server);
    else await context.setOffline(true);
    await page.reload();
    await text('Treino sem relógio');
    await action('start');
    await page.waitForFunction(()=>screen==='Meu treino'&&B.draft?.timing?.pausedAt==null);
    assert.equal(await page.evaluate(()=>B.draft.exercises[0].sets[0].confirmedAt),original.confirmedAt);
    const restored=await page.evaluate(()=>{const restored=C.migrate(JSON.parse(JSON.stringify(B)));C.validate(restored);return restored.draft.exercises[0].lifecycle});
    assert.equal(restored.startedAt,original.confirmedAt);
    assert.ok(restored.events.some(event=>event.type==='reopen'));
    assert.equal(await page.evaluate(()=>B.draft.lifecycleEvents.filter(e=>['pause','resume'].includes(e.type)).length),2);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    assert.deepEqual(errors,[]);
    console.log(engine.name()+' · 28 toques essenciais, retomada offline, encerramento parcial e relógio manual verificados');
  }finally{
    await browser.close();
    await stopServer(server);
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
