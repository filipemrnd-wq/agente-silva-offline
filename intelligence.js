// silva-build: 11.0.0-r1
(function(root){'use strict';
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const valid=t=>!t.warmup&&t.done!==false&&Number.isFinite(t.load)&&t.load>=0&&Number.isSafeInteger(t.reps)&&t.reps>0;
const comparable=(e,t)=>valid(t)&&!e.combo&&(!t.technique||t.technique==='Convencional');
const key=(e,t)=>JSON.stringify([e.catalogId||null,e.name,e.group,t.unit,t.reps]);
function series(ss){const m=new Map();for(const s of ss)for(const e of s.exercises)for(const t of e.sets)if(comparable(e,t)){const k=key(e,t);if(!m.has(k))m.set(k,{key:k,name:e.name,group:e.group,unit:t.unit,reps:t.reps,days:new Map()});const r=m.get(k);r.days.set(s.date,Math.max(r.days.get(s.date)??0,t.load))}return [...m.values()].map(({days,...r})=>({...r,points:[...days].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,load])=>({date,load}))}))}
function progress(ss){return series(ss).map(r=>{const p=r.points,first=p[0].load,last=p.at(-1).load,tail=p.slice(-4),span=tail.length===4&&Date.parse(tail.at(-1).date)-Date.parse(tail[0].date)>=14*86400000;return {...r,first,last,best:Math.max(...p.map(x=>x.load)),delta:p.length>1?last-first:null,percent:p.length>1&&first>0?(last/first-1)*100:null,trend:p.length<2?'Dados insuficientes':span&&tail.every(x=>x.load===tail[0].load)?'Carga estável':last>first?'Ascendente':last<first?'Descendente':'Estável'}})}
function week(b,date){const c=root.Silva||(typeof require==='function'?require('./core.js'):null),[start,end]=c.bounds(date,'Semana'),cut=date<end?date:end,prevStart=shift(start,-7),prevEnd=shift(cut,-7),select=(a,z)=>b.sessions.filter(s=>s.date>=a&&s.date<=z),current=select(start,cut),prior=select(prevStart,prevEnd),stats=ss=>({days:new Set(ss.map(s=>s.date)).size,sessions:ss.length,sets:ss.flatMap(s=>s.exercises.flatMap(e=>e.sets)).filter(valid).length}),rows=c.groups.map(group=>({group,current:current.flatMap(s=>s.exercises.filter(e=>e.group===group).flatMap(e=>e.sets)).filter(valid).length,prior:prior.flatMap(s=>s.exercises.filter(e=>e.group===group).flatMap(e=>e.sets)).filter(valid).length}));const history=series(b.sessions.filter(s=>s.date<start)),old=new Map(history.map(r=>[r.key,Math.max(...r.points.map(p=>p.load))]));const records=series(current).filter(r=>old.has(r.key)&&r.points.some(p=>p.load>old.get(r.key))).length;return {start,end:cut,prevStart,prevEnd,current:stats(current),prior:stats(prior),rows,records,daily:Array.from({length:7},(_,i)=>{const d=shift(start,i);return {date:d,sets:d>cut?null:stats(select(d,d)).sets}}),goal:b.goals.weeklySince&&b.goals.weeklySince>cut?null:b.goals.weekly}}
function body(b){const rows=b.body.slice().sort((a,z)=>a.date.localeCompare(z.date));const first=rows[0],last=rows.at(-1);const lean=r=>r?.values.lean??(Number.isFinite(r?.values.weight)&&Number.isFinite(r?.values.fat)?r.values.weight*(1-r.values.fat/100):null);const fields=['weight','fat','lean'];const metrics=fields.map(k=>{const get=r=>k==='lean'?lean(r):r?.values[k]??null;const a=get(first),z=get(last);return {key:k,first:a,last:z,delta:rows.length>1&&a!=null&&z!=null?z-a:null,estimated:k==='lean'&&z!=null&&last?.values.lean==null}});const tracks=first&&last&&first!==last?progress(b.sessions.filter(s=>s.date>=first.date&&s.date<=last.date)).filter(r=>r.delta!==null):[];return {first:first?.date,last:last?.date,metrics,tracks:tracks.length,up:tracks.filter(r=>r.delta>0).length,down:tracks.filter(r=>r.delta<0).length}}
const weightUnits=new Set(['kg','kg por halter','kg por lado','placas','pino']);
const machineUnits=new Set(['placas','pino']);
function periodStats(sessions){
  const groups=new Map(),volume=new Map();
  let sets=0;
  for(const session of sessions)for(const exercise of session.exercises)for(const set of exercise.sets){
    if(!valid(set))continue;
    sets++;
    groups.set(exercise.group,(groups.get(exercise.group)||0)+1);
    if(!weightUnits.has(set.unit))continue;
    const apparatus=machineUnits.has(set.unit)?exercise.catalogId:null;
    if(machineUnits.has(set.unit)&&!apparatus)continue;
    const key=JSON.stringify([set.unit,apparatus]),amount=set.load*set.reps;
    const old=volume.get(key)?.amount||0;
    if(Number.isFinite(amount+old))volume.set(key,{unit:set.unit,apparatus,amount:amount+old});
  }
  return {days:new Set(sessions.map(session=>session.date)).size,sessions:sessions.length,sets,groups,volume};
}
function periodComparison(b,date,period){
  const c=root.Silva||(typeof require==='function'?require('./core.js'):null);
  const [start,boundary]=c.bounds(date,period),end=date<boundary?date:boundary;
  const [prevStart,prevBoundary]=c.bounds(shift(start,-1),period);
  const elapsed=Math.round((Date.parse(end)-Date.parse(start))/86400000);
  const elapsedPrior=shift(prevStart,elapsed),prevEnd=elapsedPrior<prevBoundary?elapsedPrior:prevBoundary;
  const select=(items,a,z)=>items.filter(item=>item.date>=a&&item.date<=z);
  const currentSessions=select(b.sessions,start,end),priorSessions=select(b.sessions,prevStart,prevEnd);
  const current=periodStats(currentSessions),prior=periodStats(priorSessions);
  const volume=[...new Set([...current.volume.keys(),...prior.volume.keys()])].map(key=>{
    const a=current.volume.get(key),z=prior.volume.get(key),{unit,apparatus}=a||z;
    return {unit,apparatus,current:a?.amount??null,prior:z?.amount??null};
  }).sort((a,z)=>a.unit.localeCompare(z.unit)||String(a.apparatus).localeCompare(String(z.apparatus)));
  const muscles=c.groups.map(group=>({group,current:current.groups.get(group)||0,prior:prior.groups.get(group)||0}))
    .filter(row=>row.current||row.prior);
  const best=points=>points.reduce((a,z)=>z.load>=a.load?z:a);
  const priorStrength=new Map(series(priorSessions).map(row=>[row.key,row.points]));
  const strength=series(currentSessions).flatMap(row=>{
    const apparatus=JSON.parse(row.key)[0],other=priorStrength.get(row.key);
    if(!apparatus||!other)return [];
    const actual=best(row.points),before=best(other);
    return [{name:row.name,unit:row.unit,reps:row.reps,apparatus,current:actual,prior:before,delta:actual.load-before.load}];
  });
  const recovery=select(b.recovery,start,end).sort((a,z)=>z.date.localeCompare(a.date));
  return {start,end,prevStart,prevEnd,current,prior,muscles,volume,strength,recovery,
    priorRecovery:select(b.recovery,prevStart,prevEnd).length,
    composition:body({...b,sessions:currentSessions,body:select(b.body,start,end)}),
    goal:b.goals.weeklySince&&b.goals.weeklySince>end?null:b.goals.weekly};
}
function parseBody(raw,fields,dateOK){if(raw.length>50000)throw Error('Arquivo muito grande');const x=JSON.parse(raw);if(!x||x.type!=='silva-body-v1'||!dateOK(x.date)||!x.values||Array.isArray(x.values)||typeof x.values!=='object')throw Error('Formato inválido');const entries=Object.entries(x.values);if(!entries.length||entries.some(([k,v])=>!Object.hasOwn(fields,k)||typeof v!=='number'||!Number.isFinite(v)||v<0||(['fat','water','skeletal','protein'].includes(k)&&v>100)))throw Error('Medidas inválidas');return {date:x.date,values:Object.fromEntries(entries),notes:typeof x.notes==='string'?x.notes.slice(0,500):''}}
function parseRoutine(raw,catalog,groups,units){if(raw.length>100000)throw Error('Ficha muito grande');const x=JSON.parse(raw);if(!x||x.type!=='silva-routine-v1'||typeof x.name!=='string'||!x.name.trim()||x.name.length>100||!Array.isArray(x.exercises)||!x.exercises.length||x.exercises.length>40)throw Error('Formato de ficha inválido');return {name:x.name.trim(),exercises:x.exercises.map(e=>{if(!e||typeof e.name!=='string'||!e.name.trim()||e.name.length>120||!groups.includes(e.group)||!Array.isArray(e.plan)||!e.plan.length||e.plan.length>30)throw Error('Exercício inválido');const c=e.catalogId==null?null:catalog.find(c=>c.id===e.catalogId);if(e.catalogId!=null&&(!c||c.name!==e.name||c.group!==e.group))throw Error('Aparelho não corresponde ao cadastro');const rest=e.restSeconds??0;if(!Number.isInteger(rest)||rest<0||rest>3600||e.combo!=null&&(typeof e.combo!=='string'||e.combo.length>80))throw Error('Intervalo ou combinação inválida');return {name:e.name.trim(),group:e.group,catalogId:c?.id??null,restSeconds:rest,combo:e.combo||'',plan:e.plan.map(t=>{if(!t||typeof t.load!=='number'||!Number.isFinite(t.load)||t.load<0||!Number.isSafeInteger(t.reps)||t.reps<1||!units.includes(t.unit)||typeof t.warmup!=='boolean')throw Error('Série planejada inválida');return {load:t.load,reps:t.reps,unit:t.unit,warmup:t.warmup}})}})}}
const api={progress,week,body,periodComparison,parseBody,parseRoutine};if(typeof module!=='undefined')module.exports=api;else root.SilvaIntel=api})(globalThis);
