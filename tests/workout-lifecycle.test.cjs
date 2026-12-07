const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../workout-lifecycle.js');

const fixture = () => ({
  id:'session-a', lifecycleVersion:1, exercises:[
    {name:'Supino', sets:[{done:false}, {done:false}]},
    {name:'Remada', sets:[{done:false}]}
  ], timing:{rests:[], activeRest:null}
});

test('LC01–06: o registro começa na primeira série e conclusão parcial exige confirmação', () => {
  const d = fixture();
  const [e] = d.exercises;
  assert.equal(L.status(d,e),'planned');
  e.sets[0].done = true;
  L.confirmSeries(d,e,e.sets[0],1000,30);
  assert.equal(L.status(d,e),'in-progress');
  assert.throws(() => L.complete(d,e,2000,false), /Confirme/);
  L.complete(d,e,2000,true);
  assert.equal(L.status(d,e),'partial');
  assert.equal(L.summary(d,e).elapsed,1000);
  L.reopen(e,3000);
  assert.equal(L.status(d,e),'reopened');
  const id = e.sets[0].seriesId;
  e.sets[1].done = true;
  L.confirmSeries(d,e,e.sets[1],4000,30);
  assert.equal(L.status(d,e),'ready');
  L.complete(d,e,5000,false);
  assert.equal(L.status(d,e),'completed');
  assert.equal(e.sets[0].seriesId,id);
  assert.deepEqual(e.lifecycle.events.map(x=>x.type),['series','finish','reopen','series','finish']);
  L.reopen(e,6000);
  assert.equal(L.status(d,e),'reopened');
});

test('LC08–12: descanso atribuído ao exercício, nunca inferido da série seguinte', () => {
  const d = fixture();
  const [e,other] = d.exercises;
  e.combo = other.combo = 'Alternados';
  e.sets[0].done = true;
  other.sets[0].done = true;
  L.confirmSeries(d,e,e.sets[0],1000,30);
  L.confirmSeries(d,other,other.sets[0],2000,45);
  d.timing.rests.push({start:1000,end:2000,plannedSeconds:15,configuredSeconds:30,source:{seriesId:e.sets[0].seriesId,exerciseId:e.lifecycle.id}});
  assert.equal(L.summary(d,e).restAverage,1000);
  assert.equal(L.summary(d,e).restDelta,-29000);
  assert.equal(L.summary(d,other).restAverage,null);
  assert.equal(L.summary(d,e).effective,null);
  assert.equal(d.lifecycleEvents.at(-1).type,'transition');
});

test('AW02–09: escolha manual, encerramento e correção pertencem à mesma sessão', () => {
  const d = fixture();
  L.watchAction(d,'start',1000);
  assert.equal(L.watchState(d),'started');
  L.finishWatch(d,2000);
  assert.equal(L.watchState(d),'pending');
  L.watchAction(d,'finish',3000);
  assert.equal(L.watchState(d),'finished');
  L.watchAction(d,'undoFinish',4000);
  assert.equal(L.watchState(d),'pending');
  L.watchAction(d,'without',5000);
  assert.equal(L.watchState(d),'without');
  assert.equal(L.watchState(fixture()),'unknown');
});

test('LC14–15: a validação preserva históricos anteriores e restaura extensões do rascunho',()=>{
  const C=require('../core.js'),b=C.empty(),d=fixture();
  d.date='2026-12-07';
  d.timing.startedAt=1000;
  d.timing.pausedMs=0;
  for(const exercise of d.exercises) {
    exercise.group='Peito';
    exercise.sets=exercise.sets.map(t=>({...t,load:10,reps:10,unit:'kg',warmup:false}));
  }
  const old={id:'legacy',date:'2026-11-30',exercises:[{name:'Supino',group:'Peito',sets:[{load:10,reps:10,unit:'kg',warmup:false}]}]};
  b.sessions.push(old);
  b.draft=d;
  L.watchAction(d,'start',1000);
  const e=d.exercises[0];
  e.sets[0].done=true;
  L.confirmSeries(d,e,e.sets[0],2000,null);
  L.complete(d,e,3000,true);
  const restored=C.migrate(JSON.parse(JSON.stringify(b)));
  C.validate(restored);
  assert.deepEqual(restored,b);
  assert.equal(restored.draft.exercises[0].lifecycle.events[0].plannedSeconds,null);
  assert.deepEqual(restored.sessions[0],old);
  restored.draft.exercises[0].sets[1].seriesId=e.sets[0].seriesId;
  assert.throws(()=>C.validate(restored),/duplicada/);
});
