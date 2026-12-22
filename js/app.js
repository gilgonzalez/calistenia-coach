import {
  TRACKS, TRACK_ORDER, ACHIEVEMENTS, TIER_LABEL, RPE_OPTIONS, MOBILITY, TEST_FIELDS, PAIN_ZONES,
  EQUIP_LABEL, WEEKDAYS, WEEKDAYS_LONG, RANKS, COOLDOWN, YT, GOALS,
} from './data.js';
import * as P from './pose.js';
import * as T from './trainer.js';
import * as CH from './chat.js';
import { mascot, moodFor } from './mascot.js';
import * as M from './memory.js';
import * as C from './coach.js';
import { load, save, exportData, parseImport, defaultState } from './store.js';
import * as PG from './program.js';
import { EXINFO, exInfo } from './exinfo.js';
import { figureSVG, animateFigures } from './figure.js';
import * as SP from './speech.js';
import * as CO from './coaches.js';
import * as MG from './mygym.js';
import * as MGM from './mygym-map.js';
import * as PH from './photos.js';
import * as PDB from './photo-db.js';
import * as NV from './neural-voice.js';
import * as BR from './brain.js';
import * as RT from './routines.js';
import * as AC from './activities.js';
import * as SPT from './sports.js';
import * as SV from './sports-view.js';
import * as CL from './challenges.js';
import * as TQ from './technique.js';
import * as J from './journal.js';
import * as JV from './journal-view.js';
import * as SL from './sleep.js';
import * as SLV from './sleep-view.js';
import * as MD from './media.js';

let S = load();
const ui = { ck: null, summary: null, testResult: null, test: {}, ob: null, cur: null, curKey: null, beeped: false, confirm: null, routine: null, an: null, editing: null, spoken: null, chatBusy: false, rec: null };
// MyGym: cuenta, listas de rutinas, rutina abierta y estado de la sincronización
const mg = { user: MG.cachedUser(), scope: 'mine', lists: {}, loading: null, listErr: null, w: null, wLoading: null, wErr: null, busy: false, err: null, syncing: false, msg: null };
const $app = document.getElementById('app');
const persist = () => save(S);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = r => { if (location.hash === '#/' + r) render(); else location.hash = '#/' + r; };
const fmtDate = d => new Date(d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtSecs = s => s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
const unit = b => b.type === 'time' ? 's' : '';
const targetTxt = b => {
  const ts = b.targets;
  const same = ts.every(t => t === ts[0]);
  const side = b.side ? ' /lado' : '';
  return same ? `${ts.length} × ${ts[0]}${unit(b)}${side}` : `${ts.join('-')}${unit(b)}${side}`;
};

const ytUrl = (it, id) => `https://www.youtube.com/results?search_query=${encodeURIComponent((it.yt || YT[id] || it.name.replace(/\(.*?\)/g, '')) + ' técnica')}`;
const ytLink = (it, id) => `<a class="yt" href="${ytUrl(it, id)}" target="_blank" rel="noopener">▶ Ver ejemplo en vídeo</a>`;
const howTo = (it, id) => it.desc ? `<details class="how"><summary>¿Cómo se hace?</summary><p>${esc(it.desc)}</p>${ytLink(it, id)}</details>` : '';
const itemDur = it => `${it.secs ? `${it.secs} s` : it.reps ? `${it.reps} reps` : (it.dur || '')}${it.side ? ' por lado' : ''}${(it.sets || 1) > 1 ? ` · ${it.sets} rondas` : ''}`;
const lastAnalysis = exId => [...(S.analyses || [])].reverse().find(a => a.exId === exId);

// ---------- Utilidades de UI ----------

const voiceOn = () => S.settings.voice !== false;
// Voz v3: cada mascota tiene su voz (género, acento, tono y velocidad); el usuario solo ajusta la velocidad.
// (la migración de ajustes vive en store.js y también se aplica al importar copias)
const applyVoice = () => { const v = CO.coachVoice(S); T.configureVoice({ ...v, speed: S.settings.voiceSpeed || 1, neuralOn: S.settings.neural === true }); };
applyVoice();
// Habla una sola vez por clave (evita repetir en cada re-render)
function speak(key, text) {
  if (ui.spoken === key) return;
  ui.spoken = key;
  T.say(text, voiceOn());
}

function toast(html) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 3800);
}
const announce = fresh => fresh.forEach((a, i) => setTimeout(() => toast(`<span class="medal-ic sm ${a.tier}">${a.icon}</span><div><b>¡Medalla nueva!</b><div class="small">${esc(a.name)}</div></div>`), i * 600));

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  document.body.appendChild(cv);
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const cols = ['#ff7a1a', '#ffb36b', '#3ccf7a', '#ffcf3d', '#f2f3f5', '#4da3ff'];
  const ps = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 3,
    c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
  }));
  const t0 = performance.now();
  const frame = t => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    }
    if (t - t0 < 3000) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

const prevTxt = b => b.prev ? `${b.prev.logs.join(' · ')}${b.type === 'time' ? ' s' : ''}` : null;

function beep(times = 2) {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    [0, 0.25].slice(0, times).forEach(t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* sin audio */ }
  navigator.vibrate?.(times > 1 ? [200, 100, 200] : 120);
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* no soportado */ }
}

function lineChart(points, { h = 150, suffix = '' } = {}) {
  if (points.length < 2) return '<p class="muted small">Necesitas al menos 2 registros para ver la evolución.</p>';
  const w = 340, px = 30, py = 20;
  const ys = points.map(p => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const x = i => px + (i * (w - px * 2)) / (points.length - 1);
  const y = v => h - py - ((v - min) / (max - min)) * (h - py * 2);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const area = `${d} L${x(points.length - 1).toFixed(1)},${h - py} L${x(0).toFixed(1)},${h - py} Z`;
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">
    <path d="${area}" class="chart-area"/>
    <path d="${d}" class="chart-line"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="3.5" class="chart-dot"/>`).join('')}
    <text x="${x(0)}" y="${y(points[0].y) - 8}" class="chart-lbl" text-anchor="start">${points[0].y}${suffix}</text>
    <text x="${x(points.length - 1)}" y="${y(points[points.length - 1].y) - 8}" class="chart-lbl strong" text-anchor="end">${points[points.length - 1].y}${suffix}</text>
    <text x="${x(0)}" y="${h - 4}" class="chart-axis" text-anchor="start">${esc(points[0].label)}</text>
    <text x="${x(points.length - 1)}" y="${h - 4}" class="chart-axis" text-anchor="end">${esc(points[points.length - 1].label)}</text>
  </svg>`;
}

function barChart(bars, { h = 140, goal = null } = {}) {
  const w = 340, px = 10, py = 22;
  const max = Math.max(goal || 0, ...bars.map(b => b.v), 1);
  const bw = (w - px * 2) / bars.length;
  const y = v => h - py - (v / max) * (h - py * 2);
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img">
    ${goal ? `<line x1="${px}" x2="${w - px}" y1="${y(goal)}" y2="${y(goal)}" class="chart-goal"/><text x="${w - px}" y="${y(goal) - 4}" class="chart-axis" text-anchor="end">objetivo ${goal}</text>` : ''}
    ${bars.map((b, i) => `
      <rect x="${px + i * bw + bw * 0.18}" y="${y(b.v)}" width="${bw * 0.64}" height="${Math.max(0, h - py - y(b.v))}" rx="4" class="${goal && b.v >= goal ? 'chart-bar ok' : 'chart-bar'}"/>
      ${b.v ? `<text x="${px + i * bw + bw / 2}" y="${y(b.v) - 4}" class="chart-lbl" text-anchor="middle">${b.v}</text>` : ''}
      <text x="${px + i * bw + bw / 2}" y="${h - 6}" class="chart-axis" text-anchor="middle">${esc(b.label)}</text>`).join('')}
  </svg>`;
}

const nav = active => `
  <nav class="tabbar">
    ${[['home', '🏠', 'Hoy'], ['program', '🗺️', 'Programa'], ['journal', '📔', 'Diario'], ['tech', '📹', 'Técnica'], ['history', '📊', 'Progreso'], ['profile', '👤', 'Perfil']]
      .map(([r, i, l]) => `<a href="#/${r}" class="${active === r || (r === 'history' && active === 'medals') ? 'on' : ''}"><span>${i}</span>${l}</a>`).join('')}
  </nav>`;
const subtabs = cur => `<header class="top"><h1>Progreso</h1></header><nav class="subtabs" aria-label="Progreso">${[['history', 'Historial'], ['medals', 'Logros']].map(([r, l]) => `<a href="#/${r}" ${r === cur ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

const page = (body, active) => `<main class="page">${body}</main>${daySheet()}${challengeSheet()}${active ? nav(active) : ''}`;
const REST_LINES = ['Respira hondo por la nariz. La siguiente serie es la que cuenta.', 'Un sorbo de agua y sacude los brazos.', 'Visualiza la técnica perfecta antes de empezar.', 'Afloja hombros y cuello. Tensión solo donde toca.', 'Lo estás haciendo bien. Mantén la calidad.', 'Piensa en la bajada lenta: ahí está la fuerza.', 'Concéntrate. Nada de móvil, que te estoy viendo.'];

function seg(key, val, options, group = 'ck') {
  return `<div class="seg">${options.map(([v, l]) => `<button class="${val === v ? 'on' : ''}" data-a="set" data-g="${group}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
}

// Selector de entrenador: los 9 personajes con su retrato
function coachPicker(cur, group) {
  return `<div class="coach-grid">${CO.COACH_IDS.map(id => {
    const c = CO.COACHES[id];
    return `<button class="coach-card ${cur === id ? 'on' : ''}" data-a="coach-pick" data-g="${group}" data-c="${id}" aria-pressed="${cur === id}">
      ${mascot(cur === id ? 'proud' : 'happy', { size: 62, coach: id })}<b>${c.name}</b><span class="small muted">${c.emoji} ${c.tagline}</span></button>`;
  }).join('')}</div>`;
}

// ---------- Onboarding ----------

function vOnboarding() {
  const ob = ui.ob || (ui.ob = { step: 0, d: { name: '', age: '', height: '', weight: '', days: [1, 3, 5], equip: { bar: false, dips: false }, tone: 'duro' } });
  const d = ob.d;
  if (ob.step === 0) return page(`
    <div class="hero">
      <div class="hero-icon">🤸</div>
      <h1>Tu coach de calistenia</h1>
      <p>Desde cero hasta el muscle-up: evaluación, sesiones que se adaptan a cómo llegas cada día, corrección de técnica y broncas cuando hagan falta. Y cuando necesites a tu entrenador en persona, pulsa el silbato 📣.</p>
      <ul class="bullets">
        <li>🧭 Progresiones por niveles con checkpoints</li>
        <li>🩺 Check-in diario que readapta la sesión</li>
        <li>📏 Evaluaciones cada 4 semanas</li>
        <li>🏅 Medallas, XP y rangos</li>
      </ul>
      <button class="btn primary big" data-a="ob-next">Empezar</button>
    </div>`);
  if (ob.step === 1) return page(`
    <h2>Primero, tú</h2>
    <label class="field">¿Cómo te llamo?<input id="ob-name" value="${esc(d.name)}" placeholder="Tu nombre" autocomplete="given-name"></label>
    <div class="grid3">
      <label class="field">Edad<input id="ob-age" type="number" inputmode="numeric" value="${esc(d.age)}"></label>
      <label class="field">Altura (cm)<input id="ob-height" type="number" inputmode="numeric" value="${esc(d.height)}"></label>
      <label class="field">Peso (kg)<input id="ob-weight" type="number" inputmode="decimal" step="0.1" value="${esc(d.weight)}"></label>
    </div>
    <button class="btn primary big" data-a="ob-next">Siguiente</button>`);
  if (ob.step === 2) return page(`
    <h2>Plan semanal</h2>
    <p class="muted">¿Qué días vas a entrenar? Para empezar, 3 días no consecutivos es lo ideal.</p>
    <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button class="${d.days.includes(i) ? 'on' : ''}" data-a="ob-day" data-v="${i}">${WEEKDAYS[i]}</button>`).join('')}</div>
    <h3>Material</h3>
    <label class="toggle"><input type="checkbox" id="ob-bar" ${d.equip.bar ? 'checked' : ''}><span>Tengo barra de dominadas</span></label>
    <label class="toggle"><input type="checkbox" id="ob-dips" ${d.equip.dips ? 'checked' : ''}><span>Tengo paralelas o dos sillas robustas</span></label>
    <p class="muted small">Sin barra se puede empezar, pero para progresar en tirón acabarás necesitándola (una de puerta vale).</p>
    <h3>¿Cuál es tu gran objetivo?</h3>
    <p class="muted small">Lo entrenaremos primero en todas las sesiones y te diré cuánto te falta.</p>
    ${goalPicker(d.goal || 'general', 'ob')}
    <h3>Elige a tu entrenador</h3>
    <p class="muted small">Todos saben lo mismo; cambia su carácter. Puedes cambiarlo cuando quieras en tu perfil.</p>
    ${coachPicker(d.coach || 'bruno', 'ob')}
    <h3>¿Cómo quieres que te hable?</h3>
    ${seg('tone', d.tone, [['duro', '🔥 Sin piedad'], ['suave', '🤝 Firme pero amable']], 'ob')}
    <button class="btn primary big" data-a="ob-next">Siguiente</button>`);
  if (ob.step === 3) return page(`
    <h2>Evaluación inicial</h2>
    <p class="muted">Para saber desde dónde empiezas. Calienta 5 minutos, haz cada prueba una vez dando el máximo con buena técnica, y descansa 2-3 minutos entre pruebas.</p>
    ${testForm(d.equip)}
    <button class="btn primary big" data-a="ob-finish">Calcular mi punto de partida</button>`);
  return '';
}

// ---------- Hoy ----------

// Inicio en tres ideas: qué toca hoy, tu semana y tu camino. Lo pendiente solo aparece si lo hay.
function vHome() {
  const p = S.profile;
  const msg = C.coachMessage(S);
  const rank = C.rankFor(S.xp);
  const streak = C.weekStreak(S);
  const today = new Date();
  const ws = new Date(today); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
  const doneDays = new Set(S.workouts.map(w => C.dayKey(w.date) + (w.kind === 'training' ? 'T' : 'M')));
  const week = [...Array(7)].map((_, i) => {
    const d = new Date(ws); d.setDate(ws.getDate() + i);
    const k = C.dayKey(d);
    const planned = C.isTrainingDay(S, d);
    const done = doneDays.has(k + 'T'), mob = doneDays.has(k + 'M');
    const past = k < C.dayKey() && k >= C.dayKey(p.createdAt);
    const cls = done ? 'done' : mob ? 'mob' : planned && past ? 'miss' : planned ? 'plan' : '';
    const x = dayInfo(k);
    return `<button class="wd ${cls} ${k === C.dayKey() ? 'today' : ''}" data-a="day-open" data-k="${k}" aria-label="${esc(`${dayName(x)}: ${dayLine(x)}`)}"><span>${WEEKDAYS[d.getDay()][0]}</span><i>${done ? '✓' : x.sports.length ? AC.icon(x.sports[0].sport) : mob ? '~' : planned && past ? '✗' : x.kind === 'routine' ? '🤝' : planned ? '•' : ''}</i></button>`;
  }).join('');

  return page(`
    <header class="top">
      <div><div class="muted small cap">${today.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Hola, ${esc(p.name)}</h1></div>
      <a class="rank-pill" href="#/medals" aria-label="Rango ${esc(rank.name)}. Ver logros">${rank.icon} ${rank.name}</a>
    </header>
    ${todayHero(msg)}
    ${challengesHome()}
    <section class="h-sec">
      <div class="row between"><h3>Tu semana</h3>${streak ? `<span class="muted small">🔥 ${streak} ${streak === 1 ? 'semana cumplida' : 'semanas seguidas'}</span>` : ''}</div>
      <div class="week">${week}</div>
    </section>
    ${pendingList(msg)}
    <section class="h-sec">
      <h3>Tu camino</h3>
      <div class="h-list">${pathRow()}
        <a class="h-row" href="#/medals"><span class="h-ic">${rank.icon}</span><span class="grow"><b>${esc(rank.name)}</b><span class="bar thin"><i style="width:${Math.round(rank.pct * 100)}%"></i></span><span class="muted small">${S.xp} XP${rank.next ? ` · faltan ${rank.next.xp - S.xp} para ${esc(rank.next.name)}` : ''}</span></span><span class="chev">›</span></a>
      </div>
    </section>
  `, 'home');
}

// Lo que toca hoy: una sola tarjeta, con lo que dice el entrenador y un botón principal
function todayHero(msg) {
  const x = dayInfo(C.dayKey());
  const td = C.testDue(S);
  const go1 = (label, a) => `<button class="btn primary big" ${a}>${label}</button>`;
  const alt = (label, a) => `<button class="btn-link" ${a}>${label}</button>`;
  let title, sub = '', cta;
  if (S.active?.started) {
    title = S.active.session.title || S.active.session.templateName || 'Entreno en curso';
    sub = 'Entreno en curso';
    cta = `${go1('▶ Continuar', 'data-a="resume"')}${alt('Cancelar el entreno', 'data-a="run-stop-ask"')}
      ${ui.confirm === 'run-stop' ? dialog('¿Detener el entreno en curso?', 'Se pierde el progreso de esta sesión. Volverás a la sesión de hoy sin empezar, para comenzarla de nuevo aquí o en MyGym.', 'Seguir entrenando', 'Detener', 'run-stop') : ''}`;
  } else if (msg.trainedToday) {
    title = 'Entreno completado ✓';
    sub = planLine(x);
    cta = alt('🧘 Añadir 10 min de movilidad', 'data-a="go" data-r="mobility"');
  } else if (td.due && S.tests.length) {
    title = 'Toca evaluación';
    sub = 'Cada 4 semanas medimos cuánto has avanzado';
    cta = `${go1('📏 Hacer la evaluación', 'data-a="go" data-r="test"')}${alt('Prefiero entrenar normal', 'data-a="start-checkin"')}`;
  } else if (x.kind === 'rest') {
    title = 'Día de descanso';
    sub = x.fixed ? `Acordado con ${CO.coachName(S)}` : 'Recuperar también es entrenar';
    cta = `<div class="row">${`<button class="btn ghost grow" data-a="go" data-r="mobility">🧘 Movilidad</button><button class="btn ghost grow" data-a="start-checkin">Entrenar igualmente</button>`}</div>`;
  } else {
    title = x.kind === 'routine' ? x.r.title : C.nextTitle(S);
    sub = x.kind === 'routine' ? `${x.r.items.length} ${x.r.items.length === 1 ? 'ejercicio' : 'ejercicios'} · acordada con ${CO.coachName(S)}` : 'Se ajusta a cómo llegues hoy';
    cta = `${go1('💪 Empezar entreno', 'data-a="start-checkin"')}<div class="row center">${alt(x.kind === 'routine' ? 'Ver ejercicios' : 'Cambiar o descansar', `data-a="day-open" data-k="${x.k}"`)}${mg.user ? alt('Rutinas de MyGym', 'data-a="go" data-r="mygym"') : ''}</div>`;
  }
  return `<section class="day-hero ${msg.level}">
    <div class="today-lbl">Hoy</div>
    <h2>${esc(title)}</h2>
    ${sub ? `<p class="muted">${esc(sub)}</p>` : ''}
    <button class="today-coach" data-a="bz-open" aria-label="Hablar con ${esc(CO.coachName(S))}">${mascot(moodFor(msg.level), { size: 44, coach: CO.coachId(S) })}<span>${esc(msg.text)}</span></button>
    ${cta}
  </section>`;
}

// Avisos que piden algo de ti. Las filas con cuerpo se despliegan; se ven tres y el resto, al pedirlo.
function pendingList(msg) {
  const rows = [];
  const fold = (icon, title, sub, body) => rows.push(`<details class="h-fold"><summary class="h-row"><span class="h-ic">${icon}</span><span class="grow"><b>${esc(title)}</b><span class="muted small">${esc(sub)}</span></span><span class="chev">›</span></summary><div class="h-body">${body}</div></details>`);
  for (const w of C.training(S).filter(w => w.feedback === 'pending' && Date.now() - Date.parse(w.date) < 7 * 864e5)) {
    fold('🏋️', `¿Qué tal «${w.templateName || w.title}»?`, 'Hecho en MyGym · valóralo', `<p class="small">MyGym no guarda tus series: dime cómo fue y ${esc(CO.coachName(S))} ajusta tus niveles.</p>
      <div class="row">${Object.entries(C.FEEDBACK).map(([k, f]) => `<button class="btn ${k === 'all' ? 'primary' : 'ghost'} small" data-a="mg-feedback" data-id="${w.id}" data-v="${k}">${f.label}</button>`).join('')}</div>`);
  }
  for (const [id, q] of Object.entries(S.mygym?.planned || {}).filter(([, q]) => Date.now() - Date.parse(q.at) < 2 * 864e5)) {
    rows.push(`<a class="h-row" href="#/mygym-go/${id}"><span class="h-ic">🏋️</span><span class="grow"><b>${esc(q.templateName || 'Tu sesión')}</b><span class="muted small">Te espera en MyGym</span></span><span class="chev">›</span></a>`);
  }
  const review = T.weeklyReview(S);
  if (review) fold('📋', 'Tu semana pasada', `${review.done} de ${review.target} sesiones`, `<div class="stats mini"><div><b>${review.reps}</b><span>reps</span></div><div><b>${review.minutes}</b><span>min</span></div><div><b>${review.prs}</b><span>récords</span></div><div><b>${review.ups.length}</b><span>niveles</span></div></div>
    <p class="small">${esc(review.verdict)}</p><p class="small accent">👉 ${esc(review.focus)}</p><button class="btn ghost small" data-a="review-ok">Entendido</button>`);
  const ph = PH.photoDue(S);
  if (ph.due) fold('📸', ph.first ? 'Tus fotos de inicio' : 'Toca seguimiento visual', ph.first ? 'Unos 3 minutos, con siluetas guía' : `Hace ${ph.since} días de las últimas`, `<div class="row"><button class="btn primary small" data-a="ph-start">Hacer las fotos</button><button class="btn ghost small" data-a="ph-snooze">Recuérdamelo en 3 días</button></div>`);
  for (const t of msg.tips) fold('💬', `Consejo de ${CO.coachName(S)}`, t, `<p class="small">${esc(t)}</p>`);
  if (!rows.length) return '';
  return `<section class="h-sec"><h3>Pendiente</h3><div class="h-list">${rows.slice(0, 3).join('')}
    ${rows.length > 3 ? `<details class="h-more"><summary class="btn-link">Ver ${rows.length - 3} más</summary>${rows.slice(3).join('')}</details>` : ''}</div></section>`;
}

// Programa por etapas si está activo; si no, el objetivo
function pathRow() {
  const row = (r, icon, title, sub, pct) => `<a class="h-row" href="#/${r}"><span class="h-ic">${icon}</span><span class="grow"><b>${esc(title)}</b>${pct == null ? '' : `<span class="bar thin"><i style="width:${Math.round(pct * 100)}%"></i></span>`}<span class="muted small">${esc(sub)}</span></span><span class="chev">›</span></a>`;
  const si = PG.stageInfo(S);
  if (si?.active && !si.finished) {
    const next = si.goals.filter(g => !g.done).sort((x, y) => y.pct - x.pct)[0];
    return row('program', si.stage.icon, `Etapa ${si.index + 1} de ${si.total} · ${si.stage.name}`, `${si.done}/${si.goals.length} metas${next ? ` · la más cerca: ${next.target}` : ''}`, si.goals.reduce((n, g) => n + g.pct, 0) / si.goals.length);
  }
  const gi = T.goalInfo(S);
  if (!gi) return row('profile/plan', '🎯', 'Elige un objetivo', 'Primera dominada, pino, pistol…');
  if (!gi.general) return gi.done ? row('profile/plan', gi.goal.icon, `${gi.goal.name}: ¡conseguido!`, 'Elige un nuevo objetivo', 1)
    : row('program', gi.goal.icon, gi.goal.name, `${gi.remaining === 1 ? 'Falta 1 checkpoint' : `Faltan ${gi.remaining} checkpoints`} · unas ${gi.etaWeeks} semanas`, gi.pct);
  if (si?.finished) return row('program', '🏆', 'Programa completado', 'Todas las etapas superadas', 1);
  return S.program ? row('program', '⏸️', 'Programa en pausa', `Lo dejaste en la etapa ${si.index + 1}: ${si.stage.name}`) : row('program', '🗺️', 'Programa por etapas', 'Metas paso a paso que desbloquean ejercicios');
}

// ---------- Agenda: qué toca cada día ----------

function dayInfo(k) {
  const d = new Date(`${k}T12:00`);
  const fixed = S.routines?.dates?.[k] || null;
  const r = RT.routineFor(S, d);
  const done = S.workouts.filter(w => C.dayKey(w.date) === k);
  const sports = AC.on(S, k);
  const trains = C.isTrainingDay(S, d);
  const past = k < C.dayKey();
  const kind = done.some(w => w.kind === 'training') ? 'done' : past ? 'past' : !trains ? 'rest' : r?.items ? 'routine' : 'auto';
  return { d, k, r, fixed, done, sports, past, kind, today: k === C.dayKey(), weekly: !fixed && !!S.routines?.week?.[d.getDay()] };
}
const dayName = x => (x.today ? 'Hoy' : C.daysBetween(C.dayKey(), x.k) === 1 ? 'Mañana' : x.d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
const DAY_ICON = { done: '✅', past: '·', rest: '😴', routine: '🤝', auto: '⚙️' };
const sportsLine = l => l.map(a => `${AC.icon(a.sport)} ${a.sport} ${a.minutes} min`).join(', ');
const dayLine = x => (x.kind === 'past' && x.sports.length ? sportsLine(x.sports) : `${planLine(x)}${x.sports.length ? ` · ${sportsLine(x.sports)}` : ''}`);
const planLine = x => (x.kind === 'done' ? x.done.filter(w => w.kind === 'training').map(w => w.title || w.templateName || 'Entreno').join(', ')
  : x.kind === 'routine' ? x.r.title : x.kind === 'auto' ? 'Sesión automática' : x.kind === 'rest' ? 'Descanso' : 'Sin entreno');

// Próximos 7 días (y lo acordado para más adelante). Cada día se abre para ver y cambiar lo que toca.
function routinesSection() {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return C.dayKey(d); });
  const later = Object.keys(S.routines?.dates || {}).filter(k => k > days[6]).sort();
  const name = esc(CO.coachName(S));
  return `<h3 class="sec-title">Tu agenda</h3>
    <section class="card agenda">${[...days, ...later].map(k => { const x = dayInfo(k); return `<button class="ag-row ${x.kind} ${x.today ? 'today' : ''}" data-a="day-open" data-k="${k}">
      <span class="ag-ic">${DAY_ICON[x.kind]}</span><span class="grow"><b>${esc(dayName(x))}</b><span class="muted small">${esc(dayLine(x))}${x.kind === 'routine' ? ` · ${x.r.items.length} ejercicios` : ''}</span></span><span class="chev">›</span></button>`; }).join('')}</section>
    ${BR.enabled(S) ? `<button class="btn ghost big" data-a="bz-ask" data-v="Organízame los próximos 7 días según cómo voy.">✨ Que ${name} organice mi semana</button>`
      : `<p class="muted small">Conecta a ${name} con Claude en tu perfil para pedirle rutinas y cambios desde el chat.</p>`}`;
}

const routineList = items => `<ul class="rt-list">${items.map(x => { const f = EXINFO[x.id]; return `<li><span class="rt-fig">${f ? figureSVG(f.pose, { size: 46 }) : x.icon || '💪'}</span><span class="grow">${esc(x.name)}</span><b>${esc(x.dose)}</b></li>`; }).join('')}</ul>`;

const activityItem = a => `<div class="list-item"><button class="act-open grow" data-a="act-edit" data-id="${a.id}" aria-label="Corregir ${esc(a.sport)}"><span>${AC.icon(a.sport)}</span><span class="grow"><b>${esc(a.sport)}</b><span class="muted small">${fmtDate(a.date)} · ${a.minutes} min${a.level ? ` · nivel ${a.level} (${AC.LEVELS[a.level]})` : ''}${SPT.summary(a) ? `<br>${esc(SPT.summary(a))}` : ''}${a.note ? `<br>${esc(a.note)}` : ''}</span></span></button><button class="mem-x" data-a="act-del" data-id="${a.id}" aria-label="Borrar ${esc(a.sport)}">✕</button></div>`;

function daySheet() {
  if (!ui.day) return '';
  const x = dayInfo(ui.day);
  const open = !x.past && x.kind !== 'done' && !(x.today && S.active?.started);
  const wd = WEEKDAYS_LONG[x.d.getDay()];
  const body = x.kind === 'routine' ? `${routineList(x.r.items.map(RT.cardItem))}${x.r.note ? `<p class="muted small">${esc(x.r.note)}</p>` : ''}<p class="muted small">${x.weekly ? `Se repite todos los ${wd}.` : 'Solo para esta fecha.'}</p>`
    : x.kind === 'auto' ? '<p class="muted">La sesión se prepara ese día según tu nivel, tu descanso y cómo llegues.</p>'
    : x.kind === 'rest' ? `<p class="muted">${x.fixed ? 'Descanso puesto para esta fecha.' : 'No es uno de tus días de entreno.'} Recuperar también es entrenar.</p>`
    : x.kind === 'past' && !x.sports.length ? '<p class="muted">Ese día no registraste ningún entreno.</p>' : '';
  return `<div class="sheet-ov" role="dialog" aria-modal="true" aria-labelledby="day-t"><div class="sheet-bg" data-a="day-close"></div><div class="sheet day-sheet">
    <div class="bz-grab"></div>
    <div class="row between"><h2 id="day-t">${esc(dayName(x))}</h2><button class="icon-btn" data-a="day-close" aria-label="Cerrar">✕</button></div>
    ${x.kind === 'past' && x.sports.length ? '' : `<p class="accent"><b>${DAY_ICON[x.kind]} ${esc(planLine(x))}</b></p>`}
    ${body}
    ${x.done.filter(w => w.kind === 'training').map(w => `<a class="list-item" href="#/workout/${w.id}"><div class="grow"><b>${esc(w.title || w.templateName || 'Entreno')}</b><div class="muted small">${w.duration} min · +${w.xp} XP</div></div><span class="chev">›</span></a>`).join('')}
    ${x.sports.map(activityItem).join('')}
    ${CL.all(S).map(c => [c, CL.day(c, x.k)]).filter(([, d]) => d.n).map(([c, d]) => `<button class="list-item ch-day" data-a="ch-see" data-id="${esc(c.id)}" data-k="${x.k}"><span>${esc(c.icon)}</span><span class="grow"><b>Reto: ${esc(c.name.toLowerCase())}</b><span class="muted small">${num(d.n)} de ${num(d.goal)}${d.met ? ' · cumplido ✓' : ''}</span></span><span class="chev">›</span></button>`).join('')}
    ${open ? `${x.today && x.kind !== 'rest' ? `<button class="btn primary big" data-a="plan-go">💪 Empezar</button>` : ''}
      ${BR.enabled(S) ? `<button class="btn ${x.today && x.kind !== 'rest' ? 'ghost' : 'primary'} big" data-a="bz-draft" data-v="${x.today ? 'Para hoy, ' : `Para el ${wd} ${x.d.getDate()}, `}">💬 Pedirle un cambio a ${esc(CO.coachName(S))}</button>` : ''}
      <div class="row center">
      ${x.kind !== 'rest' ? `<button class="btn ghost small" data-a="day-rest" data-k="${x.k}">😴 Descansar este día</button>` : ''}
      ${x.fixed ? `<button class="btn ghost small" data-a="routine-del" data-date="${x.k}">↩︎ Volver al plan normal</button>` : x.weekly && x.kind === 'routine' ? `<button class="btn ghost small" data-a="routine-del" data-day="${x.d.getDay()}">Quitar de todos los ${wd}</button>` : ''}
      </div>` : ''}
  </div></div>`;
}

// Cambio de plan hecho a mano, con opción de deshacer en el aviso
function changePlan(fn) {
  const before = RT.planSnapshot(S);
  const r = fn();
  persist();
  if (r.error) { toast(esc(r.out)); return; }
  ui.day = null;
  rerender();
  ui.undo = { before, after: RT.planSnapshot(S), t: null };
  toast(`<div class="grow">${esc(r.did)}</div><button class="btn ghost small" data-a="plan-undo">Deshacer</button>`);
}

// ---------- Retos diarios ----------

const num = CL.num;
const onChallenges = () => location.hash.startsWith('#/profile') && ui.profTab === 'challenges';
const chSel = () => CL.find(S, ui.chSel) || CL.all(S)[0] || null;
const chRing = (d, inner, cls = '') => `<span class="ch-ring ${d.met ? 'met' : ''} ${cls}" style="--p:${d.pct}"><span>${inner}</span></span>`;
const chStatus = d => (d.extra ? `Cumplido · ${num(d.extra)} de más` : d.met ? 'Cumplido' : d.n ? `Faltan ${num(d.left)}` : 'Sin empezar');
const streakTxt = n => `🔥 ${n} ${n === 1 ? 'día' : 'días seguidos'}`;

// Inicio: un vistazo y un toque para sumar lo mismo que la última vez; la fila abre el resto
function challengesHome() {
  const cs = CL.all(S);
  if (!cs.length) return '';
  const met = cs.filter(c => CL.day(c).met).length;
  return `<section class="h-sec">
    <div class="row between"><h3>Retos de hoy</h3>${met ? `<span class="muted small">${met} de ${cs.length} ${met === 1 ? 'cumplido' : 'cumplidos'}</span>` : ''}</div>
    <div class="h-list">${cs.map(c => {
      const d = CL.day(c), s = CL.stats(c), n = CL.lastAdd(c), name = esc(c.name);
      return `<div class="h-row ch-row"><button class="ch-open" data-a="ch-open" data-id="${esc(c.id)}" aria-label="${name}: ${d.n} de ${d.goal}. Abrir">${chRing(d, d.met ? '✓' : esc(c.icon))}<span class="grow"><b>${name} <span class="ch-n">${num(d.n)}<small>/${num(d.goal)}</small></span></b><span class="muted small">${chStatus(d)}${s.streak ? ` · ${streakTxt(s.streak)}` : ''}</span></span></button>
        <button class="plate ch-plus" id="chp-${esc(c.id)}" style="--c:${plateColor(n)}" data-a="ch-quick" data-id="${esc(c.id)}" data-n="${n}" aria-label="Sumar ${n} ${name.toLowerCase()}"><span>+${n}</span></button></div>`;
    }).join('')}</div>
  </section>`;
}

// Colores de los discos de halterofilia: 5 blanco, 10 verde, 15 amarillo, 20 azul, 25 o más rojo
const plateColor = n => (n >= 25 ? '#e5484d' : n >= 20 ? '#4b8df8' : n >= 15 ? '#ffc93c' : n >= 10 ? '#35b56a' : '#e9ebf0');

// Discos para sumar y la barra con lo que ya llevas ese día (tocar un disco de la barra lo quita)
function addPanel(c, d) {
  const at = `data-id="${esc(c.id)}" data-k="${d.k}"`;
  return `<div class="plates" role="group" aria-label="Sumar repeticiones">${CL.QUICK.map((n, i) => `<button class="plate" id="chq-${n}" style="--c:${plateColor(n)};--w:${17 + i}" data-a="ch-add" ${at} data-n="${n}" aria-label="Sumar ${n}"><span>+${n}</span></button>`).join('')}</div>
    ${d.adds.length ? `<div class="barbell"><div class="bar-rod">${d.adds.map((n, i) => `<button style="--c:${plateColor(n)};--h:${Math.round(46 + Math.min(n, 30) * 1.1)}px" data-a="ch-del-add" ${at} data-i="${i}" aria-label="Quitar ${n}">${num(n)}</button>`).join('')}</div></div>
      <p class="muted small center ch-hint">${d.adds.length === 1 ? 'Tu primera serie en la barra' : `${d.adds.length} series en la barra`} · toca un disco para quitarlo</p>` : ''}
    ${ui.chFree ? `<form class="row ch-free" data-ch="add" ${at}><input id="ch-n" name="n" type="number" inputmode="numeric" min="1" max="${CL.MAX_ADD}" step="1" required placeholder="¿Cuántas?" aria-label="Repeticiones" class="grow"><button class="btn primary">Cargar</button></form>` : '<button class="btn-link ch-more" data-a="ch-free">Otra cantidad</button>'}`;
}

// Lo que dice el entrenador según cómo va el día
function challengeCheer(d) {
  if (d.extra) return ['proud', `${num(d.extra)} de más. Lo de cumplir se te queda corto.`];
  if (d.met) return ['proud', '¡Reto cumplido! Hoy ya no me debes nada.'];
  if (d.pct >= 0.75) return ['happy', `Solo ${num(d.left)}. No me dejes esto a medias.`];
  if (d.pct >= 0.5) return ['happy', 'La mitad ya está. Ahora no se para.'];
  if (d.n) return ['happy', 'Buen arranque. Ve cargando discos a ratos.'];
  return S.profile.tone === 'duro' ? ['serious', 'La barra está vacía. Carga el primer disco.'] : ['happy', 'Cuando quieras: carga el primer disco.'];
}

function challengeSheet() {
  const c = ui.chOpen && CL.find(S, ui.chOpen);
  if (!c) return '';
  const d = CL.day(c), s = CL.stats(c);
  const pose = EXINFO[CL.figId(c)]?.pose;
  const [mood, said] = challengeCheer(d);
  return `<div class="sheet-ov" role="dialog" aria-modal="true" aria-labelledby="ch-t"><div class="sheet-bg" data-a="ch-close"></div><div class="sheet ch-sheet">
    <div class="ch-scene ${d.met ? 'met' : ''}" style="--p:${d.pct}">
      <div class="ch-water"></div>
      ${[75, 50, 25].map(m => `<i class="ch-mark" style="bottom:${m}%">${num(Math.round(d.goal * m / 100))}</i>`).join('')}
      <button class="icon-btn" data-a="ch-close" aria-label="Cerrar">✕</button>
      <h2 id="ch-t">${esc(c.name)}</h2>
      <div class="ch-count" role="status"><b id="ch-num">${num(d.n)}</b><span>de ${num(d.goal)}</span></div>
      ${s.streak ? `<span class="ch-flame">${streakTxt(s.streak)}</span>` : ''}
      <div class="ch-fig">${pose ? figureSVG(pose, { animate: true }) : `<span class="ch-emoji">${esc(c.icon)}</span>`}</div>
    </div>
    <div class="ch-say">${mascot(mood, { size: 50, coach: CO.coachId(S) })}<p>${esc(said)}</p></div>
    ${addPanel(c, d)}
    <button class="btn-link ch-more" data-a="ch-see" data-id="${esc(c.id)}">Ver calendario y medallas</button>
  </div></div>`;
}

// La escena reacciona a lo que acabas de sumar: sube el nivel, corre el contador y salta la cantidad
function animateScene(from, d, n) {
  const scene = document.querySelector('.ch-scene'), count = document.getElementById('ch-num');
  if (!scene || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  scene.style.setProperty('--p', from.pct);
  void scene.querySelector('.ch-water').offsetHeight;
  scene.style.setProperty('--p', d.pct);
  if (n) scene.insertAdjacentHTML('beforeend', `<span class="ch-fly" style="--c:${plateColor(n)}" aria-hidden="true">+${num(n)}</span>`);
  document.querySelector('.bar-rod button:last-child')?.classList.toggle('load', !!n);
  const t0 = performance.now(), step = t => {
    if (!count.isConnected) return;
    const k = Math.min(1, (t - t0) / 600);
    count.textContent = num(Math.round(from.n + (d.n - from.n) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const monthName = ym => { const t = new Date(`${ym}-01T12:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return C.dayKey(new Date(y, m - 1 + n, 1)).slice(0, 7); };

// Perfil › Retos: total, calendario con el detalle de cada día, medallas y gestión
function profChallenges() {
  if (ui.chForm) return challengeForm();
  const c = chSel();
  if (!c) return '<section class="card center"><b>Sin retos diarios</b><p class="muted small">Elige un ejercicio y una cantidad al día. La vas sumando a ratos y, a medianoche, vuelta a empezar.</p><button class="btn primary" data-a="ch-new">Crear un reto</button></section>';
  const today = C.dayKey();
  const s = CL.stats(c);
  const ym = ui.chMonth || today.slice(0, 7);
  const m = CL.month(c, ym);
  const k = ui.chDay || today, d = CL.day(c, k);
  const next = CL.nextMedal(c);
  const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  // Se puede ir un mes más atrás del primero, por si quieres apuntar lo de antes
  const first = shiftMonth(CL.firstMonth(c), -1);
  return `
    <div class="chips tech-f ch-pick">${CL.all(S).map(x => `<button class="${x === c ? 'on' : ''}" aria-pressed="${x === c}" data-a="ch-sel" data-id="${esc(x.id)}">${esc(x.icon)} ${esc(x.name)}</button>`).join('')}<button data-a="ch-new">＋ Nuevo</button></div>
    <section class="ch-total"><b>${num(s.total)}</b><span class="muted">${esc(c.name.toLowerCase())} en total</span></section>
    <div class="stats">${stat(s.streak, 'racha')}${stat(s.best, 'mejor racha')}${stat(s.met, s.met === 1 ? 'día cumplido' : 'cumplidos')}${stat(num(s.top?.n || 0), 'mejor día')}</div>
    <section class="card">
      <div class="row between ch-mon"><button class="icon-btn" data-a="ch-month" data-v="${shiftMonth(ym, -1)}" aria-label="Mes anterior" ${ym <= first ? 'disabled' : ''}>‹</button><div class="center"><b>${monthName(ym)}</b><div class="muted small">${num(m.total)} · ${m.met} ${m.met === 1 ? 'día cumplido' : 'días cumplidos'}</div></div><button class="icon-btn" data-a="ch-month" data-v="${shiftMonth(ym, 1)}" aria-label="Mes siguiente" ${ym >= today.slice(0, 7) ? 'disabled' : ''}>›</button></div>
      <div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${m.cells.map(x => (!x ? '<i></i>' : `<button id="cal-${x.k}" class="${x.met ? 'met' : x.n ? 'part' : ''} ${x.k === today ? 'now' : ''} ${x.k === k ? 'on' : ''}" style="--p:${x.pct}" data-a="ch-day" data-k="${x.k}" aria-pressed="${x.k === k}" aria-label="${fmtDate(`${x.k}T12:00`)}: ${x.n} de ${x.goal}" ${x.k > today ? 'disabled' : ''}>${+x.k.slice(8)}</button>`)).join('')}</div>
      <div class="ch-detail">
        <div class="row between"><div><b class="cap-first">${k === today ? 'Hoy' : esc(new Date(`${k}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</b><div class="muted small">${k !== today && !d.n ? 'Nada apuntado' : chStatus(d)}</div></div><span class="ch-n big">${num(d.n)}<small>/${num(d.goal)}</small></span></div>
        ${k === today ? `<button class="btn primary big" data-a="ch-open" data-id="${esc(c.id)}">Cargar repeticiones</button>` : `<button class="btn-link ch-fix" data-a="ch-fix" aria-expanded="${!!ui.chFix}">Corregir este día</button>${ui.chFix ? addPanel(c, d) : ''}`}
      </div>
    </section>
    <a class="card row between" href="#/medals/${esc(c.id)}"><div><b>🏅 Medallas · ${CL.won(c)}/${CL.medals(c).length}</b><div class="muted small">${next ? `La más cerca: ${esc(next.name)}${next.need > 1 ? ` (${num(next.now)}/${num(next.need)})` : ''}` : 'Las tienes todas'}</div></div><span class="chev">›</span></a>
    <div class="row center"><button class="btn-link" data-a="ch-edit">Editar reto</button><button class="btn-link bad" data-a="ch-del-ask">Borrar reto</button></div>
    ${ui.confirm === 'ch-del' ? dialog(`¿Borrar el reto de ${c.name.toLowerCase()}?`, `Se borran su historial (${num(s.total)} repeticiones) y sus medallas (${CL.won(c)}). Los demás retos no cambian.`, 'Cancelar', 'Borrar', 'ch-del') : ''}`;
}

function challengeForm() {
  const f = ui.chForm;
  const taken = new Set(CL.all(S).map(c => c.name));
  return `<form class="card" data-ch="save">
    <b>${f.id ? 'Editar reto' : 'Nuevo reto diario'}</b>
    ${f.id ? '' : `<div class="chips">${CL.IDEAS.filter(([n]) => !taken.has(n)).map(([n, g]) => `<button type="button" class="${f.name === n ? 'on' : ''}" data-a="ch-idea" data-v="${n}" data-n="${g}">${n}</button>`).join('')}</div>`}
    <label class="field">Ejercicio<input name="name" minlength="2" maxlength="24" required autocomplete="off" value="${esc(f.name)}" placeholder="Ej.: Sentadillas"></label>
    <label class="field">Repeticiones al día<input name="goal" type="number" inputmode="numeric" min="1" max="${CL.MAX_GOAL}" step="1" required value="${esc(f.goal)}"></label>
    ${f.id ? '<p class="muted small">El objetivo nuevo vale desde hoy. Los días anteriores conservan el suyo.</p>' : ''}
    ${f.err ? `<p class="warn-txt small" role="alert">${esc(f.err)}</p>` : ''}
    <div class="row ch-form-act"><button type="button" class="btn ghost" data-a="ch-cancel">Cancelar</button><button class="btn primary grow">${f.id ? 'Guardar' : 'Crear reto'}</button></div>
  </form>`;
}

function saveChallengeForm(form) {
  const name = form.elements.name.value, goal = +form.elements.goal.value, { id } = ui.chForm;
  const r = CL.saveChallenge(S, { id, name, goal });
  if (r.error) { ui.chForm = { id, name, goal, err: r.out }; rerender(); return; }
  persist();
  Object.assign(ui, { chForm: null, chSel: r.c.id }, id ? {} : { chDay: null, chMonth: null });
  rerender();
  window.scrollTo(0, 0);
  toast(esc(r.did));
}

// Suma repeticiones y lo celebra si toca. undo: aviso con «Deshacer» (en el inicio, donde no se ve la lista)
function addReps(id, n, { k, undo } = {}) {
  const before = RT.planSnapshot(S);
  const was = CL.find(S, id) && CL.day(CL.find(S, id), k);
  const r = CL.add(S, id, n, k);
  if (r.error) { toast(esc(r.out)); return; }
  ui.chFree = false;
  persist();
  const focus = document.activeElement?.id;
  rerender();
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  animateScene(was, r.now, n);
  const closed = r.justMet && r.now.k === C.dayKey();
  const name = esc(r.c.name.toLowerCase());
  navigator.vibrate?.(closed ? [40, 60, 80] : 15);
  const said = closed ? `<b>¡Reto cumplido!</b> ${num(r.now.n)} ${name} hoy` : `+${n} ${name} · ${num(r.now.n)}/${num(r.now.goal)}`;
  if (undo) {
    ui.undo = { before, after: RT.planSnapshot(S), t: null };
    document.querySelectorAll('.toast').forEach(x => x.remove());
    toast(`<div class="grow">${said}</div><button class="btn ghost small" data-a="plan-undo">Deshacer</button>`);
  } else if (closed) toast(`<div>${said}</div>`);
  if (closed) confetti();
  if (r.medals.length) setTimeout(() => announce(r.medals.filter(m => CL.find(S, id)?.medals[m.id])), closed || undo ? 2200 : 0);
}

// ---------- Check-in ----------

function vCheckin() {
  const night = SL.on(S, C.dayKey());
  const ck = ui.ck || (ui.ck = { energy: 3, sleep: SL.rating(night) || 3, motivation: 3, soreness: { upper: 0, lower: 0, core: 0 }, pain: [], time: 40, weight: '' });
  const five = labels => labels.map((l, i) => [i + 1, l]);
  const soreOpts = [[0, 'Nada'], [1, 'Leves'], [2, 'Bastantes'], [3, 'Muchas']];
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>¿Cómo llegas hoy?</h2></header>
    <p class="muted">Sé honesto. No uso esto para recortarte el entreno, sino para darte el que hoy te hace progresar.</p>
    <div class="q"><b>⚡ Energía</b>${seg('energy', ck.energy, five(['😵', '😩', '😐', '🙂', '🔥']))}</div>
    <div class="q"><b>😴 Cómo has dormido</b>${night ? `<div class="sub">Según lo que apuntaste: ${esc(SL.text(night))}</div>` : ''}${seg('sleep', ck.sleep, five(['Fatal', 'Mal', 'Normal', 'Bien', 'Genial']))}</div>
    <div class="q"><b>🧠 Ganas de entrenar</b>${seg('motivation', ck.motivation, five(['Ninguna', 'Pocas', 'Normal', 'Bastantes', 'A tope']))}</div>
    <div class="q"><b>🦴 Agujetas</b>
      <div class="sub">Tren superior</div>${seg('soreness.upper', ck.soreness.upper, soreOpts)}
      <div class="sub">Piernas</div>${seg('soreness.lower', ck.soreness.lower, soreOpts)}
      <div class="sub">Core</div>${seg('soreness.core', ck.soreness.core, soreOpts)}
    </div>
    <div class="q"><b>🩹 ¿Alguna molestia articular?</b>
      <div class="chips">${Object.entries(PAIN_ZONES).map(([k, l]) => `<button class="${ck.pain.includes(k) ? 'on warn' : ''}" data-a="pain" data-v="${k}">${l}</button>`).join('')}</div>
    </div>
    <div class="q"><b>⏱️ Tiempo disponible</b>${seg('time', ck.time, [[20, '20 min'], [40, '40 min'], [60, '60+ min']])}</div>
    <div class="q"><label class="field">⚖️ Peso de hoy (opcional, kg)<input id="ck-weight" type="number" inputmode="decimal" step="0.1" value="${esc(ck.weight)}"></label></div>
    <button class="btn primary big" data-a="gen">Preparar mi sesión</button>
  `);
}

// ---------- Vista previa ----------

function blockCard(b, i) {
  const t = b.track ? TRACKS[b.track] : null;
  return `<div class="blk ${b.intent}">
    <div class="blk-n">${i + 1}</div>
    <div class="grow">
      <div class="row between"><b>${esc(b.name)}</b>${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ''}</div>
      <div class="muted small">${t ? `${t.icon} ${t.name} · ` : ''}${targetTxt(b)} · descanso ${b.rest}s</div>
      ${b.tempo ? `<div class="small accent">Tempo: ${esc(b.tempo)}</div>` : ''}
      ${b.isAlt ? `<div class="small muted">Variante sin ${EQUIP_LABEL[b.needs]}</div>` : ''}
      ${b.prev ? `<div class="small prev">↩︎ Última vez: ${prevTxt(b)}${b.pr ? ` · récord ${b.pr}${unit(b)}` : ''}</div>` : ''}
      ${howTo(b, b.exId)}
    </div>
    ${BR.enabled(S) ? `<button class="icon-btn swap" data-a="bz-ask" data-v="${esc(`Cámbiame «${b.name}» por otro ejercicio parecido en la sesión de hoy.`)}" aria-label="Cambiar ${esc(b.name)}">⇄</button>` : ''}
  </div>`;
}

// Diálogo de confirmación propio (no usamos confirm() del navegador). «no» cierra; «ok» ejecuta okAction.
function dialog(title, text, noLabel, okLabel, okAction) {
  return `<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dlg-backdrop" data-a="dlg-close"></div><div class="dlg-box">
    <b id="dlg-t">${esc(title)}</b>
    <p class="muted small">${esc(text)}</p>
    <div class="row"><button class="btn ghost" data-a="dlg-close">${esc(noLabel)}</button><button class="btn danger" data-a="${okAction}">${esc(okLabel)}</button></div>
  </div></div>`;
}

function vPreview() {
  const a = S.active;
  if (!a) { go('home'); return ''; }
  const s = a.session;
  if (s.source === 'mygym') return vMygymPreview(s);
  const m = C.modeInfo(s.mode, C.analyzeHistory(S).daysSince);
  const rd = T.readiness(s.checkin);
  const mins = Math.round(s.blocks.reduce((a, b) => a + b.targets.length * ((b.type === 'time' ? Math.max(...b.targets) : Math.max(...b.targets) * 3) + b.rest), 0) / 60 + s.warmup.length * 0.8);
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="checkin">‹</button><h2>Tu sesión de hoy</h2></header>
    <section class="ready">
      <div class="ring sm" style="--p:${rd.score / 100}"><div class="big-count">${rd.score}</div></div>
      <div><b>Disposición: ${rd.label}</b><div class="small muted">${s.blocks.length} ejercicios · ~${mins} min${s.cycle && S.tests.length ? ` · ${s.cycle.icon} semana ${s.cycle.week}: ${s.cycle.name.toLowerCase()}` : ''}</div></div>
    </section>
    <section class="mode-card mode-${s.mode}">
      <div class="mode-emoji">${m.emoji}</div>
      <div><b>${m.label}</b>${s.format !== 'normal' ? ` <span class="tag">${s.format === 'superset' ? 'Superseries' : 'Pirámide'}</span>` : ''}<p class="small">${esc(m.desc)}</p></div>
    </section>
    <section class="card">
      <b>Por qué esta sesión</b>
      ${s.notes.map(n => `<p class="note"><span>${n.icon}</span>${esc(n.text)}</p>`).join('')}
    </section>
    <section class="card"><b>🔥 Calentamiento</b>
      <ul class="plain">${s.warmup.map(w => `<li>${esc(w.name)} <span class="muted">· ${itemDur(w)}</span>${howTo(w)}</li>`).join('')}</ul>
    </section>
    <section><h3>Bloque principal</h3>${s.blocks.map(blockCard).join('')}</section>
    <section class="card"><b>🧊 Estiramientos</b>
      <ul class="plain">${(s.cooldown || []).map(w => `<li>${esc(w.name)} <span class="muted">· ${itemDur(w)}</span>${howTo(w)}</li>`).join('')}</ul>
    </section>
    ${(() => {
      const here = `<button class="btn ${mg.user && S.settings.mygymFirst ? 'ghost' : 'primary big'}" data-a="begin">${mg.user ? `Empezar aquí con ${esc(CO.coachName(S))}` : 'Empezar'}</button>`;
      if (!mg.user) return here;
      // Primera vez con MyGym conectado: preguntar dónde hacerla (una sola vez)
      if (!S.settings.mygymAsked && !S.settings.mygymFirst) return `<section class="card"><b>¿Dónde quieres hacer esta sesión?</b>
          <p class="muted small">En MyGym la rutina usa sus ejercicios con vídeo. Al volver te preguntaré cómo fue para ajustar tus niveles.</p>
          <label class="toggle"><input type="checkbox" id="mg-always" checked><span>Realizarlas siempre en MyGym</span></label>
          <p class="muted small">Puedes cambiarlo cuando quieras en Perfil.</p></section>
        <button class="btn primary big" data-a="mg-go" data-ask="1" ${mg.busy ? 'disabled' : ''}>${mg.busy ? 'Creando la rutina en MyGym…' : '🏋️ Hacerla en MyGym'}</button>
        <button class="btn ghost" data-a="begin" data-ask="1">Hacerla aquí con ${esc(CO.coachName(S))}</button>
        ${mg.err ? `<p class="small warn-txt center">${esc(mg.err)}</p>` : ''}`;
      const gym = `<button class="btn ${S.settings.mygymFirst ? 'primary big' : 'ghost'}" data-a="mg-go" ${mg.busy ? 'disabled' : ''}>${mg.busy ? 'Creando la rutina en MyGym…' : '🏋️ Entrenar en MyGym'}</button>`;
      return `${S.settings.mygymFirst ? gym + here : here + gym}${mg.err ? `<p class="small warn-txt center">${esc(mg.err)}</p>` : ''}
        <p class="muted small center">En MyGym la rutina usa sus ejercicios con vídeo. Al volver te preguntaré cómo fue para ajustar tus niveles.</p>`;
    })()}
    ${BR.enabled(S) ? `<button class="btn ghost" data-a="bz-open">💬 Cambiar algo con ${esc(CO.coachName(S))}</button>` : ''}
    <button class="btn ghost" data-a="discard">Descartar</button>
  `);
}

// ---------- Entreno en curso ----------

function vRun() {
  const a = S.active;
  if (!a) { go('home'); return ''; }
  keepAwake(true);
  const s = a.session;
  const steps = C.buildSteps(s);
  const elapsed = `<span id="elapsed">${fmtSecs(Math.floor((Date.now() - new Date(a.startedAt)) / 1000))}</span>`;
  const head = `<header class="run-top"><button class="back" data-a="pause">‹</button><div class="grow"><div class="bar thin"><i style="width:${Math.round((a.step / steps.length) * 100)}%"></i></div></div>${elapsed}<button class="icon-btn" data-a="voice-toggle" title="Voz del coach">${voiceOn() ? '🔊' : '🔇'}</button></header>`;

  if (a.phase === 'warmup') {
    if (!a.routine) a.routine = newRoutine(s.warmup, 'warmup');
    speakRoutineItem(a.routine);
    return page(`${head}${routineBody(a.routine, '🔥 Calentamiento', 'Nunca te lo saltes: prepara articulaciones y sistema nervioso.')}
      <button class="btn ghost" data-a="warm-done">Saltar calentamiento</button>`);
  }

  const st = steps[a.step];
  const b = s.blocks[st.b];
  const t = b.track ? TRACKS[b.track] : null;
  const key = `${a.step}`;
  if (ui.curKey !== key) { ui.curKey = key; ui.cur = b.logs[st.s] ?? b.targets[st.s]; ui.beeped = false; ui.editing = null; }
  if (a.phase === 'work') {
    const tg = b.targets[st.s];
    const pv = b.prev?.logs?.[st.s];
    speak('w' + key, SP.setLine({ name: b.name, set: st.s, sets: b.targets.length, target: tg, unit: b.type === 'time' ? 'time' : 'reps', side: b.side, prev: pv }));
  }

  const tech = `<details class="tech"><summary>📋 Técnica y errores</summary>
    ${b.desc ? `<p>${esc(b.desc)}</p>` : ''}
    ${b.cues.length ? `<b>Claves</b><ul>${b.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${b.mistakes.length ? `<b>Errores comunes</b><ul class="bad">${b.mistakes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    <button class="btn ghost small" data-a="skip-block">Saltar este ejercicio</button>
  </details>${EXINFO[b.exId] ? `<button class="btn ghost small sheet-btn" data-a="sheet" data-id="${b.exId}">📋 Ver ficha ilustrada</button>` : ''}${ui.sheet ? `<div class="sheet-ov"><div class="sheet-bg" data-a="sheet-close"></div><div class="sheet">${exSheet(ui.sheet)}<button class="btn primary" data-a="sheet-close">Volver al entreno</button></div></div>` : ''}`;

  const exHead = `<div class="ex-head">
      <div class="muted small">${t ? `${t.icon} ${t.name} · nivel ${b.level + 1}` : s.source === 'mygym' ? `🏋️ ${esc(s.sections?.find(x => x.blocks.includes(st.b))?.name || 'MyGym')}` : '➕ Complemento'}${b.tag ? ` · <span class="accent">${esc(b.tag)}</span>` : ''}</div>
      <h2>${esc(b.name)}</h2>
      <div class="set-dots">${b.targets.map((tg, i) => b.logs[i] != null && a.phase === 'work'
        ? `<button class="${b.logs[i] >= tg ? 'hit' : 'miss'} ${ui.editing === i ? 'cur' : ''}" data-a="edit-set" data-i="${i}" title="Corregir">${b.logs[i]}</button>`
        : `<span class="${b.logs[i] != null ? (b.logs[i] >= tg ? 'hit' : 'miss') : i === st.s ? 'cur' : ''}">${b.logs[i] != null ? b.logs[i] : tg}</span>`).join('')}</div>
      ${b.prev ? `<div class="small prev center">↩︎ Última vez: ${prevTxt(b)}${b.pr ? ` · 🏆 récord ${b.pr}${unit(b)}` : ''}</div>` : ''}
      ${b.tempo ? `<div class="tempo">⏳ ${esc(b.tempo)}</div>` : ''}
      ${b.desc ? `<p class="ex-desc">${esc(b.desc)}</p>` : ''}
      <div class="row center">${ytLink(b, b.exId)}${P.ANALYSIS[b.exId] ? `<a class="yt" href="#/analyze/${b.exId}">📹 Analizar mi técnica</a>` : ''}</div>
      ${(() => { const la = lastAnalysis(b.exId); const top = la?.issues?.[0]; return top ? `<p class="last-an">📹 En tu último vídeo: <b>${esc(top.title)}</b>. ${esc(top.fix)}</p>` : ''; })()}
    </div>`;

  if (a.phase === 'rpe') return page(`${head}${exHead}
    <h3>¿Cómo de duro ha sido?</h3>
    <div class="rpe">${RPE_OPTIONS.map(o => `<button data-a="rpe" data-v="${o.v}"><b>${o.label}</b><span>${o.sub}</span></button>`).join('')}</div>`);

  if (a.phase === 'rest') {
    const nst = steps[a.step];
    const nb = nst ? s.blocks[nst.b] : null;
    return page(`${head}
      <div class="rest">
        <div class="muted">Descanso</div>
        <div class="big-count" id="rest-count">${Math.max(0, Math.ceil((a.restEnd - Date.now()) / 1000))}</div>
        <div class="row center"><button class="btn ghost" data-a="rest-add">+15 s</button><button class="btn primary" data-a="rest-skip">Ya estoy</button></div>
        <p class="cue">${esc(REST_LINES[a.step % REST_LINES.length])}</p>
        ${nb ? `<div class="card next"><div class="muted small">Siguiente</div><b>${esc(nb.name)}</b><div class="small">Serie ${nst.s + 1} de ${nb.targets.length} · objetivo ${nb.targets[nst.s]}${unit(nb)}${nb.side ? ' por lado' : ''}</div>${nb.cues[0] ? `<div class="small accent">💡 ${esc(nb.cues[0])}</div>` : ''}</div>` : ''}
      </div>`);
  }

  // Fase de trabajo
  if (ui.editing != null) {
    return page(`${head}${exHead}<div class="reps">
      <div class="muted">Corrigiendo la serie ${ui.editing + 1}</div>
      <div class="stepper big"><button data-a="adj" data-d="-1">−</button><span>${ui.cur}</span><button data-a="adj" data-d="1">+</button></div>
      <button class="btn primary big" data-a="save-edit">Guardar corrección</button>
      <button class="btn ghost" data-a="cancel-edit">Cancelar</button>
    </div>`);
  }
  const target = b.targets[st.s];
  const sideTxt = b.side ? ' por lado' : '';
  let input;
  if (b.type === 'time') {
    const running = !!a.holdStart;
    const prep = running && Date.now() < a.holdStart;
    const shown = running ? Math.max(0, Math.floor((Date.now() - a.holdStart) / 1000)) : ui.cur;
    const sideLbl = b.side ? `<div class="side-lbl">${a.holdSide === 2 ? `Lado 2 · lado 1: ${a.side1}s` : 'Lado 1'}</div>` : '';
    input = `<div class="hold">
      ${sideLbl}
      <div class="ring" style="--p:${Math.min(1, shown / target)}"><div class="big-count" id="hold-count">${prep ? `<small>Prepárate</small>${Math.ceil((a.holdStart - Date.now()) / 1000)}` : `${shown}<small>s</small>`}</div></div>
      <div class="muted">Objetivo ${target}s${sideTxt}</div>
      ${running ? `<button class="btn primary big" data-a="hold-stop">⏹ Parar</button>`
        : `<button class="btn ${b.side && a.holdSide === 2 ? 'primary big' : 'ghost'}" data-a="hold-start">▶ ${b.side && a.holdSide === 2 ? 'Empezar lado 2' : 'Iniciar temporizador'}</button>
           <div class="stepper"><button data-a="adj" data-d="-5">−5</button><span>${ui.cur}s</span><button data-a="adj" data-d="5">+5</button></div>
           <button class="btn primary big" data-a="log-set">✓ Serie hecha</button>`}
    </div>`;
  } else {
    input = `<div class="reps">
      <div class="muted">Serie ${st.s + 1} de ${b.targets.length} · objetivo <b>${target}</b>${sideTxt}</div>
      <div class="stepper big"><button data-a="adj" data-d="-1">−</button><span>${ui.cur}</span><button data-a="adj" data-d="1">+</button></div>
      <button class="btn primary big" data-a="log-set">✓ Serie hecha</button>
    </div>`;
  }
  return page(`${head}${exHead}${input}${b.cues[0] ? `<p class="cue">💡 ${esc(b.cues[st.s % b.cues.length])}</p>` : ''}${tech}`);
}

function advance() {
  const a = S.active;
  const steps = C.buildSteps(a.session);
  let next = a.step + 1;
  while (next < steps.length && a.session.blocks[steps[next].b].skipped) next++;
  return next;
}

function afterSet(restSecs) {
  const a = S.active;
  const steps = C.buildSteps(a.session);
  const next = advance();
  if (next >= steps.length) return finish();
  a.step = next;
  a.phase = 'rest';
  a.restEnd = Date.now() + restSecs * 1000;
  persist(); render();
}

function finish() {
  const a = S.active;
  ui.summary = C.finishSession(S, a.session, a.startedAt);
  S.workouts[S.workouts.length - 1].coachNote = ui.summary.verdict; // su comentario en el diario; si hay IA, lo escribe ella
  ui.summary.cooldown = a.session.cooldown;
  ui.sheet = null;
  S.active = null;
  persist();
  keepAwake(false);
  go('summary');
  mgSync({ quiet: true }); // sube el entreno a MyGym (si no hay red, se reintentará luego)
  // El coach reflexiona sobre el entreno y guarda lo que aprende de ti
  const w = C.training(S).slice(-1)[0];
  if (w && BR.enabled(S)) {
    BR.reflectOnWorkout(S, w).then(learned => {
      persist();
      if (!learned.length) return;
      toast(`🧠 ${esc(CO.coachName(S))} ha aprendido algo de este entreno: ${esc(learned[0])}`);
    }).catch(e => console.warn('Reflexión', e));
  }
}

// ---------- Resumen ----------

function vSummary() {
  const r = ui.summary;
  if (!r) { go('home'); return ''; }
  return page(`
    <div class="hero small-hero"><div class="hero-icon">${r.stageUps?.length ? '🏁' : r.levelUps.length ? '🔓' : r.perfect ? '✨' : '💪'}</div><h1>+${r.xp} XP</h1><p>${esc(r.verdict)}</p></div>
    <div class="stats">
      <div><b>${r.totals.duration}</b><span>min</span></div>
      <div><b>${r.totals.sets}</b><span>series</span></div>
      <div><b>${r.totals.reps}</b><span>reps</span></div>
      <div><b>${r.totals.secs}</b><span>seg. tensión</span></div>
    </div>
    ${r.rankUp ? `<section class="card celebrate"><b>${r.rankUp.icon} ¡Nuevo rango: ${r.rankUp.name}!</b></section>` : ''}
    ${r.prs?.map(x => `<section class="card celebrate pr"><b>🏆 Récord personal · ${esc(x.name)}</b><p class="small">${x.prev}${x.unit} → <b>${x.best}${x.unit}</b></p></section>`).join('') || ''}
    ${(r.stageUps || []).map(st => `<section class="card celebrate stage-up"><div class="hero-icon">${st.icon}</div><b>🏁 ¡Etapa completada: ${esc(st.name)}!</b></section>`).join('')}
    ${r.stageUps?.length ? (() => { const si = PG.stageInfo(S); return si.finished ? '<section class="card celebrate"><b>👑 Has terminado el programa completo.</b><p class="small">Lo que empezó con flexiones en la pared acaba en muscle-up. Enorme.</p></section>' : `<section class="card stage-now" data-a="go" data-r="program"><div class="small accent">SIGUIENTE ETAPA</div><b>${si.stage.icon} ${esc(si.stage.name)}</b><p class="small muted">${esc(si.stage.intro)}</p><ul class="plain small">${si.goals.map(g => `<li>${g.done ? '✓' : '🏁'} ${esc(g.target)}</li>`).join('')}</ul></section>`; })() : ''}
    ${r.levelUps.map(l => { const ex = C.exerciseFor(S, l.track, l.level); const f = EXINFO[ex.id]; return `<section class="card celebrate unlock" data-a="go" data-r="ex/${ex.id}">${f ? figureSVG(f.pose, { animate: true, size: 110 }) : ''}<div><div class="small accent">🔓 DESBLOQUEADO · ${esc(TRACKS[l.track].name.toUpperCase())}</div><b>${esc(l.to)}</b><p class="small muted">Has superado ${esc(l.from)}. Toca para ver la ficha.</p></div></section>`; }).join('')}
    ${r.achievements.map(a => `<section class="card medal-new ${a.tier}"><span class="medal-ic">${a.icon}</span><div><b>Medalla: ${esc(a.name)}</b><div class="small muted">${esc(a.desc)}</div></div></section>`).join('')}
    ${r.regressions.map(t => `<section class="card warn"><b>⚠️ ${TRACKS[t].name}: llevas 3 sesiones muy por debajo del objetivo.</b><p class="small">Bajar un peldaño y dominarlo te hará llegar antes. Puedes hacerlo en Programa.</p></section>`).join('')}
    <section class="card"><b>🧑‍🏫 Correcciones del coach</b>${r.corrections.map(c => `<p class="note"><span>${c.icon}</span>${esc(c.text)}</p>`).join('')}</section>
    <section class="card"><b>🧊 Vuelta a la calma</b><p class="small muted">5 minutos de estiramientos guiados con temporizador. Tu cuerpo te lo agradecerá mañana.</p>
      <button class="btn primary big" data-a="routine" data-k="cooldown">🧊 Empezar vuelta a la calma</button></section>
    <button class="btn ghost" data-a="go" data-r="journal/${C.dayKey()}">📔 Ver la página de hoy en mi diario</button>
    <button class="btn ghost" data-a="go" data-r="home">Terminar sin estirar</button>
  `);
}

// ---------- Programa ----------

const exUnit = ex => (ex.type === 'time' ? ' s' : '');
const doseTxt = ex => `${ex.sets} × ${ex.target}${exUnit(ex)}${ex.side ? ' por lado' : ''}`;

const durTxt = d => (d < 1 ? 'menos de un día' : d === 1 ? '1 día' : d < 14 ? `${d} días` : `${Math.round(d / 7)} semanas`);
const stageDays = since => { const d = Math.floor((Date.now() - Date.parse(since)) / 864e5); return d < 1 ? 'empezada hoy' : `llevas ${durTxt(d)}`; };

function stagePath(si) {
  const hist = PG.stageHistory(S);
  return `<ol class="path">${PG.STAGES.map((st, i) => {
    const cls = i < si.index ? 'done' : i === si.index && si.active ? 'now' : 'locked';
    const mark = cls === 'done' ? '✓' : cls === 'now' ? st.icon : '🔒';
    const h = hist.find(x => x.id === st.id);
    const sub = cls === 'now' ? `${si.done}/${si.goals.length} metas · ${stageDays(S.program.stageStartedAt)}`
      : h ? (h.skipped ? 'ya la tenías superada' : `en ${durTxt(h.days)} · ${fmtDate(h.date)}`) : '';
    return `<li class="${cls}"><span class="node">${mark}</span><div><b>${esc(st.name)}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</div></li>`;
  }).join('')}</ol>`;
}

const STALL_TIP = {
  close: g => `Estás a una sesión buena del checkpoint. Llega descansado al próximo día de ${TRACKS[g.track].name.toLowerCase()} y dalo todo en esas series.`,
  deload: g => `Llevas varias sesiones muy lejos del objetivo. Baja un peldaño dos semanas para coger fuerza y técnica, y vuelve: así se desatasca antes.`,
  focus: g => `${durTxt(g.days)} y ${g.sessions} sesiones sin subir. Desde hoy tiene prioridad en tus sesiones, con energía fresca. Técnica limpia y una repetición más que la última vez.`,
};

function stageGoals(si) {
  const stuck = PG.stalledGoals(S);
  return si.goals.map(g => {
    const id = C.exerciseFor(S, g.track, g.level).id;
    const sg = stuck.find(x => x.track === g.track);
    return `<div class="pgoal ${g.done ? 'done' : ''} ${sg ? 'stuck' : ''}" data-a="go" data-r="ex/${id}">
      <div class="row between"><b>${TRACKS[g.track].icon} ${esc(g.target)}</b><span class="small ${g.done ? 'ok-txt' : 'muted'}">${g.done ? '✓ Conseguido' : `peldaño ${g.cur + 1} de ${g.level + 1}`}</span></div>
      <div class="bar"><i style="width:${Math.round(g.pct * 100)}%"></i></div>
      ${g.done ? '' : `<div class="row between small muted"><span>Ahora: ${esc(g.now)}</span><span class="cp" title="Sesiones cumpliendo el checkpoint">${[0, 1].map(i => `<i class="${i < g.cp ? 'on' : ''}"></i>`).join('')} ${g.cp}/2</span></div>`}
    </div>
    ${sg ? `<div class="stall"><span class="stall-b">${CO.coachOf(S).emoji}</span><div><b class="small">${CH.coachName(S)}: te has atascado en ${esc(TRACKS[g.track].name.toLowerCase())}</b><p class="small">${esc(STALL_TIP[sg.advice](sg))}</p>${sg.advice === 'deload' && S.levels[g.track] > 0 ? `<button class="btn ghost small" data-a="lvl" data-t="${g.track}" data-d="-1">▼ Bajar un peldaño</button>` : ''}</div></div>` : ''}`;
  }).join('');
}

function ladderMap(t, si) {
  const tr = TRACKS[t];
  const lv = S.levels[t];
  const goalLv = si?.active && !si.finished ? si.goals.find(g => g.track === t && !g.done)?.level : undefined;
  return `<div class="rungs">${tr.levels.map((_, i) => {
    const ex = C.exerciseFor(S, t, i);
    const f = EXINFO[ex.id];
    const cls = i < lv ? 'done' : i === lv ? 'now' : 'locked';
    return `<button class="rung ${cls}" data-a="go" data-r="ex/${ex.id}">
      ${f ? figureSVG(f.pose, { size: 84 }) : ''}
      <span class="rn">${cls === 'done' ? '✓' : cls === 'locked' ? '🔒' : '▶'} ${i + 1}${i === goalLv ? ' 🏁' : ''}</span>
      <span class="rname">${esc(ex.name)}</span>
    </button>`;
  }).join('')}</div>`;
}

function vProgram() {
  const si = PG.stageInfo(S);
  let top;
  if (si?.active && si.finished) {
    top = `<section class="card celebrate center"><div class="hero-icon">👑</div><b>Programa completado</b><p class="small">Has recorrido las 7 etapas. Sigue entrenando: el entrenador adaptativo continúa subiéndote de nivel.</p></section>${stagePath(si)}`;
  } else if (si?.active) {
    top = `${stagePath(si)}
      <section class="card stage-now">
        <div class="small accent">ETAPA ${si.index + 1} DE ${si.total}</div>
        <h2>${si.stage.icon} ${esc(si.stage.name)}</h2>
        <p class="muted">${esc(si.stage.intro)}</p>
        <b>Metas para desbloquear la siguiente etapa</b>
        ${stageGoals(si)}
        ${(() => { const e = PG.stageEta(S); return e ? `<p class="small eta">⏱️ A tu ritmo, terminas esta etapa en <b>~${e.days < 14 ? `${Math.max(1, e.days)} días` : `${e.weeks} semanas`}</b>.</p>` : ''; })()}
        <p class="small muted">Las metas se consiguen superando checkpoints: cumple el objetivo completo en 2 sesiones (los puntitos) y subes al siguiente peldaño.</p>
      </section>`;
  } else if (si && !si.finished) {
    top = `${stagePath(si)}
      <section class="card stage-now">
        <div class="small accent">PROGRAMA EN PAUSA</div>
        <h2>${si.stage.icon} ${esc(si.stage.name)}</h2>
        <p class="muted">Lo dejaste en la etapa ${si.index + 1} de ${si.total}, con ${si.done}/${si.goals.length} metas. Al retomarlo sigues justo ahí, con tus niveles de ahora.</p>
        <button class="btn primary big" data-a="program-start">Retomar · Etapa ${si.index + 1}: ${esc(si.stage.name)}</button>
      </section>`;
  } else {
    top = `<section class="card stage-now">
        <h2>🗺️ Programa por etapas</h2>
        <p>Un camino de 7 etapas, de cero a muscle-up. Cada etapa tiene metas concretas; al conseguirlas desbloqueas ejercicios nuevos y la siguiente etapa.</p>
        <ol class="path compact">${PG.STAGES.map(st => `<li class="locked"><span class="node">${st.icon}</span><b>${esc(st.name)}</b></li>`).join('')}</ol>
        <p class="small muted">Si ya tienes nivel, empiezas directamente en tu etapa. Tus sesiones seguirán adaptándose a cómo llegas cada día.</p>
        <button class="btn primary big" data-a="program-start">Empezar el programa</button>
      </section>
      ${(() => { const gi = T.goalInfo(S); if (!gi || gi.general) return ''; return `<section class="card goal"><b>${gi.goal.icon} Hoja de ruta: ${esc(gi.goal.name)}</b>
        <ol class="ladder">${TRACKS[gi.goal.track].levels.slice(0, gi.goal.level + 1).map((l, i) => `<li class="${i < gi.cur ? 'done' : i === gi.cur ? 'now' : ''}">${i < gi.cur ? '✓' : i === gi.cur ? '▶' : i === gi.goal.level ? '🏁' : '○'} ${esc(C.exerciseFor(S, gi.goal.track, i).name)}</li>`).join('')}</ol>
        ${gi.done ? '<p class="ok-txt">¡Objetivo conseguido!</p>' : `<p class="small">Estimado: <b>~${gi.etaWeeks} semanas</b>.</p>`}</section>`; })()}`;
  }
  return page(`
    <header class="top"><h1>Programa</h1></header>
    ${routinesSection()}
    <h3 class="sec-title">Tu camino</h3>
    ${top}
    <h3 class="sec-title">Tus escaleras</h3>
    <p class="muted small">Toca cualquier peldaño para ver su ficha. 🏁 marca la meta de tu etapa.</p>
    ${TRACK_ORDER.map(t => {
      const tr = TRACKS[t];
      const lv = S.levels[t];
      const ex = C.exerciseFor(S, t, lv);
      const prog = S.progress[t] || 0;
      const max = tr.levels.length;
      return `<section class="card track">
        <div class="row between"><b>${tr.icon} ${tr.name}</b><span class="muted small">Peldaño ${lv + 1}/${max}</span></div>
        <div class="cur-ex"><span class="small">Ahora: <b>${esc(ex.name)}</b> · checkpoint ${doseTxt(ex)}</span>
          <div class="cp">${[0, 1].map(i => `<i class="${i < prog ? 'on' : ''}"></i>`).join('')}<span class="small muted">${prog}/2 sesiones</span></div>
          ${ex.isAlt ? `<div class="small warn-txt">Variante sin ${EQUIP_LABEL[ex.needs]}. Con el material adecuado: ${esc(tr.levels[lv].name)}.</div>` : ''}
          ${(S.struggle[t] || 0) >= 3 ? '<div class="small warn-txt">Llevas varias sesiones lejos del objetivo. Considera bajar un peldaño.</div>' : ''}
        </div>
        ${ladderMap(t, si)}
        <details><summary class="small muted">Ajustar el peldaño a mano</summary>
          <div class="row"><button class="btn ghost small" data-a="lvl" data-t="${t}" data-d="-1" ${lv === 0 ? 'disabled' : ''}>▼ Bajar</button><button class="btn ghost small" data-a="lvl" data-t="${t}" data-d="1" ${lv === max - 1 ? 'disabled' : ''}>▲ Subir</button></div>
        </details>
      </section>`;
    }).join('')}
  `, 'program');
}

// Ficha de ejercicio (vista completa o panel durante el entreno)
function exSheet(id) {
  const i = exInfo(id);
  if (!i) return '';
  const tr = TRACKS[i.track];
  const lv = S.levels[i.track];
  const state = i.index < lv ? 'done' : i.index === lv ? 'now' : 'locked';
  const chip = { done: '<span class="chip ok">✓ Superado</span>', now: '<span class="chip acc">▶ Tu peldaño</span>', locked: '<span class="chip">🔒 Bloqueado</span>' }[state];
  const pr = S.prs?.[id]?.best;
  const lp = C.lastPerf(S, id, i.name);
  const tip = i.tip || i.cues[0];
  const err = i.mistakes[0];
  return `<article class="sheet-card">
    <div class="ex-kicker">${tr.icon} ${esc(tr.name.toUpperCase())} · PELDAÑO ${i.index + 1}${i.isAlt ? ' · SIN MATERIAL' : ''} ${chip}</div>
    <h2>${esc(i.name)}</h2>
    ${state === 'locked' ? `<p class="lock-note">🔒 Se desbloquea al superar <b>${esc(C.exerciseFor(S, i.track, i.index - 1).name)}</b>. Puedes mirarla para saber lo que viene.</p>` : ''}
    <div class="ex-hero">${i.pose ? figureSVG(i.pose, { animate: true, cls: 'fig-big' }) : ''}</div>
    ${i.aim ? `<div class="aim"><span>OBJETIVO</span>${esc(i.aim)}</div>` : ''}
    <table class="dose"><tr><th colspan="2">Dosis</th></tr>
      <tr><td>Series</td><td>${i.sets}</td></tr>
      <tr><td>${i.type === 'time' ? 'Tiempo' : 'Reps'}</td><td>${i.target}${exUnit(i)}${i.side ? ' por lado' : ''}</td></tr>
      <tr><td>Descanso</td><td>${i.type === 'time' ? '60 s' : '90 s'}</td></tr>
      <tr><td>Sube si</td><td>2 sesiones seguidas cumpliendo ${i.sets} × ${i.target}${exUnit(i)} sin ir al fallo</td></tr></table>
    ${i.steps?.length ? `<b class="sub">Paso a paso</b><ol class="steps">${i.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : i.desc ? `<p>${esc(i.desc)}</p>` : ''}
    ${tip ? `<div class="box tip"><b>✓ Consejo</b><p>${esc(tip)}</p>${i.cues.length > 1 ? `<ul>${i.cues.slice(1).map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}</div>` : ''}
    ${err || i.fix ? `<div class="box err"><b>! Error frecuente${err ? ` — ${esc(err)}` : ''}</b>${i.fix ? `<p>${esc(i.fix)}</p>` : ''}</div>` : ''}
    ${i.variant ? `<div class="box var"><b>Variante</b> · ${esc(i.variant)}</div>` : ''}
    ${pr || lp ? `<div class="box mine"><b>Tus marcas</b><p>${pr ? `🏆 Récord: <b>${pr}${exUnit(i)}</b>` : ''}${pr && lp ? ' · ' : ''}${lp ? `Última vez (${fmtDate(lp.date)}): ${lp.logs.join(' · ')}${exUnit(i)}` : ''}</p></div>` : ''}
    <div class="row center">${ytLink(i, id)}${P.ANALYSIS[id] ? `<a class="yt" href="#/analyze/${id}">📹 Analizar mi técnica</a>` : ''}</div>
  </article>`;
}

function vExercise(id) {
  if (!exInfo(id)) { go('program'); return ''; }
  return page(`
    <header class="top"><button class="back" data-a="back" data-r="program">‹</button><h2>Ficha</h2></header>
    ${exSheet(id)}
  `, 'program');
}

// ---------- Historial ----------

function vHistory() {
  const st = C.computeStats(S);
  const ws = C.training(S);
  const weeks = [...Array(8)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - (7 - i) * 7);
    const k = C.dayKey(d);
    const end = new Date(d); end.setDate(end.getDate() + 7);
    const ek = C.dayKey(end);
    return { label: `${d.getDate()}/${d.getMonth() + 1}`, v: ws.filter(w => { const x = C.dayKey(w.date); return x >= k && x < ek; }).length };
  });
  return page(`
    ${subtabs('history')}
    <div class="stats">
      <div><b>${st.workouts}</b><span>entrenos</span></div>
      <div><b>${st.totalReps}</b><span>reps</span></div>
      <div><b>${Math.round(st.totalMin / 60 * 10) / 10}</b><span>horas</span></div>
      <div><b>${st.perfect}</b><span>perfectas</span></div>
    </div>
    <section class="card"><b>Entrenos por semana</b>${barChart(weeks, { goal: S.profile.trainingDays.length })}</section>
    ${AC.all(S).length ? (() => { const t = AC.trend(S); return `<section class="card"><b>🏅 Otros deportes · últimos 7 días</b>
      <div class="stats mini"><div><b>${t.sessions}</b><span>sesiones</span></div><div><b>${t.minutes}</b><span>min</span></div><div><b>${t.load}</b><span>carga</span></div><div><b>${t.usual}</b><span>carga habitual</span></div></div>
      <p class="muted small">Carga = minutos × nivel. Habitual: media semanal de las 4 semanas anteriores. ${esc(CO.coachName(S))} lo tiene en cuenta, pero no suma XP ni cuenta como sesión de calistenia.</p></section>`; })()
      : BR.enabled(S) ? `<p class="muted small">¿Haces otros deportes? Cuéntaselo a ${esc(CO.coachName(S))} en el chat («he hecho spinning 45 minutos, nivel 3») y lo tendrá en cuenta.</p>` : ''}
    <h3>Sesiones</h3>
    ${S.workouts.length || AC.all(S).length ? [...S.workouts, ...AC.all(S)].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(w => w.sport ? activityItem(w) : w.kind === 'mobility'
      ? `<div class="list-item"><span>🧘</span><div class="grow"><b>Movilidad</b><div class="muted small">${fmtDate(w.date)}</div></div><span class="muted small">+${w.xp}</span></div>`
      : `<a class="list-item" href="#/workout/${w.id}"><span>${C.modeInfo(w.mode).emoji}</span><div class="grow"><b>${esc(w.title || C.modeInfo(w.mode).label)}</b>${w.perfect ? ' ✨' : ''}<div class="muted small">${fmtDate(w.date)} · ${w.duration} min${w.imported ? ' · hecho en MyGym' : ` · ${w.reps} reps`}${mg.user && w.mg?.logId ? ' · ☁️' : ''}</div></div><span class="muted small">+${w.xp}</span></a>`).join('')
      : '<p class="muted">Aún no hay entrenos. El primero es el más importante.</p>'}
  `, 'history');
}

function vWorkout(id) {
  const w = S.workouts.find(x => x.id === id);
  if (!w) { go('history'); return ''; }
  const m = C.modeInfo(w.mode);
  const ck = w.checkin;
  return page(`
    <header class="top"><button class="back" data-a="back" data-r="history">‹</button><h2>${fmtDate(w.date)}</h2></header>
    <section class="mode-card mode-${w.mode}"><div class="mode-emoji">${m.emoji}</div><div><b>${esc(w.title || m.label)}</b><p class="small">${w.duration} min${w.imported ? '' : ` · ${w.sets} series`} · +${w.xp} XP</p></div></section>
    ${ck ? `<section class="card small">Check-in: energía ${ck.energy}/5 · sueño ${ck.sleep}/5 · ganas ${ck.motivation}/5${ck.pain?.length ? ` · molestias: ${ck.pain.map(z => PAIN_ZONES[z]).join(', ')}` : ''}</section>` : ''}
    ${w.imported ? `<section class="card small">🏋️ Entreno hecho en la app de MyGym.${w.feeling ? ` Sensación: ${esc(w.feeling)}.` : ''}${w.notes ? `<p>${esc(w.notes)}</p>` : ''}</section>` : ''}
    ${mg.user && !w.imported ? `<p class="muted small">${w.mg?.logId ? '☁️ Sincronizado con MyGym' : '⏳ Pendiente de subir a MyGym'}</p>` : ''}
    ${w.imported ? (w.blocks.length ? `<section class="card"><b>Rutina</b><ul class="plain">${w.blocks.map(b => `<li>${esc(b.name)} <span class="muted small">· ${targetTxt(b)}${b.track ? ` · ${TRACKS[b.track].icon} ${TRACKS[b.track].name}` : ''}</span></li>`).join('')}</ul></section>` : '') : w.blocks.map(b => `<div class="blk ${b.intent}"><div class="grow">
      <div class="row between"><b>${esc(b.name)}</b>${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ''}</div>
      <div class="set-dots">${b.targets.map((t, i) => `<span class="${(b.logs[i] ?? 0) >= t ? 'hit' : 'miss'}">${b.logs[i] ?? 0}</span>`).join('')}<span class="muted small">obj. ${targetTxt(b)}</span></div>
      ${b.skipped ? '<div class="small warn-txt">Saltado</div>' : b.rpe ? `<div class="small muted">RPE ${b.rpe}</div>` : ''}
    </div></div>`).join('')}
  `);
}

// ---------- Logros ----------

const medalCard = (a, d, prog = '') => `<div class="medal ${d ? a.tier : 'locked'}"><span class="medal-ic">${d ? a.icon : '🔒'}</span><b>${esc(a.name)}</b><span class="small">${esc(a.desc)}</span><span class="tier">${TIER_LABEL[a.tier]}${d ? ` · ${new Date(d).toLocaleDateString('es-ES')}` : prog}</span></div>`;

// Las del entreno y, aparte, las de cada reto diario
function vMedals(id) {
  const ch = CL.find(S, id);
  const rank = C.rankFor(S.xp);
  const got = ACHIEVEMENTS.filter(a => S.achievements[a.id]).length;
  return page(`
    ${subtabs('medals')}
    <section class="card rank-card"><div class="rank-big">${rank.icon}</div><div class="grow"><b>${rank.name}</b><div class="muted small">${S.xp} XP</div><div class="bar"><i style="width:${Math.round(rank.pct * 100)}%"></i></div><div class="muted small">${rank.next ? `Siguiente: ${rank.next.icon} ${rank.next.name} (${rank.next.xp} XP)` : 'Rango máximo'}</div></div></section>
    <details class="card"><summary>Todos los rangos</summary><ol class="ladder">${RANKS.map(r => `<li class="${S.xp >= r.xp ? 'done' : ''}">${r.icon} ${r.name} <span class="muted small">${r.xp} XP</span></li>`).join('')}</ol></details>
    <h3>Medallas · ${ch ? `${CL.won(ch)}/${CL.medals(ch).length}` : `${got}/${ACHIEVEMENTS.length}`}</h3>
    ${CL.all(S).length ? `<div class="chips tech-f ch-pick">${[['', '🏋️ Entreno'], ...CL.all(S).map(c => [c.id, `${c.icon} ${c.name}`])].map(([v, l]) => `<button class="${(ch?.id || '') === v ? 'on' : ''}" aria-pressed="${(ch?.id || '') === v}" data-a="medals-of" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : ''}
    <div class="medals">${ch ? CL.medals(ch).map(m => medalCard(m, m.date, m.need > 1 ? ` · ${num(m.now)}/${num(m.need)}` : '')).join('') : ACHIEVEMENTS.map(a => medalCard(a, S.achievements[a.id])).join('')}</div>
  `, 'medals');
}

// ---------- Perfil ----------

// Voz natural (neuronal) del entrenador actual: descargar, activar o borrar
function neuralCard() {
  if (!NV.supported()) return '';
  const cv = CO.coachVoice(S).neural;
  const m = cv && NV.MODELS[cv.model];
  if (!m) return '';
  const st = NV.statusOf(m.id), d = NV.download();
  const name = esc(CO.coachName(S));
  if (st === 'downloading' && d) {
    return `<div class="nv"><b>🎙️ Descargando la voz natural de ${name}…</b>
      <div class="bar"><i id="nv-bar" style="width:${Math.round(d.pct * 100)}%"></i></div>
      <p class="small muted" id="nv-txt">${d.mb} de ~${d.totalMb} MB · puedes seguir usando la app</p></div>`;
  }
  if (st !== 'ready') {
    const engine = Object.keys(NV.MODELS).some(NV.ready) ? 0 : 30; // el motor se descarga solo la primera vez
    return `<div class="nv"><b>🎙️ Voz natural para ${name}</b>
      <p class="small muted">Una voz neuronal en español (${esc(m.label)}) mucho más humana que la del sistema. Se descarga una vez (~${NV.mb(m.id) + engine} MB, mejor con wifi) y después funciona sin internet: se genera en tu móvil.</p>
      ${d?.err && d.model === m.id ? `<p class="small warn-txt">No se pudo descargar: ${esc(d.err)}</p>` : ''}
      <button class="btn primary small" data-a="nv-install">⬇️ Descargar voz natural</button></div>`;
  }
  return `<div class="nv"><label class="toggle"><input type="checkbox" data-a-change="neural" ${S.settings.neural === true ? 'checked' : ''}><span>🎙️ Voz natural de ${name}<br><span class="small muted">${esc(m.label)} · se genera en tu móvil, sin internet</span></span></label>
    <p class="small muted">Voz: ${esc(m.credit)} · ${esc(m.license)}. Motor Piper (MIT).</p>
    <button class="btn ghost small" data-a="nv-remove">${ui.confirm === 'nv' ? '¿Seguro? Toca otra vez' : 'Borrar voces descargadas'}</button></div>`;
}

const PROFILE_TABS = [['progress', 'Progreso'], ['plan', 'Entreno'], ['challenges', 'Retos'], ['coach', 'Coach'], ['account', 'Cuenta']];

function vProfile(tab) {
  if (PROFILE_TABS.some(([k]) => k === tab)) ui.profTab = tab;
  const cur = ui.profTab || 'progress';
  return page(`
    <header class="top"><h1>${esc(S.profile.name)}</h1><a class="rank-pill" href="#/medals">${C.rankFor(S.xp).icon} ${C.rankFor(S.xp).name}</a></header>
    <div class="tabs" role="tablist" aria-label="Apartados del perfil">${PROFILE_TABS.map(([k, l]) => `<button role="tab" id="tab-${k}" aria-selected="${k === cur}" aria-controls="prof-panel" tabindex="${k === cur ? 0 : -1}" data-a="prof-tab" data-v="${k}">${l}</button>`).join('')}</div>
    <div role="tabpanel" id="prof-panel" aria-labelledby="tab-${cur}">${{ progress: profProgress, plan: profPlan, challenges: profChallenges, coach: profCoach, account: profAccount }[cur]()}</div>
  `, 'profile');
}

function profProgress() {
  const p = S.profile;
  const lastW = S.body[S.body.length - 1];
  const bmi = lastW && p.height ? (lastW.weight / ((p.height / 100) ** 2)).toFixed(1) : null;
  const td = C.testDue(S);
  return `
    <section class="card">
      <div class="row between"><b>📏 Evaluaciones</b><button class="btn primary small" data-a="go" data-r="test">${td.due ? 'Hacer ahora' : 'Repetir'}</button></div>
      <p class="muted small">${td.due ? 'Toca evaluación.' : `Próxima en ${-td.days} días. Cada 4 semanas.`}</p>
      ${lineChart(S.tests.map(t => ({ y: t.score, label: new Date(t.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) })))}
      ${S.tests.length ? `<table class="tbl"><tr><th></th>${S.tests.slice(-4).map(t => `<th>${new Date(t.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</th>`).join('')}</tr>
        ${TEST_FIELDS.filter(f => S.tests.some(t => t.results[f.k])).map(f => `<tr><td>${esc(f.label)}</td>${S.tests.slice(-4).map(t => `<td>${t.results[f.k] ?? '–'}</td>`).join('')}</tr>`).join('')}
        <tr class="strong"><td>Índice</td>${S.tests.slice(-4).map(t => `<td>${t.score}</td>`).join('')}</tr></table>` : ''}
    </section>
    <section class="card">
      <div class="row between"><b>⚖️ Peso</b>${bmi ? `<span class="muted small">IMC ${bmi}</span>` : ''}</div>
      <div class="row"><input id="w-in" type="number" inputmode="decimal" step="0.1" placeholder="kg" class="grow"><button class="btn primary" data-a="add-weight">Añadir</button></div>
      ${lineChart(S.body.slice(-20).map(b => ({ y: b.weight, label: new Date(b.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) })), { suffix: '' })}
    </section>
    <section class="card row between" data-a="go" data-r="photos"><div><b>📸 Seguimiento visual</b><div class="muted small">${(S.photos || []).length ? `${S.photos.length} ${S.photos.length === 1 ? 'seguimiento' : 'seguimientos'} · último el ${fmtDay(S.photos[S.photos.length - 1].date)}` : 'Fotos guiadas con silueta para ver tu cambio'}</div></div><span class="chev">›</span></section>
  `;
}

function profPlan() {
  const p = S.profile;
  return `
    <section class="card">
      <b>🎯 Objetivo principal</b>
      ${goalPicker(p.goal || 'general', 'prof')}
    </section>
    <section class="card">
      <b>📅 Días de entreno</b>
      <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button class="${p.trainingDays.includes(i) ? 'on' : ''}" data-a="day" data-v="${i}">${WEEKDAYS[i]}</button>`).join('')}</div>
    </section>
    <section class="card">
      <b>🧰 Material</b>
      <label class="toggle"><input type="checkbox" data-eq="bar" ${p.equip.bar ? 'checked' : ''}><span>Barra de dominadas</span></label>
      <label class="toggle"><input type="checkbox" data-eq="dips" ${p.equip.dips ? 'checked' : ''}><span>Paralelas / sillas robustas</span></label>
    </section>
    ${S.program?.active ? `<section class="card"><div class="row between"><b>🗺️ Programa por etapas</b><span class="muted small">Etapa ${Math.min(S.program.stage + 1, PG.STAGES.length)}/${PG.STAGES.length}</span></div>
      <p class="muted small">Si lo dejas, conservas tus niveles y etapas completadas; tus sesiones vuelven a la rotación normal.</p>
      <button class="btn ghost small" data-a="program-stop">${ui.confirm === 'prog' ? '¿Seguro? Toca otra vez' : 'Salir del programa'}</button></section>` : ''}
  `;
}

function profCoach() {
  const p = S.profile;
  return `
    <section class="card">
      <b>🐾 Tu entrenador</b>
      ${coachPicker(CO.coachId(S), 'prof')}
      <b>🗣️ Tono del coach</b>
      ${seg('tone', p.tone, [['duro', '🔥 Sin piedad'], ['suave', '🤝 Firme pero amable']], 'prof')}
    </section>
    <section class="card">
      <b>🧠 Cerebro</b>
      ${brainSetup()}
      ${BR.getKey() ? '' : (() => {
        const info = CH.llmInfo();
        const model = CH.MODELS.find(m => m.id === S.settings.llm);
        if (info.state === 'unsupported') return `<p class="small muted">Este navegador no soporta IA local (WebGPU). ${CH.coachName(S)} responde con su motor de entrenador.</p>`;
        if (!model) return `<p class="small muted">Sin IA instalada: ${CH.coachName(S)} responde al instante con tus datos. Instálala desde el chat para conversar libremente.</p><button class="btn ghost small" data-a="bz-open">📣 Llamar a ${CH.coachName(S)}</button>`;
        return `<p class="small">Modelo: <b>${model.label}</b> (${model.size}) · ${info.state === 'ready' ? '🟢 activo' : info.state === 'loading' ? '🟡 cargando' : S.settings.llmReady ? 'descargado' : 'pendiente de descarga'}</p>
          <button class="btn ghost small" data-a="llm-delete">Borrar IA del móvil</button>`;
      })()}
    </section>
    <section class="card">
      <b>🔊 Voz</b>
      <label class="toggle"><input type="checkbox" data-a-change="voice" ${voiceOn() ? 'checked' : ''}><span>🔊 Voz del coach durante el entreno<br><span class="small muted">Anuncia ejercicios, series y cuentas atrás para que no tengas que mirar el móvil.</span></span></label>
      ${neuralCard()}
      ${(() => {
        const vs = T.spanishVoices();
        if (!vs.length) return '<p class="small muted">Tu navegador no tiene voces en español instaladas. En el móvil, búscalas en Ajustes › Accesibilidad › Contenido leído (iPhone) o Ajustes › Texto a voz (Android).</p>';
        const cur = T.recommendedVoice();
        const sp = S.settings.voiceSpeed || 1;
        return `<p class="small muted">${CH.coachName(S)} tiene su propia voz, a juego con su carácter.${T.neuralActive() ? ' Ahora suena con su voz natural.' : cur ? ` En este dispositivo suena con «${esc(cur.name.replace(/^Microsoft |^Google /, '').replace(/ - .*$/, ''))}».` : ''}</p>
          <label class="field">Velocidad: <span id="speed-val">${sp < 0.95 ? 'más lenta' : sp > 1.05 ? 'más rápida' : 'la suya'}</span>
            <input type="range" min="0.75" max="1.3" step="0.05" value="${sp}" data-a-change="voice-speed"></label>
          <div class="row"><button class="btn ghost small" data-a="voice-test">🔊 Probar la voz</button></div>
          ${T.isNaturalVoice(cur) || T.neuralActive() || NV.supported() ? '' : `<p class="small muted">Tu dispositivo no tiene voces naturales en español, por eso suena algo robótica. Para mejorarla: en iPhone, Ajustes › Accesibilidad › Contenido leído › Voces › Español › descarga «Jorge (mejorada)». En Android, Ajustes › Texto a voz › Servicios de voz de Google › instala la voz de alta calidad en español. En ordenador, Microsoft Edge trae voces naturales («Alvaro Online (Natural)»).</p>`}`;
      })()}
    </section>
    <section class="card">
      <b>🗂️ Conversación y memoria</b>
      <div class="row"><button class="btn ghost small" data-a="chat-clear">Borrar conversación</button><button class="btn ghost small" data-a="bz-reset-mem">${ui.confirm === 'mem' ? '¿Seguro? Toca otra vez' : 'Borrar su memoria'}</button></div>
    </section>
  `;
}

function profAccount() {
  return `
    <section class="card row between" data-a="go" data-r="mygym"><div><b>🏋️ Cuenta MyGym</b><div class="muted small">${mg.user ? `Conectado como ${esc(mg.user.email)}` : 'Sin conectar'}</div></div><span class="chev">›</span></section>
    ${mg.user ? `<section class="card"><label class="toggle"><input type="checkbox" data-mg-first ${S.settings.mygymFirst ? 'checked' : ''}><span>Realizar mis sesiones siempre en MyGym</span></label>
      <p class="muted small">${esc(CO.coachName(S))} monta la sesión del día en MyGym y te abre la app. Si lo desactivas, las haces aquí (y siempre puedes elegir la otra opción antes de empezar).</p></section>` : ''}
    <section class="card">
      <b>🔔 Recordatorios</b>
      <label class="toggle"><input type="checkbox" data-a-change="reminders" ${S.settings.reminders ? 'checked' : ''}><span>Avisarme si no entreno</span></label>
      <label class="field">Hora del aviso<select data-a-change="hour">${[7, 8, 9, 12, 14, 17, 18, 19, 20, 21].map(h => `<option value="${h}" ${S.settings.reminderHour === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label>
      <p class="muted small">Los avisos en segundo plano dependen del navegador (funcionan mejor en Android con la app instalada). Al abrir la app, el coach siempre te dirá lo que piensa.</p>
    </section>
    <section class="card">
      <b>📔 Fotos y vídeos del diario</b>
      <label class="toggle"><input type="checkbox" data-a-change="save-videos" ${S.settings.saveVideos !== false ? 'checked' : ''}><span>Guardar en el diario los vídeos que analizo en Técnica</span></label>
      <p class="muted small" id="jn-usage">Calculando el espacio…</p>
      ${MD.videos(S).length ? `<button class="btn danger small" data-a="jn-videos">${ui.confirm === 'jn-videos' ? '¿Seguro? Toca otra vez para borrarlos' : 'Borrar todos los vídeos'}</button>` : ''}
    </section>
    <section class="card">
      <b>💾 Tus datos</b>
      <p class="muted small">Todo se guarda solo en este dispositivo. Haz copias de seguridad de vez en cuando. La copia lleva las notas de tu diario, pero no las fotos ni los vídeos (pesan demasiado): se quedan en el móvil.</p>
      <div class="row"><button class="btn ghost" data-a="export">Exportar</button><label class="btn ghost">Importar<input type="file" accept="application/json" id="import" hidden></label></div>
      <button class="btn danger small" data-a="progress-reset-ask">Reiniciar progreso (ejercicios y rutinas a 0)</button>
      ${ui.confirm === 'progress-reset' ? dialog('¿Reiniciar tu progreso?', 'Se borran tus entrenos, niveles, evaluaciones, XP, logros y fotos de seguimiento, y los contadores y medallas de tus retos diarios. Se conservan las notas, fotos y vídeos de tu diario, tu perfil, tus retos (a cero), tus ajustes y la conexión con MyGym. No se puede deshacer (salvo que tengas una copia exportada).', 'Cancelar', 'Reiniciar', 'progress-reset') : ''}
      <button class="btn danger small" data-a="reset">${ui.confirm === 'reset' ? '¿Seguro? Toca otra vez para borrar todo' : 'Borrar todos los datos'}</button>
    </section>
  `;
}

// ---------- Evaluación ----------

function testForm(eq) {
  const r = ui.test;
  return `<div class="test-form">${TEST_FIELDS.filter(f => f.show(r, eq)).map(f => `
    <label class="field test-f"><span><b>${esc(f.label)}</b> <span class="muted small">(${f.unit})</span></span>
      <span class="muted small">${esc(f.help)}</span>
      <input type="number" inputmode="numeric" min="0" data-test="${f.k}" value="${r[f.k] ?? ''}" placeholder="0">
    </label>`).join('')}</div>`;
}

function vTest() {
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>Evaluación</h2></header>
    <p class="muted">Calienta bien. Una sola serie máxima por prueba con técnica estricta, 2-3 minutos de descanso entre pruebas. Los resultados pueden subirte de nivel directamente.</p>
    ${testForm(S.profile.equip)}
    <button class="btn primary big" data-a="test-save">Guardar resultados</button>
  `);
}

function vTestResult() {
  const r = ui.testResult;
  if (!r) { go('home'); return ''; }
  const diff = r.prev != null ? r.score - r.prev : null;
  return page(`
    <div class="hero small-hero"><div class="hero-icon">📏</div><h1>Índice ${r.score}</h1>
      <p>${diff == null ? 'Este es tu punto de partida. Dentro de 4 semanas veremos cuánto has mejorado.' : diff > 0 ? `+${diff} puntos desde la última evaluación. El trabajo se nota.` : diff === 0 ? 'Igual que la última vez. Toca revisar constancia e intensidad.' : `${diff} puntos. Algo no está funcionando: ¿estás entrenando de verdad?`}</p></div>
    ${r.initial ? `<section class="card"><b>Tu punto de partida</b>${TRACK_ORDER.map(t => `<p class="note"><span>${TRACKS[t].icon}</span><b>${TRACKS[t].name}:</b>&nbsp;${esc(C.exerciseFor(S, t, S.levels[t]).name)}</p>`).join('')}</section>` : ''}
    ${r.changes.length ? `<section class="card"><b>Cambios de nivel</b>${r.changes.map(c => `<p class="note"><span>${c.to > c.from ? '⬆️' : '⬇️'}</span>${TRACKS[c.track].name}: ${esc(C.exerciseFor(S, c.track, c.from).name)} → <b>${esc(C.exerciseFor(S, c.track, c.to).name)}</b></p>`).join('')}</section>` : r.initial ? '' : '<section class="card"><p class="small">Tus niveles actuales ya están bien ajustados.</p></section>'}
    ${r.achievements.map(a => `<section class="card medal-new ${a.tier}"><span class="medal-ic">${a.icon}</span><div><b>Medalla: ${esc(a.name)}</b><div class="small muted">${esc(a.desc)}</div></div></section>`).join('')}
    <button class="btn primary big" data-a="go" data-r="home">${r.initial ? 'Ver mi plan' : 'Volver'}</button>
  `);
}

// ---------- Movilidad ----------

function vMobility() {
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>🧘 Movilidad</h2></header>
    <p class="muted">Unos 12 minutos guiados con temporizador. Respira lento y no fuerces. Ideal en días de descanso.</p>
    <ul class="plain">${MOBILITY.map(m => `<li>${esc(m.name)} <span class="muted">· ${itemDur(m)}</span>${howTo(m)}</li>`).join('')}</ul>
    <button class="btn primary big" data-a="routine" data-k="mobility">▶ Empezar</button>
  `);
}

// ---------- Rutinas guiadas (calentamiento, vuelta a la calma, movilidad) ----------

const newRoutine = (items, kind) => ({ kind, items, idx: 0, set: 1, side: 1, endAt: null, prepEnd: null, remain: null });

function routineBody(R, title, intro) {
  const it = R.items[R.idx];
  const sets = it.sets || 1;
  const now = Date.now();
  let timer = '';
  if (it.secs) {
    const running = !!R.endAt;
    const prep = running && now < R.prepEnd;
    const left = running ? Math.max(0, Math.ceil((R.endAt - now) / 1000)) : (R.remain ?? it.secs);
    const p = 1 - left / it.secs;
    timer = `<div class="ring" style="--p:${prep ? 0 : p}"><div class="big-count" id="r-count">${prep ? `<small>Prepárate</small>${Math.ceil((R.prepEnd - now) / 1000)}` : `${left}<small>s</small>`}</div></div>
      ${running ? '<button class="btn ghost big" data-a="r-pause">⏸ Pausa</button>' : `<button class="btn primary big" data-a="r-start">▶ ${R.remain != null ? 'Continuar' : 'Iniciar temporizador'}</button>`}
      <button class="btn ghost" data-a="r-next">Siguiente ›</button>`;
  } else {
    timer = `<div class="big-count reps-count">${it.reps ?? ''}<small>${it.reps ? ' reps' : esc(it.dur || '')}</small></div>
      <button class="btn primary big" data-a="r-next">✓ Hecho</button>`;
  }
  const status = [sets > 1 ? `Ronda ${R.set} de ${sets}` : '', it.side ? `Lado ${R.side === 1 ? 'izquierdo' : 'derecho'}` : ''].filter(Boolean).join(' · ');
  return `<h2>${title}</h2>
    <p class="muted small">${intro}</p>
    <div class="r-dots">${R.items.map((_, i) => `<i class="${i < R.idx ? 'done' : i === R.idx ? 'cur' : ''}"></i>`).join('')}</div>
    <div class="r-item">
      <div class="muted small">${R.idx + 1} de ${R.items.length}${status ? ` · <b class="accent">${status}</b>` : ''}</div>
      <h2>${esc(it.name)}</h2>
      <p class="ex-desc">${esc(it.desc || '')}</p>
      ${ytLink(it)}
      ${timer}
    </div>
    ${R.idx > 0 ? '<button class="btn ghost small" data-a="r-prev">‹ Anterior</button>' : ''}
    ${R.items[R.idx + 1] ? `<p class="muted small center">Después: ${esc(R.items[R.idx + 1].name)}</p>` : ''}`;
}

function speakRoutineItem(R) {
  const it = R.items[R.idx];
  if (!it) return;
  speak(`r${R.kind}${R.idx}-${R.set}-${R.side}`, `${R.set === 1 && R.side === 1 ? it.name + '. ' : ''}${it.side ? (R.side === 1 ? 'Lado izquierdo. ' : 'Lado derecho. ') : ''}${it.secs ? it.secs + ' segundos.' : it.reps + ' repeticiones.'}`);
}

function goalPicker(val, group) {
  return `<div class="goals">${GOALS.map(g => `<button class="${val === g.id ? 'on' : ''}" data-a="goal" data-g="${group}" data-v="${g.id}"><span>${g.icon}</span>${esc(g.name)}</button>`).join('')}</div>`;
}

function vRoutine() {
  const R = ui.routine;
  if (!R) { go('home'); return ''; }
  speakRoutineItem(R);
  keepAwake(true);
  const t = R.kind === 'cooldown' ? ['🧊 Vuelta a la calma', 'Respira profundo y relaja en cada estiramiento.'] : ['🧘 Movilidad', 'Sin forzar: busca tensión agradable, nunca dolor.'];
  return page(`<header class="run-top"><button class="back" data-a="r-exit">‹</button><div class="grow"></div></header>${routineBody(R, ...t)}`);
}

const activeRoutine = () => (location.hash.startsWith('#/run') ? S.active?.routine : ui.routine);

function routineAdvance(R) {
  const it = R.items[R.idx];
  if (it.side && R.side === 1) R.side = 2;
  else if (R.set < (it.sets || 1)) { R.set++; R.side = 1; }
  else { R.idx++; R.set = 1; R.side = 1; }
  R.endAt = R.prepEnd = R.remain = null;
  R.startBeeped = false;
  if (R.idx >= R.items.length) return routineDone(R);
  persist(); rerender();
}

function routineDone(R) {
  if (R.kind === 'warmup') { S.active.phase = 'work'; persist(); render(); return; }
  ui.routine = null;
  let fresh = [];
  if (R.kind === 'mobility') {
    fresh = C.logMobility(S);
    S.xp += fresh.length * 50;
  }
  persist(); keepAwake(false); go('home');
  toast(R.kind === 'mobility' ? '🧘 Movilidad completada · <b>+30 XP</b>' : '🧊 Vuelta a la calma completada. Buen trabajo.');
  announce(fresh);
}

// ---------- Técnica (análisis de vídeo) ----------

const analyzable = () => {
  const out = [];
  for (const t of TRACK_ORDER) TRACKS[t].levels.forEach((l, i) => {
    if (P.ANALYSIS[l.id]) out.push({ id: l.id, name: l.name, track: t, level: i });
    if (l.alt && P.ANALYSIS[l.alt.id]) out.push({ id: l.alt.id, name: l.alt.name, track: t, level: i });
  });
  return out;
};
const exById = id => {
  for (const t of TRACK_ORDER) for (const l of TRACKS[t].levels) { if (l.id === id) return { ...l, track: t }; if (l.alt?.id === id) return { ...l.alt, track: t }; }
  return null;
};

function vTech() {
  const mine = TRACK_ORDER.map(t => C.exerciseFor(S, t, S.levels[t])).filter(e => P.ANALYSIS[e.id]);
  const all = analyzable();
  const hist = [...(S.analyses || [])].reverse();
  const kinds = [...new Map(hist.map(h => [h.exId, h.name]))];
  const sel = kinds.some(([id]) => id === ui.techEx) ? ui.techEx : null;
  return page(`
    <header class="top"><h1>Técnica</h1></header>
    <p class="muted">Grábate haciendo una serie y te corrijo: cuento repeticiones, mido ángulos y alineaciones y te digo qué falla y cómo arreglarlo. <b>El vídeo se analiza en tu móvil y nunca se sube a ningún sitio.</b></p>
    <h3>Tus ejercicios actuales</h3>
    ${mine.map(e => `<a class="list-item" href="#/analyze/${e.id}"><span>${TRACKS[exById(e.id).track].icon}</span><div class="grow"><b>${esc(e.name)}</b>${(() => { const la = lastAnalysis(e.id); return la ? `<div class="muted small">Último: ${la.score}/100 · ${fmtDate(la.date)}</div>` : '<div class="muted small">Sin analizar</div>'; })()}</div><span class="chev">›</span></a>`).join('')}
    <label class="field">Otro ejercicio
      <select id="tech-other"><option value="">Elige…</option>${TRACK_ORDER.map(t => `<optgroup label="${TRACKS[t].name}">${all.filter(e => e.track === t).map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</optgroup>`).join('')}</select>
    </label>
    ${hist.length ? `<h3>Historial de análisis</h3>
      ${kinds.length > 1 ? `<div class="chips tech-f"><button class="${sel ? '' : 'on'}" data-a="tech-f" data-v="">Todos</button>${kinds.map(([id, n]) => `<button class="${sel === id ? 'on' : ''}" data-a="tech-f" data-v="${id}">${esc(n)}</button>`).join('')}</div>` : ''}
      ${hist.filter(h => !sel || h.exId === sel).map(analysisItem).join('')}` : ''}
  `, 'tech');
}

function vAnalyze(exId) {
  const ex = exById(exId);
  if (!ex || !P.ANALYSIS[exId]) { go('tech'); return ''; }
  if (!ui.an || ui.an.exId !== exId) { if (ui.an?.videoUrl) URL.revokeObjectURL(ui.an.videoUrl); ui.an = { exId, status: 'idle' }; }
  const an = ui.an;
  const isHold = ['plank', 'handstand', 'lsit'].includes(P.ANALYSIS[exId][0]);
  const back = S.active?.started ? 'run' : 'tech';
  const r = an.res;
  const past = (S.analyses || []).filter(a => a.exId === exId).reverse();
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="${back}">‹</button><h2>${esc(ex.name)}</h2></header>
    ${an.status !== 'done' ? `<section class="card">
      <b>🎬 Cómo grabarte</b>
      <p class="small">📐 ${esc(P.ANALYSIS[exId][2])}</p>
      <p class="small">🔁 ${isHold ? 'Graba entre 10 y 30 segundos de mantenimiento.' : 'Graba una serie de 3 a 8 repeticiones, empezando ya en posición.'}</p>
      <p class="small">💡 Buena luz, fondo despejado y ropa que contraste. Apoya el móvil, no lo sujetes en la mano.</p>
    </section>
    <div class="row">
      <label class="btn primary grow">🎥 Grabar<input type="file" accept="video/*" capture="environment" data-an-file hidden></label>
      <label class="btn ghost grow">🖼️ Galería<input type="file" accept="video/*" data-an-file hidden></label>
    </div>` : ''}
    ${an.videoUrl ? `<div class="vwrap"><video id="an-video" src="${an.videoUrl}" playsinline muted controls preload="auto"></video><canvas id="an-canvas"></canvas></div>` : ''}
    ${an.videoUrl && an.status !== 'done' ? `
      <div id="an-progress" class="an-progress ${an.status === 'idle' || an.status === 'error' ? 'hidden' : ''}"><div class="bar"><i style="width:0%"></i></div><span class="small muted">Preparando…</span></div>
      ${an.status === 'error' ? `<p class="warn-txt">No se pudo analizar: ${esc(an.err)}</p>` : ''}
      <button class="btn primary big" data-a="an-run" id="an-run" ${an.status === 'loading' || an.status === 'processing' ? 'disabled' : ''}>🔍 Analizar técnica</button>
      <p class="muted small center">La primera vez descarga el modelo de detección de postura (~10 MB).</p>` : ''}
    ${r ? `
      ${reportBody(r, true, past.find(a => a.id === an.id))}
      ${r.failed ? '' : askCoachBtn()}
      <button class="btn ghost big" data-a="an-reset">Analizar otro vídeo</button>
      ${AN_DISCLAIMER}` : ''}
    ${!r && past.length ? `<h3>Tus informes de este ejercicio</h3>${past.map(analysisItem).join('')}` : ''}
  `);
}

const AN_DISCLAIMER = '<p class="muted small">El análisis mide ángulos en 2D desde un solo punto de vista: es una guía muy útil, no un juez infalible. Ante dolor, consulta a un profesional.</p>';
const askCoachBtn = () => `<button class="btn primary" data-a="bz-ask" data-v="Explícame este informe de técnica y dime qué corrijo primero.">💬 Comentarlo con ${esc(CO.coachName(S))}</button>`;

const deltaTag = d => (d ? `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>` : '<span class="delta">=</span>');

// Qué ha cambiado respecto al análisis anterior del mismo ejercicio
function progressCard(a) {
  const c = a && TQ.compare(S, a);
  if (!c) return '';
  const row = (icon, label, list) => (list.length ? `<p class="small">${icon} <b>${label}:</b> ${esc(list.join(', '))}</p>` : '');
  return `<section class="card"><div class="row between"><b>${c.best ? '🏆 Tu mejor nota' : '📈 Desde la última vez'}</b>${deltaTag(c.delta)}</div>
    <a class="muted small" href="#/report/${c.prev.id}">Antes: ${c.prev.score}/100 · ${fmtDate(c.prev.date)} ›</a>
    ${row('✅', 'Corregido', c.fixed)}${row('🔁', 'Sigue pendiente', c.still)}${row('🆕', 'Nuevo', c.fresh)}
    ${c.trend.length > 2 ? lineChart(c.trend.map(x => ({ y: x.score, label: new Date(x.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) }))) : ''}</section>`;
}

const analysisItem = h => `<a class="list-item" href="#/report/${h.id}"><span class="score-sm ${h.score >= 80 ? 'ok' : h.score >= 55 ? 'mid' : 'low'}">${h.score}</span><div class="grow"><b>${esc(h.name)}</b><div class="muted small">${fmtDate(h.date)}${h.reps ? ` · ${h.reps} reps` : h.hold ? ` · ${h.hold.duration}s` : ''}${h.issues[0] ? ` · ${esc(h.issues[0].title)}` : ' · sin errores'}</div></div>${(() => { const c = TQ.compare(S, h); return c ? deltaTag(c.delta) : ''; })()}<span class="chev">›</span></a>`;

// Cuerpo del informe: el mismo al analizar y al abrirlo desde el historial.
// seek: hay vídeo cargado, así que las repeticiones saltan a su momento.
function reportBody(r, seek, a) {
  const chip = (x, label, cls = '') => (seek ? `<button class="${cls}" data-a="an-seek" data-t="${x.bottomT}">${label}</button>` : `<span class="${cls}">${label}</span>`);
  return `<section class="an-score">
      <div class="score-ring ${r.score >= 80 ? 'ok' : r.score >= 55 ? 'mid' : 'low'}" style="--sp:${r.score}" role="img" aria-label="Nota ${r.score} de 100"><div><b>${r.score}</b><small>/100</small></div></div>
      <div>${r.repCount ? `<b>${r.repCount} repeticiones detectadas</b>` : r.hold ? `<b>${r.hold.duration} s de mantenimiento</b><div class="small muted">${r.hold.goodSecs} s con buena forma (${r.hold.goodPct}%)</div>` : ''}
        ${r.failed || !r.view ? '' : `<div class="small muted">Vista: ${TQ.VIEW_NAMES[r.view] || 'diagonal'}</div>`}</div>
    </section>
    ${progressCard(a)}
    ${r.notes.map(n => `<p class="small warn-txt">ℹ️ ${esc(n)}</p>`).join('')}
    ${r.reps.length ? `<div class="rep-chips">${r.reps.map(x => chip(x, `Rep ${x.i}${x.flags.length ? ' ⚠️' : ' ✓'}`, x.flags.length ? 'bad' : 'ok')).join('')}</div>` : ''}
    ${r.issues.map(i => `<section class="card issue ${i.level}">
      <b>${i.level === 'good' ? '✅' : i.level === 'bad' ? '❌' : '⚠️'} ${esc(i.title)}</b>
      ${i.detail ? `<p class="small">${esc(i.detail)}</p>` : ''}
      <p class="small fix">👉 ${esc(i.fix)}</p>
      ${i.reps.length ? `<div class="rep-chips small">${i.reps.map(n => chip(r.reps[n - 1], `${seek ? 'Ver rep' : 'Rep'} ${n}`)).join('')}</div>` : ''}
    </section>`).join('')}
    ${r.chart ? `<section class="card"><b>${esc(r.chart.label)}</b>${seriesChart(r.chart, r.reps)}</section>` : ''}`;
}

// Informe guardado, abierto desde el historial
function vReport(id) {
  const a = (S.analyses || []).find(x => x.id === id);
  if (!a) { go('tech'); return ''; }
  const r = TQ.expand(a);
  return page(`
    <header class="top"><button class="back" data-a="back" data-r="tech">‹</button><div class="grow" style="margin-left:12px"><h2>${esc(a.name)}</h2><div class="muted small">${new Date(a.date).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div></div></header>
    ${reportBody(r, false, a)}
    ${r.legacy ? `<p class="small muted">Este análisis es anterior a los informes completos: ${r.issues.length ? 'solo se guardó este resumen' : 'solo se guardó la nota, sin errores detectados'}. Los nuevos se guardan enteros.</p>` : ''}
    ${askCoachBtn()}
    ${P.ANALYSIS[a.exId] ? `<button class="btn ghost" data-a="an-again" data-id="${a.exId}">📹 Analizar un vídeo nuevo</button>` : ''}
    ${AN_DISCLAIMER}
  `, 'tech');
}

function seriesChart(ch, reps) {
  const pts = ch.series.filter(p => p.v != null);
  if (pts.length < 2) return '';
  const w = 340, h = 150, px = 28, py = 16;
  const t0 = ch.series[0].t, t1 = ch.series[ch.series.length - 1].t || 1;
  let min = Math.min(...pts.map(p => p.v), ch.ref ?? Infinity), max = Math.max(...pts.map(p => p.v), ch.ref ?? -Infinity);
  if (min === max) { min -= 1; max += 1; }
  const x = t => px + ((t - t0) / (t1 - t0 || 1)) * (w - px - 8);
  const y = v => h - py - ((v - min) / (max - min)) * (h - py * 2);
  let d = '', pen = false;
  ch.series.forEach(p => { if (p.v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)} `; pen = true; });
  return `<svg viewBox="0 0 ${w} ${h}" class="chart">
    ${reps.map(r => `<rect x="${x(r.t0)}" y="${py / 2}" width="${Math.max(2, x(r.t1) - x(r.t0))}" height="${h - py * 1.5}" class="${r.flags.length ? 'rep-bad' : 'rep-ok'}"/>`).join('')}
    ${ch.ref != null ? `<line x1="${px}" x2="${w - 8}" y1="${y(ch.ref)}" y2="${y(ch.ref)}" class="chart-goal"/><text x="${w - 8}" y="${y(ch.ref) - 3}" class="chart-axis" text-anchor="end">${ch.ref}${ch.unit}</text>` : ''}
    <path d="${d}" class="chart-line"/>
    <text x="2" y="${y(max) + 4}" class="chart-axis">${Math.round(max)}</text>
    <text x="2" y="${y(min)}" class="chart-axis">${Math.round(min)}</text>
    <text x="${px}" y="${h - 2}" class="chart-axis">0 s</text>
    <text x="${w - 8}" y="${h - 2}" class="chart-axis" text-anchor="end">${t1.toFixed(0)} s</text>
  </svg>`;
}

function setupOverlay() {
  const v = document.getElementById('an-video'), cv = document.getElementById('an-canvas');
  const an = ui.an;
  if (!v || !cv || !an?.data) return;
  const ctx = cv.getContext('2d');
  const draw = () => {
    const dpr = window.devicePixelRatio || 1;
    const cw = v.clientWidth, ch = v.clientHeight;
    if (cv.width !== cw * dpr) { cv.width = cw * dpr; cv.height = ch * dpr; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const fr = an.data.frames;
    const i = Math.min(fr.length - 1, Math.max(0, Math.round(v.currentTime * an.data.fps)));
    const f = fr[i];
    if (!f?.lm) return;
    const rep = an.res.reps.find(r => v.currentTime >= r.t0 - 0.1 && v.currentTime <= r.t1 + 0.1);
    const col = rep ? (rep.flags.length ? '#ff4d5e' : '#3ccf7a') : '#ff9a4a';
    ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.lineCap = 'round';
    for (const [a, b] of P.CONNECTIONS) {
      const A = f.lm[a], B = f.lm[b];
      if ((A.visibility ?? 1) < 0.3 || (B.visibility ?? 1) < 0.3) continue;
      ctx.beginPath(); ctx.moveTo(A.x * cw, A.y * ch); ctx.lineTo(B.x * cw, B.y * ch); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    for (const k of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { const p = f.lm[k]; if ((p.visibility ?? 1) < 0.3) continue; ctx.beginPath(); ctx.arc(p.x * cw, p.y * ch, 3.5, 0, 7); ctx.fill(); }
    if (rep) {
      const label = `Rep ${rep.i}${rep.flags.length ? ' · ' + rep.flags.join(', ') : ' ✓'}`;
      ctx.font = '600 14px -apple-system, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(8, 8, tw + 16, 26);
      ctx.fillStyle = col; ctx.fillText(label, 16, 26);
    }
  };
  const loop = () => { draw(); if (!v.paused && !v.ended) (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(loop) : requestAnimationFrame(loop)); };
  v.addEventListener('play', loop);
  v.addEventListener('seeked', draw);
  v.addEventListener('loadeddata', draw);
  window.addEventListener('resize', draw);
  setTimeout(draw, 50);
}

// El vídeo analizado va a la página de hoy del diario. Si no se puede guardar, el informe sigue ahí
function keepVideo(file, analysisId) {
  if (!file || S.settings.saveVideos === false) return;
  MD.saveFile(() => S, file, { day: C.dayKey(), analysisId }).then(() => { persist(); toast('📔 Vídeo guardado en tu diario'); })
    .catch(e => toast(`⚠️ Informe guardado, pero el vídeo no. ${esc(e.message)}`));
}

async function runAnalysis() {
  const an = ui.an;
  const v = document.getElementById('an-video');
  const prog = document.getElementById('an-progress');
  const btn = document.getElementById('an-run');
  const set = (txt, p) => { prog.classList.remove('hidden'); prog.querySelector('span').textContent = txt; if (p != null) prog.querySelector('i').style.width = Math.round(p * 100) + '%'; };
  btn.disabled = true;
  try {
    an.status = 'loading';
    set('Cargando el modelo de detección de postura…', 0.02);
    // iOS no pinta fotogramas de un vídeo que nunca se ha reproducido
    try { await v.play(); v.pause(); } catch { /* ignorar */ }
    if (v.readyState < 1) await new Promise(r => v.addEventListener('loadedmetadata', r, { once: true }));
    if (!isFinite(v.duration)) { // algunos WebM no traen duración hasta llegar al final
      await new Promise(r => { v.addEventListener('durationchange', r, { once: true }); v.currentTime = 1e9; setTimeout(r, 3000); });
    }
    await P.getLandmarker();
    an.status = 'processing';
    const data = await P.extractPoses(v, p => set(`Analizando fotogramas… ${Math.round(p * 100)}%`, p));
    an.data = data;
    an.res = P.analyze(data, an.exId);
    an.status = 'done';
    if (an.res.failed) { rerender(); return; }
    const ex = exById(an.exId);
    an.id = C.uid();
    TQ.addAnalysis(S, TQ.makeAnalysis({ id: an.id, exId: an.exId, name: ex.name, res: an.res }));
    const fresh = C.checkAchievements(S);
    S.xp += 20 + fresh.length * 50;
    persist();
    keepVideo(an.file, an.id);
    rerender();
    announce(fresh);
  } catch (e) {
    console.error(e);
    an.status = 'error';
    an.err = e?.message || String(e);
    if (!navigator.onLine) an.err = 'Sin conexión: la primera vez necesitas internet para descargar el modelo.';
    rerender();
  }
}

// ---------- Bruno: panel global, oculto hasta que lo llamas con el silbato ----------

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const bz = { open: false, view: 'chat' };

function screenCtx() {
  const [name, arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const a = S.active;
  if (name === 'run' && a?.started) {
    if (a.phase === 'warmup') return { kind: 'warmup' };
    const st = C.buildSteps(a.session)[a.step];
    const b = st && a.session.blocks[st.b];
    if (b) return { kind: a.phase === 'rest' ? 'rest' : 'set', b, st };
  }
  if (name === 'analyze' && ui.an?.res && !ui.an.res.failed) return { kind: 'analysis', ex: exById(arg), res: ui.an.res, id: ui.an.id };
  if (name === 'report') {
    const a = (S.analyses || []).find(x => x.id === arg);
    if (a) return { kind: 'analysis', ex: { name: a.name }, res: TQ.expand(a), id: a.id };
  }
  if (name === 'preview' && a && !a.started) return { kind: 'preview' };
  if (name === 'summary' && ui.summary) return { kind: 'summary' };
  if (name === 'checkin') return { kind: 'checkin' };
  if (name === 'routine' && ui.routine) return { kind: 'routine' };
  return { kind: 'general' };
}

// Lo que tiene abierto, para que el entrenador sepa de qué le habla
const SCREEN_NAMES = { home: 'inicio', program: 'programa', progress: 'programa', history: 'historial de entrenos', tech: 'técnica', medals: 'logros', profile: 'perfil', photos: 'seguimiento visual', test: 'evaluación', mobility: 'movilidad', mygym: 'MyGym' };
function screenText() {
  const [name, arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const ctx = screenCtx();
  if (name === 'journal') return JV.current();
  if (onChallenges()) return `sus retos diarios${chSel() ? ` (${chSel().name})` : ''}`;
  if (ctx.kind === 'analysis') return `el informe de técnica [${ctx.id}] de ${ctx.ex?.name}`;
  if (ctx.kind === 'set' || ctx.kind === 'rest') return `entreno en curso, ${ctx.kind === 'rest' ? 'descansando antes de' : 'en'} ${ctx.b.name}, serie ${ctx.st.s + 1} de ${ctx.b.targets.length}`;
  if (ctx.kind === 'preview') return 'la vista previa de la sesión de hoy';
  if (ctx.kind === 'checkin') return 'el check-in previo al entreno';
  if (ctx.kind === 'summary') return `el resumen del entreno que acaba de terminar: ${ui.summary.verdict}`;
  if (name === 'workout') { const w = S.workouts.find(x => x.id === arg); return w ? `el detalle de este entreno: ${BR.fmtWorkout(w)}` : ''; }
  if (name === 'ex') return `la ficha de ${exById(arg)?.name || 'un ejercicio'}`;
  return SCREEN_NAMES[name] || '';
}

// Tras un cambio hecho desde el chat se repinta lo que hay debajo (salvo pantallas con formularios a medias)
function refreshUnder() {
  persist();
  ui.curKey = null;
  const name = (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0];
  if (name === 'journal') { JV.refresh(); return; }
  if (['home', 'program', 'progress', 'preview', 'run', 'history', 'medals'].includes(name) || (onChallenges() && !ui.chForm)) rerender();
}

function ctxChips(ctx) {
  if (ctx.kind === 'set' || ctx.kind === 'rest') {
    const c = [['📋 ¿Cómo se hace?', 'how'], ['😤 Es muy fácil', 'easy'], ['🥵 No puedo más', 'hard'], ['🩹 Me duele', 'pain'], ['🔥 Dame caña', 'push']];
    if (ctx.kind === 'rest') c.splice(1, 0, ['⏱️ +30 s de descanso', 'rest']);
    return c;
  }
  if (ctx.kind === 'analysis') return [['📹 Explícame el análisis', 'analysis'], ['¿Cómo lo corrijo?', 'analysis']];
  if (ctx.kind === 'preview') return [['¿Por qué esta sesión?', 'why'], ['¿Cuánto voy a tardar?', 'time'], ...(BR.enabled(S) ? [['Cámbiame un ejercicio', 'ask'], ['Hazla más corta', 'ask'], ['Hazla más dura', 'ask']] : [])];
  if (ctx.kind === 'summary') return [['¿Qué tal lo he hecho?', 'summary'], ['¿Qué mejoro la próxima vez?', 'summary']];
  if (ctx.kind === 'checkin') return [['¿Qué marco si estoy cansado?', 'checkin'], ['¿Y si me duele algo?', 'checkin']];
  return [...(BR.enabled(S) ? ['Cámbiame la rutina de hoy', 'Organízame la semana', 'He hecho otro deporte', '¿Cómo va mi técnica?'] : []), ...CH.SUGGESTIONS].map(q => [q, 'ask']);
}

const bzPush = (msg) => { S.chat = S.chat || []; S.chat.push({ t: Date.now(), ...msg }); S.chat = S.chat.slice(-80); };

function openBruno() {
  if (!S.profile) return;
  const m = M.mem(S);
  const ctx = screenCtx();
  const first = !S.chat?.length;
  m.talks = (m.talks || 0) + 1;
  bz.open = true; bz.view = 'chat'; bz.pop = true;
  const n = S.profile.name;
  if (first) bzPush({ role: 'bruno', mood: 'proud', text: `¡Por fin nos vemos, ${n}! ${CO.coachOf(S).intro} Me quedaré escondido hasta que me llames con el silbato. Cuanto más me cuentes, mejor te conoceré: recuerdo todo lo que me dices y aprendo de cada entreno para ajustar tu plan.` });
  if (ctx.kind === 'set' || ctx.kind === 'rest') {
    const { b, st } = ctx;
    bzPush({ role: 'bruno', mood: 'happy', text: ctx.kind === 'rest' ? `Descansa, que lo estás haciendo bien. Lo siguiente es ${b.name.toLowerCase()}, serie ${st.s + 1} de ${b.targets.length}. ¿Qué necesitas?` : `Aquí estoy. Estás con ${b.name.toLowerCase()}, serie ${st.s + 1} de ${b.targets.length}, objetivo ${b.targets[st.s]}${b.type === 'time' ? ' s' : ''}. ¿Te ayudo?` });
  } else if (ctx.kind === 'warmup') {
    bzPush({ role: 'bruno', mood: 'serious', text: 'Calentamiento a conciencia, ¿eh? Es tu seguro contra lesiones. Si no sabes hacer algún ejercicio, toca «¿Cómo se hace?» en la tarjeta o pregúntame.' });
  } else if (ctx.kind === 'analysis') {
    bzPush({ role: 'bruno', mood: 'thinking', text: `He visto tu vídeo de ${ctx.ex?.name.toLowerCase() || 'técnica'}. ¿Te lo explico?` });
  } else if (ctx.kind === 'summary') {
    bzPush({ role: 'bruno', mood: ui.summary.levelUps.length || ui.summary.perfect ? 'proud' : 'happy', text: ui.summary.verdict });
  } else if (ctx.kind === 'preview') {
    bzPush({ role: 'bruno', mood: 'happy', text: 'Esta es la sesión que te he preparado para hoy. Pregúntame lo que quieras antes de empezar.' });
  } else if (m.lastOpen !== C.dayKey() || first) {
    const cm = C.coachMessage(S);
    if (!first) bzPush({ role: 'bruno', mood: moodFor(cm.level), text: `${cm.text}${cm.extra.length ? ' ' + cm.extra.join(' ') : ''}` });
    const f = M.dailyFocus(S);
    bzPush({ role: 'bruno', mood: 'thinking', text: `${f.icon} Foco de hoy: ${f.title}. ${f.why} ${f.how}` });
    const j = M.journey(S);
    if (j.days > 0 && j.days % 7 === 0 && j.workouts) bzPush({ role: 'bruno', mood: 'proud', text: `Llevamos ${j.days} días juntos: ${j.workouts} entrenos y ${j.ups} niveles superados.${j.bits.length ? ` Desde el principio: ${j.bits.join(', ')}.` : ''} Mira de dónde vienes.` });
    const fu = M.dueFollowup(S);
    const q = !fu && M.nextQuestion(S);
    if (fu) bzPush({ role: 'bruno', mood: 'worried', text: `Por cierto, hace unos días me dijiste que te molestaba ${M.ZONE_ART[fu.zone]}. ¿Qué tal va?`, quick: { type: 'f', id: fu.id, options: ['Mejor', 'Igual', 'Peor'] } });
    else if (q) bzPush({ role: 'bruno', mood: 'happy', text: `Pregunta del día para conocerte mejor: ${q.q}`, quick: { type: 'q', id: q.id, options: q.options } });
  } else {
    bzPush({ role: 'bruno', mood: 'happy', text: pick(['¿Qué necesitas?', `Dime, ${n}.`, 'Aquí estoy. ¿Qué pasa?']) });
  }
  m.lastOpen = C.dayKey();
  persist();
  renderBruno();
  const last = S.chat[S.chat.length - 1];
  T.say(last.text, voiceOn());
  // Con Claude conectado la IA del móvil no hace falta: cargarla solo gasta memoria y batería
  if (S.settings.llm && !BR.enabled(S) && CH.llmInfo().state === 'idle') CH.loadLLM(S.settings.llm);
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Abre el chat yendo al grano: envía la pregunta, o la deja empezada para que la termines (draft)
function askBruno(text, draft = false) {
  if (!S.profile) return;
  if (ui.day) { ui.day = null; rerender(); }
  const m = M.mem(S);
  m.talks = (m.talks || 0) + 1;
  bz.open = true; bz.view = 'chat'; bz.pop = true;
  renderBruno();
  if (draft) { const el = document.getElementById('chat-in'); if (el) { el.value = text; el.focus(); el.setSelectionRange(text.length, text.length); } return; }
  if (ui.chatBusy) return;
  if (BR.enabled(S)) sendChat(text); else ctxAnswer(screenCtx().kind === 'analysis' ? 'analysis' : 'ask', text);
}

// Rutina creada o modificada por el entrenador, dentro del chat
function planCard(c, open) {
  return `<details class="plan-card" ${open ? 'open' : ''}><summary><span class="grow"><b>${esc(c.title)}</b><span class="muted small">${esc(c.when)} · ${c.items.length} ${c.items.length === 1 ? 'ejercicio' : 'ejercicios'}</span></span></summary>
    ${routineList(c.items)}${c.note ? `<p class="muted small">${esc(c.note)}</p>` : ''}</details>`;
}
const canUndo = m => !!ui.undo && ui.undo.t === m.t && RT.planSnapshot(S) === ui.undo.after;

function closeBruno() { bz.open = false; T.hush(); ui.rec?.stop(); renderBruno(); }

// Configuración del cerebro con Claude (chat y perfil)
function brainSetup() {
  const name = esc(CO.coachName(S));
  if (BR.getKey()) {
    return `<div class="brain-on"><p class="small">🧠 ${name} piensa con <b>Claude</b>: conversa de verdad, recuerda lo que le cuentas y aprende de cada entreno. Ve todos tus datos de la app y puede cambiar tus rutinas si se lo pides.</p>
      <label class="field">Modelo<select data-a-change="br-model">${BR.BRAIN_MODELS.map(m => `<option value="${m.id}" ${BR.modelOf(S) === m.id ? 'selected' : ''}>${m.label} · ${esc(m.desc)}</option>`).join('')}</select></label>
      <div class="row"><button class="btn ghost small" data-a="br-test">Probar conexión</button><button class="btn ghost small" data-a="br-off">${ui.confirm === 'br' ? '¿Seguro? Toca otra vez' : 'Desconectar'}</button></div>
      <p class="small muted" id="br-msg"></p></div>`;
  }
  return `<div class="brain-setup">
    <p class="small">Conecta a ${name} con <b>Claude</b> para que converse de verdad, recuerde lo que le cuentas, aprenda de tus entrenos y pueda ajustar tu plan.</p>
    <p class="small muted">Necesitas una clave de API de Anthropic: créala en console.anthropic.com › API Keys (se paga por uso; con Haiku, céntimos al mes). La clave se guarda solo en este móvil. Para responderte, tus mensajes y los datos de la app que necesite (entrenos, rutinas, evaluaciones, informes de técnica, peso, molestias…) se envían a Anthropic. Las fotos y los vídeos, nunca.</p>
    <input id="br-key" type="password" placeholder="sk-ant-…" autocomplete="off" spellcheck="false">
    <label class="field">Modelo<select id="br-model">${BR.BRAIN_MODELS.map(m => `<option value="${m.id}" ${BR.modelOf(S) === m.id ? 'selected' : ''}>${m.label} · ${esc(m.desc)}</option>`).join('')}</select></label>
    <button class="btn primary small" data-a="br-save">Conectar</button>
    <p class="small muted" id="br-msg"></p></div>`;
}

function chatStatus() {
  const s = BR.enabled(S) ? '' : CH.llmInfo().state;
  return s === 'ready' ? '🟢 IA activa' : s === 'loading' ? '🟡 Cargando IA…' : '🧠 Lo recuerdo todo';
}

function llmCard() {
  if (BR.getKey()) return '';
  if (!S.settings.llm || CH.llmInfo().state === 'idle') {
    return `<details class="card llm" open><summary>🧠 Dame un cerebro de verdad</summary>${brainSetup()}</details>`;
  }
  const info = CH.llmInfo();
  if (info.state === 'ready') return '';
  if (info.state === 'unsupported') return '';
  if (info.state === 'loading') return `<div class="card llm"><b>🧠 ${S.settings.llmReady ? 'Despertando' : 'Descargando'} mi cerebro IA…</b>
    <div class="bar"><i id="llm-bar" style="width:${Math.round(info.progress * 100)}%"></i></div><div class="small muted" id="llm-text">${esc(info.text).slice(0, 110)}</div></div>`;
  if (info.state === 'error') return `<div class="card llm"><b>🧠 ${/^Falló al responder/.test(info.err || "") ? "La IA se ha desconectado" : "No se pudo cargar la IA"}</b><p class="small warn-txt">${esc(info.err)}</p><button class="btn ghost small" data-a="llm-retry">Reintentar</button> <button class="btn ghost small" data-a="llm-delete">Quitar</button></div>`;
  if (S.settings.llm) return '';
  return `<details class="card llm"><summary>🧠 Actívame el cerebro IA para charlar de cualquier cosa</summary>
    <p class="small muted">Ya respondo al instante con tus datos y mi memoria. Con la IA podemos hablar libremente. Se descarga <b>una vez</b> y funciona <b>dentro de tu móvil, sin internet y sin enviar nada a ningún servidor</b>.</p>
    ${CH.MODELS.map(m => `<button class="model-btn" data-a="llm-install" data-m="${m.id}"><b>${m.label}</b> <span class="muted small">· ${m.size}</span><span class="small muted">${m.desc}</span></button>`).join('')}
  </details>`;
}

// Ficha del deporte apuntado y, en el último mensaje que la enseña, la siguiente pregunta
function actBlock(id, i) {
  const a = AC.all(S).find(x => x.id === id);
  if (!a) return '<div class="learned">Ya no está en tu diario.</div>';
  const last = !S.chat.slice(i + 1).some(m => m.acts?.includes(id));
  return `${SV.card(a, `data-a="act-edit" data-id="${esc(id)}"`)}${last ? SV.askBlock(a, AC.all(S), ui.actErr?.id === id ? ui.actErr.text : '') : ''}
    <button class="btn ghost small" data-a="bz-go" data-r="journal/${C.dayKey(a.date)}">📔 Ver la página</button>`;
}
// La noche apuntada desde el chat
function nightBlock(day) {
  const n = SL.on(S, day);
  if (!n) return '<div class="learned">Esa noche ya no está en tu diario.</div>';
  return `${SLV.card(n, `data-a="sl-edit" data-day="${esc(day)}"`)}<button class="btn ghost small" data-a="bz-go" data-r="journal/${esc(day)}">📔 Ver la página</button>`;
}
function editSleep(day) {
  const n = SL.on(S, day) || { day };
  SLV.openEditor(n, {
    save: v => {
      const r = SL.log(S, { ...v, id: n.id }, { whole: true });
      if (r.error) return r;
      refreshUnder(); if (bz.open) renderBruno();
      toast(r.changed ? '😴 Noche guardada en tu diario' : esc(r.out));
      return r;
    },
    del: () => {
      const before = RT.planSnapshot(S), r = SL.remove(S, n.id);
      if (r.error) return;
      refreshUnder(); if (bz.open) renderBruno();
      ui.undo = { before, after: RT.planSnapshot(S), t: null };
      toast(`<div class="grow">${esc(r.did)}</div><button class="btn ghost small" data-a="plan-undo">Deshacer</button>`);
    },
  });
}
// Noche contada sin IA («he dormido 7 horas, puntuación 80»)
function logSleep(p, reply) {
  const before = RT.planSnapshot(S), r = SL.log(S, p);
  if (!r.changed) return { text: r.error ? r.out : 'Esa noche ya la tenía así.', mood: 'thinking' };
  refreshUnder();
  ui.undo = { before, after: RT.planSnapshot(S), t: reply.t };
  const k = SL.rating(SL.on(S, r.night));
  return { text: k >= 4 ? 'Apuntado. Buena noche: hoy se puede apretar.' : k && k <= 2 ? 'Apuntado. Noche floja: hoy priorizamos técnica y control.' : 'Apuntado en tu diario.', mood: k && k <= 2 ? 'worried' : 'happy', nights: [r.night] };
}
// Todo cambio en una ficha: si venía de un mensaje que se puede deshacer, se deshace junto con él
function changeAct(fn) {
  const linked = !!ui.undo && ui.undo.after === RT.planSnapshot(S), r = fn();
  if (r.error) return r;
  if (linked) ui.undo.after = RT.planSnapshot(S);
  refreshUnder();
  if (bz.open) renderBruno();
  return r;
}
function answerAct(id, q, v, o) {
  const r = changeAct(() => AC.reply(S, id, q, v, o));
  ui.actErr = r.error ? { id, text: r.out } : null;
  if (r.error) renderBruno();
  // El foco pasa a la siguiente pregunta (sin abrir el teclado)
  document.querySelector(`.sp-ask [data-a][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
function editAct(id) {
  const a = AC.all(S).find(x => x.id === id);
  if (!a) return;
  SV.openEditor(a, {
    save: v => { const r = changeAct(() => AC.log(S, { ...v, id }, { whole: true })); if (!r.error) toast(r.changed ? '✅ Ficha corregida' : esc(r.out)); return r; },
    del: () => { ui.actErr = null; if (location.hash.startsWith('#/journal') || bz.open) { const before = RT.planSnapshot(S), r = AC.remove(S, id); refreshUnder(); if (bz.open) renderBruno(); ui.undo = { before, after: RT.planSnapshot(S), t: null }; toast(`<div class="grow">${esc(r.did)}</div><button class="btn ghost small" data-a="plan-undo">Deshacer</button>`); } else changePlan(() => AC.remove(S, id)); },
  });
}
// Deporte contado sin IA («pádel 90 minutos 6-4 6-3»)
function logSport(p, reply) {
  const before = RT.planSnapshot(S), r = AC.log(S, p);
  if (!r.changed) return { text: r.error ? r.out : 'Eso ya lo tenía apuntado.', mood: 'thinking' };
  refreshUnder();
  ui.undo = { before, after: RT.planSnapshot(S), t: reply.t };
  return { text: pick(['Apuntado. Así queda en tu diario.', 'Hecho, ya está en tu diario.']), mood: 'proud', acts: [r.act] };
}

function chatMsg(m, i) {
  if (m.role === 'user') return `<div class="msg me"><div class="bubble-me">${m.voice ? '<span class="dictated" title="Dictado por voz">🎙️</span> ' : ''}${esc(m.text)}</div></div>`;
  return `<div class="msg bruno"><div class="bubble" ${m.pending ? 'id="msg-pending"' : ''}>
    ${m.pending && !m.text ? '<span class="typing"><i></i><i></i><i></i></span>' : `<span class="msg-text">${esc(m.text)}</span>`}
    ${(m.cards || []).map(c => planCard(c, m.cards.length === 1)).join('')}
    ${m.undone || m.pending ? '' : (m.acts || []).map(id => actBlock(id, i)).join('')}
    ${m.undone || m.pending ? '' : (m.nights || []).map(nightBlock).join('')}
    ${m.undone ? '<div class="learned">↩︎ Cambio deshecho</div>' : (m.cards?.length || m.did?.length || m.acts?.length || m.nights?.length) && !m.pending ? `<div class="row plan-act">${m.cards?.some(c => c.today) && i === S.chat.length - 1 ? '<button class="btn primary small" data-a="plan-go">💪 ¡Vamos!</button>' : ''}${canUndo(m) ? '<button class="btn ghost small" data-a="plan-undo">↩︎ Deshacer</button>' : ''}</div>` : ''}
    ${m.did?.length && !m.undone ? `<div class="learned did">✅ ${m.did.map(esc).join('<br>✅ ')}</div>` : ''}
    ${m.learned?.length ? `<div class="learned">🧠 Me lo apunto: ${esc(m.learned.join('; '))}</div>` : ''}
    ${m.err ? `<div class="small muted">Detalle: ${esc(m.err)}</div>` : ''}
    ${m.quick && !m.answered ? `<div class="quick">${m.quick.options.map(o => `<button data-a="bz-quick" data-i="${i}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}
    ${(m.actions || []).map(x => `<button class="btn primary small" data-a="bz-go" data-r="${x.go}">${esc(x.label)}</button>`).join('')}
    ${m.action ? (m.action.go ? `<button class="btn primary small" data-a="bz-go" data-r="${m.action.go}">${esc(m.action.label)}</button>` : `<button class="btn primary small" data-a="${m.action.a}">${esc(m.action.label)}</button>`) : ''}
    ${m.link ? `<a class="yt" href="${m.link.href}" target="_blank" rel="noopener">${esc(m.link.label)}</a>` : ''}
    ${!m.pending ? `<button class="say-btn" data-a="chat-say" data-i="${i}" aria-label="Escuchar">🔊</button>` : ''}
  </div></div>`;
}

function memoryView() {
  const fs = M.facts(S).filter(f => f.key !== 'none');
  const ins = M.insights(S);
  const f = M.dailyFocus(S);
  const j = M.journey(S);
  const fus = M.mem(S).followups;
  const catIcon = { pain: '🩹', life: '🏠', sleep: '😴', schedule: '⏰', pref: '❤️', diet: '🥗', goal: '🎯', note: '📝', motivation: '🔥' };
  return `<div class="bz-scroll">
    <div class="stats mini"><div><b>${j.days}</b><span>días juntos</span></div><div><b>${j.workouts}</b><span>entrenos</span></div><div><b>${j.ups}</b><span>niveles</span></div><div><b>${M.mem(S).talks || 0}</b><span>charlas</span></div></div>
    ${j.bits.length ? `<p class="small">📈 Desde que empezamos: ${esc(j.bits.join(', '))}.</p>` : ''}
    <section class="card focus"><b>${f.icon} Foco de hoy: ${esc(f.title)}</b><p class="small muted">${esc(f.why)}</p><p class="small">👉 ${esc(f.how)}</p></section>
    <h3>Lo que me has contado</h3>
    ${fs.length ? fs.map(x => `<div class="mem-item"><span>${catIcon[x.cat] || '•'}</span><div class="grow">${esc(x.text)}${x.count > 1 ? ` <span class="muted small">×${x.count}</span>` : ''}${x.active === false ? ' <span class="muted small">(resuelto)</span>' : ''}<div class="muted small">${new Date(x.updated || x.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</div></div><button class="mem-x" data-a="bz-forget" data-id="${x.id}" aria-label="Olvidar">✕</button></div>`).join('')
      : '<p class="small muted">Aún nada. Cuéntame cosas: tus horarios, lesiones, qué te gusta y qué odias… o escribe «Recuerda que…» y lo guardo tal cual.</p>'}
    <h3>Lo que he aprendido de tus entrenos</h3>
    ${ins.length ? ins.map(i => `<div class="mem-item"><span>${i.icon}</span><div class="grow small">${esc(i.text)}</div></div>`).join('') : '<p class="small muted">Necesito unos cuantos entrenos y check-ins más para ver patrones.</p>'}
    ${fus.length ? `<h3>Pendiente de preguntarte</h3>${fus.map(x => `<div class="mem-item"><span>🩹</span><div class="grow small">Cómo va tu ${M.ZONE_NAMES[x.zone]} (${new Date(x.due + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })})</div></div>`).join('')}` : ''}
    <p class="small muted">Todo esto vive solo en tu móvil. Puedes borrar cualquier recuerdo con la ✕.</p>
  </div>`;
}

function renderBruno() {
  const root = document.getElementById('bz');
  document.body.classList.toggle('bz-open', bz.open);
  root.classList.toggle('open', bz.open);
  root.classList.toggle('pop', !!bz.pop); // el coach solo salta al abrir, no cada vez que se repinta
  bz.pop = false;
  updateFab();
  const sheet = document.getElementById('bz-sheet');
  if (!bz.open) { setTimeout(() => { if (!bz.open) sheet.innerHTML = ''; }, 350); return; }
  const prevVal = document.getElementById('chat-in')?.value || '';
  const ctx = screenCtx();
  const msgs = S.chat || [];
  const lastB = [...msgs].reverse().find(m => m.role === 'bruno');
  sheet.innerHTML = `
    <div class="bz-grab"></div>
    <div class="bz-top">
      ${mascot(ui.chatBusy ? 'thinking' : lastB?.mood || 'happy', { size: 70, action: 'bruno-say-last', coach: CO.coachId(S), name: CH.coachName(S) })}
      <div class="grow"><b>${CH.coachName(S)}</b><div class="small muted" id="bz-status">${chatStatus()}</div>
        <div class="bz-tabs"><button class="${bz.view === 'chat' ? 'on' : ''}" data-a="bz-view" data-v="chat">💬 Charla</button><button class="${bz.view === 'memory' ? 'on' : ''}" data-a="bz-view" data-v="memory">🧠 Lo que sé de ti</button></div></div>
      <div class="bz-btns"><button class="icon-btn" data-a="voice-toggle" title="Voz">${voiceOn() ? '🔊' : '🔇'}</button><button class="icon-btn" data-a="bz-close" aria-label="Cerrar">✕</button></div>
    </div>
    ${bz.view === 'memory' ? memoryView() : `
    <div class="bz-scroll" id="chat-log"><div id="llm-slot">${llmCard()}</div><div class="chat-log">${msgs.map((m, i) => chatMsg(m, i)).join('')}</div></div>
    <div class="chips sugg">${ctxChips(ctx).map(([l, k]) => `<button data-a="bz-ctx" data-k="${k}" data-v="${esc(l)}">${esc(l)}</button>`).join('')}</div>
    <form class="chat-bar" id="chat-form">
      ${SR ? `<button type="button" class="mic ${ui.rec ? 'rec' : ''}" data-a="mic" aria-label="Hablar">🎙️</button>` : ''}
      <input id="chat-in" autocomplete="off" placeholder="${ui.rec ? 'Te escucho…' : `Cuéntale a ${CH.coachName(S)}…`}" ${ui.chatBusy ? 'disabled' : ''}>
      <button class="send" type="submit" ${ui.chatBusy ? 'disabled' : ''} aria-label="Enviar">➤</button>
    </form>`}`;
  const inp = document.getElementById('chat-in');
  if (inp) inp.value = prevVal;
  document.getElementById('chat-form')?.addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; sendChat(v); });
  scrollChat();
}

const scrollChat = () => requestAnimationFrame(() => { const el = document.getElementById('chat-log'); if (el) el.scrollTop = el.scrollHeight; });

function updateFab() {
  const fab = document.getElementById('bz-fab');
  if (!fab) return;
  fab.classList.toggle('hidden', !S.profile || bz.open);
  const pending = S.profile && (M.dueFollowup(S) || M.nextQuestion(S) || M.mem(S).lastOpen !== C.dayKey());
  fab.classList.toggle('pending', !!pending);
}

async function brunoReply(compute, userText, voice = false) {
  if (userText) bzPush({ role: 'user', text: userText, ...(voice ? { voice: true } : {}) });
  ui.chatBusy = true;
  const reply = { role: 'bruno', text: '', mood: 'thinking', pending: true, t: Date.now() };
  S.chat.push(reply);
  renderBruno();
  try {
    const r = await compute(reply);
    if (r) Object.assign(reply, r);
  } catch (e) {
    console.error(e);
    Object.assign(reply, { text: 'Uf, me he quedado en blanco. Inténtalo otra vez.', mood: 'worried', err: String(e?.message || e).slice(0, 160) });
  }
  reply.pending = false;
  ui.chatBusy = false;
  S.chat = S.chat.slice(-80);
  persist();
  renderBruno();
  T.say(reply.text, voiceOn());
}

const wait = ms => new Promise(r => setTimeout(r, ms));

async function logReps(reps, reply) {
  await wait(300);
  const before = RT.planSnapshot(S);
  const rs = reps.map(x => CL.add(S, x.id, x.n));
  refreshUnder();
  ui.undo = { before, after: RT.planSnapshot(S), t: reply.t };
  navigator.vibrate?.(30);
  if (rs.some(r => r.justMet)) confetti();
  const fresh = rs.flatMap(r => r.medals);
  if (fresh.length) setTimeout(() => announce(fresh), 800);
  return {
    text: rs.map(r => `${num(r.now.n)} ${r.c.name.toLowerCase()} hoy. ${r.justMet ? '¡Reto cumplido!' : r.now.met ? `Vas ${num(r.now.extra)} por encima del reto.` : `Te faltan ${num(r.now.left)}.`}`).join(' '),
    mood: rs.every(r => r.now.met) ? 'proud' : 'happy', did: rs.map(r => r.did),
  };
}

// Apunta en el diario desde el chat, sin IA
function noteFromChat(text, kind, reply) {
  const before = RT.planSnapshot(S);
  const r = J.addNote(S, { text, kind, via: 'coach' });
  if (!r.changed) return null;
  refreshUnder();
  ui.undo = { before, after: RT.planSnapshot(S), t: reply.t };
  return { did: [r.did], actions: [J.pageButton(r.day)] };
}

function sendChat(text, { voice = false } = {}) {
  text = text.trim();
  if (!text || ui.chatBusy) return;
  const talk = (fn, said) => brunoReply(fn, said, voice);
  // «10 flexiones para el reto»: se apunta al instante, con o sin Claude. En pleno entreno hay que nombrar el reto
  const reps = CL.parseAdd(S, text, !!S.active?.started);
  if (reps) { talk(reply => logReps(reps, reply), text); return; }
  if (BR.enabled(S)) {
    talk(async reply => {
      const hist = S.chat.filter(m => !m.pending).slice(-24);
      let said = '';
      const paint = status => {
        const el = document.getElementById('msg-pending');
        if (!el) return;
        el.innerHTML = `${said ? `<span class="msg-text">${esc(said)}</span>` : ''}${status ? `<div class="working" role="status"><span class="typing"><i></i><i></i><i></i></span>${esc(status)}</div>` : ''}`;
        scrollChat();
      };
      const before = RT.planSnapshot(S);
      let touched = false;
      try {
        const r = await BR.reply(S, hist, { onText: t => { said = t; paint(); }, onStatus: paint, onChange: () => { touched = true; refreshUnder(); }, screen: screenText() });
        const after = RT.planSnapshot(S);
        if (touched && after !== before) { ui.undo = { before, after, t: reply.t }; navigator.vibrate?.(30); }
        return { cards: r.cards, acts: r.acts, nights: r.nights, text: r.text || (r.did.length || r.cards.length || r.acts?.length || r.nights?.length ? 'Hecho.' : 'Te escucho. Cuéntame un poco más.'), mood: CH.moodOf(r.text), actions: r.actions, learned: r.learned, did: r.did };
      } catch (e) {
        console.error(e);
        const d = BR.describeError(e);
        // Sin conexión: respondo de memoria si puedo
        const asked = d.kind === 'net' && J.parseNote(text), saved = asked && noteFromChat(asked, 'anecdote', reply);
        if (saved) return { ...saved, text: 'Sin conexión, pero apuntado queda.', mood: 'happy' };
        const sport = d.kind === 'net' && SPT.parse(text);
        if (sport?.minutes) return logSport(sport, reply);
        const night = d.kind === 'net' && SL.parse(text);
        if (night) return logSleep(night, reply);
        const rule = d.kind === 'net' ? CH.ruleReply(S, text) : null;
        if (rule) return { ...rule, err: 'Sin conexión con Claude: te respondo de memoria.' };
        return { text: d.text, mood: 'worried', err: String(e?.message || e).slice(0, 160) };
      }
    }, text);
    return;
  }
  const asked = J.parseNote(text);
  if (asked) {
    talk(async reply => { await wait(400); return { text: 'Apuntado en tu diario.', mood: 'happy', ...noteFromChat(asked, 'anecdote', reply) }; }, text);
    return;
  }
  const night = SL.parse(text);
  if (night) { talk(async reply => { await wait(400); return logSleep(night, reply); }, text); return; }
  const sport = SPT.parse(text);
  if (sport) {
    talk(async reply => { await wait(400); return sport.minutes ? logSport(sport, reply) : { text: `¿Cuánto duró? Dímelo todo junto, por ejemplo: «${sport.sport.toLowerCase()} 60 minutos».`, mood: 'happy' }; }, text);
    return;
  }
  const learned = M.learnFromMessage(S, text), kind = J.dayKind(text);
  talk(async reply => {
    const extra = kind && noteFromChat(text, kind, reply);
    const r = await answer();
    // Sin IA no sabe contestar, pero ya lo ha apuntado: que diga eso
    if (extra && r.fallback) Object.assign(r, { text: 'Tomo nota: queda en tu diario y lo tendré en cuenta.', fallback: false });
    return { ...r, ...extra };
    async function answer() {
    const rule = CH.ruleReply(S, text);
    if (rule) { await wait(400 + Math.min(800, rule.text.length * 3)); return { ...rule, learned }; }
    if (CH.llmState() === 'ready') {
      const hist = S.chat.filter(m => !m.pending).slice(-8);
      const show = partial => { const el = document.getElementById('msg-pending'); if (el) { el.innerHTML = `<span class="msg-text">${esc(partial)}</span>`; scrollChat(); } };
      const ask = async () => {
        const out = await CH.llmReply(S, hist, show);
        return { text: out || 'Se me ha cruzado un cable. Pregúntamelo de otra forma.', mood: CH.moodOf(out), learned };
      };
      try {
        return await ask();
      } catch (e) {
        // La IA se ha roto (p. ej. el móvil liberó la GPU): se recarga y se reintenta una vez
        console.error(e);
        CH.llmFailed(e);
        show('Un segundo, que me despejo…');
        try {
          if (await CH.loadLLM(S.settings.llm)) return await ask();
        } catch (e2) { console.error(e2); CH.llmFailed(e2); }
        return { text: 'Mi cerebro IA se ha desconectado. Pulsa «Reintentar» arriba para despertarlo; mientras, te respondo con lo que sé de memoria: pregúntame por tu entreno de hoy, tu objetivo, tu progreso o cómo se hace un ejercicio.', mood: 'worried', err: CH.llmInfo().err, learned };
      }
    }
    await wait(450);
    if (learned.length) return { text: pick(['Entendido.', 'Tomo nota.', 'Vale, me lo quedo.']) + ' Lo tendré en cuenta para tus próximas sesiones.', mood: 'happy', learned };
    return { ...CH.fallback(S, CH.llmState()), learned };
    }
  }, text);
}

// Respuestas a los botones de contexto (sabe en qué pantalla estás)
function ctxAnswer(k, label) {
  const ctx = screenCtx();
  const a = S.active;
  // Con Claude conectado, las preguntas de contexto las responde él con todos los datos delante
  if (k === 'ask' || (BR.enabled(S) && ['analysis', 'why', 'summary'].includes(k))) return sendChat(label.replace(/^\S*\p{Extended_Pictographic}\S*\s/u, ''));
  brunoReply(async () => {
    await wait(350);
    if ((ctx.kind === 'set' || ctx.kind === 'rest') && a) {
      const { b, st } = ctx;
      const blk = a.session.blocks[st.b];
      const u = blk.type === 'time' ? 5 : 2;
      if (k === 'how') return CH.howToReply({ ...b, id: b.exId });
      if (k === 'easy') {
        blk.targets = blk.targets.map((t, i) => (i >= st.s && blk.logs[i] == null ? t + u : t));
        ui.curKey = null; persist(); render();
        return { mood: 'proud', text: `¡Eso quería oír! Subo ${u}${blk.type === 'time' ? ' s' : ' repeticiones'} a las series que te quedan de ${b.name.toLowerCase()}. Apunta lo que hagas de verdad: si sigues sobrado, el checkpoint llega antes.` };
      }
      if (k === 'hard') {
        blk.targets = blk.targets.map((t, i) => (i >= st.s && blk.logs[i] == null ? Math.max(1, t - u) : t));
        if (a.phase === 'rest') a.restEnd += 30000;
        ui.curKey = null; persist(); render();
        return { mood: 'serious', text: `Vale, bajo ${u}${blk.type === 'time' ? ' s' : ' repeticiones'} en lo que queda${a.phase === 'rest' ? ' y te doy 30 s más de descanso' : ''}. Pero que cada repetición sea perfecta: hoy ganamos calidad. Y no es rendirse: es ser listo.` };
      }
      if (k === 'rest') { a.restEnd += 30000; persist(); return { mood: 'happy', text: 'Hecho: 30 segundos más. Respira hondo y sacude los brazos.' }; }
      if (k === 'push') {
        const why = M.fact(S, 'motivation', 'why')?.value;
        return { mood: 'angry', text: pick([`¡Venga, ${S.profile.name}! Esta serie es la que te separa de los que lo dejan.`, 'El cuerpo dice basta mucho antes que tú. Una más. Y otra.', '¡Aprieta glúteos, aprieta abdomen y a por ella!']) + (why ? ` Acuérdate: estás aquí para ${why.toLowerCase()}.` : '') };
      }
      if (k === 'pain') return { mood: 'worried', text: '¿Dónde te duele? Si es un dolor punzante, para ya.', quick: { type: 'z', id: 'zone', options: ['Muñeca', 'Hombro', 'Codo', 'Rodilla', 'Espalda'] } };
    }
    if (k === 'analysis' && ctx.res) {
      const r = ctx.res;
      const bad = r.issues.filter(i => i.level !== 'good');
      return bad.length
        ? { mood: 'thinking', text: `Nota: ${r.score}/100${r.repCount ? ` en ${r.repCount} repeticiones` : ''}. Lo más importante: ${bad[0].title.toLowerCase()}. ${bad[0].fix}${bad[1] ? ` Después: ${bad[1].title.toLowerCase()}. ${bad[1].fix}` : ''} Corrige una cosa cada vez.` }
        : { mood: 'proud', text: `Un ${r.score}/100. Técnica sólida en lo que puedo medir. Graba otra vez cuando subas de nivel.` };
    }
    if (k === 'why' && a) return { mood: 'thinking', text: a.session.notes.map(n => n.text).join(' ') };
    if (k === 'time' && a) { const mins = Math.round(a.session.blocks.reduce((t, b) => t + b.targets.length * ((b.type === 'time' ? Math.max(...b.targets) : Math.max(...b.targets) * 3) + b.rest), 0) / 60 + a.session.warmup.length * 0.8); return { mood: 'happy', text: `Unos ${mins} minutos con calentamiento. Si vas justo, dímelo en el check-in la próxima vez y te pongo superseries.` }; }
    if (k === 'summary' && ui.summary) { const r = ui.summary; return { mood: r.perfect ? 'proud' : 'happy', text: `${r.verdict} ${r.corrections.slice(0, 2).map(c => c.text).join(' ')}` }; }
    if (k === 'checkin') return { mood: 'thinking', text: 'Marca lo que sientes de verdad. Si estás cansado o has dormido mal, no te quito trabajo: cambio a tempo lento y técnica. Si te duele algo, márcalo y sustituyo los ejercicios que cargan esa zona. Mentirme solo te perjudica a ti.' };
    return CH.fallback(S, CH.llmState());
  }, label);
}

function quickAnswer(i, v) {
  const msg = S.chat?.[i];
  if (!msg?.quick || msg.answered) return;
  msg.answered = v;
  const q = msg.quick;
  brunoReply(async () => {
    await wait(350);
    if (q.type === 'q') return { mood: 'happy', text: M.answerQuestion(S, q.id, v) || 'Apuntado.', learned: [] };
    if (q.type === 'f') return { mood: v === 'Mejor' ? 'happy' : 'worried', text: M.answerFollowup(S, q.id, v) };
    if (q.type === 'z') {
      const z = { Muñeca: 'wrist', Hombro: 'shoulder', Codo: 'elbow', Rodilla: 'knee', Espalda: 'lower_back' }[v];
      M.observeCheckin(S, { pain: [z] });
      const ctx = screenCtx();
      const loads = ctx.b?.joints?.includes(z);
      return { mood: 'worried', text: `${loads ? `Este ejercicio carga ${M.ZONE_ART[z]}: sáltalo y seguimos con el resto.` : 'Este ejercicio no debería cargar mucho esa zona; si aun así duele, sáltalo.'} Lo apunto y en las próximas sesiones lo vigilaré. Si es dolor agudo, hinchazón o no mejora en unos días, fisioterapeuta.`, action: ctx.b ? { label: 'Saltar este ejercicio', a: 'bz-skip' } : null, learned: [`molestia de ${M.ZONE_NAMES[z]}`] };
    }
    return null;
  }, v);
}

function toggleMic() {
  if (!SR) return;
  if (ui.rec) { ui.rec.stop(); return; }
  const rec = new SR();
  rec.lang = 'es-ES';
  rec.interimResults = true;
  const marks = SP.pauses(); // las pausas al hablar se convierten en comas
  rec.onresult = e => {
    const txt = [...e.results].map(r => r[0].transcript).join('');
    marks.feed(txt, performance.now());
    const inp = document.getElementById('chat-in');
    if (inp) inp.value = marks.text(txt);
    if (e.results[e.results.length - 1].isFinal) { rec.stop(); if (inp) inp.value = ''; sendChat(marks.text(txt), { voice: true }); }
  };
  rec.onend = rec.onerror = () => { ui.rec = null; renderBruno(); };
  ui.rec = rec;
  T.hush();
  rec.start();
  renderBruno();
}

// La carga de la IA solo toca su tarjeta y el estado: repintar el chat entero en cada paso lo hacía parpadear
let llmWas = 'idle';
CH.onLLM(info => {
  const changed = info.state !== llmWas;
  llmWas = info.state;
  const bar = document.getElementById('llm-bar'), txt = document.getElementById('llm-text');
  if (info.state === 'loading' && bar) { bar.style.width = Math.round(info.progress * 100) + '%'; if (txt) txt.textContent = (info.text || '').slice(0, 110); }
  if (!changed) return;
  if (info.state === 'ready' && !S.settings.llmReady) { S.settings.llmReady = true; persist(); toast(`🧠 ${CH.coachName(S)} ya tiene su cerebro IA.`); }
  const slot = document.getElementById('llm-slot'), log = document.getElementById('chat-log'), status = document.getElementById('bz-status');
  if (status) status.textContent = chatStatus();
  if (slot) {
    const end = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    slot.innerHTML = llmCard();
    if (end) scrollChat();
  }
  if (location.hash.startsWith('#/profile')) rerender();
});

// Silbato global + panel (fuera de #app para que sobreviva a cualquier pantalla)
document.body.insertAdjacentHTML('beforeend', `
  <button id="bz-fab" class="hidden" data-a="bz-open" aria-label="Llamar a ${CH.coachName(S)}">📣<i></i></button>
  <div id="bz" class="bz"><div class="bz-backdrop" data-a="bz-close"></div><div class="bz-sheet" id="bz-sheet" role="dialog" aria-label="${CH.coachName(S)}"></div></div>`);

// ---------- MyGym ----------

const DIFF = { beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' };
const fmtAgo = iso => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : fmtDate(iso);
};
// Vistas que muestran datos sincronizados y no tienen campos a medio escribir
const onMygymPage = () => /^#\/(mygym|history|home|workout)/.test(location.hash) || !location.hash;

// Sube lo pendiente y baja lo nuevo. quiet: en segundo plano, sin mensajes.
async function mgSync({ quiet = false } = {}) {
  if (!mg.user || mg.syncing || !S.profile || !navigator.onLine) return;
  mg.syncing = true; mg.msg = null;
  if (!quiet) rerender();
  try {
    const r = await MG.sync(S, { coach: CO.coachName(S), onSaved: persist });
    if (r.down.length) {
      const fresh = C.checkAchievements(S);
      if (fresh.length) S.xp += fresh.length * 50;
      // El coach comenta lo último que hiciste en MyGym (solo si es de los últimos días)
      const last = r.down.filter(w => !w.coachSession && Date.now() - Date.parse(w.date) < 3 * 864e5).at(-1);
      if (r.linked.length) {
        const w = r.linked.at(-1);
        bzPush({ role: 'bruno', mood: 'happy', text: `¡Has hecho mi sesión «${w.templateName || w.title}» en MyGym! ¿Qué tal fue? Te lo pregunto en Hoy para ajustar tus niveles.` });
      } else if (last) {
        const zones = [...new Set(last.blocks.map(b => b.track).filter(Boolean))].map(t => TRACKS[t].name.toLowerCase());
        bzPush({ role: 'bruno', mood: last.effort >= 9 ? 'serious' : 'happy', text: `He visto que has hecho «${last.title}» en MyGym (${last.duration} min${zones.length ? `: ${zones.join(', ')}` : ''}). Lo tengo en cuenta: tu próxima sesión se ajusta a esa carga.` });
      }
    }
    if (!quiet && !r.error) mg.msg = `✓ ${r.up} ${r.up === 1 ? 'entreno subido' : 'entrenos subidos'} · ${r.down.length} ${r.down.length === 1 ? 'nuevo' : 'nuevos'} de MyGym`;
  } catch (e) {
    (S.mygym = S.mygym || {}).lastError = e.message;
    if (/Inicia sesión/.test(e.message)) mg.user = null; // la sesión caducó
  } finally {
    mg.syncing = false;
    persist();
    if (onMygymPage()) rerender();
  }
}

async function mgLoadList(scope) {
  mg.loading = scope; mg.listErr = null;
  try { mg.lists[scope] = await MG.listWorkouts(scope); } catch (e) { mg.listErr = e.message; }
  mg.loading = null;
  if (location.hash.startsWith('#/mygym')) rerender();
}

async function mgLoadWorkout(id) {
  mg.wLoading = id; mg.wErr = null;
  try { mg.w = await MG.fetchWorkout(id); } catch (e) { mg.wErr = e.message; }
  mg.wLoading = null;
  if (location.hash.startsWith('#/mygym-w')) rerender();
}

function vMygym() {
  const coach = esc(CO.coachName(S));
  const head = `<header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>🏋️ MyGym</h2></header>`;
  if (!mg.user) return page(`${head}
    <section class="card"><p>Conecta tu cuenta de MyGym y ${coach} podrá:</p>
      <ul class="plain small"><li>▶ Guiarte en las rutinas de MyGym: las tuyas y las de tu entrenador.</li>
      <li>📤 Publicar en MyGym las rutinas que te prepara.</li>
      <li>🔄 Tener el mismo historial en las dos apps.</li></ul></section>
    <section class="card">
      <label class="field">Email<input id="mg-email" type="email" autocomplete="username" inputmode="email"></label>
      <label class="field">Contraseña<input id="mg-pass" type="password" autocomplete="current-password"></label>
      ${mg.err ? `<p class="small warn-txt">${esc(mg.err)}</p>` : ''}
      <button class="btn primary big" data-a="mg-login" ${mg.busy ? 'disabled' : ''}>${mg.busy ? 'Entrando…' : 'Entrar con mi cuenta de MyGym'}</button>
      <p class="muted small">Usa el email y la contraseña de MyGym.</p>
    </section>`, 'home');

  const meta = S.mygym || {};
  const pend = MGM.pendingUploads(S).length;
  const scopes = [['mine', 'Mías'], ['following', 'De quien sigo'], ['public', 'Públicas']];
  const list = mg.lists[mg.scope];
  if (list === undefined && mg.loading !== mg.scope && !mg.listErr) setTimeout(() => mgLoadList(mg.scope));
  const empty = { mine: 'Aún no tienes rutinas en MyGym. Créalas allí o envía aquí la sesión que te prepara el coach.', following: 'No sigues a nadie en MyGym. Sigue a tu entrenador desde MyGym y sus rutinas aparecerán aquí.', public: 'No hay rutinas públicas.' }[mg.scope];
  return page(`${head}
    <section class="card">
      <div class="row between"><b>Conectado</b><button class="btn ghost small" data-a="mg-logout">Salir</button></div>
      <div class="muted small">${esc(mg.user.email)}</div>
      <p class="small muted">${meta.lastSync ? `Última sincronización: ${fmtAgo(meta.lastSync)}` : 'Aún sin sincronizar'}${pend ? ` · ${pend} ${pend === 1 ? 'entreno pendiente' : 'entrenos pendientes'} de subir` : ''}</p>
      ${meta.lastError ? `<p class="small warn-txt">⚠️ ${esc(meta.lastError)}</p>` : ''}
      ${mg.msg ? `<p class="small accent">${esc(mg.msg)}</p>` : ''}
      <button class="btn ghost small" data-a="mg-sync" ${mg.syncing ? 'disabled' : ''}>${mg.syncing ? 'Sincronizando…' : '🔄 Sincronizar ahora'}</button>
    </section>
    <section class="card row between"><div><b>Hacer mis sesiones en MyGym</b><div class="muted small">${esc(CO.coachName(S))} prepara la sesión del día y la abre en MyGym con sus ejercicios con vídeo.</div></div>
      <button class="btn ${S.settings.mygymFirst ? 'primary' : 'ghost'} small" data-a="mg-first">${S.settings.mygymFirst ? 'Sí' : 'No'}</button></section>
    <div class="chips">${scopes.map(([k, l]) => `<button class="${mg.scope === k ? 'on' : ''}" data-a="mg-scope" data-v="${k}">${l}</button>`).join('')}</div>
    ${mg.listErr ? `<p class="small warn-txt">${esc(mg.listErr)}</p><button class="btn ghost small" data-a="mg-scope" data-v="${mg.scope}">Reintentar</button>`
      : list === undefined ? '<p class="muted">Cargando rutinas…</p>'
      : !list.length ? `<p class="muted">${esc(empty)}</p>`
      : list.map(w => `<a class="list-item" href="#/mygym-w/${w.id}"><span>🏋️</span><div class="grow"><b>${esc(w.title)}</b><div class="muted small">${[
          w.user_id !== mg.user.id && (w.user?.name || w.user?.username) ? `de ${esc(w.user.name || w.user.username)}` : '',
          w.estimated_time ? `~${Math.max(1, Math.round(w.estimated_time / 60))} min` : '',
          DIFF[w.difficulty] || '',
        ].filter(Boolean).join(' · ')}</div></div><span class="chev">›</span></a>`).join('')}
  `, 'home');
}

const exLine = e => `${e.sets || 1} × ${e.type === 'time' ? `${e.duration || 30}s` : `${e.reps || 10}${e.type === 'emom' ? ' cada minuto' : ''}`}${e.rest ? ` · descanso ${e.rest}s` : ''}`;

function vMygymWorkout(id) {
  const head = `<header class="top"><button class="back" data-a="go" data-r="mygym">‹</button><h2>Rutina de MyGym</h2></header>`;
  if (mg.w?.id !== id) {
    if (mg.wLoading !== id && !mg.wErr) setTimeout(() => mgLoadWorkout(id));
    return page(`${head}${mg.wErr ? `<p class="small warn-txt">${esc(mg.wErr)}</p><button class="btn ghost" data-a="mg-retry" data-id="${esc(id)}">Reintentar</button>` : '<p class="muted">Cargando…</p>'}`);
  }
  const w = mg.w;
  const author = w.user_id !== mg.user?.id ? (w.user?.name || w.user?.username) : null;
  const n = w.sections.reduce((a, s) => a + s.exercises.length, 0);
  return page(`${head}
    <section class="card"><h2>${esc(w.title)}</h2>
      <div class="muted small">${[author ? `de ${esc(author)}` : '', `${n} ejercicios`, w.estimated_time ? `~${Math.max(1, Math.round(w.estimated_time / 60))} min` : '', DIFF[w.difficulty] || ''].filter(Boolean).join(' · ')}</div>
      ${w.description ? `<p class="small">${esc(w.description)}</p>` : ''}
    </section>
    ${w.sections.filter(s => s.exercises.length).map(s => `<section class="card"><div class="row between"><b>${esc(s.name || 'Sección')}</b>${s.type === 'linear' ? '<span class="tag">Circuito</span>' : ''}</div>
      <ul class="plain">${s.exercises.map(e => `<li>${esc(e.name)} <span class="muted small">· ${exLine(e)}</span></li>`).join('')}</ul></section>`).join('')}
    ${n ? `<button class="btn primary big" data-a="mg-start">▶ Hacerla con ${esc(CO.coachName(S))}</button>
      <p class="muted small center">Calentamos primero, registras cada serie y al terminar queda guardada aquí y en MyGym.</p>` : '<p class="muted">Esta rutina no tiene ejercicios.</p>'}
  `);
}

// Respuesta a «¿dónde quieres hacer esta sesión?»: se guarda la casilla y no se vuelve a preguntar
function mgAnswerAsk(el) {
  if (!el?.dataset?.ask) return;
  S.settings.mygymFirst = !!document.getElementById('mg-always')?.checked;
  S.settings.mygymAsked = true;
  persist();
}

// Sesión del coach enviada a MyGym: abrirla allí y, al volver, valorarla
function vMygymGo(id) {
  const p = S.mygym?.planned?.[id];
  if (!p) { go('home'); return ''; }
  const links = MG.workoutLinks(p.workoutId);
  const coach = esc(CO.coachName(S));
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>Sesión en MyGym</h2></header>
    <div class="hero small-hero"><div class="hero-icon">🏋️</div><h1>${esc(p.templateName || 'Tu sesión')}</h1>
      <p>${coach} ha montado tu rutina en MyGym con sus ejercicios: ${p.blocks.length} bloques más calentamiento y vuelta a la calma.</p></div>
    <a class="btn primary big" href="${esc(links.open)}" ${links.app ? '' : 'target="_blank" rel="noopener"'}>▶ Abrir en MyGym${links.app ? '' : ' (web)'}</a>
    ${links.app ? `<a class="btn ghost" href="${esc(links.web)}" target="_blank" rel="noopener">Abrir en la web</a>` : ''}
    <p class="muted small center">Cuando la termines en MyGym, vuelve: ${coach} la verá y te preguntará cómo fue para subirte de nivel.</p>
    <button class="btn ghost" data-a="mg-plan-drop" data-id="${esc(id)}">Ya no la voy a hacer</button>
  `);
}

// Vista previa de una rutina de MyGym ya preparada (p. ej. al volver atrás antes de empezar)
function vMygymPreview(s) {
  return page(`
    <header class="top"><button class="back" data-a="discard">‹</button><h2>${esc(s.title)}</h2></header>
    <section class="card">${s.notes.map(n => `<p class="note"><span>${n.icon}</span>${esc(n.text)}</p>`).join('')}</section>
    ${s.sections.map(sec => `<section><h3>${esc(sec.name || 'Sección')}${sec.order === 'linear' ? ' · circuito' : ''}</h3>${sec.blocks.map(i => blockCard(s.blocks[i], i)).join('')}</section>`).join('')}
    <button class="btn primary big" data-a="begin">Empezar</button>
    <button class="btn ghost" data-a="discard">Descartar</button>
  `);
}

// ---------- Seguimiento visual (fotos de progreso) ----------

const FRAME = 3 / 4; // visor vertical 3:4
const cam = { stream: null, facing: null, timer: null };
const fmtDay = d => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

function stopCamera() {
  if (cam.timer) { clearInterval(cam.timer); cam.timer = null; }
  cam.stream?.getTracks().forEach(t => t.stop());
  cam.stream = null; cam.facing = null;
}

async function attachCamera() {
  const ph = ui.ph;
  if (!document.getElementById('ph-video') || !ph) return;
  if (!navigator.mediaDevices?.getUserMedia) { ph.camErr = 'Este navegador no deja usar la cámara en directo.'; rerender(); return; }
  try {
    if (!cam.stream || cam.facing !== ph.facing) {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: ph.facing, width: { ideal: 1920 }, height: { ideal: 1440 } } });
      if (ui.ph !== ph || ph.step !== 'shot' || !location.hash.startsWith('#/photo-wizard')) { stream.getTracks().forEach(t => t.stop()); return; } // se fue mientras pedía permiso
      cam.stream = stream; cam.facing = ph.facing;
    }
    const live = document.getElementById('ph-video');
    if (live && live.srcObject !== cam.stream) { live.srcObject = cam.stream; live.play().catch(() => { /* autoplay */ }); }
  } catch (e) {
    ph.camErr = e?.name === 'NotAllowedError' ? 'No has dado permiso para usar la cámara.' : 'No se pudo abrir la cámara.';
    rerender();
  }
}

// Captura lo mismo que se ve en el visor (recorte 3:4, en espejo si es la cámara frontal)
function grabFrame(source, sw0, sh0, mirror) {
  let sx = 0, sy = 0, sw = sw0, sh = sh0;
  if (sw0 / sh0 > FRAME) { sw = sh0 * FRAME; sx = (sw0 - sw) / 2; } else { sh = sw0 / FRAME; sy = (sh0 - sh) / 2; }
  const scale = Math.min(1, 1600 / sh);
  const cv = document.createElement('canvas');
  cv.width = Math.round(sw * scale); cv.height = Math.round(sh * scale);
  const ctx = cv.getContext('2d');
  if (mirror) { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('No se pudo crear la foto'))), 'image/jpeg', 0.86));
}

function setPending(blob) {
  const ph = ui.ph;
  if (!ph) return;
  if (ph.pending) URL.revokeObjectURL(ph.pending.url);
  ph.pending = { blob, url: URL.createObjectURL(blob) };
  ph.step = 'review'; ph.showSil = false;
  stopCamera();
  rerender();
}

async function snapNow() {
  const v = document.getElementById('ph-video');
  if (!v || !v.videoWidth) { toast('📷 La cámara aún no está lista.'); return; }
  beep(1);
  try { setPending(await grabFrame(v, v.videoWidth, v.videoHeight, ui.ph.facing === 'user')); } catch (e) { toast(`⚠️ ${esc(e.message)}`); }
}

// Foto hecha con la cámara del sistema o elegida de la galería: se recorta y reduce igual
async function photoFromFile(file) {
  try {
    const bmp = await createImageBitmap(file);
    setPending(await grabFrame(bmp, bmp.width, bmp.height, false));
  } catch { toast('⚠️ No se pudo leer esa imagen.'); }
}

function startCountdown() {
  const ph = ui.ph;
  if (cam.timer) return;
  let left = ph.timer ?? PH.POSES[ph.queue[ph.i]].timer;
  if (!left) { snapNow(); return; }
  T.say(`Colócate. Foto en ${left} segundos.`, voiceOn());
  const el = document.getElementById('ph-count');
  const btn = document.getElementById('ph-shoot');
  if (btn) { btn.textContent = '✋ Cancelar'; btn.dataset.a = 'ph-cancel'; }
  const show = () => { if (el) { el.textContent = left; el.classList.remove('hidden'); } };
  show();
  cam.timer = setInterval(() => {
    left--;
    if (left <= 0) { clearInterval(cam.timer); cam.timer = null; snapNow(); return; }
    show();
    if (left <= 3) { beep(1); T.say(String(left), voiceOn()); }
  }, 1000);
}

async function savePhotoSession() {
  const ph = ui.ph;
  ph.saving = true; ph.saveErr = null; rerender();
  const id = C.uid();
  const date = new Date().toISOString();
  const shots = [];
  try {
    for (const pose of ph.queue) {
      const blob = ph.shots[pose];
      if (!blob) continue;
      const key = `${id}-${pose}`;
      await PDB.putPhoto(key, blob);
      shots.push({ pose, key });
    }
  } catch (e) {
    PDB.deletePhotos(shots.map(x => x.key)).catch(() => { /* nada que limpiar */ });
    ph.saving = false; ph.saveErr = e?.message || String(e); rerender(); return;
  }
  const prev = (S.photos || []).slice(-1)[0];
  S.photos = [...(S.photos || []), { id, date, mode: ph.mode, shots, weight: PH.weightNear(S, date) }];
  delete S.settings.photoSnooze;
  const fresh = C.checkAchievements(S);
  S.xp += 40 + fresh.length * 50;
  const name = S.profile.name;
  bzPush({ role: 'bruno', mood: 'proud', text: prev
    ? `Fotos guardadas, ${name}. Compáralas con las del ${fmtDay(prev.date)}: los cambios de verdad se ven así, no en el espejo de cada día.`
    : `Fotos de inicio guardadas, ${name}. Dentro de ${Math.round(PH.photoDue(S).every / 7)} semanas te pido las siguientes y comparamos.` });
  persist();
  if (ph.pending) URL.revokeObjectURL(ph.pending.url);
  Object.assign(ph, { saved: id, step: 'done', saving: false, shots: {}, pending: null });
  navigator.storage?.persist?.();
  T.say(prev ? 'Seguimiento guardado. Vamos a comparar.' : 'Fotos de inicio guardadas.', voiceOn());
  rerender();
  setTimeout(confetti, 200);
  announce(fresh);
}

function phCompare(pose, a, b) {
  const sa = PH.shotOf(a, pose), sb = PH.shotOf(b, pose);
  if (!sa || !sb) return '';
  const days = Math.round((Date.parse(b.date) - Date.parse(a.date)) / 864e5);
  const dw = a.weight && b.weight ? +(b.weight - a.weight).toFixed(1) : null;
  return `<div class="ph-cmp" style="--x:50%">
      <img data-photo="${sb.key}" alt="Ahora">
      <div class="ph-cmp-top"><img data-photo="${sa.key}" alt="Antes"></div>
      <i class="ph-cmp-bar"></i>
      <span class="ph-tag l">${fmtDay(a.date)}${a.weight ? ` · ${a.weight} kg` : ''}</span>
      <span class="ph-tag r">${fmtDay(b.date)}${b.weight ? ` · ${b.weight} kg` : ''}</span>
      <input type="range" min="0" max="100" value="50" data-ph-slide aria-label="Deslizar entre antes y después">
    </div>
    <p class="muted small center">Desliza para comparar · ${days} días${dw != null ? ` · ${dw > 0 ? '+' : ''}${dw} kg` : ''}</p>`;
}

function vPhotos() {
  const list = S.photos || [];
  const due = PH.photoDue(S);
  const poses = PH.comparablePoses(S);
  const cmp = ui.phCmp || (ui.phCmp = {});
  if (!poses.includes(cmp.pose)) cmp.pose = poses[0];
  const withPose = cmp.pose ? list.filter(s => PH.shotOf(s, cmp.pose)) : [];
  const a = withPose.find(s => s.id === cmp.a) || withPose[0];
  const b = withPose.find(s => s.id === cmp.b) || withPose[withPose.length - 1];
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>📸 Seguimiento visual</h2></header>
    <p class="muted">Fotos guiadas, siempre iguales, para ver cómo cambia tu cuerpo de verdad. <b>Se guardan solo en este móvil.</b></p>
    <button class="btn primary big" data-a="ph-start">📸 Realizar seguimiento</button>
    <p class="muted small center">${list.length ? (due.due ? '¡Toca ya!' : `Próximo seguimiento en ${due.days} ${due.days === 1 ? 'día' : 'días'}`) : 'Empieza con tus fotos de inicio'}</p>
    ${poses.length ? `<section class="card">
      <b>Antes y después</b>
      <div class="chips">${poses.map(p => `<button class="${cmp.pose === p ? 'on' : ''}" data-a="ph-cmp" data-v="${p}">${PH.POSES[p].icon} ${PH.POSES[p].name}</button>`).join('')}</div>
      ${withPose.length > 2 ? `<div class="row ph-pick">
        <select data-ph-cmp="a">${withPose.map(s => `<option value="${s.id}" ${s.id === a.id ? 'selected' : ''}>${fmtDay(s.date)}</option>`).join('')}</select>
        <span>→</span>
        <select data-ph-cmp="b">${withPose.map(s => `<option value="${s.id}" ${s.id === b.id ? 'selected' : ''}>${fmtDay(s.date)}</option>`).join('')}</select></div>` : ''}
      ${phCompare(cmp.pose, a, b)}
    </section>` : list.length ? '<section class="card"><b>Antes y después</b><p class="muted small">En tu próximo seguimiento podrás comparar las fotos deslizando.</p></section>' : ''}
    <section class="card">
      <b>⏰ ¿Cada cuánto te lo recuerdo?</b>
      <div class="seg">${PH.PHOTO_EVERY_OPTIONS.map(([v, l]) => `<button class="${due.every === v ? 'on' : ''}" data-a="ph-every" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="muted small">${esc(CO.coachName(S))} te lo pedirá en la pantalla de inicio. Cada 4 semanas es lo ideal: con menos tiempo apenas se notan los cambios.</p>
    </section>
    ${list.length ? `<h3>Tus seguimientos</h3>${[...list].reverse().map(s => `<section class="card">
      <div class="row between"><b>${fmtDay(s.date)}</b><span class="muted small">${s.mode === 'parts' ? 'Por partes' : 'Cuerpo entero'}${s.weight ? ` · ${s.weight} kg` : ''}</span></div>
      <div class="ph-grid">${s.shots.map(x => `<button class="ph-thumb" data-a="ph-big" data-k="${x.key}"><img data-photo="${x.key}" alt="${esc(PH.POSES[x.pose]?.name)}"><span>${esc(PH.POSES[x.pose]?.name || x.pose)}</span></button>`).join('')}</div>
      <button class="btn ghost small" data-a="ph-del" data-id="${s.id}">${ui.confirm === 'ph-' + s.id ? '¿Seguro? Toca otra vez' : 'Borrar'}</button>
    </section>`).join('')}` : `<section class="card"><b>Cómo funciona</b>${PH.TIPS.map(([i, t]) => `<p class="small">${i} ${esc(t)}</p>`).join('')}</section>`}
    ${ui.phBig ? `<div class="ph-light" data-a="ph-big"><img data-photo="${ui.phBig}" alt=""><span class="small">Toca para cerrar</span></div>` : ''}
  `);
}

function vPhotoWizard() {
  if (!ui.ph) { startPhotoWizard(); return ''; }
  const ph = ui.ph;
  const coachN = esc(CO.coachName(S));
  const exitBtn = '<button class="back" data-a="ph-exit">‹</button>';

  if (ph.step === 'intro') {
    const first = !(S.photos || []).length;
    return page(`
      <header class="top">${exitBtn}<h2>📸 Seguimiento visual</h2></header>
      <section class="coach neutral"><div class="coach-head">${mascot('happy', { size: 44, coach: CO.coachId(S) })}<b>${coachN}</b></div>
        <p>${first ? 'Vamos con tus fotos de inicio. En cada una te digo cómo ponerte y te marco la silueta para que siempre salgan igual.' : 'Mismo sitio, misma luz y misma postura que la última vez. Te enseño la foto anterior para que la clavemos.'}</p></section>
      <b>¿Qué quieres fotografiar?</b>
      <div class="seg">${[['full', '🧍 Cuerpo entero'], ['parts', '💪 Por partes']].map(([v, l]) => `<button class="${ph.mode === v ? 'on' : ''}" data-a="ph-set" data-k="mode" data-v="${v}">${l}</button>`).join('')}</div>
      ${ph.mode === 'full'
        ? `<p class="muted small">3 fotos: ${PH.FULL_POSES.map(p => `${PH.POSES[p].icon} ${PH.POSES[p].name}`).join(' · ')}</p>`
        : `<div class="chips">${PH.PART_POSES.map(p => `<button class="${ph.parts.includes(p) ? 'on' : ''}" data-a="ph-part" data-v="${p}">${PH.POSES[p].icon} ${PH.POSES[p].name}</button>`).join('')}</div>`}
      <section class="card"><b>Antes de empezar</b>${PH.TIPS.map(([i, t]) => `<p class="small">${i} ${esc(t)}</p>`).join('')}</section>
      <b>Cámara</b>
      <div class="seg">${[['user', '🤳 Frontal (te ves)'], ['environment', '📷 Trasera']].map(([v, l]) => `<button class="${ph.facing === v ? 'on' : ''}" data-a="ph-set" data-k="facing" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="muted small">Con la frontal te ves en la pantalla y puedes encajarte en la silueta. La trasera saca mejor foto, pero necesitas que alguien te ayude.</p>
      <button class="btn primary big" data-a="ph-begin" ${ph.mode === 'parts' && !ph.parts.length ? 'disabled' : ''}>Empezar</button>
    `);
  }

  if (ph.step === 'done') {
    const list = S.photos || [];
    const s = list.find(x => x.id === ph.saved);
    const prev = s ? list.slice(0, list.indexOf(s)).reverse().find(o => s.shots.some(x => PH.shotOf(o, x.pose))) : null;
    const pose = prev && s.shots.find(x => PH.shotOf(prev, x.pose))?.pose;
    return page(`
      <header class="top"><h2>✅ Seguimiento guardado</h2></header>
      ${s ? `<div class="ph-grid">${s.shots.map(x => `<div class="ph-thumb"><img data-photo="${x.key}" alt=""><span>${esc(PH.POSES[x.pose].name)}</span></div>`).join('')}</div>` : ''}
      ${pose ? `<h3>${PH.POSES[pose].icon} ${PH.POSES[pose].name}: antes y ahora</h3>${phCompare(pose, prev, s)}` : `<p class="muted">Las próximas fotos te las pido dentro de ${Math.round(PH.photoDue(S).every / 7)} semanas, y entonces comparamos.</p>`}
      <button class="btn primary big" data-a="ph-finish" data-r="photos">Ver mi seguimiento</button>
      <button class="btn ghost big" data-a="ph-finish" data-r="home">Volver al inicio</button>
    `);
  }

  const poseId = ph.queue[ph.i];
  const pose = PH.POSES[poseId];
  const ghost = PH.lastShot(S, poseId);
  const guide = ghost && ph.guide === 'ghost' ? 'ghost' : 'sil';
  const progress = `<div class="ph-steps">${ph.queue.map((p, i) => `<i class="${i < ph.i ? 'done' : i === ph.i ? 'now' : ''}"></i>`).join('')}</div>`;
  const head = `<header class="top">${exitBtn}<div><div class="muted small">Foto ${ph.i + 1} de ${ph.queue.length}</div><h2>${pose.icon} ${esc(pose.name)}</h2></div></header>${progress}`;

  if (ph.step === 'review') {
    return page(`${head}
      <div class="ph-frame">
        <img src="${ph.pending.url}" alt="Tu foto">
        ${ph.showSil ? PH.silhouetteSVG(poseId, { frame: FRAME }) : ''}
      </div>
      <div class="row center"><button class="btn ghost small" data-a="ph-set" data-k="showSil" data-v="${ph.showSil ? '' : '1'}">${ph.showSil ? 'Ocultar silueta' : 'Comprobar con la silueta'}</button></div>
      <p class="muted small center">¿Sale entero lo que toca, con buena luz y sin moverte?</p>
      ${ph.saveErr ? `<p class="warn-txt">No se pudo guardar: ${esc(ph.saveErr)}</p>` : ''}
      <div class="row ph-actions">
        <button class="btn ghost grow" data-a="ph-retake" ${ph.saving ? 'disabled' : ''}>↺ Repetir</button>
        <button class="btn primary grow" data-a="ph-accept" ${ph.saving ? 'disabled' : ''}>${ph.saving ? 'Guardando…' : ph.i + 1 < ph.queue.length ? '✓ Siguiente' : '✓ Guardar'}</button>
      </div>
    `);
  }

  // Disparo: cámara en directo con la silueta (o la foto anterior) encima
  const timer = ph.timer ?? pose.timer;
  return page(`${head}
    <ol class="ph-how">${pose.steps.map(t => `<li class="small">${esc(t)}</li>`).join('')}</ol>
    ${ph.camErr ? `<section class="card warn"><b>📷 ${esc(ph.camErr)}</b><p class="small">Puedes hacer la foto con la cámara del móvil siguiendo esta silueta:</p>
        <div class="ph-frame small-frame">${PH.silhouetteSVG(poseId, { frame: FRAME })}</div>
        <div class="row"><label class="btn primary grow">📸 Hacer foto<input type="file" accept="image/*" capture="${ph.facing}" data-ph-file hidden></label>
        <label class="btn ghost grow">🖼️ Galería<input type="file" accept="image/*" data-ph-file hidden></label></div>
        <button class="btn ghost small" data-a="ph-cam-retry">Reintentar con la cámara</button></section>`
      : `<div class="ph-frame">
        <video id="ph-video" class="${ph.facing === 'user' ? 'mirror' : ''}" playsinline muted autoplay></video>
        ${guide === 'ghost' ? `<img class="ph-ghost" data-photo="${ghost.key}" alt="">` : PH.silhouetteSVG(poseId, { frame: FRAME })}
        <div id="ph-count" class="ph-count hidden"></div>
        <button class="ph-flip" data-a="ph-flip" aria-label="Cambiar de cámara">🔄</button>
      </div>
      ${ghost ? `<div class="seg">${[['sil', '👤 Silueta'], ['ghost', '🖼️ Foto anterior']].map(([v, l]) => `<button class="${guide === v ? 'on' : ''}" data-a="ph-set" data-k="guide" data-v="${v}">${l}</button>`).join('')}</div>` : ''}
      <div class="row ph-timer"><span class="small muted">Temporizador</span>${[0, 3, 5, 10].map(s => `<button class="${timer === s ? 'on' : ''}" data-a="ph-timer" data-v="${s}">${s ? `${s} s` : 'No'}</button>`).join('')}</div>
      <button class="btn primary big" id="ph-shoot" data-a="ph-shoot">📸 ${timer ? `Disparar en ${timer} s` : 'Disparar'}</button>
      <p class="muted small center">${guide === 'ghost' ? 'Colócate encima de tu foto anterior: misma distancia y misma postura.' : 'Encájate en la silueta: cabeza y pies dentro del contorno.'} ${timer ? `${coachN} cuenta en voz alta.` : ''}</p>`}
  `);
}

// Abre el asistente (desde «Realizar seguimiento» o el aviso del coach)
function startPhotoWizard() {
  stopCamera();
  const last = (S.photos || []).slice(-1)[0];
  ui.ph = {
    step: 'intro', mode: last?.mode || 'full', parts: last?.mode === 'parts' ? last.shots.map(x => x.pose) : ['arms', 'abs'],
    facing: 'user', guide: last ? 'ghost' : 'sil', shots: {}, i: 0, queue: [],
  };
  go('photo-wizard');
}

// Inicio: el coach lo pide cuando toca; si no, un acceso discreto

// ---------- Router ----------

const VIEWS = {
  photos: vPhotos, 'photo-wizard': vPhotoWizard,
  mygym: vMygym, 'mygym-w': vMygymWorkout, 'mygym-go': vMygymGo,
  home: vHome, checkin: vCheckin, preview: vPreview, run: vRun, summary: vSummary, program: vProgram, progress: vProgram, ex: vExercise, history: vHistory,
  workout: vWorkout, medals: vMedals, profile: vProfile, test: vTest, 'test-result': vTestResult, mobility: vMobility,
  journal: () => `${JV.shell}${nav('journal')}`,
  routine: vRoutine, tech: vTech, analyze: vAnalyze, report: vReport,
  chat: () => { setTimeout(() => { history.replaceState(null, '', '#/home'); render(); openBruno(); }); return ''; },
};

function render() {
  const [name, arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  let html;
  if (!S.profile) html = vOnboarding();
  else if (S.active?.started && name !== 'run' && name !== 'home' && !['program', 'progress', 'ex', 'journal', 'history', 'medals', 'profile', 'workout', 'tech', 'analyze', 'report', 'chat'].includes(name)) { go('run'); return; }
  else html = (VIEWS[name] || vHome)(arg);
  SV.closeEditor();
  JV.leave(); // guarda lo que se estuviera escribiendo en el diario
  if (html) { $app.innerHTML = html; animateFigures($app); $app.querySelectorAll('.rungs').forEach(r => { const n = r.querySelector('.rung.now'); if (n) r.scrollLeft = Math.max(0, n.offsetLeft - r.offsetLeft - 120); }); }
  if (name === 'summary' && ui.summary && !ui.summary.celebrated) {
    ui.summary.celebrated = true;
    const su = ui.summary.stageUps || [];
    if (su.length || ui.summary.levelUps.length || ui.summary.prs?.length || ui.summary.rankUp || ui.summary.perfect) setTimeout(confetti, 250);
    if (su.length) {
      const si = PG.stageInfo(S);
      const next = si.finished ? 'Has terminado el programa entero.' : `Ahora empieza la etapa ${si.index + 1}: ${si.stage.name}.`;
      bzPush({ role: 'bruno', mood: 'proud', text: `¡Etapa ${su.map(x => x.name).join(' y ')} completada, ${S.profile.name}! ${next} Esto es progreso de verdad.` });
      persist();
      T.say(`¡Etapa completada! ${su.map(x => x.name).join(' y ')}. ${next}`, voiceOn());
    } else if (ui.summary.levelUps.length) {
      T.say(`Entreno terminado. Has desbloqueado ${ui.summary.levelUps.map(l => l.to).join(' y ')}.`, voiceOn());
    } else T.say(`Entreno terminado. ${ui.summary.verdict}`, voiceOn());
  }
  if (name !== 'run' && name !== 'routine') keepAwake(false);
  if (name === 'analyze') setupOverlay();
  if (name === 'photo-wizard' && ui.ph?.step === 'shot' && !ui.ph.camErr) attachCamera(); else stopCamera();
  const jn = document.getElementById('jn');
  if (jn) JV.mount(jn, arg, { state: () => S, persist, toast, editSport: editAct, editSleep, mascot: size => mascot('happy', { size, coach: CO.coachId(S), name: CO.coachName(S) }) });
  PDB.hydrate($app);
  updateFab();
  const use = document.getElementById('jn-usage');
  if (use) MD.usage(S).then(u => {
    const mb = n => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace('.', ',')} MB`;
    use.textContent = u.photos + u.videos ? `${u.photos} ${u.photos === 1 ? 'foto' : 'fotos'} (${mb(u.photoBytes)}) y ${u.videos} ${u.videos === 1 ? 'vídeo' : 'vídeos'} (${mb(u.videoBytes)}) guardados en este móvil.` : 'Aún no hay fotos ni vídeos en tu diario.';
  }).catch(() => { use.textContent = ''; });
  if (name === 'tech') document.getElementById('tech-other')?.addEventListener('change', e => { if (e.target.value) go('analyze/' + e.target.value); });
  window.scrollTo(0, 0);
}

// Re-render sin saltar arriba (para selecciones dentro de la misma vista)
function rerender() {
  if (document.getElementById('jn') && location.hash.startsWith('#/journal')) { JV.refresh(); return; }
  const y = window.scrollY;
  document.body.classList.add('no-anim');
  render();
  requestAnimationFrame(() => document.body.classList.remove('no-anim'));
  window.scrollTo(0, y);
}

// ---------- Acciones ----------

const actions = {
  go: el => go(el.dataset.r),
  // Vuelve al diario si se abrió desde allí; si no, a su sitio de siempre
  back: el => go(/^journal/.test(ui.from || '') ? ui.from : el.dataset.r),
  set: el => {
    const { g, k } = el.dataset;
    const v = isNaN(+el.dataset.v) ? el.dataset.v : +el.dataset.v;
    if (g === 'ck') {
      if (k.startsWith('soreness.')) ui.ck.soreness[k.split('.')[1]] = v; else ui.ck[k] = v;
      const w = document.getElementById('ck-weight'); if (w) ui.ck.weight = w.value;
    } else if (g === 'ob') ui.ob.d[k] = v;
    else if (g === 'prof') { S.profile[k] = v; persist(); }
    rerender();
  },
  'coach-pick': el => {
    const id = el.dataset.c;
    if (!CO.COACHES[id]) return;
    if (el.dataset.g === 'ob') { ui.ob.d.coach = id; rerender(); return; }
    if (CO.coachId(S) === id) return;
    S.settings.coach = id;
    const c = CO.COACHES[id];
    bzPush({ role: 'bruno', mood: 'proud', text: `¡Hola, ${S.profile.name}! ${c.intro} A partir de ahora te entreno yo.` });
    persist(); applyVoice(); updateFab();
    if (S.settings.neural) NV.warmUp(c.voice.neural?.model);
    toast(`${c.emoji} Ahora te entrena ${c.name}.`);
    rerender();
  },
  pain: el => {
    const z = el.dataset.v;
    const w = document.getElementById('ck-weight'); if (w) ui.ck.weight = w.value;
    ui.ck.pain = ui.ck.pain.includes(z) ? ui.ck.pain.filter(x => x !== z) : [...ui.ck.pain, z];
    rerender();
  },
  'start-checkin': () => { ui.ck = null; go('checkin'); },
  gen: () => {
    const w = parseFloat(document.getElementById('ck-weight')?.value);
    const ck = { ...ui.ck, weight: w > 0 ? w : null };
    M.observeCheckin(S, ck);
    S.active = { session: M.applyMemory(S, C.buildSession(S, ck)), started: false, step: 0, phase: 'warmup' };
    persist();
    go('preview');
  },
  discard: () => { S.active = null; persist(); go('home'); },
  'run-stop-ask': () => { ui.confirm = 'run-stop'; rerender(); },
  'dlg-close': () => { ui.confirm = null; rerender(); },
  'progress-reset-ask': () => { ui.confirm = 'progress-reset'; rerender(); },
  // Pone a 0 ejercicios, niveles, rutinas y evaluaciones; conserva perfil, ajustes, peso corporal y MyGym
  'progress-reset': () => {
    ui.confirm = null;
    const d = defaultState();
    const wasProgram = !!S.program?.active;
    for (const k of ['levels', 'progress', 'struggle', 'levelUps', 'workouts', 'tests', 'analyses', 'xp', 'achievements', 'active', 'lastTemplate', 'program', 'photos', 'routines', 'activities']) S[k] = d[k];
    S.challenges = CL.restart(S);
    PDB.forgetURLs(); PDB.clearTracking().catch(() => { /* sin fotos */ }); // las del seguimiento visual; las del diario se quedan
    if (wasProgram) PG.startProgram(S); // el programa vuelve a empezar desde la etapa 1
    if (S.mygym) { S.mygym.planned = {}; S.mygym.resetAt = new Date().toISOString(); } // no volver a traer entrenos de antes
    persist();
    toast('Progreso reiniciado. Todo a 0.');
    go('home');
  },
  // Detiene el entreno en curso: misma sesión, sin progreso, lista para empezar de nuevo (aquí o en MyGym)
  'run-stop': () => {
    ui.confirm = null;
    if (!S.active) return go('home');
    S.active = { session: S.active.session, started: false, step: 0, phase: 'warmup' };
    persist();
    go('preview');
  },
  'mg-login': async el => {
    const email = document.getElementById('mg-email')?.value || '';
    const pass = document.getElementById('mg-pass')?.value || '';
    if (!email || !pass) { mg.err = 'Escribe tu email y tu contraseña de MyGym.'; rerender(); return; }
    mg.busy = true; mg.err = null;
    el.disabled = true; el.textContent = 'Entrando…'; // sin repintar, para no borrar lo escrito
    try {
      mg.user = await MG.signIn(email, pass);
      mg.lists = {};
      mgSync();
    } catch (e) { mg.err = e.message; }
    mg.busy = false;
    rerender();
  },
  'mg-logout': async () => {
    try { await MG.signOut(); } catch { /* sin red: se olvida la sesión local igualmente */ }
    try { localStorage.removeItem('cc-mygym-auth'); } catch { /* nada */ }
    Object.assign(mg, { user: null, lists: {}, w: null, msg: null, err: null });
    rerender();
  },
  'mg-sync': () => mgSync(),
  'mg-scope': el => {
    const v = el.dataset.v;
    if (mg.scope === v) delete mg.lists[v]; // tocar la pestaña activa (o Reintentar) recarga
    mg.scope = v; mg.listErr = null;
    rerender();
  },
  'mg-retry': () => { mg.wErr = null; rerender(); },
  'mg-start': () => {
    if (!mg.w) return;
    const mgs = MGM.workoutToSession(mg.w);
    S.active = { session: { ...mgs, ...C.guidedParts(S, mgs.blocks) }, started: false, step: 0, phase: 'warmup' };
    persist();
    actions.begin();
  },
  // Crea en MyGym la sesión de hoy (con sus ejercicios) y abre la app/web para hacerla allí
  'mg-go': async el => {
    const s = S.active?.session;
    if (!s || mg.busy) return;
    mgAnswerAsk(el);
    mg.busy = true; mg.err = null; rerender();
    try {
      const workoutId = await MG.publishSession(s, CO.coachName(S));
      S.mygym = S.mygym || {};
      S.mygym.planned = { ...(S.mygym.planned || {}), [s.id]: MGM.planEntry(s, workoutId) };
      S.active = null;
      persist();
      mg.busy = false;
      go('mygym-go/' + s.id);
      const links = MG.workoutLinks(workoutId);
      if (links.app) location.assign(links.open); // Android: abre la app MyGym (o su web) sin cerrar esta
    } catch (e) { mg.err = e.message; mg.busy = false; rerender(); }
  },
  'mg-first': () => { S.settings.mygymFirst = !S.settings.mygymFirst; S.settings.mygymAsked = true; persist(); rerender(); },
  'mg-plan-drop': el => { delete S.mygym?.planned?.[el.dataset.id]; persist(); go('home'); },
  'mg-feedback': el => {
    const w = S.workouts.find(x => x.id === el.dataset.id);
    const r = w && C.applyExternalFeedback(S, w, el.dataset.v);
    if (!r) return;
    const fresh = C.checkAchievements(S);
    if (fresh.length) S.xp += fresh.length * 50;
    persist();
    const ups = r.levelUps.map(l => l.to);
    bzPush({ role: 'bruno', mood: ups.length ? 'proud' : el.dataset.v === 'hard' ? 'serious' : 'happy', text: ups.length
      ? `¡Checkpoint superado en MyGym! Desbloqueas ${ups.join(' y ')}.`
      : el.dataset.v === 'all' ? 'Apuntado: objetivos cumplidos. Repite así y subes de nivel.'
      : el.dataset.v === 'most' ? 'Apuntado. Casi: la próxima, todas las series completas.'
      : 'Apuntado. Si se repite, bajo un peldaño para que progreses con buena técnica.' });
    if (ups.length || r.stageUps?.length) setTimeout(confetti, 150);
    rerender();
  },
  begin: el => {
    mgAnswerAsk(el);
    T.say(SP.line('start'), voiceOn());
    Object.assign(S.active, { started: true, startedAt: new Date().toISOString(), step: 0, phase: 'warmup', warm: {} });
    persist();
    go('run');
  },
  resume: () => go('run'),
  pause: () => { persist(); go('home'); },
  routine: el => {
    ui.routine = newRoutine(el.dataset.k === 'cooldown' ? RT.partFor(S, 'cooldown') || ui.summary?.cooldown || COOLDOWN : MOBILITY, el.dataset.k);
    go('routine');
  },
  'r-start': () => {
    const R = activeRoutine();
    const it = R.items[R.idx];
    const now = Date.now();
    R.prepEnd = now + (R.remain != null ? 0 : 3000);
    R.endAt = R.prepEnd + (R.remain ?? it.secs) * 1000;
    R.remain = null;
    R.startBeeped = R.prepEnd <= now;
    persist(); rerender();
  },
  'r-pause': () => {
    const R = activeRoutine();
    const now = Date.now();
    R.remain = now < R.prepEnd ? null : Math.max(1, Math.ceil((R.endAt - now) / 1000));
    R.endAt = R.prepEnd = null;
    persist(); rerender();
  },
  'r-next': () => routineAdvance(activeRoutine()),
  'r-prev': () => {
    const R = activeRoutine();
    R.idx = Math.max(0, R.idx - 1); R.set = 1; R.side = 1; R.endAt = R.prepEnd = R.remain = null;
    persist(); rerender();
  },
  'r-exit': () => { ui.routine = null; go('home'); },
  'an-run': () => runAnalysis(),
  'an-again': el => { if (ui.an?.videoUrl) URL.revokeObjectURL(ui.an.videoUrl); ui.an = null; go('analyze/' + el.dataset.id); },
  'routine-del': el => changePlan(() => RT.clearRoutine(S, el.dataset.date ? { date: el.dataset.date } : { weekday: +el.dataset.day })),
  'bz-open': () => openBruno(),
  'bz-ask': el => askBruno(el.dataset.v),
  'bz-draft': el => askBruno(el.dataset.v, true),
  'tech-f': el => { ui.techEx = el.dataset.v || null; rerender(); },
  'day-open': el => { ui.day = el.dataset.k; rerender(); document.querySelector('.day-sheet [data-a="day-close"]')?.focus({ preventScroll: true }); },
  'day-close': () => { ui.day = null; rerender(); },
  // Cambiar de pestaña no llena el botón «atrás» de pasos intermedios
  'prof-tab': el => {
    ui.profTab = el.dataset.v;
    ui.chForm = null;
    ui.confirm = null;
    history.replaceState(null, '', `#/profile/${ui.profTab}`);
    rerender();
    window.scrollTo(0, 0);
    document.getElementById(`tab-${ui.profTab}`)?.focus({ preventScroll: true });
  },
  'ch-free': () => { ui.chFree = true; rerender(); document.getElementById('ch-n')?.focus(); },
  'ch-open': el => { ui.chOpen = el.dataset.id; ui.chFree = false; rerender(); document.querySelector('.ch-sheet [data-a="ch-close"]')?.focus({ preventScroll: true }); },
  'ch-close': () => { const id = ui.chOpen; ui.chOpen = null; rerender(); [...document.querySelectorAll('[data-a="ch-open"]')].find(x => x.dataset.id === id)?.focus({ preventScroll: true }); },
  'ch-quick': el => addReps(el.dataset.id, +el.dataset.n, { undo: true }),
  'ch-add': el => addReps(el.dataset.id, +el.dataset.n, { k: el.dataset.k }),
  'ch-del-add': el => {
    const { id, k, i } = el.dataset;
    const before = RT.planSnapshot(S), was = CL.day(CL.find(S, id), k);
    const r = CL.removeAdd(S, id, +i, k);
    persist(); rerender();
    animateScene(was, r.now);
    ui.undo = { before, after: RT.planSnapshot(S), t: null };
    document.querySelectorAll('.toast').forEach(x => x.remove());
    toast(`<div class="grow">−${num(was.adds[+i])} ${esc(r.c.name.toLowerCase())}</div><button class="btn ghost small" data-a="plan-undo">Deshacer</button>`);
  },
  // Del inicio (o de un día de la semana) a la ficha del reto, en el día que se estaba mirando
  'ch-see': el => {
    const k = el.dataset.k;
    Object.assign(ui, { chOpen: null, day: null, chForm: null, confirm: null, chFix: false, chSel: el.dataset.id, chDay: k && k !== C.dayKey() ? k : null, chMonth: k ? k.slice(0, 7) : null });
    go('profile/challenges');
  },
  'ch-sel': el => { Object.assign(ui, { chSel: el.dataset.id, chDay: null, chMonth: null, chFix: false }); rerender(); },
  'ch-day': el => { const k = el.dataset.k; ui.chDay = k === C.dayKey() ? null : k; ui.chFix = false; rerender(); document.getElementById(`cal-${k}`)?.focus({ preventScroll: true }); document.querySelector('.ch-detail')?.scrollIntoView({ block: 'nearest' }); },
  'ch-fix': () => { ui.chFix = !ui.chFix; rerender(); document.querySelector('.ch-fix')?.focus({ preventScroll: true }); },
  'ch-month': el => { ui.chMonth = el.dataset.v; rerender(); },
  'ch-new': () => { ui.chForm = { name: '', goal: '' }; rerender(); window.scrollTo(0, 0); },
  'ch-edit': () => { const c = chSel(); ui.chForm = { id: c.id, name: c.name, goal: c.goal }; rerender(); window.scrollTo(0, 0); },
  'ch-idea': el => { ui.chForm = { name: el.dataset.v, goal: +el.dataset.n }; rerender(); },
  'ch-cancel': () => { ui.chForm = null; rerender(); },
  'ch-del-ask': () => { ui.confirm = 'ch-del'; rerender(); },
  'ch-del': () => {
    const r = CL.remove(S, chSel().id);
    Object.assign(ui, { confirm: null, chSel: null, chDay: null, chMonth: null });
    persist(); rerender(); window.scrollTo(0, 0);
    toast(esc(r.did));
  },
  'medals-of': el => { history.replaceState(null, '', `#/medals${el.dataset.v ? `/${el.dataset.v}` : ''}`); rerender(); },
  'app-update': () => { JV.leave(); persist(); location.reload(); },
  'act-edit': el => editAct(el.dataset.id),
  'sl-edit': el => editSleep(el.dataset.day),
  'sp-ans': el => answerAct(el.dataset.id, el.dataset.q, el.dataset.v),
  'sp-skip': el => answerAct(el.dataset.id, el.dataset.q, null, { all: !!el.dataset.all }),
  'act-del': el => changePlan(() => AC.remove(S, el.dataset.id)),
  'day-rest': el => changePlan(() => RT.setRest(S, el.dataset.k)),
  'plan-go': () => {
    ui.day = null;
    if (bz.open) closeBruno();
    if (S.active?.started) go('run'); else if (S.active) go('preview'); else actions['start-checkin']();
  },
  'plan-undo': () => {
    const u = ui.undo;
    if (!u || RT.planSnapshot(S) !== u.after) { toast('Ya no se puede deshacer: tu plan ha cambiado desde entonces.'); if (bz.open) renderBruno(); return; }
    RT.restorePlan(S, u.before);
    const msg = u.t && S.chat.find(m => m.t === u.t && m.role === 'bruno');
    if (msg) msg.undone = true;
    ui.undo = null;
    document.querySelectorAll('.toast').forEach(x => x.remove());
    persist();
    // Si se deshace sobre una sesión que ya no existe, esa pantalla vuelve a Hoy
    if (!S.active && /^#\/(preview|run)/.test(location.hash)) go('home'); else refreshUnder();
    if (bz.open) renderBruno();
    toast('↩︎ Hecho, todo como estaba.');
  },
  'voice-test': () => { NV.unlock(); T.say(`${CO.coachHi(S)} ${CO.coachOf(S).push}`, true); },
  'br-save': async el => {
    const key = document.getElementById('br-key')?.value.trim() || '';
    const model = document.getElementById('br-model')?.value;
    const msg = document.getElementById('br-msg');
    if (!key) { if (msg) msg.textContent = 'Pega tu clave de API.'; return; }
    if (model) { S.settings.brainModel = model; persist(); }
    BR.setKey(key);
    el.disabled = true; el.textContent = 'Comprobando…';
    try {
      await BR.testKey(S);
      toast(`🧠 ${esc(CO.coachName(S))} ya piensa con Claude.`);
      bzPush({ role: 'bruno', mood: 'proud', text: `Ahora sí, ${S.profile.name}: ya puedo hablar contigo de verdad y acordarme de lo que me cuentes. Pregúntame lo que quieras.` });
      persist();
    } catch (e) {
      const d = BR.describeError(e);
      if (d.kind === 'auth') BR.setKey('');
      toast(`⚠️ ${esc(d.text)}`);
    }
    if (bz.open) renderBruno(); else rerender();
  },
  'br-test': async el => {
    const msg = document.getElementById('br-msg');
    el.disabled = true;
    try { await BR.testKey(S); if (msg) msg.textContent = '✅ Conexión correcta.'; } catch (e) { if (msg) msg.textContent = `⚠️ ${BR.describeError(e).text}`; }
    el.disabled = false;
  },
  'br-off': () => {
    if (ui.confirm !== 'br') { ui.confirm = 'br'; if (bz.open) renderBruno(); else rerender(); return; }
    ui.confirm = null; BR.setKey('');
    toast('Claude desconectado. Vuelvo a responder con lo que sé de memoria.');
    if (bz.open) renderBruno(); else rerender();
  },
  'nv-install': async () => {
    const id = CO.coachVoice(S).neural?.model;
    if (!id) return;
    NV.unlock();
    try {
      await NV.install(id);
      S.settings.neural = true; persist(); applyVoice();
      toast(`🎙️ Voz natural de ${esc(CO.coachName(S))} lista.`);
      T.say(`${CO.coachHi(S)} ${CO.coachOf(S).push}`, true);
    } catch { /* el error se muestra en la tarjeta */ }
    if (location.hash.startsWith('#/profile')) rerender();
  },
  'nv-remove': async () => {
    if (ui.confirm !== 'nv') { ui.confirm = 'nv'; rerender(); return; }
    ui.confirm = null;
    await NV.removeAll();
    S.settings.neural = false; persist(); applyVoice();
    toast('Voces naturales borradas. Vuelve la voz del sistema.');
    rerender();
  },
  'bz-close': () => closeBruno(),
  'bz-view': el => { bz.view = el.dataset.v; renderBruno(); },
  'bz-ctx': el => ctxAnswer(el.dataset.k, el.dataset.v),
  'bz-quick': el => quickAnswer(+el.dataset.i, el.dataset.v),
  'bz-forget': el => { M.forget(S, el.dataset.id); persist(); renderBruno(); },
  'bz-go': el => { closeBruno(); go(el.dataset.r); },
  'bz-skip': () => { closeBruno(); actions['skip-block'](); },
  'bz-reset-mem': () => {
    if (ui.confirm !== 'mem') { ui.confirm = 'mem'; rerender(); return; }
    ui.confirm = null; S.bruno = null; M.mem(S); persist(); toast(`🧠 Memoria de ${CH.coachName(S)} borrada.`); rerender();
  },
  'bruno-say-last': () => { const m = [...(S.chat || [])].reverse().find(x => x.role === 'bruno' && x.text); if (m) T.say(m.text, true); },
  'chat-say': el => { const m = S.chat?.[+el.dataset.i]; if (m) T.say(m.text, true); },
  mic: () => toggleMic(),
  'llm-install': el => { S.settings.llm = el.dataset.m; S.settings.llmReady = false; persist(); navigator.storage?.persist?.(); CH.loadLLM(el.dataset.m); renderBruno(); },
  'llm-retry': () => { CH.loadLLM(S.settings.llm); renderBruno(); },
  'llm-delete': async () => { const id = S.settings.llm; S.settings.llm = null; S.settings.llmReady = false; persist(); if (id) await CH.deleteLLM(id); toast('🧠 IA eliminada del móvil.'); rerender(); },
  'chat-clear': () => { S.chat = []; persist(); toast('Conversación borrada.'); rerender(); },
  goal: el => {
    if (el.dataset.g === 'ob') ui.ob.d.goal = el.dataset.v;
    else { S.profile.goal = el.dataset.v; persist(); toast('🎯 Objetivo actualizado. Lo verás en cada sesión.'); }
    rerender();
  },
  'review-ok': () => { S.lastReview = T.weeklyReview(S)?.week; persist(); rerender(); },
  'voice-toggle': () => { S.settings.voice = !voiceOn(); persist(); if (voiceOn()) T.say('Voz activada'); else T.hush(); if (bz.open) renderBruno(); else rerender(); },
  'edit-set': el => { const a = S.active; const st = C.buildSteps(a.session)[a.step]; ui.editing = +el.dataset.i; ui.cur = a.session.blocks[st.b].logs[ui.editing]; rerender(); },
  'save-edit': () => { const a = S.active; const st = C.buildSteps(a.session)[a.step]; a.session.blocks[st.b].logs[ui.editing] = ui.cur; ui.editing = null; ui.curKey = null; persist(); rerender(); },
  'cancel-edit': () => { ui.editing = null; ui.curKey = null; rerender(); },
  'an-seek': el => {
    const v = document.getElementById('an-video');
    if (!v) return;
    v.pause(); v.currentTime = +el.dataset.t;
    v.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  'an-reset': () => { if (ui.an?.videoUrl) URL.revokeObjectURL(ui.an.videoUrl); ui.an = { exId: ui.an.exId, status: 'idle' }; rerender(); },
  'warm-done': () => {
    S.active.phase = 'work';
    const steps = C.buildSteps(S.active.session);
    if (!steps.length) return finish();
    persist(); render();
  },
  adj: el => {
    ui.cur = Math.max(0, (ui.cur || 0) + +el.dataset.d);
    rerender();
  },
  'hold-start': () => { S.active.holdStart = Date.now() + 3000; ui.beeped = false; ui.startBeeped = false; persist(); rerender(); },
  'hold-stop': () => {
    const a = S.active;
    const secs = Math.max(0, Math.floor((Date.now() - a.holdStart) / 1000));
    a.holdStart = null;
    const st = C.buildSteps(a.session)[a.step];
    const b = a.session.blocks[st.b];
    if (b.side && a.holdSide !== 2) { a.side1 = secs; a.holdSide = 2; ui.cur = secs; }
    else { ui.cur = b.side && a.side1 != null ? Math.min(a.side1, secs) : secs; }
    persist(); rerender();
  },
  'log-set': () => {
    const a = S.active;
    const steps = C.buildSteps(a.session);
    const st = steps[a.step];
    const b = a.session.blocks[st.b];
    b.logs[st.s] = ui.cur;
    ui.curKey = null;
    a.holdSide = null; a.side1 = null; a.holdStart = null;
    const lastOfBlock = !steps.slice(a.step + 1).some(x => x.b === st.b);
    if (lastOfBlock) { a.phase = 'rpe'; persist(); render(); }
    else afterSet(st.rest);
  },
  rpe: el => {
    const a = S.active;
    const steps = C.buildSteps(a.session);
    const st = steps[a.step];
    a.session.blocks[st.b].rpe = +el.dataset.v;
    afterSet(st.rest);
  },
  'skip-block': () => {
    const a = S.active;
    const steps = C.buildSteps(a.session);
    a.session.blocks[steps[a.step].b].skipped = true;
    ui.curKey = null;
    const next = advance();
    if (next >= steps.length) return finish();
    a.step = next; a.phase = 'work'; persist(); render();
  },
  'rest-add': () => { S.active.restEnd += 15000; persist(); tick(); },
  'rest-skip': () => { S.active.phase = 'work'; persist(); render(); },
  lvl: el => {
    const t = el.dataset.t, d = +el.dataset.d;
    S.levels[t] = Math.max(0, Math.min(TRACKS[t].levels.length - 1, S.levels[t] + d));
    S.progress[t] = 0; S.struggle[t] = 0;
    PG.markAdjust(S, t);
    const ups = PG.checkStage(S);
    if (ups.length) toast(`🏁 Etapa completada: ${ups.map(x => x.name).join(', ')}`);
    persist(); rerender();
  },
  'program-start': () => {
    const resumed = !!S.program;
    const r = PG.startProgram(S);
    persist();
    const si = PG.stageInfo(S);
    if (resumed && !si.finished && !r.skipped) { toast(`▶️ Programa retomado: ${si.stage.icon} ${si.stage.name}.`); rerender(); return; }
    toast(si.finished ? '👑 Ya cumples todas las metas del programa.' : r.skipped ? `🗺️ Ya tenías superadas ${r.skipped} etapas: empiezas en ${si.stage.icon} ${si.stage.name}.` : '🗺️ Programa en marcha: etapa 1, Cimientos.');
    rerender();
  },
  'program-stop': () => {
    if (ui.confirm !== 'prog') { ui.confirm = 'prog'; rerender(); return; }
    ui.confirm = null; PG.stopProgram(S); persist(); toast('Programa en pausa. Puedes retomarlo desde Programa.'); rerender();
  },
  sheet: el => { ui.sheet = el.dataset.id; rerender(); },
  'sheet-close': () => { ui.sheet = null; rerender(); },
  day: el => {
    const v = +el.dataset.v;
    const days = S.profile.trainingDays;
    S.profile.trainingDays = days.includes(v) ? days.filter(x => x !== v) : [...days, v].sort();
    persist(); rerender();
  },
  'add-weight': () => {
    const v = parseFloat(document.getElementById('w-in').value);
    if (!(v > 0)) return;
    S.body.push({ date: new Date().toISOString(), weight: v });
    const fresh = C.checkAchievements(S);
    S.xp += fresh.length * 50;
    persist(); rerender();
    toast(`⚖️ Peso registrado: <b>${v} kg</b>`); announce(fresh);
  },
  export: () => exportData(S),
  'jn-videos': async () => {
    if (ui.confirm !== 'jn-videos') { ui.confirm = 'jn-videos'; rerender(); return; }
    ui.confirm = null;
    await MD.dropMedia(S, MD.videos(S).map(m => m.id));
    persist(); toast('Vídeos borrados.'); rerender();
  },
  // Seguimiento visual
  'ph-start': () => startPhotoWizard(),
  'ph-snooze': () => {
    S.settings.photoSnooze = new Date(Date.now() + 3 * 864e5).toISOString();
    persist(); rerender();
    toast(`📸 Vale, ${esc(CO.coachName(S))} te lo recuerda en 3 días.`);
  },
  'ph-set': el => {
    const { k, v } = el.dataset;
    if (!ui.ph || !['mode', 'facing', 'guide', 'showSil'].includes(k)) return;
    ui.ph[k] = v;
    if (k === 'facing') ui.ph.camErr = null;
    rerender();
  },
  'ph-part': el => {
    const p = el.dataset.v, ph = ui.ph;
    ph.parts = ph.parts.includes(p) ? ph.parts.filter(x => x !== p) : PH.PART_POSES.filter(x => x === p || ph.parts.includes(x));
    rerender();
  },
  'ph-begin': () => {
    const ph = ui.ph;
    ph.queue = ph.mode === 'parts' ? [...ph.parts] : [...PH.FULL_POSES];
    if (!ph.queue.length) return;
    Object.assign(ph, { i: 0, shots: {}, step: 'shot', camErr: null });
    T.say(PH.POSES[ph.queue[0]].steps.join(' '), voiceOn());
    rerender();
  },
  'ph-timer': el => { if (cam.timer) return; ui.ph.timer = +el.dataset.v; rerender(); },
  'ph-flip': () => { if (cam.timer) return; ui.ph.facing = ui.ph.facing === 'user' ? 'environment' : 'user'; rerender(); },
  'ph-shoot': () => startCountdown(),
  'ph-cancel': () => { clearInterval(cam.timer); cam.timer = null; T.hush(); rerender(); },
  'ph-cam-retry': () => { ui.ph.camErr = null; rerender(); },
  'ph-retake': () => {
    const ph = ui.ph;
    if (ph.pending) URL.revokeObjectURL(ph.pending.url);
    Object.assign(ph, { pending: null, step: 'shot', saveErr: null });
    rerender();
  },
  'ph-accept': () => {
    const ph = ui.ph;
    if (!ph?.pending || ph.saving) return;
    ph.shots[ph.queue[ph.i]] = ph.pending.blob;
    if (ph.i + 1 < ph.queue.length) {
      URL.revokeObjectURL(ph.pending.url);
      Object.assign(ph, { pending: null, i: ph.i + 1, step: 'shot' });
      T.say(`Siguiente: ${PH.POSES[ph.queue[ph.i]].name}. ${PH.POSES[ph.queue[ph.i]].steps.join(' ')}`, voiceOn());
      rerender();
    } else savePhotoSession();
  },
  'ph-exit': () => {
    const ph = ui.ph;
    if (ph?.step !== 'intro' && Object.keys(ph?.shots || {}).length + (ph?.pending ? 1 : 0) > 0 && ui.confirm !== 'ph-exit') {
      ui.confirm = 'ph-exit'; toast('Si sales ahora se pierden las fotos de este seguimiento. Toca ‹ otra vez para salir.'); return;
    }
    ui.confirm = null; stopCamera();
    if (ph?.pending) URL.revokeObjectURL(ph.pending.url);
    ui.ph = null;
    go((S.photos || []).length ? 'photos' : 'home');
  },
  'ph-finish': el => { ui.ph = null; go(el.dataset.r); },
  'ph-every': el => { S.settings.photoEvery = +el.dataset.v; persist(); rerender(); },
  'ph-cmp': el => { ui.phCmp = { pose: el.dataset.v }; rerender(); },
  'ph-big': el => { ui.phBig = el.dataset.k || null; rerender(); },
  'ph-del': el => {
    const id = el.dataset.id;
    if (ui.confirm !== 'ph-' + id) { ui.confirm = 'ph-' + id; rerender(); return; }
    ui.confirm = null;
    const s = (S.photos || []).find(x => x.id === id);
    if (!s) return;
    const keys = s.shots.map(x => x.key);
    S.photos = S.photos.filter(x => x.id !== id);
    persist();
    PDB.deletePhotos(keys).then(() => PDB.forgetURLs(keys)).catch(() => { /* ya no está */ });
    rerender();
  },
  reset: () => {
    if (ui.confirm !== 'reset') { ui.confirm = 'reset'; rerender(); return; }
    S = defaultState(); ui.confirm = null; ui.ob = null; ui.ph = null; persist();
    PDB.clearPhotos().catch(() => { /* sin fotos */ });
    go('home');
  },
  'test-save': () => {
    readTestInputs();
    ui.testResult = { ...C.applyTest(S, { ...ui.test }), initial: false };
    ui.test = {};
    persist(); go('test-result');
  },
  // Onboarding
  'ob-day': el => {
    const v = +el.dataset.v, d = ui.ob.d;
    d.days = d.days.includes(v) ? d.days.filter(x => x !== v) : [...d.days, v];
    rerender();
  },
  'ob-next': () => {
    const ob = ui.ob, d = ob.d;
    if (ob.step === 1) {
      d.name = document.getElementById('ob-name').value.trim();
      d.age = document.getElementById('ob-age').value;
      d.height = document.getElementById('ob-height').value;
      d.weight = document.getElementById('ob-weight').value;
      if (!d.name) { document.getElementById('ob-name').focus(); return; }
    }
    if (ob.step === 2) {
      d.equip = { bar: document.getElementById('ob-bar').checked, dips: document.getElementById('ob-dips').checked };
      if (!d.days.length) return;
    }
    ob.step++;
    rerender();
  },
  'ob-finish': () => {
    readTestInputs();
    const d = ui.ob.d;
    S.profile = {
      name: d.name, age: +d.age || null, height: +d.height || null, tone: d.tone,
      trainingDays: [...d.days].sort(), equip: d.equip, goal: d.goal || 'general', createdAt: new Date().toISOString(),
    };
    S.settings.coach = d.coach || 'bruno';
    if (+d.weight > 0) S.body.push({ date: new Date().toISOString(), weight: +d.weight });
    ui.testResult = { ...C.applyTest(S, { ...ui.test }, true), initial: true };
    ui.test = {}; ui.ob = null;
    persist();
    navigator.storage?.persist?.();
    go('test-result');
    setTimeout(() => toast('📣 Cuando necesites a tu entrenador, pulsa el silbato.'), 1200);
  },
};

function readTestInputs() {
  document.querySelectorAll('[data-test]').forEach(i => { ui.test[i.dataset.test] = i.value === '' ? 0 : +i.value; });
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});

// Respuesta escrita a una pregunta de la ficha
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-sp-ans]');
  if (!f) return;
  e.preventDefault();
  if (f.elements.v.value.trim()) answerAct(f.dataset.id, f.dataset.q, f.elements.v.value);
});

// Formularios de los retos: valen el botón y la tecla Intro
$app.addEventListener('submit', e => {
  const f = e.target.closest('form[data-ch]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.ch === 'add') addReps(f.dataset.id, +f.elements.n.value, { k: f.dataset.k });
  else saveChallengeForm(f);
});

$app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.test) {
    readTestInputs();
    const eq = S.profile?.equip || ui.ob?.d.equip;
    const box = t.closest('.test-form');
    const visible = () => TEST_FIELDS.filter(f => f.show(ui.test, eq)).map(f => f.k).join();
    const shown = [...box.querySelectorAll('[data-test]')].map(i => i.dataset.test).join();
    if (box && eq && visible() !== shown) box.outerHTML = testForm(eq);
  } else if (t.dataset.anFile != null && t.files?.[0]) {
    if (ui.an.videoUrl) URL.revokeObjectURL(ui.an.videoUrl);
    ui.an = { exId: ui.an.exId, status: 'idle', videoUrl: URL.createObjectURL(t.files[0]), file: t.files[0] };
    rerender();
  } else if (t.dataset.phFile != null && t.files?.[0]) {
    photoFromFile(t.files[0]);
  } else if (t.dataset.phCmp) {
    ui.phCmp = { ...ui.phCmp, [t.dataset.phCmp]: t.value }; rerender();
  } else if (t.dataset.eq) {
    S.profile.equip[t.dataset.eq] = t.checked; persist();
  } else if (t.dataset.mgFirst !== undefined) {
    S.settings.mygymFirst = t.checked; S.settings.mygymAsked = true; persist();
  } else if (t.dataset.aChange === 'reminders') {
    if (t.checked) {
      const ok = await enableReminders();
      if (!ok) { t.checked = false; return; }
    }
    S.settings.reminders = t.checked; persist();
  } else if (t.dataset.aChange === 'save-videos') {
    S.settings.saveVideos = t.checked; persist();
  } else if (t.dataset.aChange === 'br-model') {
    S.settings.brainModel = t.value; persist();
  } else if (t.dataset.aChange === 'neural') {
    S.settings.neural = t.checked; persist(); applyVoice();
    if (t.checked) { NV.unlock(); NV.warmUp(CO.coachVoice(S).neural?.model); T.say(CO.coachOf(S).push, true); }
    rerender();
  } else if (t.dataset.aChange === 'voice') {
    S.settings.voice = t.checked; persist();
    if (t.checked) T.say('Voz activada');
  } else if (t.dataset.aChange === 'voice-speed') {
    S.settings.voiceSpeed = +t.value; persist(); applyVoice(); T.say(CO.coachOf(S).push, true); rerender();
  } else if (t.dataset.aChange === 'hour') {
    S.settings.reminderHour = +t.value; persist();
  } else if (t.id === 'import' && t.files[0]) {
    try {
      S = parseImport(await t.files[0].text());
      persist(); go('home');
    } catch (err) { alert('No se pudo importar: ' + err.message); }
  }
});

// Comparador antes/después: deslizar sin repintar
$app.addEventListener('input', e => {
  if (e.target.dataset.phSlide == null) return;
  e.target.closest('.ph-cmp')?.style.setProperty('--x', `${e.target.value}%`);
});

async function enableReminders() {
  if (!('Notification' in window)) { alert('Este navegador no soporta notificaciones.'); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) await reg.periodicSync.register('cc-reminder', { minInterval: 6 * 60 * 60 * 1000 });
  } catch { /* periodic sync no disponible */ }
  return true;
}

// ---------- Temporizadores ----------

function tickRoutine(R) {
  if (!R?.endAt) return;
  const now = Date.now();
  const el = document.getElementById('r-count');
  const ring = el?.parentElement;
  const it = R.items[R.idx];
  if (now < R.prepEnd) {
    if (el) el.innerHTML = `<small>Prepárate</small>${Math.ceil((R.prepEnd - now) / 1000)}`;
    return;
  }
  if (!R.startBeeped) { R.startBeeped = true; beep(1); T.say(SP.line('go'), voiceOn()); }
  const left = Math.max(0, Math.ceil((R.endAt - now) / 1000));
  if (el) el.innerHTML = `${left}<small>s</small>`;
  if (ring) ring.style.setProperty('--p', 1 - left / it.secs);
  if (left === 3 && it.secs >= 15) speak('r3' + R.idx + R.set + R.side, SP.line('countdown'));
  if (now >= R.endAt) { beep(); routineAdvance(R); }
}

// Medianoche con la app abierta: los retos empiezan de cero y cambia lo que toca hoy
function newDay() {
  const first = !ui.dayNow;
  ui.dayNow = C.dayKey();
  if (!first && S.profile && ((onChallenges() && !ui.chForm) || /^#\/(home)?$|^#\/journal/.test(location.hash) || !location.hash)) rerender();
}

function tick() {
  if (ui.dayNow !== C.dayKey()) newDay();
  if (location.hash.startsWith('#/routine')) return tickRoutine(ui.routine);
  const a = S.active;
  if (!a?.started || !location.hash.startsWith('#/run')) return;
  if (a.phase === 'warmup') return tickRoutine(a.routine);
  const el = document.getElementById('elapsed');
  if (el) el.textContent = fmtSecs(Math.floor((Date.now() - new Date(a.startedAt)) / 1000));
  if (a.phase === 'rest') {
    const left = Math.ceil((a.restEnd - Date.now()) / 1000);
    const rc = document.getElementById('rest-count');
    if (rc) rc.textContent = Math.max(0, left);
    if (left === 10) speak('rest10-' + a.step, SP.line('rest10'));
    if (left <= 0) { beep(); a.phase = 'work'; persist(); render(); }
  }
  if (a.phase === 'work' && a.holdStart) {
    const now = Date.now();
    const hc = document.getElementById('hold-count');
    if (now < a.holdStart) { if (hc) hc.innerHTML = `<small>Prepárate</small>${Math.ceil((a.holdStart - now) / 1000)}`; return; }
    if (!ui.startBeeped) { ui.startBeeped = true; beep(1); T.say(SP.line('go'), voiceOn()); }
    const secs = Math.floor((now - a.holdStart) / 1000);
    const steps = C.buildSteps(a.session);
    const st = steps[a.step];
    const target = a.session.blocks[st.b].targets[st.s];
    if (hc) { hc.innerHTML = `${secs}<small>s</small>`; hc.parentElement.style.setProperty('--p', Math.min(1, secs / target)); }
    if (!ui.beeped && secs >= target) { ui.beeped = true; beep(); T.say(SP.line('target'), voiceOn()); }
  }
}
setInterval(tick, 250);

// ---------- Arranque ----------

window.addEventListener('hashchange', e => {
  const from = (e.oldURL.split('#/')[1] || ''), name = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (!['workout', 'report', 'ex'].includes(from.split('/')[0])) ui.from = from;
  if (from.startsWith('journal') && location.hash === '#/journal') JV.goToday(); // tocar «Diario» estando dentro: a hoy
  ui.day = null; ui.chOpen = null; render(); });
window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (ui.day) actions['day-close'](); else if (ui.chOpen) actions['ch-close'](); });
window.addEventListener('keydown', e => {
  const t = e.target.closest?.('.tabs [role="tab"]');
  if (!t || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const all = [...t.parentElement.children];
  e.preventDefault();
  actions['prof-tab'](all[(all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]);
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (location.hash.startsWith('#/run')) { keepAwake(true); rerender(); } else if (/^#\/(home)?$/.test(location.hash) || !location.hash) rerender(); } });
if (S.profile) {
  if (AC.recover(S)) persist();
  const fresh = C.checkAchievements(S);
  if (fresh.length) { S.xp += fresh.length * 50; persist(); }
}
render();
// Las voces del sistema llegan tarde: al cargarse, refrescar el selector del perfil
T.onVoices(() => { if (location.hash.startsWith('#/profile')) rerender(); });

if ('serviceWorker' in navigator) {
  // Versión nueva con la app abierta: esta página sigue con el código anterior hasta recargar
  let first = !navigator.serviceWorker.controller, stale = false;
  const offer = () => toast('<div class="grow">Hay una versión nueva</div><button class="btn primary small" data-a="app-update">Actualizar</button>');
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (first) { first = false; return; } // recién instalada
    stale = true;
    offer();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (stale) offer(); else navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {});
  });
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW', err));
}
// Voz natural: el audio web solo suena tras un toque; comprobar qué voces hay y precargar la del entrenador
document.addEventListener('pointerdown', () => NV.unlock(), { passive: true });
NV.onChange(() => {
  if (!location.hash.startsWith('#/profile')) return;
  const d = NV.download(), bar = document.getElementById('nv-bar');
  if (d && !d.err && bar) { bar.style.width = `${Math.round(d.pct * 100)}%`; const t = document.getElementById('nv-txt'); if (t) t.textContent = `${d.mb} de ~${d.totalMb} MB · puedes seguir usando la app`; } else rerender();
});
NV.refresh().then(() => { applyVoice(); if (S.settings.neural) NV.warmUp(CO.coachVoice(S).neural?.model); });
// Mantener el resumen para el service worker al día
if (S.profile) persist();
// MyGym: sincronizar al abrir y al recuperar la conexión
if (mg.user) {
  MG.currentUser().then(u => { mg.user = u; if (u) mgSync({ quiet: true }); else if (onMygymPage()) rerender(); }).catch(() => { /* sin red: se reintentará al volver */ });
}
window.addEventListener('online', () => mgSync({ quiet: true }));
// Al volver de MyGym (app o web) se sincroniza para ver lo que hiciste allí
document.addEventListener('visibilitychange', () => {
  const last = Date.parse(S.mygym?.lastSync || 0);
  if (document.visibilityState === 'visible' && mg.user && Date.now() - last > 60e3) mgSync({ quiet: true });
});
