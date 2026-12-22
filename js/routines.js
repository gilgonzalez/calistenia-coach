// Rutinas que el entrenador diseña desde el chat: para un día de la semana (se repite) o una fecha concreta.
// También edita la sesión que ya está preparada o en curso. Lógica pura, sin DOM.
import { TRACKS, TRACK_ORDER, EXTRA, FINISHERS, VARIETY, RECOVERY, PAIN_SWAP, EQUIP_LABEL, WEEKDAYS_LONG } from './data.js';
import * as C from './coach.js';
import { applyMemory } from './memory.js';
import * as G from './guided.js';

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const store = st => {
  st.routines = st.routines || {};
  st.routines.week = st.routines.week || {};
  st.routines.dates = st.routines.dates || {};
  return st.routines;
};

// ---------- Catálogo ----------
let byId = null;
export function catalog() {
  if (byId) return byId;
  byId = new Map();
  const add = (ex, o = {}) => { if (ex?.id && ex.name && !byId.has(ex.id)) byId.set(ex.id, { ...ex, track: null, level: 0, ...o }); };
  for (const t of TRACK_ORDER) TRACKS[t].levels.forEach((l, i) => {
    add(l, { track: t, level: i });
    if (l.alt) add({ ...l, ...l.alt, equip: null }, { track: t, level: i });
  });
  for (const x of [...Object.values(EXTRA), ...Object.values(FINISHERS).flat(), ...VARIETY, ...Object.values(RECOVERY).flat()]) add(x);
  for (const zone of Object.values(PAIN_SWAP)) for (const x of Object.values(zone)) if (!x.mod) add(x);
  return byId;
}
const findExact = ref => catalog().get(ref) || [...catalog().values()].find(e => norm(e.name) === norm(ref)) || null;

export const catalogText = () => [...catalog().values()]
  .map(e => `${e.id} = ${e.name}${e.track ? ` [${TRACKS[e.track].name}, peldaño ${e.level + 1}]` : ''}${e.equip ? ` (necesita ${EQUIP_LABEL[e.equip]})` : ''}${e.type === 'time' ? ' (segundos)' : ''}`).join('\n');

// ---------- Validación de ejercicios ----------
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const optText = v => v == null || typeof v === 'string';
export const validItem = x => !!x && typeof x === 'object' && typeof x.exercise === 'string' && x.exercise.trim().length > 1
  && int(x.sets, 1, 10) && int(x.target, 1, 600) && (x.rest == null || int(x.rest, 0, 600))
  && (x.type == null || x.type === 'reps' || x.type === 'time') && (x.per_side == null || typeof x.per_side === 'boolean')
  && optText(x.tempo) && optText(x.how_to);

// Ejercicio de la rutina → bloque de sesión. Solo puntúa para subir de peldaño si es tu ejercicio actual
// de la escalera y la dosis iguala o supera la del checkpoint.
export function itemToBlock(st, x) {
  const known = findExact(x.exercise.trim());
  const ex = known || {
    id: `custom:${norm(x.exercise).replace(/ /g, '-')}`, name: x.exercise.trim().slice(0, 80), type: x.type || 'reps',
    side: !!x.per_side, desc: (x.how_to || '').slice(0, 400), cues: [], mistakes: [], joints: [], track: null, level: 0,
  };
  const cur = known?.track ? C.exerciseFor(st, known.track, st.levels[known.track]) : null;
  const b = C.makeBlock({ ...ex, sets: x.sets, target: x.target }, ex.track, ex.level, 'main');
  b.counts = !!cur && cur.id === ex.id && x.sets >= cur.sets && x.target >= cur.target;
  if (b.counts) { b.baseSets = cur.sets; b.baseTarget = cur.target; }
  if (x.rest != null) b.rest = x.rest;
  b.tempo = x.tempo ? x.tempo.slice(0, 80) : null;
  return withHistory(st, b);
}
function withHistory(st, b) {
  b.prev = C.lastPerf(st, b.exId, b.name);
  b.pr = st.prs?.[b.exId]?.best ?? null;
  return b;
}
function gearWarning(st, items) {
  const miss = items.map(x => findExact(x.exercise.trim())).filter(e => e?.equip && !st.profile?.equip?.[e.equip]);
  return miss.length ? ` OJO: no tiene material para ${miss.map(e => `${e.name} (${EQUIP_LABEL[e.equip]})`).join(', ')}: propónle una alternativa.` : '';
}

const doseOf = x => `${x.exercise} ${x.sets}×${x.target}`;
export const itemName = x => findExact(x.exercise.trim())?.name || x.exercise;
export const itemText = x => {
  const e = findExact(x.exercise.trim());
  return `${e?.name || x.exercise} ${x.sets}×${x.target}${(e?.type || x.type) === 'time' ? ' s' : ''}${(e ? e.side : x.per_side) ? ' por lado' : ''}`;
};

export const cardItem = x => { const e = findExact(x.exercise.trim()), t = itemText(x), n = e?.name || x.exercise; return { id: e?.id || null, name: n, dose: t.slice(n.length + 1) }; };

// ---------- Deshacer ----------
// Todo lo que un cambio de plan puede tocar, para poder dejarlo exactamente como estaba
const PLAN_KEYS = ['routines', 'active', 'levels', 'progress', 'struggle', 'program', 'activities', 'challenges', 'journal', 'sleep'];
export const planSnapshot = st => JSON.stringify([PLAN_KEYS.map(k => st[k] ?? null), st.profile.trainingDays, st.profile.goal ?? null]);
export function restorePlan(st, snap) {
  const [vals, days, goal] = JSON.parse(snap);
  PLAN_KEYS.forEach((k, i) => { st[k] = vals[i]; });
  st.profile.trainingDays = days;
  st.profile.goal = goal;
}

// ---------- Rutinas guardadas ----------
export function routineFor(st, d = new Date()) {
  const r = st.routines;
  if (!r) return null;
  return r.dates?.[C.dayKey(d)] || r.week?.[new Date(d).getDay()] || null;
}

// Calentamiento o estiramientos puestos por el entrenador para ese día. Manda lo más concreto:
// la fecha, después el día de la semana y, si no, los de siempre. null = automático
export function partFor(st, part, d = new Date()) {
  const r = st.routines, k = C.dayKey(d), dow = new Date(d).getDay();
  const list = r?.dates?.[k]?.[part] || r?.parts?.dates?.[k]?.[part] || (r?.dates?.[k] ? null : r?.week?.[dow]?.[part]) || r?.parts?.week?.[dow]?.[part] || r?.parts?.always?.[part];
  return list?.length ? list.map(x => ({ ...x })) : null;
}
function partsStore(st) {
  const R = store(st);
  R.parts = { dates: {}, week: {}, always: {}, ...R.parts };
  return R.parts;
}
const partCard = (part, list) => list.map(it => ({ id: null, icon: G.PARTS[part].icon, name: it.name, dose: G.dose(it) }));

export const validDate = s => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00`);
  return !Number.isNaN(+d) && C.dayKey(d) === s;
};
const label = w => (w.date ? (w.date === C.dayKey() ? `hoy (${w.date})` : `el ${WEEKDAYS_LONG[new Date(`${w.date}T12:00`).getDay()]} ${w.date}`) : `todos los ${WEEKDAYS_LONG[w.weekday]}`);
// Lo mismo para la persona: sin fechas técnicas
const human = w => (!w.date ? label(w) : w.date === C.dayKey() ? 'hoy' : `el ${new Date(`${w.date}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}`);
const affectsToday = w => (w.date ? w.date === C.dayKey() : w.weekday === new Date().getDay());

// Comprueba el «cuándo»: o una fecha (hoy o futura) o un día de la semana
function whenError(w) {
  const a = w.date != null, b = w.weekday != null;
  if (a === b) return 'Indica date o weekday, uno de los dos.';
  if (a && !validDate(w.date)) return 'Fecha no válida: usa AAAA-MM-DD.';
  if (a && w.date < C.dayKey()) return 'Esa fecha ya ha pasado.';
  return null;
}
// Sesión preparada pero sin empezar: se vuelve a generar con el mismo check-in
function refreshPrepared(st) {
  const a = st.active;
  if (!a || a.started || a.session.source === 'mygym' || !a.session.checkin) return '';
  a.session = applyMemory(st, C.buildSession(st, a.session.checkin));
  return ' La sesión que tenía preparada ya se ha actualizado.';
}
const liveWarning = st => (st.active?.started ? ' Ahora mismo hay un entreno en curso y no ha cambiado: para tocarlo usa edit_session.' : '');

export function setRoutine(st, { date, weekday, title, exercises, note, warmup, cooldown }) {
  const w = { date, weekday };
  const err = whenError(w);
  if (err) return { out: err, error: true };
  const R = store(st);
  for (const k of Object.keys(R.dates)) if (C.daysBetween(k, C.dayKey()) > 60) delete R.dates[k];
  const routine = { title: title.trim().slice(0, 60), items: exercises, note: (note || '').slice(0, 240), at: new Date().toISOString() };
  if (warmup) routine.warmup = warmup.map(x => G.toItem(x, findExact));
  if (cooldown) routine.cooldown = cooldown.map(x => G.toItem(x, findExact));
  let extra = '';
  if (date) R.dates[date] = routine;
  else {
    R.week[weekday] = routine;
    if (!st.profile.trainingDays.includes(weekday)) {
      st.profile.trainingDays = [...st.profile.trainingDays, weekday].sort();
      extra += ` He añadido el ${WEEKDAYS_LONG[weekday]} a sus días de entreno.`;
    }
    if (affectsToday(w) && R.dates[C.dayKey()]) extra += ' Hoy sigue mandando la rutina o el descanso puesto para la fecha de hoy.';
  }
  if (affectsToday(w)) extra += refreshPrepared(st) + liveWarning(st);
  const free = exercises.filter(x => !findExact(x.exercise.trim())).map(x => x.exercise);
  return {
    out: `Rutina «${routine.title}» guardada para ${label(w)}: ${exercises.map(itemText).join(', ')}.${Object.keys(G.PARTS).map(p => ` ${G.PARTS[p].name}: ${routine[p] ? G.listText(routine[p]) : 'automático'}.`).join('')}${free.length ? ` Fuera del catálogo (se guardan como ejercicio libre): ${free.join(', ')}.` : ''}${gearWarning(st, exercises)}${extra}`,
    changed: true, did: `Rutina «${routine.title}» para ${human(w)}`,
    card: { title: routine.title, when: human(w), note: routine.note, today: affectsToday(w) && routineFor(st) === routine, items: [...partCard('warmup', routine.warmup || []), ...exercises.map(cardItem), ...partCard('cooldown', routine.cooldown || [])] },
  };
}

export function setRest(st, date) {
  const err = whenError({ date: date ?? null });
  if (err) return { out: err, error: true };
  store(st).dates[date] = { rest: true, at: new Date().toISOString() };
  let extra = '';
  if (date === C.dayKey()) {
    if (st.active && !st.active.started) { st.active = null; extra = ' He retirado la sesión que tenía preparada.'; }
    extra += liveWarning(st);
  }
  return { out: `Descanso puesto para ${label({ date })}.${extra}`, changed: true, did: `Descanso ${human({ date })}` };
}

export function clearRoutine(st, { date, weekday }) {
  const w = { date, weekday };
  const err = whenError(w);
  if (err) return { out: err, error: true };
  const R = store(st);
  const box = date ? R.dates : R.week, k = date ?? weekday;
  const parts = partsStore(st)[date ? 'dates' : 'week'];
  if (!box[k] && !parts[k]) return { out: `No hay nada puesto para ${label(w)}.`, error: true };
  delete box[k];
  delete parts[k];
  return { out: `Quitado lo de ${label(w)}: vuelve el plan normal.${affectsToday(w) ? refreshPrepared(st) + liveWarning(st) : ''}`, changed: true, did: `Vuelve el plan normal para ${human(w)}` };
}

// ---------- Calentamiento y estiramientos ----------
// items sin definir = volver al automático. Sin fecha ni día, vale para hoy; always, para todas las sesiones.
export function setPart(st, { part, items, date, weekday, always }) {
  if (always && (date != null || weekday != null)) return { out: 'Usa always, date o weekday: solo uno.', error: true };
  const w = always ? {} : date == null && weekday == null ? { date: C.dayKey() } : { date, weekday };
  if (!always) { const err = whenError(w); if (err) return { out: err, error: true }; }
  const P = G.PARTS[part], a = st.active;
  // Con el entreno en marcha, el calentamiento solo se puede cambiar mientras no haya acabado
  const late = part === 'warmup' && !!a?.started && a.phase !== 'warmup';
  const today = (always || affectsToday(w)) && !late;
  if (late && w.date === C.dayKey()) return { out: 'El calentamiento de hoy ya está hecho.', error: true };
  const list = items?.map(x => G.toItem(x, findExact));
  const R = store(st), parts = partsStore(st);
  for (const k of Object.keys(parts.dates)) if (k < C.dayKey()) delete parts.dates[k];
  if (always) { if (list) parts.always[part] = list; else delete parts.always[part]; }
  else {
    // Si ese día ya tiene rutina, va dentro de ella
    const k = w.date ?? w.weekday, routine = (w.date ? R.dates : R.week)[k], own = w.date ? parts.dates : parts.week;
    if (own[k]) delete own[k][part];
    if (routine?.items) { if (list) routine[part] = list; else delete routine[part]; }
    else if (list) own[k] = { ...own[k], [part]: list };
  }
  let extra = '';
  if (today && a) {
    a.session[part] = C.guidedParts(st, a.session.blocks, a.session.checkin)[part];
    if (part === 'warmup') delete a.routine; // la guía con temporizador se vuelve a montar con lo nuevo
    extra = a.started ? ' Ya está puesto en el entreno en curso.' : ' La sesión preparada ya lo lleva.';
  }
  const when = always ? 'todas las sesiones' : human(w);
  if (!list) return { out: `${P.name}: vuelve el automático (va variando) para ${when}.${extra}`, changed: true, did: `${P.icon} ${P.name}: vuelve el automático para ${when}` };
  return {
    out: `${P.name} para ${when}: ${G.listText(list)}.${extra}`, changed: true, did: `${P.icon} ${P.name} para ${when}`,
    card: { title: P.name, when, note: '', today: !!today, items: partCard(part, list) },
  };
}

// ---------- Edición de la sesión preparada o en curso ----------
const doseTxt = b => {
  const u = b.type === 'time' ? ' s' : '';
  return `${b.targets.every(t => t === b.targets[0]) ? `${b.targets.length}×${b.targets[0]}` : b.targets.join('-')}${u}${b.side ? ' por lado' : ''}`;
};
const currentIndex = a => (a.started && a.phase !== 'warmup' ? C.buildSteps(a.session)[a.step]?.b ?? -1 : -1);
const begun = b => b.skipped || b.logs.some(v => v != null);

export function sessionText(st) {
  const a = st.active;
  if (!a) return '';
  const cur = currentIndex(a);
  const s = a.session;
  return [`${a.started ? `ENTRENO EN CURSO (fase: ${{ warmup: 'calentamiento', work: 'haciendo una serie', rest: 'descansando', rpe: 'valorando el esfuerzo' }[a.phase] || a.phase})` : 'SESIÓN DE HOY YA PREPARADA, sin empezar'}: ${s.title || s.templateName}`,
    ...s.blocks.map((b, i) => `- [${b.uid}] ${b.name}: ${doseTxt(b)}, descanso ${b.rest} s${b.tempo ? `, tempo ${b.tempo}` : ''}${b.skipped ? ' · saltado' : b.logs.some(v => v != null) ? ` · hecho ${b.logs.map(v => v ?? '—').join('/')}` : ''}${i === cur ? ' ← AHORA' : ''}`),
    ...Object.keys(G.PARTS).map(p => `${G.PARTS[p].name} (se cambia con set_warmup_or_stretches): ${G.listText(s[p] || [])}.`)].join('\n');
}

export const OPS = ['add', 'remove', 'replace', 'change'];
export const validOp = o => !!o && typeof o === 'object' && OPS.includes(o.op)
  && (o.op === 'add' ? o.block == null || typeof o.block === 'string' : typeof o.block === 'string')
  && (o.op === 'add' || o.op === 'replace' ? validItem(o.exercise) : true)
  && (o.op !== 'change' || ((o.sets != null || o.target != null || o.rest != null || o.tempo != null)
    && (o.sets == null || int(o.sets, 1, 10)) && (o.target == null || int(o.target, 1, 600)) && (o.rest == null || int(o.rest, 0, 600)) && optText(o.tempo)));

// Todo o nada: si una operación no se puede hacer, la sesión queda como estaba
export function editSession(st, ops, reason) {
  const a = st.active;
  if (!a) return { out: 'No hay ninguna sesión preparada ni en curso. Para cambiar lo de hoy usa set_routine.', error: true };
  const s = a.session;
  const before = JSON.stringify(s.blocks);
  const prefix = () => JSON.stringify(C.buildSteps(s).slice(0, a.started ? a.step : 0).map(x => [s.blocks[x.b]?.uid, x.s]));
  const done = prefix();
  const undo = msg => { s.blocks = JSON.parse(before); return { out: `${msg} No he cambiado nada.`, error: true }; };
  const did = [];
  // Con el entreno empezado, el ejercicio que tiene entre manos solo admite cambiar el objetivo y el descanso
  const curUid = a.started && a.phase !== 'warmup' && a.phase !== 'rest' ? s.blocks[currentIndex(a)]?.uid : null;
  for (const o of ops) {
    const i = o.block == null ? -1 : s.blocks.findIndex(b => b.uid === o.block);
    if (o.block != null && i < 0) return undo(`No existe el ejercicio [${o.block}] en la sesión.`);
    const b = s.blocks[i];
    if (s.sections?.length && (o.op !== 'change' || o.sets != null)) return undo('Es una rutina de MyGym: solo se pueden cambiar el objetivo, el descanso y el tempo de sus ejercicios.');
    const locked = b && (begun(b) || b.uid === curUid);
    if (o.op === 'add') {
      const nb = { ...itemToBlock(st, o.exercise), tag: 'Añadido' };
      s.blocks.splice(i < 0 ? s.blocks.length : i + 1, 0, nb);
      did.push(`añadido ${nb.name} ${doseTxt(nb)}`);
    } else if (o.op === 'change') {
      if (b.skipped) return undo(`${b.name} ya está saltado.`);
      if (o.sets != null && o.sets !== b.targets.length) {
        if (locked) return undo(`${b.name} ya está empezado: no puedo cambiar el número de series.`);
        b.targets = Array.from({ length: o.sets }, (_, k) => b.targets[Math.min(k, b.targets.length - 1)]);
      }
      if (o.target != null) b.targets = b.targets.map((t, k) => (b.logs[k] == null ? o.target : t));
      if (o.rest != null) b.rest = o.rest;
      if (o.tempo != null) b.tempo = o.tempo.slice(0, 80) || null;
      // Por debajo de la dosis del checkpoint no cuenta ni a favor ni en contra
      if (b.targets.length < b.baseSets || b.targets.some(t => t < b.baseTarget)) b.counts = false;
      did.push(`${b.name}: ${doseTxt(b)}, descanso ${b.rest} s`);
    } else {
      if (locked) return undo(`${b.name} ya está empezado: no se puede quitar ni sustituir (puede saltarlo desde la pantalla del entreno).`);
      if (o.op === 'remove') { s.blocks.splice(i, 1); did.push(`quitado ${b.name}`); }
      else { const nb = { ...itemToBlock(st, o.exercise), tag: 'Cambiado' }; s.blocks.splice(i, 1, nb); did.push(`${b.name} → ${nb.name} ${doseTxt(nb)}`); }
    }
  }
  if (!s.blocks.length) return undo('La sesión se quedaría vacía.');
  if (prefix() !== done) return undo('Ese cambio alteraría series que ya ha hecho.');
  if (a.started && C.buildSteps(s).length <= a.step) return undo('No quedaría nada por hacer en el entreno en curso.');
  (s.notes = s.notes || []).push({ icon: '🤝', text: `Cambio acordado en el chat: ${did.join('; ')}.${reason ? ` ${reason.slice(0, 200)}` : ''}` });
  return { out: `Hecho: ${did.join('; ')}.${gearWarning(st, ops.filter(o => o.exercise).map(o => o.exercise))}\n${sessionText(st)}`, changed: true, did: `Sesión de hoy: ${did.join('; ')}`,
    card: { title: s.title || s.templateName, when: a.started ? 'entreno en curso' : 'sesión de hoy', note: did.join('; '), today: true, items: s.blocks.map(b => ({ id: b.exId, name: b.name, dose: doseTxt(b) })) } };
}

// ---------- Plan de los próximos días ----------
const NEUTRAL = { energy: 3, sleep: 3, motivation: 3, soreness: {}, pain: [], time: 40 };
export function planText(st, days = 7) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const r = routineFor(st, d), k = C.dayKey(d);
    const fixed = st.routines?.dates?.[k] ? 'solo esta fecha' : 'se repite cada semana';
    const own = Object.keys(G.PARTS).map(p => [p, partFor(st, p, d)]).filter(([, l]) => l).map(([p, l]) => `. ${G.PARTS[p].name} puesto por ti: ${G.listText(l)}`).join('');
    const what = r?.rest ? 'descanso (puesto por ti)'
      : r && C.isTrainingDay(st, d) ? `rutina tuya «${r.title}» (${fixed}): ${r.items.map(itemText).join(', ')}`
      : C.isTrainingDay(st, d) ? 'sesión automática del motor' : 'descanso';
    out.push(`- ${WEEKDAYS_LONG[d.getDay()]} ${k}${i ? '' : ' (HOY)'}: ${what}${C.isTrainingDay(st, d) ? own : ''}`);
  }
  if (!st.active && !routineFor(st)) {
    const s = C.buildSession(st, NEUTRAL);
    out.push(`Próxima sesión automática (aún se ajustará con su check-in) · ${s.templateName}: ${s.blocks.map(b => `${b.exId} ${b.name} ${doseTxt(b)}`).join('; ')}. Calentamiento: ${G.listText(s.warmup)}. Estiramientos: ${G.listText(s.cooldown)}.`);
  }
  const week = Object.entries(st.routines?.week || {});
  if (week.length) out.push(`Rutinas semanales guardadas (detalle): ${week.map(([d, r]) => `${WEEKDAYS_LONG[d]} «${r.title}»: ${r.items.map(doseOf).join(', ')}`).join(' | ')}.`);
  return out.join('\n');
}
