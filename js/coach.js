// El cerebro del coach: adaptación de sesiones, progresión, logros, evaluaciones y broncas.
import {
  TRACKS, TRACK_ORDER, TEMPLATES, PAIN_SWAP, RECOVERY, EXTRA, FINISHERS, VARIETY,
  MODES, ACHIEVEMENTS, RANKS, MSG, PAIN_ZONES, WEEKDAYS_LONG, GOALS, PHASES,
} from './data.js';
import { sessionTracks, checkStage, stageInfo, stalledGoals } from './program.js';
import { sectionSteps, externalLoad, FEELING_LABEL } from './mygym-map.js';
import { photoDue } from './photos.js';
import { routineFor, itemToBlock, partFor } from './routines.js';
import * as AC from './activities.js';
import { autoWarmup, autoCooldown } from './guided.js';

export const uid = () => Math.random().toString(36).slice(2, 10);
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const seedOf = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
export const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const weekStart = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dayKey(x); };

export const training = state => state.workouts.filter(w => w.kind === 'training');

// ---------- Ejercicios ----------

export function exerciseFor(state, track, level) {
  const levels = TRACKS[track].levels;
  const lv = levels[Math.max(0, Math.min(level, levels.length - 1))];
  const eq = state.profile?.equip || {};
  if (lv.equip && !eq[lv.equip] && lv.alt) return { ...lv, ...lv.alt, isAlt: true, needs: lv.equip };
  return lv;
}

function restFor(ex, intent) {
  if (intent === 'recovery') return 30;
  if (intent === 'attempt') return 120;
  if (ex.type === 'time') return 60;
  return 90;
}

export function makeBlock(ex, track, level, intent = 'main') {
  return {
    uid: uid(), track, level, intent, exId: ex.id, name: ex.name, type: ex.type, side: ex.side,
    desc: ex.desc, cues: ex.cues || [], mistakes: ex.mistakes || [], joints: ex.joints || [],
    isAlt: !!ex.isAlt, needs: ex.needs || null,
    targets: Array(ex.sets).fill(ex.target), baseTarget: ex.target, baseSets: ex.sets,
    rest: restFor(ex, intent), tempo: null, counts: intent === 'main', tag: null, logs: [], rpe: null, skipped: false,
  };
}

// ---------- Historial ----------

export function analyzeHistory(state) {
  const ws = training(state);
  const last = ws[ws.length - 1];
  const daysSince = last ? daysBetween(dayKey(last.date), dayKey()) : null;
  const recent = ws.slice(-3);
  const rpes = recent.flatMap(w => w.blocks.filter(b => b.rpe && b.intent === 'main').map(b => b.rpe));
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
  const skippedRecent = recent.reduce((n, w) => n + w.blocks.filter(b => b.skipped).length, 0);
  return { last, daysSince, avgRpe, recentCount: recent.length, count: ws.length, skippedRecent };
}

export const nextTitle = state => TEMPLATES[nextTemplate(state)].name;

export function nextTemplate(state) {
  const order = ['A', 'B', 'C'];
  const i = order.indexOf(state.lastTemplate);
  return order[(i + 1) % order.length];
}

// Cambia un ejercicio que carga una zona con molestias por su variante (o null si no hace falta)
function swapForPain(b, pains) {
  for (const z of pains) {
    const sw = PAIN_SWAP[z]?.[b.track];
    if (!sw || !b.joints.includes(z)) continue;
    const label = `${b.name} (${PAIN_ZONES[z].toLowerCase()})`;
    if (sw.mod) return { label, block: { ...b, name: b.name + sw.mod, cues: [sw.cue, ...b.cues], tag: 'Adaptado' } };
    return { label, block: { ...makeBlock(sw, b.track, b.level, 'adapted'), tag: 'Sustituido' } };
  }
  return null;
}

// Calentamiento y estiramientos: los que puso el entrenador o, si no, unos según lo que se va a cargar,
// que van rotando de un entreno a otro
export function guidedParts(state, blocks, ck) {
  const tracks = new Set(blocks.map(b => b.track));
  const turn = training(state).length, pains = ck?.pain || [];
  const warmup = autoWarmup(tracks, turn, pains);
  return {
    warmup: partFor(state, 'warmup') || (ck?.time <= 20 ? warmup.slice(0, 4) : warmup),
    cooldown: partFor(state, 'cooldown') || autoCooldown(tracks, turn, pains),
  };
}

// Rutina acordada en el chat: se respeta tal cual; solo se cambian los ejercicios que cargan una zona con molestias.
// No mueve la rotación A/B/C (template null).
function buildRoutineSession(state, routine, ck) {
  const notes = [{ icon: '🤝', text: `Rutina acordada con tu entrenador: ${routine.title}.${routine.note ? ` ${routine.note}` : ''}` }];
  const pains = ck.pain || [];
  const swapped = [];
  const blocks = routine.items.map(x => itemToBlock(state, x)).map(b => {
    const sw = swapForPain(b, pains);
    if (!sw) return b;
    swapped.push(sw.label);
    return sw.block;
  });
  if (pains.length) {
    const zones = pains.map(z => PAIN_ZONES[z].toLowerCase()).join(', ');
    notes.push({ icon: '🩹', text: `Molestias en ${zones}: ${swapped.length ? `he sustituido ${swapped.join('; ')} por variantes sin cargar la zona.` : 'no he tenido que sustituir nada.'} Si el dolor es agudo o va a más, para y consulta a un profesional.` });
  }
  if (ck.energy <= 2 || ck.sleep <= 2 || Math.max(0, ...Object.values(ck.soreness || {})) >= 2) {
    notes.push({ icon: '💬', text: 'Hoy no llegas fresco y esta rutina la pactamos tal cual. Si la quieres más suave, dímelo en el chat y la ajusto.' });
  }
  const short = ck.time <= 20;
  if (short) {
    blocks.forEach(b => { b.rest = Math.min(b.rest, 60); });
    notes.push({ icon: '⏱️', text: 'Solo 20 minutos: superseries por parejas con descansos cortos.' });
  }
  return {
    id: uid(), createdAt: new Date().toISOString(), template: null, templateName: routine.title, title: routine.title,
    mode: 'coach', format: short ? 'superset' : 'normal', notes, cycle: cycleInfo(state),
    ...guidedParts(state, blocks, ck), blocks, checkin: ck,
  };
}

// ---------- Construcción adaptada de la sesión ----------

export function buildSession(state, ck) {
  const routine = routineFor(state);
  if (routine?.items?.length) return buildRoutineSession(state, routine, ck);
  const h = analyzeHistory(state);
  const tpl = nextTemplate(state);
  const lvl = t => state.levels[t] ?? 0;
  const notes = [];
  const pains = ck.pain || [];
  const sore = { ...(ck.soreness || {}) };
  // Lo entrenado en MyGym en las últimas 36 h cuenta como carga: esa zona se trata como si tuviera agujetas
  const ext = externalLoad(state);
  const NM = { upper: 'tren superior', lower: 'piernas', core: 'core' };
  const extRegions = Object.keys(ext.regions).filter(r => ext.regions[r] >= 6 && (sore[r] || 0) < 2);
  extRegions.forEach(r => { sore[r] = 2; });
  const maxSore = Math.max(0, ...Object.values(sore));

  const progTracks = sessionTracks(state, tpl);
  let blocks = (progTracks || TEMPLATES[tpl].tracks).map(t => makeBlock(exerciseFor(state, t, lvl(t)), t, lvl(t)));
  notes.push({ icon: '🗂️', text: `Toca ${TEMPLATES[tpl].name}. Rotamos A → B → C para que cada patrón descanse 48 h.` });
  if (progTracks) {
    const si = stageInfo(state);
    const pend = si.goals.filter(g => !g.done && progTracks.includes(g.track)).map(g => g.target);
    notes.push({ icon: '🗺️', text: `Etapa ${si.index + 1} de ${si.total} · ${si.stage.name}.${pend.length ? ` Hoy trabajas hacia: ${pend.join(', ')}.` : ' Consolida lo conseguido: las metas pendientes tocan otro día.'}` });
    const stuck = stalledGoals(state).filter(g => progTracks.includes(g.track));
    if (stuck.length) notes.push({ icon: '🎯', text: `${stuck.map(g => TRACKS[g.track].name).join(' y ')} ${stuck.length > 1 ? 'llevan' : 'lleva'} ${Math.min(...stuck.map(g => g.days))}+ días sin subir: ${stuck.length > 1 ? 'tienen' : 'tiene'} prioridad hoy, con energía fresca.` });
  }

  // 0. Objetivo principal: se entrena primero y en todas las sesiones
  const goal = GOALS.find(g => g.id === state.profile?.goal);
  if (goal?.track && lvl(goal.track) < goal.level) {
    const gi = blocks.findIndex(b => b.track === goal.track);
    const gb = gi >= 0 ? blocks.splice(gi, 1)[0] : makeBlock(exerciseFor(state, goal.track, lvl(goal.track)), goal.track, lvl(goal.track));
    gb.goal = true;
    blocks.unshift(gb);
    notes.push({ icon: '🎯', text: `Tu objetivo es ${goal.name.toLowerCase()}: ${TRACKS[goal.track].name.toLowerCase()} va primero en todas las sesiones, cuando estás más fresco.` });
  }

  if (ext.items.length) {
    const it = ext.items[ext.items.length - 1];
    const when = it.hoursAgo < 12 ? 'hace unas horas' : it.hoursAgo < 30 ? 'ayer' : 'anteayer';
    const zones = Object.keys(it.regions).filter(r => it.regions[r] > 0).map(r => NM[r]);
    const parts = [`Has hecho «${it.title}» en MyGym ${when} (${it.duration} min${zones.length ? `, ${zones.join(' y ')}` : ''}${it.feeling ? `, acabaste ${FEELING_LABEL[it.feeling] || it.feeling}` : ''}).`];
    if (extRegions.length) parts.push(`Ese ${extRegions.map(r => NM[r]).join(' y ')} todavía está cargado: lo trato como si tuviera agujetas.`);
    else parts.push('Lo tengo en cuenta, pero no choca con lo de hoy.');
    if (ext.tired) parts.push('Terminaste agotado, así que hoy prima la calidad sobre la intensidad.');
    notes.push({ icon: '🏋️', text: parts.join(' ') });
  }

  // Otros deportes recientes: se tienen en cuenta, pero no cambian la sesión por sí solos
  const sports = AC.within(state, 2);
  if (sports.length) notes.push({ icon: AC.icon(sports[sports.length - 1].sport), text: `${sports.map(a => `${AC.text(a)} (${AC.whenText(a)})`).join('; ')}. Lo tengo en cuenta en tu carga; la sesión no cambia. Si notas las piernas o el cuerpo cargados, márcalo en agujetas y la ajusto.` });

  // 1. Molestias articulares: sustituir, no eliminar
  if (pains.length) {
    const swapped = [];
    blocks = blocks.map(b => {
      const sw = swapForPain(b, pains);
      if (!sw) return b;
      swapped.push(sw.label);
      return sw.block;
    });
    const zones = pains.map(z => PAIN_ZONES[z].toLowerCase()).join(', ');
    notes.push({
      icon: '🩹',
      text: swapped.length
        ? `Molestias en ${zones}: he sustituido ${swapped.join('; ')} por variantes que trabajan sin cargar la zona. El resto, igual de exigente. Si el dolor es agudo o va a más, para y consulta a un profesional.`
        : `Molestias en ${zones}: ningún ejercicio de hoy carga esa zona de forma directa. Aun así, ante cualquier dolor punzante, para.`,
    });
  }

  // 2. Agujetas: redistribuir la carga hacia las zonas frescas
  const soreRegions = Object.keys(sore).filter(r => sore[r] >= 2);
  if (soreRegions.length) {
    const recUsed = {};
    blocks = blocks.flatMap(b => {
      const region = TRACKS[b.track].region;
      if (!soreRegions.includes(region) || b.intent !== 'main') return [b];
      if (sore[region] >= 3) {
        const i = recUsed[region] = (recUsed[region] ?? -1) + 1;
        const pool = RECOVERY[region];
        if (i >= pool.length) return [];
        const rb = makeBlock(pool[i], b.track, b.level, 'recovery');
        rb.tag = 'Recuperación';
        return [rb];
      }
      const easy = exerciseFor(state, b.track, Math.max(0, b.level - 2));
      const nb = makeBlock(easy, b.track, b.level, 'recovery');
      nb.targets = [easy.target, easy.target];
      nb.tempo = 'suave 2-0-2, sin acercarte al fallo';
      nb.tag = 'Flush';
      return [nb];
    });
    const fresh = ['upper', 'lower', 'core'].filter(r => !soreRegions.includes(r));
    blocks.forEach(b => {
      if (b.intent === 'main' && fresh.includes(TRACKS[b.track].region)) {
        b.targets.push(b.targets[b.targets.length - 1]);
        b.tag = '+1 serie';
      }
    });
    const present = new Set(blocks.map(b => b.track));
    const extraTrack = TRACK_ORDER.find(t => fresh.includes(TRACKS[t].region) && !present.has(t)
      && !exerciseFor(state, t, lvl(t)).joints.some(j => pains.includes(j)));
    if (extraTrack) {
      const eb = makeBlock(exerciseFor(state, extraTrack, lvl(extraTrack)), extraTrack, lvl(extraTrack), 'extra');
      eb.tag = 'Añadido';
      blocks.push(eb);
    } else if (fresh.length) {
      const eb = makeBlock(EXTRA[fresh[0]], null, 0, 'extra');
      eb.tag = 'Añadido';
      blocks.splice(blocks.length - 1, 0, eb);
    }
    const nm = { upper: 'tren superior', lower: 'piernas', core: 'core' };
    notes.push({
      icon: '🔀',
      text: `Agujetas fuertes en ${soreRegions.map(r => nm[r]).join(' y ')}: esa zona hace trabajo de flujo (mueve sangre, acelera la recuperación) y el volumen se traslada a ${fresh.length ? fresh.map(r => nm[r]).join(' y ') : 'movilidad'}. No entrenas menos: entrenas lo que hoy puede rendir.`,
    });
  }

  // 3. Modo del día según estado + historial
  let mode = 'standard';
  if (h.daysSince != null && h.daysSince >= 6) mode = 'reentry';
  else if (ck.energy <= 2 || ck.sleep <= 2 || ext.tired) mode = 'quality';
  else if (h.avgRpe != null && h.avgRpe >= 9 && h.recentCount >= 3) mode = 'fatigue';
  else if (ck.energy >= 4 && ck.sleep >= 3 && maxSore <= 1 && !pains.length && h.count > 0) mode = 'attack';

  const cyc = cycleInfo(state);
  if (cyc.week === 3 && mode === 'standard' && ck.energy >= 3 && ck.sleep >= 3 && maxSore <= 1 && !pains.length && h.count > 0) mode = 'attack';
  if (cyc.week === 4 && mode === 'attack') mode = 'standard';

  if (!h.count) notes.push({ icon: '🧪', text: 'Primera sesión: hoy establecemos la referencia. Cumple los objetivos con técnica limpia; a partir de aquí, cada sesión se ajusta a ti.' });

  const mains = blocks.filter(b => b.intent === 'main' || b.intent === 'extra');

  if (mode === 'attack') {
    const cands = blocks
      .filter(b => b.intent === 'main' && b.level < TRACKS[b.track].levels.length - 1)
      .sort((a, b) => (state.progress[b.track] || 0) - (state.progress[a.track] || 0))
      .slice(0, 2);
    for (const b of cands) {
      const next = exerciseFor(state, b.track, b.level + 1);
      const ab = makeBlock(next, b.track, b.level + 1, 'attempt');
      const a = Math.max(1, Math.round(next.target * 0.5));
      ab.targets = [a, a];
      ab.tag = 'Intento de checkpoint';
      blocks.splice(blocks.indexOf(b), 0, ab);
    }
    mains.filter(b => !cands.includes(b) && b.tag !== '+1 serie').forEach(b => { b.targets.push(b.targets[b.targets.length - 1]); b.tag = '+1 serie'; });
    const fin = pick(FINISHERS.power, seedOf(dayKey()));
    blocks.push({ ...makeBlock(fin, null, 0, 'finisher'), tag: 'Finisher' });
    notes.push({ icon: '⚔️', text: `Energía alta, buen sueño y sin agujetas: hoy probamos ${cands.map(c => TRACKS[c.track].name.toLowerCase()).join(' y ') || 'más volumen'} un nivel por encima antes del trabajo principal. Si completas el intento, el checkpoint está cerca.` });
  }

  if (mode === 'quality' || mode === 'fatigue') {
    for (const b of mains) {
      if (b.type === 'reps') {
        b.targets = Array(b.targets.length + 1).fill(Math.max(1, Math.ceil(b.baseTarget * 0.6)));
        b.tempo = '4-1-1: 4 s bajando, 1 s pausa, sube controlado';
      } else {
        b.tempo = 'Tensión máxima: aprieta todo el cuerpo';
        b.targets = b.targets.map(t => t);
      }
      b.rest += 30;
      b.counts = false;
      b.tag = 'Tempo';
    }
    const fin = pick(FINISHERS.iso, seedOf(dayKey()));
    blocks.push({ ...makeBlock(fin, null, 0, 'finisher'), tag: 'Isométrico' });
    notes.push({
      icon: '🎯',
      text: mode === 'quality'
        ? `Energía ${ck.energy <= 2 ? 'baja' : 'normal'} y sueño ${ck.sleep <= 2 ? 'malo' : 'aceptable'}. No recorto la sesión: cambio el estímulo. Menos repeticiones por serie pero una serie más y a tempo lento: mismo tiempo bajo tensión, mejor técnica y menos riesgo.`
        : `RPE medio de ${h.avgRpe.toFixed(1)} en tus últimas sesiones: estás yendo demasiado cerca del fallo. Hoy tempo + isométricos para consolidar fuerza sin hundirte.`,
    });
  }

  if (mode === 'reentry') {
    mains.forEach(b => { if (b.intent === 'main') b.tag = 'Re-test'; });
    notes.push({ icon: '🔁', text: `${h.daysSince} días sin entrenar. Hoy haces tu nivel actual completo: si lo cumples, seguimos donde estábamos; si no, lo veremos en los números. Sin excusas, pero sin locuras.` });
  }

  if (mode === 'standard' && h.avgRpe != null && h.avgRpe <= 6.5 && h.recentCount >= 2) {
    mains.forEach(b => { b.targets = b.targets.map(t => t + (b.type === 'reps' ? 2 : 10)); b.tag = b.tag || 'Listón arriba'; });
    notes.push({ icon: '📈', text: `Tus últimas sesiones te han parecido fáciles (RPE medio ${h.avgRpe.toFixed(1)}). Subo el objetivo: +2 reps o +10 s por serie.` });
  }

  // Ciclo de 4 semanas
  if (cyc.week === 2 && (mode === 'standard' || mode === 'attack')) {
    mains.filter(b => b.intent === 'main').forEach(b => { b.targets = b.targets.map(t => t + (b.type === 'reps' ? 1 : 5)); });
    notes.push({ icon: '📈', text: 'Semana 2 del ciclo (carga): +1 repetición o +5 s por serie respecto a tu objetivo base. Sobrecarga progresiva.' });
  } else if (cyc.week === 3) {
    notes.push({ icon: '⚔️', text: 'Semana 3 del ciclo (intensificación): si llegas en buenas condiciones, intentamos el siguiente nivel.' });
  } else if (cyc.week === 4 && mode !== 'reentry') {
    mains.forEach(b => {
      const t = Math.max(1, Math.ceil(b.baseTarget * 0.7));
      b.targets = Array(Math.max(2, b.targets.length - 1)).fill(t);
      b.counts = false;
      b.tag = 'Descarga';
    });
    blocks = blocks.filter(b => b.intent !== 'finisher');
    notes.push({ icon: '🌊', text: 'Semana de descarga: menos volumen y técnica perfecta. Es lo que hacen los profesionales para que el cuerpo asimile 3 semanas de trabajo y llegues fresco a la evaluación.' });
  }

  // 4. Motivación baja → cambiar el formato, no el trabajo
  let format = 'normal';
  if (ck.motivation <= 2 && mode !== 'quality' && mode !== 'fatigue') {
    format = 'pyramid';
    blocks.filter(b => b.intent === 'main' && b.type === 'reps').forEach(b => {
      const t = b.baseTarget;
      b.targets = [Math.ceil(t * 0.5), Math.ceil(t * 0.75), t, Math.ceil(t * 0.75)];
      b.counts = false;
      b.tag = 'Pirámide';
    });
    notes.push({ icon: '🔺', text: 'Motivación baja: cambiamos a pirámide (sube y baja). Las primeras series son cortas para arrancar sin pensar; cuando te des cuenta ya estarás en la cima.' });
  }

  // 5. Tiempo disponible
  if (ck.time <= 20) {
    format = 'superset';
    blocks.forEach(b => { b.rest = Math.min(b.rest, 60); });
    notes.push({ icon: '⏱️', text: 'Solo 20 minutos: superseries por parejas con descansos cortos. Mismo trabajo, más densidad. Te va a costar más de lo que crees.' });
  } else if (ck.time >= 60) {
    const present = new Set(blocks.map(b => b.track));
    const hsOk = !present.has('handstand') && !pains.includes('wrist') && !pains.includes('shoulder') && !(sore.upper >= 2);
    if (hsOk) {
      const sb = makeBlock(exerciseFor(state, 'handstand', lvl('handstand')), 'handstand', lvl('handstand'), 'skill');
      sb.tag = 'Habilidad';
      sb.counts = false;
      blocks.unshift(sb);
      notes.push({ icon: '🤸', text: 'Tienes tiempo: abrimos con práctica de pino en fresco. Las habilidades se aprenden mejor antes de cansarse.' });
    } else {
      blocks.push({ ...makeBlock(EXTRA.core, null, 0, 'extra'), tag: 'Extra' });
      notes.push({ icon: '➕', text: 'Tienes tiempo de sobra: añado un bloque extra de core.' });
    }
  }

  // Un toque distinto cada día: no cuenta para subir de nivel, solo evita la monotonía
  if (mode === 'standard' && cyc.week !== 4 && ck.time > 20 && h.count && !blocks.some(b => b.intent === 'extra' || b.intent === 'finisher')) {
    const pool = VARIETY.filter(x => !(sore[x.region] >= 2) && !x.joints.some(j => pains.includes(j)));
    if (pool.length) {
      const v = pool[h.count % pool.length];
      blocks.push({ ...makeBlock(v, null, 0, 'extra'), rest: 45, tag: 'Para variar' });
      notes.push({ icon: '🎲', text: `Hoy cerramos con algo distinto: ${v.name.toLowerCase()}. Cambia en cada sesión, igual que el calentamiento y los estiramientos.` });
    }
  }

  // Referencias: lo que hiciste la última vez y tu récord
  blocks.forEach(b => { b.prev = lastPerf(state, b.exId, b.name); b.pr = state.prs?.[b.exId]?.best ?? null; });

  return {
    id: uid(), createdAt: new Date().toISOString(), template: tpl, templateName: TEMPLATES[tpl].name,
    mode: mode, format, notes, cycle: cyc, ...guidedParts(state, blocks, ck), blocks, checkin: ck,
  };
}

export const modeInfo = (key, daysSince) => {
  const m = MODES[key] || MODES.standard;
  return { ...m, desc: m.desc.replace('demasiados días', daysSince ? `${daysSince} días` : 'demasiados días') };
};

export function buildSteps(session) {
  if (session.sections?.length) return sectionSteps(session); // rutina de MyGym
  const bl = session.blocks;
  const steps = [];
  if (session.format === 'superset') {
    for (let i = 0; i < bl.length; i += 2) {
      const a = bl[i], b = bl[i + 1];
      const n = Math.max(a.targets.length, b ? b.targets.length : 0);
      for (let s = 0; s < n; s++) {
        const bHas = b && s < b.targets.length;
        if (s < a.targets.length) steps.push({ b: i, s, rest: bHas ? 15 : a.rest });
        if (bHas) steps.push({ b: i + 1, s, rest: b.rest });
      }
    }
  } else {
    bl.forEach((b, i) => b.targets.forEach((_, s) => steps.push({ b: i, s, rest: b.rest })));
  }
  return steps;
}

// ---------- Cierre de sesión: progresión, XP, correcciones ----------

// Progresión por escaleras de un bloque: checkpoint cumplido dos veces = sube de nivel
function progressBlock(state, b, logs, res, now) {
  if (!(b.counts && !b.skipped && b.track)) return;
  const base = logs.slice(0, b.baseSets);
  const passed = base.every(v => v >= b.baseTarget) && (b.rpe == null || b.rpe <= 9);
  const t = b.track;
  if (passed) {
    state.progress[t] = (state.progress[t] || 0) + 1;
    state.struggle[t] = 0;
    const max = TRACKS[t].levels.length - 1;
    if (state.progress[t] >= 2 && state.levels[t] < max) {
      const from = exerciseFor(state, t, state.levels[t]).name;
      state.levels[t]++;
      (state.levelLog = state.levelLog || []).push({ date: now.toISOString(), track: t, to: state.levels[t] });
      state.progress[t] = 0;
      state.levelUps = (state.levelUps || 0) + 1;
      res.levelUps.push({ track: t, from, to: exerciseFor(state, t, state.levels[t]).name, level: state.levels[t] });
      res.xp += 100;
    }
  } else {
    state.progress[t] = 0;
    const avg = base.reduce((a, v) => a + v, 0) / base.length;
    if (avg < b.baseTarget * 0.5) {
      state.struggle[t] = (state.struggle[t] || 0) + 1;
      if (state.struggle[t] >= 3) res.regressions.push(t);
    }
  }
}

// Sesión del coach hecha en MyGym: MyGym no guarda las series, así que tu valoración las estima
export const FEEDBACK = {
  all: { f: 1, rpe: 8, label: 'Cumplí todo' },
  most: { f: 0.8, rpe: 9, label: 'Me faltó algo' },
  hard: { f: 0.45, rpe: 10, label: 'Muy lejos' },
};
export function applyExternalFeedback(state, w, grade) {
  const g = FEEDBACK[grade];
  if (!g || w.feedback !== 'pending') return null;
  const now = new Date(w.date);
  const res = { xp: 0, levelUps: [], regressions: [] };
  let reps = 0;
  for (const b of w.blocks) {
    b.logs = b.targets.map(t => Math.max(0, Math.round(t * g.f)));
    if (b.counts) b.rpe = g.rpe;
    if (b.type === 'reps') reps += b.logs.reduce((a, v) => a + v, 0) * (b.side ? 2 : 1);
    progressBlock(state, b, b.logs, res, now);
  }
  res.stageUps = checkStage(state);
  res.xp += res.stageUps.length * 150;
  Object.assign(w, { feedback: grade, reps, perfect: grade === 'all', levelUps: res.levelUps.map(l => l.track) });
  w.xp += res.xp;
  state.xp += res.xp;
  return res;
}

export function finishSession(state, session, startedAt) {
  const now = new Date();
  const res = { xp: 50, levelUps: [], regressions: [], corrections: [], achievements: [], perfect: false, attemptsHit: 0 };
  let sets = 0, reps = 0, secs = 0, perfect = true;

  for (const b of session.blocks) {
    const logs = b.targets.map((_, i) => b.logs[i] ?? 0);
    const done = logs.filter(v => v > 0).length;
    sets += done;
    const total = logs.reduce((a, v) => a + v, 0) * (b.side ? 2 : 1);
    if (b.type === 'reps') reps += total; else secs += total;
    res.xp += done * 5;
    const hit = !b.skipped && b.targets.every((t, i) => logs[i] >= t);
    if (hit) res.xp += 10;
    if ((b.intent === 'main' || b.intent === 'adapted') && !hit) perfect = false;
    if (b.intent === 'attempt' && hit) res.attemptsHit++;

    progressBlock(state, b, logs, res, now);

    // Correcciones
    if (b.skipped) {
      res.corrections.push({ icon: '🚫', text: `Te has saltado ${b.name}. Si es por dolor, márcalo en el check-in y lo adapto; si es por pereza, ya sabes.` });
      continue;
    }
    if (logs.length >= 3 && logs[0] > 0 && logs[logs.length - 1] < logs[0] * 0.6) {
      res.corrections.push({ icon: '📉', text: `${b.name}: caída fuerte entre la primera y la última serie (${logs[0]} → ${logs[logs.length - 1]}). Descansa más entre series; mejor todas las series buenas que una heroica.` });
    }
    if (b.rpe === 10) {
      res.corrections.push({ icon: '⚠️', text: `${b.name}: has ido al fallo. En calistenia se progresa mejor dejando 1-2 repeticiones en reserva; el fallo sistemático estropea la técnica y la recuperación.` });
    } else if (b.rpe >= 9 && b.mistakes.length) {
      res.corrections.push({ icon: '🔍', text: `${b.name} se te ha hecho muy duro. Con fatiga alta la técnica se rompe: vigila "${pick(b.mistakes, seedOf(b.uid)).toLowerCase()}".` });
    }
    if (b.intent === 'main' && b.targets.every((t, i) => logs[i] >= t * 1.5)) {
      res.corrections.push({ icon: '🚀', text: `${b.name} se te queda pequeño: has superado el objetivo con mucho margen. El checkpoint está al caer.` });
    }
    if (b.intent === 'attempt' && hit) {
      res.corrections.push({ icon: '⚔️', text: `Intento de ${b.name} completado. Tu cuerpo ya está llamando a la puerta del siguiente nivel.` });
    }
  }

  res.stageUps = checkStage(state);
  res.xp += res.stageUps.length * 150;
  if (perfect) { res.perfect = true; res.xp += 50; }
  res.corrections = res.corrections.slice(0, 6);
  if (!res.corrections.length) res.corrections.push({ icon: '✅', text: 'Sesión limpia: objetivos razonables, esfuerzo bien gestionado. Así se progresa.' });

  const duration = Math.max(1, Math.round((now - new Date(startedAt || session.createdAt)) / 60000));
  const w = {
    id: session.id, date: now.toISOString(), kind: 'training', template: session.template, templateName: session.templateName, mode: session.mode, format: session.format,
    checkin: session.checkin, duration, sets, reps, secs, perfect: res.perfect, attemptsHit: res.attemptsHit,
    blocks: session.blocks.map(b => ({ exId: b.exId, track: b.track, level: b.level, intent: b.intent, name: b.name, type: b.type, side: b.side, targets: b.targets, logs: b.logs, rpe: b.rpe, skipped: b.skipped, tag: b.tag, rest: b.rest, desc: b.desc })),
    xp: 0,
  };
  // Rutina de MyGym: se registra contra ese workout al sincronizar
  if (session.mode === 'coach') w.title = session.title;
  if (session.source === 'mygym') Object.assign(w, { source: 'mygym', mgWorkoutId: session.mgWorkoutId, title: session.title });
  // Récords personales (mejor serie por ejercicio)
  state.prs = state.prs || {};
  res.prs = [];
  for (const b of session.blocks) {
    if (b.skipped || !b.exId || b.intent === 'recovery') continue;
    const best = Math.max(0, ...b.logs.filter(v => v != null));
    if (!best) continue;
    const old = state.prs[b.exId];
    if (!old || best > old.best) {
      if (old) res.prs.push({ name: b.name, best, prev: old.best, unit: b.type === 'time' ? ' s' : ' reps' });
      state.prs[b.exId] = { best, date: now.toISOString(), name: b.name, type: b.type };
    }
  }
  res.xp += res.prs.length * 25;
  w.prs = res.prs.length;
  w.levelUps = res.levelUps.map(l => l.track);
  state.workouts.push(w);
  if (session.template) state.lastTemplate = session.template; // una rutina de MyGym no mueve la rotación A/B/C
  if (session.checkin?.weight) state.body.push({ date: now.toISOString(), weight: session.checkin.weight });

  res.achievements = checkAchievements(state);
  res.xp += res.achievements.length * 50;
  w.xp = res.xp;
  const before = rankFor(state.xp);
  state.xp += res.xp;
  const after = rankFor(state.xp);
  if (after.name !== before.name) res.rankUp = after;
  res.totals = { sets, reps, secs, duration };
  res.verdict = verdict(session, res);
  return res;
}

function verdict(session, res) {
  if (res.levelUps.length) return '¡Checkpoint superado! Esto es exactamente para lo que entrenamos.';
  if (res.perfect) return 'Sesión perfecta. Repite esto dos veces y subes de nivel.';
  if (session.mode === 'quality' || session.mode === 'fatigue') return 'Has entrenado aunque no estabas al 100%. Eso es lo que separa a los que llegan de los que lo intentan.';
  if (session.blocks.some(b => b.skipped)) return 'Sesión hecha, pero incompleta. La próxima, todo.';
  return 'Buen trabajo. Cada sesión suma, aunque no lo notes hoy.';
}

export function cycleInfo(state) {
  const last = state.tests[state.tests.length - 1];
  const d = last ? daysBetween(dayKey(last.date), dayKey()) : 0;
  const week = Math.min(4, Math.floor(d / 7) + 1);
  return { week, ...PHASES[week - 1], day: d };
}

export function lastPerf(state, exId, name) {
  const ws = training(state);
  for (let i = ws.length - 1; i >= 0; i--) {
    const b = ws[i].blocks.find(x => !x.skipped && (x.exId ? x.exId === exId : x.name === name) && x.logs?.some(v => v > 0));
    if (b) {
      const logs = b.targets.map((_, j) => b.logs[j] ?? 0);
      return { logs, total: logs.reduce((a, v) => a + v, 0), date: ws[i].date, type: b.type };
    }
  }
  return null;
}

export function logMobility(state) {
  state.workouts.push({ id: uid(), date: new Date().toISOString(), kind: 'mobility', xp: 30, blocks: [] });
  state.xp += 30;
  return checkAchievements(state);
}

// ---------- Estadísticas, logros y rangos ----------

export function weekStreak(state) {
  const target = state.profile?.trainingDays?.length || 3;
  const counts = {};
  training(state).forEach(w => { const k = weekStart(w.date); counts[k] = (counts[k] || 0) + 1; });
  let streak = 0;
  const d = new Date();
  if ((counts[weekStart(d)] || 0) >= target) streak++;
  d.setDate(d.getDate() - 7);
  while ((counts[weekStart(d)] || 0) >= target) { streak++; d.setDate(d.getDate() - 7); }
  return streak;
}

export function computeStats(state) {
  const ws = training(state);
  let comeback = false;
  for (let i = 1; i < ws.length; i++) if (daysBetween(dayKey(ws[i - 1].date), dayKey(ws[i].date)) >= 7) comeback = true;
  return {
    workouts: ws.length,
    totalReps: ws.reduce((a, w) => a + (w.reps || 0), 0),
    totalMin: ws.reduce((a, w) => a + (w.duration || 0), 0),
    perfect: ws.filter(w => w.perfect).length,
    weekStreak: weekStreak(state),
    tests: state.tests.length,
    levels: state.levels,
    levelUps: state.levelUps || 0,
    comeback,
    early: ws.some(w => new Date(w.date).getHours() < 8),
    late: ws.some(w => new Date(w.date).getHours() >= 22),
    grit: ws.filter(w => w.checkin?.energy <= 2).length,
    attemptsHit: ws.reduce((a, w) => a + (w.attemptsHit || 0), 0),
    mobility: state.workouts.filter(w => w.kind === 'mobility').length,
    bodyLogs: state.body.length,
    prs: ws.reduce((a, w) => a + (w.prs || 0), 0),
    analyses: (state.analyses || []).length,
    analysisTop: (state.analyses || []).some(a => a.score >= 90 && a.reps >= 5),
    bar: !!state.profile?.equip?.bar,
    dipsEq: !!state.profile?.equip?.dips,
  };
}

export function checkAchievements(state) {
  const s = computeStats(state);
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && a.check(s)) {
      state.achievements[a.id] = new Date().toISOString();
      fresh.push(a);
    }
  }
  return fresh;
}

export function rankFor(xp) {
  let r = RANKS[0], next = null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].xp) { r = RANKS[i]; next = RANKS[i + 1] || null; }
  }
  return { ...r, next, pct: next ? (xp - r.xp) / (next.xp - r.xp) : 1 };
}

// ---------- Evaluaciones ----------

export function placement(r, eq) {
  const n = k => Number(r[k]) || 0;
  const p = {};
  if (n('pushups') >= 3) { const x = n('pushups'); p.push = x < 15 ? 3 : x < 25 ? 4 : x < 35 ? 5 : x < 45 ? 6 : 7; }
  else { const k = n('kneePushups'); p.push = n('pushups') >= 1 ? 2 : k < 5 ? 0 : k < 15 ? 1 : 2; }
  if (eq.bar) {
    const x = n('pullups');
    if (x >= 1) p.pull = x < 4 ? 4 : x < 8 ? 5 : x < 12 ? 6 : x < 16 ? 7 : 8;
    else { const h = n('hang'); p.pull = h < 15 ? 0 : h < 30 ? 1 : h < 60 ? 2 : 3; }
  } else { const x = n('rows'); p.pull = x < 5 ? 0 : x < 10 ? 1 : 2; }
  if (eq.dips && n('dips') >= 1) { const x = n('dips'); p.dips = x < 8 ? 4 : x < 15 ? 5 : 6; }
  else { const x = n('benchDips'); p.dips = x < 8 ? 0 : x < 15 ? 1 : x < 25 ? 2 : 3; }
  { const x = n('squats'); p.legs = x < 15 ? 0 : x < 30 ? 1 : x < 40 ? 2 : x < 50 ? 3 : 4; }
  { const x = n('plank'); p.core = x < 30 ? 0 : x < 60 ? 1 : x < 90 ? 2 : 3; }
  { const x = n('wallHs'); p.handstand = x <= 0 ? 0 : x < 30 ? 1 : x < 60 ? 2 : 4; }
  return p;
}

export function testScore(r, eq) {
  const n = k => Number(r[k]) || 0;
  const c = Math.min;
  const parts = [
    n('pushups') >= 1 ? c(n('pushups') / 50, 1) : c(n('kneePushups') / 30, 1) * 0.15,
    eq.bar ? (n('pullups') >= 1 ? 0.1 + c(n('pullups') / 20, 1) * 0.9 : c(n('hang') / 60, 1) * 0.1) : c(n('rows') / 25, 1) * 0.4,
    eq.dips && n('dips') >= 1 ? 0.15 + c(n('dips') / 25, 1) * 0.85 : c(n('benchDips') / 30, 1) * 0.15,
    c(n('squats') / 60, 1),
    c(n('plank') / 180, 1),
    c(n('wallHs') / 90, 1),
  ];
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100);
}

export function applyTest(state, results, initial = false) {
  const eq = state.profile.equip;
  const p = placement(results, eq);
  const changes = [];
  for (const t of TRACK_ORDER) {
    const cur = state.levels[t];
    let to = cur;
    if (initial) to = p[t];
    else if (p[t] > cur) to = p[t];
    else if (p[t] <= cur - 2) to = cur - 1;
    if (to !== cur || initial) {
      if (!initial) changes.push({ track: t, from: cur, to });
      if (!initial && to > cur) (state.levelLog = state.levelLog || []).push({ date: new Date().toISOString(), track: t, to });
      state.levels[t] = to;
      state.progress[t] = 0;
      state.struggle[t] = 0;
    }
  }
  const score = testScore(results, eq);
  const prev = state.tests[state.tests.length - 1];
  state.tests.push({ date: new Date().toISOString(), results, score, placement: p });
  const xp = 150;
  const achievements = checkAchievements(state);
  state.xp += xp + achievements.length * 50;
  return { score, prev: prev?.score ?? null, prevResults: prev?.results || null, changes, achievements, xp };
}

export function testDue(state) {
  const last = state.tests[state.tests.length - 1];
  if (!last) return { due: true, days: 0 };
  const d = daysBetween(dayKey(last.date), dayKey());
  return { due: d >= 28, days: d - 28, since: d };
}

// ---------- El coach habla ----------

export function isTrainingDay(state, d = new Date()) {
  // Lo acordado en el chat para esa fecha (rutina o descanso) manda sobre los días fijos
  const r = state.routines?.dates?.[dayKey(d)];
  if (r) return !r.rest;
  return (state.profile?.trainingDays || []).includes(d.getDay());
}

export function coachMessage(state) {
  const p = state.profile;
  const tone = p.tone || 'duro';
  const today = dayKey();
  const seed = seedOf(today);
  const h = analyzeHistory(state);
  const vars = { name: p.name, days: h.daysSince };
  const trainedToday = training(state).some(w => dayKey(w.date) === today);
  const extra = [];
  const tips = []; // consejos sueltos; evaluación y fotos tienen su propio sitio en Inicio

  // Semana floja
  const ws = weekStart(new Date());
  const doneWeek = training(state).filter(w => weekStart(w.date) === ws).length;
  const target = p.trainingDays.length;
  const dow = new Date().getDay();
  const plannedSoFar = p.trainingDays.filter(d => ((d + 6) % 7) < ((dow + 6) % 7)).length;
  if (doneWeek < plannedSoFar - 1 && !trainedToday) {
    tips.push(fill(MSG.lowWeek, { done: doneWeek, target, weekday: WEEKDAYS_LONG[dow] }));
  }
  if (testDue(state).due && state.tests.length) extra.push(MSG.testDue);
  const ph = photoDue(state);
  if (ph.due) extra.push(ph.first ? MSG.photoFirst : fill(MSG.photoDue, { days: ph.since }));
  if (h.skippedRecent >= 3) tips.push(MSG.skipping);
  const strugg = Object.keys(state.struggle).find(t => state.struggle[t] >= 3);
  if (strugg) tips.push(fill(MSG.struggle, { track: TRACKS[strugg].name.toLowerCase() }));

  extra.push(...tips);

  let level = 'neutral', text;
  if (!h.count) text = fill(pick(MSG.first, seed), vars);
  else if (trainedToday) { level = 'good'; text = fill(pick(MSG.doneToday, seed), vars); }
  // Ha hecho otro deporte hace nada: no está parado, así que no hay bronca
  else if (h.daysSince >= 2 && AC.within(state, 3).length) {
    const a = AC.lastOne(state);
    text = `${AC.icon(a.sport)} ${a.sport}, ${a.minutes} min ${AC.whenText(a)}: eso también suma. ${isTrainingDay(state) ? `Hoy toca calistenia, que llevas ${h.daysSince} días sin tocarla.` : 'Hoy no te toca calistenia: recupera bien.'}`;
  }
  else if (h.daysSince >= 7) { level = 'bad'; text = fill(pick(MSG.terrible[tone], seed), vars); }
  else if (h.daysSince >= 4) { level = 'bad'; text = fill(pick(MSG.bad[tone], seed), vars); }
  else if (h.daysSince >= 2 && (isTrainingDay(state) || h.daysSince >= 3)) { level = 'warn'; text = fill(pick(MSG.warn[tone], seed), vars); }
  else if (isTrainingDay(state)) text = fill(pick(MSG.trainDay, seed), vars);
  else { level = 'good'; text = fill(pick(MSG.restDay, seed), vars); }

  if (extra.length && level === 'neutral') level = 'warn';
  return { level, text, extra, tips, trainedToday };
}
