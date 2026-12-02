import {
  TRACKS, TRACK_ORDER, ACHIEVEMENTS, TIER_LABEL, RPE_OPTIONS, MOBILITY, TEST_FIELDS, PAIN_ZONES,
  EQUIP_LABEL, WEEKDAYS, RANKS,
} from './data.js';
import * as C from './coach.js';
import { load, save, exportData, parseImport, defaultState } from './store.js';

let S = load();
const ui = { ck: null, summary: null, testResult: null, test: {}, ob: null, cur: null, curKey: null, beeped: false, confirm: null, mob: {} };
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

// ---------- Utilidades de UI ----------

function beep() {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    [0, 0.25].forEach(t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* sin audio */ }
  navigator.vibrate?.([200, 100, 200]);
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
    ${[['home', '🏠', 'Hoy'], ['progress', '🪜', 'Progreso'], ['history', '📊', 'Historial'], ['medals', '🏅', 'Logros'], ['profile', '👤', 'Perfil']]
      .map(([r, i, l]) => `<a href="#/${r}" class="${active === r ? 'on' : ''}"><span>${i}</span>${l}</a>`).join('')}
  </nav>`;

const page = (body, active) => `<main class="page">${body}</main>${active ? nav(active) : ''}`;

function seg(key, val, options, group = 'ck') {
  return `<div class="seg">${options.map(([v, l]) => `<button class="${val === v ? 'on' : ''}" data-a="set" data-g="${group}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
}

// ---------- Onboarding ----------

function vOnboarding() {
  const ob = ui.ob || (ui.ob = { step: 0, d: { name: '', age: '', height: '', weight: '', days: [1, 3, 5], equip: { bar: false, dips: false }, tone: 'duro' } });
  const d = ob.d;
  if (ob.step === 0) return page(`
    <div class="hero">
      <div class="hero-icon">🤸</div>
      <h1>Tu coach de calistenia</h1>
      <p>Desde cero hasta el muscle-up. Te voy a evaluar, a planificar cada sesión según cómo llegues ese día, a medir tu progreso y a echarte la bronca cuando hagas falta.</p>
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

function vHome() {
  const p = S.profile;
  const msg = C.coachMessage(S);
  const rank = C.rankFor(S.xp);
  const streak = C.weekStreak(S);
  const td = C.testDue(S);
  const today = new Date();
  const trainDay = C.isTrainingDay(S);
  const ws = new Date(today); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
  const doneDays = new Set(S.workouts.map(w => C.dayKey(w.date) + (w.kind === 'training' ? 'T' : 'M')));
  const week = [...Array(7)].map((_, i) => {
    const d = new Date(ws); d.setDate(ws.getDate() + i);
    const k = C.dayKey(d);
    const planned = p.trainingDays.includes(d.getDay());
    const done = doneDays.has(k + 'T'), mob = doneDays.has(k + 'M');
    const past = k < C.dayKey() && k >= C.dayKey(p.createdAt);
    const cls = done ? 'done' : mob ? 'mob' : planned && past ? 'miss' : planned ? 'plan' : '';
    return `<div class="wd ${cls} ${k === C.dayKey() ? 'today' : ''}"><span>${WEEKDAYS[d.getDay()][0]}</span><i>${done ? '✓' : mob ? '~' : planned && past ? '✗' : planned ? '•' : ''}</i></div>`;
  }).join('');
  const last = C.training(S).slice(-1)[0];

  let cta;
  if (S.active?.started) cta = `<button class="btn primary big" data-a="resume">▶ Continuar entreno en curso</button>`;
  else if (msg.trainedToday) cta = `<div class="card ok center"><b>✓ Entreno de hoy completado</b><p class="muted small">Si te sobra energía, la movilidad nunca sobra.</p><button class="btn ghost" data-a="go" data-r="mobility">🧘 Movilidad (10 min)</button></div>`;
  else if (td.due && S.tests.length) cta = `<button class="btn primary big" data-a="go" data-r="test">📏 Hacer la evaluación (pendiente)</button><button class="btn ghost" data-a="start-checkin">O entrenar normal</button>`;
  else if (trainDay) cta = `<button class="btn primary big" data-a="start-checkin">💪 Empezar el entreno de hoy</button>`;
  else cta = `<div class="card center"><b>Hoy es día de descanso</b><p class="muted small">Recuperar es parte del plan.</p><div class="row"><button class="btn ghost" data-a="go" data-r="mobility">🧘 Movilidad</button><button class="btn ghost" data-a="start-checkin">Entrenar igualmente</button></div></div>`;

  return page(`
    <header class="top">
      <div><div class="muted small">${today.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Hola, ${esc(p.name)}</h1></div>
      <div class="rank-pill" title="${rank.name}">${rank.icon} ${rank.name}</div>
    </header>
    <section class="coach ${msg.level}">
      <div class="coach-head"><span class="coach-av">🧑‍🏫</span><b>Tu coach</b></div>
      <p>${esc(msg.text)}</p>
      ${msg.extra.map(e => `<p class="coach-extra">• ${esc(e)}</p>`).join('')}
    </section>
    ${cta}
    <section class="card">
      <div class="row between"><b>Esta semana</b><span class="muted small">🔥 ${streak} ${streak === 1 ? 'semana' : 'semanas'} cumplidas seguidas</span></div>
      <div class="week">${week}</div>
    </section>
    <section class="card">
      <div class="row between"><b>${rank.icon} ${rank.name}</b><span class="muted small">${S.xp} XP${rank.next ? ` · ${rank.next.xp - S.xp} para ${rank.next.name}` : ''}</span></div>
      <div class="bar"><i style="width:${Math.round(rank.pct * 100)}%"></i></div>
    </section>
    ${S.tests.length ? `<section class="card row between" data-a="go" data-r="test"><div><b>📏 Próxima evaluación</b><div class="muted small">${td.due ? '¡Pendiente!' : `en ${-td.days} días`}</div></div><span class="chev">›</span></section>` : ''}
    ${last ? `<section class="card row between" data-a="go" data-r="workout/${last.id}"><div><b>Último entreno</b><div class="muted small">${fmtDate(last.date)} · ${C.modeInfo(last.mode).emoji} ${C.modeInfo(last.mode).label} · ${last.duration} min · +${last.xp} XP</div></div><span class="chev">›</span></section>` : ''}
  `, 'home');
}

// ---------- Check-in ----------

function vCheckin() {
  const ck = ui.ck || (ui.ck = { energy: 3, sleep: 3, motivation: 3, soreness: { upper: 0, lower: 0, core: 0 }, pain: [], time: 40, weight: '' });
  const five = labels => labels.map((l, i) => [i + 1, l]);
  const soreOpts = [[0, 'Nada'], [1, 'Leves'], [2, 'Bastantes'], [3, 'Muchas']];
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="home">‹</button><h2>¿Cómo llegas hoy?</h2></header>
    <p class="muted">Sé honesto. No uso esto para recortarte el entreno, sino para darte el que hoy te hace progresar.</p>
    <div class="q"><b>⚡ Energía</b>${seg('energy', ck.energy, five(['😵', '😩', '😐', '🙂', '🔥']))}</div>
    <div class="q"><b>😴 Cómo has dormido</b>${seg('sleep', ck.sleep, five(['Fatal', 'Mal', 'Normal', 'Bien', 'Genial']))}</div>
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
    </div>
  </div>`;
}

function vPreview() {
  const a = S.active;
  if (!a) { go('home'); return ''; }
  const s = a.session;
  const m = C.modeInfo(s.mode, C.analyzeHistory(S).daysSince);
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="checkin">‹</button><h2>Tu sesión de hoy</h2></header>
    <section class="mode-card mode-${s.mode}">
      <div class="mode-emoji">${m.emoji}</div>
      <div><b>${m.label}</b>${s.format !== 'normal' ? ` <span class="tag">${s.format === 'superset' ? 'Superseries' : 'Pirámide'}</span>` : ''}<p class="small">${esc(m.desc)}</p></div>
    </section>
    <section class="card">
      <b>Por qué esta sesión</b>
      ${s.notes.map(n => `<p class="note"><span>${n.icon}</span>${esc(n.text)}</p>`).join('')}
    </section>
    <section class="card"><b>🔥 Calentamiento</b>
      <ul class="plain">${s.warmup.map(w => `<li>${esc(w.name)} <span class="muted">· ${esc(w.dur)}</span></li>`).join('')}</ul>
    </section>
    <section><h3>Bloque principal</h3>${s.blocks.map(blockCard).join('')}</section>
    <button class="btn primary big" data-a="begin">Empezar</button>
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
  const head = `<header class="run-top"><button class="back" data-a="pause">‹</button><div class="grow"><div class="bar thin"><i style="width:${Math.round((a.step / steps.length) * 100)}%"></i></div></div>${elapsed}</header>`;

  if (a.phase === 'warmup') return page(`${head}
    <h2>🔥 Calentamiento</h2>
    <p class="muted">Nunca te lo saltes. Prepara articulaciones y sistema nervioso.</p>
    <div class="checklist">${s.warmup.map((w, i) => `<label class="toggle"><input type="checkbox" ${a.warm?.[i] ? 'checked' : ''} data-warm="${i}"><span>${esc(w.name)} <span class="muted">· ${esc(w.dur)}</span></span></label>`).join('')}</div>
    <button class="btn primary big" data-a="warm-done">Calentamiento hecho →</button>`);

  const st = steps[a.step];
  const b = s.blocks[st.b];
  const t = b.track ? TRACKS[b.track] : null;
  const key = `${a.step}`;
  if (ui.curKey !== key) { ui.curKey = key; ui.cur = b.logs[st.s] ?? b.targets[st.s]; ui.beeped = false; }

  const tech = `<details class="tech"><summary>📋 Técnica y errores</summary>
    ${b.desc ? `<p>${esc(b.desc)}</p>` : ''}
    ${b.cues.length ? `<b>Claves</b><ul>${b.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${b.mistakes.length ? `<b>Errores comunes</b><ul class="bad">${b.mistakes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    <button class="btn ghost small" data-a="skip-block">Saltar este ejercicio</button>
  </details>`;

  const exHead = `<div class="ex-head">
      <div class="muted small">${t ? `${t.icon} ${t.name} · nivel ${b.level + 1}` : '➕ Complemento'}${b.tag ? ` · <span class="accent">${esc(b.tag)}</span>` : ''}</div>
      <h2>${esc(b.name)}</h2>
      <div class="set-dots">${b.targets.map((tg, i) => `<span class="${b.logs[i] != null ? (b.logs[i] >= tg ? 'hit' : 'miss') : i === st.s ? 'cur' : ''}">${b.logs[i] != null ? b.logs[i] : tg}</span>`).join('')}</div>
      ${b.tempo ? `<div class="tempo">⏳ ${esc(b.tempo)}</div>` : ''}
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
        ${nb ? `<div class="card next"><div class="muted small">Siguiente</div><b>${esc(nb.name)}</b><div class="small">Serie ${nst.s + 1} de ${nb.targets.length} · objetivo ${nb.targets[nst.s]}${unit(nb)}${nb.side ? ' por lado' : ''}</div>${nb.cues[0] ? `<div class="small accent">💡 ${esc(nb.cues[0])}</div>` : ''}</div>` : ''}
      </div>`);
  }

  // Fase de trabajo
  const target = b.targets[st.s];
  const sideTxt = b.side ? ' por lado' : '';
  let input;
  if (b.type === 'time') {
    const running = !!a.holdStart;
    const shown = running ? Math.floor((Date.now() - a.holdStart) / 1000) : ui.cur;
    input = `<div class="hold">
      <div class="big-count" id="hold-count">${shown}<small>s</small></div>
      <div class="muted">Objetivo ${target}s${sideTxt}</div>
      ${running ? `<button class="btn primary big" data-a="hold-stop">⏹ Parar</button>`
        : `<button class="btn ghost" data-a="hold-start">▶ Cronómetro</button>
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
  ui.summary.cooldown = a.session.cooldown;
  S.active = null;
  persist();
  keepAwake(false);
  go('summary');
}

// ---------- Resumen ----------

function vSummary() {
  const r = ui.summary;
  if (!r) { go('home'); return ''; }
  return page(`
    <div class="hero small-hero"><div class="hero-icon">${r.levelUps.length ? '🚩' : r.perfect ? '✨' : '💪'}</div><h1>+${r.xp} XP</h1><p>${esc(r.verdict)}</p></div>
    <div class="stats">
      <div><b>${r.totals.duration}</b><span>min</span></div>
      <div><b>${r.totals.sets}</b><span>series</span></div>
      <div><b>${r.totals.reps}</b><span>reps</span></div>
      <div><b>${r.totals.secs}</b><span>seg. tensión</span></div>
    </div>
    ${r.rankUp ? `<section class="card celebrate"><b>${r.rankUp.icon} ¡Nuevo rango: ${r.rankUp.name}!</b></section>` : ''}
    ${r.levelUps.map(l => `<section class="card celebrate"><b>🚩 Checkpoint superado · ${TRACKS[l.track].name}</b><p class="small">${esc(l.from)} → <b>${esc(l.to)}</b></p></section>`).join('')}
    ${r.achievements.map(a => `<section class="card medal-new ${a.tier}"><span class="medal-ic">${a.icon}</span><div><b>Medalla: ${esc(a.name)}</b><div class="small muted">${esc(a.desc)}</div></div></section>`).join('')}
    ${r.regressions.map(t => `<section class="card warn"><b>⚠️ ${TRACKS[t].name}: llevas 3 sesiones muy por debajo del objetivo.</b><p class="small">Bajar un nivel y dominarlo te hará llegar antes. Puedes hacerlo en Progreso.</p></section>`).join('')}
    <section class="card"><b>🧑‍🏫 Correcciones del coach</b>${r.corrections.map(c => `<p class="note"><span>${c.icon}</span>${esc(c.text)}</p>`).join('')}</section>
    <section class="card"><b>🧊 Vuelta a la calma</b><ul class="plain">${r.cooldown.map(c => `<li>${esc(c.name)} <span class="muted">· ${esc(c.dur)}</span></li>`).join('')}</ul></section>
    <button class="btn primary big" data-a="go" data-r="home">Terminar</button>
  `);
}

// ---------- Progreso ----------

function vProgress() {
  return page(`
    <header class="top"><h1>Progreso</h1></header>
    <p class="muted">Cada progresión tiene checkpoints: cumple el objetivo completo en <b>2 sesiones</b> (sin ir al fallo) y subes de nivel.</p>
    ${TRACK_ORDER.map(t => {
      const tr = TRACKS[t];
      const lv = S.levels[t];
      const ex = C.exerciseFor(S, t, lv);
      const prog = S.progress[t] || 0;
      const max = tr.levels.length;
      return `<section class="card track">
        <div class="row between"><b>${tr.icon} ${tr.name}</b><span class="muted small">Nivel ${lv + 1}/${max}</span></div>
        <div class="bar"><i style="width:${Math.round(((lv + 1) / max) * 100)}%"></i></div>
        <div class="cur-ex"><b>${esc(ex.name)}</b><span class="muted small">Checkpoint: ${ex.sets} × ${ex.target}${ex.type === 'time' ? 's' : ''}${ex.side ? ' por lado' : ''}</span>
          <div class="cp">${[0, 1].map(i => `<i class="${i < prog ? 'on' : ''}"></i>`).join('')}<span class="small muted">${prog}/2 sesiones</span></div>
          ${ex.isAlt ? `<div class="small warn-txt">Variante sin ${EQUIP_LABEL[ex.needs]}. Con el material adecuado: ${esc(tr.levels[lv].name)}.</div>` : ''}
          ${(S.struggle[t] || 0) >= 3 ? '<div class="small warn-txt">Llevas varias sesiones lejos del objetivo. Considera bajar un nivel.</div>' : ''}
        </div>
        <details><summary>Ver la escalera completa</summary>
          <ol class="ladder">${tr.levels.map((l, i) => `<li class="${i < lv ? 'done' : i === lv ? 'now' : ''}">${i < lv ? '✓' : i === lv ? '▶' : '○'} ${esc(l.name)} <span class="muted small">${l.sets}×${l.target}${l.type === 'time' ? 's' : ''}</span>${l.milestone ? ' 🏆' : ''}</li>`).join('')}</ol>
          <div class="row"><button class="btn ghost small" data-a="lvl" data-t="${t}" data-d="-1" ${lv === 0 ? 'disabled' : ''}>▼ Bajar nivel</button><button class="btn ghost small" data-a="lvl" data-t="${t}" data-d="1" ${lv === max - 1 ? 'disabled' : ''}>▲ Subir nivel</button></div>
        </details>
      </section>`;
    }).join('')}
  `, 'progress');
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
    <header class="top"><h1>Historial</h1></header>
    <div class="stats">
      <div><b>${st.workouts}</b><span>entrenos</span></div>
      <div><b>${st.totalReps}</b><span>reps</span></div>
      <div><b>${Math.round(st.totalMin / 60 * 10) / 10}</b><span>horas</span></div>
      <div><b>${st.perfect}</b><span>perfectas</span></div>
    </div>
    <section class="card"><b>Entrenos por semana</b>${barChart(weeks, { goal: S.profile.trainingDays.length })}</section>
    <h3>Sesiones</h3>
    ${S.workouts.length ? [...S.workouts].reverse().map(w => w.kind === 'mobility'
      ? `<div class="list-item"><span>🧘</span><div class="grow"><b>Movilidad</b><div class="muted small">${fmtDate(w.date)}</div></div><span class="muted small">+${w.xp}</span></div>`
      : `<a class="list-item" href="#/workout/${w.id}"><span>${C.modeInfo(w.mode).emoji}</span><div class="grow"><b>${C.modeInfo(w.mode).label}</b>${w.perfect ? ' ✨' : ''}<div class="muted small">${fmtDate(w.date)} · ${w.duration} min · ${w.reps} reps</div></div><span class="muted small">+${w.xp}</span></a>`).join('')
      : '<p class="muted">Aún no hay entrenos. El primero es el más importante.</p>'}
  `, 'history');
}

function vWorkout(id) {
  const w = S.workouts.find(x => x.id === id);
  if (!w) { go('history'); return ''; }
  const m = C.modeInfo(w.mode);
  const ck = w.checkin || {};
  return page(`
    <header class="top"><button class="back" data-a="go" data-r="history">‹</button><h2>${fmtDate(w.date)}</h2></header>
    <section class="mode-card mode-${w.mode}"><div class="mode-emoji">${m.emoji}</div><div><b>${m.label}</b><p class="small">${w.duration} min · ${w.sets} series · +${w.xp} XP</p></div></section>
    <section class="card small">Check-in: energía ${ck.energy}/5 · sueño ${ck.sleep}/5 · ganas ${ck.motivation}/5${ck.pain?.length ? ` · molestias: ${ck.pain.map(z => PAIN_ZONES[z]).join(', ')}` : ''}</section>
    ${w.blocks.map(b => `<div class="blk ${b.intent}"><div class="grow">
      <div class="row between"><b>${esc(b.name)}</b>${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ''}</div>
      <div class="set-dots">${b.targets.map((t, i) => `<span class="${(b.logs[i] ?? 0) >= t ? 'hit' : 'miss'}">${b.logs[i] ?? 0}</span>`).join('')}<span class="muted small">obj. ${targetTxt(b)}</span></div>
      ${b.skipped ? '<div class="small warn-txt">Saltado</div>' : b.rpe ? `<div class="small muted">RPE ${b.rpe}</div>` : ''}
    </div></div>`).join('')}
  `);
}

// ---------- Logros ----------

function vMedals() {
  const rank = C.rankFor(S.xp);
  const got = ACHIEVEMENTS.filter(a => S.achievements[a.id]).length;
  return page(`
    <header class="top"><h1>Logros</h1></header>
    <section class="card rank-card"><div class="rank-big">${rank.icon}</div><div class="grow"><b>${rank.name}</b><div class="muted small">${S.xp} XP</div><div class="bar"><i style="width:${Math.round(rank.pct * 100)}%"></i></div><div class="muted small">${rank.next ? `Siguiente: ${rank.next.icon} ${rank.next.name} (${rank.next.xp} XP)` : 'Rango máximo'}</div></div></section>
    <details class="card"><summary>Todos los rangos</summary><ol class="ladder">${RANKS.map(r => `<li class="${S.xp >= r.xp ? 'done' : ''}">${r.icon} ${r.name} <span class="muted small">${r.xp} XP</span></li>`).join('')}</ol></details>
    <h3>Medallas · ${got}/${ACHIEVEMENTS.length}</h3>
    <div class="medals">${ACHIEVEMENTS.map(a => {
      const d = S.achievements[a.id];
      return `<div class="medal ${d ? a.tier : 'locked'}"><span class="medal-ic">${d ? a.icon : '🔒'}</span><b>${esc(a.name)}</b><span class="small">${esc(a.desc)}</span><span class="tier">${d ? `${TIER_LABEL[a.tier]} · ${new Date(d).toLocaleDateString('es-ES')}` : TIER_LABEL[a.tier]}</span></div>`;
    }).join('')}</div>
  `, 'medals');
}

// ---------- Perfil ----------

function vProfile() {
  const p = S.profile;
  const lastW = S.body[S.body.length - 1];
  const bmi = lastW && p.height ? (lastW.weight / ((p.height / 100) ** 2)).toFixed(1) : null;
  const td = C.testDue(S);
  return page(`
    <header class="top"><h1>${esc(p.name)}</h1></header>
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
    <section class="card">
      <b>📅 Días de entreno</b>
      <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button class="${p.trainingDays.includes(i) ? 'on' : ''}" data-a="day" data-v="${i}">${WEEKDAYS[i]}</button>`).join('')}</div>
      <b>🧰 Material</b>
      <label class="toggle"><input type="checkbox" data-eq="bar" ${p.equip.bar ? 'checked' : ''}><span>Barra de dominadas</span></label>
      <label class="toggle"><input type="checkbox" data-eq="dips" ${p.equip.dips ? 'checked' : ''}><span>Paralelas / sillas robustas</span></label>
      <b>🗣️ Tono del coach</b>
      ${seg('tone', p.tone, [['duro', '🔥 Sin piedad'], ['suave', '🤝 Firme pero amable']], 'prof')}
    </section>
    <section class="card">
      <b>🔔 Recordatorios</b>
      <label class="toggle"><input type="checkbox" data-a-change="reminders" ${S.settings.reminders ? 'checked' : ''}><span>Avisarme si no entreno</span></label>
      <label class="field">Hora del aviso<select data-a-change="hour">${[7, 8, 9, 12, 14, 17, 18, 19, 20, 21].map(h => `<option value="${h}" ${S.settings.reminderHour === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label>
      <p class="muted small">Los avisos en segundo plano dependen del navegador (funcionan mejor en Android con la app instalada). Al abrir la app, el coach siempre te dirá lo que piensa.</p>
    </section>
    <section class="card">
      <b>💾 Tus datos</b>
      <p class="muted small">Todo se guarda solo en este dispositivo. Haz copias de seguridad de vez en cuando.</p>
      <div class="row"><button class="btn ghost" data-a="export">Exportar</button><label class="btn ghost">Importar<input type="file" accept="application/json" id="import" hidden></label></div>
      <button class="btn danger small" data-a="reset">${ui.confirm === 'reset' ? '¿Seguro? Toca otra vez para borrar todo' : 'Borrar todos los datos'}</button>
    </section>
  `, 'profile');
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
    <p class="muted">10-12 minutos. Respira lento, sin forzar. Ideal en días de descanso.</p>
    <div class="checklist">${MOBILITY.map((m, i) => `<label class="toggle"><input type="checkbox" data-mob="${i}" ${ui.mob[i] ? 'checked' : ''}><span><b>${esc(m.name)}</b> <span class="muted">· ${esc(m.dur)}</span><br><span class="small muted">${esc(m.desc)}</span></span></label>`).join('')}</div>
    <button class="btn primary big" data-a="mob-done">Registrar sesión (+30 XP)</button>
  `);
}

// ---------- Router ----------

const VIEWS = {
  home: vHome, checkin: vCheckin, preview: vPreview, run: vRun, summary: vSummary, progress: vProgress, history: vHistory,
  workout: vWorkout, medals: vMedals, profile: vProfile, test: vTest, 'test-result': vTestResult, mobility: vMobility,
};

function render() {
  const [name, arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  let html;
  if (!S.profile) html = vOnboarding();
  else if (S.active?.started && name !== 'run' && name !== 'home' && !['progress', 'history', 'medals', 'profile', 'workout'].includes(name)) { go('run'); return; }
  else html = (VIEWS[name] || vHome)(arg);
  if (html) { $app.innerHTML = html; }
  if (name !== 'run') keepAwake(false);
  window.scrollTo(0, 0);
}

// Re-render sin saltar arriba (para selecciones dentro de la misma vista)
function rerender() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

// ---------- Acciones ----------

const actions = {
  go: el => go(el.dataset.r),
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
    S.active = { session: C.buildSession(S, ck), started: false, step: 0, phase: 'warmup' };
    persist();
    go('preview');
  },
  discard: () => { S.active = null; persist(); go('home'); },
  begin: () => {
    Object.assign(S.active, { started: true, startedAt: new Date().toISOString(), step: 0, phase: 'warmup', warm: {} });
    persist();
    go('run');
  },
  resume: () => go('run'),
  pause: () => { persist(); go('home'); },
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
  'hold-start': () => { S.active.holdStart = Date.now(); ui.beeped = false; persist(); rerender(); },
  'hold-stop': () => { ui.cur = Math.floor((Date.now() - S.active.holdStart) / 1000); S.active.holdStart = null; persist(); rerender(); },
  'log-set': () => {
    const a = S.active;
    const steps = C.buildSteps(a.session);
    const st = steps[a.step];
    const b = a.session.blocks[st.b];
    b.logs[st.s] = ui.cur;
    ui.curKey = null;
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
    persist(); rerender();
  },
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
  },
  export: () => exportData(S),
  reset: () => {
    if (ui.confirm !== 'reset') { ui.confirm = 'reset'; rerender(); return; }
    S = defaultState(); ui.confirm = null; ui.ob = null; persist(); go('home');
  },
  'test-save': () => {
    readTestInputs();
    ui.testResult = { ...C.applyTest(S, { ...ui.test }), initial: false };
    ui.test = {};
    persist(); go('test-result');
  },
  'mob-done': () => {
    const fresh = C.logMobility(S);
    S.xp += fresh.length * 50;
    ui.mob = {};
    persist(); go('home');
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
      trainingDays: [...d.days].sort(), equip: d.equip, createdAt: new Date().toISOString(),
    };
    if (+d.weight > 0) S.body.push({ date: new Date().toISOString(), weight: +d.weight });
    ui.testResult = { ...C.applyTest(S, { ...ui.test }, true), initial: true };
    ui.test = {}; ui.ob = null;
    persist();
    navigator.storage?.persist?.();
    go('test-result');
  },
};

function readTestInputs() {
  document.querySelectorAll('[data-test]').forEach(i => { ui.test[i.dataset.test] = i.value === '' ? 0 : +i.value; });
}

$app.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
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
  } else if (t.dataset.warm) {
    S.active.warm = { ...S.active.warm, [t.dataset.warm]: t.checked }; persist();
  } else if (t.dataset.mob) {
    ui.mob[t.dataset.mob] = t.checked;
  } else if (t.dataset.eq) {
    S.profile.equip[t.dataset.eq] = t.checked; persist();
  } else if (t.dataset.aChange === 'reminders') {
    if (t.checked) {
      const ok = await enableReminders();
      if (!ok) { t.checked = false; return; }
    }
    S.settings.reminders = t.checked; persist();
  } else if (t.dataset.aChange === 'hour') {
    S.settings.reminderHour = +t.value; persist();
  } else if (t.id === 'import' && t.files[0]) {
    try {
      S = parseImport(await t.files[0].text());
      persist(); go('home');
    } catch (err) { alert('No se pudo importar: ' + err.message); }
  }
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

function tick() {
  const a = S.active;
  if (!a?.started || !location.hash.startsWith('#/run')) return;
  const el = document.getElementById('elapsed');
  if (el) el.textContent = fmtSecs(Math.floor((Date.now() - new Date(a.startedAt)) / 1000));
  if (a.phase === 'rest') {
    const left = Math.ceil((a.restEnd - Date.now()) / 1000);
    const rc = document.getElementById('rest-count');
    if (rc) rc.textContent = Math.max(0, left);
    if (left <= 0) { beep(); a.phase = 'work'; persist(); render(); }
  }
  if (a.phase === 'work' && a.holdStart) {
    const secs = Math.floor((Date.now() - a.holdStart) / 1000);
    const hc = document.getElementById('hold-count');
    if (hc) hc.innerHTML = `${secs}<small>s</small>`;
    const steps = C.buildSteps(a.session);
    const st = steps[a.step];
    if (!ui.beeped && secs >= a.session.blocks[st.b].targets[st.s]) { ui.beeped = true; beep(); }
  }
}
setInterval(tick, 250);

// ---------- Arranque ----------

window.addEventListener('hashchange', render);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (location.hash.startsWith('#/run')) { keepAwake(true); rerender(); } else if (/^#\/(home)?$/.test(location.hash) || !location.hash) rerender(); } });
if (S.profile) {
  const fresh = C.checkAchievements(S);
  if (fresh.length) { S.xp += fresh.length * 50; persist(); }
}
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW', err));
}
// Mantener el resumen para el service worker al día
if (S.profile) persist();
