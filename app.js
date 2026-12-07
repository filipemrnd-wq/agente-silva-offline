// silva-build: 12.0.0-r1
'use strict';const SILVA_RELEASE='12.0.0';const C=Silva,L=SilvaLifecycle,$=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=x=>x?x.split('-').reverse().join('/'):'—',num=x=>Number(x).toLocaleString('pt-BR',{maximumFractionDigits:3}),today=()=>C.localDate(),btn=(label,action,cls='',arg='')=>`<button class="${cls}" data-action="${action}" data-arg="${esc(arg)}">${esc(label)}</button>`,go=(name,desc='')=>`<button class="listbtn" data-go="${esc(name)}"><div>${esc(name)}<small>${esc(desc)}</small></div>›</button>`,opt=(items,val)=>items.map(i=>`<option${i===val?' selected':''}>${esc(i)}</option>`).join(''),field=(label,key,val='',type='text',attrs='')=>`<label for="${key}">${label}</label><input id="${key}" type="${type}" value="${esc(val)}" ${attrs}>`,card=x=>`<div class="card">${x}</div>`,tile=(n,v)=>`<div class="tile"><small>${esc(n)}</small><span class="value">${esc(v)}</span></div>`,bar=p=>`<div class="bar"><i style="width:${Math.min(100,Math.max(0,p))}%"></i></div>`,read=k=>$('#'+k)?.value??'',numeric=k=>read(k).trim()===''?null:Number(read(k).replace(',','.'));let db,B,screen='Hoje',busy=false,view={period:'Semana',date:today(),metric:'Exercícios',group:'Todos',strengthName:'',unit:'',range:'Todas',query:'',filter:'Planejados',active:0,bodyMetric:'weight',recordId:'',catalogId:''};const notify=(msg,error=false)=>{$('#status').innerHTML=`<div class="notice ${error?'error':''}">${esc(msg)}</div>`};function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('agente-silva-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}function get(){return new Promise((res,rej)=>{let t=db.transaction('state'),r=t.objectStore('state').get('main');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}function put(b,expected,recovery=null){return new Promise((res,rej)=>{let t=db.transaction('state','readwrite'),s=t.objectStore('state'),r=s.get('main');r.onsuccess=()=>{if((r.result?.revision??0)!==expected){t.abort();return}if(recovery)s.put(recovery,'preRestore');s.put(b,'main')};t.oncomplete=()=>res();t.onabort=()=>rej(Error('Não foi possível salvar. Outra janela pode ter alterado a base. Reabra a aplicação.'));t.onerror=()=>rej(t.error)})}async function commit(next,recovery=null){C.validate(next);const old=B.revision;next.revision=Math.max(next.revision,old+1);await put(next,old,recovery);B=next}async function edit(fn){let n=C.clone(B);fn(n);L.prepare(n.draft);await commit(n)}function audit(b,type,before,after,reason){b.audit.push({id:C.id('AUD'),at:new Date().toISOString(),type,before,after,reason})}function nav(name){
  screen=name==='Academia'?'Minha academia':name;
  view.recordId='';
  render();
  void syncWorkoutWake();
  if(['Meus dados','Atualizações'].includes(screen))refreshRecoveryPoints().catch(()=>{});
  window.scrollTo(0,0);
  $('#screen').focus({preventScroll:true});
}function latest(list){return list.slice().sort((a,b)=>b.date.localeCompare(a.date))[0]}function selectedSessions(){return C.filter(B,view.date,view.period)}function periodUI(){return `<div class="grid">${['Semana','Mês','Trimestre','Ano','Total'].map(p=>btn(p,'period',view.period===p?'active':'',p)).join('')}</div>${view.period==='Total'?'':field('Data de referência','periodDate',view.date,'date')}<p class="muted">${C.bounds(view.date,view.period).map(fmt).join(' a ').replace('31/12/9999','hoje')}</p>`}function ring(p,label){return `<svg class="ring" viewBox="0 0 110 110" role="img" aria-label="${esc(label)}"><circle cx="55" cy="55" r="44" fill="none" stroke="#515151" stroke-width="10"/><circle cx="55" cy="55" r="44" fill="none" stroke="#ff8126" stroke-width="10" stroke-linecap="round" stroke-dasharray="${Math.min(100,p)*2.7646} 276.46" transform="rotate(-90 55 55)"/><text x="55" y="60">${esc(label)}</text><text class="sub" x="55" y="77">DA META</text></svg>`}function weekCard(date=today(),editable=true){let [a,z]=C.bounds(date,'Semana'),dates=new Set(B.sessions.filter(s=>s.date>=a&&s.date<=z).map(s=>s.date)),goal=B.goals.weeklySince&&z<B.goals.weeklySince?null:B.goals.weekly,p=goal?Math.round(dates.size/goal*100):0;return card(`<div class="row"><h3 style="margin:0">Minha semana</h3><small>${fmt(a).slice(0,5)} – ${fmt(z).slice(0,5)}</small></div><div class="row" style="justify-content:flex-start;margin:12px 0">${goal?ring(p,p+'%'):''}<div><small>Consistência semanal</small><span class="value">${dates.size}${goal?' de '+goal:''}</span><small>Dias treinados</small><p class="accent">${goal?dates.size>=goal?'Meta atingida':'Faltam '+(goal-dates.size)+' dias':'Meta não cadastrada'}</p></div></div><div class="week">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map((d,i)=>{let dt=new Date(a+'T12:00:00');dt.setDate(dt.getDate()+i);let done=dates.has(C.localDate(dt));return `<div><small>${d}</small><b class="${done?'done':''}" aria-label="${done?'Treino registrado':'Sem registro'}">${done?'✓':'–'}</b></div>`}).join('')}</div>${editable?btn(goal?'Editar meta semanal':'Definir meta semanal','goto','full','Meta semanal'):''}`)}function muscleIntensity(count,max){return count<=0||max<=0?'#484848':count/max<=1/3?'#99552d':count/max<=2/3?'#cf7138':'#ffad70'}
function muscleStats(sessions,metric){const rows=C.distribution(sessions),key=metric==='Exercícios'?'exercises':'sets',max=Math.max(0,...rows.map(r=>r[key])),total=rows.reduce((s,r)=>s+r[key],0);return {rows,key,max,total,counts:Object.fromEntries(rows.map(r=>[r.group,r[key]]))}}
function exerciseKey(e){return JSON.stringify([e.catalogId||null,e.name,e.group])}
function strengthChoices(sessions){const m=new Map();for(const s of sessions)for(const e of s.exercises)if(!m.has(exerciseKey(e)))m.set(exerciseKey(e),{key:exerciseKey(e),name:e.name,group:e.group,id:e.catalogId||null});return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.group.localeCompare(b.group))}
function comparablePoints(sessions,key,unit,reps){const days=new Map();for(const s of sessions)for(const e of s.exercises)if(exerciseKey(e)===key)for(const t of e.sets)if(!t.warmup&&t.unit===unit&&(reps==='Todas'||t.reps===Number(reps))){const old=days.get(s.date)||[];old.push(t);days.set(s.date,old)}return [...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,sets])=>({date,sets,load:Math.max(...sets.map(t=>t.load))}))}
function strengthDelta(points,exact){if(!exact||points.length<2)return null;const first=points[0].load,last=points.at(-1).load;return {absolute:last-first,percent:first>0?(last-first)/first*100:null}}
function map(groups,focus='Todos',counts=null){const selected=g=>groups.includes(g)&&(focus==='Todos'||focus===g),tone=g=>selected(g)?(counts?muscleIntensity(counts[g]||0,Math.max(0,...Object.values(counts))):'#ff8126'):'#484848',outline='#202020';const muscle=(g,d)=>'<path d="'+d+'" fill="'+tone(g)+'" stroke="'+outline+'" stroke-width="1.6" stroke-linejoin="round"><title>'+esc(g)+(counts?' · '+(counts[g]||0):'')+'</title></path>';const pair=(g,d)=>muscle(g,d)+'<g transform="translate(140 0) scale(-1 1)">'+muscle(g,d)+'</g>';return '<svg class="map anatomy-map" viewBox="0 0 340 350" role="img" aria-label="Mapa muscular esquemático: '+esc(groups.join(', ')||'sem registros')+'">'+[0,1].map(side=>'<g transform="translate('+(side?190:10)+' 4)"><ellipse cx="70" cy="27" rx="18" ry="23" fill="#555"/><path d="M60 45L58 57Q40 58 29 68Q13 70 10 91L4 122 1 165 8 190 19 190 21 162 30 130 39 105 43 136 48 151 44 178 46 226 49 251 45 279 40 304 57 309 64 280 68 247 70 199 72 247 76 280 83 309 100 304 95 279 91 251 94 226 96 178 92 151 97 136 101 105 110 130 119 162 121 190 132 190 139 165 136 122 130 91Q127 70 111 68Q100 58 82 57L80 45Z" fill="#353535" stroke="#777" stroke-width="1"/>'+pair('Ombros','M31 67Q19 67 14 82Q12 93 23 97L36 88 42 76Z')+(side?pair('Tríceps','M15 100Q24 93 29 101L24 126Q18 134 11 126Z')+pair('Costas','M43 70L68 61 68 91 59 103 61 139 45 116 39 91Z')+pair('Glúteos','M48 157Q59 152 69 169L66 187Q51 193 46 179Z')+pair('Posteriores','M48 194Q58 188 66 200L63 237 52 244 47 225Z'):pair('Peito','M42 75Q55 68 68 77L68 101Q53 111 39 96Z')+pair('Bíceps','M17 100Q25 94 30 104L24 126Q17 135 12 125Z')+pair('Abdômen','M55 111Q61 107 68 111V122H55ZM55 126H68V138H57ZM57 142H68V155L60 151Z')+pair('Quadríceps','M49 183Q59 177 68 193L63 228 58 244 49 237 46 213Z'))+pair('Panturrilhas',side?'M50 252Q57 245 63 254L60 279 51 294 46 283Z':'M51 254L61 252 58 280 50 296 47 283Z')+'<path d="M70 59v102M70 194v-6" stroke="#777" stroke-width="1" fill="none"/><text x="70" y="334" text-anchor="middle">'+(side?'Posterior':'Anterior')+'</text></g>').join('')+'</svg>'}
const recoveryLabels={sleep:'Sono',energy:'Disposição',fatigue:'Fadiga',pain:'Dor'};function recoveryTone(k,v){const tones={sleep:['bad','bad','warn','good','good'],energy:['bad','bad','info','good','good'],fatigue:['good','info','warn','bad'],pain:['good','info','warn','bad']};return tones[k]?.[C.opts[k]?.indexOf(v)]||'neutral'}
function recoveryTile(k,v){const icons={"sleep":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z\"/></svg>","energy":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m13 2-8 12h7l-1 8 8-12h-7z\"/></svg>","fatigue":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2 12h5l3-7 4 14 3-7h5\"/></svg>","pain":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z\"/><path d=\"m8 12 3 3 5-6\"/></svg>"};return '<div class="tile recovery-tile tone-'+recoveryTone(k,v)+'"><small><span class="recovery-icon" aria-hidden="true">'+icons[k]+'</span> '+esc(recoveryLabels[k])+'</small><span class="value">'+esc(v)+'</span><span class="recovery-accent" aria-hidden="true"></span></div>'}
function recSummary(r){return r?'<div class="grid two">'+Object.keys(recoveryLabels).map(k=>recoveryTile(k,r[k])).join('')+'</div><p class="muted">'+fmt(r.date)+' · Autoavaliação subjetiva</p>':'<p class="muted">Nenhum check-in registrado.</p>'}function personalSettings(b){const p=b.preferences?.personal||{};return {name:typeof p.name==='string'?p.name.slice(0,48):'',gym:typeof p.gym==='string'?p.gym.slice(0,48):'',avatar:p.avatar==='initials'?'initials':'none',focus:p.focus===true}}
function cleanPersonal(name,gym,avatar,focus){return {name:String(name??'').trim().slice(0,48),gym:String(gym??'').trim().slice(0,48),avatar:avatar==='initials'?'initials':'none',focus:focus===true}}
function initials(name){return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>Array.from(x)[0].toLocaleUpperCase('pt-BR')).join('')}
function personalAvatar(p){const letters=p.avatar==='initials'?initials(p.name):'';return '<span class="profile-avatar">'+(letters?'<b>'+esc(letters)+'</b>':panelIcon('user'))+'</span>'}
function personalPage(){const p=personalSettings(B);return '<h2>Personalizar perfil</h2>'+card('<p class="muted">Somente neste dispositivo e nos seus backups. Todos os campos são opcionais.</p>'+field('Como quer ser chamado?','personalName',p.name,'text','maxlength="48" autocomplete="off"')+field('Minha academia','personalGym',p.gym,'text','maxlength="48" autocomplete="off"')+'<label for="personalAvatar">Avatar</label><select id="personalAvatar"><option value="none" '+(p.avatar==='none'?'selected':'')+'>Ícone padrão</option><option value="initials" '+(p.avatar==='initials'?'selected':'')+'>Minhas iniciais</option></select><label class="check"><input id="personalFocus" type="checkbox" '+(p.focus?'checked':'')+'> Modo foco: mostrar primeiro o essencial</label>'+btn('Salvar preferências','savePersonal','primary full'))}
function parentScreen(s){const routes={'Minhas fichas':'Treinar','Editar ficha':'Minhas fichas','Selecionar exercício':['replace','flowWorkout'].includes(view.pickerMode)?'Meu treino':'Editar ficha','Meu treino':'Treinar','Revisar treino':'Meu treino','Avaliação corporal':'Composição corporal','Check-in':'Recuperação','Cadastro aparelho':'Academia','Biblioteca de exercícios':'Academia','Recuperar treino':'Treinar','Auditoria':'Meus dados','Meta semanal':'Meus objetivos','Personalizar perfil':'Perfil'};if(routes[s])return routes[s];if(evoItems.includes(s))return 'Evolução';if(['Meus objetivos','Meus dados','Acessibilidade','Atualizações'].includes(s))return 'Perfil';return ''}
function contextualNav(s){const parent=parentScreen(s);return parent?'<div class="context-nav">'+btn('‹ '+parent,'contextBack','context-back',parent)+'<small>'+esc(s)+'</small></div>':''}
function focusDetails(title,html){return personalSettings(B).focus?'<details class="focus-details"><summary>'+esc(title)+'</summary>'+html+'</details>':html}
function routines(b=B){return b.routines||[]}
function favorites(b=B){return b.preferences.favorites||[]}
function routineUses(r){return B.sessions.filter(s=>s.routineId===r.id).length}
function planFromSession(s){return s.exercises.map(e=>({name:e.name,group:e.group,catalogId:e.catalogId||null,...(e.masterId?{masterId:e.masterId}:{}),...(e.restSeconds!=null?{restSeconds:e.restSeconds}:{}),...(e.combo?{combo:e.combo}:{}),plan:e.sets.map(t=>({load:t.load,reps:t.reps,unit:t.unit,warmup:!!t.warmup,...(t.technique?{technique:t.technique}:{}),...(t.techniqueNotes?{techniqueNotes:t.techniqueNotes}:{})}))}))}
function createRoutine(s,name){return {id:C.id('ROT'),name:name.trim(),version:1,updatedAt:new Date().toISOString(),sourceSessionId:s.id,exercises:planFromSession(s),versions:[]}}
function routineDraft(r,prefs){return {...draftNew(prefs),routineId:r.id,routineVersion:r.version,routineName:r.name,activeIndex:0,groups:[...new Set(r.exercises.map(e=>e.group))],exercises:r.exercises.map(({plan,...e})=>({...C.clone(e),sets:plan.map(t=>({...C.clone(t),rir:null,note:'',done:false}))}))}}
function routineHome(){const list=routines().filter(r=>!r.archived).slice().sort((x,y)=>routineUses(y)-routineUses(x)||x.name.localeCompare(y.name));return '<section class="routine-home"><div class="row"><h3>Minhas fichas</h3>'+btn('Gerenciar','goto','','Minhas fichas')+'</div>'+(list.length?list.map(r=>'<button class="listbtn routine-start" data-action="startRoutine" data-arg="'+esc(r.id)+'"><div><b>'+esc(r.name)+'</b><small>'+r.exercises.length+' exercícios · v'+r.version+' · '+routineUses(r)+' treinos</small></div><span>▶</span></button>').join(''):'<p class="muted">Salve um treino do histórico como ficha reutilizável. Nenhuma ficha é prescrita pelo aplicativo.</p>')+'</section>'}
const routineWeekDays=['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
const routineBatchSelection=new WeakSet();

function routineWeekPanel(list){
  const week=B.preferences.routineWeek||[];
  return '<details class="routine-workspace"><summary>Agenda semanal</summary>'+
    '<p class="muted">Escolha quando quer encontrar uma ficha em Hoje.</p>'+
    '<div class="routine-week">'+routineWeekDays.map((day,i)=>'<div><label for="routineWeekDay'+i+'">'+day+'</label>'+
      '<select id="routineWeekDay'+i+'"><option value="">Sem ficha</option>'+
      list.map(r=>'<option value="'+esc(r.id)+'" '+(week[i]===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+
      '</select></div>').join('')+'</div>'+btn('Salvar agenda','saveRoutineWeek','primary full')+'</details>';
}
function todayRoutine(){
  const day=(new Date().getDay()+6)%7;
  const id=B.preferences.routineWeek?.[day],r=id&&routines().find(r=>r.id===id&&!r.archived);
  if(!r)return '';
  return '<section class="card routine-today"><h3>Ficha de hoje</h3><b>'+esc(r.name)+'</b>'+
    '<button class="full" data-action="startRoutine" data-arg="'+esc(r.id)+'" aria-label="Iniciar ficha de hoje">Iniciar ficha</button></section>';
}
function routinePage(){
  const list=routines().filter(r=>!r.archived);
  return '<h2>Minhas fichas</h2><p class="muted">Fichas definidas por você e seu personal.</p>'+
    list.map(r=>card('<b>'+esc(r.name)+'</b><p class="muted">Versão '+r.version+' · '+routineUses(r)+' usos · '+r.exercises.length+' exercícios</p>'+
      btn('Iniciar ficha','startRoutine','primary full',r.id)+btn('Editar ficha','editRoutine','full',r.id)+
      btn('Duplicar ficha','duplicateRoutine','full',r.id))).join('')+
    btn('Criar nova ficha','newRoutine','primary full')+btn('Criar ficha a partir do histórico','goto','full','Histórico de treinos')+
    '<details class="routine-workspace"><summary>Importar ficha</summary>'+intelGuide('routine',false)+'</details>'+
    routineWeekPanel(list);
}
function routineBatchTools(r){
  if(!r.exercises.length)return '';
  return '<details id="routineBatch" class="routine-workspace"><summary>Editar em lote</summary>'+
    '<div class="routine-batch-options">'+btn('Alternar seleção de todos','routineBulkSelectAll','full')+
    '<label for="routineBatchRest">Intervalo em segundos</label><input id="routineBatchRest" type="number" inputmode="numeric" min="0" max="3600">'+
    btn('Aplicar intervalo','routineBulkApplyRest','full')+
    '<label for="routineBatchCopies">Cópias da última série de cada exercício</label><input id="routineBatchCopies" type="number" inputmode="numeric" value="1" min="1" max="20">'+
    btn('Replicar séries selecionadas','routineBulkReplicate','full')+'</div></details>';
}
function renderRoutineBatch(){
  preserveRoutineName();
  const open=$('#routineBatch')?.open,rest=$('#routineBatchRest')?.value,copies=$('#routineBatchCopies')?.value;
  render();
  if(open&&$('#routineBatch')){
    $('#routineBatch').open=true;
    $('#routineBatchRest').value=rest;
    $('#routineBatchCopies').value=copies;
  }
}
function routineEditor(){const r=view.routineEdit;if(!r)return '<p>Ficha não encontrada.</p>';return '<h2>'+esc(r.name)+'</h2><p class="muted">Ajuste somente conforme orientação do personal. O histórico permanece intacto.</p>'+field('Nome da ficha','routineName',r.name)+routineBatchTools(r)+r.exercises.map((e,i)=>card('<div class="flow-drag" draggable="false" data-routine-drag="'+i+'" aria-label="Arrastar exercício '+(i+1)+'">↕ Reordenar '+(i+1)+'</div><div class="routine-editor-head"><div><b>'+esc(e.name)+'</b><small>'+esc(e.group)+'</small>'+
    '<label class="check"><input type="checkbox" data-routine-batch="'+i+'" '+(routineBatchSelection.has(e)?'checked':'')+'>'+
    '<span>Selecionar <span class="muted">para edição em lote</span></span></label></div>'+
    exerciseChoicePicture(visualMaster(e),exerciseApparatus(e),'routine-editor-preview')+'</div><label>Intervalo (s; 0 = desligado)<input type="number" min="0" max="3600" data-routine-ex="'+i+':restSeconds" value="'+restSeconds(e)+'"></label><label>Combinação / supersérie<input maxlength="80" data-routine-ex="'+i+':combo" value="'+esc(e.combo||'')+'"></label><div class="grid two">'+(i?btn('↑','routineMove','',i+':-1'):'')+(i<r.exercises.length-1?btn('↓','routineMove','',i+':1'):'')+'</div>'+e.plan.map((t,j)=>'<div class="series-fields"><label>Carga<input data-plan="'+i+':'+j+':load" inputmode="decimal" value="'+esc(t.load)+'"></label><label>Rep.<input data-plan="'+i+':'+j+':reps" inputmode="numeric" value="'+esc(t.reps)+'"></label><label>Unidade<select data-plan="'+i+':'+j+':unit">'+opt(C.units,t.unit)+'</select></label></div><label class="check"><input type="checkbox" data-plan="'+i+':'+j+':warmup" '+(t.warmup?'checked':'')+'> Aquecimento</label><label>Técnica<select data-plan="'+i+':'+j+':technique">'+opt(TECHNIQUES,t.technique||'Convencional')+'</select></label><label>Blocos / pausas<textarea data-plan="'+i+':'+j+':techniqueNotes">'+esc(t.techniqueNotes||'')+'</textarea></label>'+btn('Excluir série','routineRemoveSet','full',i+':'+j)).join('')+btn('+ Série planejada','routineAddSet','full',i)+(e.plan.length?btn('Replicar séries','routineRepeat','full',i):'')+btn('Excluir exercício da ficha','routineRemoveExercise','destructive full',i))).join('')+btn('Adicionar exercício','routineAddPicker','full')+btn('Adicionar vários exercícios','flowRoutinePicker','full')+btn(view.newRoutine?'Salvar ficha':'Salvar nova versão','saveRoutine','primary full')+(r.versions.length?'<details><summary>Versões anteriores</summary>'+r.versions.map(v=>'<p>v'+v.version+' · '+esc(v.name)+' · '+v.exercises.length+' exercícios</p>'+
      btn('Recuperar v'+v.version+' como nova versão','restoreRoutineVersion','full',v.version)).join('')+'</details>':'')+(view.newRoutine?'':btn('Arquivar ficha','archiveRoutine','destructive full',r.id))}
function routinePicker(){if(['flowRoutine','flowWorkout'].includes(view.pickerMode))return flowPickerPage();const q=normalizeExercise(view.routineQuery||''),matches=e=>!q||[e.name,e.number,e.type,e.equipment,...(e.aliases||[])].some(x=>normalizeExercise(x).includes(q)),rows=B.catalog.filter(matches),master=masterMatches(q);return '<h2>'+ (view.pickerMode==='replace'?'Substituir exercício':'Adicionar à ficha')+'</h2><p class="muted">Escolha manualmente conforme orientação do personal. Cargas não são transferidas entre aparelhos.</p>'+field('Buscar exercício ou aparelho','routineQuery',view.routineQuery||'')+'<div id="routinePickerRows">'+routinePickerRows(rows,master)+'</div>'}
function routinePickerRows(rows,master){const limit=view.routineLimit||20;return '<h3>Meus aparelhos</h3>'+rows.map(c=>exerciseChoice(pickerFigureId(c),btn(c.name+(c.number?' · '+c.number:''),'pickRoutineExercise','full','local:'+c.id),c)).join('')+'<h3>Biblioteca</h3>'+master.slice(0,limit).map(m=>exerciseChoice(m.id,btn(repLocalizedName(m)+' · '+m.equipment,'pickRoutineExercise','full','master:'+m.id))).join('')+(master.length>limit?btn('Mostrar mais','routineMore','full'):'')}
function preserveRoutineName(){if($('#routineName')&&view.routineEdit)view.routineEdit.name=read('routineName')}
function openRoutinePicker(mode){preserveRoutineName();view.pickerMode=mode;view.routineQuery='';view.routineLimit=20;nav('Selecionar exercício')}
function routinePick(arg,b){const [kind,id]=arg.split(':');const c=kind==='master'?masterCatalogEntry(b,masterById(id)):b.catalog.find(x=>x.id===id);if(!c)throw Error('Exercício indisponível.');return {name:c.name,group:c.group,catalogId:c.id,...(c.masterId?{masterId:c.masterId}:{})}}
function saveRoutineForm(){const r=view.routineEdit;if(!r)return;preserveRoutineName();if(!r.name.trim()||!r.exercises.length)throw Error('Informe nome e exercícios.');for(const e of r.exercises){if(e.restSeconds!=null&&(!Number.isInteger(e.restSeconds)||e.restSeconds<0||e.restSeconds>3600))throw Error('Intervalo inválido');if(!e.plan.length)throw Error('Cada exercício precisa de ao menos uma série planejada.');e.plan=e.plan.map(t=>{const q=quickValid(t,C.units);return {load:q.load,reps:q.reps,unit:q.unit,warmup:q.warmup,...(t.technique?{technique:t.technique}:{}),...(t.techniqueNotes?{techniqueNotes:t.techniqueNotes}:{})}})}}
function workoutStartActions(last){
  return btn(B.draft?'Continuar treino':'Iniciar treino','start','primary full')+
    (B.draft?discardButton():'')+(!B.draft&&last&&!routines().some(r=>!r.archived)?btn('Reutilizar último treino','reuse','full'):'');
}
function trainingHub(){
  return '<section class="training-hub"><h2>Treinar</h2>'+completedFlowCard()+
    '<div class="v10-start">'+workoutStartActions(latest(B.sessions))+'</div>'+routineHome()+
    btn('Criar nova ficha','newRoutine','full')+go('Recuperar treino','Rascunhos e checkpoints')+'</section>';
}
const watchDefaults={enabled:true,initial:true,intermediate:true,ending:true,expand:true};
function watchPreferences(prefs=B.preferences){return {...watchDefaults,...prefs.workoutReminders}}
const watchIcon='<svg class="watch-icon" viewBox="0 0 32 32" aria-hidden="true"><rect x="11" y="1" width="10" height="30" rx="4" fill="#7543a3"/><rect x="5" y="6" width="22" height="20" rx="6" fill="#252031" stroke="#ddacff" stroke-width="1.5"/><path d="M11 19a6 6 0 0 1 8-8" fill="none" stroke="#ffa75a" stroke-linecap="round" stroke-width="2"/><path d="M21 13a6 6 0 0 1-8 8" fill="none" stroke="#8beac5" stroke-linecap="round" stroke-width="2"/><circle cx="16" cy="16" r="1.8" fill="#ddacff"/></svg>';
function watchCard(session,context){
  const prefs=watchPreferences(),final=context==='final'||context==='pending';
  if(!prefs.enabled||!(final?prefs.ending:prefs.initial))return '';
  if(context==='active'&&B.sessions.some(s=>s.id===session?.id))return '';
  const state=L.watchState(session),staged=!session&&B.preferences.nextWorkoutWatch;
  const intent=staged&&C.localDate(new Date(staged.at))===today()?staged:null;
  const deferred=L.watchDeferred(session||{watch:{events:intent?[{type:intent.action,at:intent.at}]:[]}},Date.now());
  const target=session?.id||'next';
  const choice=(label,action,cls='')=>btn(label,'watchChoice',cls,target+':'+action);
  const wrap=(title,body)=>'<section class="watch-card"><div class="watch-title">'+watchIcon+'<div><strong>'+title+
    '</strong><small>Lembrete manual</small></div></div><div class="watch-actions">'+body+'</div></section>';
  if(context==='pending'&&(state!=='pending'||deferred))return '';
  if(deferred)return context==='final'?wrap('Lembrete adiado ou dispensado.',choice('Mostrar lembrete','show')):'';
  if(final){
    if(state==='finished')return wrap('Encerramento no Apple Watch confirmado por você.',choice('Corrigir confirmação','undoFinish'));
    if(state!=='pending')return '';
    return wrap('Não esqueça seu Apple Watch! Finalize também a atividade no relógio.'+
      (context==='pending'?'<small>Treino de '+fmt(session.date)+'</small>':''),
      choice('Já finalizei no Apple Watch','finish','primary')+choice('Lembrar depois','later')+
      choice('Não utilizei o relógio','without')+choice('Dispensar','dismiss'));
  }
  if(state==='started'||intent?.action==='start')return wrap('Início no Apple Watch confirmado por você.',choice('Corrigir confirmação','undoStart'));
  if(state==='without'||intent?.action==='without')return wrap('Treino sem relógio.',choice('Alterar escolha','undoStart'));
  if(session&&state!=='unknown')return '';
  return wrap('Seu treino começa no pulso! Já iniciou o treino no Apple Watch?',
    choice('Já iniciei no relógio','start','primary')+choice('Vou treinar sem relógio','without')+choice('Lembrar depois','later'));
}
function homeWatchCards(){
  const pending=B.sessions.filter(s=>L.watchState(s)==='pending'&&!L.watchDeferred(s,Date.now())).slice().reverse();
  return watchCard(pending[0],'pending')+watchCard(B.draft,'initial');
}
function watchPreferencesPanel(){
  const prefs=watchPreferences();
  const toggles={enabled:'Lembretes do Apple Watch',initial:'Lembrete inicial',intermediate:'Lembretes intermediários',ending:'Lembrete de encerramento',expand:'Expandir o próximo exercício'};
  return card('<details class="workout-reminders"><summary>Preferências de treino e Apple Watch</summary>'+
    '<p class="muted">O relógio é opcional. As confirmações são registradas por você neste dispositivo.</p>'+
    Object.entries(toggles).map(([key,label])=>'<label class="check"><input type="checkbox" id="watch-pref-'+key+'" '+(prefs[key]?'checked':'')+'> '+label+'</label>').join('')+
    btn('Salvar lembretes e preferências','saveWatchPrefs','primary full')+'</details>');
}
function lifecycleSummary(d,e){
  if(!e.lifecycle)return '';
  const q=L.summary(d,e),time=ms=>ms==null?'Não registrado':clockText(ms);
  const diff=q.restDelta==null?'Não registrado':(q.restDelta<0?'−':q.restDelta>0?'+':'')+clockText(Math.abs(q.restDelta));
  const planned=e.restSeconds==null?'Não registrado':e.restSeconds===0?'Desligado':e.restSeconds+' s na configuração atual';
  const history=workoutHistory(previousWorkouts(d),e);
  const comparable=q.sets.flatMap(set=>{
    const match=comparableWorkoutSet(e,set,history);
    return match?[esc(referenceText(set))+' · referência '+esc(referenceText(match.set))+' em '+fmt(match.date)]:[];
  });
  return '<details class="lifecycle-summary"><summary>Resumo do exercício</summary><dl>'+
    [['Duração decorrida desde o primeiro registro',time(q.elapsed)],['Séries registradas / planejadas',q.count+' / '+q.planned],
     ['Repetições',q.repetitions],['Descanso planejado',planned],['Descanso médio cronometrado',time(q.restAverage)],
     ['Diferença média para o descanso planejado',diff],['Tempo médio entre confirmações',time(q.betweenConfirmations)],
     ['Tempo efetivo de execução','Não registrado']].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+
    '</dl>'+(q.sets.length?'<ul>'+q.sets.map(set=>'<li>'+esc(referenceText(set))+
      (set.technique?' · '+esc(set.technique):'')+(set.techniqueNotes?' · '+esc(set.techniqueNotes):'')+
      (set.note?' · '+esc(set.note):'')+'</li>').join('')+'</ul>':'')+
    (comparable.length?'<p>Comparação com treino anterior</p><ul>'+comparable.map(row=>'<li>'+row+'</li>').join('')+'</ul>':'')+
    '<small>O horário inicial vem da primeira confirmação de série. A duração pode incluir pausas e outros exercícios.</small></details>';
}
function lifecycleControls(d,e,i){
  if(B.sessions.some(session=>session.id===d.id))return '';
  const state=L.status(d,e),closed=L.outcomes.includes(state),prefs=watchPreferences();
  const target=flowTarget(d,e,i);
  if(!closed)return '<div class="lifecycle-controls">'+btn('Concluir exercício','exerciseFinish',state==='ready'?'primary':'',target)+'</div>';
  const next=d.exercises.findIndex((row,index)=>index>i&&!L.outcomes.includes(L.status(d,row)));
  const pending=d.exercises.findIndex(row=>!L.outcomes.includes(L.status(d,row)));
  const nextIndex=next<0?pending:next;
  const closeTime=row=>row.lifecycle?.events.findLast(event=>event.type==='finish')?.at??-1;
  const latest=d.exercises.reduce((recent,row)=>L.outcomes.includes(L.status(d,row))&&
    (!recent||closeTime(row)>=closeTime(recent))?row:recent,null);
  const watch=prefs.enabled&&prefs.intermediate&&L.watchState(d)!=='without';
  const guidance=latest!==e?'':nextIndex<0?
    '<p>Vai encerrar o treino ou adicionar outro exercício?'+(watch?' Se terminar agora, lembre-se de finalizar também o Apple Watch.':'')+'</p>'+
    btn('Adicionar outro exercício','flowPicker'):
    watch?(L.watchState(d)==='started'?'<p>Ainda vai treinar? Mantenha o Apple Watch registrando.</p>':
      '<p>Se estiver usando o Apple Watch, mantenha o registro durante o treino.</p>'):'';
  return '<div class="lifecycle-controls">'+lifecycleSummary(d,e)+guidance+
    (nextIndex>=0?btn('Próximo exercício','lifecycleJump','',nextIndex):'')+
    btn('Reabrir exercício','exerciseReopen','',target)+'</div>';
}
function lifecycleTimeline(session){
  if(!session.lifecycleVersion)return '';
  const labels={'first-exercise':'Primeiro exercício registrado',transition:'Troca de exercício',pause:'Pausa no treino',resume:'Retomada do treino',
    series:'Série confirmada',finish:'Exercício encerrado',reopen:'Exercício reaberto','undo-series':'Confirmação desfeita',interval:'Intervalo planejado alterado',
    'rest-start':'Cronômetro de descanso iniciado','rest-end':'Cronômetro de descanso encerrado','rest-adjust':'Cronômetro de descanso ajustado'};
  const names=new Map(session.exercises.map(e=>[e.lifecycle?.id,e.name]));
  const rests=(session.timing?.rests||[]).filter(r=>r.source?.exerciseId).flatMap(r=>[
    {at:r.start,type:'rest-start',exerciseId:r.source.exerciseId},
    ...(r.adjustments||[]).map(change=>({at:change.at,type:'rest-adjust',exerciseId:r.source.exerciseId})),
    {at:r.end,type:'rest-end',exerciseId:r.source.exerciseId}
  ]);
  const rows=[...(session.lifecycleEvents||[]),...rests,...session.exercises.flatMap(e=>(e.lifecycle?.events||[]).map(event=>({...event,exerciseId:e.lifecycle.id})))].sort((a,b)=>a.at-b.at);
  const stamp=at=>new Date(at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  return card('<details><summary>Linha do tempo do treino</summary>'+(rows.length?'<ol>'+rows.map(row=>'<li>'+esc(stamp(row.at)+' · '+(labels[row.type]||row.type)+(names.has(row.exerciseId)?' · '+names.get(row.exerciseId):''))+'</li>').join('')+'</ol>':'<p>Dados insuficientes.</p>')+
    (session.omittedExercises||[]).map(e=>'<p>'+esc(e.name)+' · Não realizado · '+e.pending+' séries pendentes</p>').join('')+'</details>'+
    session.exercises.map(e=>e.lifecycle?'<div><strong>'+esc(e.name)+'</strong>'+lifecycleSummary(session,e)+'</div>':'').join(''));
}

function home(){const s=latest(B.sessions),r=latest(B.recovery),p=personalSettings(B),x=dashboardStats(B,today()),groups=s?[...new Set(s.exercises.map(e=>e.group))]:[],[start]=C.bounds(today(),'Semana');return `<section class="v10-home"><div class="v10-mast"><div><small class="v10-kicker">HOJE · ${esc(new Date().toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'}))}</small><h2>${p.name?'Olá, '+esc(p.name):'Seu dia de treino.'}</h2>${p.gym?'<small>'+esc(p.gym)+'</small>':''}</div>${personalAvatar(p)}</div>${homeWatchCards()}<div class="v10-week"><div class="v10-week-top"><div><small>CONSISTÊNCIA SEMANAL</small><strong>${x.days}<em>${x.goal?' / '+x.goal:''}</em></strong><span>Dias treinados</span></div>${x.goal?ring(x.percent,x.percent+'%'):''}</div><div class="v10-days">${['S','T','Q','Q','S','S','D'].map((label,i)=>{const dt=new Date(start+'T12:00:00');dt.setDate(dt.getDate()+i);const ok=B.sessions.some(s=>s.date===C.localDate(dt));return '<div><small>'+label+'</small><span class="'+(ok?'v10-day-done':'')+'" aria-label="'+(ok?'Treino registrado':'Sem registro')+'">'+(ok?'✓':'·')+'</span></div>'}).join('')}</div></div><div class="v10-start">${workoutStartActions(s)}</div>${todayRoutine()}${routineHome()}<section class="v10-section"><div class="v10-section-head"><h3>Recuperação</h3>${btn(r?'Consultar recuperação':'Fazer check-in','goto','','Recuperação')}</div>${recSummary(r)}</section><section class="v10-section"><div class="v10-section-head"><h3>Último treino</h3>${s?btn('Consultar treino completo','detail','',s.id):''}</div>${s?'<div class="v10-last"><div><small>'+fmt(s.date)+'</small><strong>'+s.exercises.length+'</strong><small>exercícios</small><div>'+groups.map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div></div>'+map(groups)+'</div>'+btn('Distribuição muscular','goto','full','Distribuição muscular'):'<p class="muted">Sem treinos confirmados.</p>'}</section></section>`}
function draftNew(prefs={}){const staged=prefs.nextWorkoutWatch;
  const intent=staged&&C.localDate(new Date(staged.at))===today()?staged:null;
  delete prefs.nextWorkoutWatch;
  const draft={lifecycleVersion:1,id:C.id('SIL'),date:today()<C.START?C.START:today(),generalWarmup:false,notes:'',groups:[],exercises:[],timing:{startedAt:Date.now(),rests:[],activeRest:null,pausedAt:null,pausedMs:0}};
  if(intent&&watchPreferences(prefs).enabled) L.watchAction(draft,intent.action,intent.at);
  return draft;
}
function blankSet(unit='kg'){return {load:'',unit,reps:'',warmup:false,rir:'',note:'',done:false}}function legacyTraining(){let d=B.draft;if(!d)return '<p>Nenhum rascunho.</p>'+btn('Iniciar treino','start','primary full');let e=d.exercises[view.active];return `<h2>Organizar treino</h2>${btn('Adicionar vários exercícios','flowPicker','full')}${d.exercises.length?btn('Executar treino','advanced','primary full'):''}${field('Data','draftDate',d.date,'date',`min="${C.START}"`)}<label class="check"><input type="checkbox" id="generalWarmup" ${d.generalWarmup?'checked':''}> Aquecimento geral realizado</label><h3>Exercícios do treino</h3>${d.exercises.map((x,i)=>card(`<div class="row"><div><b>${i+1}. ${esc(x.name)}</b><p class="muted">${esc(x.group)} · ${doneCount(x)} séries realizadas</p></div>${btn('Abrir','active',view.active===i?'active':'',i)}</div><div class="grid">${i>0?btn('↑','move','',i+':-1'):''}${i<d.exercises.length-1?btn('↓','move','',i+':1'):''}${btn('Excluir','removeExercise','',i)}</div>`)).join('')||'<p class="muted">Adicione os exercícios prescritos pelo personal.</p>'}<div class="card"><b>Grupos planejados (opcional)</b><div class="chips">${C.groups.map(g=>btn(g,'draftGroup',d.groups?.includes(g)?'active':'',g)).join('')}</div><label for="search">Buscar exercício ou aparelho</label><input id="search" value="${esc(view.query)}" placeholder="Nome, número ou alias"><label for="catalogFilter">Exibir exercícios</label><select id="catalogFilter">${opt(['Planejados','Todos',...C.groups],view.filter)}</select><p class="muted">${view.filter==='Planejados'?(d.groups?.length?'Mostrando os '+d.groups.length+' grupos selecionados acima.':'Nenhum grupo selecionado: mostrando todos.'): 'Filtro manual. Toque nos grupos acima para voltar ao filtro automático.'}</p><div id="results">${searchResults()}</div><details><summary>Exercício não encontrado? Cadastrar personalizado</summary>${field('Novo exercício','customName')}<label for="customGroup">Grupo muscular</label><select id="customGroup"><option value="">Selecione</option>${opt(C.groups,'')}</select>${btn('Adicionar exercício personalizado','custom','full')}</details></div><label for="draftNotes">Observações gerais</label><textarea id="draftNotes">${esc(d.notes)}</textarea>${btn('Pausar e voltar ao início','pause','full')}${btn('Revisar e concluir treino','review','primary full')}${discardButton()}`}
function quickValid(t,units){const l=String(t.load??'').trim().replace(',','.'),r=String(t.reps??'').trim();if(!/^\d+(?:\.\d+)?$/.test(l)||!/^\d+$/.test(r)||!Number.isFinite(Number(l))||!Number.isSafeInteger(Number(r))||Number(r)<=0||!units.includes(t.unit))throw Error('Informe carga, unidade e repetições válidas.');return {load:Number(l),reps:Number(r),unit:t.unit,warmup:!!t.warmup,rir:null,note:''}}
function quickBlank(t){return String(t.load??'').trim()===''&&String(t.reps??'').trim()===''&&!t.warmup&&(t.rir==null||t.rir==='')&&!t.note}
function quickInsert(e,t){t={...t,done:true};const i=e.sets.findIndex(quickBlank);if(i>=0)e.sets[i]={...t,...(e.sets[i].seriesId?{seriesId:e.sets[i].seriesId}:{})};else e.sets.push(t);return i>=0?i:e.sets.length-1}
function quickReference(sessions,e,d){return sessions.filter(s=>s.id!==d.id&&s.date<=d.date).slice().sort((a,b)=>b.date.localeCompare(a.date)).flatMap(s=>s.exercises.filter(x=>exerciseKey(x)===exerciseKey(e)).map(x=>({date:s.date,sets:x.sets.filter(t=>!t.warmup)}))).find(x=>x.sets.length)||null}

function habitualUnit(d,index){const e=d.exercises[index];return e?.sets.at(-1)?.unit||quickReference(B.sessions,e||{},d)?.sets.at(-1)?.unit||'kg'}function quickByExercise(d,index){return d.exercises[index]?.quickInput||(d.quick?.index===index?d.quick:null)||{load:'',reps:'',unit:habitualUnit(d,index),warmup:false}}
function persistQuick(d,index,q){if(d.quick){const old=d.quick;if(d.exercises[old.index]&&!d.exercises[old.index].quickInput)d.exercises[old.index].quickInput={load:old.load,reps:old.reps,unit:old.unit,warmup:old.warmup};delete d.quick}const {load,reps,unit,warmup}=q;d.exercises[index].quickInput={load,reps,unit,warmup}}
function quickState(d,e){return quickByExercise(d,view.active)}
function doneCount(e){return e.sets.filter(t=>t.done===true).length}
const equipmentLabels={number:'Número do aparelho',seat:'Banco',back:'Encosto',handle:'Pegada',position:'Posição'};
function exerciseApparatus(e){return B.catalog.find(c=>c.id===e.catalogId)}
function catalogIdentity(c){
  return JSON.stringify([normalizeExercise(c.name),c.group,normalizeExercise(c.number),normalizeExercise(c.type||c.equipment)]);
}
function checkCatalogEquivalent(catalog,entry){
  const key=catalogIdentity(entry);
  if(catalog.some(c=>c.id!==entry.id&&catalogIdentity(c)===key))throw Error('Cadastro equivalente já existe.');
}
function equipmentInfo(e,target){
  const c=exerciseApparatus(e),settings=c?.settings||{};
  const values=Object.entries(equipmentLabels).filter(([k])=>k!=='number'&&settings[k])
    .map(([k,label])=>label+': '+settings[k]);
  if(!target)return '<p class="equipment-info">'+esc([c?.number?'Aparelho '+c.number:'',...values].filter(Boolean).join(' · ')||'Regulagem não cadastrada')+'</p>';
  return '<div class="flow-equipment"><div><small>Regulagem</small><p class="equipment-info">'+
    esc(values.join(' · ')||'Sem regulagem cadastrada')+'</p></div>'+
    (c?btn('Editar','flowEquipment','',target):'')+'</div>';
}
function referenceText(t){return t?num(t.load)+' '+t.unit+' × '+t.reps:'—'}
function seriesRows(e,prev,undo=false){return '<div class="series-grid v10-log"><div class="v10-log-head"><span>SÉRIE</span><span>ANTERIOR</span><span>CARGA</span><span>REP.</span><span>FEITO</span></div>'+e.sets.map((t,i)=>'<div class="series-line '+(t.done===true?'series-complete':'series-pending')+'" id="series-'+i+'"><div class="v10-set-row"><span class="v10-set-number">'+(i+1)+(t.warmup?'<small>Aq.</small>':'')+'</span><small class="v10-previous">Anterior: '+esc(referenceText(prev?.sets[i]))+'</small><input aria-label="Carga série '+(i+1)+'" data-set="'+i+':load" inputmode="decimal" value="'+esc(t.load)+'"><input aria-label="Repetições série '+(i+1)+'" data-set="'+i+':reps" inputmode="numeric" value="'+esc(t.reps)+'"><button class="v10-confirm '+(t.done===true?'confirmed-series':'primary')+'" data-action="confirmSet" data-arg="'+i+'" aria-label="'+(t.done===true?'Confirmada':'Confirmar série')+' '+(i+1)+'" title="'+(t.done===true?'Confirmada':'Confirmar série')+'">'+(t.done===true?'✓':'○')+'</button></div><div class="v10-set-meta"><small class="'+(t.done===true?'done-label':'muted')+'">'+(t.done===true?'✓ Realizada':t.done===false?'Planejada':'Revisar registro anterior')+'</small><small>'+esc(t.unit)+(t.technique&&t.technique!=='Convencional'?' · '+esc(t.technique):'')+'</small></div><details><summary>Detalhes da série</summary><label>Unidade<select aria-label="Unidade série '+(i+1)+'" data-set="'+i+':unit">'+opt(C.units,t.unit)+'</select></label><label class="check"><input type="checkbox" data-set="'+i+':warmup" '+(t.warmup?'checked':'')+'> Aquecimento</label><label>Técnica<select data-set="'+i+':technique">'+opt(TECHNIQUES,t.technique||'Convencional')+'</select></label><label>Blocos / reduções / pausas (registro livre)<textarea data-set="'+i+':techniqueNotes">'+esc(t.techniqueNotes||'')+'</textarea></label><label>RIR<input data-set="'+i+':rir" inputmode="numeric" value="'+esc(t.rir??'')+'"></label><label>Observação<input data-set="'+i+':note" value="'+esc(t.note||'')+'"></label>'+(undo&&t.done===true?btn('Desfazer confirmação','flowUndo','full',i):'')+btn('Excluir série','removeSet','destructive full',i)+'</details></div>').join('')+'</div>'}
function selectActive(b,index){b.draft.activeIndex=Math.max(0,Math.min(index,b.draft.exercises.length-1))}
function resumeIndex(d){return Math.max(0,Math.min(Number.isInteger(d?.activeIndex)?d.activeIndex:0,(d?.exercises.length||1)-1))}
function seriesIssue(d){for(let i=0;i<d.exercises.length;i++){const e=d.exercises[i],q=quickByExercise(d,i);if(String(q.load??'').trim()||String(q.reps??'').trim()||q.warmup)return i;if(!e.sets.length||e.sets.some(t=>t.done!==true))return i}return -1}
const TECHNIQUES=['Convencional','Drop-set','Rest-pause','Supersérie','Pirâmide','Cluster set'];
let restAudio=null,announcedRest='',timerTickHandle=null;
function setWorkoutInterval(e,next){
  if(e.restSeconds===next)return;
  L.exerciseEvent(e,'interval',Date.now(),{from:e.restSeconds??null,to:next});
  e.restSeconds=next;
}
function restSeconds(e){return Number.isInteger(e?.restSeconds)&&e.restSeconds>0?e.restSeconds:0}
function clockText(ms){const n=Math.max(0,Math.floor(ms/1000)),m=Math.floor(n/60);return String(m).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function timing(d){return d.timing||null}
function startClock(d,now=Date.now()){if(!d.timing)d.timing={startedAt:now,rests:[],activeRest:null,pausedAt:null,pausedMs:0};return d.timing}
function closeRest(t,now=Date.now(),reason='interrupted'){
  if(!t?.activeRest)return;
  const r=t.activeRest,end=Math.max(r.start,Math.min(now,r.end));
  t.rests.push({start:r.start,end,plannedSeconds:r.seconds,reason:now>=r.end?'elapsed':reason,
    ...(r.configuredSeconds!=null?{configuredSeconds:r.configuredSeconds}:{}),
    ...(r.source?{source:r.source}:{}),
    ...(r.adjustments?{adjustments:r.adjustments}:{})});
  t.activeRest=null;
}
function resumeClock(d,now=Date.now()){const t=startClock(d,now);if(t.pausedAt!=null){t.pausedMs+=Math.max(0,now-t.pausedAt);L.sessionEvent(d,'resume',now);t.pausedAt=null}return t}
function pauseClock(d,now=Date.now()){if(d.timing?.finishedAt!=null||B.sessions.some(x=>x.id===d.id))return;const t=startClock(d,now);closeRest(t,now,'pause');if(t.pausedAt==null){t.pausedAt=now;L.sessionEvent(d,'pause',now)}}
function restSource(e,s,index,setIndex){
  return {exerciseKey:exerciseKey(e),name:e.name,index,setNumber:setIndex+1,confirmedAt:s.confirmedAt,
    ...(s.confirmationId?{confirmationId:s.confirmationId}:{}),
    ...(s.seriesId&&e.lifecycle?{seriesId:s.seriesId,exerciseId:e.lifecycle.id}:{})};
}
function afterSet(d,e,s,now=Date.now()){
  if(d.timing?.finishedAt!=null||B.sessions.some(x=>x.id===d.id))return;
  const t=resumeClock(d,now);
  closeRest(t,now);
  s.confirmedAt??=now;
  s.confirmationId??=C.id('SET');
  const seconds=restSeconds(e);
  L.confirmSeries(d,e,s,now,e.restSeconds??null);
  if(seconds)t.activeRest={start:now,end:now+seconds*1000,seconds,
    source:restSource(e,s,d.exercises.indexOf(e),e.sets.indexOf(s))};
}
function adjustRest(t,delta,now=Date.now()){
  const r=t?.activeRest;
  if(!r||now>=r.end)return;
  const seconds=Math.min(3600,r.seconds+delta),end=r.start+seconds*1000;
  (r.adjustments ??= []).push({at:now,from:r.seconds,to:Math.max(0,seconds)});
  if(end<=now){closeRest(t,now,'adjustment');return}
  r.configuredSeconds??=r.seconds;
  r.seconds=seconds;
  r.end=end;
}
function restClockText(end,now=Date.now()){return clockText(Math.ceil((end-now)/1000)*1000)}
function restSoundControls(){
  return btn(B.preferences.restSound?'Desativar som':'Ativar som de descanso','restSound','full')+
    (B.preferences.restSound?btn('Testar som','testRestSound','full'):'');
}
function timeSummary(d,now=Date.now()){
  const t=timing(d);
  if(!t)return null;
  const end=t.finishedAt??t.pausedAt??now,elapsed=Math.max(0,end-t.startedAt-t.pausedMs);
  const intervals=[...t.rests,...(t.activeRest?[t.activeRest]:[])].sort((a,b)=>a.start-b.start);
  let rest=0,lastEnd=t.startedAt;
  for(const r of intervals){
    const until=Math.min(end,r.end);
    rest+=Math.max(0,until-Math.max(r.start,lastEnd));
    lastEnd=Math.max(lastEnd,until);
  }
  return {elapsed,rest:intervals.length?Math.min(rest,elapsed):null,outsideRest:intervals.length?Math.max(0,elapsed-rest):null};
}
function finishClock(d,now=Date.now()){const t=timing(d);if(!t||t.finishedAt!=null)return;closeRest(t,t.pausedAt??now,'workout-finish');t.finishedAt=t.pausedAt??now;t.pausedAt=null;L.finishWatch(d,now)}
function progressPanel(d,e){const all=d.exercises.flatMap(e=>e.sets),done=all.filter(s=>s.done===true).length,t=timing(d),total=all.length,rest=restSeconds(e);return '<section class="companion"><div class="row"><b>Progresso · '+done+'/'+total+' séries</b><small id="workoutClock">'+(t?clockText(timeSummary(d).elapsed):'—')+'</small></div><progress max="'+Math.max(1,total)+'" value="'+done+'" aria-label="Séries confirmadas"></progress><div class="row"><div><small>Descanso</small><strong id="restClock">'+(t?.activeRest?clockText(Math.max(0,t.activeRest.end-Date.now())):'—')+'</strong></div><div><small>'+ (rest?rest+' s definidos':'Intervalo não definido')+'</small>'+ (t?.activeRest?btn('Encerrar descanso','endRest'):'')+'</div></div><details><summary>Intervalo e técnicas do personal</summary><label>Intervalo em segundos (0 = desligado)<input id="exerciseRest" inputmode="numeric" type="number" min="0" max="3600" value="'+rest+'"></label>'+btn('Salvar intervalo','saveExerciseRest','full')+'<label>Combinação / supersérie (identificação opcional)<input id="exerciseCombo" maxlength="80" value="'+esc(e.combo||'')+'" placeholder="Ex.: A1 + A2"></label>'+btn('Salvar combinação','saveCombo','full')+restSoundControls()+'<small>Som somente quando o dispositivo e navegador permitirem; sem garantia com a tela bloqueada.</small></details></section>'}
function timerTick(){
  const d=B?.draft;
  if(!d)return;
  const t=timing(d),now=Date.now(),active=t?.activeRest,running=!!active&&now<active.end;
  const announcement=$('#restAnnouncement');
  if(running&&announcement.textContent)announcement.textContent='';
  const mini=$('#flowRestMini'),actions=$('#flowRestActions'),workout=$('#workoutClock'),classic=$('#restClock');
  if(mini&&active){
    const text=running?restClockText(active.end,now):'Concluído';
    if(mini.textContent!==text)mini.textContent=text;
  }
  if(actions)actions.hidden=!running;
  $('#flowDock')?.classList.toggle('rest-running',running);
  if(workout){
    const summary=timeSummary(d,now),text=summary?clockText(summary.elapsed):'—';
    if(workout.textContent!==text)workout.textContent=text;
  }
  if(classic){
    const text=active?(running?restClockText(active.end,now):'Concluído'):'—';
    if(classic.textContent!==text)classic.textContent=text;
    const companion=classic.closest('.companion');
    const endButton=companion?.querySelector('[data-action="endRest"]');
    if(endButton)endButton.hidden=!running;
    companion?.classList.toggle('rest-active',running);
    companion?.classList.toggle('rest-complete',!!active&&!running);
  }
  if(active&&!running){
    const key=d.id+':'+active.end;
    if(announcedRest!==key){
      announcedRest=key;
      if(document.visibilityState==='visible'){
        if(mini||classic)announcement.textContent='Descanso concluído.';
        if(B.preferences.restSound)playRestSound();
      }
    }
  }
}
function playRestSound(){try{if(!restAudio||restAudio.state!=='running')return;const o=restAudio.createOscillator(),g=restAudio.createGain();o.frequency.value=660;g.gain.value=.07;o.connect(g);g.connect(restAudio.destination);o.start();o.stop(restAudio.currentTime+.18)}catch{}}
async function enableRestSound(){try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return false;restAudio=restAudio||new A();await restAudio.resume();return restAudio.state==='running'}catch{return false}}
function comparableRecord(d,e,s){if(s.warmup||s.technique&&s.technique!=='Convencional'||e.combo)return false;const past=B.sessions.filter(x=>x.id!==d.id&&x.date<=d.date).flatMap(x=>x.exercises.filter(y=>exerciseKey(y)===exerciseKey(e)&&!y.combo).flatMap(y=>y.sets)).filter(t=>!t.warmup&&(!t.technique||t.technique==='Convencional')&&t.unit===s.unit&&t.reps===s.reps);return past.length>0&&s.load>Math.max(...past.map(t=>t.load))}
function companionSummary(s){const q=timeSummary(s);const sets=s.exercises.flatMap(e=>e.sets),special=sets.filter(t=>t.technique&&t.technique!=='Convencional').length;return card('<h3>Resumo do treino</h3><div class="grid two">'+tile('Séries',sets.length)+tile('Repetições',sets.reduce((n,t)=>n+Number(t.reps),0))+(q?tile('Tempo registrado',clockText(q.elapsed))+tile('Descanso cronometrado',q.rest==null?'Não registrado':clockText(q.rest))+tile('Tempo fora do descanso',q.outsideRest==null?'Dados insuficientes':clockText(q.outsideRest)):'')+tile('Séries com técnica',special)+'</div><small>Tempo fora do descanso inclui preparação e outras pausas; não mede movimento muscular efetivo.</small>')}
function flowEnabled(){return !view.classicMode&&B.preferences.continuousFlow!==false}
function workoutFocus(){return B.preferences.workoutFocus===true}
function scrollFocusedWorkout(focus=false){
  if(!workoutFocus()||!$('#flowDock')||!B.draft?.exercises.length)return;
  const card=$('#flow-ex-'+resumeIndex(B.draft));
  card?.scrollIntoView({block:'start'});
  if(focus)card?.querySelector('.series-pending [data-action="flowConfirm"], [data-action="flowAddSet"]')?.focus({preventScroll:true});
}

let workoutWake=null,workoutWakePending=false;
function wantsWorkoutWake(){
  return B?.preferences.workoutWake===true&&screen==='Meu treino'&&!!B.draft&&
    B.draft.timing?.pausedAt==null&&document.visibilityState==='visible';
}
async function syncWorkoutWake(){
  if(!wantsWorkoutWake()){
    if(workoutWake){
      const held=workoutWake;
      workoutWake=null;
      await held.release().catch(()=>{});
    }
    return;
  }
  if(workoutWake||workoutWakePending||!navigator.wakeLock?.request)return;
  workoutWakePending=true;
  try{
    const lock=await navigator.wakeLock.request('screen');
    if(!wantsWorkoutWake()){await lock.release();return}
    if(lock.released)return;
    workoutWake=lock;
    lock.addEventListener('release',()=>{if(workoutWake===lock)workoutWake=null},{once:true});
  }catch{
    // The device may deny or revoke a wake lock while training remains available.
  }finally{workoutWakePending=false}
}
document.addEventListener('visibilitychange',syncWorkoutWake);

function previousWorkouts(d){
  return B.sessions.filter(session=>session.id!==d.id&&session.date<=d.date).reverse().sort((a,b)=>b.date.localeCompare(a.date));
}
function workoutHistory(sessions,e){
  const history=[],identity=exerciseKey(e);
  for(const session of sessions){
    const sets=session.exercises.filter(ex=>exerciseKey(ex)===identity).flatMap(ex=>ex.sets.map(set=>({set,combo:ex.combo})));
    if(sets.length)history.push({date:session.date,sets});
    if(history.length===3)break;
  }
  return history;
}
function comparableWorkoutSet(e,set,previous){
  if(!e.catalogId||e.combo||set.warmup||(set.technique&&set.technique!=='Convencional'))return null;
  for(const session of previous){
    const hit=session.sets.findLast(candidate=>!candidate.combo&&!candidate.set.warmup&&
      (!candidate.set.technique||candidate.set.technique==='Convencional')&&
      candidate.set.unit===set.unit&&candidate.set.reps===Number(set.reps));
    if(hit)return {date:session.date,set:hit.set};
  }
  return null;
}
function flowHistory(e,previous,references){
  const comparisons=references.flatMap((hit,index)=>{
    const value=String(e.sets[index].load??'').trim();
    if(!hit||!value)return [];
    const load=Number(value.replace(',','.'));
    if(!Number.isFinite(load))return [];
    const delta=load-hit.set.load;
    return ['<li>Série '+(index+1)+' · '+esc((delta>0?'+':'')+num(delta)+' '+hit.set.unit)+
      ' em relação à série de '+fmt(hit.date)+' ('+esc(referenceText(hit.set))+').</li>'];
  });
  return '<details class="flow-history"><summary>Histórico contextual</summary>'+
    (previous.length?'<ol>'+previous.map(session=>'<li><time datetime="'+esc(session.date)+'">'+fmt(session.date)+'</time>'+
      '<small>'+session.sets.map(({set})=>esc(referenceText(set))+(set.warmup?' (aquecimento)':'')).join(' · ')+'</small></li>').join('')+'</ol>':
      '<p class="muted">Sem sessões anteriores para este exercício.</p>')+
    (comparisons.length?'<h4>Cargas comparáveis</h4><ul>'+comparisons.join('')+'</ul>':'<p class="muted">Sem séries equivalentes para comparar.</p>')+
    '</details>';
}
function undoFlowConfirmation(d,index,series){
  const e=d.exercises[index],set=e?.sets[series];
  if(!set||set.done!==true||B.sessions.some(session=>session.id===d.id))throw Error('Série indisponível para desfazer.');
  const {confirmationId,confirmedAt}=set,t=d.timing,identity=exerciseKey(e);
  if(t&&confirmedAt!=null){
    const records=[...t.rests,t.activeRest];
    const matches=records.filter(rest=>{
      const source=rest?.source;
      if(!source)return false;
      if(confirmationId)return source.confirmationId===confirmationId;
      return !source.confirmationId&&source.exerciseKey===identity&&source.confirmedAt===confirmedAt;
    });
    // Older drafts only have timestamps. Do not remove an ambiguous rest record.
    const ambiguous=!confirmationId&&d.exercises.some(other=>exerciseKey(other)===identity&&
      other.sets.some(candidate=>candidate!==set&&candidate.confirmedAt===confirmedAt));
    if(!ambiguous&&matches.length===1){
      const rest=matches[0];
      if(t.activeRest===rest)t.activeRest=null;
      else t.rests=t.rests.filter(record=>record!==rest);
    }
  }
  L.exerciseEvent(e,'undo-series',Date.now(),{seriesId:set.seriesId,confirmationId});
  set.done=false;
  delete set.confirmedAt;
  delete set.confirmationId;
  selectActive({draft:d},index);
}
function flowTarget(d,e,i){
  return JSON.stringify([d.id,i,exerciseKey(e),e.masterId||null,e.lifecycle?.id??null]);
}
function flowExerciseTarget(d,target){
  const [draftId,index,key,masterId,instance]=JSON.parse(target),exercise=d?.exercises[index];
  if(d?.id!==draftId||!exercise||exerciseKey(exercise)!==key||(exercise.masterId||null)!==masterId||(exercise.lifecycle?.id??null)!==instance)
    throw Error('O exercício mudou. Abra o cartão novamente.');
  return {exercise,index};
}
function flowPending(d,from,includeEmpty=true){
  const count=d.exercises.length;
  for(let offset=0;offset<count;offset++){
    const index=(from+offset)%count,exercise=d.exercises[index];
    if(L.outcomes.includes(L.status(d,exercise)))continue;
    const series=exercise.sets.findIndex(s=>s.done!==true);
    if(series>=0||includeEmpty&&!exercise.sets.length)return {index,exercise,series};
  }
  return null;
}
function flowNavigation(d){
  const active=resumeIndex(d),next=flowPending(d,(active+1)%d.exercises.length);
  const options=d.exercises.map((e,i)=>{
    const label=(i===active?'Atual · ':'')+L.labels[L.status(d,e)];
    return '<option value="'+i+'" '+(i===active?'selected':'')+'>'+esc((i+1)+'. '+e.name+' · '+label)+'</option>';
  }).join('');
  return '<div id="flowNavigation" class="flow-navigation"><label for="flowJump">Ir para exercício</label><div>'+
    '<div class="flow-nav-select"><select id="flowJump">'+options+'</select></div>'+
    (next&&next.index!==active?btn('Próximo pendente','flowJump','',next.index):'')+'</div></div>';
}
function flowRestState(d,now=Date.now()){
  const t=timing(d),active=t?.activeRest,record=active||t?.rests.at(-1);
  if(!record)return null;
  let source=record.source;
  if(!source){
    const matches=d.exercises.flatMap((e,i)=>e.sets.flatMap((s,j)=>s.confirmedAt===record.start&&s.done===true?
      [restSource(e,s,i,j)]:[]));
    if(matches.length===1)source=matches[0];
  }
  const index=source?.exerciseId?d.exercises.findIndex(e=>e.lifecycle?.id===source.exerciseId):source?(d.exercises[source.index]&&exerciseKey(d.exercises[source.index])===source.exerciseKey?
    source.index:d.exercises.findIndex(e=>exerciseKey(e)===source.exerciseKey)):-1;
  const pending=flowPending(d,index>=0?index:resumeIndex(d),false);
  return {record,source,pending,running:!!active&&now<active.end};
}
function flowDock(d){
  const all=d.exercises.flatMap(e=>e.sets),done=all.filter(s=>s.done===true).length;
  const rest=flowRestState(d),source=rest?.source,pending=rest?.pending;
  const next=pending?'Próxima série: '+pending.exercise.name+' · '+(pending.series+1):'Sem séries pendentes';
  return '<section class="flow-finish smart-dock" id="flowDock" aria-label="Controles do treino">'+
    '<div class="flow-dock-rest'+(rest?' has-rest':'')+'"><div class="flow-rest-mini">'+
    '<small>Descanso atual</small><strong id="flowRestMini">'+(rest?(rest.running?restClockText(rest.record.end):'Concluído'):'—')+'</strong></div>'+
    (rest?'<div class="flow-dock-source"><b>'+esc(source?source.name+' · série '+source.setNumber:'Série anterior')+'</b><small>'+esc(next)+'</small></div>'+
      '<div id="flowRestActions" class="flow-rest-actions" '+(rest.running?'':'hidden')+'>'+
      btn('−15 s','adjustRest','',-15)+btn('+15 s','adjustRest','',15)+btn('Encerrar','endRest')+'</div>':'')+
    '</div><div class="flow-dock-workout"><div class="flow-dock-progress"><b>'+done+'/'+all.length+'</b>'+
    '<progress max="'+Math.max(1,all.length)+'" value="'+done+'" aria-label="Séries confirmadas"></progress></div>'+
    '<small class="lifecycle-progress">'+d.exercises.filter(e=>L.outcomes.includes(L.status(d,e))).length+'/'+d.exercises.length+' exercícios encerrados</small>'+btn('Pausar','pause')+btn('Concluir treino','flowFinish','primary')+'</div></section>';
}
function training(){
  const d=B.draft;
  if(!d||view.advanced||!flowEnabled())return classicTraining();
  const previous=previousWorkouts(d);
  return '<section class="quick-training v10-training flow-training'+(workoutFocus()?' workout-focus':'')+'"><div class="v10-session-top"><h2>'+esc(d.routineName||'Meu treino')+'</h2>'+
    btn('Organizar treino','advanced')+'</div>'+watchCard(d,'active')+
    (d.exercises.length?flowNavigation(d):'<p class="muted">Adicione os exercícios prescritos pelo personal.</p>')+
    '<div class="row flow-tools">'+btn('Adicionar exercícios','flowPicker','primary')+btn('Um exercício por vez','classicMode')+
    '<button data-action="toggleWorkoutFocus" aria-pressed="'+workoutFocus()+'">Modo foco</button></div>'+
    d.exercises.map((e,i)=>flowExercise(d,e,i,previous)).join('')+
    '<details class="flow-settings"><summary>Opções do treino</summary>'+restSoundControls()+
    (navigator.wakeLock?.request?'<button class="full" data-action="toggleWorkoutWake" aria-pressed="'+
      (B.preferences.workoutWake===true)+'">Manter tela ativa no treino</button>':'')+
    '<p><small>O som depende do dispositivo e do navegador. Não há garantia com a tela bloqueada.</small></p></details>'+
    discardButton()+flowDock(d)+'</section>';
}
const REPDB_ORIGIN='https://exercise-dataset.com/';
const FREE_EXERCISE_ORIGIN='https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/';
// These links are for figures only. The original catalog and installed exercise identities stay intact.
const repFigureLinks={
  "EX-0002": "incline-bench-press",
  "EX-0009": "incline-dumbbell-fly",
  "EX-0010": "decline-db-fly",
  "EX-0013": "chest-press-machine",
  "EX-0019": "smith-machine-bench-press",
  "EX-0020": "smith-machine-incline-bench-press",
  "EX-0021": "smith-machine-decline-bench-press",
  "EX-0022": "cable-fly",
  "EX-0030": "wide-grip-push-ups",
  "EX-0031": "dips",
  "EX-0032": "barbell-row",
  "EX-0033": "reverse-grip-bent-over-row",
  "EX-0038": "single-arm-db-row",
  "EX-0039": "bent-over-db-row",
  "EX-0044": "reverse-grip-lat-pulldown",
  "EX-0045": "close-grip-lat-pulldown",
  "EX-0046": "one-arm-lat-pulldown",
  "EX-0049": "one-arm-seated-cable-row",
  "EX-0062": "assisted-pull-ups",
  "EX-0064": "chin-ups",
  "EX-0065": "neutral-grip-pull-ups",
  "EX-0068": "scapular-pull-ups",
  "EX-0069": "smith-machine-bent-over-row",
  "EX-0071": "ohp",
  "EX-0072": "seated-barbell-overhead-press",
  "EX-0077": "seated-db-press",
  "EX-0081": "seated-dumbbell-lateral-raise",
  "EX-0083": "dumbbell-front-raise",
  "EX-0084": "dumbbell-reverse-fly",
  "EX-0088": "one-arm-dumbbell-shoulder-press",
  "EX-0092": "cable-reverse-fly",
  "EX-0099": "plate-loaded-lateral-raise",
  "EX-0100": "machine-reverse-fly",
  "EX-0102": "seated-smith-machine-shoulder-press",
  "EX-0103": "smith-machine-shrug",
  "EX-0104": "pike-push-ups",
  "EX-0105": "handstand-push-ups",
  "EX-0109": "reverse-curl",
  "EX-0111": "preacher-curl",
  "EX-0114": "bicep-curl",
  "EX-0119": "one-arm-dumbbell-preacher-curl",
  "EX-0122": "db-reverse-curl",
  "EX-0124": "cable-hammer-curl",
  "EX-0131": "machine-bicep-curl",
  "EX-0133": "skull-crusher",
  "EX-0135": "close-grip-bench-press",
  "EX-0137": "dumbbell-tricep-extension",
  "EX-0138": "single-arm-dumbbell-overhead-tricep-extension",
  "EX-0139": "tricep-kickback",
  "EX-0143": "tricep-pushdown",
  "EX-0144": "v-bar-tricep-pushdown",
  "EX-0145": "single-arm-tricep-pushdown",
  "EX-0152": "seated-dip-machine",
  "EX-0153": "assisted-dips",
  "EX-0155": "diamond-push-ups",
  "EX-0156": "bench-dips",
  "EX-0158": "squat",
  "EX-0162": "squat",
  "EX-0165": "barbell-bulgarian-split-squat",
  "EX-0171": "bulgarian-split-squat",
  "EX-0172": "reverse-lunge",
  "EX-0187": "smith-machine-squat",
  "EX-0188": "smith-machine-front-squat",
  "EX-0190": "smith-machine-bulgarian-split",
  "EX-0194": "lunge",
  "EX-0196": "step-ups",
  "EX-0202": "dumbbell-romanian-deadlift",
  "EX-0204": "one-arm-single-leg-dumbbell-romanian-deadlift",
  "EX-0209": "single-leg-lying-leg-curl",
  "EX-0214": "smith-machine-rdl",
  "EX-0218": "nordic-hamstring-curl",
  "EX-0226": "deadlift",
  "EX-0227": "sumo-squat",
  "EX-0233": "plate-loaded-glute-drive",
  "EX-0234": "hip-abduction",
  "EX-0243": "smith-machine-hip-thrust",
  "EX-0251": "clamshells",
  "EX-0252": "glute-kickback",
  "EX-0254": "side-lunge",
  "EX-0256": "banded-lateral-walk",
  "EX-0257": "banded-glute-bridge",
  "EX-0261": "hack-squat-calf-raise",
  "EX-0263": "smith-machine-calf-raise",
  "EX-0271": "crunches",
  "EX-0272": "reverse-crunches",
  "EX-0282": "v-ups",
  "EX-0284": "jackknife-sit-up",
  "EX-0286": "mountain-climbers",
  "EX-0288": "sit-ups",
  "EX-0293": "cable-pallof-press",
  "EX-0296": "machine-seated-crunch",
  "EX-0303": "hip-adduction",
  "EX-0304": "machine-back-extension",
  "EX-0311": "dumbbell-farmers-walk"
};
const freeFigureLinks={
  "EX-0007": [
    "Decline_Dumbbell_Bench_Press/0.jpg",
    "Decline_Dumbbell_Bench_Press/1.jpg"
  ],
  "EX-0012": [
    "Dumbbell_Bench_Press_with_Neutral_Grip/0.jpg",
    "Dumbbell_Bench_Press_with_Neutral_Grip/1.jpg"
  ],
  "EX-0017": [
    "Leverage_Chest_Press/0.jpg",
    "Leverage_Chest_Press/1.jpg"
  ],
  "EX-0018": [
    "Leverage_Incline_Chest_Press/0.jpg",
    "Leverage_Incline_Chest_Press/1.jpg"
  ],
  "EX-0023": [
    "Low_Cable_Crossover/0.jpg",
    "Low_Cable_Crossover/1.jpg"
  ],
  "EX-0026": [
    "Single-Arm_Cable_Crossover/0.jpg",
    "Single-Arm_Cable_Crossover/1.jpg"
  ],
  "EX-0056": [
    "Leverage_High_Row/0.jpg",
    "Leverage_High_Row/1.jpg"
  ],
  "EX-0078": [
    "Standing_Dumbbell_Press/0.jpg",
    "Standing_Dumbbell_Press/1.jpg"
  ],
  "EX-0085": [
    "Reverse_Flyes/0.jpg",
    "Reverse_Flyes/1.jpg"
  ],
  "EX-0095": [
    "Cable_Shrugs/0.jpg",
    "Cable_Shrugs/1.jpg"
  ],
  "EX-0098": [
    "Leverage_Shoulder_Press/0.jpg",
    "Leverage_Shoulder_Press/1.jpg"
  ],
  "EX-0125": [
    "Standing_One-Arm_Cable_Curl/0.jpg",
    "Standing_One-Arm_Cable_Curl/1.jpg"
  ],
  "EX-0127": [
    "High_Cable_Curls/0.jpg",
    "High_Cable_Curls/1.jpg"
  ],
  "EX-0128": [
    "Cable_Preacher_Curl/0.jpg",
    "Cable_Preacher_Curl/1.jpg"
  ],
  "EX-0129": [
    "Reverse_Cable_Curl/0.jpg",
    "Reverse_Cable_Curl/1.jpg"
  ],
  "EX-0132": [
    "EZ-Bar_Skullcrusher/0.jpg",
    "EZ-Bar_Skullcrusher/1.jpg"
  ],
  "EX-0142": [
    "Triceps_Pushdown_-_Rope_Attachment/0.jpg",
    "Triceps_Pushdown_-_Rope_Attachment/1.jpg"
  ],
  "EX-0146": [
    "Cable_Rope_Overhead_Triceps_Extension/0.jpg",
    "Cable_Rope_Overhead_Triceps_Extension/1.jpg"
  ],
  "EX-0148": [
    "Reverse_Grip_Triceps_Pushdown/0.jpg",
    "Reverse_Grip_Triceps_Pushdown/1.jpg"
  ],
  "EX-0154": [
    "Parallel_Bar_Dip/0.jpg",
    "Parallel_Bar_Dip/1.jpg"
  ],
  "EX-0167": [
    "Barbell_Step_Ups/0.jpg",
    "Barbell_Step_Ups/1.jpg"
  ],
  "EX-0174": [
    "Dumbbell_Step_Ups/0.jpg",
    "Dumbbell_Step_Ups/1.jpg"
  ],
  "EX-0203": [
    "Stiff-Legged_Dumbbell_Deadlift/0.jpg",
    "Stiff-Legged_Dumbbell_Deadlift/1.jpg"
  ],
  "EX-0208": [
    "Standing_Leg_Curl/0.jpg",
    "Standing_Leg_Curl/1.jpg"
  ],
  "EX-0212": [
    "Glute_Ham_Raise/0.jpg",
    "Glute_Ham_Raise/1.jpg"
  ],
  "EX-0213": [
    "Smith_Machine_Stiff-Legged_Deadlift/0.jpg",
    "Smith_Machine_Stiff-Legged_Deadlift/1.jpg"
  ],
  "EX-0242": [
    "One-Legged_Cable_Kickback/0.jpg",
    "One-Legged_Cable_Kickback/1.jpg"
  ],
  "EX-0260": [
    "Calf_Press_On_The_Leg_Press_Machine/0.jpg",
    "Calf_Press_On_The_Leg_Press_Machine/1.jpg"
  ],
  "EX-0292": [
    "Standing_Rope_Crunch/0.jpg",
    "Standing_Rope_Crunch/1.jpg"
  ],
  "EX-0294": [
    "Standing_Cable_Wood_Chop/0.jpg",
    "Standing_Cable_Wood_Chop/1.jpg"
  ],
  "EX-0306": [
    "Cable_Hip_Adduction/0.jpg",
    "Cable_Hip_Adduction/1.jpg"
  ],
  "EX-0308": [
    "Cable_Internal_Rotation/0.jpg",
    "Cable_Internal_Rotation/1.jpg"
  ],
  "EX-0312": [
    "External_Rotation/0.jpg",
    "External_Rotation/1.jpg"
  ]
};
const wgerFigureLinks={
  "EX-0015": {
    "author": "hans",
    "exercise": 1831,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0015-0.webp"
    ]
  },
  "EX-0024": {
    "author": "Everkinetic",
    "exercise": 323,
    "license": "CC BY-SA 3.0",
    "paths": [
      "figuras/wger/EX-0024-0.webp",
      "figuras/wger/EX-0024-1.webp"
    ]
  },
  "EX-0106": {
    "author": "Autor não informado",
    "exercise": 2681,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0106-0.webp",
      "figuras/wger/EX-0106-1.webp"
    ]
  },
  "EX-0113": {
    "author": "Franpol",
    "exercise": 1012,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0113-0.webp"
    ]
  },
  "EX-0183": {
    "author": "polloperro",
    "exercise": 1521,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0183-0.webp"
    ]
  },
  "EX-0267": {
    "author": "AlucardEvil40",
    "exercise": 1620,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0267-0.webp"
    ]
  },
  "EX-0276": {
    "author": "clafal",
    "exercise": 1091,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0276-0.webp"
    ]
  },
  "EX-0299": {
    "author": "AlucardEvil40",
    "exercise": 1648,
    "license": "CC BY-SA 4.0",
    "paths": [
      "figuras/wger/EX-0299-0.webp"
    ]
  }
};
function supplementalFigureRow(exercise){
  const wger=wgerFigureLinks[exercise.id],paths=wger?.paths||freeFigureLinks[exercise.id];
  if(!paths)return null;
  return {id:exercise.id,name:exercise.name,source:wger?'wger':'Free Exercise DB',equipment:exercise.equipment,
    origin:wger?'wger':'free-exercise-db',phases:paths.map((path,index)=>[index===0?'start':'end',path])};
}
function originalFigureRows(data){
  const supplemental=MASTER_EXERCISES.map(supplementalFigureRow).filter(Boolean);
  const reviewed=new Set(supplemental.map(row=>row.id));
  return [...repCandidates(data).filter(row=>!reviewed.has(row.id)),...supplemental];
}

const repNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function repFigurePhases(e){const f=e?.images?.flat||{};return [['start',f.start||f.main],['end',f.peak]].filter(([,p])=>typeof p==='string'&&/^images\/flat\/[a-zA-Z0-9_-]+\.webp$/.test(p))}
function repCandidates(data,includeFigureLinks=true){if(!Array.isArray(data?.exercises)||data.exercises.length>3000)throw Error('Catálogo RepDB inválido');const rows=[];for(const m of MASTER_EXERCISES.filter(m=>!m.sourceId)){const aliases=new Set(m.aliases.map(repNorm));const reviewedSource={'EX-0149':'cable-tricep-kickback','EX-0239':'cable-kickback'}[m.id]||(includeFigureLinks?repFigureLinks[m.id]:undefined);const hits=data.exercises.filter(e=>reviewedSource?e.id===reviewedSource:aliases.has(repNorm(e.name_en))||aliases.has(repNorm(e.id)));if(hits.length!==1)continue;const e=hits[0];const phases=repFigurePhases(e);if(phases.length)rows.push({id:m.id,name:m.name,sourceId:String(e.id),source:String(e.name_en),origin:'repdb',equipment:String(e.equipment||''),phases})}return rows}
const repGroupMap={chest:'Peito',back:'Costas',lats:'Costas',shoulders:'Ombros',deltoids:'Ombros',biceps:'Bíceps',triceps:'Tríceps',quadriceps:'Quadríceps',quads:'Quadríceps',hamstrings:'Posteriores',glutes:'Glúteos',calves:'Panturrilhas',abs:'Abdômen',abdominals:'Abdômen',core:'Abdômen'};
const repAnatomy={pectoralis_major:'Peito',pectoralis_minor:'Peito',latissimus_dorsi:'Costas',erector_spinae:'Costas',rhomboids:'Costas',trapezius:'Costas',teres_major:'Costas',anterior_deltoid:'Ombros',lateral_deltoid:'Ombros',posterior_deltoid:'Ombros',deltoids:'Ombros',biceps_brachii:'Bíceps',brachialis:'Bíceps',triceps_brachii:'Tríceps',quadriceps:'Quadríceps',rectus_femoris:'Quadríceps',vastus_lateralis:'Quadríceps',vastus_medialis:'Quadríceps',vastus_intermedius:'Quadríceps',hamstrings:'Posteriores',biceps_femoris:'Posteriores',semitendinosus:'Posteriores',semimembranosus:'Posteriores',gluteus_maximus:'Glúteos',gluteus_medius:'Glúteos',gluteus_minimus:'Glúteos',gastrocnemius:'Panturrilhas',soleus:'Panturrilhas',rectus_abdominis:'Abdômen',transverse_abdominis:'Abdômen',obliques:'Abdômen',external_obliques:'Abdômen',internal_obliques:'Abdômen'};
function repClassify(e){if(e.category==='cardio'||e.category==='stretching')return 'Outros';const raw=e.primary_muscles??e.muscles?.primary??e.primary_muscle??e.muscle_group??'',primary=Array.isArray(raw)?raw[0]:raw;return repAnatomy[String(primary).toLowerCase()]||repGroupMap[repNorm(primary)]||'Outros'}

const repExtraGroups={infraspinatus_teres_minor:'Ombros',subscapularis:'Ombros',supraspinatus:'Ombros',adductors:'Adutores',abductors:'Abdutores',hip_flexors:'Flexores do quadril',forearm_flexors:'Antebraços',forearm_extensors:'Antebraços',tibialis_anterior:'Tibial anterior',quadratus_lumborum:'Costas'};
const repActivityLabels={strength:'Musculação',cardio:'Cardio',stretching:'Mobilidade e alongamento',olympic:'Levantamento olímpico',plyometrics:'Pliometria'};
function repMuscleGroups(values){return [...new Set((Array.isArray(values)?values:[]).map(v=>repAnatomy[v]||repExtraGroups[v]||repGroupMap[repNorm(v)]).filter(Boolean))]}
function repMetadata(e){return {activity:repActivityLabels[e.category]||'Não classificado',primaryGroups:repMuscleGroups(e.primary_muscles),secondaryGroups:repMuscleGroups(e.secondary_muscles),sourcePrimary:Array.isArray(e.primary_muscles)?e.primary_muscles.filter(x=>typeof x==='string').slice(0,20):[],sourceSecondary:Array.isArray(e.secondary_muscles)?e.secondary_muscles.filter(x=>typeof x==='string').slice(0,20):[]}}
function repLibraryGroups(){return [...new Set([...C.groups,...Object.values(repExtraGroups),...Object.values(repActivityLabels)])]}
function repGroupMatch(e,groups){return !groups.length||groups.some(g=>g===e.group||g===e.activity||e.primaryGroups?.includes(g))}
async function repRefreshMetadata(data){const cache=await caches.open('silva-rep-master-v1'),key=new URL('./rep-master.json',location.href),old=await cache.match(key);if(!old)return 0;const list=await old.json(),byId=new Map(data.exercises.map(e=>[String(e.id),e]));let count=0;const next=list.map(m=>{const e=byId.get(m.sourceId);if(!e)return m;count++;return {...m,...repMetadata(e),group:repClassify(e),aliases:[...new Set([...m.aliases,repSuggestedName(m.name)])].slice(0,10)}});await cache.put(key,new Response(JSON.stringify(next),{headers:{'Content-Type':'application/json'}}));for(const m of next){const i=MASTER_EXERCISES.findIndex(x=>x.id===m.id&&x.sourceId===m.sourceId);if(i>=0)MASTER_EXERCISES[i]=m}return count}

// Preserve the existing triceps candidate and its identity after correcting the forward match.
function repReverse(data,includeInstalled=false){const matched=new Set(repCandidates(data,false).map(r=>r.sourceId));const names=new Set(MASTER_EXERCISES.filter(m=>!m.sourceId).flatMap(m=>[m.name,...m.aliases]).map(repNorm)),seen=new Set();return data.exercises.filter(e=>{const n=repNorm(e.name_en),id=String(e.id||'');if(!n||!id||(matched.has(id)&&id!=='cable-tricep-kickback')||(!includeInstalled&&MASTER_EXERCISES.some(m=>m.sourceId===id))||names.has(n)||names.has(repNorm(id))||seen.has(n))return false;seen.add(n);return true}).map(e=>{return {sourceId:String(e.id),name:String(e.name_en).slice(0,120),group:repClassify(e),...repMetadata(e),equipment:String(e.equipment||'').slice(0,100),phases:repFigurePhases(e)}}).filter(r=>r.phases.length)}
const repPortuguese={
  "90-90-hold": "Alongamento 90/90",
  "90-90-switch": "Transição 90/90",
  "air-bike": "Bicicleta com resistência a ar",
  "archer-pull-ups": "Barra fixa arqueiro",
  "archer-push-ups": "Flexão de braços arqueiro",
  "assisted-dips": "Paralelas assistidas na máquina",
  "assisted-pull-ups": "Barra fixa assistida",
  "back-lever": "Alavanca dorsal (back lever)",
  "balance-dome-crunch": "Abdominal sobre meia bola de equilíbrio",
  "balance-dome-glute-bridge": "Ponte de glúteos sobre meia bola de equilíbrio",
  "balance-dome-plank": "Prancha sobre meia bola de equilíbrio",
  "balance-dome-push-up": "Flexão sobre meia bola de equilíbrio",
  "balance-dome-single-leg-stand": "Equilíbrio unipodal sobre meia bola",
  "balance-dome-squat": "Agachamento sobre meia bola de equilíbrio",
  "balance-dome-squat-hold": "Agachamento isométrico sobre meia bola",
  "balance-dome-stand": "Equilíbrio em pé sobre meia bola",
  "balance-dome-step-up": "Subida na meia bola de equilíbrio",
  "ball-pike": "Flexão de quadril em V com bola suíça",
  "band-assisted-pull-ups": "Barra fixa assistida com elástico",
  "band-pull-apart": "Abertura de braços com elástico",
  "band-pull-through": "Extensão de quadril com elástico entre as pernas",
  "band-shoulder-external-rotation": "Rotação externa de ombro com elástico",
  "banded-adductor-stretch": "Alongamento de adutores com elástico",
  "banded-ankle-stretch": "Alongamento de tornozelo com elástico",
  "banded-calf-stretch": "Alongamento de panturrilha com elástico",
  "banded-chest-stretch": "Alongamento de peitoral com elástico",
  "banded-clamshell": "Abdução de quadril em concha com elástico",
  "banded-figure-4-stretch": "Alongamento em figura quatro com elástico",
  "banded-fire-hydrant": "Abdução de quadril em quatro apoios com elástico",
  "banded-glute-bridge": "Ponte de glúteos com elástico",
  "banded-good-morning": "Bom dia com elástico",
  "banded-hamstring-stretch": "Alongamento de posteriores de coxa com elástico",
  "banded-hip-thrust": "Elevação pélvica com elástico",
  "banded-it-band-stretch": "Alongamento da região iliotibial com elástico",
  "banded-kneeling-hip-thrust": "Extensão de quadril ajoelhado com elástico",
  "banded-lat-stretch": "Alongamento de dorsais com elástico",
  "banded-lateral-walk": "Caminhada lateral com elástico",
  "banded-overhead-press": "Desenvolvimento de ombros com elástico",
  "banded-pallof-press": "Press Pallof com elástico",
  "banded-push-up": "Flexão de braços com elástico",
  "banded-rear-delt-stretch": "Alongamento de deltoide posterior com elástico",
  "banded-romanian-deadlift": "Levantamento terra romeno com elástico",
  "banded-seated-hip-abduction": "Abdução de quadril sentado com elástico",
  "banded-shoulder-stretch": "Alongamento de ombros com elástico",
  "banded-squat": "Agachamento com elástico",
  "banded-standing-curl": "Flexão de joelho em pé com elástico",
  "banded-standing-hip-abduction": "Abdução de quadril em pé com elástico",
  "banded-standing-hip-adduction": "Adução de quadril em pé com elástico",
  "banded-standing-row": "Remada em pé com elástico",
  "banded-sumo-walk": "Caminhada sumô com elástico",
  "banded-terminal-knee-extension": "Extensão terminal de joelho com elástico",
  "banded-triceps-stretch": "Alongamento de tríceps com elástico",
  "barbell-ab-rollout": "Abdominal com rolamento de barra",
  "barbell-box-squat": "Agachamento no caixote com barra",
  "barbell-bulgarian-split-squat": "Agachamento búlgaro com barra",
  "barbell-calf-raise": "Elevação de panturrilhas com barra",
  "barbell-isometric-squat-hold": "Agachamento isométrico com barra",
  "barbell-preacher-curl": "Rosca Scott com barra",
  "barbell-pullover": "Pullover com barra",
  "barbell-rear-delt-row": "Remada com barra para deltoide posterior",
  "barbell-row": "Remada curvada com barra",
  "barbell-wrist-curl": "Flexão de punho com barra",
  "barbell-zercher-hold": "Sustentação Zercher com barra",
  "barbell-zercher-squat-hold": "Agachamento Zercher isométrico",
  "battle-rope-double-slam": "Batida simultânea de cordas navais",
  "battle-ropes": "Cordas navais",
  "bear-crawl": "Caminhada do urso",
  "bear-plank-hold": "Prancha do urso isométrica",
  "behind-the-back-barbell-shrug": "Encolhimento com barra atrás do corpo",
  "behind-the-neck-lat-pulldown": "Puxada alta atrás da nuca",
  "behind-the-neck-press": "Desenvolvimento atrás da nuca",
  "behind-the-neck-pull-ups": "Barra fixa atrás da nuca",
  "bench-adductor-stretch": "Alongamento de adutores no banco",
  "bench-ankle-stretch": "Alongamento de tornozelo no banco",
  "bench-bulgarian-split-stretch": "Alongamento búlgaro no banco",
  "bench-calf-stretch": "Alongamento de panturrilha no banco",
  "bench-chest-stretch": "Alongamento de peitoral no banco",
  "bench-childs-pose": "Postura da criança no banco",
  "bench-couch-stretch": "Alongamento de flexores do quadril no banco (couch stretch)",
  "bench-decline-plank-hold": "Prancha declinada isométrica no banco",
  "bench-dips": "Tríceps no banco",
  "bench-figure-4-glute-stretch": "Alongamento de glúteos em figura quatro no banco",
  "bench-hamstring-stretch": "Alongamento de posteriores de coxa no banco",
  "bench-hollow-hold": "Hollow hold no banco",
  "bench-lat-stretch": "Alongamento de dorsais no banco",
  "bench-leg-pull-in": "Abdominal com recolhimento de pernas no banco",
  "bench-pull": "Remada deitado no banco",
  "bent-arm-barbell-pullover": "Pullover com barra e cotovelos flexionados",
  "bent-arm-ez-bar-pullover": "Pullover com barra W e cotovelos flexionados",
  "bent-knee-copenhagen-raises": "Elevação em prancha Copenhagen com joelho flexionado",
  "bent-over-db-row": "Remada curvada com halteres",
  "bent-over-ez-bar-row": "Remada curvada com barra W",
  "bicep-curl": "Rosca direta com halteres",
  "bird-dog-hold": "Bird dog isométrico",
  "boat-pose": "Postura do barco",
  "bodyweight-good-morning": "Bom dia com peso corporal",
  "bodyweight-lateral-raise": "Elevação lateral sem carga externa",
  "bodyweight-overhead-press": "Desenvolvimento de ombros sem carga externa",
  "bodyweight-reverse-lunge": "Afundo reverso com peso corporal",
  "bow-pose": "Postura do arco",
  "box-jump": "Salto no caixote",
  "box-squat": "Agachamento no caixote",
  "bulgarian-split-squat": "Agachamento búlgaro",
  "burpees": "Burpee",
  "butterfly-stretch": "Alongamento borboleta",
  "cable-bent-over-row": "Remada curvada na polia",
  "cable-fly": "Crucifixo na polia",
  "cable-hammer-curl": "Rosca martelo na polia",
  "cable-overhead-tricep-extension": "Tríceps acima da cabeça na polia",
  "cable-pallof-press": "Press Pallof na polia",
  "cable-reverse-fly": "Crucifixo inverso na polia",
  "cable-tricep-kickback": "Tríceps coice na polia",
  "cable-wrist-curl": "Flexão de punho na polia",
  "calf-raise-hold": "Elevação isométrica de panturrilhas",
  "camel-pose": "Postura do camelo",
  "captains-chair-leg-raise": "Elevação de pernas na cadeira romana",
  "cat-cow": "Gato-vaca",
  "cat-stretch": "Alongamento do gato",
  "chair-pose": "Postura da cadeira",
  "cheat-curl": "Rosca com impulso",
  "chest-press-machine": "Supino na máquina",
  "chest-supported-dumbbell-shrug": "Encolhimento com halteres e apoio peitoral",
  "chest-supported-kettlebell-row": "Remada com kettlebell e apoio peitoral",
  "chest-supported-smith-machine-row": "Remada no Smith com apoio peitoral",
  "childs-pose": "Postura da criança",
  "chin-tuck-hold": "Retração cervical isométrica",
  "chin-ups": "Barra fixa supinada",
  "clamshells": "Abdução de quadril em concha",
  "clamshells-hold": "Abdução de quadril em concha isométrica",
  "clap-push-ups": "Flexão de braços com palmas",
  "clean": "Clean (encaixe olímpico)",
  "clean-and-jerk": "Arremesso olímpico (clean and jerk)",
  "close-grip-barbell-curl": "Rosca direta com barra e pegada fechada",
  "close-grip-db-bench-press": "Supino com halteres e pegada fechada",
  "close-grip-ez-bar-bench-press": "Supino com barra W e pegada fechada",
  "close-grip-ez-bar-curl": "Rosca com barra W e pegada fechada",
  "close-grip-incline-bench": "Supino inclinado com pegada fechada",
  "close-grip-lat-pulldown": "Puxada alta com pegada fechada",
  "close-grip-pull-ups": "Barra fixa com pegada fechada",
  "close-grip-push-ups": "Flexão de braços com pegada fechada",
  "close-stance-leg-press": "Leg press com pés próximos",
  "cobra-stretch": "Alongamento da cobra",
  "cocoons": "Abdominal casulo (cocoon)",
  "commando-pull-up": "Barra fixa commando",
  "copenhagen-plank-raises": "Elevação em prancha Copenhagen",
  "cossack-squat": "Agachamento cossaco",
  "cow-face-pose": "Postura da cara de vaca",
  "crab-dips": "Tríceps em posição de caranguejo",
  "crescent-lunge": "Afundo alto (postura crescente)",
  "cross-body-crunch": "Abdominal cruzado",
  "cross-body-shoulder-stretch": "Alongamento de ombro cruzado à frente",
  "crow-pose": "Postura do corvo",
  "crunches": "Abdominal curto",
  "cycling": "Ciclismo",
  "dancer-pose": "Postura do dançarino",
  "db-goblet-squat": "Agachamento goblet com halter",
  "db-kickstand-deadlift": "Levantamento terra com halter e apoio escalonado",
  "db-overhead-carry": "Caminhada com halter acima da cabeça",
  "db-preacher-curl": "Rosca Scott com halteres",
  "db-reverse-curl": "Rosca inversa com halteres",
  "db-reverse-wrist-curl": "Extensão de punho com halter",
  "db-somersault-squat": "Agachamento somersault com halter",
  "db-step-up-to-balance": "Subida no banco com halteres e equilíbrio",
  "db-svend-press": "Press Svend com halteres",
  "dead-bug-hold": "Dead bug isométrico",
  "deadlift": "Levantamento terra com barra",
  "decline-bench-press-barbell": "Supino declinado com barra",
  "decline-bench-press-ez-bar": "Supino declinado com barra W",
  "decline-crunch": "Abdominal curto declinado",
  "decline-db-fly": "Crucifixo declinado com halteres",
  "deep-squat-hold": "Agachamento profundo isométrico",
  "deficit-deadlift": "Levantamento terra em déficit",
  "deficit-push-ups": "Flexão de braços em déficit",
  "diamond-push-ups": "Flexão diamante",
  "dips": "Paralelas com ênfase no peitoral",
  "dolphin-pose": "Postura do golfinho",
  "donkey-calf-raise": "Elevação de panturrilhas tipo burrinho",
  "doorway-chest-stretch": "Alongamento de peitoral no batente",
  "double-db-kickstand-deadlift": "Levantamento terra com dois halteres e apoio escalonado",
  "double-db-overhead-carry": "Caminhada com dois halteres acima da cabeça",
  "double-kettlebell-bicep-curl": "Rosca de bíceps com dois kettlebells",
  "double-kettlebell-clean": "Clean com dois kettlebells",
  "double-kettlebell-clean-and-press": "Clean and press com dois kettlebells",
  "double-kettlebell-dead-clean": "Dead clean com dois kettlebells",
  "double-kettlebell-dead-split-snatch": "Dead split snatch com dois kettlebells",
  "double-kettlebell-jerk": "Jerk com dois kettlebells",
  "double-kettlebell-overhead-carry": "Caminhada com dois kettlebells acima da cabeça",
  "double-kettlebell-overhead-press": "Desenvolvimento com dois kettlebells",
  "double-kettlebell-push-press": "Push press com dois kettlebells",
  "double-kettlebell-rear-delt-row": "Remada com dois kettlebells para deltoide posterior",
  "double-kettlebell-row": "Remada com dois kettlebells",
  "double-kettlebell-split-jerk": "Split jerk com dois kettlebells",
  "double-kettlebell-swing-snatch": "Swing snatch com dois kettlebells",
  "downward-dog": "Postura do cachorro olhando para baixo",
  "downward-dog-knee-tuck": "Cachorro olhando para baixo com recolhimento de joelho",
  "downward-dog-pedal": "Pedalada na postura do cachorro olhando para baixo",
  "downward-dog-to-knee-drive": "Cachorro olhando para baixo com avanço de joelho",
  "downward-dog-to-low-lunge": "Transição do cachorro olhando para baixo ao afundo baixo",
  "downward-dog-to-plank": "Transição do cachorro olhando para baixo à prancha",
  "downward-dog-to-upward-dog": "Transição do cachorro olhando para baixo ao cachorro olhando para cima",
  "dragon-flag": "Dragon flag (bandeira do dragão)",
  "dumbbell-bench-pull": "Remada deitado no banco com halteres",
  "dumbbell-clean-and-press": "Clean and press com halteres",
  "dumbbell-curl-and-press": "Rosca e desenvolvimento com halteres",
  "dumbbell-deadlift": "Levantamento terra com halteres",
  "dumbbell-face-pull": "Face pull com halteres",
  "dumbbell-farmers-walk": "Caminhada do fazendeiro com halteres",
  "dumbbell-floor-press": "Supino no chão com halteres",
  "dumbbell-front-raise": "Elevação frontal com halteres",
  "dumbbell-front-squat": "Agachamento frontal com halteres",
  "dumbbell-pistol-squat": "Agachamento pistola com halter",
  "dumbbell-push-press": "Push press com halteres",
  "dumbbell-reverse-fly": "Crucifixo inverso com halteres",
  "dumbbell-romanian-deadlift": "Levantamento terra romeno com halteres",
  "dumbbell-shoulder-press": "Desenvolvimento de ombros com halteres",
  "dumbbell-snatch": "Arranco com halter (snatch)",
  "dumbbell-split-squat": "Agachamento em base dividida com halteres",
  "dumbbell-tricep-extension": "Extensão de tríceps com halter",
  "dumbbell-upright-row": "Remada alta com halteres",
  "dumbbell-windmill": "Windmill com halter",
  "dumbbell-wrist-curl": "Flexão de punho com halter",
  "eagle-pose": "Postura da águia",
  "easy-pose": "Postura fácil (sukhasana)",
  "elliptical-trainer": "Elíptico",
  "extended-side-angle": "Postura do ângulo lateral estendido",
  "ez-bar-bench-press": "Supino com barra W",
  "ez-bar-front-raise": "Elevação frontal com barra W",
  "ez-bar-lying-tricep-extension": "Tríceps testa com barra W",
  "ez-bar-overhead-extension": "Tríceps acima da cabeça com barra W",
  "ez-bar-pullover": "Pullover com barra W",
  "ez-bar-reverse-curl": "Rosca inversa com barra W",
  "ez-bar-reverse-grip-row": "Remada com barra W e pegada supinada",
  "ez-bar-romanian-deadlift": "Levantamento terra romeno com barra W",
  "ez-bar-shrug": "Encolhimento com barra W",
  "ez-bar-spider-curl": "Rosca spider com barra W",
  "ez-bar-upright-row": "Remada alta com barra W",
  "ez-bar-wrist-curl": "Flexão de punho com barra W",
  "fish-pose": "Postura do peixe",
  "flexed-arm-hang": "Suspensão isométrica com braços flexionados",
  "floor-ez-bar-press": "Supino no chão com barra W",
  "floor-kettlebell-pullover": "Pullover no chão com kettlebell",
  "flutter-kicks": "Abdominal com chutes alternados",
  "frog-stretch": "Alongamento do sapo",
  "front-lever": "Front lever (alavanca frontal)",
  "garland-pose": "Postura da guirlanda",
  "glute-bridge-hold": "Ponte de glúteos isométrica",
  "glute-kickback": "Extensão de quadril (glute kickback)",
  "glute-kickback-hold": "Extensão de quadril isométrica",
  "hack-squat-calf-raise": "Elevação de panturrilhas na máquina hack",
  "half-kneeling-hip-flexor-rock": "Mobilização de flexores do quadril em meio-ajoelhado",
  "half-moon-pose": "Postura da meia-lua",
  "handstand-hold": "Parada de mãos isométrica",
  "handstand-push-ups": "Flexão de braços em parada de mãos",
  "hang-clean": "Hang clean",
  "hang-power-clean": "Hang power clean",
  "hang-snatch": "Hang snatch (arranco a partir da suspensão)",
  "hanging-l-sit": "Sustentação em L na barra",
  "hanging-pike": "Elevação em pike na barra",
  "hanging-tuck-hold": "Suspensão isométrica com joelhos recolhidos",
  "happy-baby": "Postura do bebê feliz",
  "head-to-knee-pose": "Postura da cabeça ao joelho",
  "heel-elevated-squat": "Agachamento com calcanhares elevados",
  "heel-flicks": "Corrida com calcanhares nos glúteos",
  "heel-to-toe-walk": "Marcha em tandem (calcanhar à ponta do pé)",
  "heel-touches": "Abdominal com toques nos calcanhares",
  "hero-pose": "Postura do herói",
  "hex-bar-deadlift": "Levantamento terra com barra hexagonal",
  "high-foot-leg-press": "Leg press com pés altos",
  "high-knees": "Corrida com joelhos altos",
  "high-plank": "Prancha alta",
  "hip-abduction": "Abdução de quadril na máquina",
  "hip-adduction": "Adução de quadril",
  "human-flag": "Bandeira humana (human flag)",
  "hyperextension-hold-bench": "Extensão lombar isométrica no banco",
  "inchworm": "Caminhada da lagarta (inchworm)",
  "incline-bench-ez-bar-press": "Supino inclinado com barra W",
  "incline-bench-press": "Supino inclinado com barra",
  "incline-dumbbell-fly": "Crucifixo inclinado com halteres",
  "incline-hammer-curl": "Rosca martelo no banco inclinado",
  "incline-plank-hold": "Prancha inclinada isométrica",
  "incline-treadmill-walk": "Caminhada na esteira inclinada",
  "isometric-neck-side": "Flexão lateral cervical isométrica",
  "isometric-split-squat": "Agachamento em base dividida isométrico",
  "jackknife-sit-up": "Abdominal canivete",
  "jefferson-curl": "Jefferson curl",
  "jump-rope": "Pular corda",
  "jump-squat": "Agachamento com salto",
  "jumping-jacks": "Polichinelos",
  "kb-step-up-to-balance": "Subida no banco com kettlebells e equilíbrio",
  "kettlebell-bottoms-up-hold": "Sustentação com kettlebell invertido (bottoms-up)",
  "kettlebell-bulgarian-split-squat": "Agachamento búlgaro com kettlebell",
  "kettlebell-close-grip-floor-press": "Supino no chão com kettlebell e pegada fechada",
  "kettlebell-concentration-curl": "Rosca concentrada com kettlebell",
  "kettlebell-curl": "Rosca de bíceps com kettlebell",
  "kettlebell-curl-iso-hold": "Rosca isométrica com kettlebell",
  "kettlebell-deadlift": "Levantamento terra com kettlebell",
  "kettlebell-farmers-walk": "Caminhada do fazendeiro com kettlebell",
  "kettlebell-floor-press": "Supino no chão com kettlebell",
  "kettlebell-goblet-lunge": "Afundo goblet com kettlebell",
  "kettlebell-halo": "Halo com kettlebell",
  "kettlebell-hammer-curl": "Rosca martelo com kettlebell",
  "kettlebell-hip-thrust": "Elevação pélvica com kettlebell",
  "kettlebell-kickstand-deadlift": "Levantamento terra com kettlebell e apoio escalonado",
  "kettlebell-lunge-press": "Afundo com desenvolvimento e kettlebell",
  "kettlebell-offset-reverse-lunge-and-press": "Afundo reverso e desenvolvimento com kettlebell em carga assimétrica",
  "kettlebell-overhead-carry": "Caminhada com kettlebell acima da cabeça",
  "kettlebell-overhead-hold": "Sustentação com kettlebell acima da cabeça",
  "kettlebell-overhead-tricep-extension": "Tríceps acima da cabeça com kettlebell",
  "kettlebell-pistol-squat": "Agachamento pistola com kettlebell",
  "kettlebell-pullover": "Pullover com kettlebell",
  "kettlebell-rack-hold": "Sustentação com kettlebell em posição rack",
  "kettlebell-reverse-lunge": "Afundo reverso com kettlebell",
  "kettlebell-reverse-wrist-curl": "Extensão de punho com kettlebell",
  "kettlebell-rotational-lunge": "Afundo com rotação e kettlebell",
  "kettlebell-russian-twist": "Rotação russa com kettlebell",
  "kettlebell-shrug": "Encolhimento com kettlebell",
  "kettlebell-single-leg-deadlift": "Levantamento terra unilateral com kettlebell",
  "kettlebell-skull-crusher": "Tríceps testa com kettlebell",
  "kettlebell-squat": "Agachamento com kettlebell",
  "kettlebell-sumo-deadlift": "Levantamento terra sumô com kettlebell",
  "kettlebell-sumo-high-pull": "Puxada alta sumô com kettlebell",
  "kettlebell-svend-press": "Press Svend com kettlebell",
  "kettlebell-swing": "Swing com kettlebell",
  "kettlebell-swing-clean": "Swing clean com kettlebell",
  "kettlebell-tibialis-raise": "Elevação de tibial anterior com kettlebell",
  "kettlebell-turkish-get-ups": "Levantamento turco com kettlebell",
  "kettlebell-windmills": "Windmill com kettlebell",
  "kettlebell-wrist-curl": "Flexão de punho com kettlebell",
  "knee-push-ups": "Flexão de braços com joelhos apoiados",
  "knee-to-chest-stretch": "Alongamento com joelho ao peito",
  "kneeling-cable-row": "Remada ajoelhada na polia",
  "kneeling-hip-flexor-stretch": "Alongamento de flexores do quadril ajoelhado",
  "kneeling-wrist-stretch": "Alongamento de punhos ajoelhado",
  "l-sit": "Sustentação em L (L-sit)",
  "landmine-press": "Desenvolvimento landmine",
  "landmine-single-arm-overhead-hold": "Sustentação unilateral acima da cabeça em landmine",
  "lateral-leg-swing": "Balanço lateral de perna",
  "lean-back-90-90-hold": "Alongamento 90/90 inclinado para trás",
  "leg-press": "Leg press",
  "leg-swing-front-to-back": "Balanço de perna para frente e para trás",
  "legs-up-the-wall": "Postura das pernas na parede",
  "lizard-stretch": "Alongamento do lagarto",
  "locust-pose": "Postura do gafanhoto",
  "low-lunge": "Afundo baixo",
  "low-lunge-to-half-split": "Transição do afundo baixo ao meio espacate",
  "lunge": "Afundo",
  "lying-quad-stretch": "Alongamento de quadríceps deitado",
  "lying-tricep-extension": "Tríceps testa (extensão de tríceps deitado)",
  "machine-back-extension": "Extensão lombar na máquina",
  "machine-bicep-curl": "Rosca de bíceps na máquina",
  "machine-calf-raise": "Elevação de panturrilhas em pé na máquina",
  "machine-chest-fly": "Crucifixo na máquina",
  "machine-reverse-fly": "Crucifixo inverso na máquina",
  "machine-seated-crunch": "Abdominal sentado na máquina",
  "medicine-ball-side-throw": "Arremesso lateral de bola medicinal",
  "medicine-ball-slam": "Arremesso de bola medicinal ao chão",
  "mountain-climbers": "Escalador (mountain climber)",
  "mountain-pose": "Postura da montanha",
  "muscle-snatch": "Muscle snatch (arranco sem entrada sob a barra)",
  "muscle-ups": "Muscle-up na barra",
  "neck-side-stretch": "Alongamento lateral do pescoço",
  "negative-pull-ups": "Barra fixa negativa",
  "neutral-grip-pull-ups": "Barra fixa com pegada neutra",
  "nordic-hamstring-curl": "Flexão nórdica de joelhos",
  "ohp": "Desenvolvimento em pé com barra",
  "one-arm-dumbbell-preacher-curl": "Rosca Scott unilateral com halter",
  "one-arm-dumbbell-push-press": "Push press unilateral com halter",
  "one-arm-dumbbell-shoulder-press": "Desenvolvimento unilateral com halter",
  "one-arm-dumbbell-swing": "Swing unilateral com halter",
  "one-arm-kettlebell-bicep-curl": "Rosca de bíceps unilateral com kettlebell",
  "one-arm-kettlebell-bottoms-up-press": "Desenvolvimento unilateral com kettlebell invertido",
  "one-arm-kettlebell-floor-glute-bridge-press": "Supino unilateral no chão com kettlebell em ponte de glúteos",
  "one-arm-kettlebell-floor-press": "Supino unilateral no chão com kettlebell",
  "one-arm-kettlebell-front-squat": "Agachamento frontal com kettlebell em um braço",
  "one-arm-kettlebell-push-press": "Push press unilateral com kettlebell",
  "one-arm-kettlebell-row": "Remada unilateral com kettlebell",
  "one-arm-kettlebell-shoulder-press": "Desenvolvimento unilateral com kettlebell",
  "one-arm-kettlebell-swing": "Swing unilateral com kettlebell",
  "one-arm-kettlebell-tricep-kickback": "Tríceps coice unilateral com kettlebell",
  "one-arm-landmine-press": "Desenvolvimento unilateral no landmine",
  "one-arm-lat-pulldown": "Puxada alta unilateral na polia",
  "one-arm-seated-cable-row": "Remada sentada unilateral na polia",
  "one-arm-single-leg-dumbbell-romanian-deadlift": "Terra romeno em uma perna com halter em uma mão",
  "one-arm-single-leg-kettlebell-romanian-deadlift": "Terra romeno em uma perna com kettlebell em uma mão",
  "overhead-squat": "Agachamento com barra acima da cabeça",
  "overhead-tricep-extension": "Extensão de tríceps acima da cabeça",
  "overhead-triceps-stretch": "Alongamento de tríceps acima da cabeça",
  "pause-deadlift": "Levantamento terra com pausa",
  "pause-pull-up": "Barra fixa com pausa",
  "paused-bench-press": "Supino reto com pausa",
  "paused-incline-bench-press": "Supino inclinado com pausa",
  "paused-ohp": "Desenvolvimento em pé com pausa",
  "pigeon-stretch": "Alongamento do pombo",
  "pike-push-ups": "Flexão de braços em V invertido",
  "pilates-kneeling-side-kick": "Chute lateral ajoelhado no Pilates",
  "pilates-leg-pull-back": "Elevação de perna em prancha invertida no Pilates",
  "pilates-leg-pull-front": "Elevação de perna em prancha frontal no Pilates",
  "pilates-roll-down": "Descida articulada da coluna no Pilates (roll down)",
  "pilates-roll-over": "Rolamento com pernas acima da cabeça no Pilates (roll over)",
  "pilates-saw": "Serrote no Pilates",
  "pilates-side-bend": "Flexão lateral no Pilates (side bend)",
  "pilates-spine-stretch-forward": "Alongamento da coluna à frente no Pilates",
  "pilates-spine-twist": "Rotação da coluna no Pilates",
  "planche": "Planche (prancha calistênica suspensa)",
  "planche-lean-floor": "Inclinação para planche no chão",
  "plank-knee-tuck": "Joelho ao peito em prancha",
  "plate-loaded-donkey-calf-raise": "Elevação de panturrilhas tipo burrinho na máquina com anilhas",
  "plate-loaded-glute-drive": "Elevação pélvica na máquina com anilhas",
  "plate-loaded-lateral-raise": "Elevação lateral na máquina com anilhas",
  "plate-loaded-seated-dip-machine": "Mergulho sentado na máquina com anilhas",
  "plate-loaded-shrug": "Encolhimento de ombros na máquina com anilhas",
  "plate-pinch": "Pinça isométrica com anilhas",
  "plate-pullover": "Pullover com anilha",
  "plow-pose": "Postura do arado",
  "plyo-lunge": "Afundo pliométrico alternado",
  "plyo-push-up": "Flexão de braços pliométrica",
  "preacher-curl": "Rosca Scott",
  "preacher-hammer-curl": "Rosca Scott com pegada martelo",
  "pseudo-planche-push-ups": "Flexão de braços em pseudo-planche",
  "puppy-pose": "Postura do filhote",
  "push-jerk": "Push jerk (recepção em semiflexão)",
  "pyramid-pose": "Postura da pirâmide",
  "rack-pull": "Levantamento terra parcial no rack",
  "rear-delt-fly": "Crucifixo inverso inclinado com halteres",
  "reclined-butterfly": "Postura da borboleta deitada",
  "reverse-crunches": "Abdominal reverso",
  "reverse-curl": "Rosca inversa",
  "reverse-grip-bent-over-row": "Remada curvada com pegada supinada",
  "reverse-grip-lat-pulldown": "Puxada alta com pegada supinada",
  "reverse-lunge": "Afundo reverso",
  "reverse-nordic-curl": "Flexão nórdica inversa",
  "reverse-plank": "Prancha invertida",
  "reverse-plank-dips": "Mergulho de tríceps em prancha invertida",
  "reverse-tabletop-hip-pulses": "Pulsos de quadril em mesa invertida",
  "reverse-tabletop-hold": "Mesa invertida isométrica",
  "revolved-chair-pose": "Postura da cadeira com torção",
  "revolved-crescent-lunge": "Afundo alto com torção",
  "ring-dead-hang": "Suspensão passiva nas argolas",
  "ring-dips": "Mergulho nas argolas",
  "ring-face-pull": "Face pull nas argolas",
  "ring-l-sit": "Isometria em L nas argolas",
  "ring-muscle-up": "Muscle-up nas argolas",
  "ring-plank": "Prancha nas argolas",
  "ring-push-up": "Flexão de braços nas argolas",
  "ring-row": "Remada inclinada nas argolas",
  "ring-support-hold": "Sustentação em apoio nas argolas",
  "rings-inverted-row": "Remada invertida nas argolas",
  "rope-climb": "Subida na corda",
  "rowing-machine": "Remo ergométrico",
  "running": "Corrida",
  "sandbag-carry": "Caminhada com saco de areia",
  "savasana": "Savasana (postura de relaxamento)",
  "scapular-pull-ups": "Retração e depressão escapular na barra fixa",
  "scissor-kicks": "Tesoura de pernas",
  "seated-barbell-overhead-press": "Desenvolvimento sentado com barra",
  "seated-db-press": "Desenvolvimento sentado com halteres",
  "seated-dip-machine": "Mergulho sentado na máquina",
  "seated-dumbbell-curl": "Rosca sentada com halteres",
  "seated-dumbbell-lateral-raise": "Elevação lateral sentada com halteres",
  "seated-dumbbell-tricep-extension": "Tríceps francês sentado com halter",
  "seated-forward-fold": "Flexão à frente sentado",
  "seated-smith-machine-shoulder-press": "Desenvolvimento sentado no Smith",
  "seated-spinal-twist": "Rotação da coluna sentado",
  "seated-straddle-stretch": "Alongamento sentado com pernas abertas",
  "shrimp-squat": "Agachamento unilateral shrimp",
  "side-lunge": "Afundo lateral",
  "side-lying-hip-abduction-hold": "Abdução isométrica de quadril deitado de lado",
  "side-lying-hip-adduction": "Adução de quadril deitado de lado",
  "side-lying-hip-adduction-hold": "Adução isométrica de quadril deitado de lado",
  "side-lying-lateral-raise": "Elevação lateral deitado de lado",
  "side-plank-leg-lift": "Prancha lateral com elevação de perna",
  "side-plank-leg-lift-hold": "Prancha lateral isométrica com perna elevada",
  "single-arm-chest-supported-dumbbell-row": "Remada unilateral com halter e peito apoiado",
  "single-arm-db-row": "Remada unilateral com halter",
  "single-arm-dumbbell-bench-press": "Supino reto unilateral com halter",
  "single-arm-dumbbell-overhead-tricep-extension": "Tríceps francês unilateral com halter",
  "single-arm-hammer-curl": "Rosca martelo unilateral",
  "single-arm-machine-shoulder-press": "Desenvolvimento unilateral na máquina",
  "single-arm-plank": "Prancha com apoio em um braço",
  "single-arm-plate-loaded-lateral-raise": "Elevação lateral unilateral na máquina com anilhas",
  "single-arm-tricep-pushdown": "Tríceps unilateral na polia alta",
  "single-db-svend-press": "Press Svend com um halter",
  "single-leg-box-squat": "Agachamento unilateral até o caixote",
  "single-leg-glute-bridge-hold": "Ponte de glúteos unilateral isométrica",
  "single-leg-hip-thrust-hold": "Elevação pélvica unilateral isométrica com apoio no banco",
  "single-leg-lying-leg-curl": "Flexora deitada unilateral",
  "single-leg-rdl-hold": "Terra romeno unilateral isométrico",
  "single-leg-romanian-deadlift": "Levantamento terra romeno unilateral",
  "sit-ups": "Abdominal completo (sit-up)",
  "six-inch-hold": "Sustentação de pernas estendidas a 15 cm do chão",
  "ski-erg": "Esqui ergométrico (SkiErg)",
  "skull-crusher": "Tríceps testa",
  "sled-push": "Empurrada de trenó",
  "sled-row": "Remada com trenó",
  "smith-machine-bench-press": "Supino reto no Smith",
  "smith-machine-bent-over-row": "Remada curvada no Smith",
  "smith-machine-bulgarian-split": "Agachamento búlgaro no Smith",
  "smith-machine-calf-raise": "Elevação de panturrilhas no Smith",
  "smith-machine-decline-bench-press": "Supino declinado no Smith",
  "smith-machine-front-squat": "Agachamento frontal no Smith",
  "smith-machine-good-morning": "Bom dia no Smith",
  "smith-machine-hip-thrust": "Elevação pélvica no Smith",
  "smith-machine-incline-bench-press": "Supino inclinado no Smith",
  "smith-machine-rdl": "Levantamento terra romeno no Smith",
  "smith-machine-reverse-grip-bent-over-row": "Remada curvada supinada no Smith",
  "smith-machine-reverse-lunge": "Afundo reverso no Smith",
  "smith-machine-shoulder-press": "Desenvolvimento de ombros no Smith",
  "smith-machine-shrug": "Encolhimento de ombros no Smith",
  "smith-machine-split-squat": "Afundo estático no Smith",
  "smith-machine-squat": "Agachamento no Smith",
  "smith-machine-upright-row": "Remada alta no Smith",
  "snatch": "Snatch (arranco)",
  "sphinx-pose": "Postura da esfinge",
  "spiderman-push-up": "Flexão de braços Homem-Aranha",
  "split-jerk": "Split jerk (recepção em passada)",
  "split-squat": "Afundo estático",
  "spoto-press": "Supino Spoto (pausa acima do peito)",
  "squat": "Agachamento com barra nas costas",
  "squat-hold": "Agachamento isométrico",
  "squat-pulse": "Agachamento com pulsos",
  "stability-ball-hip-bridge": "Ponte de quadril com bola suíça",
  "stability-ball-knee-tuck": "Recolhimento dos joelhos com bola suíça",
  "stability-ball-push-up": "Flexão de braços com pés na bola suíça",
  "stability-ball-push-up-hands-on-ball": "Flexão de braços com mãos na bola suíça",
  "stability-ball-wall-squat": "Agachamento na parede com bola suíça",
  "stair-climber": "Simulador de escada",
  "standing-adductor-stretch": "Alongamento de adutores em pé",
  "standing-calf-stretch": "Alongamento de panturrilha em pé",
  "standing-forward-fold": "Flexão do tronco à frente em pé",
  "standing-forward-fold-to-half-lift": "Flexão à frente em pé com meia elevação",
  "standing-quad-stretch": "Alongamento de quadríceps em pé",
  "standing-side-bend": "Flexão lateral do tronco em pé",
  "standing-side-bend-flow": "Flexão lateral alternada do tronco em pé",
  "standing-split": "Espacate em pé",
  "stationary-bike": "Bicicleta ergométrica",
  "step-up-to-balance": "Subida no step com equilíbrio em uma perna",
  "step-ups": "Subida no banco ou step",
  "straight-bar-cable-front-raise": "Elevação frontal na polia com barra reta",
  "straight-bar-dips": "Mergulho na barra reta",
  "strict-curl": "Rosca estrita com halteres",
  "suitcase-carry": "Caminhada com carga unilateral",
  "sumo-squat": "Agachamento sumô",
  "superman": "Superman (elevação simultânea de braços e pernas deitado)",
  "supine-spinal-twist": "Rotação da coluna deitado",
  "supine-windshield-wipers": "Limpador de para-brisa deitado",
  "supported-shoulderstand": "Postura da vela com apoio",
  "supported-single-leg-stand": "Equilíbrio em uma perna com apoio",
  "svend-press": "Press Svend com anilhas",
  "tandem-stance": "Equilíbrio com um pé à frente do outro",
  "thoracic-bridge": "Ponte torácica",
  "thread-the-needle": "Alongamento fio na agulha",
  "thread-the-needle-flow": "Alongamento fio na agulha dinâmico",
  "three-legged-dog": "Cachorro olhando para baixo com uma perna elevada",
  "thruster": "Thruster (agachamento frontal com desenvolvimento)",
  "toes-to-bar": "Pés na barra (toes-to-bar)",
  "torso-twists": "Rotações do tronco",
  "treadmill-running": "Corrida na esteira",
  "tree-pose": "Postura da árvore",
  "triangle-pose": "Postura do triângulo",
  "tricep-kickback": "Tríceps coice com halter",
  "tricep-pushdown": "Extensão de tríceps na polia alta",
  "triceps-dip-hold-bars": "Mergulho isométrico nas paralelas",
  "triceps-dip-hold-bench": "Mergulho isométrico no banco",
  "trx-bicep-curl": "Rosca de bíceps no TRX",
  "trx-chest-press": "Press de peito no TRX",
  "trx-face-pull": "Face pull no TRX",
  "trx-hamstring-curl": "Flexão de joelhos no TRX",
  "trx-lunge": "Afundo no TRX",
  "trx-pistol-squat": "Agachamento pistol no TRX",
  "trx-plank": "Prancha no TRX",
  "trx-row": "Remada no TRX",
  "trx-side-plank": "Prancha lateral no TRX",
  "trx-squat": "Agachamento no TRX",
  "trx-tricep-extension": "Extensão de tríceps no TRX",
  "trx-y-fly": "Elevação em Y no TRX",
  "upward-dog": "Cachorro olhando para cima",
  "v-bar-lat-pulldown": "Puxada alta com pegador em V",
  "v-bar-tricep-pushdown": "Extensão de tríceps na polia com barra em V",
  "v-sit": "Sustentação sentada em V",
  "v-ups": "Abdominal em V",
  "walking": "Caminhada",
  "wall-ball": "Agachamento com arremesso de bola na parede (wall ball)",
  "wall-hamstring-stretch": "Alongamento de posteriores da coxa na parede",
  "wall-push-ups": "Flexão de braços na parede",
  "warrior-one": "Postura do guerreiro I",
  "warrior-three": "Postura do guerreiro III",
  "warrior-two": "Postura do guerreiro II",
  "weighted-dips": "Mergulho nas paralelas com carga",
  "weighted-pull-up": "Barra fixa com carga",
  "weighted-wall-crunch": "Abdominal com carga e pernas elevadas (wall crunch)",
  "wide-grip-bench-press": "Supino reto com pegada aberta",
  "wide-grip-pull-ups": "Barra fixa com pegada aberta",
  "wide-grip-push-ups": "Flexão de braços com mãos afastadas",
  "wide-grip-seated-cable-row": "Remada sentada na polia com pegada aberta",
  "wide-legged-forward-fold": "Flexão do tronco à frente com pernas abertas",
  "wide-stance-leg-press": "Leg press com pés afastados",
  "worlds-greatest-stretch": "Alongamento em afundo com rotação torácica",
  "wrist-roller": "Flexão e extensão de punhos com rolo"
};
function repLocalizedName(m){return Object.hasOwn(repPortuguese,m.sourceId)?repPortuguese[m.sourceId]:m.name}
function repSuggestedName(name){const dict=[[/\b90\/90 hold\b/gi,'sustentação 90/90'],[/\b90\/90 switch\b/gi,'transição 90/90'],[/\bair bike\b/gi,'bicicleta ergométrica com resistência a ar'],[/\bpush[- ]?up\b/gi,'flexão de braços'],[/\bpull[- ]?up\b/gi,'barra fixa'],[/\blat pull[- ]?down\b/gi,'puxada alta'],[/\bhip thrust\b/gi,'elevação pélvica'],[/\bleg extension\b/gi,'extensão de joelho'],[/\bleg curl\b/gi,'flexão de joelho'],[/\bcalf raise\b/gi,'elevação de panturrilha'],[/\bhammer curl\b/gi,'rosca martelo'],[/\bbiceps curl\b/gi,'rosca bíceps'],[/\btriceps extension\b/gi,'extensão de tríceps'],[/\bshoulder press\b/gi,'desenvolvimento de ombros'],[/\bplank\b/gi,'prancha'],[/\blunge\b/gi,'afundo'],[/\bcrunch\b/gi,'abdominal'],[/\brow\b/gi,'remada'],[/\bdumbbell\b/gi,'halter'],[/\bbarbell\b/gi,'barra'],[/\bcable\b/gi,'polia'],[/\bmachine\b/gi,'máquina'],[/\bseated\b/gi,'sentado'],[/\bstanding\b/gi,'em pé'],[/\bincline\b/gi,'inclinado'],[/\bdecline\b/gi,'declinado'],[/\bbench press\b/gi,'supino'],[/\bsquat\b/gi,'agachamento'],[/\bdeadlift\b/gi,'levantamento terra'],[/\blateral raise\b/gi,'elevação lateral'],[/\bpreacher curl\b/gi,'rosca Scott'],[/\bleg press\b/gi,'leg press']];let s=name;for(const [a,b] of dict)s=s.replace(a,b);return s}
function repCatalogAudit(data){const rows=repReverse(data,true),original=MASTER_EXERCISES.filter(m=>!m.sourceId),tokens=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[],similar=(a,b)=>{const x=new Set(tokens(a)),y=new Set(tokens(b)),n=[...x].filter(v=>y.has(v)).length;return n/(new Set([...x,...y]).size||1)};const report=rows.map(r=>{const alias=repPortuguese[r.sourceId]||repSuggestedName(r.name),suggestions=original.map(m=>({id:m.id,name:m.name,score:Math.max(...[m.name,...m.aliases].map(n=>similar(r.name,n)),similar(alias,m.name))})).filter(m=>m.score>=.6).sort((a,b)=>b.score-a.score).slice(0,3);return {sourceId:r.sourceId,originalName:r.name,searchAlias:alias,group:r.group,activity:r.activity,primaryGroups:r.primaryGroups,secondaryGroups:r.secondaryGroups,equipment:r.equipment,installed:MASTER_EXERCISES.some(m=>m.sourceId===r.sourceId),translationStatus:repPortuguese[r.sourceId]?'localized':alias===r.name?'pending':'partial',groupStatus:'unverified',possibleDuplicates:suggestions,figures:r.phases.length}});return {type:'silva-catalog-audit-v1',total:report.length,localized:report.filter(r=>r.translationStatus==='localized').length,unchanged:report.filter(r=>r.translationStatus==='pending').length,partial:report.filter(r=>r.translationStatus==='partial').length,unknownGroup:report.filter(r=>r.group==='Outros').length,possibleDuplicates:report.filter(r=>r.possibleDuplicates.length).length,rows:report}}
async function repAuditExport(){const r=await fetch(REPDB_ORIGIN+'exercises.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Fonte oficial indisponível');const report=repCatalogAudit(await r.json());download('silva-auditoria-catalogo.json',JSON.stringify(report,null,2));notify('Auditoria: '+report.total+' candidatos; '+report.possibleDuplicates+' possíveis duplicidades. Nenhum exercício alterado.')}

function repStableId(sourceId){let h=2166136261;for(const c of sourceId){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return 'EX-'+String(2000+((h>>>0)%8000)).padStart(4,'0')}
async function repBulkAdd(all=false){const rows=(view.repReverseRows||[]).filter(r=>all||document.querySelector('[data-rep-new="'+CSS.escape(r.sourceId)+'"]')?.checked);if(!rows.length)throw Error('Selecione os candidatos revisados');if(!confirm('Instalar '+rows.length+' exercícios na biblioteca universal? Nomes originais serão mantidos como referência; nenhum aparelho será criado.'))return;const cache=await caches.open('silva-rep-master-v1'),key=new URL('./rep-master.json',location.href),old=await cache.match(key),list=old?await old.json():[],used=new Set(MASTER_EXERCISES.map(m=>m.id));let count=0,failed=[];for(const r of rows){try{if(list.some(m=>m.sourceId===r.sourceId))continue;let id=repStableId(r.sourceId);while(used.has(id)){const n=Number(id.slice(3));id='EX-'+String(2000+(n-1999)%8000).padStart(4,'0');if(id===repStableId(r.sourceId))throw Error('Capacidade de identificadores esgotada')}const name=r.name,m={id,name,group:r.group,equipment:r.equipment,activity:r.activity,primaryGroups:r.primaryGroups,secondaryGroups:r.secondaryGroups,sourcePrimary:r.sourcePrimary,sourceSecondary:r.sourceSecondary,aliases:[repSuggestedName(name),name],sourceId:r.sourceId};const items=[];for(const [phase,path] of r.phases)items.push({id,phase,blob:await repDownloadFigure(path,r.name),origin:'repdb'});await visualPackApply(items,{commit:()=>cache.put(key,new Response(JSON.stringify([...list,m]),{headers:{'Content-Type':'application/json'}}))});list.push(m);MASTER_EXERCISES.push(m);used.add(id);count++;notify('Instalando: '+count+' de '+rows.length)}catch(e){failed.push(r.name)}}view.repReverseRows=view.repReverseRows.filter(r=>!list.some(m=>m.sourceId===r.sourceId));render();notify(count+' exercícios incorporados. '+failed.length+' pendentes'+(failed.length?': '+failed.slice(0,5).join(', '):''),failed.length>0);return {count,failed}}

function repReversePanel(){const rows=view.repReverseRows||[],query=repNorm(view.repReverseQuery||''),shown=rows.filter(r=>!query||repNorm(r.name+' '+repLocalizedName(r)+' '+r.group+' '+r.equipment).includes(query)).slice(0,30);return '<details class="card" '+(view.repReverseRows?'open':'')+'><summary>Exercícios adicionais com figuras · RepDB</summary><p class="muted">Instale exercícios adicionais junto com suas figuras.</p>'+(view.repReverseRows?'<p>'+rows.length+' candidatos · até 30 por pesquisa</p>'+field('Pesquisar novos exercícios','repReverseQuery',view.repReverseQuery||'')+btn('Filtrar','repReverseFilter','full')+shown.map(r=>'<div class="card"><label><input type="checkbox" data-rep-new="'+esc(r.sourceId)+'"> '+esc(r.name)+'</label><small>'+esc(repLocalizedName(r)+' · '+r.group+' · '+r.equipment)+'</small>'+btn('Revisar e incorporar','repReverseAdd','full',r.sourceId)+'</div>').join('')+btn('Instalar selecionados em lote','repBulkAdd','primary full')+btn('Instalar todos os candidatos (nomes originais)','repBulkAll','full'):'<small>Use Buscar figuras para encontrar exercícios adicionais.</small>')+'</details>'}
async function repReverseAdd(id){const r=(view.repReverseRows||[]).find(x=>x.sourceId===id);if(!r)throw Error('Exercício indisponível');const name=prompt('Nome em português (confira a variante):',r.name)?.trim();if(!name||name.length>120)return;const group=prompt('Grupo muscular: '+C.groups.join(', '),r.group);if(!C.groups.includes(group))throw Error('Grupo inválido');if(MASTER_EXERCISES.some(m=>normalizeExercise(m.name)===normalizeExercise(name)&&m.group===group))throw Error('Possível duplicidade');if(!confirm('Incorporar '+name+' à biblioteca universal, sem cadastrar aparelho?'))return;const cache=await caches.open('silva-rep-master-v1'),key=new URL('./rep-master.json',location.href),old=await cache.match(key),list=old?await old.json():[];if(list.some(m=>m.sourceId===id||normalizeExercise(m.name)===normalizeExercise(name)))throw Error('Exercício já incorporado');const next=Math.max(1000,...MASTER_EXERCISES.map(m=>Number(m.id.slice(3))||0))+1,m={id:'EX-'+String(next).padStart(4,'0'),name,group,equipment:r.equipment,activity:r.activity,primaryGroups:r.primaryGroups,secondaryGroups:r.secondaryGroups,sourcePrimary:r.sourcePrimary,sourceSecondary:r.sourceSecondary,aliases:[r.name],sourceId:id};const items=[];for(const [phase,path] of r.phases)items.push({id:m.id,phase,blob:await repDownloadFigure(path,r.name),origin:'repdb'});await visualPackApply(items,{commit:()=>cache.put(key,new Response(JSON.stringify([...list,m]),{headers:{'Content-Type':'application/json'}}))});MASTER_EXERCISES.push(m);view.repReverseRows=view.repReverseRows.filter(x=>x.sourceId!==id);render();notify('Exercício e figuras incorporados à biblioteca universal.')}
async function repRestoreMasters(){try{const cache=await caches.open('silva-rep-master-v1'),r=await cache.match(new URL('./rep-master.json',location.href));if(!r)return;for(const m of await r.json())if(/^EX-\d{4}$/.test(m.id)&&!MASTER_EXERCISES.some(x=>x.id===m.id)&&typeof m.name==='string'&&C.groups.includes(m.group)&&Array.isArray(m.aliases))MASTER_EXERCISES.push(m);if(B&&['Biblioteca de exercícios','Minha academia'].includes(screen))render()}catch{}}

let repFigureCatalog;
function fetchRepFigureCatalog(){
  repFigureCatalog??=fetch(REPDB_ORIGIN+'exercises.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)})
    .then(response=>{
      if(!response.ok)throw Error('Fonte RepDB indisponível. Tente novamente.');
      return response.json();
    }).then(data=>{
      if(!Array.isArray(data?.exercises)||data.exercises.length>3000)throw Error('Catálogo RepDB inválido');
      return data;
    }).catch(error=>{repFigureCatalog=null;throw error});
  return repFigureCatalog;
}
async function repPreview(){
  const data=await fetchRepFigureCatalog();
  await repRefreshMetadata(data);
  view.repRows=originalFigureRows(data);
  view.repReverseRows=repReverse(data);
  render();
}
const repWithoutFigures=new Set(),repFigureDownloads=new Map(),repKnownPhases=new Map();
function queueFigureDownload(id,reference,automatic=false){
  if(repFigureDownloads.has(id))return repFigureDownloads.get(id);
  const pending=repInstallExercise(id,reference,automatic).catch(error=>{notify(error.message,true);return false})
    .finally(()=>repFigureDownloads.delete(id));
  repFigureDownloads.set(id,pending);
  return pending;
}
async function repInstallExercise(id,reference,automatic){
  const exercise=masterById(id);
  if(!exercise)throw Error('Exercício indisponível');
  const panels=()=>document.querySelectorAll('.visual-local[data-exercise-id="'+id+'"]');
  const setStatus=message=>panels().forEach(panel=>{
    panel.querySelector('.visual-download-status').textContent=message;
  });
  if(!navigator.onLine){
    setStatus('Conecte-se à internet para baixar as figuras.');
    return;
  }
  panels().forEach(panel=>{panel.querySelector('[data-action="repInstallExercise"]').disabled=true});
  setStatus('Buscando figuras…');
  try{
    reference??=supplementalFigureRow(exercise);
    if(!reference){
      const data=await fetchRepFigureCatalog();
      reference=exercise.sourceId
        ?{name:exercise.name,origin:'repdb',phases:repFigurePhases(data.exercises.find(row=>row.id===exercise.sourceId))}
        :repCandidates(data).find(row=>row.id===id);
    }
    if(!reference?.phases.length){
      repWithoutFigures.add(id);
      setStatus('Sem figura disponível para esta variante.');
      panels().forEach(panel=>{panel.querySelector('[data-action="repInstallExercise"]').hidden=true});
      return;
    }
    repKnownPhases.set(id,reference.phases.map(([phase])=>phase));
    const cache=await caches.open('silva-user-visual-v1');
    const missing=[];
    for(const [phase,path] of reference.phases){
      if(!await cache.match(visualCacheKey(id,phase)))missing.push([phase,path]);
    }
    const items=await Promise.all(missing.map(async ([phase,path])=>({
      id,phase,...await downloadReferenceFigure(reference,path)
    })));
    await visualPackApply(items,{missingOnly:true,automatic});
    if(automatic&&await cache.match(visualAutoOptOutKey(id)))return true;
    panels().forEach(panel=>{
      for(const img of panel.querySelectorAll('img:not([src])'))delete img.dataset.visualChecked;
    });
    visualHydrate();
    setStatus('Figuras disponíveis offline.');
    return true;
  }catch{
    setStatus('Não foi possível baixar. Verifique a conexão e tente novamente.');
    return false;
  }finally{
    panels().forEach(panel=>{panel.querySelector('[data-action="repInstallExercise"]').disabled=false});
  }
}
let automaticFigureSync,automaticFigureTimer,automaticCatalogRetry=0;
const figureRetryDelay=60000,automaticFigureRetries=new Map();
function canSyncFigures(){
  return navigator.onLine&&!navigator.connection?.saveData&&!document.hidden&&
    (['Biblioteca de exercícios','Selecionar exercício'].includes(screen)||screen==='Meu treino'&&!!$('#results'));
}
function syncAutomaticFigures(){
  clearTimeout(automaticFigureTimer);
  if(automaticFigureSync||!canSyncFigures())return;
  automaticFigureSync=fillAutomaticFigures().then(()=>{
    if(!canSyncFigures())return;
    const retries=[...automaticFigureRetries.values()];
    if(automaticCatalogRetry)retries.push(automaticCatalogRetry);
    if(retries.length)automaticFigureTimer=setTimeout(syncAutomaticFigures,Math.max(1000,Math.min(...retries)-Date.now()));
  }).catch(()=>{}).finally(()=>{automaticFigureSync=null});
}
async function fillAutomaticFigures(){
  const cache=await caches.open('silva-user-visual-v1');
  const installed=new Set((await cache.keys()).map(request=>request.url)),pending=new Map();
  const addRows=rows=>{
    for(const row of rows){
      if(SILVA_BUNDLED_FIGURES[row.id]||!row.phases.length)continue;
      repKnownPhases.set(row.id,row.phases.map(([phase])=>phase));
      if(installed.has(visualAutoOptOutKey(row.id).href)||row.phases.every(([phase])=>installed.has(visualCacheKey(row.id,phase).href))){
        automaticFigureRetries.delete(row.id);
        continue;
      }
      if((automaticFigureRetries.get(row.id)||0)<=Date.now())pending.set(row.id,row);
    }
    for(const panel of document.querySelectorAll('.visual-local.has-visual'))updateVisualDownload(panel);
  };
  addRows(MASTER_EXERCISES.map(supplementalFigureRow).filter(Boolean));
  const catalog=automaticCatalogRetry>Date.now()?Promise.resolve():fetchRepFigureCatalog().then(data=>{
    automaticCatalogRetry=0;
    const sources=new Map(data.exercises.map(row=>[row.id,row]));
    addRows([...repCandidates(data).filter(row=>!supplementalFigureRow(row)),...MASTER_EXERCISES.filter(m=>m.sourceId).map(m=>({
      id:m.id,name:m.name,origin:'repdb',phases:repFigurePhases(sources.get(m.sourceId))
    }))]);
  }).catch(()=>{
    automaticCatalogRetry=Date.now()+figureRetryDelay;
    // A stalled catalog must not cause immediate retries of expired RepDB rows.
    for(const [id,retry] of automaticFigureRetries)if(retry<=Date.now())automaticFigureRetries.set(id,automaticCatalogRetry);
  });
  while(canSyncFigures()){
    if(!pending.size){
      await catalog;
      if(!pending.size||!canSyncFigures())break;
    }
    const listed=[...document.querySelectorAll('.visual-local')].filter(panel=>pending.has(panel.dataset.exerciseId));
    const visible=listed.filter(panel=>{
      const rect=panel.getBoundingClientRect();
      return rect.bottom>0&&rect.top<innerHeight;
    });
    const preferred=[...visible,...listed].map(panel=>panel.dataset.exerciseId);
    const batch=[...new Set([...preferred,...pending.keys()])].slice(0,4);
    await Promise.all(batch.map(async id=>{
      const row=pending.get(id);
      pending.delete(id);
      if(await queueFigureDownload(id,row,true))automaticFigureRetries.delete(id);
      else automaticFigureRetries.set(id,Date.now()+figureRetryDelay);
    }));
  }
}
window.addEventListener('online',()=>{
  automaticFigureRetries.clear();
  automaticCatalogRetry=0;
  syncAutomaticFigures();
});
document.addEventListener('visibilitychange',syncAutomaticFigures);
function repPanel(){
  const rows=view.repRows;
  return '<details class="card" '+(rows?'open':'')+'><summary>Figuras dos exercícios originais</summary>'+
    '<p class="muted">Baixe com internet e consulte as figuras offline.</p>'+
    '<a href="https://repdb.co/" target="_blank" rel="noopener noreferrer">Exercise data by RepDB (repdb.co)</a> · '+
    '<a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener noreferrer">Free Exercise DB</a> · <a href="https://wger.de/" target="_blank" rel="noopener noreferrer">wger</a>'+
    btn('Buscar figuras','repPreview','full')+btn('Exportar auditoria do catálogo','repAuditExport','full')+
    (rows?'<p>'+rows.length+' exercícios originais com figuras disponíveis</p>'+
      btn('Instalar figuras dos '+rows.length+' exercícios originais','repInstallAll','primary full')+
      '<details><summary>Selecionar exercícios e substituir figuras</summary><p class="muted">Já baixou figuras do tríceps coice na polia? Selecione o exercício para aplicar a referência corrigida.</p>'+
      rows.map((r,i)=>'<label><input type="checkbox" data-rep-index="'+i+'"> '+esc(r.name)+' ← '+esc(r.source)+' · '+esc(r.equipment)+'</label>').join('')+
      btn('Instalar figuras selecionadas','repInstall','full')+'</details>':'')+'</details>';
}
function repDownloadFigure(path,name){return downloadWebpFigure(REPDB_ORIGIN+path,name)}
async function downloadWebpFigure(url,name){
  let response;
  for(let attempt=0;attempt<3;attempt++){
    try{
      response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
      if(response.ok||response.status!==429&&response.status<500)break;
    }catch(error){
      if(attempt===2||!navigator.onLine)throw error;
    }
    if(attempt<2&&navigator.onLine)await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
    else break;
  }
  if(!response?.ok)throw Error('Falha no download de '+name);
  const blob=await response.blob();
  if(blob.type!=='image/webp'||blob.size>190000)throw Error('Figura incompatível: '+name);
  const bitmap=await createImageBitmap(blob);
  try{
    if(bitmap.width>512||bitmap.height>512)throw Error('Resolução incompatível: '+name);
  }finally{bitmap.close()}
  return blob;
}
async function downloadReferenceFigure(row,path){
  if(row.origin==='wger')return {origin:'wger',blob:await downloadWebpFigure(new URL(path,location.href),row.name)};
  if(row.origin!=='free-exercise-db')return {origin:'repdb',blob:await repDownloadFigure(path,row.name)};
  if(!/^[A-Za-z0-9_-]+\/[01]\.jpg$/.test(path))throw Error('Caminho de figura inválido');
  const response=await fetch(FREE_EXERCISE_ORIGIN+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Falha no download de '+row.name);
  const original=await response.blob();
  if(original.type!=='image/jpeg'||original.size>1024*1024)throw Error('Figura incompatível: '+row.name);
  return {origin:'free-exercise-db',blob:await normalizeFigure(original,.85)};
}
const visualMimes=['image/webp','image/png','image/jpeg'];
async function normalizeFigure(original,quality){
  const bitmap=await createImageBitmap(original);
  try{
    if(bitmap.width<=512&&bitmap.height<=512&&original.type==='image/webp')return original;
    const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const encode=(type)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
    const webp=await encode('image/webp');
    const blob=webp&&visualMimes.includes(webp.type)?webp:await encode('image/png');
    if(!blob||!visualMimes.includes(blob.type))throw Error('Não foi possível processar a figura');
    return blob;
  }finally{bitmap.close()}
}
async function repInstall(all=false){
  const available=view.repRows||[];
  const rows=all?available:[...document.querySelectorAll('[data-rep-index]:checked')].map(e=>available[Number(e.dataset.repIndex)]).filter(Boolean);
  if(!rows.length)throw Error('Selecione as correspondências conferidas');
  if(!confirm('Baixar figuras para '+rows.length+' exercícios? '+(all?'Figuras locais existentes serão preservadas.':'Figuras locais nas posições selecionadas serão substituídas.')))return;
  const cache=await caches.open('silva-user-visual-v1'),pending=[],items=[];
  let preserved=0;
  for(const r of rows)for(const [phase,path] of r.phases){
    const old=all&&await cache.match(visualCacheKey(r.id,phase));
    if(old){preserved++;continue}
    pending.push({row:r,phase,path});
  }
  for(let i=0;i<pending.length;i+=6){
    notify('Baixando figuras: '+i+' de '+pending.length);
    const batch=pending.slice(i,i+6);
    items.push(...await Promise.all(batch.map(async ({row,phase,path})=>({
      id:row.id,phase,...await downloadReferenceFigure(row,path)
    }))));
  }
  const installed=await visualPackApply(items,{missingOnly:all});
  preserved+=items.length-installed;
  render();
  notify(installed+' figuras instaladas para uso offline. '+preserved+' figuras existentes preservadas.');
  return {installed,preserved};
}

function visualPackPanel(){return '<details class="card"><summary>Pacote de figuras · instalar ou fazer backup</summary><p class="muted">Importe um pacote JSON de figuras autorizadas, identificado por exercício e posição. Revise a correspondência antes de instalar. Nenhuma imagem será enviada pela internet.</p>'+btn('Exportar figuras locais','visualPackExport','full')+'<label for="visualPackFile">Selecionar pacote JSON</label><input id="visualPackFile" type="file" accept=".json,application/json">'+btn('Revisar pacote','visualPackReview','full')+'<small>Até 2.000 figuras; arquivo de até 100 MB. O pacote inclui o catálogo expandido e é separado do backup de treinos. Apenas uso pessoal; não redistribua figuras de terceiros.</small></details>'}
const visualCacheKey=(id,phase)=>new URL('./visual-local/'+id+'/'+phase+'.webp',location.href);
const visualAutoOptOutKey=id=>new URL('./visual-auto-opt-out/'+id,location.href);
async function visualPackRead(file){if(!file||file.size>100*1024*1024)throw Error('Selecione um pacote de até 100 MB');const x=JSON.parse(await file.text());if(x?.type!=='silva-visual-pack-v1'||!Array.isArray(x.images)||!x.images.length||x.images.length>2000)throw Error('Pacote inválido');const masters=x.masters??[];if(!Array.isArray(masters)||masters.length>1000)throw Error('Catálogo inválido');const masterIds=new Set(),sourceIds=new Set();for(const m of masters){if(!m||!/^EX-\d{4}$/.test(m.id)||typeof m.sourceId!=='string'||!m.sourceId||m.sourceId.length>150||typeof m.name!=='string'||!m.name||m.name.length>120||!C.groups.includes(m.group)||typeof m.equipment!=='string'||m.equipment.length>100||!Array.isArray(m.aliases)||m.aliases.length>10||m.aliases.some(a=>typeof a!=='string'||a.length>150)||masterIds.has(m.id)||sourceIds.has(m.sourceId)||MASTER_EXERCISES.some(e=>e.id===m.id&&(e.sourceId!==m.sourceId||e.name!==m.name)||e.sourceId===m.sourceId&&e.id!==m.id))throw Error('Conflito no catálogo do pacote');masterIds.add(m.id);sourceIds.add(m.sourceId)}const seen=new Set(),out=[];for(const r of x.images){const m=[...MASTER_EXERCISES,...masters].find(e=>e.id===r.id);if(!m||m.name!==r.name||!['start','end'].includes(r.phase)||typeof r.data!=='string'||r.data.length>2_000_000||!/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(r.data)||seen.has(r.id+':'+r.phase))throw Error('Figura inválida, duplicada ou exercício divergente');seen.add(r.id+':'+r.phase);const blob=await (await fetch(r.data)).blob(),bitmap=await createImageBitmap(blob);try{if(bitmap.width>512||bitmap.height>512)throw Error('Figura maior que 512 pixels');}finally{bitmap.close()}out.push({...r,blob,origin:visualOrigin(r.origin)})}out.masters=masters;return out}
async function visualPackSnapshot(){const cache=await caches.open('silva-user-visual-v1'),images=[];for(const req of await cache.keys()){const m=req.url.match(/\/visual-local\/(EX-\d{4})\/(start|end)\.webp$/),e=m&&MASTER_EXERCISES.find(x=>x.id===m[1]);if(!e)continue;const r=await cache.match(req),blob=await r.blob(),data=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob)});images.push({id:e.id,name:e.name,phase:m[2],data,origin:visualOrigin(r.headers.get('X-Silva-Figure-Origin'))})}return {type:'silva-visual-pack-v1',masters:MASTER_EXERCISES.filter(m=>m.sourceId),images}}
async function visualPackExport(){const p=await visualPackSnapshot();download('silva-figuras.json',JSON.stringify(p));notify('Pacote exportado: '+p.images.length+' figuras.')}
async function visualPackRestore(rows){const cache=await caches.open('silva-rep-master-v1'),key=new URL('./rep-master.json',location.href),old=await cache.match(key);if(rows.masters?.length){const combined=[...MASTER_EXERCISES.filter(m=>m.sourceId),...rows.masters.filter(m=>!MASTER_EXERCISES.some(e=>e.id===m.id))];await cache.put(key,new Response(JSON.stringify(combined),{headers:{'Content-Type':'application/json'}}))}try{await visualPackApply(rows)}catch(err){if(rows.masters?.length){if(old)await cache.put(key,old);else await cache.delete(key)}throw err}await repRestoreMasters()}
const visualOrigin=value=>['repdb','free-exercise-db','wger','personal'].includes(value)?value:'unknown';
let localVisualWrites=Promise.resolve();
function withVisualWrite(write){
  if(navigator.locks)return navigator.locks.request('silva-visual-images',write);
  const pending=localVisualWrites.then(write);
  localVisualWrites=pending.catch(()=>{});
  return pending;
}
async function visualPackApply(rows,{commit,missingOnly=false,automatic=false}={}){
  return withVisualWrite(async()=>{
    const cache=await caches.open('silva-user-visual-v1'),previous=[];
    try{
      for(const r of rows){
        if(automatic&&await cache.match(visualAutoOptOutKey(r.id)))continue;
        const key=visualCacheKey(r.id,r.phase),old=await cache.match(key);
        if(missingOnly&&old)continue;
        await cache.put(key,new Response(r.blob,{headers:{'Content-Type':r.blob.type,'X-Silva-Figure-Origin':visualOrigin(r.origin)}}));
        previous.push([key,old]);
      }
      await commit?.();
      return previous.length;
    }catch(err){
      const failures=[];
      for(const [key,old] of previous.reverse()){
        try{
          if(old)await cache.put(key,old);
          else await cache.delete(key);
        }catch(rollback){failures.push(rollback)}
      }
      if(failures.length)throw new AggregateError([err,...failures],'Falha ao salvar e ao recuperar algumas figuras. Confira as imagens locais antes de tentar novamente.');
      throw err;
    }
  });
}
async function removeVisualFigures(id){
  await withVisualWrite(async()=>{
    const cache=await caches.open('silva-user-visual-v1');
    await cache.put(visualAutoOptOutKey(id),new Response('1'));
    for(const phase of ['start','end'])await cache.delete(visualCacheKey(id,phase));
  });
  render();
}


function visualLocalPanel(id,picker=false){
  const url=phase=>'./visual-local/'+id+'/'+phase+'.webp',bundled=!!SILVA_BUNDLED_FIGURES[id],unavailable=repWithoutFigures.has(id);
  const frames=['start','end'].map((phase,i)=>'<figure hidden><img hidden loading="lazy" class="visual-local-img" data-visual-src="'+url(phase)+'" alt="'+(i?'Posição final':'Posição inicial')+'"><figcaption>'+(i?'Final':'Inicial')+'</figcaption></figure>').join('');
  const action='<div class="visual-download"><button class="full" data-action="repInstallExercise" data-arg="'+id+'" '+(bundled||unavailable?'hidden':repFigureDownloads.has(id)?'disabled':'')+'>Baixar figuras</button><small class="visual-download-status" role="status">'+(!bundled&&unavailable?'Sem figura disponível para esta variante.':'')+'</small></div>';
  const management=picker?'':'<details><summary>Gerenciar imagens</summary><label>Posição inicial<input type="file" data-visual-file="'+id+':start" accept="image/jpeg,image/png,image/webp"></label><label>Posição final<input type="file" data-visual-file="'+id+':end" accept="image/jpeg,image/png,image/webp"></label>'+btn('Remover figuras locais','visualRemove','full',id)+'</details>';
  return '<div class="visual-local" data-exercise-id="'+id+'"><div class="visual-frames">'+frames+'</div>'+action+management+'</div>';
}
async function visualInstall(input){
  const [id,phase]=input.dataset.visualFile.split(':'),file=input.files?.[0];
  if(!file)return;
  if(!masterById(id)||!['start','end'].includes(phase)||!visualMimes.includes(file.type)||file.size>5*1024*1024)
    throw Error('Imagem inválida ou maior que 5 MB');
  const blob=await normalizeFigure(file,.8);
  await visualPackApply([{id,phase,blob,origin:'personal'}]);
  render();
  notify('Figura local salva.');
}
const visualObjectUrls=new Map();
function figureCredit(link,label){
  const credit=document.createElement('a');
  credit.href=link;
  credit.target='_blank';
  credit.rel='noopener noreferrer';
  credit.textContent=label;
  return credit;
}
async function hydrateVisualFigure(cache,img){
  if(!img.isConnected)return;
  const figure=img.closest('figure'),local=figure.closest('.visual-local'),id=local.dataset.exerciseId;
  const entry=SILVA_BUNDLED_FIGURES[id];
  let response=await cache.match(new URL(img.dataset.visualSrc,location.href));
  let bundled=false;
  if(!response&&img.isConnected&&entry){
    const frame=entry.frames.find(item=>img.dataset.visualSrc.endsWith('/'+item.phase+'.webp'));
    if(frame){
      try{
        response=await fetch(frame.path);
        if(!response.ok)throw Error('Figura indisponível');
        const bitmap=await createImageBitmap(await response.clone().blob());
        bitmap.close();
        bundled=true;
      }catch{
        if(img.isConnected)local.querySelector('.visual-download-status').textContent='Não foi possível carregar esta figura.';
        return;
      }
    }
  }
  if(!response?.ok||!img.isConnected)return;
  const blob=await response.blob();
  if(!img.isConnected)return;
  const url=URL.createObjectURL(blob);
  visualObjectUrls.set(img,url);
  img.addEventListener('error',()=>{
    img.hidden=true;
    figure.hidden=true;
    img.removeAttribute('src');
    visualObjectUrls.delete(img);
    URL.revokeObjectURL(url);
    local.classList.toggle('has-visual',!!local.querySelector('img[src]'));
    updateVisualDownload(local);
  },{once:true});
  img.src=url;
  img.hidden=false;
  figure.hidden=false;
  const caption=figure.querySelector('figcaption');
  const origin=visualOrigin(response.headers.get('X-Silva-Figure-Origin'));
  if(bundled){
    const source=SILVA_BUNDLED_SOURCES[entry.source];
    if(entry.frames.length===1){
      img.alt='Referência de execução';
      caption.textContent='Referência';
    }
    caption.append(' · ');
    caption.append(source.link?figureCredit(source.link,source.label):source.label);
  }else if(origin==='wger'){
    const source=wgerFigureLinks[id];
    const link=source?'https://wger.de/en/exercise/'+source.exercise+'/view/':'https://wger.de/';
    const label=source?source.author+' · wger · '+source.license:'wger';
    img.alt='Referência de execução';
    caption.replaceChildren(figureCredit(link,label));
  }else{
    caption.append(' · ');
    if(origin==='repdb')caption.append(figureCredit('https://repdb.co/','RepDB'));
    else if(origin==='free-exercise-db')caption.append(figureCredit('https://github.com/yuhonas/free-exercise-db','Free Exercise DB'));
    else caption.append(origin==='personal'?'Pessoal':'Origem desconhecida');
  }
  local.classList.add('has-visual');
  updateVisualDownload(local);
}
function updateVisualDownload(local){
  const id=local.dataset.exerciseId;
  const download=local.querySelector('[data-action="repInstallExercise"]');
  const required=repKnownPhases.get(id)||(wgerFigureLinks[id]?.paths.length===1?['start']:['start','end']);
  download.hidden=!!SILVA_BUNDLED_FIGURES[id]||repWithoutFigures.has(id)||required.every(phase=>local.querySelector('img[data-visual-src$="/'+phase+'.webp"][src]'));
  download.textContent='Completar figuras';
}
function visualHydrate(){
  for(const [node,url] of visualObjectUrls){
    if(!node.isConnected){URL.revokeObjectURL(url);visualObjectUrls.delete(node)}
  }
  for(const slot of visualObservedThumbnails){
    if(!slot.isConnected){visualThumbnailObserver.unobserve(slot);visualObservedThumbnails.delete(slot)}
  }
  for(const slot of document.querySelectorAll('.flow-figure-slot:has(img[data-visual-src]):not([data-visual-near])')){
    if(!visualObservedThumbnails.has(slot)){visualObservedThumbnails.add(slot);visualThumbnailObserver.observe(slot)}
  }
  const pending=[...document.querySelectorAll('img[data-visual-src]:not([data-visual-checked])')]
    .filter(img=>!img.closest('.flow-figure-slot:not([data-visual-near]), .flow-exercise details:not([open])'));
  if(!pending.length)return;
  const cache=caches.open('silva-user-visual-v1');
  for(const img of pending){
    img.dataset.visualChecked='1';
    cache.then(store=>hydrateVisualFigure(store,img)).catch(()=>{});
  }
}
const visualObservedThumbnails=new Set();
const visualThumbnailObserver=new IntersectionObserver(entries=>{
  let ready=false;
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    visualThumbnailObserver.unobserve(target);
    visualObservedThumbnails.delete(target);
    target.dataset.visualNear='1';
    ready=true;
  }
  if(ready)visualHydrate();
},{rootMargin:'200px'});
document.addEventListener('toggle',event=>{if(event.target.matches?.('.flow-exercise details[open]'))visualHydrate()},true);
new MutationObserver(visualHydrate).observe(document.getElementById('screen'),{childList:true,subtree:true});
document.addEventListener('change',e=>{if(e.target.matches('input[data-visual-file]')){const t=e.target;enqueue(async()=>{try{await visualInstall(t)}catch(err){notify(err.message,true)}})}});

function pickerFigureId(entry){return /^EX-\d{4}$/.test(entry?.masterId||'')?entry.masterId:null}
function visualMaster(e){return pickerFigureId(e)||pickerFigureId(exerciseApparatus(e))}
function visualReference(id,mode='full'){if(mode==='thumbnail'||mode==='training')return visualLocalPanel(id,true);const r=SilvaVisual.diagram(id),local=id&&/^EX-\d{4}$/.test(id)?visualLocalPanel(id,mode==='picker'):'';if(!r)return local||(mode==='full'?'<small class="muted visual-no-schema">Sem esquema próprio.</small>':'');if(mode!=='full')return local+'<div class="visual-schematic"><div class="visual-frames"><figure>'+r.start+'<figcaption>Esquema · inicial</figcaption></figure>'+(mode==='library'?'<figure>'+r.end+'<figcaption>Esquema · final</figcaption></figure>':'')+'</div></div>';return local+ '<div class="visual-schematic"><div class="visual-frames"><figure>'+r.start+'<figcaption>Inicial</figcaption></figure><figure>'+r.end+'<figcaption>Final</figcaption></figure></div><p><b>Principal:</b> '+esc(r.primary)+'</p><p><b>Secundários:</b> '+esc(r.secondary)+'</p><small>Esquema ilustrativo original, não validado por profissional; não substitui orientação de execução.</small></div>'}
function exerciseFigurePreview(id,mode='picker'){
  return id?'<div class="exercise-preview">'+visualReference(id,mode)+'</div>':'';
}
function trackExercisePhoto(event){
  const img=event.target;
  if(!img.matches?.('.exercise-preview > .intel-photo, .flow-figure-slot > .intel-photo'))return;
  if(event.type==='load')img.dataset.photoReady='';
  else img.remove();
}
document.addEventListener('load',trackExercisePhoto,true);
document.addEventListener('error',trackExercisePhoto,true);

function exerciseChoicePicture(id,apparatus,extraClass=''){
  const picture=(id?visualReference(id,'picker'):'')+safeGymPhoto(apparatus);
  return picture?'<div class="exercise-preview '+extraClass+'">'+picture+'</div>':'';
}
function exerciseChoice(id,control,apparatus){
  const picture=exerciseChoicePicture(id,apparatus);
  return picture?'<div class="exercise-choice">'+control+picture+'</div>':control;
}

function visualContext(d,e,i){const prev=quickReference(B.sessions,e,d),ref=prev?.sets.at(-1),c=B.catalog.find(c=>c.id===e.catalogId);const rows=ref?SilvaIntel.progress(B.sessions.filter(s=>s.id!==d.id&&s.date<=d.date).map(s=>({...s,exercises:s.exercises.filter(x=>exerciseKey(x)===exerciseKey(e))}))).filter(r=>r.unit===ref.unit&&r.reps===ref.reps):[],best=rows[0];return '<details class="visual-context"><summary>Copiloto · referência e figura</summary><div class="intel-kpis">'+intelMetric('Última série',ref?referenceText(ref):'—',prev?fmt(prev.date):'Sem histórico')+intelMetric('Melhor carga comparável',best?num(best.best)+' '+best.unit:'—',best?best.reps+' repetições · '+best.trend:'Sem comparação')+'</div>'+(c?.photo?safeGymPhoto(c):'')+visualReference(visualMaster(e))+'<label for="dictate-'+i+'">Ditado do teclado · uma série</label><input id="dictate-'+i+'" placeholder="50 kg 12 repetições" autocomplete="off">'+btn('Revisar série ditada','visualDictate','full',i)+'<small>Use o microfone do teclado, se disponível. A série só será realizada após confirmação individual.</small></details>'}
function aiConnectData(){const ss=selectedSessions().map(s=>({date:s.date,exercises:s.exercises.map(e=>({exerciseId:e.catalogId||null,name:e.name,group:e.group,combination:e.combo||null,sets:e.sets.map(t=>({load:t.load,reps:t.reps,unit:t.unit,warmup:t.warmup,technique:t.technique,rir:t.rir}))}))}));return {type:'silva-training-v1',instruction:'Analise registros reais e compare somente mesmo exercício, aparelho, unidade e repetições. Não prescreva treino; declare dados insuficientes e limitações.',sessions:ss}}
function aiConnectPanel(){return '<section class="ai-connect"><h3>ChatGPT</h3>'+btn('Compartilhar arquivo de treino','aiShare','full')+'<a class="ai-open" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Abrir ChatGPT (internet)</a><small>Anexe no ChatGPT o arquivo compartilhado ou exportado.</small></section>'}

function flowFigure(e,target){
  const id=visualMaster(e),photo=safeGymPhoto(exerciseApparatus(e));
  return '<div class="flow-figure-slot">'+
    (id?visualReference(id,'picker'):'')+photo+
    '<small class="flow-figure-empty">Sem figura instalada</small>'+
    '<button class="flow-figure-open" data-action="flowFigure" data-arg="'+esc(target)+'" aria-label="'+
    esc('Ampliar imagem de '+e.name)+'"><span aria-hidden="true">⤢</span></button></div>';
}
function flowInterval(e,target){
  const seconds=restSeconds(e);
  const step=(label,delta,disabled)=>'<button data-action="'+(delta<0?'flowRestMinus':'flowRestPlus')+'" data-arg="'+esc(target)+
    '" aria-label="'+(delta<0?'Reduzir':'Aumentar')+' intervalo em 15 segundos" '+(disabled?'disabled':'')+'>'+label+'</button>';
  return '<div class="flow-interval"><small>Intervalo entre séries</small><div class="flow-interval-control">'+
    step('−15',-15,!seconds)+'<button class="flow-interval-value" data-action="flowRestEdit" data-arg="'+esc(target)+
    '" aria-label="'+esc('Editar intervalo de '+e.name+', '+clockText(seconds*1000))+'"><b>'+clockText(seconds*1000)+'</b>'+
    '<small>'+(seconds?'Editar':'Desligado')+'</small></button>'+step('+15',15,seconds===3600)+'</div></div>';
}
function flowExercise(d,e,i,sessions=previousWorkouts(d)){
  const done=doneCount(e),target=flowTarget(d,e,i),compact=workoutFocus();
  const apparatus=exerciseApparatus(e),state=L.status(d,e),complete=L.outcomes.includes(state);
  const heading='<article class="flow-exercise'+(state==='completed'?' flow-exercise-complete':state==='partial'?' flow-exercise-partial':'')+'" id="flow-ex-'+i+'">'+
    '<div class="flow-exercise-head">'+flowFigure(e,target)+'<div class="flow-exercise-title">'+
    '<small class="flow-group">'+esc(e.group)+'</small><h3>'+esc(e.name)+'</h3>'+
    (apparatus?.number||apparatus?.type?'<small class="flow-apparatus">'+
      esc([apparatus.number?'Aparelho '+apparatus.number:'',apparatus.type].filter(Boolean).join(' · '))+'</small>':'')+
    '<span class="flow-exercise-status">'+(state==='completed'?'✓ ':'')+done+'/'+e.sets.length+' séries'+' · '+L.labels[state]+'</span></div></div>';
  if(complete)return heading+lifecycleControls(d,e,i)+'</article>';
  if(compact&&i!==resumeIndex(d))return heading+(state==='ready'?lifecycleControls(d,e,i):btn('Abrir exercício','flowJump','flow-open-exercise',i))+'</article>';
  const previous=workoutHistory(sessions,e),references=e.sets.map(set=>comparableWorkoutSet(e,set,previous));
  const prev=compact?{sets:references.map(hit=>hit?.set)}:quickReference(B.sessions,e,d),q=quickByExercise(d,i);
  const ledger=seriesRows(e,prev,!B.sessions.some(session=>session.id===d.id)).replace(/id="series-(\d+)"/g,(_,j)=>'id="flow-'+i+'-series-'+j+'"')
    .replace(/data-set="(\d+):/g,(_,j)=>'data-flow-set="'+i+':'+j+':')
    .replace(/data-action="confirmSet" data-arg="(\d+)"/g,(_,j)=>'data-action="flowConfirm" data-arg="'+i+':'+j+'"')
    .replace(/data-action="removeSet" data-arg="(\d+)"/g,(_,j)=>'data-action="flowRemoveSet" data-arg="'+i+':'+j+'"')
    .replace(/data-action="flowUndo" data-arg="(\d+)"/g,(_,j)=>'data-action="flowUndo" data-arg="'+i+':'+j+'"');
  const quickPending=String(q.load||'').trim()||String(q.reps||'').trim()||q.warmup;
  const replace=!quickPending&&!e.sets.some(t=>t.done!==false);
  const equipment='<div class="flow-exercise-controls">'+equipmentInfo(e,target)+flowInterval(e,target)+'</div>';
  return heading+
    (compact?'':equipment)+
    (e.combo?'<div class="flow-combo">Supersérie / combinação · '+esc(e.combo)+' · '+
      (d.exercises.slice(0,i+1).filter(x=>x.combo===e.combo).length)+'/'+d.exercises.filter(x=>x.combo===e.combo).length+'</div>':'')+
    (e.sets.length?ledger:'')+lifecycleControls(d,e,i)+'<div class="grid two flow-series-actions">'+btn('+ Série','flowAddSet','',i)+
    (e.sets.length?btn('Replicar séries','flowRepeat','',i):'')+'</div>'+
    flowHistory(e,previous,references)+
    '<details class="flow-secondary"><summary>Mais opções do exercício</summary>'+(compact?equipment:'')+
    (replace?btn('Substituir exercício','flowReplace','full',target):'')+
    (e.catalogId?btn(favorites().includes(e.catalogId)?'★ Favorito':'☆ Favoritar','toggleFavorite','full',e.catalogId):'')+
    btn('Editar combinação','flowCombo','full',target)+
    (quickPending?'<p class="muted">Há uma série avulsa para revisar.</p>':'')+
    btn('Registro avulso','flowClassicExercise','full',i)+visualContext(d,e,i)+'</details></article>';
}
function openFlowDialog(title,body,trigger){
  const dialog=document.createElement('dialog'),scroll=window.scrollY;
  dialog.className='flow-dialog';
  dialog.setAttribute('aria-labelledby','flowDialogTitle');
  dialog.innerHTML='<div class="flow-dialog-body"><div class="flow-dialog-head"><h3 id="flowDialogTitle">'+esc(title)+
    '</h3><button type="button" data-close-dialog aria-label="Fechar" autofocus>×</button></div>'+body+'</div>';
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-close-dialog]')||event.target===dialog)dialog.close();
  });
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
    window.scrollTo(0,scroll);
  },{once:true});
  $('#screen').append(dialog);
  dialog.showModal();
}
function flowEditDialog(type,e,target,trigger){
  const apparatus=exerciseApparatus(e);
  let title,body,secondary='';
  if(type==='flowRestEdit'){
    const seconds=restSeconds(e);
    title='Intervalo entre séries';
    body='<p class="muted">Aplica-se às próximas séries de '+esc(e.name)+' neste treino.</p>'+
      '<div class="grid two"><label>Minutos<input name="minutes" type="number" inputmode="numeric" min="0" max="60" required value="'+
      Math.floor(seconds/60)+'"></label><label>Segundos<input name="seconds" type="number" inputmode="numeric" min="0" max="59" required value="'+
      seconds%60+'"></label></div>';
    secondary='<button type="submit" value="off" formnovalidate>Desligar intervalo</button>';
  }else if(type==='flowEquipment'){
    if(!apparatus)throw Error('Aparelho indisponível.');
    title='Regulagem do aparelho';
    body='<p class="muted">Salvar altera o cadastro permanente deste aparelho em Minha academia.</p>'+
      Object.entries(equipmentLabels).map(([key,label])=>'<label>'+label+'<input name="'+key+'" value="'+
        esc((key==='number'?apparatus.number:apparatus.settings?.[key])||'')+'"></label>').join('');
  }else{
    title='Combinação';
    body='<label>Identificação da combinação neste treino<input name="combo" maxlength="80" value="'+esc(e.combo||'')+'"></label>';
  }
  openFlowDialog(title,'<form data-flow-edit="'+type+'" data-target="'+esc(target)+'">'+body+
    '<p class="flow-edit-error danger" role="alert" hidden></p><button class="primary" type="submit">Salvar</button>'+secondary+'</form>',trigger);
}
function transferFlowDetails(old,next){
  const before=old.querySelectorAll('details'),after=next.querySelectorAll('details');
  if(before.length===after.length)before.forEach((details,i)=>{after[i].open=details.open});
}
function refreshFlow(index,focusSelector){
  const scroll=window.scrollY,d=B.draft;
  if(index!=null){
    const card=$('#flow-ex-'+index),template=document.createElement('template');
    template.innerHTML=flowExercise(d,d.exercises[index],index);
    const revised=template.content.firstElementChild;
    transferFlowDetails(card,revised);
    const dictate=revised.querySelector('#dictate-'+index),previous=card.querySelector('#dictate-'+index);
    if(dictate&&previous)dictate.value=previous.value;
    revised.querySelector('.flow-figure-slot').replaceWith(card.querySelector('.flow-figure-slot'));
    card.replaceWith(revised);
  }
  const navigation=$('#flowNavigation'),dock=$('#flowDock');
  if(navigation)navigation.outerHTML=flowNavigation(d);
  if(dock)dock.outerHTML=flowDock(d);
  timerTick();
  if(focusSelector)$(focusSelector)?.focus({preventScroll:true});
  window.scrollTo(0,scroll);
}
async function jumpFlow(index){
  if(!B.draft?.exercises[index])return;
  await edit(b=>selectActive(b,index));
  view.active=index;
  const focus=document.activeElement?.id==='flowJump'?'#flowJump':null;
  if(workoutFocus()){render();scrollFocusedWorkout(true)}
  else{
    refreshFlow(null,focus);
    $('#flow-ex-'+index)?.scrollIntoView({block:'start'});
  }
}
function flowRows(){const q=normalizeExercise(view.routineQuery||''),group=view.flowGroup||'Todos',type=view.flowType||'Todos',favoriteOnly=view.flowFavorites===true;const {local,master}=inlineExerciseRows(B.catalog,null,group,q);const choices=(view.flowSelected||[]),eligible=c=>type==='Todos'||normalizeExercise(c.type||c.equipment)===normalizeExercise(type),chosen=id=>choices.includes(id),existing=new Set((view.pickerMode==='flowRoutine'?view.routineEdit?.exercises:B.draft?.exercises||[]).map(e=>e.catalogId));const row=(c,kind)=>{const key=kind+':'+c.id;return exerciseChoice(kind==='master'?c.id:pickerFigureId(c),'<button class="listbtn flow-choice '+(chosen(key)?'active':'')+'" data-action="flowToggle" data-arg="'+esc(key)+'" aria-pressed="'+chosen(key)+'"><div>'+esc(kind==='master'?repLocalizedName(c):c.name)+'<small>'+esc(c.group+' · '+(c.number?'Aparelho '+c.number+' · ':'')+(c.type||c.equipment||''))+'</small></div><span aria-hidden="true">'+(chosen(key)?'✓':'＋')+'</span></button>',kind==='local'?c:null)};return local.filter(c=>!existing.has(c.id)&&eligible(c)&&(!favoriteOnly||favorites().includes(c.id))).sort((x,y)=>Number(favorites().includes(y.id))-Number(favorites().includes(x.id))||recentRank(y.id)-recentRank(x.id)).map(c=>row(c,'local')).join('')+(!favoriteOnly?master.filter(eligible).slice(0,view.routineLimit||20).map(c=>row(c,'master')).join(''):'')+(!favoriteOnly&&master.filter(eligible).length>(view.routineLimit||20)?btn('Mostrar mais','routineMore','full'):'')}
function flowPickerPage(){const types=[...new Set([...B.catalog.map(c=>c.type),...MASTER_EXERCISES.map(c=>c.equipment)].filter(Boolean))].sort();return '<h2>Adicionar exercícios</h2>'+field('Buscar exercício ou aparelho','routineQuery',view.routineQuery||'')+'<div class="grid two"><label>Grupo<select id="flowGroup">'+opt(['Todos',...C.groups],view.flowGroup||'Todos')+'</select></label><label>Equipamento<select id="flowType">'+opt(['Todos',...types],view.flowType||'Todos')+'</select></label></div>'+btn(view.flowFavorites?'★ Favoritos ativos':'☆ Apenas favoritos','flowFavoriteFilter','full')+'<div id="routinePickerRows">'+flowRows()+'</div><div class="flow-finish"><button class="primary full" data-action="flowApply" '+(view.flowSelected.length?'':'disabled')+'>'+flowSelectionText()+'</button></div>'}
function flowSelectionText(){
  const count=view.flowSelected.length;
  return count?'Adicionar '+count+' '+(count===1?'exercício':'exercícios'):'Selecione exercícios';
}
function openFlowPicker(mode){preserveRoutineName();view.pickerMode=mode;view.routineQuery='';view.routineLimit=20;view.flowGroup='Todos';view.flowType='Todos';view.flowFavorites=false;view.flowSelected=[];nav('Selecionar exercício')}
function flowPartial(d){const pending=d.exercises.some((e,i)=>{const q=quickByExercise(d,i);return String(q.load??'').trim()||String(q.reps??'').trim()||q.warmup});if(pending)throw Error('Revise os campos avulsos pendentes antes de finalizar.');const n=d.exercises.flatMap(e=>e.sets).filter(t=>t.done===true).length;if(!n)throw Error('Confirme pelo menos uma série realizada.');return {n,omitted:d.exercises.flatMap(e=>e.sets).filter(t=>t.done!==true).length,empty:d.exercises.filter(e=>!e.sets.some(t=>t.done===true)).length}}
function repeatPlanned(t,count){const copy=C.clone(t);delete copy.seriesId;delete copy.confirmedAt;delete copy.confirmationId;copy.done=false;return Array.from({length:count},()=>C.clone(copy))}
function routineVersionFromSession(b,s){const r=routines(b).find(r=>r.id===s.routineId&&!r.archived);if(!r||r.version!==s.routineVersion)throw Error('A ficha foi alterada. Abra a edição manualmente.');const {versions,...snapshot}=r;r.versions=[...versions,C.clone(snapshot)];r.exercises=planFromSession(s);r.version++;r.updatedAt=new Date().toISOString();audit(b,'Ficha revisada',{id:r.id,version:r.version-1},{id:r.id,version:r.version},'Atualização explícita a partir do treino')}
function completedFlowCard(){const s=B.sessions.find(x=>x.id===view.justSaved);if(!s)return '';const r=routines().find(r=>r.id===s.routineId&&!r.archived&&r.version===s.routineVersion);return card('<h3>Treino salvo</h3>'+watchCard(s,'final')+'<div class="flow-completion-summary">'+companionSummary(s)+'</div>'+btn('Salvar como nova ficha','saveAsRoutine','full',s.id)+(r?btn('Atualizar ficha original','flowUpdateRoutine','full',s.id):'')+btn('Fechar','flowDismiss','full'))}
function classicTraining(){const d=B.draft;if(!d||!d.exercises.length||view.advanced)return legacyTraining();if(!d.exercises[view.active])view.active=resumeIndex(d);const e=d.exercises[view.active],q=quickState(d,e),prev=quickReference(B.sessions,e,d),last=e.sets.slice().reverse().find(t=>t.done===true),editable=B.sessions.some(s=>s.id===d.id)||!L.outcomes.includes(L.status(d,e));return `<section class="quick-training v10-training"><div class="v10-session-top"><div><small class="v10-kicker">TREINO EM ANDAMENTO</small><h2>Executar treino</h2></div>${btn('Organizar treino','advanced')}</div>${watchCard(d,'active')}${btn('Todos os exercícios','continuousMode','full')}${progressPanel(d,e)}<div class="v10-exercise-title"><small class="v10-kicker">EXERCÍCIO ${view.active+1} DE ${d.exercises.length}</small><h2>${esc(e.name)}</h2><p class="accent">${esc(e.group)} · ${doneCount(e)} séries realizadas</p></div><div class="v10-exercise-list"><small>Exercícios do treino</small><div class="chips">${d.exercises.map((x,i)=>btn((i+1)+'. '+x.name,'active',i===view.active?'active':'',i)).join('')}</div></div>${equipmentInfo(e)}<div class="row">${e.catalogId?btn(favorites().includes(e.catalogId)?'★ Favorito':'☆ Favoritar','toggleFavorite','',e.catalogId):''}${!e.sets.some(t=>t.done!==false)&&!String(q.load||'').trim()&&!String(q.reps||'').trim()&&!q.warmup?btn('Substituir exercício','replaceExercise'):''}</div>${d.routineName?'<p class="muted">'+esc(d.routineName)+' · v'+d.routineVersion+' · séries planejadas não são realizadas até confirmação</p>':''}${prev?'<details class="historical-reference"><summary>Histórico · '+fmt(prev.date)+'</summary><p>'+prev.sets.map(t=>esc(referenceText(t))).join(' · ')+'</p><small>Referência histórica, não prescrição.</small></details>':'<p class="muted">Sem referência anterior.</p>'}${editable?seriesRows(e,prev):''}${lifecycleControls(d,e,view.active)}${editable?card(`<b>Registrar nova série</b><small>Anterior: ${esc(referenceText(prev?.sets[e.sets.length]))}</small><div class="grid two"><div><label for="quickLoad">Carga</label><input id="quickLoad" data-quick="load" inputmode="decimal" value="${esc(q.load)}"></div><div><label for="quickReps">Repetições</label><input id="quickReps" data-quick="reps" inputmode="numeric" value="${esc(q.reps)}"></div></div><label for="quickUnit">Unidade</label><select id="quickUnit" data-quick="unit">${opt(C.units,q.unit)}</select><label class="check"><input type="checkbox" data-quick="warmup" ${q.warmup?'checked':''}> Aquecimento</label>${btn('Registrar série','quickSave','primary full quick-register')}${last?btn('Copiar última série registrada','quickCopy','full'):''}${btn('+ Série planejada','addSet','full')}<small>Somente séries confirmadas entram no treino concluído.</small>`):''}<div class="quick-bottom grid two">${view.active>0?btn('Anterior','previousExercise'):btn('Pausar','pause')}${btn(view.active<d.exercises.length-1?'Próximo exercício':'Revisar treino','nextExercise','primary')}</div>${view.active>0?btn('Pausar','pause','full'):''}${view.active<d.exercises.length-1?btn('Revisar e concluir','review','full'):''}${!B.sessions.some(s=>s.id===d.id)&&d.exercises.some(ex=>['partial','skipped'].includes(L.status(d,ex)))?btn('Concluir treino com séries registradas','flowFinish','full'):''}${discardButton()}</section>`}

const MASTER_EXERCISES=[{"id":"EX-0001","name":"Supino reto com barra","group":"Peito","equipment":"Barra","aliases":["bench press"]},{"id":"EX-0002","name":"Supino inclinado com barra","group":"Peito","equipment":"Barra","aliases":["incline barbell press"]},{"id":"EX-0003","name":"Supino declinado com barra","group":"Peito","equipment":"Barra","aliases":["decline bench press"]},{"id":"EX-0004","name":"Supino com pegada fechada","group":"Peito","equipment":"Barra","aliases":["close grip bench press"]},{"id":"EX-0005","name":"Supino reto com halteres","group":"Peito","equipment":"Halteres","aliases":["dumbbell bench press"]},{"id":"EX-0006","name":"Supino inclinado com halteres","group":"Peito","equipment":"Halteres","aliases":["incline dumbbell press"]},{"id":"EX-0007","name":"Supino declinado com halteres","group":"Peito","equipment":"Halteres","aliases":["decline dumbbell press"]},{"id":"EX-0008","name":"Crucifixo reto com halteres","group":"Peito","equipment":"Halteres","aliases":["dumbbell fly"]},{"id":"EX-0009","name":"Crucifixo inclinado com halteres","group":"Peito","equipment":"Halteres","aliases":["incline fly"]},{"id":"EX-0010","name":"Crucifixo declinado com halteres","group":"Peito","equipment":"Halteres","aliases":["decline fly"]},{"id":"EX-0011","name":"Supino no chão com halteres","group":"Peito","equipment":"Halteres","aliases":["floor press"]},{"id":"EX-0012","name":"Supino com pegada neutra","group":"Peito","equipment":"Halteres","aliases":["neutral grip dumbbell press"]},{"id":"EX-0013","name":"Supino horizontal na máquina","group":"Peito","equipment":"Máquina","aliases":["chest press"]},{"id":"EX-0014","name":"Supino inclinado na máquina","group":"Peito","equipment":"Máquina","aliases":["incline chest press"]},{"id":"EX-0015","name":"Supino declinado na máquina","group":"Peito","equipment":"Máquina","aliases":["decline chest press"]},{"id":"EX-0016","name":"Crucifixo na máquina","group":"Peito","equipment":"Máquina","aliases":["peck deck","pec deck"]},{"id":"EX-0017","name":"Supino articulado horizontal","group":"Peito","equipment":"Máquina","aliases":["lever chest press"]},{"id":"EX-0018","name":"Supino articulado inclinado","group":"Peito","equipment":"Máquina","aliases":["lever incline press"]},{"id":"EX-0019","name":"Supino reto no Smith","group":"Peito","equipment":"Smith","aliases":["smith bench press"]},{"id":"EX-0020","name":"Supino inclinado no Smith","group":"Peito","equipment":"Smith","aliases":["smith incline press"]},{"id":"EX-0021","name":"Supino declinado no Smith","group":"Peito","equipment":"Smith","aliases":["smith decline press"]},{"id":"EX-0022","name":"Crucifixo na polia alta","group":"Peito","equipment":"Polia","aliases":["high cable fly"]},{"id":"EX-0023","name":"Crucifixo na polia baixa","group":"Peito","equipment":"Polia","aliases":["low cable fly"]},{"id":"EX-0024","name":"Crucifixo na polia média","group":"Peito","equipment":"Polia","aliases":["cable crossover"]},{"id":"EX-0025","name":"Supino em pé na polia","group":"Peito","equipment":"Polia","aliases":["cable chest press"]},{"id":"EX-0026","name":"Crucifixo unilateral na polia","group":"Peito","equipment":"Polia","aliases":["single arm cable fly"]},{"id":"EX-0027","name":"Flexão de braços","group":"Peito","equipment":"Peso corporal","aliases":["push up"]},{"id":"EX-0028","name":"Flexão inclinada","group":"Peito","equipment":"Peso corporal","aliases":["incline push up"]},{"id":"EX-0029","name":"Flexão declinada","group":"Peito","equipment":"Peso corporal","aliases":["decline push up"]},{"id":"EX-0030","name":"Flexão com mãos afastadas","group":"Peito","equipment":"Peso corporal","aliases":["wide push up"]},{"id":"EX-0031","name":"Mergulho com inclinação do tronco","group":"Peito","equipment":"Peso corporal","aliases":["chest dip"]},{"id":"EX-0032","name":"Remada curvada pronada","group":"Costas","equipment":"Barra","aliases":["barbell bent over row"]},{"id":"EX-0033","name":"Remada curvada supinada","group":"Costas","equipment":"Barra","aliases":["reverse grip row"]},{"id":"EX-0034","name":"Remada Pendlay","group":"Costas","equipment":"Barra","aliases":["pendlay row"]},{"id":"EX-0035","name":"Remada cavalinho com barra","group":"Costas","equipment":"Barra","aliases":["t bar row"]},{"id":"EX-0036","name":"Remada Meadows","group":"Costas","equipment":"Barra","aliases":["meadows row"]},{"id":"EX-0037","name":"Remada unilateral com barra","group":"Costas","equipment":"Barra","aliases":["single arm landmine row"]},{"id":"EX-0038","name":"Remada unilateral com halter","group":"Costas","equipment":"Halteres","aliases":["dumbbell row","serrote"]},{"id":"EX-0039","name":"Remada curvada com halteres","group":"Costas","equipment":"Halteres","aliases":["dumbbell bent over row"]},{"id":"EX-0040","name":"Remada apoiada em banco inclinado","group":"Costas","equipment":"Halteres","aliases":["chest supported dumbbell row"]},{"id":"EX-0041","name":"Remada renegada","group":"Costas","equipment":"Halteres","aliases":["renegade row"]},{"id":"EX-0042","name":"Pullover com halter","group":"Costas","equipment":"Halteres","aliases":["dumbbell pullover"]},{"id":"EX-0043","name":"Puxada alta pronada","group":"Costas","equipment":"Polia","aliases":["lat pulldown"]},{"id":"EX-0044","name":"Puxada alta supinada","group":"Costas","equipment":"Polia","aliases":["reverse grip pulldown"]},{"id":"EX-0045","name":"Puxada alta neutra","group":"Costas","equipment":"Polia","aliases":["neutral grip pulldown"]},{"id":"EX-0046","name":"Puxada alta unilateral","group":"Costas","equipment":"Polia","aliases":["single arm pulldown"]},{"id":"EX-0047","name":"Remada baixa com triângulo","group":"Costas","equipment":"Polia","aliases":["seated cable row"]},{"id":"EX-0048","name":"Remada baixa com barra reta","group":"Costas","equipment":"Polia","aliases":["wide seated row"]},{"id":"EX-0049","name":"Remada baixa unilateral","group":"Costas","equipment":"Polia","aliases":["single arm cable row"]},{"id":"EX-0050","name":"Remada alta na polia para costas","group":"Costas","equipment":"Polia","aliases":["high cable row"]},{"id":"EX-0051","name":"Pulldown de braços estendidos","group":"Costas","equipment":"Polia","aliases":["straight arm pulldown","pull down"]},{"id":"EX-0052","name":"Pullover na polia com corda","group":"Costas","equipment":"Polia","aliases":["rope pullover"]},{"id":"EX-0053","name":"Remada em pé na polia","group":"Costas","equipment":"Polia","aliases":["standing cable row"]},{"id":"EX-0054","name":"Puxada ajoelhada unilateral","group":"Costas","equipment":"Polia","aliases":["kneeling cable pulldown"]},{"id":"EX-0055","name":"Remada articulada horizontal","group":"Costas","equipment":"Máquina","aliases":["lever row"]},{"id":"EX-0056","name":"Remada alta articulada","group":"Costas","equipment":"Máquina","aliases":["high row"]},{"id":"EX-0057","name":"Remada baixa articulada","group":"Costas","equipment":"Máquina","aliases":["low row"]},{"id":"EX-0058","name":"Puxada vertical articulada","group":"Costas","equipment":"Máquina","aliases":["lever pulldown"]},{"id":"EX-0059","name":"Remada com apoio peitoral","group":"Costas","equipment":"Máquina","aliases":["chest supported machine row"]},{"id":"EX-0060","name":"Pullover na máquina","group":"Costas","equipment":"Máquina","aliases":["machine pullover"]},{"id":"EX-0061","name":"Remada unilateral articulada","group":"Costas","equipment":"Máquina","aliases":["iso lateral row"]},{"id":"EX-0062","name":"Puxada assistida na máquina","group":"Costas","equipment":"Máquina","aliases":["assisted pull up"]},{"id":"EX-0063","name":"Barra fixa pronada","group":"Costas","equipment":"Peso corporal","aliases":["pull up"]},{"id":"EX-0064","name":"Barra fixa supinada","group":"Costas","equipment":"Peso corporal","aliases":["chin up"]},{"id":"EX-0065","name":"Barra fixa neutra","group":"Costas","equipment":"Peso corporal","aliases":["neutral grip pull up"]},{"id":"EX-0066","name":"Remada invertida","group":"Costas","equipment":"Peso corporal","aliases":["inverted row"]},{"id":"EX-0067","name":"Remada invertida com pés elevados","group":"Costas","equipment":"Peso corporal","aliases":["elevated inverted row"]},{"id":"EX-0068","name":"Retração escapular suspensa","group":"Costas","equipment":"Peso corporal","aliases":["scapular pull up"]},{"id":"EX-0069","name":"Remada curvada no Smith","group":"Costas","equipment":"Smith","aliases":["smith row"]},{"id":"EX-0070","name":"Remada invertida no Smith","group":"Costas","equipment":"Smith","aliases":["smith inverted row"]},{"id":"EX-0071","name":"Desenvolvimento militar","group":"Ombros","equipment":"Barra","aliases":["military press"]},{"id":"EX-0072","name":"Desenvolvimento sentado com barra","group":"Ombros","equipment":"Barra","aliases":["seated barbell press"]},{"id":"EX-0073","name":"Push press","group":"Ombros","equipment":"Barra","aliases":["push press"]},{"id":"EX-0074","name":"Remada vertical com barra","group":"Ombros","equipment":"Barra","aliases":["upright row"]},{"id":"EX-0075","name":"Encolhimento com barra","group":"Ombros","equipment":"Barra","aliases":["barbell shrug"]},{"id":"EX-0076","name":"Elevação frontal com barra","group":"Ombros","equipment":"Barra","aliases":["barbell front raise"]},{"id":"EX-0077","name":"Desenvolvimento sentado com halteres","group":"Ombros","equipment":"Halteres","aliases":["seated dumbbell press"]},{"id":"EX-0078","name":"Desenvolvimento em pé com halteres","group":"Ombros","equipment":"Halteres","aliases":["standing dumbbell press"]},{"id":"EX-0079","name":"Desenvolvimento Arnold","group":"Ombros","equipment":"Halteres","aliases":["arnold press"]},{"id":"EX-0080","name":"Elevação lateral com halteres","group":"Ombros","equipment":"Halteres","aliases":["lateral raise"]},{"id":"EX-0081","name":"Elevação lateral sentado","group":"Ombros","equipment":"Halteres","aliases":["seated lateral raise"]},{"id":"EX-0082","name":"Elevação lateral unilateral","group":"Ombros","equipment":"Halteres","aliases":["single arm lateral raise"]},{"id":"EX-0083","name":"Elevação frontal com halteres","group":"Ombros","equipment":"Halteres","aliases":["front raise"]},{"id":"EX-0084","name":"Crucifixo inverso curvado","group":"Ombros","equipment":"Halteres","aliases":["reverse dumbbell fly"]},{"id":"EX-0085","name":"Crucifixo inverso apoiado","group":"Ombros","equipment":"Halteres","aliases":["chest supported reverse fly"]},{"id":"EX-0086","name":"Encolhimento com halteres","group":"Ombros","equipment":"Halteres","aliases":["dumbbell shrug"]},{"id":"EX-0087","name":"Elevação lateral em banco inclinado","group":"Ombros","equipment":"Halteres","aliases":["incline lateral raise"]},{"id":"EX-0088","name":"Desenvolvimento unilateral com halter","group":"Ombros","equipment":"Halteres","aliases":["single arm shoulder press"]},{"id":"EX-0089","name":"Elevação lateral na polia baixa","group":"Ombros","equipment":"Polia","aliases":["cable lateral raise"]},{"id":"EX-0090","name":"Elevação lateral atrás do corpo","group":"Ombros","equipment":"Polia","aliases":["behind body cable lateral raise"]},{"id":"EX-0091","name":"Elevação frontal na polia","group":"Ombros","equipment":"Polia","aliases":["cable front raise"]},{"id":"EX-0092","name":"Crucifixo inverso na polia","group":"Ombros","equipment":"Polia","aliases":["reverse cable fly"]},{"id":"EX-0093","name":"Face pull","group":"Ombros","equipment":"Polia","aliases":["face pull"]},{"id":"EX-0094","name":"Remada vertical na polia","group":"Ombros","equipment":"Polia","aliases":["cable upright row"]},{"id":"EX-0095","name":"Encolhimento na polia","group":"Ombros","equipment":"Polia","aliases":["cable shrug"]},{"id":"EX-0096","name":"Desenvolvimento unilateral na polia","group":"Ombros","equipment":"Polia","aliases":["cable shoulder press"]},{"id":"EX-0097","name":"Desenvolvimento na máquina","group":"Ombros","equipment":"Máquina","aliases":["machine shoulder press"]},{"id":"EX-0098","name":"Desenvolvimento articulado","group":"Ombros","equipment":"Máquina","aliases":["lever shoulder press"]},{"id":"EX-0099","name":"Elevação lateral na máquina","group":"Ombros","equipment":"Máquina","aliases":["machine lateral raise"]},{"id":"EX-0100","name":"Crucifixo inverso na máquina","group":"Ombros","equipment":"Máquina","aliases":["reverse pec deck"]},{"id":"EX-0101","name":"Encolhimento na máquina","group":"Ombros","equipment":"Máquina","aliases":["machine shrug"]},{"id":"EX-0102","name":"Desenvolvimento sentado no Smith","group":"Ombros","equipment":"Smith","aliases":["smith shoulder press"]},{"id":"EX-0103","name":"Encolhimento no Smith","group":"Ombros","equipment":"Smith","aliases":["smith shrug"]},{"id":"EX-0104","name":"Flexão pike","group":"Ombros","equipment":"Peso corporal","aliases":["pike push up"]},{"id":"EX-0105","name":"Flexão em parada de mãos","group":"Ombros","equipment":"Peso corporal","aliases":["handstand push up"]},{"id":"EX-0106","name":"Flexão escapular","group":"Ombros","equipment":"Peso corporal","aliases":["scapular push up"]},{"id":"EX-0107","name":"Rosca direta com barra reta","group":"Bíceps","equipment":"Barra","aliases":["barbell curl"]},{"id":"EX-0108","name":"Rosca direta com barra W","group":"Bíceps","equipment":"Barra","aliases":["ez bar curl"]},{"id":"EX-0109","name":"Rosca inversa com barra","group":"Bíceps","equipment":"Barra","aliases":["reverse barbell curl"]},{"id":"EX-0110","name":"Rosca drag com barra","group":"Bíceps","equipment":"Barra","aliases":["drag curl"]},{"id":"EX-0111","name":"Rosca Scott com barra W","group":"Bíceps","equipment":"Barra","aliases":["ez preacher curl"]},{"id":"EX-0112","name":"Rosca aranha com barra","group":"Bíceps","equipment":"Barra","aliases":["spider curl"]},{"id":"EX-0113","name":"Rosca alternada","group":"Bíceps","equipment":"Halteres","aliases":["alternating dumbbell curl"]},{"id":"EX-0114","name":"Rosca simultânea com halteres","group":"Bíceps","equipment":"Halteres","aliases":["dumbbell curl"]},{"id":"EX-0115","name":"Rosca martelo","group":"Bíceps","equipment":"Halteres","aliases":["hammer curl"]},{"id":"EX-0116","name":"Rosca martelo cruzada","group":"Bíceps","equipment":"Halteres","aliases":["cross body hammer curl"]},{"id":"EX-0117","name":"Rosca no banco inclinado","group":"Bíceps","equipment":"Halteres","aliases":["incline dumbbell curl"]},{"id":"EX-0118","name":"Rosca concentrada","group":"Bíceps","equipment":"Halteres","aliases":["concentration curl"]},{"id":"EX-0119","name":"Rosca Scott unilateral","group":"Bíceps","equipment":"Halteres","aliases":["single arm preacher curl"]},{"id":"EX-0120","name":"Rosca Zottman","group":"Bíceps","equipment":"Halteres","aliases":["zottman curl"]},{"id":"EX-0121","name":"Rosca aranha com halteres","group":"Bíceps","equipment":"Halteres","aliases":["dumbbell spider curl"]},{"id":"EX-0122","name":"Rosca inversa com halteres","group":"Bíceps","equipment":"Halteres","aliases":["reverse dumbbell curl"]},{"id":"EX-0123","name":"Rosca direta na polia","group":"Bíceps","equipment":"Polia","aliases":["cable curl"]},{"id":"EX-0124","name":"Rosca martelo com corda","group":"Bíceps","equipment":"Polia","aliases":["rope hammer curl"]},{"id":"EX-0125","name":"Rosca unilateral na polia","group":"Bíceps","equipment":"Polia","aliases":["single arm cable curl"]},{"id":"EX-0126","name":"Rosca Bayesian","group":"Bíceps","equipment":"Polia","aliases":["bayesian curl"]},{"id":"EX-0127","name":"Rosca na polia alta","group":"Bíceps","equipment":"Polia","aliases":["high cable curl"]},{"id":"EX-0128","name":"Rosca Scott na polia","group":"Bíceps","equipment":"Polia","aliases":["cable preacher curl"]},{"id":"EX-0129","name":"Rosca inversa na polia","group":"Bíceps","equipment":"Polia","aliases":["reverse cable curl"]},{"id":"EX-0130","name":"Rosca Scott na máquina","group":"Bíceps","equipment":"Máquina","aliases":["machine preacher curl"]},{"id":"EX-0131","name":"Rosca bíceps na máquina","group":"Bíceps","equipment":"Máquina","aliases":["machine biceps curl"]},{"id":"EX-0132","name":"Tríceps testa com barra W","group":"Tríceps","equipment":"Barra","aliases":["ez skull crusher"]},{"id":"EX-0133","name":"Tríceps testa com barra reta","group":"Tríceps","equipment":"Barra","aliases":["barbell skull crusher"]},{"id":"EX-0134","name":"Tríceps francês com barra","group":"Tríceps","equipment":"Barra","aliases":["barbell overhead extension"]},{"id":"EX-0135","name":"Supino fechado para tríceps","group":"Tríceps","equipment":"Barra","aliases":["triceps close grip press"]},{"id":"EX-0136","name":"Tríceps testa com halteres","group":"Tríceps","equipment":"Halteres","aliases":["dumbbell skull crusher"]},{"id":"EX-0137","name":"Tríceps francês bilateral","group":"Tríceps","equipment":"Halteres","aliases":["two arm dumbbell extension"]},{"id":"EX-0138","name":"Tríceps francês unilateral","group":"Tríceps","equipment":"Halteres","aliases":["single arm overhead extension"]},{"id":"EX-0139","name":"Tríceps coice","group":"Tríceps","equipment":"Halteres","aliases":["dumbbell kickback"]},{"id":"EX-0140","name":"Extensão de tríceps deitado unilateral","group":"Tríceps","equipment":"Halteres","aliases":["single arm lying extension"]},{"id":"EX-0141","name":"Tríceps testa inclinado","group":"Tríceps","equipment":"Halteres","aliases":["incline dumbbell extension"]},{"id":"EX-0142","name":"Tríceps corda","group":"Tríceps","equipment":"Polia","aliases":["rope pushdown"]},{"id":"EX-0143","name":"Tríceps barra reta","group":"Tríceps","equipment":"Polia","aliases":["straight bar pushdown"]},{"id":"EX-0144","name":"Tríceps barra V","group":"Tríceps","equipment":"Polia","aliases":["v bar pushdown"]},{"id":"EX-0145","name":"Tríceps unilateral na polia","group":"Tríceps","equipment":"Polia","aliases":["single arm pushdown"]},{"id":"EX-0146","name":"Tríceps francês na polia com corda","group":"Tríceps","equipment":"Polia","aliases":["overhead rope extension"]},{"id":"EX-0147","name":"Tríceps francês unilateral na polia","group":"Tríceps","equipment":"Polia","aliases":["single arm cable overhead extension"]},{"id":"EX-0148","name":"Tríceps supinado na polia","group":"Tríceps","equipment":"Polia","aliases":["reverse grip pushdown"]},{"id":"EX-0149","name":"Tríceps coice na polia","group":"Tríceps","equipment":"Polia","aliases":["cable kickback"]},{"id":"EX-0150","name":"Tríceps testa na polia","group":"Tríceps","equipment":"Polia","aliases":["cable skull crusher"]},{"id":"EX-0151","name":"Extensão de tríceps na máquina","group":"Tríceps","equipment":"Máquina","aliases":["machine triceps extension"]},{"id":"EX-0152","name":"Mergulho na máquina","group":"Tríceps","equipment":"Máquina","aliases":["seated dip"]},{"id":"EX-0153","name":"Mergulho assistido","group":"Tríceps","equipment":"Máquina","aliases":["assisted dip"]},{"id":"EX-0154","name":"Mergulho nas paralelas","group":"Tríceps","equipment":"Peso corporal","aliases":["parallel bar dip"]},{"id":"EX-0155","name":"Flexão diamante","group":"Tríceps","equipment":"Peso corporal","aliases":["diamond push up"]},{"id":"EX-0156","name":"Mergulho no banco","group":"Tríceps","equipment":"Peso corporal","aliases":["bench dip"]},{"id":"EX-0157","name":"Extensão de tríceps com peso corporal","group":"Tríceps","equipment":"Peso corporal","aliases":["bodyweight triceps extension"]},{"id":"EX-0158","name":"Agachamento livre","group":"Quadríceps","equipment":"Barra","aliases":["back squat"]},{"id":"EX-0159","name":"Agachamento frontal","group":"Quadríceps","equipment":"Barra","aliases":["front squat"]},{"id":"EX-0160","name":"Agachamento Zercher","group":"Quadríceps","equipment":"Barra","aliases":["zercher squat"]},{"id":"EX-0161","name":"Agachamento com pausa","group":"Quadríceps","equipment":"Barra","aliases":["pause squat"]},{"id":"EX-0162","name":"Agachamento com barra alta","group":"Quadríceps","equipment":"Barra","aliases":["high bar squat"]},{"id":"EX-0163","name":"Agachamento com barra baixa","group":"Quadríceps","equipment":"Barra","aliases":["low bar squat"]},{"id":"EX-0164","name":"Afundo com barra","group":"Quadríceps","equipment":"Barra","aliases":["barbell lunge"]},{"id":"EX-0165","name":"Agachamento búlgaro com barra","group":"Quadríceps","equipment":"Barra","aliases":["barbell split squat"]},{"id":"EX-0166","name":"Passada reversa com barra","group":"Quadríceps","equipment":"Barra","aliases":["barbell reverse lunge"]},{"id":"EX-0167","name":"Step up com barra","group":"Quadríceps","equipment":"Barra","aliases":["barbell step up"]},{"id":"EX-0168","name":"Agachamento goblet","group":"Quadríceps","equipment":"Halteres","aliases":["goblet squat"]},{"id":"EX-0169","name":"Agachamento com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["dumbbell squat"]},{"id":"EX-0170","name":"Afundo com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["dumbbell lunge"]},{"id":"EX-0171","name":"Agachamento búlgaro com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["dumbbell bulgarian split squat"]},{"id":"EX-0172","name":"Passada reversa com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["dumbbell reverse lunge"]},{"id":"EX-0173","name":"Passada caminhando com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["walking lunge"]},{"id":"EX-0174","name":"Step up com halteres","group":"Quadríceps","equipment":"Halteres","aliases":["dumbbell step up"]},{"id":"EX-0175","name":"Agachamento com calcanhares elevados","group":"Quadríceps","equipment":"Halteres","aliases":["heels elevated goblet squat"]},{"id":"EX-0176","name":"Cadeira extensora","group":"Quadríceps","equipment":"Máquina","aliases":["leg extension"]},{"id":"EX-0177","name":"Cadeira extensora unilateral","group":"Quadríceps","equipment":"Máquina","aliases":["single leg extension"]},{"id":"EX-0178","name":"Leg press 45 graus","group":"Quadríceps","equipment":"Máquina","aliases":["45 degree leg press"]},{"id":"EX-0179","name":"Leg press horizontal","group":"Quadríceps","equipment":"Máquina","aliases":["horizontal leg press"]},{"id":"EX-0180","name":"Leg press vertical","group":"Quadríceps","equipment":"Máquina","aliases":["vertical leg press"]},{"id":"EX-0181","name":"Leg press unilateral","group":"Quadríceps","equipment":"Máquina","aliases":["single leg press"]},{"id":"EX-0182","name":"Agachamento hack","group":"Quadríceps","equipment":"Máquina","aliases":["hack squat"]},{"id":"EX-0183","name":"Agachamento pendular","group":"Quadríceps","equipment":"Máquina","aliases":["pendulum squat"]},{"id":"EX-0184","name":"Agachamento belt squat","group":"Quadríceps","equipment":"Máquina","aliases":["belt squat"]},{"id":"EX-0185","name":"Agachamento V squat","group":"Quadríceps","equipment":"Máquina","aliases":["v squat"]},{"id":"EX-0186","name":"Leg press articulado","group":"Quadríceps","equipment":"Máquina","aliases":["lever leg press"]},{"id":"EX-0187","name":"Agachamento no Smith","group":"Quadríceps","equipment":"Smith","aliases":["smith squat"]},{"id":"EX-0188","name":"Agachamento frontal no Smith","group":"Quadríceps","equipment":"Smith","aliases":["smith front squat"]},{"id":"EX-0189","name":"Afundo no Smith","group":"Quadríceps","equipment":"Smith","aliases":["smith lunge"]},{"id":"EX-0190","name":"Agachamento búlgaro no Smith","group":"Quadríceps","equipment":"Smith","aliases":["smith split squat"]},{"id":"EX-0191","name":"Agachamento sem carga","group":"Quadríceps","equipment":"Peso corporal","aliases":["bodyweight squat"]},{"id":"EX-0192","name":"Agachamento unilateral","group":"Quadríceps","equipment":"Peso corporal","aliases":["pistol squat"]},{"id":"EX-0193","name":"Agachamento sissy","group":"Quadríceps","equipment":"Peso corporal","aliases":["sissy squat"]},{"id":"EX-0194","name":"Afundo sem carga","group":"Quadríceps","equipment":"Peso corporal","aliases":["bodyweight lunge"]},{"id":"EX-0195","name":"Agachamento isométrico na parede","group":"Quadríceps","equipment":"Peso corporal","aliases":["wall sit"]},{"id":"EX-0196","name":"Step up sem carga","group":"Quadríceps","equipment":"Peso corporal","aliases":["bodyweight step up"]},{"id":"EX-0197","name":"Agachamento búlgaro sem carga","group":"Quadríceps","equipment":"Peso corporal","aliases":["bodyweight split squat"]},{"id":"EX-0198","name":"Levantamento terra romeno","group":"Posteriores","equipment":"Barra","aliases":["romanian deadlift","rdl"]},{"id":"EX-0199","name":"Stiff com barra","group":"Posteriores","equipment":"Barra","aliases":["stiff leg deadlift"]},{"id":"EX-0200","name":"Good morning","group":"Posteriores","equipment":"Barra","aliases":["good morning"]},{"id":"EX-0201","name":"Terra romeno unilateral com barra","group":"Posteriores","equipment":"Barra","aliases":["single leg barbell rdl"]},{"id":"EX-0202","name":"Terra romeno com halteres","group":"Posteriores","equipment":"Halteres","aliases":["dumbbell rdl"]},{"id":"EX-0203","name":"Stiff com halteres","group":"Posteriores","equipment":"Halteres","aliases":["dumbbell stiff leg deadlift"]},{"id":"EX-0204","name":"Terra romeno unilateral com halter","group":"Posteriores","equipment":"Halteres","aliases":["single leg dumbbell rdl"]},{"id":"EX-0205","name":"Terra romeno com base alternada","group":"Posteriores","equipment":"Halteres","aliases":["b stance rdl"]},{"id":"EX-0206","name":"Mesa flexora","group":"Posteriores","equipment":"Máquina","aliases":["lying leg curl"]},{"id":"EX-0207","name":"Cadeira flexora","group":"Posteriores","equipment":"Máquina","aliases":["seated leg curl"]},{"id":"EX-0208","name":"Flexora em pé unilateral","group":"Posteriores","equipment":"Máquina","aliases":["standing leg curl"]},{"id":"EX-0209","name":"Mesa flexora unilateral","group":"Posteriores","equipment":"Máquina","aliases":["single leg lying curl"]},{"id":"EX-0210","name":"Cadeira flexora unilateral","group":"Posteriores","equipment":"Máquina","aliases":["single leg seated curl"]},{"id":"EX-0211","name":"Flexão nórdica assistida","group":"Posteriores","equipment":"Máquina","aliases":["assisted nordic curl"]},{"id":"EX-0212","name":"Glute ham raise","group":"Posteriores","equipment":"Máquina","aliases":["ghr"]},{"id":"EX-0213","name":"Stiff no Smith","group":"Posteriores","equipment":"Smith","aliases":["smith stiff leg deadlift"]},{"id":"EX-0214","name":"Terra romeno no Smith","group":"Posteriores","equipment":"Smith","aliases":["smith rdl"]},{"id":"EX-0215","name":"Flexão de joelho na polia","group":"Posteriores","equipment":"Polia","aliases":["cable leg curl"]},{"id":"EX-0216","name":"Terra romeno na polia","group":"Posteriores","equipment":"Polia","aliases":["cable rdl"]},{"id":"EX-0217","name":"Flexão de joelho deitado na polia","group":"Posteriores","equipment":"Polia","aliases":["lying cable leg curl"]},{"id":"EX-0218","name":"Flexão nórdica","group":"Posteriores","equipment":"Peso corporal","aliases":["nordic curl"]},{"id":"EX-0219","name":"Flexão de joelhos com bola","group":"Posteriores","equipment":"Peso corporal","aliases":["stability ball leg curl"]},{"id":"EX-0220","name":"Flexão de joelhos deslizante","group":"Posteriores","equipment":"Peso corporal","aliases":["slider leg curl"]},{"id":"EX-0221","name":"Ponte com caminhada dos calcanhares","group":"Posteriores","equipment":"Peso corporal","aliases":["hamstring walkout"]},{"id":"EX-0222","name":"Flexão deslizante unilateral","group":"Posteriores","equipment":"Peso corporal","aliases":["single leg slider curl"]},{"id":"EX-0223","name":"Elevação pélvica com barra","group":"Glúteos","equipment":"Barra","aliases":["barbell hip thrust"]},{"id":"EX-0224","name":"Ponte de glúteos com barra","group":"Glúteos","equipment":"Barra","aliases":["barbell glute bridge"]},{"id":"EX-0225","name":"Levantamento terra sumô","group":"Glúteos","equipment":"Barra","aliases":["sumo deadlift"]},{"id":"EX-0226","name":"Levantamento terra convencional","group":"Glúteos","equipment":"Barra","aliases":["conventional deadlift"]},{"id":"EX-0227","name":"Agachamento sumô com barra","group":"Glúteos","equipment":"Barra","aliases":["barbell sumo squat"]},{"id":"EX-0228","name":"Elevação pélvica com halter","group":"Glúteos","equipment":"Halteres","aliases":["dumbbell hip thrust"]},{"id":"EX-0229","name":"Ponte com halter","group":"Glúteos","equipment":"Halteres","aliases":["dumbbell glute bridge"]},{"id":"EX-0230","name":"Agachamento sumô com halter","group":"Glúteos","equipment":"Halteres","aliases":["dumbbell sumo squat"]},{"id":"EX-0231","name":"Afundo lateral com halteres","group":"Glúteos","equipment":"Halteres","aliases":["dumbbell lateral lunge"]},{"id":"EX-0232","name":"Step up lateral com halter","group":"Glúteos","equipment":"Halteres","aliases":["lateral dumbbell step up"]},{"id":"EX-0233","name":"Elevação pélvica na máquina","group":"Glúteos","equipment":"Máquina","aliases":["machine hip thrust"]},{"id":"EX-0234","name":"Cadeira abdutora","group":"Glúteos","equipment":"Máquina","aliases":["hip abduction machine"]},{"id":"EX-0235","name":"Abdução em pé na máquina","group":"Glúteos","equipment":"Máquina","aliases":["standing hip abduction"]},{"id":"EX-0236","name":"Extensão de quadril na máquina","group":"Glúteos","equipment":"Máquina","aliases":["glute kickback machine"]},{"id":"EX-0237","name":"Coice na máquina ajoelhado","group":"Glúteos","equipment":"Máquina","aliases":["kneeling glute machine"]},{"id":"EX-0238","name":"Extensão de quadril no banco 45 graus","group":"Glúteos","equipment":"Máquina","aliases":["45 degree hip extension"]},{"id":"EX-0239","name":"Coice na polia","group":"Glúteos","equipment":"Polia","aliases":["cable glute kickback"]},{"id":"EX-0240","name":"Abdução de quadril na polia","group":"Glúteos","equipment":"Polia","aliases":["cable hip abduction"]},{"id":"EX-0241","name":"Pull through","group":"Glúteos","equipment":"Polia","aliases":["cable pull through"]},{"id":"EX-0242","name":"Extensão de quadril unilateral na polia","group":"Glúteos","equipment":"Polia","aliases":["single leg cable hip extension"]},{"id":"EX-0243","name":"Elevação pélvica no Smith","group":"Glúteos","equipment":"Smith","aliases":["smith hip thrust"]},{"id":"EX-0244","name":"Ponte de glúteos no Smith","group":"Glúteos","equipment":"Smith","aliases":["smith glute bridge"]},{"id":"EX-0245","name":"Agachamento sumô no Smith","group":"Glúteos","equipment":"Smith","aliases":["smith sumo squat"]},{"id":"EX-0246","name":"Ponte de glúteos","group":"Glúteos","equipment":"Peso corporal","aliases":["glute bridge"]},{"id":"EX-0247","name":"Ponte unilateral","group":"Glúteos","equipment":"Peso corporal","aliases":["single leg glute bridge"]},{"id":"EX-0248","name":"Elevação pélvica unilateral","group":"Glúteos","equipment":"Peso corporal","aliases":["single leg hip thrust"]},{"id":"EX-0249","name":"Elevação pélvica sem carga","group":"Glúteos","equipment":"Peso corporal","aliases":["bodyweight hip thrust"]},{"id":"EX-0250","name":"Abdução de quadril deitado","group":"Glúteos","equipment":"Peso corporal","aliases":["side lying hip abduction"]},{"id":"EX-0251","name":"Concha","group":"Glúteos","equipment":"Peso corporal","aliases":["clamshell"]},{"id":"EX-0252","name":"Coice em quatro apoios","group":"Glúteos","equipment":"Peso corporal","aliases":["donkey kick"]},{"id":"EX-0253","name":"Abdução em quatro apoios","group":"Glúteos","equipment":"Peso corporal","aliases":["fire hydrant"]},{"id":"EX-0254","name":"Afundo lateral sem carga","group":"Glúteos","equipment":"Peso corporal","aliases":["lateral lunge"]},{"id":"EX-0255","name":"Abdução com miniband","group":"Glúteos","equipment":"Elástico","aliases":["band hip abduction"]},{"id":"EX-0256","name":"Caminhada lateral com miniband","group":"Glúteos","equipment":"Elástico","aliases":["lateral band walk"]},{"id":"EX-0257","name":"Ponte com miniband","group":"Glúteos","equipment":"Elástico","aliases":["band glute bridge"]},{"id":"EX-0258","name":"Panturrilha em pé na máquina","group":"Panturrilhas","equipment":"Máquina","aliases":["standing calf raise"]},{"id":"EX-0259","name":"Panturrilha sentado na máquina","group":"Panturrilhas","equipment":"Máquina","aliases":["seated calf raise"]},{"id":"EX-0260","name":"Panturrilha no leg press","group":"Panturrilhas","equipment":"Máquina","aliases":["leg press calf raise"]},{"id":"EX-0261","name":"Panturrilha no hack","group":"Panturrilhas","equipment":"Máquina","aliases":["hack calf raise"]},{"id":"EX-0262","name":"Panturrilha unilateral na máquina","group":"Panturrilhas","equipment":"Máquina","aliases":["single leg machine calf raise"]},{"id":"EX-0263","name":"Panturrilha em pé no Smith","group":"Panturrilhas","equipment":"Smith","aliases":["smith calf raise"]},{"id":"EX-0264","name":"Panturrilha unilateral no Smith","group":"Panturrilhas","equipment":"Smith","aliases":["single leg smith calf raise"]},{"id":"EX-0265","name":"Panturrilha em pé com halteres","group":"Panturrilhas","equipment":"Halteres","aliases":["dumbbell calf raise"]},{"id":"EX-0266","name":"Panturrilha unilateral com halter","group":"Panturrilhas","equipment":"Halteres","aliases":["single leg dumbbell calf raise"]},{"id":"EX-0267","name":"Panturrilha sentado com halteres","group":"Panturrilhas","equipment":"Halteres","aliases":["seated dumbbell calf raise"]},{"id":"EX-0268","name":"Panturrilha bilateral no degrau","group":"Panturrilhas","equipment":"Peso corporal","aliases":["bodyweight calf raise"]},{"id":"EX-0269","name":"Panturrilha unilateral no degrau","group":"Panturrilhas","equipment":"Peso corporal","aliases":["single leg calf raise"]},{"id":"EX-0270","name":"Elevação de calcanhar com joelho flexionado","group":"Panturrilhas","equipment":"Peso corporal","aliases":["bent knee calf raise"]},{"id":"EX-0271","name":"Abdominal crunch","group":"Abdômen","equipment":"Peso corporal","aliases":["crunch"]},{"id":"EX-0272","name":"Abdominal reverso","group":"Abdômen","equipment":"Peso corporal","aliases":["reverse crunch"]},{"id":"EX-0273","name":"Abdominal bicicleta","group":"Abdômen","equipment":"Peso corporal","aliases":["bicycle crunch"]},{"id":"EX-0274","name":"Prancha frontal","group":"Abdômen","equipment":"Peso corporal","aliases":["plank"]},{"id":"EX-0275","name":"Prancha lateral","group":"Abdômen","equipment":"Peso corporal","aliases":["side plank"]},{"id":"EX-0276","name":"Prancha com toque no ombro","group":"Abdômen","equipment":"Peso corporal","aliases":["shoulder tap plank"]},{"id":"EX-0277","name":"Dead bug","group":"Abdômen","equipment":"Peso corporal","aliases":["dead bug"]},{"id":"EX-0278","name":"Bird dog","group":"Abdômen","equipment":"Peso corporal","aliases":["bird dog"]},{"id":"EX-0279","name":"Elevação de pernas deitado","group":"Abdômen","equipment":"Peso corporal","aliases":["lying leg raise"]},{"id":"EX-0280","name":"Elevação de joelhos suspenso","group":"Abdômen","equipment":"Peso corporal","aliases":["hanging knee raise"]},{"id":"EX-0281","name":"Elevação de pernas suspenso","group":"Abdômen","equipment":"Peso corporal","aliases":["hanging leg raise"]},{"id":"EX-0282","name":"Abdominal V","group":"Abdômen","equipment":"Peso corporal","aliases":["v up"]},{"id":"EX-0283","name":"Hollow hold","group":"Abdômen","equipment":"Peso corporal","aliases":["hollow body hold"]},{"id":"EX-0284","name":"Abdominal canivete","group":"Abdômen","equipment":"Peso corporal","aliases":["jackknife"]},{"id":"EX-0285","name":"Abdominal oblíquo lateral","group":"Abdômen","equipment":"Peso corporal","aliases":["side crunch"]},{"id":"EX-0286","name":"Mountain climber","group":"Abdômen","equipment":"Peso corporal","aliases":["mountain climber"]},{"id":"EX-0287","name":"Prancha com alcance","group":"Abdômen","equipment":"Peso corporal","aliases":["plank reach"]},{"id":"EX-0288","name":"Abdominal com joelhos flexionados","group":"Abdômen","equipment":"Peso corporal","aliases":["sit up"]},{"id":"EX-0289","name":"Abdominal em banco declinado","group":"Abdômen","equipment":"Peso corporal","aliases":["decline sit up"]},{"id":"EX-0290","name":"Prancha lateral com elevação de quadril","group":"Abdômen","equipment":"Peso corporal","aliases":["side plank hip dip"]},{"id":"EX-0291","name":"Abdominal na polia ajoelhado","group":"Abdômen","equipment":"Polia","aliases":["cable crunch"]},{"id":"EX-0292","name":"Abdominal na polia em pé","group":"Abdômen","equipment":"Polia","aliases":["standing cable crunch"]},{"id":"EX-0293","name":"Pallof press","group":"Abdômen","equipment":"Polia","aliases":["pallof press"]},{"id":"EX-0294","name":"Rotação de tronco na polia","group":"Abdômen","equipment":"Polia","aliases":["cable wood chop"]},{"id":"EX-0295","name":"Rotação baixa para alta","group":"Abdômen","equipment":"Polia","aliases":["low to high wood chop"]},{"id":"EX-0296","name":"Abdominal na máquina","group":"Abdômen","equipment":"Máquina","aliases":["machine crunch"]},{"id":"EX-0297","name":"Rotação de tronco na máquina","group":"Abdômen","equipment":"Máquina","aliases":["rotary torso"]},{"id":"EX-0298","name":"Elevação de joelhos na cadeira romana","group":"Abdômen","equipment":"Máquina","aliases":["captains chair knee raise"]},{"id":"EX-0299","name":"Abdominal com halter","group":"Abdômen","equipment":"Halteres","aliases":["weighted crunch"]},{"id":"EX-0300","name":"Rotação russa com halter","group":"Abdômen","equipment":"Halteres","aliases":["russian twist"]},{"id":"EX-0301","name":"Flexão lateral com halter","group":"Abdômen","equipment":"Halteres","aliases":["dumbbell side bend"]},{"id":"EX-0302","name":"Abdominal com roda","group":"Abdômen","equipment":"Roda","aliases":["ab wheel rollout"]},{"id":"EX-0303","name":"Cadeira adutora","group":"Outros","equipment":"Máquina","aliases":["hip adduction machine"]},{"id":"EX-0304","name":"Extensão lombar na máquina","group":"Outros","equipment":"Máquina","aliases":["back extension machine"]},{"id":"EX-0305","name":"Elevação de pontas dos pés na máquina","group":"Outros","equipment":"Máquina","aliases":["tibialis raise machine"]},{"id":"EX-0306","name":"Adução de quadril na polia","group":"Outros","equipment":"Polia","aliases":["cable hip adduction"]},{"id":"EX-0307","name":"Rotação externa de ombro na polia","group":"Outros","equipment":"Polia","aliases":["cable external rotation"]},{"id":"EX-0308","name":"Rotação interna de ombro na polia","group":"Outros","equipment":"Polia","aliases":["cable internal rotation"]},{"id":"EX-0309","name":"Rosca de punho","group":"Outros","equipment":"Halteres","aliases":["wrist curl"]},{"id":"EX-0310","name":"Rosca de punho inversa","group":"Outros","equipment":"Halteres","aliases":["reverse wrist curl"]},{"id":"EX-0311","name":"Caminhada do fazendeiro","group":"Outros","equipment":"Halteres","aliases":["farmer carry"]},{"id":"EX-0312","name":"Rotação externa de ombro deitado","group":"Outros","equipment":"Halteres","aliases":["side lying external rotation"]},{"id":"EX-0313","name":"Extensão lombar no banco","group":"Outros","equipment":"Peso corporal","aliases":["back extension"]},{"id":"EX-0314","name":"Elevação da ponta dos pés","group":"Outros","equipment":"Peso corporal","aliases":["tibialis raise"]},{"id":"EX-0315","name":"Prancha Copenhagen","group":"Outros","equipment":"Peso corporal","aliases":["copenhagen plank"]},{"id":"EX-0316","name":"Suspensão passiva na barra","group":"Outros","equipment":"Peso corporal","aliases":["dead hang"]}];
function normalizeExercise(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function masterMatches(query,groups=[]){const q=normalizeExercise(query);return MASTER_EXERCISES.filter(e=>repGroupMatch(e,groups)&&(!q||[e.name,repLocalizedName(e),e.group,e.equipment,e.activity,...(e.primaryGroups||[]),...e.aliases].some(x=>normalizeExercise(x).includes(q))))}
function exactMaster(name,group){const q=normalizeExercise(name);const found=MASTER_EXERCISES.filter(e=>e.group===group&&[e.name,...e.aliases].some(x=>normalizeExercise(x)===q));return found.length===1?found[0]:null}
function masterById(id){return MASTER_EXERCISES.find(e=>e.id===id)}
function masterCatalogEntry(b,m){let existing=b.catalog.find(x=>x.masterId===m.id&&!x.number&&normalizeExercise(x.name)===normalizeExercise(m.name)&&x.group===m.group);if(existing)return existing;const possible=b.catalog.filter(x=>!x.masterId&&!x.number&&normalizeExercise(x.name)===normalizeExercise(m.name)&&x.group===m.group&&(!x.type||normalizeExercise(x.type)===normalizeExercise(m.equipment)));if(possible.length===1){possible[0].masterId=m.id;return possible[0]}const entry={id:C.id('E'),masterId:m.id,name:m.name,group:m.group,type:m.equipment,number:'',aliases:m.aliases.slice(),settings:{}};b.catalog.push(entry);return entry}
function libraryResults(){const selected=view.libraryGroup||'Todos',groups=selected==='Todos'?[]:[selected],matches=masterMatches(view.libraryQuery||'',groups);return '<p class="muted">'+matches.length+' exercícios encontrados · mostrando até 40</p>'+matches.slice(0,40).map(m=>{const schematic=SilvaVisual.diagram(m.id),primary=m.primaryGroups?.join(', ')||schematic?.primary,secondary=m.secondaryGroups?.join(', ')||schematic?.secondary;return '<div class="card library-exercise"><b class="library-name">'+esc(repLocalizedName(m))+'</b><small class="library-meta">'+esc([m.activity,m.group,m.equipment].filter(Boolean).join(' · '))+'</small>'+exerciseFigurePreview(m.id,'library')+'<details class="visual-context"><summary>Detalhes do exercício</summary>'+(primary?'<p class="muted">Principais: '+esc(primary)+'</p>':'')+(secondary?'<p class="muted">Secundários: '+esc(secondary)+'</p>':'')+(schematic?'<small class="library-schematic-note">Esquema ilustrativo para identificar a variante.</small>':'')+'<details class="library-aliases"><summary>Nomes alternativos</summary><p>'+esc(m.aliases.join(' · '))+'</p></details></details>'+btn('Adicionar ao catálogo','addMaster','full',m.id)+'</div>'}).join('')}
function libraryPage(){return '<div class="library-heading"><h2>Biblioteca de exercícios</h2></div>'+field('Pesquisar nome ou sinônimo','libraryQuery',view.libraryQuery||'')+'<label for="libraryGroup">Grupo muscular ou modalidade</label><select id="libraryGroup">'+opt(['Todos',...repLibraryGroups()],view.libraryGroup||'Todos')+'</select><details class="card library-management" '+(view.repRows||view.repReverseRows?'open':'')+'><summary>Gerenciar biblioteca e figuras</summary>'+repPanel()+repReversePanel()+visualPackPanel()+'</details><div id="libraryResults">'+libraryResults()+'</div>'}
function masterLinkChoices(id,query=''){
  const masters=masterMatches(query),current=id&&masterById(id);
  if(current&&!masters.includes(current))masters.unshift(current);
  return '<option value="">Sem vínculo</option>'+
    (id&&!current?'<option value="'+esc(id)+'" selected>Vínculo indisponível · '+esc(id)+'</option>':'')+
    masters.map(m=>'<option value="'+esc(m.id)+'" '+(id===m.id?'selected':'')+'>'+
      esc(repLocalizedName(m)+' · '+m.group)+'</option>').join('');
}
function masterLinkOptions(c){
  const suggested=c&&!c.masterId&&exactMaster(c.name,c.group);
  return field('Buscar exercício da biblioteca','catMasterQuery','','search')+
    '<label for="catMaster">Exercício mestre (opcional)</label><select id="catMaster">'+masterLinkChoices(c?.masterId)+'</select>'+
    (suggested?'<p class="muted">Possível correspondência: '+esc(suggested.name)+'. Confirme no seletor.</p>':'');
}
function filterTrainingCatalog(catalog,groups,mode,query){const q=String(query||'').toLowerCase().trim(),planned=Array.isArray(groups)?groups:[];return catalog.filter(c=>(mode==='Todos'||mode==='Planejados'&&(!planned.length||planned.includes(c.group))||mode===c.group)&&[c.name,c.number,...(c.aliases||[])].join(' ').toLowerCase().includes(q))}function inlineExerciseRows(catalog,draft,mode,query){const planned=draft?.groups||[],groups=mode==='Todos'?[]:mode==='Planejados'?planned:[mode],q=normalizeExercise(query),inGroup=e=>repGroupMatch(e,groups),matches=e=>!q||[e.name,repLocalizedName(e),e.number,e.type,e.equipment,...(e.aliases||[])].some(x=>normalizeExercise(x).includes(q)),linked=new Set(catalog.filter(c=>c.masterId).map(c=>c.masterId));const local=catalog.filter(c=>inGroup(c)&&(matches(c)||!!(c.masterId&&masterById(c.masterId)&&matches(masterById(c.masterId)))));const master=MASTER_EXERCISES.filter(m=>inGroup(m)&&matches(m)&&!linked.has(m.id)&&!catalog.some(c=>!c.masterId&&!c.number&&c.group===m.group&&normalizeExercise(c.name)===normalizeExercise(m.name)&&(!c.type||normalizeExercise(c.type)===normalizeExercise(m.equipment))));return {local,master}}
function recentRank(id){const s=B.sessions.filter(s=>s.exercises.some(e=>e.catalogId===id)).map(s=>s.date).sort().at(-1);return s?Number(s.replace(/-/g,'')):0}function searchResults(){const d=B.draft,{local,master}=inlineExerciseRows(B.catalog,d,view.filter,view.query),already=id=>d?.exercises.some(e=>e.catalogId===id);const selectedMaster=id=>d?.exercises.some(e=>e.masterId===id);const localRow=c=>exerciseChoice(pickerFigureId(c),'<button class="listbtn" data-action="'+(already(c.id)?'active':'addCatalog')+'" data-arg="'+esc(already(c.id)?d.exercises.findIndex(e=>e.catalogId===c.id):c.id)+'"><div>'+esc((favorites().includes(c.id)?'★ ':'')+c.name)+'<small>'+esc(c.group+(c.number?' · '+c.number:'')+(c.type?' · '+c.type:''))+'</small></div>'+(already(c.id)?'✓':'＋')+'</button>',c);const masterRow=m=>exerciseChoice(m.id,'<button class="listbtn" data-action="inlineMaster" data-arg="'+esc(m.id)+'"><div>'+esc(repLocalizedName(m))+'<small>'+esc(m.group+' · '+m.equipment)+'</small></div>＋</button>');const limit=view.inlineLimit||12;const available=master.filter(m=>!selectedMaster(m.id));return (local.length?'<h3>Meus aparelhos e exercícios</h3>'+local.slice().sort((x,y)=>Number(favorites().includes(y.id))-Number(favorites().includes(x.id))||recentRank(y.id)-recentRank(x.id)).map(localRow).join(''):'')+(available.length?'<h3>Biblioteca integrada · '+available.length+'</h3>'+available.slice(0,limit).map(masterRow).join('')+(available.length>limit?btn('Mostrar mais exercícios','moreInline','full'):''):'')||'<p class="muted">Nenhum exercício encontrado. Ajuste a busca ou cadastre um personalizado.</p>'}
function exerciseEditor(e){if(!B.sessions.some(s=>s.id===B.draft.id)&&L.outcomes.includes(L.status(B.draft,e)))return card('<h3>'+esc(e.name)+'</h3>'+lifecycleControls(B.draft,e,view.active));let prev=quickReference(B.sessions,e,B.draft);return card(`<h3 style="margin-top:0">${esc(e.name)}</h3>${prev?`<p class="muted">Referência ${fmt(prev.date)}: ${prev.sets.filter(t=>!t.warmup).map(t=>`${num(t.load)} ${esc(t.unit)} × ${t.reps}`).join(' · ')}</p>`:'<p class="muted">Sem referência anterior.</p>'}${e.sets.map((t,i)=>`<div class="tile" style="margin:8px 0"><div class="row"><b>Série ${i+1}</b>${btn('Excluir','removeSet','',i)}</div><div class="set"><div><label for="l${i}">Carga</label><input id="l${i}" data-set="${i}:load" inputmode="decimal" value="${esc(t.load)}"></div><div><label for="r${i}">Repetições</label><input id="r${i}" data-set="${i}:reps" inputmode="numeric" value="${esc(t.reps)}"></div><div class="unit"><label for="u${i}">Unidade</label><select id="u${i}" data-set="${i}:unit">${opt(C.units,t.unit)}</select></div></div><label class="check"><input type="checkbox" data-set="${i}:warmup" ${t.warmup?'checked':''}> Aquecimento</label><details><summary>RIR e observações</summary><label>RIR (opcional)<input data-set="${i}:rir" inputmode="numeric" value="${esc(t.rir??'')}"></label><label>Observação<input data-set="${i}:note" value="${esc(t.note)}"></label></details></div>`).join('')}<div class="grid two">${btn('+ Série','addSet','primary')}${e.sets.length?btn('Repetir última','repeatSet'):''}</div>${btn('Avançar','nextExercise','full')}`)}function normalizedDraft(){if(!B.draft)throw Error('Nenhum rascunho ativo.');let d=C.clone(B.draft);if(d.exercises.some((e,i)=>{let q=quickByExercise(d,i);return String(q.load??'').trim()!==''||String(q.reps??'').trim()!==''||q.warmup}))throw Error('Confirme ou limpe os campos da série pendente antes de concluir');if(seriesIssue(d)>=0)throw Error('Confirme as séries planejadas ou exclua as que não realizou');delete d.quick;delete d.activeIndex;d.exercises=d.exercises.map(({quickInput,...e})=>({...e,sets:e.sets.map(({done,...t})=>({...t,load:t.load===''?NaN:Number(String(t.load).replace(',','.')),reps:t.reps===''?NaN:Number(t.reps),rir:t.rir===''||t.rir==null?null:Number(t.rir)}))}));let b=C.clone(B);let old=b.sessions.findIndex(s=>s.id===d.id);if(old>=0)b.sessions[old]=d;else b.sessions.push(d);C.validate(b);return d}function review(){let s;try{s=normalizedDraft()}catch(e){return `<h2>Revisar treino</h2><p class="danger">${esc(e.message)}.${e.message==='Treino equivalente duplicado'?' Revise a data ou os valores efetivamente realizados; nenhum treino foi salvo.':' Complete as séries e os exercícios antes de salvar.'}</p>${e.message==='Treino equivalente duplicado'?btn('Revisar data e organização','editDraftDetails','primary full'):''}${seriesIssue(B.draft)>=0?btn('Corrigir exercício pendente','fixIssue','primary full',seriesIssue(B.draft)):''}${btn('Voltar ao treino','goto','full','Meu treino')}${B.draft?discardButton():''}`}return `<h2>Revisar treino</h2>${sessionDetail(s)}${companionSummary(s)}${lifecycleTimeline(s)}${B.sessions.some(x=>x.id===s.id)?field('Motivo da correção','correctionReason'):''}${btn('Confirmar e salvar treino','saveSession','primary full')}${btn('Voltar ao treino','goto','full','Meu treino')}${discardButton()}`}function sessionDetail(s){return card(`<p class="muted">${fmt(s.date)} · ${s.exercises.length} exercícios</p>${s.generalWarmup?'<p>✓ Aquecimento geral</p>':''}${s.exercises.map(e=>`<hr><b>${esc(e.name)}</b><p class="muted">${esc(e.group)}</p><div class="grid two">${e.sets.map(t=>tile(t.warmup?'Aquecimento':`${t.reps} rep.`,`${num(t.load)} ${t.unit}`)+(t.note?`<small>${esc(t.note)}</small>`:'')).join('')}</div>`).join('')}${s.notes?`<p>${esc(s.notes)}</p>`:''}`)}function discardDraft(b){if(!b.draft)throw Error('Nenhum treino em andamento.');const d=C.clone(b.draft);b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:d,kind:'discarded'});b.draft=null;audit(b,'Rascunho descartado',d.id,null,'Descarte confirmado pelo usuário')}
function deleteSession(b,id){const s=b.sessions.find(x=>x.id===id);if(!s)throw Error('Treino não encontrado.');if(b.draft?.id===id)throw Error('Descarte ou conclua a correção deste treino primeiro.');b.sessions=b.sessions.filter(x=>x.id!==id);audit(b,'Treino excluído',C.clone(s),null,'Exclusão confirmada pelo usuário')}
function deletedSessions(b){const ids=C.deletedSessionIds(b);return [...ids].map(id=>b.audit.slice().reverse().find(r=>r.type==='Treino excluído'&&r.before?.id===id)?.before).filter(Boolean)}
function recoverSession(b,id){const s=deletedSessions(b).find(x=>x.id===id);if(!s)throw Error('Treino não encontrado na lixeira.');if(b.sessions.some(x=>x.id===id||C.signature(x)===C.signature(s)))throw Error('Já existe um treino equivalente no histórico.');b.sessions.push(C.clone(s));audit(b,'Treino recuperado',null,{id},'Recuperação confirmada pelo usuário')}
function discardButton(){return btn('Descartar treino','discardDraft','full destructive')}
function trashPanel(){const rows=deletedSessions(B);return rows.length?card('<h3>Treinos excluídos</h3><p class="muted">Fora do histórico e dos indicadores. Cópias locais recuperáveis.</p>'+rows.map(s=>'<div class="trash-entry"><b>'+fmt(s.date)+' · '+s.exercises.length+' exercícios</b>'+btn('Recuperar treino','recoverSession','full',s.id)+'</div>').join('')):''}
function history(){let s=B.sessions.find(s=>s.id===view.recordId);return `<h2>Histórico de treinos</h2>${s?sessionDetail(s)+companionSummary(s)+lifecycleTimeline(s)+watchCard(s,'final')+btn('Salvar como ficha','saveAsRoutine','primary full',s.id)+btn('Corrigir registro','correctSession','full',s.id)+btn('Excluir treino do histórico','deleteSession','full destructive',s.id)+btn('Voltar ao histórico','goto','full','Histórico de treinos'):B.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>'<button class="history-entry" data-action="detail" data-arg="'+esc(s.id)+'"><span class="panel-icon">'+panelIcon('calendar')+'</span><span><b>'+fmt(s.date)+'</b><small>'+s.exercises.length+' exercícios · '+s.exercises.flatMap(e=>e.sets).filter(t=>!t.warmup).length+' séries de trabalho</small></span><span aria-hidden="true">›</span></button>').join('')||emptyState('Nenhum treino confirmado','Os registros aparecerão aqui após salvar um treino.','history')}${s?'':trashPanel()}`}
const evoItems=['Central de inteligência','Evolução de força','Consistência semanal','Recordes pessoais','Distribuição muscular','Composição corporal','Recuperação','Histórico de treinos','Relatório para o personal'];const panelIcons={strength:'M6 5v14M18 5v14M3 9v6m18-6v6M6 12h12',calendar:'M3 8h18M7 3v4m10-4v4M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2',trophy:'M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v5m-5 3h10m-8-3h6v3',body:'M12 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM4 10l8 2 8-2M12 12v5m0 0-4 5m4-5 4 5',scale:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5a4 4 0 0 1 8 0m-4 0 2-2',pulse:'M2 12h5l3-7 4 14 3-7h5',history:'M3 12a9 9 0 1 0 3-7M3 3v5h5m4-1v5l3 2',file:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4v2',shield:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-4-10 3 3 5-6',access:'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-5 0v6',refresh:'M20 7a9 9 0 0 0-15-2L2 8m0-5v5h5m-3 9a9 9 0 0 0 15 2l3-3m0 5v-5h-5',check:'M4 4h16v16H4zm4 8 3 3 5-6',user:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-2a8 8 0 0 1 16 0v2'};
function panelIcon(k){return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+panelIcons[k]+'"/></svg>'}
function panelCard(name,desc,icon,tone,metric=''){return '<button class="panel-link v10-menu-row panel-'+tone+'" data-go="'+esc(name)+'"><span class="panel-icon">'+panelIcon(icon)+'</span><span class="v10-menu-copy"><strong>'+esc(name)+'</strong><small>'+esc(desc)+'</small></span>'+(metric?'<span class="panel-metric">'+esc(metric)+'</span>':'')+'<span class="panel-arrow" aria-hidden="true">›</span></button>'}
function panelGroup(label,items){return '<section class="panel-group"><h3>'+esc(label)+'</h3><div class="panel-grid">'+items.join('')+'</div></section>'}
function dashboardStats(b,date){const [start,end]=C.bounds(date,'Semana'),sessions=b.sessions.filter(s=>s.date>=start&&s.date<=end),days=new Set(sessions.map(s=>s.date)).size,goal=b.goals.weeklySince&&end<b.goals.weeklySince?null:b.goals.weekly;return {days,goal,percent:goal?Math.round(days/goal*100):null,groups:new Set(sessions.flatMap(s=>s.exercises.filter(e=>e.sets.some(t=>!t.warmup)).map(e=>e.group))).size,latestBody:latest(b.body),latestRecovery:latest(b.recovery)}}
function monthCells(date,sessions){const d=new Date(date+'T12:00:00'),y=d.getFullYear(),m=d.getMonth(),first=new Date(y,m,1),n=new Date(y,m+1,0).getDate(),offset=(first.getDay()+6)%7,counts={};for(const s of sessions)counts[s.date]=(counts[s.date]||0)+1;return Array.from({length:offset+n},(_,i)=>{if(i<offset)return null;const day=i-offset+1,key=C.localDate(new Date(y,m,day));return {day,key,count:counts[key]||0}})}
function calendarPanel(date){const cells=monthCells(date,B.sessions),d=new Date(date+'T12:00:00');return card('<div class="row"><h3 style="margin:0">Calendário de treinos</h3><small>'+esc(d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))+'</small></div><div class="calendar-grid">'+['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=>'<small>'+x+'</small>').join('')+cells.map(x=>x?'<span class="calendar-day '+(x.count?'calendar-done':'')+'" aria-label="'+esc(fmt(x.key)+(x.count?' · '+x.count+' treino(s)':' · sem treino'))+'">'+x.day+(x.count?'<span aria-hidden="true">✓</span>':'')+'</span>':'<span aria-hidden="true"></span>').join('')+'</div><p class="muted">Verde com ✓: treino confirmado. '+cells.filter(x=>x?.count).length+' dias no mês.</p>'+btn('Consultar histórico','goto','full','Histórico de treinos'))}
function goalGap(value,goal,unit){if(value==null||goal==null)return '<small class="muted">Aguardando medida ou meta</small>';const diff=value-goal;return '<span class="goal-gap">'+(diff===0?'Na meta':esc(num(Math.abs(diff))+' '+unit+(diff>0?' acima da meta':' abaixo da meta')))+'</span>'}
function bodyGoalPanel(r){return card('<h3 style="margin-top:0">Meus objetivos corporais</h3><div class="grid two">'+[['Peso','weight','kg'],['Gordura','fat','%']].map(([label,k,u])=>'<div class="tile"><small>'+label+' · meta</small><span class="value">'+(B.goals[k]==null?'—':num(B.goals[k])+' '+u)+'</span>'+goalGap(r?.values[k],B.goals[k],k==='fat'?'p.p.':u)+'</div>').join('')+'</div>'+btn('Editar objetivos','goto','full','Meus objetivos'))}
function premiumBars(rows,key){const active=rows.filter(r=>r[key]>0).slice().sort((a,b)=>b[key]-a[key]),max=Math.max(1,...active.map(r=>r[key]));return active.length?'<div class="premium-bars">'+active.map(r=>'<div><div class="row"><span>'+esc(r.group)+'</span><b>'+r[key]+'</b></div><div class="bar"><i style="width:'+(r[key]/max*100)+'%"></i></div></div>').join('')+'</div>':'<p class="muted">Nenhum registro confirmado no período.</p>'}
function premiumOverview(){const ss=selectedSessions(),sets=ss.flatMap(s=>s.exercises.flatMap(e=>e.sets)).filter(t=>!t.warmup),m=muscleStats(ss,'Séries');return '<section class="premium-overview">'+periodUI()+'<div class="grid two">'+tile('Sessões no período',ss.length)+tile('Séries de trabalho',sets.length)+tile('Repetições de trabalho',sets.reduce((n,t)=>n+t.reps,0))+tile('Grupos registrados',m.rows.filter(x=>x.sets>0).length)+'</div>'+card('<h3>Distribuição registrada</h3>'+premiumBars(m.rows,'sets')+btn('Explorar mapa muscular','goto','full','Distribuição muscular'))+'</section>'}
function premiumReport(ss,r,d){const sets=ss.flatMap(s=>s.exercises.flatMap(e=>e.sets)).filter(t=>!t.warmup),timed=ss.filter(s=>s.timing?.finishedAt!=null),duration=timed.reduce((n,s)=>n+(timeSummary(s)?.elapsed||0),0);return card('<h3>Visão executiva</h3><div class="grid two">'+tile('Séries de trabalho',sets.length)+tile('Repetições',sets.reduce((n,t)=>n+t.reps,0))+tile('Check-ins',r.length)+tile('Tempo registrado',timed.length?clockText(duration):'—')+'</div><small>Tempo disponível em '+timed.length+' de '+ss.length+' sessões.</small><h3>Distribuição por grupo</h3>'+premiumBars(d,'sets'))}
function evolution(){const x=dashboardStats(B,today()),body=x.latestBody,ss=selectedSessions(),m=muscleStats(ss,'Séries');return '<section class="v10-evolution"><div class="v10-mast"><div><small class="v10-kicker">PERFORMANCE</small><h2>Minha evolução</h2><small>Resultados confirmados</small></div></div><button class="intel-launch" data-go="Central de inteligência"><span>'+panelIcon('strength')+'</span><span><small>PERFORMANCE INTELLIGENCE</small><b>Central de inteligência</b><small>Semana, força, músculos, corpo e IA</small></span><span>›</span></button><div class="v10-performance"><div><small>DIAS NESTA SEMANA</small><strong>'+x.days+'<em>'+(x.goal?' / '+x.goal:'')+'</em></strong><small>'+ss.length+' sessões no período selecionado</small></div>'+(x.goal?ring(x.percent,x.percent+'%'):'')+'</div>'+'<details class="intel-legacy"><summary>Visão detalhada do período</summary>'+premiumOverview()+'<section class="v10-section"><h3>Mapa de atividade</h3>'+map(m.rows.filter(r=>r.sets>0).map(r=>r.group),'Todos',m.counts)+'</section></details>'+panelGroup('Desempenho',[panelCard('Evolução de força','Comparar cargas','strength','orange'),panelCard('Recordes pessoais','Melhores marcas','trophy','yellow'),panelCard('Distribuição muscular','Grupos registrados','body','orange',String(m.rows.filter(r=>r.sets>0).length)),panelCard('Consistência semanal','Acompanhar frequência','calendar','green',x.goal?x.days+'/'+x.goal:String(x.days))])+panelGroup('Corpo e recuperação',[panelCard('Composição corporal',body?'Última avaliação '+fmt(body.date):'Sem avaliação atual','scale','blue',body?.values.weight!=null?num(body.values.weight)+' kg':''),panelCard('Recuperação',x.latestRecovery?'Último check-in '+fmt(x.latestRecovery.date):'Sem check-in','pulse','green')])+calendarPanel(today())+panelGroup('Registros',[panelCard('Histórico de treinos','Sessões confirmadas','history','blue',String(B.sessions.length)),panelCard('Relatório para o personal','Resumo dos registros','file','neutral')])+'</section>'}
function dist(){const m=muscleStats(selectedSessions(),view.metric),active=m.rows.filter(r=>r[m.key]>0),focus=m.rows.find(r=>r.group===view.group);return '<h2>Distribuição muscular</h2>'+periodUI()+'<div class="grid two">'+tile('Grupos trabalhados',active.length)+tile(view.metric==='Exercícios'?'Exercícios registrados':'Séries de trabalho',m.total)+'</div><div class="grid two">'+btn('Exercícios','metric',view.metric==='Exercícios'?'active':'','Exercícios')+btn('Séries de trabalho','metric',view.metric==='Séries'?'active':'','Séries')+'</div>'+card('<h3 style="margin-top:0">Mapa muscular</h3><select id="groupFocus" aria-label="Grupo muscular">'+opt(['Todos',...C.groups],view.group)+'</select>'+map(active.map(r=>r.group),view.group,m.counts)+'<div class="muscle-legend"><span><i style="background:#484848"></i>Sem registro</span><span><i style="background:#99552d"></i>Menor</span><span><i style="background:#cf7138"></i>Médio</span><span><i style="background:#ffad70"></i>Maior</span></div><p class="muted">Distribuição relativa ao maior grupo no período; não mede ativação muscular ou qualidade do treino.</p>'+(focus?'<div class="muscle-focus"><b>'+esc(focus.group)+'</b><span>'+focus.exercises+' exercícios · '+focus.sets+' séries</span></div>':''))+card('<h3 style="margin-top:0">Grupos musculares</h3>'+m.rows.slice().sort((a,b)=>b[m.key]-a[m.key]).map(r=>'<button class="muscle-row '+(view.group===r.group?'muscle-selected':'')+'" data-action="focus" data-arg="'+esc(r.group)+'"><span>'+esc(r.group)+'</span><b>'+r[m.key]+'</b><span class="muscle-track"><i style="width:'+(m.max?r[m.key]/m.max*100:0)+'%;background:'+muscleIntensity(r[m.key],m.max)+'"></i></span></button>').join('')+'<p class="muted">Ausência de registro não indica deficiência no planejamento do personal. Outros: sem região anatômica específica.</p>')}
function line(points){if(!points.length)return '<div class="empty-chart"><b>Sem registros neste filtro</b><small>Registre dados reais para acompanhar a evolução.</small></div>';const sorted=points.slice().sort((a,b)=>a.date.localeCompare(b.date)),ys=sorted.map(p=>p.load),lo=Math.min(...ys),hi=Math.max(...ys),pad=(hi-lo||Math.max(Math.abs(hi)*.05,1))*.12,min=Math.max(0,lo-pad),max=hi+pad,spread=max-min||1,first=Date.parse(sorted[0].date),last=Date.parse(sorted.at(-1).date),x=p=>first===last?180:48+260*(Date.parse(p.date)-first)/(last-first),y=v=>142-114*(v-min)/spread;return '<svg class="chart premium-chart" viewBox="0 0 340 180" role="img" aria-label="Gráfico de valores registrados">'+[0,1,2,3].map(i=>{let v=min+spread*i/3;return '<line class="chart-grid" x1="48" x2="310" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+esc(num(v))+'</text>'}).join('')+(sorted.length>1?'<polyline points="'+sorted.map(p=>x(p)+','+y(p.load)).join(' ')+'"/>':'')+sorted.map((p,i)=>'<circle cx="'+x(p)+'" cy="'+y(p.load)+'" r="4"><title>'+esc(fmt(p.date)+' · '+num(p.load))+'</title></circle>'+((i===0||i===sorted.length-1)?'<text x="'+x(p)+'" y="166" text-anchor="middle">'+fmt(p.date).slice(0,5)+'</text>':'')).join('')+'</svg><details class="chart-data"><summary>Ver valores registrados ('+sorted.length+')</summary>'+sorted.map(p=>'<div class="row"><small>'+esc(fmt(p.date))+'</small><b>'+esc(num(p.load))+'</b></div>').join('')+'</details>'}
function strength(){const choices=strengthChoices(B.sessions);if(!choices.some(e=>e.key===view.strengthName))view.strengthName=choices[0]?.key||'';const matching=B.sessions.flatMap(s=>s.exercises.filter(e=>exerciseKey(e)===view.strengthName).flatMap(e=>e.sets.filter(t=>!t.warmup))),units=[...new Set(matching.map(t=>t.unit))];if(!units.includes(view.unit))view.unit=units[0]||'';const reps=['Todas',...new Set(matching.filter(t=>t.unit===view.unit).map(t=>t.reps))].sort((a,b)=>a==='Todas'?-1:b==='Todas'?1:Number(a)-Number(b)).map(String);if(!reps.includes(view.range))view.range='Todas';const p=comparablePoints(selectedSessions(),view.strengthName,view.unit,view.range),delta=strengthDelta(p,view.range!=='Todas');return '<h2>Evolução de força</h2>'+periodUI()+'<label>Exercício<select id="strengthName">'+choices.map(e=>'<option value="'+esc(e.key)+'" '+(e.key===view.strengthName?'selected':'')+'>'+esc(e.name+' · '+e.group+(e.id&&B.catalog.find(c=>c.id===e.id)?.number?' · Aparelho '+B.catalog.find(c=>c.id===e.id).number:''))+'</option>').join('')+'</select></label><div class="grid two"><div><label>Unidade<select id="strengthUnit">'+opt(units,view.unit)+'</select></label></div><div><label>Repetições exatas<select id="range">'+opt(reps,view.range)+'</select></label></div></div>'+card('<div class="grid two">'+tile('Maior carga',p.length?num(Math.max(...p.map(x=>x.load)))+' '+view.unit:'—')+tile('Dias registrados',p.length)+'</div>'+(delta?'<div class="strength-delta"><small>Variação da carga máxima · '+esc(view.range)+' repetições</small><span class="value">'+(delta.absolute>0?'+':'')+num(delta.absolute)+' '+esc(view.unit)+'</span><small>'+(delta.percent===null?'Percentual indisponível (base zero)':(delta.percent>0?'+':'')+num(delta.percent)+'%')+'</small></div>':'<p class="muted">'+(p.length<2?'São necessárias duas datas para comparar.':'Selecione repetições exatas para comparar cargas.')+'</p>')+line(p)+'<p class="muted">Carga registrada, não estimativa de força. Comparação por aparelho/exercício, unidade e repetições; técnica e esforço podem variar.</p>'+(p.length?'<details class="chart-data"><summary>Último dia · séries registradas</summary>'+p.at(-1).sets.map(t=>'<div class="row"><b>'+num(t.load)+' '+esc(t.unit)+'</b><small>'+t.reps+' repetições</small></div>').join('')+'</details>':''))}
function recordRows(ss){const pairs=new Map();for(const s of ss.slice().sort((a,b)=>a.date.localeCompare(b.date)))for(const e of s.exercises)for(const t of e.sets.filter(t=>!t.warmup)){const k=JSON.stringify([e.catalogId||null,e.name,e.group,t.unit,t.reps]),old=pairs.get(k);if(!old||t.load>old.load)pairs.set(k,{name:e.name,...t,date:s.date,improved:!!old});}return [...pairs.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name))}
function records(){const rows=recordRows(selectedSessions());return '<h2>Recordes pessoais</h2>'+periodUI()+card('<div class="panel-week"><div><small>Melhores marcas no período</small><span class="value">'+rows.length+'</span><small>Combinações de exercício, unidade e repetições</small></div><span class="panel-icon record-icon">'+panelIcon('trophy')+'</span></div>')+rows.map(r=>card('<div class="row"><b>'+esc(r.name)+'</b><small class="record-label '+(r.improved?'record-improved':'')+'">'+(r.improved?'Superou marca no período':'Referência no período')+'</small></div><span class="value accent">'+num(r.load)+' '+esc(r.unit)+' × '+r.reps+'</span><small>'+fmt(r.date)+'</small>')).join('')+(rows.length?'':'<p class="muted">Sem referências.</p>')}
const bodyFields={weight:['Peso','kg'],fat:['Gordura corporal','%'],muscle:['Massa muscular','kg'],skeletal:['Músculo esquelético','%'],lean:['Massa livre de gordura','kg'],visceral:['Gordura visceral','nível'],water:['Água corporal','%'],bmr:['Metabolismo basal','kcal'],bone:['Massa óssea','kg'],protein:['Proteína','%'],age:['Idade metabólica','anos'],bmi:['IMC','kg/m²'],height:['Altura','m'],waist:['Cintura','cm'],abdomen:['Abdômen','cm'],arm:['Braço','cm'],thigh:['Coxa','cm']};function body(){let r=latest(B.body),points=B.body.filter(x=>x.values[view.bodyMetric]!=null).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,load:x.values[view.bodyMetric]}));return `<h2>Composição corporal</h2>${bodyGoalPanel(r)}${card(`<div class="grid two">${tile('Peso atual',r?.values.weight!=null?num(r.values.weight)+' kg':'—')}${tile('Gordura atual',r?.values.fat!=null?num(r.values.fat)+'%':'—')}</div><p class="muted">${r?'Avaliação de '+fmt(r.date):'Sem avaliação atual confirmada.'}</p><label>Indicador<select id="bodyMetric">${Object.entries(bodyFields).map(([k,v])=>`<option value="${k}" ${view.bodyMetric===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>${line(points)}${points.length>1?`<p>Variação registrada: ${num(points.at(-1).load-points[0].load)} ${bodyFields[view.bodyMetric][1]}</p>`:''}`)}${btn('Registrar avaliação Fitdays','bodyForm','primary full')}${B.body.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>card(`<div class="row"><b>${fmt(x.date)}</b>${btn('Corrigir','bodyForm','',x.id)}</div><div class="grid two">${Object.entries(x.values).map(([k,v])=>tile(bodyFields[k]?.[0]||k,num(v)+' '+(bodyFields[k]?.[1]||''))).join('')}</div>${x.notes?`<p>${esc(x.notes)}</p>`:''}`)).join('')}${B.historicalBodyReferences.length?card(`<h3>Referências históricas</h3><p class="muted">Dados anteriores, não confirmados como avaliações Fitdays atuais.</p>${B.historicalBodyReferences.map(x=>`<p>${esc(x.label||x.date||'Referência')}: ${esc(x.weight??'—')} kg${x.fat!=null?' · '+esc(x.fat)+'% de gordura':''}</p>`).join('')}`):''}`}
const bodyInput=(k,v,r)=>'<div>'+field(v[0]+' ('+v[1]+')','b_'+k,r?.values[k]??'','text','inputmode="decimal"')+'</div>';function bodyForm(){let r=B.body.find(x=>x.id===view.recordId);return `<h2>${r?'Corrigir':'Registrar'} avaliação corporal</h2><p class="muted">Preencha apenas os valores efetivamente medidos. Campos vazios não serão estimados.</p>${field('Data','bodyDate',r?.date||today(),'date')}<div class="grid two">${Object.entries(bodyFields).filter(([k])=>['weight','fat','muscle','waist'].includes(k)).map(([k,v])=>bodyInput(k,v,r)).join('')}</div><details><summary>Demais medidas (opcionais)</summary><div class="grid two">${Object.entries(bodyFields).filter(([k])=>!['weight','fat','muscle','waist'].includes(k)).map(([k,v])=>bodyInput(k,v,r)).join('')}</div></details><label>Condições e observações<textarea id="bodyNotes">${esc(r?.notes||'')}</textarea></label>${r?field('Motivo da correção','reason'):''}${btn('Salvar avaliação','saveBody','primary full')}`}
function recovery(){let r=latest(B.recovery);return `<h2>Minha recuperação</h2>${card(recSummary(r))}${btn('Novo check-in','recForm','primary full')}${B.recovery.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>card(`<div class="row"><b>${fmt(x.date)}</b>${btn('Corrigir','recForm','',x.id)}</div>${recSummary(x)}${x.notes?`<p>${esc(x.notes)}</p>`:''}`)).join('')}<p class="muted">${B.recovery.length<2?'Primeira referência ou ausência de registros; ainda não há tendência.':'Compare os relatos ao longo do tempo; não pressupõe causalidade com desempenho.'} Não substitui avaliação clínica.</p>`}
function recForm(){let r=B.recovery.find(x=>x.id===view.recordId);return `<h2>${r?'Corrigir':'Novo'} check-in</h2>${field('Data','recDate',r?.date||today(),'date')}${Object.entries(C.opts).map(([k,values])=>card(`<fieldset><legend>${recoveryLabels[k]}</legend><div class="radio-chips">${values.map(v=>`<label><input type="radio" name="rec_${k}" value="${esc(v)}" ${r?.[k]===v?'checked':''}><span>${esc(v)}</span></label>`).join('')}</div></fieldset>`)).join('')}<label>Observações opcionais<textarea id="recNotes">${esc(r?.notes||'')}</textarea></label>${r?field('Motivo da correção','reason'):''}${btn('Salvar recuperação','saveRecovery','primary full')}`}
function goals(){return `<h2>Meus objetivos</h2>${field('Peso corporal (kg)','goalWeight',B.goals.weight??'','text','inputmode="decimal"')}${field('Gordura corporal (%)','goalFat',B.goals.fat??'','text','inputmode="decimal"')}${btn('Salvar objetivos','saveGoals','primary full')}${btn('Meta semanal de frequência','goto','full','Meta semanal')}`}
function goalWeek(){return `<h2>Minha meta semanal</h2><p>Quantos dias por semana você pretende fazer musculação, conforme seu planejamento com o personal?</p><div class="grid four">${[1,2,3,4,5,6,7].map(n=>btn(n+' dias','weekGoal',view.weekGoal===n?'active':'',n)).join('')}</div>${field('Vigência','goalSince',B.goals.weeklySince||today(),'date',`min="${C.START}"`)}${btn('Salvar minha meta','saveWeek','primary full')}${weekCard(today(),false)}<p class="muted">Meta de consistência, não prescrição de treino.</p>`}
function consistency(){let ss=selectedSessions(),days=new Set(ss.map(s=>s.date));let weeks=new Map();for(let d of days){let w=C.bounds(d,'Semana')[0];weeks.set(w,(weeks.get(w)||0)+1)}return `<h2>Consistência semanal</h2>${periodUI()}${view.period==='Semana'?weekCard(view.date):card(`<div class="grid two">${tile('Dias treinados',days.size)}${tile('Semanas com treino',weeks.size)}</div>${[...weeks].sort().map(([w,n])=>`<p>${fmt(w)} · ${n} dias</p>${bar(n/7*100)}`).join('')}`)}<p class="muted">Dias distintos, não número de sessões. A meta atual não é aplicada retroativamente antes da vigência.</p>`}
function gymResults(query){
  const terms=normalizeExercise(query).split(' ').filter(Boolean);
  const matches=B.catalog.filter(c=>{
    const master=masterById(c.masterId);
    const fields=normalizeExercise([c.name,c.number,c.type,c.equipment,master&&repLocalizedName(master),...(c.aliases||[])].join(' '));
    return terms.every(term=>fields.includes(term));
  });
  return matches.map(goCatalog).join('')||emptyState('Nenhum aparelho encontrado','Cadastre um aparelho ou altere a pesquisa.','strength');
}
function gymLinkStatus(c){
  if(!c.masterId)return 'Sem vínculo';
  const master=masterById(c.masterId);
  if(!master)return 'Vínculo indisponível';
  if(master.group!==c.group)return 'Revisar grupo';
  return 'Vinculado à biblioteca';
}
function gymAudit(){
  const links=B.catalog.filter(c=>['Vínculo indisponível','Revisar grupo'].includes(gymLinkStatus(c)));
  const numbers=new Map(),identities=new Map();
  for(const entry of B.catalog){
    const number=normalizeExercise(entry.number),key=catalogIdentity(entry);
    if(number)numbers.set(number,[...(numbers.get(number)||[]),entry]);
    identities.set(key,[...(identities.get(key)||[]),entry]);
  }
  const repeated=list=>[...list.values()].filter(group=>group.length>1);
  const issues=links.map(c=>'<li>'+esc(gymLinkStatus(c)+' · '+c.name)+'</li>').join('')+
    repeated(numbers).map(group=>'<li>Número compartilhado '+esc(group[0].number)+' · '+
      group.map(c=>esc(c.name)).join(' / ')+'</li>').join('')+
    repeated(identities).map(group=>'<li>Possíveis cadastros duplicados · '+group.map(c=>esc(c.name)).join(' / ')+'</li>').join('');
  return issues?'<ul>'+issues+'</ul>':'<p class="muted">Nenhuma pendência de vínculo ou duplicidade identificada.</p>';
}
async function refreshGymCoverage(){
  const panel=$('#gymCoverage');
  if(!panel)return;
  const entries=B.catalog.slice();
  const cached=await caches.open('silva-user-visual-v1').then(cache=>cache.keys()).catch(()=>[]);
  if(!panel.isConnected)return;
  const paths=new Set(cached.map(request=>request.url));
  const withFigure=entries.filter(c=>{
    if(!masterById(c.masterId)||gymLinkStatus(c)!=='Vinculado à biblioteca')return false;
    return !!SILVA_BUNDLED_FIGURES[c.masterId]||['start','end'].some(phase=>paths.has(visualCacheKey(c.masterId,phase).href));
  }).length;
  const photos=entries.filter(c=>!!c.photo).length;
  panel.innerHTML='<strong>'+withFigure+' de '+entries.length+' cadastros com figura disponível</strong>'+
    '<p class="muted">'+photos+' '+(photos===1?'foto registrada':'fotos registradas')+' neste dispositivo.</p>';
}
function catalog(){
  return '<h2>Minha academia</h2><div class="grid two">'+
    btn('Cadastrar aparelho / exercício','catalogForm','primary full')+btn('Biblioteca de exercícios','openLibrary','full')+'</div>'+
    '<section id="gymCoverage" class="card" aria-label="Cobertura de figuras" aria-live="polite">Consultando cobertura de figuras…</section>'+
    field('Pesquisar nome, número ou equipamento','catalogSearch',view.query,'search')+
    '<div id="catalogRows">'+gymResults(view.query)+'</div>'+
    '<details class="routine-workspace"><summary>Revisar vínculos e duplicidades</summary><div id="gymAudit">'+gymAudit()+'</div></details>'+
    (B.equipmentCandidates.length?card('<h3>Identificações preliminares</h3>'+B.equipmentCandidates.map(c=>'<p>'+
      esc(c.number||c.num)+' · '+esc(c.name||c.n)+' <small>— a confirmar</small></p>').join('')+
      '<p class="muted">Confirme cada identificação no cadastro.</p>'):'');
}
function goCatalog(c){
  const master=masterById(c.masterId);
  return '<button class="listbtn gym-record" data-action="catalogForm" data-arg="'+esc(c.id)+'"><div><b>'+
    esc(c.name)+'</b><small>'+esc([c.number?'Aparelho '+c.number:'',c.type||c.equipment,c.group].filter(Boolean).join(' · '))+
    '</small><small>'+esc(gymLinkStatus(c))+(master?' · '+esc(repLocalizedName(master)):'')+'</small></div><span aria-hidden="true">›</span></button>';
}
function catalogForm(){let c=B.catalog.find(x=>x.id===view.catalogId);return `<h2>${c?'Editar':'Cadastrar'} aparelho / exercício</h2>${field('Nome','catName',c?.name||'')}${masterLinkOptions(c)}<label>Grupo<select id="catGroup"><option value="">Selecione</option>${opt(C.groups,c?.group||'')}</select></label>${field('Número do aparelho','catNumber',c?.number||'')}${field('Tipo de equipamento','catType',c?.type||'')}${field('Aliases separados por vírgula','catAliases',(c?.aliases||[]).join(', '))}<fieldset class="gym-settings"><legend>Regulagens</legend>${['seat','back','handle','position'].map((k,i)=>field(['Banco','Encosto','Pegada','Posição'][i],'cat_'+k,c?.settings?.[k]||'')).join('')}</fieldset>${safeGymPhoto(c)}<label for="catPhoto">Foto do aparelho (opcional, local)</label><input id="catPhoto" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif">${c?.photo?'<label class="check"><input id="catRemovePhoto" type="checkbox"> Remover foto atual</label>':''}<label>Observações<textarea id="catNotes">${esc(c?.notes||'')}</textarea></label>${btn('Salvar cadastro','saveCatalog','primary full')}`}
function report(){let ss=selectedSessions(),d=C.distribution(ss),r=B.recovery.filter(r=>{let [a,z]=C.bounds(view.date,view.period);return r.date>=a&&r.date<=z}),text=reportText(ss,r);return `<h2>Relatório para o personal</h2>${periodUI()}${premiumReport(ss,r,d)}${card(`<div class="grid two">${tile('Dias treinados',new Set(ss.map(s=>s.date)).size)}${tile('Sessões',ss.length)}</div>${d.filter(x=>x.exercises).map(x=>`<p>${esc(x.group)}: ${x.exercises} exercícios · ${x.sets} séries de trabalho</p>`).join('')}<hr><p>Check-ins: ${r.length}</p>`)}<details class="historical-reference"><summary>Relatório completo em texto</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(text)}</pre></details>${btn('Exportar relatório','reportExport','primary full')}`}function reportText(ss,r){return ['AGENTE SILVA — relatório para o personal',C.bounds(view.date,view.period).map(fmt).join(' a '),...ss.map(s=>fmt(s.date)+'\n'+s.exercises.map(e=>e.name+': '+e.sets.map(t=>`${num(t.load)} ${t.unit} × ${t.reps}${t.warmup?' (aquecimento)':''}`).join('; ')).join('\n')), ...r.map(x=>fmt(x.date)+' — Sono '+x.sleep+', disposição '+x.energy+', fadiga '+x.fatigue+', dor '+x.pain), 'Prescrição exclusiva do personal.'].join('\n\n')}
function profile(){const goal=B.goals,p=personalSettings(B);return '<div class="panel-heading"><span class="eyebrow">MEU ESPAÇO</span><h2>Meu perfil</h2></div>'+card('<div class="profile-identity">'+personalAvatar(p)+'<div><b>'+esc(p.name||'Meu espaço de treino')+'</b><small>'+esc(p.gym||'Perfil pessoal')+'</small></div></div>'+btn('Personalizar perfil','goto','full','Personalizar perfil')+'<div class="grid two">'+tile('Meta de frequência',goal.weekly?goal.weekly+' dias':'—')+tile('Meta de peso',goal.weight!=null?num(goal.weight)+' kg':'—')+'</div>') +panelGroup('Objetivos',[panelCard('Meus objetivos','Peso, gordura e frequência','target','orange')])+panelGroup('Preferências e segurança',[panelCard('Acessibilidade',p.focus?'Modo foco ligado':'Controles e modo foco','access','blue'),panelCard('Meus dados','Backup e auditoria','shield','green'),panelCard('Atualizações','Versão instalada','refresh','blue',SILVA_RELEASE)])}let recoveryPoints={preUpdate:false,preRestore:false};async function refreshRecoveryPoints(){const values=await Promise.allSettled(['preUpdate','preRestore'].map(async key=>{const p=await readUpdatePoint(key);return !!p&&!!C.validate(p.data)}));recoveryPoints={preUpdate:values[0].status==='fulfilled'&&values[0].value,preRestore:values[1].status==='fulfilled'&&values[1].value};if(['Meus dados','Atualizações'].includes(screen))render();}function dataPage(){return `<h2>Meus dados</h2>${card(`<p>Revisão ${B.revision} · Base desde ${fmt(C.START)}</p><div class="grid two">${tile('Treinos',B.sessions.length)}${tile('Check-ins',B.recovery.length)}${tile('Avaliações',B.body.length)}${tile('Catálogo',B.catalog.length)}</div>`)}${btn('Exportar backup JSON','backup','primary full')}${btn('Importar / mesclar backup','import','full')}${btn('Restaurar backup (substituição)','restore','full')}${recoveryPoints.preRestore?btn('Exportar cópia anterior à restauração','exportRestorePoint','full'):''}${go('Auditoria','Alterações e correções')}${card('<p class="muted">O backup contém dados pessoais. Guarde em local privado, por exemplo iCloud Drive. A exportação não é sincronização automática.</p>')}`+watchPreferencesPanel()}
function auditPage(){return `<h2>Auditoria</h2>${B.audit.slice().reverse().map(a=>card(`<b>${esc(a.type)}</b><p class="muted">${esc(a.at||'')}</p><p>${esc(a.reason||'')}</p><details><summary>Antes e depois</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify({before:a.before,after:a.after},null,2))}</pre></details>`)).join('')||'<p>Nenhuma alteração auditada.</p>'}`}
function checkpoints(){return `<h2>Recuperar treino</h2>${B.draft?card(`<b>Rascunho ativo · ${fmt(B.draft.date)}</b><p>${B.draft.exercises.length} exercícios</p>${btn('Continuar','goto','primary full','Meu treino')}${discardButton()}`):emptyState('Sem rascunho ativo','Inicie um treino ou restaure um checkpoint abaixo.','history')}${B.checkpoints.slice().reverse().map(c=>card(`<p>${esc(c.at||'')} · ${c.kind==='discarded'?'Descartado':'Cópia de rascunho'}</p><b>${fmt(c.draft?.date)} · ${c.draft?.exercises?.length||0} exercícios</b>${btn('Restaurar rascunho','checkpoint','full',c.id)}`)).join('')}`}
const screenDesign={
'Minhas fichas':['strength','orange','FICHAS'],'Editar ficha':['strength','orange','FICHAS'],'Selecionar exercício':['strength','orange','SELEÇÃO'],'Meu treino':['strength','orange','REGISTRO'],'Revisar treino':['check','orange','REVISÃO'],'Personalizar perfil':['user','blue','PERSONALIZAÇÃO'],'Distribuição muscular':['body','orange','DESEMPENHO'],'Evolução de força':['strength','orange','DESEMPENHO'],'Recordes pessoais':['trophy','yellow','DESEMPENHO'],'Histórico de treinos':['history','blue','REGISTROS'],'Consistência semanal':['calendar','green','FREQUÊNCIA'],'Composição corporal':['scale','blue','CORPO'],'Avaliação corporal':['scale','blue','REGISTRO'],'Recuperação':['pulse','green','RECUPERAÇÃO'],'Check-in':['pulse','green','REGISTRO'],'Minha academia':['strength','orange','ACADEMIA'],'Biblioteca de exercícios':['strength','orange','BIBLIOTECA'],'Cadastro aparelho':['strength','orange','CADASTRO'],'Meus objetivos':['target','orange','OBJETIVOS'],'Meta semanal':['calendar','green','OBJETIVOS'],'Relatório para o personal':['file','blue','RELATÓRIO'],'Meus dados':['shield','green','PRIVACIDADE'],'Auditoria':['file','blue','PRIVACIDADE'],'Recuperar treino':['history','blue','REGISTROS'],'Acessibilidade':['access','blue','PREFERÊNCIAS'],'Atualizações':['refresh','blue','MANUTENÇÃO']};
function decorateScreen(name,html){const d=screenDesign[name];if(!d)return html;const [icon,tone,section]=d;const heading=/<h2>([^<]*)<\/h2>/;const wrap=title=>'<div class="internal-heading v10-internal panel-'+tone+'"><div><span class="eyebrow">'+section+'</span><h2>'+title+'</h2></div><span class="panel-icon">'+panelIcon(icon)+'</span></div>';if(!heading.test(html))return wrap(esc(name))+html;return html.replace(heading,(_,title)=>wrap(title))}
function emptyState(title,description,icon='file'){return '<div class="empty-state"><span class="panel-icon">'+panelIcon(icon)+'</span><b>'+esc(title)+'</b><small>'+esc(description)+'</small></div>'}
function settingRow(title,description,on,action){return '<button class="setting-row" data-action="'+action+'" aria-pressed="'+(on?'true':'false')+'"><span><b>'+esc(title)+'</b><small>'+esc(description)+'</small></span><span class="setting-switch '+(on?'is-on':'')+'" aria-hidden="true">'+(on?'Ligado':'Desligado')+'</span></button>'}
function accessibilityPage(){return '<h2>Acessibilidade</h2>'+card(settingRow('Controles ampliados','Botões e campos maiores',!!B.preferences.large,'large')+settingRow('Fluxo contínuo de treino','Exibir todos os exercícios na mesma tela',B.preferences.continuousFlow!==false,'toggleContinuous')+settingRow('Modo foco','Menos estímulos; detalhes sob demanda',personalSettings(B).focus,'toggleFocus'))+'<p class="muted">Preferências opcionais, reversíveis e salvas no dispositivo.</p>'}
function safeGymPhoto(c){return typeof c?.photo==='string'&&c.photo.length<=120000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(c.photo)?'<img class="intel-photo" src="'+esc(c.photo)+'" alt="Foto de '+esc(c.name)+'" loading="lazy">':''}
async function compressGymPhoto(file){if(!file||file.size>12*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))throw Error('Selecione uma foto de até 12 MB');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const ratio=Math.min(1,480/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.8,.65,.5,.35,.2]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<=120000)return data}throw Error('Foto muito complexa; selecione outra')}finally{URL.revokeObjectURL(url)}}
function intelMetric(label,value,detail=''){return '<div class="intel-kpi"><small>'+esc(label)+'</small><strong>'+esc(String(value))+'</strong>'+(detail?'<small class="intel-delta">'+esc(detail)+'</small>':'')+'</div>'}
function intelHead(kicker,title,desc){return '<div class="intel-heading"><small class="v10-kicker">'+esc(kicker)+'</small><h3>'+esc(title)+'</h3><p class="muted">'+esc(desc)+'</p></div>'}
function intelGuide(kind,withAiGuide=true){const body=kind==='body',id=body?'intelJson':'intelRoutineJson',schema=body?{type:'silva-body-v1',date:today(),values:{weight:80,fat:20}}:{type:'silva-routine-v1',name:'Ficha exemplo',exercises:[{name:'Supino reto',group:'Peito',plan:[{load:20,reps:12,unit:'kg',warmup:false}]}]};return '<div class="intel-guide">'+(withAiGuide?'<ol><li>Envie '+(body?'sua avaliação Fitdays':'a ficha do treinador')+' à IA de sua preferência.</li><li>Use a instrução abaixo e copie a resposta.</li><li>Importe o arquivo ou cole o conteúdo e revise antes de salvar.</li></ol>'+btn('Copiar instrução para IA','intelPrompt','full',kind):'')+'<label for="'+id+'File">Selecionar arquivo JSON</label><input type="file" id="'+id+'File" accept=".json,application/json,text/plain"><label for="'+id+'">'+(withAiGuide?'Ou cole a resposta da IA':'Ou cole o JSON da ficha')+'</label><textarea id="'+id+'" rows="3" placeholder="Cole aqui a resposta estruturada"></textarea><details class="intel-model"><summary>Formato técnico (opcional)</summary><pre class="intel-code">'+esc(JSON.stringify(schema,null,2))+'</pre></details>'+btn(body?'Revisar avaliação':'Revisar ficha',body?'intelReview':'intelRoutineReview','primary full')+'</div>'}
const comparisonPeriods=['Semana','Mês','Trimestre','Ano'];
function currentPeriodComparison(){
  const date=view.intelCompareDate||today(),period=view.intelComparePeriod||'Semana';
  return {date,period,data:SilvaIntel.periodComparison(B,date,period)};
}
function comparisonRange(first,last){return fmt(first)+' a '+fmt(last)}
function comparisonNumber(value){return value==null?'—':num(value)}
function comparisonDelta(value){return (value>0?'+':'')+num(value)}
function reportApparatus(id){
  const match=B.catalog.find(c=>c.id===id);
  return match?.number?'Aparelho '+match.number:match?.name||id;
}
function volumeLabel(row){
  return row.unit+' × rep.'+(row.apparatus?' · '+reportApparatus(row.apparatus):'');
}
function strengthLabel(row){return row.name+' · '+reportApparatus(row.apparatus)+' · '+row.reps+' rep.'}
function strengthValue(point,unit){return num(point.load)+' '+unit+' · '+fmt(point.date)}
function comparisonTable(title,columns,rows){
  if(!rows.length)return '';
  return '<div class="comparison-table"><table><caption>'+esc(title)+'</caption><thead><tr>'+
    columns.map(col=>'<th scope="col">'+esc(col)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(([label,...cells])=>'<tr><th scope="row">'+esc(label)+'</th>'+
      cells.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const compositionLabels={weight:['Peso corporal','kg'],fat:['Gordura corporal','%'],lean:['Massa livre de gordura','kg']};
function comparisonBodyRows(b){
  return b.metrics.filter(m=>m.last!=null).map(m=>{
    const [label,unit]=compositionLabels[m.key];
    return [label+(m.estimated?' (estimada)':''),num(m.last)+' '+unit,m.delta==null?'—':comparisonDelta(m.delta)+' '+(m.key==='fat'?'p.p.':unit)];
  });
}
function comparisonMeasures(data){
  return [['Dias treinados',data.current.days,data.prior.days],['Sessões',data.current.sessions,data.prior.sessions],
    ['Séries de trabalho',data.current.sets,data.prior.sets],['Check-ins',data.recovery.length,data.priorRecovery]];
}
function intelComparisonPage(){
  const {date,period,data}=currentPeriodComparison(),latest=data.recovery[0],b=data.composition;
  const measureRows=comparisonMeasures(data),columns=['Indicador','Atual','Anterior'];
  return '<section id="intelComparison" class="card"><h3>Comparar períodos</h3><div class="grid two">'+
    '<div><label for="intelComparePeriod">Período</label><select id="intelComparePeriod">'+opt(comparisonPeriods,period)+'</select></div><div>'+
    field('Data de referência','intelCompareDate',date,'date')+'</div></div>'+
    '<div class="grid two comparison-ranges"><div><small>Atual</small><b>'+comparisonRange(data.start,data.end)+
    '</b></div><div><small>Anterior</small><b>'+comparisonRange(data.prevStart,data.prevEnd)+'</b></div></div>'+
    '<p class="muted">A janela anterior cobre o mesmo número de dias decorridos, limitada ao fim daquele período.</p>'+
    comparisonTable('Frequência e consistência',columns,measureRows)+
    (data.goal!=null?'<p>Meta semanal: '+num(data.goal)+' dias.</p>':'')+
    comparisonTable('Distribuição muscular',columns,data.muscles.map(r=>[r.group,r.current,r.prior]))+
    comparisonTable('Volume por unidade',['Unidade registrada','Atual','Anterior'],data.volume.map(r=>[
      volumeLabel(r),comparisonNumber(r.current),comparisonNumber(r.prior)]))+
    (data.volume.length?'<p class="muted">Carga registrada × repetições. As escalas de placas e pino são separadas por aparelho.</p>':'')+
    comparisonTable('Força comparável',['Exercício','Melhor atual','Melhor anterior','Variação'],data.strength.map(r=>[
      strengthLabel(r),strengthValue(r.current,r.unit),strengthValue(r.prior,r.unit),comparisonDelta(r.delta)+' '+r.unit]))+
    (data.strength.length?'<p class="muted">Comparações por exercício, aparelho, unidade e repetições. Séries convencionais sem aquecimento.</p>':
      '<p class="muted">Sem séries equivalentes em ambos os períodos.</p>')+
    '<h4>Recuperação autorrelatada</h4>'+(latest?'<p>'+fmt(latest.date)+' · '+Object.entries(recoveryLabels).map(([key,label])=>
      esc(label)+': '+esc(latest[key])).join(' · ')+'</p>':'<p class="muted">Sem check-ins no período atual.</p>')+
    comparisonTable('Composição corporal',['Medida','Última','Variação'],comparisonBodyRows(b))+
    (b.last?'<p class="muted">Avaliações de '+comparisonRange(b.first,b.last)+'. Massa livre de gordura pode ser estimada.</p>':
      '<p class="muted">Sem avaliações no período atual.</p>')+
    '<div class="grid two">'+btn('Exportar relatório','exportPeriodReport','full')+
    (navigator.share?btn('Compartilhar relatório','sharePeriodReport','full'):'')+'</div></section>';
}
function periodReportText(report){
  const {data,period}=report,latest=data.recovery[0];
  const lines=['Agente Silva — comparação de desempenho',period,
    'Atual: '+comparisonRange(data.start,data.end),'Anterior: '+comparisonRange(data.prevStart,data.prevEnd),'',
    ...comparisonMeasures(data).map(([label,current,prior])=>label+': '+current+' atual; '+prior+' anterior')];
  if(data.goal!=null)lines.push('Meta semanal: '+num(data.goal)+' dias.');
  lines.push('','Séries por grupo muscular',...data.muscles.map(r=>r.group+': '+r.current+' atual; '+r.prior+' anterior'),
    '','Volume por unidade',...data.volume.map(r=>volumeLabel(r)+': '+comparisonNumber(r.current)+' atual; '+comparisonNumber(r.prior)+' anterior'),
    '','Força comparável',...data.strength.map(r=>strengthLabel(r)+': '+strengthValue(r.current,r.unit)+' atual; '+
      strengthValue(r.prior,r.unit)+' anterior; variação '+comparisonDelta(r.delta)+' '+r.unit),
    '','Recuperação autorrelatada',latest?fmt(latest.date)+' · '+Object.entries(recoveryLabels).map(([key,label])=>label+': '+latest[key]).join(' · '):
      'Sem check-ins no período atual',
    '','Composição corporal',...(data.composition.last?comparisonBodyRows(data.composition).map(row=>row.join(' · ')):
      ['Sem avaliações no período atual.']),
    '','Método: janela anterior de duração equivalente, limitada pelo calendário. Volume sem conversão de unidades. Força: mesmo exercício, aparelho, unidade e repetições, sem aquecimento ou técnicas especiais. Sem inferência causal.');
  return lines.join('\n');
}
function intelPage(){const I=SilvaIntel,tab=view.intelTab||'comparison',sg=n=>n==null?'—':(n>0?'+':'')+num(n),metric=intelMetric;let content='';
if(tab==='comparison')content=intelComparisonPage();
if(tab==='week'){const w=I.week(B,today()),max=Math.max(1,...w.daily.map(x=>x.sets||0));content=card(intelHead('RESUMO EXECUTIVO','Minha semana',fmt(w.start)+' a '+fmt(w.end)+' · mesmos dias da semana anterior')+'<div class="intel-kpis">'+metric('Dias treinados',w.current.days+(w.goal?' / '+w.goal:''),'Anterior: '+w.prior.days)+metric('Séries de trabalho',w.current.sets,sg(w.current.sets-w.prior.sets)+' vs. anterior')+metric('Recordes superados',w.records,'Marcas comparáveis')+metric('Sessões',w.current.sessions,'Anterior: '+w.prior.sessions)+'</div><h3>Ritmo diário</h3><div class="intel-weekchart" role="img" aria-label="Séries por dia: '+esc(w.daily.map(d=>fmt(d.date)+': '+(d.sets??'futuro')).join('; '))+'">'+w.daily.map((d,i)=>'<div><b>'+(d.sets??'—')+'</b><span class="intel-column"><i style="height:'+(d.sets==null?0:d.sets/max*100)+'%"></i></span><small>'+['S','T','Q','Q','S','S','D'][i]+'</small></div>').join('')+'</div><p class="muted">Recordes exigem marca anterior comparável. Dias futuros não contabilizados.</p>')}
if(tab==='strength'){const p=I.progress(selectedSessions()).sort((a,b)=>b.points.length-a.points.length||a.name.localeCompare(b.name)),comp=p.filter(r=>r.delta!==null),top=comp[0]||p[0],stable=comp.filter(r=>r.trend==='Carga estável').length;content=periodUI()+card(intelHead('PROGRESSÃO','Força comparável','Mesmo exercício, aparelho, unidade e repetições.')+'<div class="intel-kpis">'+metric('Em alta',comp.filter(r=>r.delta>0).length)+metric('Em queda',comp.filter(r=>r.delta<0).length)+metric('Carga estável',stable)+metric('Comparações',comp.length)+'</div>')+(top?card(intelHead('DESTAQUE',top.name,top.unit+' × '+top.reps+' repetições · '+top.trend)+'<div class="intel-kpis">'+metric('Última carga',num(top.last)+' '+top.unit)+metric('Variação',top.percent==null?'—':sg(top.percent)+'%')+'</div>'+line(top.points)):card('<p class="muted">Sem séries comparáveis no período.</p>'))+card('<h3>Todos os registros comparáveis</h3>'+p.map(r=>'<details class="intel-detail"><summary><b>'+esc(r.name)+'</b><small>'+esc(r.unit)+' × '+r.reps+' · '+esc(r.trend)+' · '+sg(r.percent)+(r.percent==null?'':'%')+'</small></summary><div class="intel-kpis">'+metric('Última carga',num(r.last))+metric('Melhor carga',num(r.best))+'</div>'+line(r.points)+'</details>').join('')+'<p class="muted">Exclui aquecimento, combinações e técnicas especiais. Carga estável: quatro datas em pelo menos 14 dias; não significa estagnação fisiológica.</p>')}
if(tab==='muscle'){const w=I.week(B,today()),max=Math.max(1,...w.rows.flatMap(r=>[r.current,r.prior]));content=card(intelHead('DISTRIBUIÇÃO','Volume muscular','Comparação com os mesmos dias da semana anterior')+map(w.rows.filter(r=>r.current>0).map(r=>r.group),'Todos',Object.fromEntries(w.rows.map(r=>[r.group,r.current])))+'<div class="intel-legend"><span><i></i>Atual</span><span><i></i>Anterior</span></div>'+w.rows.slice().sort((a,b)=>b.current-a.current).map(r=>'<div class="intel-muscle"><div class="row"><b>'+esc(r.group)+'</b><small>'+r.current+' / '+r.prior+' · Δ '+sg(r.current-r.prior)+'</small></div><div class="intel-track"><i style="width:'+r.current/max*100+'%"></i></div><div class="intel-track prior"><i style="width:'+r.prior/max*100+'%"></i></div></div>').join('')+'<p class="muted">O mapa mostra apenas o volume atual relativo; grupos primários cadastrados, não recuperação muscular.</p>')}
if(tab==='body'){const b=I.body(B),labels={weight:['Peso','kg'],fat:['Gordura corporal','%'],lean:['Massa livre de gordura','kg']};content=card(intelHead('COMPOSIÇÃO','Recomposição corporal',b.first?fmt(b.first)+' a '+fmt(b.last):'Sem avaliações confirmadas')+'<div class="intel-kpis">'+b.metrics.map(m=>metric(labels[m.key][0],m.last==null?'—':num(m.last)+' '+labels[m.key][1],m.delta==null?'Sem comparação':sg(m.delta)+' '+(m.key==='fat'?'p.p.':'kg')+' no período')).join('')+'</div>')+card(intelHead('DESEMPENHO','Força no mesmo intervalo','Comparações de cargas com as mesmas condições registradas.')+'<div class="intel-kpis">'+metric('Comparações',b.tracks)+metric('Em alta',b.up)+metric('Em queda',b.down)+'</div><p class="muted">Massa livre de gordura pode ser estimada; não equivale a músculo. Associação descritiva, sem inferência causal.</p>'+btn('Registrar avaliação','bodyForm','full'))}
if(tab==='gym'){const all=I.progress(B.sessions),q=normalizeExercise(view.intelGymQuery||''),rows=B.catalog.filter(c=>normalizeExercise([c.name,c.number,c.type,...(c.aliases||[])].join(' ')).includes(q));content=card(intelHead('CATÁLOGO LOCAL','Minha academia digital',rows.length+' aparelhos encontrados')+field('Buscar nome, número ou tipo','intelGymQuery',view.intelGymQuery||'')+btn('Pesquisar','intelGymSearch','full'))+'<div class="intel-gym-grid">'+rows.map(c=>{const p=all.filter(r=>JSON.parse(r.key)[0]===c.id).sort((a,b)=>b.points.at(-1).date.localeCompare(a.points.at(-1).date)),last=p[0];return '<article class="intel-gym-card">'+(safeGymPhoto(c)||'<div class="intel-photo-placeholder" aria-label="Sem foto">'+panelIcon('strength')+'</div>')+'<small>'+esc([c.number?'Nº '+c.number:'',c.group].filter(Boolean).join(' · '))+'</small><b>'+esc(c.name)+'</b><small>'+esc(c.type||'')+'</small><strong>'+esc(last?num(last.last)+' '+last.unit+' × '+last.reps:'Sem carga registrada')+'</strong><small>'+esc(last?'Última referência · '+fmt(last.points.at(-1).date):'')+'</small>'+btn('Ver aparelho','catalogForm','full',c.id)+'</article>'}).join('')+'</div>'+(!rows.length?card('<p>Nenhum aparelho encontrado.</p>'):'')+btn('Abrir catálogo completo','goto','full','Minha academia')}
if(tab==='ai'){content=card(intelHead('PRIVACIDADE','Sua IA, seus dados','Nenhum envio automático. Compartilhe somente se desejar.')+'<h3>Analisar meus treinos</h3><p class="muted">1. Escolha o período. 2. Exporte o arquivo. 3. Envie à IA de sua preferência para análise.</p>'+periodUI()+btn('Exportar treino para IA','intelExport','primary full')+aiConnectPanel())+card('<details class="intel-workflow" '+(view.intelPending?'open':'')+'><summary>Importar avaliação Fitdays</summary>'+intelGuide('body')+(view.intelPending?'<div class="notice"><b>Revisão · '+fmt(view.intelPending.date)+'</b>'+Object.entries(view.intelPending.values).map(([k,v])=>'<p>'+esc(bodyFields[k][0])+': '+num(v)+' '+esc(bodyFields[k][1])+'</p>').join('')+'<p>'+esc(view.intelPending.notes)+'</p>'+btn('Confirmar avaliação','intelConfirm','primary full')+btn('Cancelar','intelCancel','full')+'</div>':'')+'</details>')+card('<details class="intel-workflow"><summary>Importar ficha do treinador</summary>'+intelGuide('routine')+'</details>')}
return '<section class="intel-hub"><div class="intel-hero"><small class="v10-kicker">PERFORMANCE INTELLIGENCE</small><h2>Central de inteligência</h2><small>Seus dados. Suas decisões.</small></div><div class="intel-tabs" aria-label="Módulos de inteligência">'+[['comparison','Comparar','report'],['week','Semana','calendar'],['strength','Força','strength'],['muscle','Músculos','body'],['body','Corpo','scale'],['gym','Academia','strength'],['ai','IA','file']].map(([k,n,i])=>'<button data-action="intelTab" data-arg="'+k+'" aria-pressed="'+(tab===k)+'" class="'+(tab===k?'active':'')+'">'+panelIcon(i)+'<span>'+n+'</span></button>').join('')+'</div>'+content+'</section>'}
function mainSection(name){
  if(['Hoje','Treinar','Evolução','Perfil'].includes(name))return name;
  if(['Minha academia','Cadastro aparelho','Biblioteca de exercícios'].includes(name))return 'Academia';
  if(['Minhas fichas','Editar ficha','Selecionar exercício','Meu treino','Revisar treino','Recuperar treino'].includes(name))return 'Treinar';
  if(evoItems.includes(name)||['Avaliação corporal','Check-in'].includes(name))return 'Evolução';
  return 'Perfil';
}
function render(){if(!B)return;const began=performance.now();document.body.classList.toggle('large',!!B.preferences.large);document.body.classList.toggle('focus-mode',personalSettings(B).focus);document.body.classList.toggle('training-screen',screen==='Meu treino');document.body.classList.toggle('library-screen',screen==='Biblioteca de exercícios');const area=mainSection(screen);
  document.querySelectorAll('.bottom-nav button').forEach(button=>{
    const active=button.dataset.go===area;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });let pages={'Minhas fichas':routinePage,'Editar ficha':routineEditor,'Selecionar exercício':routinePicker,'Hoje':home,'Treinar':trainingHub,'Meu treino':training,'Revisar treino':review,'Evolução':evolution,'Central de inteligência':intelPage,'Perfil':profile,'Personalizar perfil':personalPage,'Distribuição muscular':dist,'Evolução de força':strength,'Recordes pessoais':records,'Histórico de treinos':history,'Consistência semanal':consistency,'Composição corporal':body,'Avaliação corporal':bodyForm,'Recuperação':recovery,'Check-in':recForm,'Minha academia':catalog,'Biblioteca de exercícios':libraryPage,'Cadastro aparelho':catalogForm,'Meus objetivos':goals,'Meta semanal':goalWeek,'Relatório para o personal':report,'Meus dados':dataPage,'Auditoria':auditPage,'Recuperar treino':checkpoints,'Acessibilidade':accessibilityPage,'Atualizações':updatePage};$('#screen').dataset.page=screen;$('#screen').dataset.area=area;$('#screen').classList.toggle('internal-screen',!!screenDesign[screen]);$('#screen').innerHTML=contextualNav(screen)+decorateScreen(screen,(pages[screen]||home)());timerTick();if(screen==='Minha academia')void refreshGymCoverage();if(window.__silvaMetrics)window.__silvaMetrics.push(performance.now()-began);syncAutomaticFigures();}
timerTickHandle=setInterval(timerTick,500);document.addEventListener('visibilitychange',timerTick);window.addEventListener('pageshow',timerTick);function download(name,text,type='application/json'){let u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}let importMode='import';async function action(a,arg,trigger){let i=Number(arg),d=B.draft;switch(a){case 'intelPrompt':{const body=arg==='body',schema=body?{type:'silva-body-v1',date:'AAAA-MM-DD',values:{weight:80,fat:20}}:{type:'silva-routine-v1',name:'Nome da ficha',exercises:[{name:'Nome do exercício',group:'Peito',plan:[{load:20,reps:12,unit:'kg',warmup:false}]}]};const text='Transcreva exclusivamente os valores reais do documento fornecido, sem inventar dados ou prescrever exercícios. Devolva apenas JSON válido, no formato abaixo. Os valores do exemplo são ilustrativos, substitua por dados reais. '+(body?'Campos permitidos: '+Object.keys(bodyFields).join(', ')+'. Omitir medidas ausentes.':'Grupos: '+C.groups.join(', ')+'. Unidades: '+C.units.join(', ')+'. Se faltar carga, repetição ou unidade, peça confirmação em vez de inventar.')+'\n'+JSON.stringify(schema,null,2);try{await navigator.clipboard.writeText(text);notify('Instrução copiada.')}catch{download('silva-instrucao-ia.txt',text,'text/plain');notify('Instrução exportada em arquivo.')}break}case 'intelGymSearch':view.intelGymQuery=read('intelGymQuery');render();break;case 'intelRoutineReview':{const p=SilvaIntel.parseRoutine(read('intelRoutineJson'),B.catalog,C.groups,C.units);view.newRoutine=true;view.routineEdit={id:C.id('ROT'),name:p.name,version:1,updatedAt:new Date().toISOString(),exercises:p.exercises,versions:[]};nav('Editar ficha');notify('Revise todos os exercícios e salve somente se corresponderem à prescrição.');break}case 'exportPeriodReport':case 'sharePeriodReport':{
  const report=currentPeriodComparison(),text=periodReportText(report);
  const name='silva-comparacao-'+report.date+'.txt',file=new File([text],name,{type:'text/plain'});
  if(a==='sharePeriodReport'&&navigator.share&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:'Agente Silva — comparação de desempenho'});break}
    catch(error){if(error.name==='AbortError')break}
  }
  download(name,text,'text/plain');
  break;
}case 'intelTab':view.intelTab=arg;view.intelPending=null;render();break;case 'intelExport':download('silva-analise-ia.json',JSON.stringify(aiConnectData(),null,2));break;case 'aiShare':{const text=JSON.stringify(aiConnectData(),null,2);const file=new File([text],'silva-analise-ia.json',{type:'application/json'});if(navigator.share&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Agente Silva — análise de treino'})}catch(e){if(e.name!=='AbortError'){download(file.name,text);notify('Compartilhamento indisponível; arquivo exportado.')}}}else{download(file.name,text);notify('Arquivo exportado. Anexe manualmente no ChatGPT.')}break}case 'repBulkAll':await repBulkAdd(true);break;case 'repBulkAdd':await repBulkAdd();break;case 'repReverseFilter':view.repReverseQuery=read('repReverseQuery');render();break;case 'repReverseAdd':await repReverseAdd(arg);break;case 'repAuditExport':await repAuditExport();break;case 'repPreview':await repPreview();break;case 'repInstall':await repInstall();break;case 'repInstallAll':await repInstall(true);break;case 'visualPackExport':await visualPackExport();break;case 'visualPackReview':{const rows=await visualPackRead($('#visualPackFile')?.files?.[0]);const names=[...new Set(rows.map(r=>r.name))];if(!confirm('Instalar '+rows.length+' figuras autorizadas para '+names.length+' exercícios? Figuras existentes nas mesmas posições serão substituídas. Confira as variantes: '+names.slice(0,8).join('; ')+(names.length>8?' …':'')))return;await visualPackRestore(rows);render();notify('Pacote instalado: '+rows.length+' figuras.');break}case 'visualRemove':{if(!masterById(arg)||!confirm('Remover as imagens salvas e pausar o download automático para este exercício?'))return;await removeVisualFigures(arg);break}case 'visualDictate':{const e=d?.exercises[i];if(!e)throw Error('Exercício indisponível');const t=SilvaVisual.parseDictation(read('dictate-'+i),C.units);if(!confirm('Adicionar série planejada: '+referenceText(t)+'? Confirme a realização separadamente.'))return;await edit(b=>{b.draft.exercises[i].sets.push({...t,warmup:false,done:false})});render();break}case 'intelReview':view.intelPending=null;{const p=SilvaIntel.parseBody(read('intelJson'),bodyFields,C.dateOK);if(B.body.some(x=>x.date===p.date))throw Error('Já existe avaliação nesta data.');view.intelPending=p;render();}break;case 'intelCancel':view.intelPending=null;render();break;case 'intelConfirm':{const p=view.intelPending;if(!p||!confirm('Salvar somente os valores revisados?'))return;await edit(b=>{if(b.body.some(x=>x.date===p.date))throw Error('Data duplicada');const r={...p,id:C.id('BODY')};b.body.push(r);audit(b,'Avaliação corporal',null,r,'Importação IA revisada pelo usuário')});view.intelPending=null;render();notify('Avaliação salva localmente.');break}case 'classicMode':view.classicMode=true;render();break;
case 'continuousMode':await edit(b=>b.preferences.continuousFlow=true);view.classicMode=false;view.advanced=false;render();break;
case 'saveRoutineWeek':{
  const week=routineWeekDays.map((_,index)=>read('routineWeekDay'+index)||null);
  await edit(b=>{
    const active=routines(b).filter(r=>!r.archived).map(r=>r.id);
    if(week.some(id=>id&&!active.includes(id)))throw Error('Ficha indisponível na agenda.');
    b.preferences.routineWeek=week;
  });
  render();
  $('.routine-workspace:has(#routineWeekDay0)').open=true;
  notify('Agenda semanal salva.');
  break;
}
case 'routineBulkSelectAll':{
  const exercises=view.routineEdit.exercises,all=exercises.every(e=>routineBatchSelection.has(e));
  for(const e of exercises){
    if(all)routineBatchSelection.delete(e);
    else routineBatchSelection.add(e);
  }
  renderRoutineBatch();
  break;
}
case 'routineBulkApplyRest':case 'routineBulkReplicate':{
  const exercises=view.routineEdit.exercises.filter(e=>routineBatchSelection.has(e));
  if(!exercises.length)throw Error('Selecione exercícios para editar em lote.');
  if(a==='routineBulkApplyRest'){
    const raw=read('routineBatchRest'),seconds=Number(raw);
    if(!raw.trim()||!Number.isInteger(seconds)||seconds<0||seconds>3600)throw Error('Informe de 0 a 3600 segundos.');
    for(const e of exercises)e.restSeconds=seconds;
  }else{
    const count=Number(read('routineBatchCopies'));
    if(!Number.isInteger(count)||count<1||count>20)throw Error('Informe de 1 a 20 cópias.');
    const last=exercises.map(e=>{
      const set=e.plan.at(-1);
      if(!set)throw Error('Todos os exercícios selecionados precisam de uma última série.');
      quickValid(set,C.units);
      return set;
    });
    exercises.forEach((e,index)=>{e.plan.push(...Array.from({length:count},()=>C.clone(last[index])))});
  }
  renderRoutineBatch();
  notify('Alteração aplicada a '+exercises.length+' exercícios.');
  break;
}
case 'duplicateRoutine':{
  const current=routines().find(r=>r.id===arg&&!r.archived);
  if(!current)throw Error('Ficha indisponível.');
  const name=prompt('Nome para a cópia da ficha',current.name+' (cópia)')?.trim();
  if(name==null)return;
  if(!name)throw Error('Informe um nome.');
  await edit(b=>{
    if(routines(b).some(r=>!r.archived&&normalizeExercise(r.name)===normalizeExercise(name)))throw Error('Nome de ficha já utilizado.');
    const original=routines(b).find(r=>r.id===arg&&!r.archived);
    if(!original)throw Error('Ficha indisponível.');
    const copy={...C.clone(original),id:C.id('ROT'),name,version:1,updatedAt:new Date().toISOString(),versions:[]};
    b.routines.push(copy);
    audit(b,'Ficha duplicada',{id:original.id},{id:copy.id},'Cópia explícita');
  });
  render();
  notify('Ficha duplicada.');
  break;
}
case 'restoreRoutineVersion':{
  const opened=view.routineEdit;
  if(!opened||!confirm('Recuperar esta versão da ficha como uma nova versão?'))return;
  await edit(b=>{
    const index=routines(b).findIndex(r=>r.id===opened.id&&!r.archived),current=routines(b)[index];
    if(!current||current.version!==opened.version)throw Error('Ficha alterada. Reabra a edição.');
    const source=current.versions.find(v=>v.version===i);
    if(!source)throw Error('Versão anterior indisponível.');
    if(routines(b).some(r=>r.id!==current.id&&!r.archived&&normalizeExercise(r.name)===normalizeExercise(source.name)))
      throw Error('Já existe outra ficha com o nome desta versão.');
    const {versions,...snapshot}=current;
    b.routines[index]={...current,name:source.name,exercises:C.clone(source.exercises),version:current.version+1,
      updatedAt:new Date().toISOString(),versions:[...versions,C.clone(snapshot)]};
    audit(b,'Versão recuperada',{id:current.id,version:source.version},{id:current.id,version:current.version+1},'Recuperação explícita');
  });
  view.routineEdit=null;
  nav('Minhas fichas');
  notify('Versão recuperada.');
  break;
}
case 'newRoutine':view.newRoutine=true;view.routineEdit={id:C.id('ROT'),name:'',version:1,updatedAt:new Date().toISOString(),exercises:[],versions:[]};nav('Editar ficha');break;
case 'flowRoutinePicker':openFlowPicker('flowRoutine');break;
case 'flowPicker':openFlowPicker('flowWorkout');break;
case 'flowToggle':{
  const selected=view.flowSelected,next=!selected.includes(arg);
  view.flowSelected=next?[...selected,arg]:selected.filter(key=>key!==arg);
  const choice=$('.flow-choice[data-arg="'+CSS.escape(arg)+'"]');
  if(choice){
    choice.classList.toggle('active',next);
    choice.setAttribute('aria-pressed',String(next));
    choice.querySelector('span').textContent=next?'✓':'＋';
  }
  const apply=$('#screen [data-action="flowApply"]');
  apply.disabled=!view.flowSelected.length;
  apply.textContent=flowSelectionText();
  break;
}
case 'flowFavoriteFilter':view.flowFavorites=!view.flowFavorites;render();break;
case 'flowApply':{const list=view.flowSelected||[],routine=view.pickerMode==='flowRoutine',picked=[];if(!list.length)throw Error('Selecione os exercícios.');if(!routine&&!B.draft)throw Error('Treino indisponível.');await edit(b=>{const existing=new Set((routine?view.routineEdit.exercises:b.draft.exercises).map(e=>e.catalogId));for(const key of list){const c=routinePick(key,b);if(existing.has(c.catalogId))continue;existing.add(c.catalogId);picked.push(c);if(!routine)b.draft.exercises.push({...c,sets:[]})}if(!routine)selectActive(b,Math.max(0,b.draft.exercises.length-picked.length))});if(routine)view.routineEdit.exercises.push(...picked.map(c=>({...c,plan:[]})));view.flowSelected=[];if(!routine){view.classicMode=false;view.advanced=false;view.active=resumeIndex(B.draft)}nav(routine?'Editar ficha':'Meu treino');if(!routine&&picked.length)document.getElementById('flow-ex-'+view.active)?.scrollIntoView({block:'start'});break}
case 'flowJump':await jumpFlow(i);break;
case 'flowFigure':{
  const {exercise}=flowExerciseTarget(d,arg),id=visualMaster(exercise);
  const slot=trigger.closest('.flow-figure-slot');
  const installed=slot.querySelector('.has-visual');
  const photo=slot.querySelector('.intel-photo[data-photo-ready]');
  const picture=installed?visualReference(id,'training'):photo?.outerHTML||(id?visualReference(id):'');
  if(picture)openFlowDialog(exercise.name,picture,trigger);
  break;
}
case 'flowRestEdit':case 'flowEquipment':case 'flowCombo':{
  const {exercise}=flowExerciseTarget(d,arg);
  flowEditDialog(a,exercise,arg,trigger);
  break;
}
case 'flowRestMinus':case 'flowRestPlus':{
  const {index}=flowExerciseTarget(d,arg),delta=a==='flowRestMinus'?-15:15;
  await edit(b=>{
    const {exercise}=flowExerciseTarget(b.draft,arg);
    const next=Math.max(0,Math.min(3600,restSeconds(exercise)+delta));
    setWorkoutInterval(exercise,next);
  });
  const selector='#flow-ex-'+index+' [data-action="'+a+'"]:not(:disabled)';
  refreshFlow(index,$(selector)?selector:'#flow-ex-'+index+' [data-action="flowRestEdit"]');
  break;
}
case 'adjustRest':{
  if(![-15,15].includes(i))break;
  await edit(b=>adjustRest(timing(b.draft),i));
  refreshFlow(null,'#flowRestActions:not([hidden]) [data-arg="'+i+'"]');
  break;
}
case 'flowReplace':{
  const {exercise,index}=flowExerciseTarget(d,arg),q=quickByExercise(d,index);
  if(exercise.sets.some(t=>t.done!==false)||String(q.load||'').trim()||String(q.reps||'').trim()||q.warmup)
    throw Error('Preserve as séries já registradas.');
  await edit(b=>selectActive(b,index));
  view.active=index;
  openRoutinePicker('replace');
  break;
}
case 'flowClassicExercise':await edit(b=>selectActive(b,i));view.active=i;view.classicMode=true;view.advanced=false;render();break;
case 'flowAddSet':await edit(b=>{b.draft.exercises[i].sets.push(blankSet(habitualUnit(b.draft,i)));selectActive(b,i)});view.active=i;render();document.querySelector('[data-flow-set="'+i+':'+(B.draft.exercises[i].sets.length-1)+':load"]')?.focus({preventScroll:true});break;
case 'flowRepeat':{const last=d.exercises[i]?.sets.at(-1);if(!last)throw Error('Adicione uma série primeiro.');quickValid(last,C.units);const raw=prompt('Quantas séries iguais deseja acrescentar? (1 a 20)','2');if(raw===null)return;const n=Number(raw);if(!Number.isInteger(n)||n<1||n>20)throw Error('Informe um número de 1 a 20.');await edit(b=>b.draft.exercises[i].sets.push(...repeatPlanned(last,n)));render();break}
case 'flowRemoveSet':{const [x,y]=arg.split(':').map(Number);if(!confirm('Excluir esta série do rascunho?'))return;await edit(b=>b.draft.exercises[x].sets.splice(y,1));render();break}
case 'toggleWorkoutFocus':{
  await edit(b=>b.preferences.workoutFocus=!workoutFocus());
  render();
  if(workoutFocus())scrollFocusedWorkout(true);
  else $('[data-action="toggleWorkoutFocus"]')?.focus();
  break;
}
case 'toggleWorkoutWake':{
  if(!navigator.wakeLock?.request)break;
  await edit(b=>b.preferences.workoutWake=b.preferences.workoutWake!==true);
  render();
  $('.flow-settings').open=true;
  $('[data-action="toggleWorkoutWake"]')?.focus({preventScroll:true});
  void syncWorkoutWake();
  break;
}
case 'flowUndo':{
  const [x,y]=arg.split(':').map(Number);
  await edit(b=>undoFlowConfirmation(b.draft,x,y));
  view.active=x;
  refreshFlow(x,'[data-action="flowConfirm"][data-arg="'+arg+'"]');
  notify('Confirmação desfeita.');
  break;
}
case 'flowConfirm':{
  const [x,y]=arg.split(':').map(Number),e=d.exercises[x],t=e?.sets[y];
  if(!t)return;
  const v=quickValid(t,C.units);
  await edit(b=>{
    const draft=b.draft,exercise=draft.exercises[x],set=exercise.sets[y],was=set.done===true;
    Object.assign(set,{load:v.load,reps:v.reps,done:true});
    if(!was&&!set.confirmedAt)afterSet(draft,exercise,set);
    const next=!was&&workoutFocus()&&watchPreferences(b.preferences).expand&&exercise.sets.every(series=>series.done===true)?
      flowPending(draft,(x+1)%draft.exercises.length):null;
    selectActive(b,next?.index??x);
  });
  view.active=resumeIndex(B.draft);
  if(view.active!==x){render();scrollFocusedWorkout(true)}
  else refreshFlow(x,'[data-action="flowConfirm"][data-arg="'+arg+'"]');
  notify('Série confirmada.');
  break;
}

case 'watchChoice':{
  const [target,choice]=arg.split(':');
  if(!watchPreferences().enabled)break;
  await edit(b=>{
    const now=Date.now();
    if(target==='next'){
      if(b.draft)throw Error('Já existe um treino ativo.');
      if(choice==='undoStart')delete b.preferences.nextWorkoutWatch;
      else if(['start','without','later'].includes(choice))b.preferences.nextWorkoutWatch={action:choice,at:now};
      return;
    }
    const session=b.draft?.id===target&&!b.sessions.some(s=>s.id===target)?b.draft:b.sessions.find(s=>s.id===target);
    if(!session)throw Error('Sessão indisponível.');
    L.watchAction(session,choice,now);
  });
  render();
  break;
}
case 'saveWatchPrefs':{
  const preferences=Object.fromEntries(Object.keys(watchDefaults).map(key=>[key,$('#watch-pref-'+key).checked]));
  await edit(b=>{b.preferences.workoutReminders=preferences;if(!preferences.enabled)delete b.preferences.nextWorkoutWatch});
  render();
  notify('Preferências de treino salvas.');
  break;
}
case 'exerciseFinish':
case 'exerciseReopen':{
  const {exercise,index}=flowExerciseTarget(d,arg);
  if(B.sessions.some(s=>s.id===d.id))throw Error('Este treino já está no histórico.');
  const q=quickByExercise(d,index);
  if(a==='exerciseFinish'&&(String(q.load??'').trim()||String(q.reps??'').trim()||q.warmup))
    throw Error('Registre ou limpe a série avulsa antes de concluir.');
  const count=doneCount(exercise),partial=count===0||count<exercise.sets.length;
  if(a==='exerciseFinish'&&partial&&!confirm(count?
    'Concluir parcialmente? As séries pendentes continuarão sem confirmação.':
    'Marcar este exercício como não realizado?'))break;
  await edit(b=>{
    const target=flowExerciseTarget(b.draft,arg).exercise,now=Date.now();
    if(a==='exerciseReopen'){
      L.reopen(target,now);
      selectActive(b,index);
    }else L.complete(b.draft,target,now,partial);
  });
  if(a==='exerciseReopen')view.active=index;
  render();
  const focus=$('#flow-ex-'+index+' [data-action="'+(a==='exerciseReopen'?'exerciseFinish':'exerciseReopen')+'"]');
  focus?.focus({preventScroll:true});
  if(focus){
    const {top,bottom}=focus.getBoundingClientRect(),dock=$('#flowDock');
    if(top<64||bottom>(dock?.getBoundingClientRect().top??innerHeight-80)){
      focus.scrollIntoView({block:'center'});
    }
  }
  notify(a==='exerciseReopen'?'Exercício reaberto.':count?'Exercício encerrado.':'Exercício registrado como não realizado.');
  break;
}
case 'lifecycleJump':
  if(flowEnabled())await jumpFlow(i);
  else{await edit(b=>selectActive(b,i));view.active=i;render()}
  break;

case 'flowFinish':{const p=flowPartial(d);if(p.omitted||p.empty){if(!confirm('Concluir somente '+p.n+' séries confirmadas? '+p.omitted+' séries não realizadas e '+p.empty+' exercícios sem registro ficarão fora do histórico. A cópia integral ficará em Recuperar treino.'))return;const original=C.clone(d);const next=C.clone(d);
  next.omittedExercises=next.exercises.filter(e=>!e.sets.some(t=>t.done===true)).map(e=>({name:e.name,pending:e.sets.length}));
  for(const exercise of next.exercises) if(exercise.sets.some(t=>t.done!==true)) L.complete(next,exercise,Date.now(),true);
  next.exercises=next.exercises.filter(e=>e.sets.some(t=>t.done===true)).map(e=>({...e,sets:e.sets.filter(t=>t.done===true)}));delete next.quick;next.activeIndex=0;const temp=B;let s;try{B={...B,draft:next};s=normalizedDraft()}finally{B=temp}finishClock(s);await edit(b=>{if(b.sessions.some(x=>x.id===s.id))throw Error('Use a revisão para corrigir um treino existente.');b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:original,kind:'discarded'});b.sessions.push(s);audit(b,'Treino confirmado',null,s.id,'Conclusão parcial autorizada');b.draft=null});view.justSaved=s.id;nav('Treinar');notify('Treino parcial salvo.');break}if(B.sessions.some(s=>s.id===d.id)){nav('Revisar treino');break}const s=normalizedDraft();finishClock(s);await edit(b=>{b.sessions.push(s);audit(b,'Treino confirmado',null,s.id,'Registro local');b.draft=null});view.justSaved=s.id;nav('Treinar');notify('Treino salvo no dispositivo.');break}
case 'flowUpdateRoutine':{const s=B.sessions.find(x=>x.id===arg);if(!s||!confirm('Criar nova versão da ficha com os exercícios e séries deste treino? O histórico e versões anteriores serão preservados.'))return;await edit(b=>routineVersionFromSession(b,s));view.justSaved=null;nav('Minhas fichas');notify('Nova versão da ficha salva.');break}
case 'flowDismiss':view.justSaved=null;render();break;
case 'routineRepeat':{preserveRoutineName();const e=view.routineEdit.exercises[i],last=e?.plan.at(-1);if(!last)throw Error('Adicione uma série primeiro.');quickValid(last,C.units);const raw=prompt('Quantas séries iguais deseja acrescentar? (1 a 20)','2');if(raw===null)return;const n=Number(raw);if(!Number.isInteger(n)||n<1||n>20)throw Error('Informe um número de 1 a 20.');e.plan.push(...Array.from({length:n},()=>C.clone(last)));render();break}
case 'toggleContinuous':await edit(b=>b.preferences.continuousFlow=b.preferences.continuousFlow===false);view.classicMode=false;render();break;case 'savePersonal':{const p=cleanPersonal(read('personalName'),read('personalGym'),read('personalAvatar'),$('#personalFocus')?.checked);await edit(b=>{b.preferences={...b.preferences,personal:p}});nav('Perfil');notify('Preferências salvas localmente.');break}case 'toggleFocus':await edit(b=>{const p=personalSettings(b);b.preferences={...b.preferences,personal:{...p,focus:!p.focus}}});render();break;case 'contextBack':if(['Avaliação corporal','Check-in','Cadastro aparelho','Personalizar perfil','Meta semanal','Editar ficha'].includes(screen)&&!confirm('Voltar sem salvar alterações desta tela?'))return;nav(arg);break;case 'checkUpdate':await checkUpdate();break;case 'applyUpdate':await applyUpdate();break;case 'exportUpdatePoint':await exportUpdatePoint();break;case 'exportRestorePoint':{const p=await readUpdatePoint('preRestore');if(!p)throw Error('Nenhuma restauração anterior registrada.');C.validate(p.data);download('agente-silva-pre-restauracao.json',JSON.stringify(p.data,null,2));notify('Cópia anterior exportada.');break}case 'goto':nav(arg);break;case 'saveAsRoutine':{const s=B.sessions.find(x=>x.id===arg);if(!s)throw Error('Treino indisponível.');const name=prompt('Nome da ficha (ex.: Treino A)');if(name==null)return;if(!name.trim())throw Error('Informe o nome.');await edit(b=>{b.routines=b.routines||[];if(b.routines.some(r=>!r.archived&&normalizeExercise(r.name)===normalizeExercise(name)))throw Error('Já existe ficha com esse nome.');const r=createRoutine(s,name);b.routines.push(r);audit(b,'Ficha criada',null,{id:r.id,version:r.version},'Modelo salvo pelo usuário')});nav('Minhas fichas');notify('Ficha salva.');break}case 'startRoutine':{view.classicMode=false;const r=routines().find(x=>x.id===arg&&!x.archived);if(!r)throw Error('Ficha indisponível.');if(d){if(!confirm('Já existe um treino ativo. Guardar cópia e iniciar esta ficha?'))return}await edit(b=>{if(b.draft)b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:b.draft});b.draft=routineDraft(r,b.preferences)});view.active=0;view.advanced=false;nav('Meu treino');scrollFocusedWorkout();break}case 'editRoutine':{view.newRoutine=false;const r=routines().find(x=>x.id===arg&&!x.archived);if(!r)throw Error('Ficha indisponível.');view.routineEdit=C.clone(r);nav('Editar ficha');break}case 'routineMove':{preserveRoutineName();const [i,delta]=arg.split(':').map(Number),rows=view.routineEdit.exercises,j=i+delta;if(j>=0&&j<rows.length)[rows[i],rows[j]]=[rows[j],rows[i]];renderRoutineBatch();break}case 'routineRemoveExercise':preserveRoutineName();view.routineEdit.exercises.splice(i,1);render();break;case 'routineRemoveSet':{preserveRoutineName();const [x,y]=arg.split(':').map(Number);view.routineEdit.exercises[x].plan.splice(y,1);render();break}case 'routineAddSet':{preserveRoutineName();const e=view.routineEdit.exercises[i];e.plan.push({load:'',reps:'',unit:e.plan.at(-1)?.unit||'kg',warmup:false});render();break}case 'routineAddPicker':openRoutinePicker('add');break;case 'replaceExercise':{const e=d?.exercises[view.active],q=e&&quickState(d,e);if(!e||e.sets.some(t=>t.done!==false)||String(q.load||'').trim()||String(q.reps||'').trim()||q.warmup)throw Error('Preserve as séries já registradas.');openRoutinePicker('replace');break}case 'routineMore':view.routineLimit+=20;render();break;case 'pickRoutineExercise':{let chosen;if(view.pickerMode==='replace'){await edit(b=>{chosen=routinePick(arg,b);const old=b.draft.exercises[view.active];if(old.sets.some(t=>t.done!==false))throw Error('Preserve as séries registradas.');if(b.draft.exercises.some((e,j)=>j!==view.active&&e.catalogId===chosen.catalogId))throw Error('Exercício já incluído.');b.draft.exercises[view.active]={...chosen,sets:[],replaces:{name:old.name,catalogId:old.catalogId||null}};selectActive(b,view.active)});view.advanced=false;nav('Meu treino');notify('Substituição somente neste treino.');}else{await edit(b=>{chosen=routinePick(arg,b);if(view.routineEdit.exercises.some(e=>e.catalogId===chosen.catalogId))throw Error('Exercício já incluído na ficha.')});view.routineEdit.exercises.push({...chosen,plan:[]});nav('Editar ficha')}break}case 'saveRoutine':{saveRoutineForm();const r=C.clone(view.routineEdit);if(view.newRoutine){await edit(b=>{b.routines=b.routines||[];if(b.routines.some(x=>!x.archived&&normalizeExercise(x.name)===normalizeExercise(r.name)))throw Error('Nome de ficha já utilizado.');b.routines.push(r);audit(b,'Ficha criada',null,{id:r.id,version:1},'Criação manual')});view.newRoutine=false;view.routineEdit=null;nav('Minhas fichas');notify('Ficha salva.');break}await edit(b=>{const old=routines(b).find(x=>x.id===r.id);if(!old||old.version!==r.version)throw Error('Ficha alterada. Reabra a edição.');if(routines(b).some(x=>x.id!==r.id&&!x.archived&&normalizeExercise(x.name)===normalizeExercise(r.name)))throw Error('Nome de ficha já utilizado.');const {versions,...snapshot}=old;const next={...r,version:old.version+1,updatedAt:new Date().toISOString(),versions:[...versions,snapshot]};b.routines[b.routines.findIndex(x=>x.id===r.id)]=next;audit(b,'Ficha revisada',{id:r.id,version:old.version},{id:r.id,version:next.version},'Edição explícita')});view.routineEdit=null;nav('Minhas fichas');notify('Nova versão salva.');break}case 'archiveRoutine':{if(!confirm('Arquivar esta ficha? Os treinos realizados serão preservados.'))return;await edit(b=>{const r=routines(b).find(x=>x.id===arg);r.archived=true;audit(b,'Ficha arquivada',{id:r.id},null,'Arquivamento explícito')});view.routineEdit=null;nav('Minhas fichas');break}case 'toggleFavorite':await edit(b=>{const old=favorites(b);b.preferences.favorites=old.includes(arg)?old.filter(x=>x!==arg):[...old,arg]});render();break;case 'start':view.classicMode=false;view.advanced=false;view.filter='Planejados';view.query='';view.inlineLimit=12;if(!d)await edit(b=>b.draft=draftNew(b.preferences));else if(!B.sessions.some(x=>x.id===d.id)&&(!d.timing||d.timing.pausedAt!=null))await edit(b=>resumeClock(b.draft));view.active=resumeIndex(B.draft);nav('Meu treino');scrollFocusedWorkout();break;case 'reuse':view.classicMode=true;view.advanced=false;if(d&&!confirm('Substituir o rascunho ativo? Ele será guardado em checkpoint.'))return;{let s=latest(B.sessions);await edit(b=>{if(b.draft)b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:b.draft});b.draft={...draftNew(b.preferences),groups:[...new Set(s.exercises.map(e=>e.group))],exercises:s.exercises.map(e=>({name:e.name,group:e.group,catalogId:e.catalogId||null,sets:[]}))}});view.active=0;nav('Meu treino');break}case 'draftGroup':await edit(b=>{let g=b.draft.groups||[];b.draft.groups=g.includes(arg)?g.filter(x=>x!==arg):[...g,arg]});view.filter='Planejados';view.inlineLimit=12;render();break;case 'moreInline':view.inlineLimit=(view.inlineLimit||12)+12;$('#results').innerHTML=searchResults();syncAutomaticFigures();break;case 'inlineMaster':{const m=masterById(arg);if(!m||!B.draft)throw Error('Exercício indisponível.');await edit(b=>{const c=masterCatalogEntry(b,m);if(!b.draft.exercises.some(e=>e.catalogId===c.id))b.draft.exercises.push({name:c.name,group:c.group,catalogId:c.id,masterId:m.id,sets:[]});selectActive(b,b.draft.exercises.findIndex(e=>e.catalogId===c.id))});view.active=B.draft.exercises.findIndex(e=>e.masterId===m.id);view.advanced=true;render();notify('Exercício adicionado ao treino.');break}case 'openLibrary':view.libraryQuery='';view.libraryGroup='Todos';nav('Biblioteca de exercícios');break;case 'addMaster':{const m=masterById(arg);if(!m)throw Error('Exercício indisponível.');await edit(b=>masterCatalogEntry(b,m));nav('Minha academia');notify('Exercício disponível no catálogo.');break}case 'addCatalog':case 'custom':{let c=a==='addCatalog'?B.catalog.find(x=>x.id===arg):{name:read('customName').trim(),group:read('customGroup')};if(!c?.name||!C.groups.includes(c.group))throw Error('Informe nome e grupamento.');await edit(b=>{if(a==='custom'){let existing=b.catalog.find(x=>normalizeExercise(x.name)===normalizeExercise(c.name)&&x.group===c.group);if(existing)c=existing;else{c={...c,id:C.id('E'),number:'',type:'',aliases:[],settings:{}};b.catalog.push(c)}}if(!b.draft.exercises.some(e=>e.catalogId===c.id))b.draft.exercises.push({name:c.name,group:c.group,catalogId:c.id,...(c.masterId?{masterId:c.masterId}:{}),sets:[]});selectActive(b,b.draft.exercises.findIndex(e=>e.catalogId===c.id));});view.active=B.draft.exercises.findIndex(e=>e.catalogId===c.id);view.advanced=true;render();break}case 'advanced':view.classicMode=true;view.advanced=!view.advanced;render();break;
case 'active':view.classicMode=true;await edit(b=>selectActive(b,i));view.active=resumeIndex(B.draft);view.advanced=false;render();break;
case 'quickStep':{let [k,delta]=arg.split(':');if(!['load','reps'].includes(k))return;let q=quickState(d,d.exercises[view.active]),v=Number(String(q[k]||'0').replace(',','.'));if(!Number.isFinite(v))throw Error('Valor inválido.');q={...q,[k]:String(Math.max(k==='reps'?1:0,v+Number(delta)))};await edit(b=>persistQuick(b.draft,view.active,q));render();break}
case 'quickCopy':{let e=d.exercises[view.active],last=e.sets.slice().reverse().find(t=>{try{quickValid(t,C.units);return true}catch{return false}});if(!last)return;await edit(b=>persistQuick(b.draft,view.active,{load:String(last.load),reps:String(last.reps),unit:last.unit,warmup:!!last.warmup}));render();break}
case 'saveExerciseRest':{const raw=read('exerciseRest'),n=Number(raw);if(!raw.trim()||!Number.isInteger(n)||n<0||n>3600)throw Error('Informe intervalo inteiro de 0 a 3600 segundos.');await edit(b=>{setWorkoutInterval(b.draft.exercises[view.active],n)});render();notify('Intervalo definido para este treino.');break}case 'saveCombo':{const x=read('exerciseCombo').trim().slice(0,80);await edit(b=>b.draft.exercises[view.active].combo=x);render();notify('Combinação registrada neste treino.');break}case 'endRest':await edit(b=>closeRest(b.draft.timing,Date.now(),'manual'));if($('#flowDock'))refreshFlow();else render();break;case 'testRestSound':{if(!B.preferences.restSound)throw Error('Ative o som primeiro.');if(!await enableRestSound())throw Error('Som indisponível nesta sessão.');playRestSound();notify('Teste de som executado.');break}case 'restSound':{const on=!B.preferences.restSound;if(!on){await edit(b=>b.preferences.restSound=false);render();notify('Som desativado.');break}const ok=await enableRestSound();if(!ok)throw Error('Som não disponível nesta sessão.');await edit(b=>b.preferences.restSound=true);playRestSound();render();notify('Som ativado nesta sessão.');break}case 'confirmSet':{const t=d.exercises[view.active].sets[i];if(!t)return;const valid=quickValid(t,C.units);await edit(b=>{const s=b.draft.exercises[view.active].sets[i];const wasDone=s.done===true;Object.assign(s,{load:valid.load,reps:valid.reps,done:true});if(!wasDone&&!s.confirmedAt)afterSet(b.draft,b.draft.exercises[view.active],s);selectActive(b,view.active)});render();notify(comparableRecord(B.draft,B.draft.exercises[view.active],B.draft.exercises[view.active].sets[i])?'Série confirmada · novo recorde comparável!':'Série confirmada.');break}case 'quickSave':{let q=quickState(d,d.exercises[view.active]),t=quickValid(q,C.units);await edit(b=>{const e=b.draft.exercises[view.active];const prior=e.sets.findIndex(quickBlank);quickInsert(e,t);afterSet(b.draft,e,e.sets[prior>=0?prior:e.sets.length-1]);selectActive(b,view.active);persistQuick(b.draft,view.active,{load:'',reps:'',unit:t.unit,warmup:false})});render();notify(comparableRecord(B.draft,B.draft.exercises[view.active],t)?'Série salva · novo recorde comparável!':'Série salva localmente.');break}case 'move':{let [j,delta]=arg.split(':').map(Number),k=j+delta;if(k<0||k>=d.exercises.length)return;await edit(b=>{let e=b.draft.exercises;[e[j],e[k]]=[e[k],e[j]];if(b.draft.quick)b.draft.quick.index=b.draft.quick.index===j?k:b.draft.quick.index===k?j:b.draft.quick.index;selectActive(b,k)});view.active=k;render();break}case 'removeExercise':if(!confirm('Excluir exercício do rascunho?'))return;await edit(b=>{b.draft.exercises.splice(i,1);if(b.draft.quick?.index===i)delete b.draft.quick;else if(b.draft.quick?.index>i)b.draft.quick.index--;selectActive(b,Math.max(0,view.active>i?view.active-1:view.active))});view.active=resumeIndex(B.draft);render();break;case 'addSet':case 'repeatSet':await edit(b=>{let s=b.draft.exercises[view.active].sets;const copy=a==='repeatSet'&&s.length?C.clone(s.at(-1)):null;if(copy){delete copy.seriesId;delete copy.confirmedAt;delete copy.confirmationId;copy.done=false}s.push(copy||blankSet(habitualUnit(b.draft,view.active)))});render();break;case 'removeSet':await edit(b=>b.draft.exercises[view.active].sets.splice(i,1));render();break;case 'previousExercise':case 'nextExercise':{const target=view.active+(a==='previousExercise'?-1:1);if(target>=0&&target<d.exercises.length){await edit(b=>selectActive(b,target));view.active=target;view.advanced=false;render()}else if(a==='nextExercise')nav('Revisar treino');break}case 'discardDraft':{if(!B.draft)return;if(!confirm('Descartar o treino em andamento? Uma cópia ficará em Recuperar treino.'))return;await edit(discardDraft);nav('Treinar');notify('Treino descartado. Cópia recuperável.');break}case 'deleteSession':{const s=B.sessions.find(x=>x.id===arg);if(!s)return;if(!confirm('Excluir o treino de '+fmt(s.date)+' do histórico e dos indicadores? Ele poderá ser recuperado.'))return;await edit(b=>deleteSession(b,arg));nav('Histórico de treinos');notify('Treino excluído. Cópia recuperável.');break}case 'recoverSession':{if(!confirm('Recuperar este treino para o histórico e os indicadores?'))return;await edit(b=>recoverSession(b,arg));nav('Histórico de treinos');notify('Treino recuperado.');break}case 'pause':await edit(b=>{selectActive(b,view.active);pauseClock(b.draft)});nav('Treinar');notify('Rascunho salvo localmente.');break;case 'editDraftDetails':view.advanced=true;nav('Meu treino');break;case 'fixIssue':view.classicMode=true;await edit(b=>selectActive(b,i));view.active=i;view.advanced=false;nav('Meu treino');break;case 'review':nav('Revisar treino');break;case 'saveSession':{let s=normalizedDraft();finishClock(s);let old=B.sessions.find(x=>x.id===s.id),reason=read('correctionReason').trim();if(old&&!reason)throw Error('Informe o motivo da correção.');await edit(b=>{if(old){b.sessions[b.sessions.findIndex(x=>x.id===s.id)]=s;audit(b,'Correção de treino',old,s,reason)}else{b.sessions.push(s);audit(b,'Treino confirmado',null,s.id,'Registro local')}b.draft=null});view.justSaved=s.id;nav('Treinar');notify('Treino salvo no dispositivo.');break}case 'detail':screen='Histórico de treinos';view.recordId=arg;render();window.scrollTo(0,0);break;case 'correctSession':view.classicMode=true;if(d&&!confirm('Guardar rascunho atual e abrir correção?'))return;await edit(b=>{if(b.draft)b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:b.draft});b.draft=C.clone(b.sessions.find(x=>x.id===arg));for(const e of b.draft.exercises)for(const t of e.sets)t.done=true;selectActive(b,0)});view.active=0;nav('Meu treino');break;case 'period':view.period=arg;render();break;case 'metric':view.metric=arg;render();break;case 'focus':view.group=arg;render();break;case 'recForm':screen='Check-in';view.recordId=arg;render();break;case 'bodyForm':screen='Avaliação corporal';view.recordId=arg;render();break;case 'saveRecovery':case 'saveBody':{let rec=a==='saveRecovery',k=rec?'recovery':'body',old=B[k].find(x=>x.id===view.recordId),date=read(rec?'recDate':'bodyDate'),reason=read('reason').trim(),r={id:old?.id||C.id(rec?'REC':'BODY'),date,notes:read(rec?'recNotes':'bodyNotes')};if(old&&!reason)throw Error('Informe o motivo da correção.');if(B[k].some(x=>x.date===date&&x.id!==r.id))throw Error('Já existe um registro nesta data. Use Corrigir no histórico.');if(rec)for(let f of Object.keys(C.opts))r[f]=document.querySelector('input[name="rec_'+f+'"]:checked')?.value||'';else{r.values={};for(let f of Object.keys(bodyFields)){let v=numeric('b_'+f);if(v!==null)r.values[f]=v}}await edit(b=>{if(old)b[k][b[k].findIndex(x=>x.id===old.id)]=r;else b[k].push(r);audit(b,rec?'Recuperação':'Avaliação corporal',old||null,r,reason||'Registro local')});nav(rec?'Recuperação':'Composição corporal');notify('Registro salvo.');break}case 'weekGoal':view.weekGoal=i;{let v=read('goalSince');render();$('#goalSince').value=v}break;case 'saveWeek':{let g=view.weekGoal||B.goals.weekly,date=read('goalSince');if(!g||!C.dateOK(date)||date<C.START)throw Error('Selecione a meta e vigência válidas.');await edit(b=>{let old=C.clone(b.goals);b.goals.weekly=g;b.goals.weeklySince=date;audit(b,'Meta semanal',old,b.goals,'Meta confirmada pelo usuário')});nav('Treinar');notify('Meta semanal confirmada.');break}case 'saveGoals':{let w=numeric('goalWeight'),f=numeric('goalFat');await edit(b=>{let old=C.clone(b.goals);b.goals.weight=w;b.goals.fat=f;audit(b,'Objetivos',old,b.goals,'Atualização pelo usuário')});nav('Perfil');notify('Objetivos salvos.');break}case 'catalogForm':view.catalogId=arg;nav('Cadastro aparelho');break;case 'saveCatalog':{
  const photoFile=$('#catPhoto')?.files[0],removePhoto=$('#catRemovePhoto')?.checked;
  const old=B.catalog.find(x=>x.id===view.catalogId);
  const r={...old,id:old?.id||C.id('E'),name:read('catName').trim(),group:read('catGroup'),
    masterId:read('catMaster')||null,number:read('catNumber').trim(),type:read('catType').trim(),
    aliases:read('catAliases').split(',').map(x=>x.trim()).filter(Boolean),
    settings:{...old?.settings,...Object.fromEntries(['seat','back','handle','position'].map(k=>[k,read('cat_'+k)]))},
    notes:read('catNotes')};
  if(!r.name||!C.groups.includes(r.group))throw Error('Informe nome e grupo.');
  if(r.masterId&&(r.masterId!==old?.masterId||r.group!==old?.group)&&masterById(r.masterId)?.group!==r.group)
    throw Error('O grupo não corresponde à referência mestre.');
  if(photoFile)r.photo=await compressGymPhoto(photoFile);
  else if(removePhoto)delete r.photo;
  await edit(b=>{
    if(!old||catalogIdentity(old)!==catalogIdentity(r))checkCatalogEquivalent(b.catalog,r);
    if(old)b.catalog[b.catalog.findIndex(x=>x.id===old.id)]=r;
    else b.catalog.push(r);
    audit(b,'Catálogo',old?{...old,photo:undefined}:null,{...r,photo:undefined},'Atualização pelo usuário');
  });
  nav('Minha academia');
  notify('Cadastro salvo.');
  break;
}case 'large':await edit(b=>b.preferences.large=!b.preferences.large);render();break;case 'checkpoint':{let c=B.checkpoints.find(x=>x.id===arg);if(B.draft&&!confirm('Guardar rascunho atual e restaurar checkpoint?'))return;await edit(b=>{if(b.draft)b.checkpoints.push({id:C.id('CP'),at:new Date().toISOString(),draft:b.draft});b.draft=C.clone(c.draft)});view.active=resumeIndex(B.draft);nav('Meu treino');break}case 'backup':download('agente-silva-backup-'+today()+'.json',JSON.stringify(B,null,2));notify('Backup exportado. Guarde em local privado.');break;case 'import':case 'restore':importMode=a;$('#import').click();break;case 'reportExport':{let [a,z]=C.bounds(view.date,view.period);download('agente-silva-relatorio.txt',reportText(selectedSessions(),B.recovery.filter(r=>r.date>=a&&r.date<=z)),'text/plain');break}default:break}}
// Serialize changes so rapid input followed by navigation cannot lose a pending write.
let queue=Promise.resolve();let pendingAction=false;function enqueue(fn){queue=queue.then(async()=>{try{await fn()}catch(e){notify(e.message||String(e),true)}});return queue}let routineDrag=null;
document.addEventListener('submit',event=>{
  const form=event.target,mode=form.dataset.flowEdit;
  if(!mode)return;
  event.preventDefault();
  if(updateRequested||pendingAction)return;
  const fields=new FormData(form),target=form.dataset.target,dialog=form.closest('dialog');
  const turnOff=event.submitter?.value==='off';
  pendingAction=true;
  enqueue(async()=>{
    try{
      if(!dialog.isConnected||!dialog.open)return;
      const {index,exercise}=flowExerciseTarget(B.draft,target);
      const minutes=fields.get('minutes'),seconds=fields.get('seconds');
      const interval=turnOff?0:Number(minutes)*60+Number(seconds);
      if(mode==='flowRestEdit'&&(!Number.isInteger(interval)||interval<0||interval>3600))
        throw Error('Informe um intervalo entre 00:00 e 60:00.');
      await edit(b=>{
        const {exercise}=flowExerciseTarget(b.draft,target);
        if(mode==='flowRestEdit')setWorkoutInterval(exercise,interval);
        else if(mode==='flowCombo')exercise.combo=String(fields.get('combo')).trim().slice(0,80);
        else{
          const apparatus=b.catalog.find(c=>c.id===exercise.catalogId);
          if(!apparatus)throw Error('Aparelho indisponível.');
          const before={number:apparatus.number,settings:apparatus.settings};
          apparatus.number=String(fields.get('number')).trim();
          apparatus.settings={...apparatus.settings};
          for(const key of Object.keys(equipmentLabels)){
            if(key!=='number')apparatus.settings[key]=String(fields.get(key)).trim();
          }
          if(normalizeExercise(before.number)!==normalizeExercise(apparatus.number))checkCatalogEquivalent(b.catalog,apparatus);
          audit(b,'Aparelho editado',{id:apparatus.id,...before},{id:apparatus.id,number:apparatus.number,settings:apparatus.settings},
            'Regulagem atualizada durante a execução');
        }
      });
      dialog.close();
      if(mode==='flowEquipment'){
        B.draft.exercises.forEach((other,i)=>{
          if(i!==index&&other.catalogId===exercise.catalogId)refreshFlow(i);
        });
      }
      refreshFlow(index,'#flow-ex-'+index+' [data-action="'+mode+'"]');
    }catch(error){
      const message=form.querySelector('.flow-edit-error');
      message.hidden=false;
      message.textContent=error.message;
    }finally{
      pendingAction=false;
    }
  });
});
function syncFlowKeyboard(){
  const viewport=window.visualViewport,focused=document.activeElement?.matches('input,textarea');
  const keyboard=!!(viewport&&focused&&innerHeight-viewport.height*viewport.scale>120);
  if(viewport){
    document.documentElement.style.setProperty('--flow-visible-height',viewport.height+'px');
    document.documentElement.style.setProperty('--flow-visible-top',viewport.offsetTop+'px');
  }
  document.body.classList.toggle('flow-keyboard',keyboard);
}
const mainNavigation=$('.bottom-nav');
new ResizeObserver(()=>{
  document.documentElement.style.setProperty('--flow-nav-height',mainNavigation.offsetHeight+'px');
}).observe(mainNavigation);
window.visualViewport?.addEventListener('resize',syncFlowKeyboard);
document.addEventListener('focusin',syncFlowKeyboard);
document.addEventListener('focusout',()=>requestAnimationFrame(syncFlowKeyboard));
function routineDropTarget(target){return target?.closest?.('[data-routine-drag]')||target?.closest?.('.card')?.querySelector('[data-routine-drag]')||null}
function clearRoutineDrag(){const drag=routineDrag;routineDrag=null;if(!drag)return;drag.handle.style.outline='';if(drag.handle.hasPointerCapture(drag.pointerId))drag.handle.releasePointerCapture(drag.pointerId)}
function dropRoutine(from,target){if(screen!=='Editar ficha'||!view.routineEdit)return;preserveRoutineName();const rows=view.routineEdit.exercises;if(from===target||!rows[from]||!rows[target])return;rows.splice(target,0,rows.splice(from,1)[0]);renderRoutineBatch()}
document.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-routine-drag]');if(!h||screen!=='Editar ficha'||!e.isPrimary||e.button!==0||routineDrag)return;e.preventDefault();routineDrag={from:Number(h.dataset.routineDrag),pointerId:e.pointerId,handle:h};h.setPointerCapture(e.pointerId);h.style.outline='2px solid #ff9b54'});
document.addEventListener('pointermove',e=>{if(routineDrag?.pointerId!==e.pointerId)return;if(e.cancelable)e.preventDefault();const top=72,bottom=innerHeight-96;if(e.clientY<top)window.scrollBy(0,-18);else if(e.clientY>bottom)window.scrollBy(0,18)});
document.addEventListener('pointerup',e=>{if(routineDrag?.pointerId!==e.pointerId)return;const from=routineDrag.from,h=routineDropTarget(document.elementFromPoint(e.clientX,e.clientY));clearRoutineDrag();if(h)dropRoutine(from,Number(h.dataset.routineDrag))});
document.addEventListener('pointercancel',e=>{if(routineDrag?.pointerId===e.pointerId)clearRoutineDrag()});
document.addEventListener('lostpointercapture',e=>{if(routineDrag?.pointerId===e.pointerId)clearRoutineDrag()});
document.addEventListener('click',e=>{let t=e.target.closest('button');if(!t||t.disabled||!B||updateRequested)return;let a=t.dataset.action,g=t.dataset.go,arg=t.dataset.arg||'';if(!a&&!g)return;if(a==='repInstallExercise'){
  queueFigureDownload(arg);
  return;
}const origin=screen;const exclusive=['exerciseFinish','exerciseReopen','watchChoice','saveWatchPrefs','repInstallAll','saveSession','saveBody','saveRecovery','saveCatalog','savePersonal','saveGoals','saveWeek','quickSave','reuse','restore','applyUpdate','checkpoint','correctSession','discardDraft','deleteSession','recoverSession','addMaster','inlineMaster','addCatalog','custom','confirmSet','active','nextExercise','previousExercise','fixIssue','startRoutine','saveRoutine','saveAsRoutine','archiveRoutine','saveRoutineWeek','duplicateRoutine','restoreRoutineVersion','pickRoutineExercise','toggleFavorite','saveExerciseRest','saveCombo','endRest','restSound','flowApply','flowConfirm','flowUndo','toggleWorkoutFocus','toggleWorkoutWake','flowFinish','flowAddSet','flowRemoveSet','flowRepeat','flowUpdateRoutine','flowClassicExercise','flowJump','flowRestMinus','flowRestPlus','adjustRest','flowReplace'].includes(a);if(exclusive&&pendingAction)return;if(exclusive)pendingAction=true;enqueue(async()=>{try{if(updateRequested||origin!==screen)return;if(g){if(g==='Meta semanal')view.weekGoal=B.goals.weekly;nav(g)}else{if(a==='goto'&&arg==='Meta semanal')view.weekGoal=B.goals.weekly;await action(a,arg,t)}}finally{if(exclusive)pendingAction=false}})});document.addEventListener('input',e=>{let t=e.target;if(updateRequested)return;if(t.id==='routineQuery'){view.routineQuery=t.value;view.routineLimit=20;if(['flowRoutine','flowWorkout'].includes(view.pickerMode)){$('#routinePickerRows').innerHTML=flowRows();return}const q=normalizeExercise(t.value),rows=B.catalog.filter(c=>!q||[c.name,c.number,c.type,...(c.aliases||[])].some(x=>normalizeExercise(x).includes(q)));$('#routinePickerRows').innerHTML=routinePickerRows(rows,masterMatches(q));return}if(t.dataset.routineBatch!=null&&view.routineEdit){
  const exercise=view.routineEdit.exercises[Number(t.dataset.routineBatch)];
  if(!exercise)return;
  if(t.checked)routineBatchSelection.add(exercise);
  else routineBatchSelection.delete(exercise);
  return;
}if(t.dataset.routineEx&&view.routineEdit){const [i,k]=t.dataset.routineEx.split(':');view.routineEdit.exercises[Number(i)][k]=k==='restSeconds'?Number(t.value):t.value.slice(0,80);return}if(t.dataset.plan&&view.routineEdit){const [i,j,k]=t.dataset.plan.split(':');view.routineEdit.exercises[Number(i)].plan[Number(j)][k]=t.type==='checkbox'?t.checked:t.value;return}if(t.id==='libraryQuery'){view.libraryQuery=t.value;$('#libraryResults').innerHTML=libraryResults();syncAutomaticFigures();return}if(t.id==='search'){view.query=t.value;view.inlineLimit=12;$('#results').innerHTML=searchResults();syncAutomaticFigures();return}if(t.id==='catalogSearch'){view.query=t.value;$('#catalogRows').innerHTML=gymResults(t.value);return}
if(t.id==='catMasterQuery'){const select=$('#catMaster');select.innerHTML=masterLinkChoices(select.value,t.value);return}if(!B?.draft)return;let val=t.type==='checkbox'?t.checked:t.value,active=view.active,draftId=B.draft.id,exercise=B.draft.exercises[active];if(t.dataset.flowSet){const [x,y,k]=t.dataset.flowSet.split(':'),identity=exerciseKey(B.draft.exercises[x]);enqueue(()=>edit(b=>{const e=b.draft?.exercises[x];if(b.draft?.id===draftId&&e&&exerciseKey(e)===identity&&e.sets[y]){e.sets[y][k]=val;e.sets[y].done=false}}));return}if(t.dataset.quick){let k=t.dataset.quick;enqueue(()=>edit(b=>{if(b.draft?.id!==draftId)return;let e=b.draft.exercises[active];if(!e||!exercise||exerciseKey(e)!==exerciseKey(exercise))return;let q=quickByExercise(b.draft,active);persistQuick(b.draft,active,{...q,[k]:val})}));return}if(t.dataset.set){let [i,k]=t.dataset.set.split(':');enqueue(()=>edit(b=>{if(b.draft?.id===draftId&&b.draft.exercises[active]&&exercise&&exerciseKey(b.draft.exercises[active])===exerciseKey(exercise)&&b.draft.exercises[active].sets[Number(i)]){const s=b.draft.exercises[active].sets[Number(i)];s[k]=val;s.done=false}}));return}let k={draftDate:'date',generalWarmup:'generalWarmup',draftNotes:'notes'}[t.id];if(k)enqueue(()=>edit(b=>{if(b.draft?.id===draftId)b.draft[k]=val}))});document.addEventListener('change',e=>{if(updateRequested)return;let t=e.target;if(t.id==='flowJump'){const index=Number(t.value);enqueue(()=>jumpFlow(index));return}if(['intelJsonFile','intelRoutineJsonFile'].includes(t.id)){const f=t.files?.[0],target=t.id.replace('File','');if(f)enqueue(async()=>{if(f.size>100000)throw Error('Arquivo acima de 100 KB');const raw=await f.text();const box=document.getElementById(target);if(box)box.value=raw});return}if(t.id==='catMaster'){const m=masterById(t.value);if(m){if(!view.catalogId||!read('catName').trim())$('#catName').value=m.name;$('#catGroup').value=m.group;$('#catType').value=m.equipment;$('#catAliases').value=[...new Set([...read('catAliases').split(',').map(x=>x.trim()).filter(Boolean),...m.aliases])].join(', ')}return}if(t.id==='intelComparePeriod'){
  if(comparisonPeriods.includes(t.value)){view.intelComparePeriod=t.value;render();$('#intelComparePeriod')?.focus({preventScroll:true})}
  return;
}if(t.id==='intelCompareDate'){
  if(C.dateOK(t.value)){view.intelCompareDate=t.value;render();$('#intelCompareDate')?.focus({preventScroll:true})}
  return;
}if(t.id==='flowGroup'||t.id==='flowType'){view[t.id]=t.value;view.routineLimit=20;render();return}if(t.id==='libraryGroup'){view.libraryGroup=t.value;$('#libraryResults').innerHTML=libraryResults();syncAutomaticFigures();return}let m={periodDate:'date',groupFocus:'group',strengthName:'strengthName',strengthUnit:'unit',range:'range',bodyMetric:'bodyMetric',catalogFilter:'filter'}[t.id];if(m){view[m]=t.value;if(t.id==='periodDate'&&!C.dateOK(t.value)){view.date=today()}if(t.id==='catalogFilter')render();else render()}});$('#import').addEventListener('change',e=>{let f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>20*1024*1024){notify('Backup acima de 20 MB. A importação foi cancelada sem alterar a base.',true);return;}let mode=importMode;enqueue(async()=>{let incoming=C.validate(C.migrate(JSON.parse(await f.text())));if(mode==='restore'){if(!confirm('Substituir toda a base local? Exporte um backup antes.'))return;let old=C.clone(B);download('agente-silva-antes-restauracao.json',JSON.stringify(old,null,2));audit(incoming,'Restauração',{revision:old.revision},{revision:incoming.revision},'Substituição confirmada');await commit(incoming,{release:SILVA_RELEASE,at:new Date().toISOString(),data:old});recoveryPoints.preRestore=true;notify('Backup restaurado. Cópia anterior guardada localmente.')}else{let result=C.merge(B,incoming);if(!confirm(`Importar ${result.added} novos registros? ${result.duplicates} duplicados serão ignorados.`))return;audit(result.data,'Importação',null,{added:result.added,duplicates:result.duplicates},'Mesclagem validada');await commit(result.data);notify(`Importação concluída: ${result.added} novos, ${result.duplicates} duplicados ignorados.`)}nav('Treinar')})});
// Release management: no schema migration in 8.1; the main record is unchanged.
let updateRegistration=null, updateMessage='Verifique quando estiver conectado.', updateRequested=false;
function updatePage(){const waiting=!!updateRegistration?.waiting;return `<h2>Atualizações</h2>${card(`<small>Versão em uso</small><span class="value">${SILVA_RELEASE}</span><p>${esc(updateMessage)}</p>${B.draft?'<p class="accent">Treino em andamento. Finalize ou descarte o rascunho antes de aplicar uma atualização.</p>':''}${updateRegistration&&navigator.onLine?btn('Verificar atualização','checkUpdate','full'):'<p class="muted">Conecte-se à internet e abra novamente esta tela para verificar atualizações.</p>'}${waiting&&!B.draft?btn('Atualizar com proteção','applyUpdate','primary full'):''}`)}${card('<h3>Proteção do histórico</h3><p>O aplicativo guarda uma cópia local validada antes de uma atualização solicitada aqui. Exporte também um backup para o iCloud antes de atualizar.</p>'+btn('Exportar backup atual','backup','full')+(recoveryPoints.preUpdate?btn('Exportar ponto pré-atualização','exportUpdatePoint','full'):'')+'<p class="muted">A cópia local não substitui o backup externo. Não desinstale o aplicativo nem limpe seus dados.</p>')}${card('<details><summary>Informações da versão</summary><p>Local-first · Sem serviços externos em tempo de execução.</p><p>Os testes técnicos são registrados no repositório. A validação visual no iPhone depende do uso real.</p></details>')}`;}
window.addEventListener('online',()=>{if(screen==='Atualizações')render()});window.addEventListener('offline',()=>{if(screen==='Atualizações')render()});function refreshUpdates(){if(updateRegistration?.waiting)updateMessage='Nova versão pronta para aplicar.';if(screen==='Atualizações')render();}
async function setupUpdates(){updateRegistration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});updateRegistration.addEventListener('updatefound',()=>{const worker=updateRegistration.installing;if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='installed'||worker.state==='redundant')refreshUpdates();});});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateRequested)location.reload();else{updateMessage='Nova versão ativada. Feche e reabra quando concluir seu trabalho.';if(screen==='Atualizações')render();}});refreshUpdates();if(navigator.onLine)updateRegistration.update().catch(()=>{});}
async function checkUpdate(){if(!updateRegistration)throw Error('Mecanismo de atualização indisponível.');if(!navigator.onLine)throw Error('Conecte-se à internet para verificar atualizações.');updateMessage='Verificando…';render();try{await updateRegistration.update();updateMessage=updateRegistration.waiting?'Nova versão pronta para aplicar.':updateRegistration.installing?'Nova versão em preparação. Verifique novamente ao terminar.':'Nenhuma atualização detectada nesta verificação.';}catch(e){updateMessage='Não foi possível verificar. Tente novamente com internet.';}render();}
function readUpdatePoint(key='preUpdate'){return new Promise((res,rej)=>{const t=db.transaction('state'),r=t.objectStore('state').get(key);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
function saveUpdatePoint(){return new Promise((res,rej)=>{const t=db.transaction('state','readwrite'),store=t.objectStore('state'),r=store.get('main');let failure; r.onsuccess=()=>{try{const data=r.result||C.empty();C.validate(data);if(data.revision!==B.revision||data.draft)throw Error('Base alterada ou treino em andamento. Atualização cancelada.');store.put({release:SILVA_RELEASE,at:new Date().toISOString(),data:C.clone(data)},'preUpdate');}catch(e){failure=e;t.abort();}};t.oncomplete=()=>res();t.onabort=()=>rej(failure||t.error||Error('Falha ao criar ponto de recuperação.'));t.onerror=()=>rej(t.error);});}
async function exportUpdatePoint(){const point=await readUpdatePoint();if(!point)throw Error('Ainda não existe um ponto pré-atualização.');C.validate(point.data);download('agente-silva-pre-atualizacao-'+point.at.slice(0,10)+'.json',JSON.stringify(point.data,null,2));notify('Ponto de recuperação exportado.');}
async function applyUpdate(){if(B.draft)throw Error('Finalize o treino antes de atualizar.');const worker=updateRegistration?.waiting;if(!worker)throw Error('Nenhuma atualização aguardando.');if(!confirm('Você guardou um backup externo recente? A atualização preserva os dados locais, mas não substitui o backup.'))return;const release=await new Promise((res,rej)=>{const channel=new MessageChannel(),timer=setTimeout(()=>rej(Error('Não foi possível identificar a nova versão.')),4000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();res(e.data);};worker.postMessage({type:'SILVA_VERSION'},[channel.port2]);});if(typeof release!=='string'||!/^\d+\.\d+\.\d+$/.test(release))throw Error('Versão inválida.');await saveUpdatePoint();recoveryPoints.preUpdate=true;const point=await readUpdatePoint();if(!point||point.data.revision!==B.revision)throw Error('Ponto de recuperação não confirmado.');C.validate(point.data);if(worker!==updateRegistration.waiting)throw Error('A versão mudou; verifique novamente.');updateRequested=true;updateMessage='Aplicando atualização…';render();worker.postMessage({type:'SILVA_ACTIVATE',release});setTimeout(()=>{if(updateRequested){updateRequested=false;updateMessage='Se não recarregou, feche e reabra após concluir seu trabalho.';if(screen==='Atualizações')render();}},12000);}

(async()=>{try{db=await openDB();let old=await get();B=old?C.validate(C.migrate(old)):C.empty();if(old&&old.schemaVersion!==8){B.revision=(Number(old.revision)||0)+1;await put(B,old.revision??0);}await repRestoreMasters();render();if('serviceWorker'in navigator)setupUpdates().catch(()=>notify('Cache offline indisponível. Verifique a instalação.',true));else notify('Service Worker indisponível; use HTTPS ou localhost.',true)}catch(e){notify('Não foi possível abrir a base local: '+e.message,true)}})();
