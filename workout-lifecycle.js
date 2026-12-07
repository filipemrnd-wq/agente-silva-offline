// silva-build: 12.0.0-r1
(function (root) {
  'use strict';
  const makeId = prefix => prefix + '-' + globalThis.crypto.randomUUID();
  const newEvent = (type, at, details) => ({type, at, ...details});
  const append = (list, type, at, details) => list.push(newEvent(type, at, details));
  const last = (list, types) => list?.findLast(event => types.includes(event.type));
  const outcomes = ['completed','partial','skipped'];
  const labels = {
    planned:'Planejado', 'in-progress':'Em andamento', paused:'Pausado',
    ready:'Séries realizadas · falta concluir', completed:'Concluído',
    partial:'Parcialmente concluído', skipped:'Não realizado', reopened:'Reaberto'
  };

  function exerciseRecord(exercise) {
    return exercise.lifecycle ??= {id:makeId('EXE'), events:[]};
  }

  function prepare(session) {
    if (session?.lifecycleVersion !== 1) return;
    for (const exercise of session.exercises) {
      exerciseRecord(exercise);
      for (const set of exercise.sets) set.seriesId ??= makeId('SER');
    }
  }

  function status(session, exercise) {
    const record = exercise.lifecycle;
    const resolution = last(record?.events,['finish','reopen']);
    if (resolution?.type === 'finish') return resolution.outcome;
    if (session.timing?.pausedAt != null && record?.startedAt != null) return 'paused';
    if (resolution?.type === 'reopen' && last(record.events,['series','reopen'])===resolution) return 'reopened';
    if (exercise.sets.length && (session.timing?.finishedAt != null || exercise.sets.every(set => set.done === true))) return 'ready';
    if (resolution?.type === 'reopen') return 'reopened';
    return record?.startedAt != null || exercise.sets.some(set => set.done === true) ? 'in-progress' : 'planned';
  }

  function confirmSeries(session, exercise, set, at, plannedSeconds) {
    session.lifecycleVersion = 1;
    const record = exerciseRecord(exercise);
    record.startedAt ??= at;
    record.startSource ??= 'first-series-confirmation';
    set.seriesId ??= makeId('SER');
    const events = session.lifecycleEvents ??= [];
    const previous = last(events,['transition','first-exercise']);
    if (previous?.exerciseId !== record.id) {
      append(events,previous ? 'transition' : 'first-exercise',at,{
        exerciseId:record.id, ...(previous ? {from:previous.exerciseId} : {})
      });
    }
    append(record.events,'series',at,{seriesId:set.seriesId,plannedSeconds,
      ...(set.confirmationId?{confirmationId:set.confirmationId}:{})});
  }

  function complete(session, exercise, at, partialApproved) {
    if (outcomes.includes(status(session,exercise))) return;
    const planned = exercise.sets.length;
    const confirmed = exercise.sets.filter(set => set.done === true).length;
    if ((!confirmed || confirmed < planned) && !partialApproved) {
      throw new Error('Confirme o encerramento com séries pendentes.');
    }
    session.lifecycleVersion = 1;
    append(exerciseRecord(exercise).events,'finish',at,{
      planned, confirmed, pending:planned-confirmed,
      outcome:!confirmed ? 'skipped' : confirmed < planned ? 'partial' : 'completed'
    });
  }

  function reopen(exercise, at) {
    if (last(exercise.lifecycle?.events,['finish','reopen'])?.type === 'finish') append(exercise.lifecycle.events,'reopen',at);
  }

  function sessionEvent(session,type,at,details) {
    if (session.lifecycleVersion === 1) append(session.lifecycleEvents ??= [],type,at,details);
  }

  function exerciseEvent(exercise,type,at,details) {
    if (exercise.lifecycle) append(exercise.lifecycle.events,type,at,details);
  }

  function summary(session, exercise) {
    const record = exercise.lifecycle;
    const finish = last(record?.events,['finish','reopen']);
    const end = finish?.type === 'finish' ? finish.at : null;
    const sets = exercise.sets.filter(set => session.timing?.finishedAt != null || set.done === true);
    const times = sets.map(set=>set.confirmedAt).filter(Number.isSafeInteger).sort((a,b)=>a-b);
    const rest = session.timing?.rests?.filter(r=>record && r.source?.exerciseId===record.id) ?? [];
    const mean = values => values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : null;
    return {
      elapsed:end != null && record?.startedAt != null && end >= record.startedAt ? end-record.startedAt : null,
      planned: end != null ? finish.planned : exercise.sets.length,
      count:sets.length,
      repetitions:sets.reduce((n,set)=>n+Number(set.reps),0),
      sets,
      restAverage:mean(rest.map(r=>r.end-r.start)),
      restDelta:mean(rest.map(r=>r.end-r.start-(r.configuredSeconds??r.plannedSeconds)*1000)),
      betweenConfirmations:mean(times.slice(1).map((at,i)=>at-times[i])),
      effective:null
    };
  }

  const watchActions = {
    start:'started', without:'without', undoStart:'unknown', undoFinish:'pending',
    pending:'pending', finish:'finished'
  };
  function watchState(session) {
    return watchActions[last(session?.watch?.events,Object.keys(watchActions))?.type] ?? 'unknown';
  }

  function watchAction(session, action, at) {
    if (!Object.hasOwn(watchActions,action) && !['later','dismiss','show'].includes(action)) {
      throw new Error('Ação de lembrete inválida.');
    }
    const events = (session.watch ??= {events:[]}).events;
    append(events,action,at);
    return watchState(session);
  }

  function finishWatch(session,at) {
    if (session.lifecycleVersion === 1 && ['started','unknown'].includes(watchState(session))) {
      watchAction(session,'pending',at);
    }
  }

  function watchDeferred(session, now) {
    const event = session?.watch?.events?.at(-1);
    return event?.type === 'dismiss' || event?.type === 'later' && event.at+15*60000 > now;
  }

  function validate(session) {
    const check = (ok, message) => {if(!ok) throw new Error(message);};
    const timestamp = value => Number.isSafeInteger(value) && value >= 0;
    const events = value => Array.isArray(value) && value.every(e=>e && typeof e.type === 'string' && timestamp(e.at));
    const identity = value => typeof value === 'string' && /^[a-z0-9-]{1,96}$/i.test(value);
    const ids = new Set();
    check(session.lifecycleVersion == null || session.lifecycleVersion === 1,'Versão do ciclo de treino inválida.');
    if (session.watch != null) check(events(session.watch.events) && session.watch.events.every(e=>Object.hasOwn(watchActions,e.type)||['later','dismiss','show'].includes(e.type)),'Histórico do lembrete inválido.');
    if (session.lifecycleEvents != null) check(events(session.lifecycleEvents),'Eventos do treino inválidos.');
    if (session.omittedExercises != null) check(Array.isArray(session.omittedExercises) && session.omittedExercises.every(e=>typeof e.name==='string' && Number.isSafeInteger(e.pending) && e.pending>=0),'Exercícios não realizados inválidos.');
    for (const exercise of session.exercises) {
      const record = exercise.lifecycle;
      if (record != null) {
        check(identity(record.id) && !ids.has(record.id) && events(record.events),'Ciclo do exercício inválido.');
        ids.add(record.id);
        check(record.startedAt == null || timestamp(record.startedAt) && record.startSource==='first-series-confirmation','Início do exercício inválido.');
        for (const e of record.events) {
          if (e.type === 'finish') check(outcomes.includes(e.outcome) && [e.planned,e.confirmed,e.pending].every(n=>Number.isSafeInteger(n)&&n>=0) && e.planned===e.confirmed+e.pending,'Conclusão do exercício inválida.');
          if (e.type === 'series') check(identity(e.seriesId) && (e.plannedSeconds==null || Number.isInteger(e.plannedSeconds) && e.plannedSeconds>=0 && e.plannedSeconds<=3600),'Evento de série inválido.');
        }
      }
      for (const set of exercise.sets) {
        if (set.seriesId == null) continue;
        check(identity(set.seriesId) && !ids.has(set.seriesId),'Identidade de série inválida ou duplicada.');
        ids.add(set.seriesId);
      }
    }
  }

  const api = {labels,outcomes,prepare,status,confirmSeries,complete,reopen,sessionEvent,exerciseEvent,
    summary,watchState,watchAction,finishWatch,watchDeferred,validate};
  if (typeof module === 'object') module.exports = api;
  else root.SilvaLifecycle = api;
})(globalThis);
