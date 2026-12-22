// Fichas de deporte: cada una es un papel distinto pegado en la página. También las preguntas y el formulario para corregir.
import * as SP from './sports.js';
import * as AC from './activities.js';
import { dayKey } from './coach.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');

// ---------- Piezas ----------
const dots = n => `<span class="sp-dots" role="img" aria-label="${n} de 3, ${AC.LEVELS[n]}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const cell = (v, label) => `<div><b>${v}</b>${label}</div>`;
// Datos bajo el dibujo: solo los que hay, los cuatro primeros
function data(a, first = [], skip = []) {
  const l = [...first, cell(`${a.minutes} min`, 'duración'), a.level && cell(dots(a.level), 'intensidad'),
    a.pulse ? cell(a.pulse, 'pulso medio') : a.pulseMax && cell(a.pulseMax, 'pulso máximo'), a.km && !skip.includes('km') && cell(`${SP.dec(a.km)} km`, 'distancia'), a.kcal && cell(a.kcal, 'kcal')].filter(Boolean);
  return `<div class="sp-data">${l.slice(0, 4).join('')}</div>`;
}
const badge = a => (a.result ? `<span class="sp-res ${a.result}">${SP.RESULTS[a.result]}</span>` : '');
const top = (title, sub, a) => `<div class="sp-top"><div><h4>${esc(title)}</h4>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${badge(a)}</div>`;
const lines = l => l.map(x => `<span>${esc(x)}</span>`).join('');
const ball = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="#fff" stroke="#1b2347" stroke-width="1.6"/><path d="M10 6l3.6 2.7-1.4 4.2H7.8L6.4 8.7z" fill="#1b2347"/><path d="M10 6V1.6M13.6 8.7l4.2-1.4M12.2 12.9l2.6 3.6M7.8 12.9l-2.6 3.6M6.4 8.7L2.2 7.3" stroke="#1b2347" stroke-width="1.3"/></svg>';

// ---------- Fichas ----------
function padel(a) {
  if (a.mode === 'class') return `<div class="sp board"><small>Clase de pádel</small><h4>${esc(cap(a.topic) || 'Clase')}</h4><small>${a.teacher ? `con ${esc(a.teacher)}, ` : ''}${a.minutes} min</small>
    <svg viewBox="0 0 120 70" aria-hidden="true"><path d="M4 5C40 3 80 4 116 5c1 20 0 40 0 60-37 1-75 1-112 0C3 45 4 25 4 5M60 4v61M24 5v60M96 5v60M24 35h72"/><path class="go" d="M34 52c12-24 34-32 52-30m-9-6 9 6-7 8"/></svg>${a.level ? `<div class="sp-chalk">${dots(a.level)}</div>` : ''}</div>`;
  const w = (a.sets || []).map(([x, y]) => x - y), nums = i => (a.sets || []).map((s, n) => `<b class="${(i ? -w[n] : w[n]) > 0 ? 'w' : ''}">${s[i]}</b>`).join('');
  return `<div class="sp tape">${top(a.sport, a.mode ? 'Partido amistoso' : '', a)}
    <div class="sp-court ${!a.sets ? 'bare' : a.sets.length > 3 ? 'many' : ''}"><svg viewBox="0 0 300 142" preserveAspectRatio="none" aria-hidden="true"><path d="${a.sets ? 'M0 9H300M0 133H300M136 9V133' : 'M0 20H300M0 122H300M150 20V122'}"/><path class="net" d="M0 71H300"/></svg>
    <div class="side"><p>${a.rivals ? lines(a.rivals.slice(0, 2)) : a.sets ? '<span>Rivales</span>' : ''}</p><div>${nums(1)}</div></div><div class="side"><p>${lines(['Tú', ...(a.partners || []).slice(0, 2)])}</p><div>${nums(0)}</div></div></div>${data(a)}</div>`;
}
function football(a) {
  const goals = a.goals ? cell(`<span class="sp-balls">${a.goals <= 2 ? ball.repeat(a.goals) : `${ball}${a.goals}`}</span>`, a.goals === 1 ? 'gol' : 'goles') : '';
  const assists = a.assists ? cell(a.assists, a.assists === 1 ? 'asistencia' : 'asistencias') : '';
  if (a.mode === 'competition') return `<div class="sp tape">${top(a.sport, [a.round || 'Competición', a.position].filter(Boolean).join(', '), a)}
    <div class="sp-pitch"><svg viewBox="0 0 300 142" preserveAspectRatio="none" aria-hidden="true"><path d="M150 0V142M0 36H26V106H0M300 36H274V106H300"/><ellipse cx="150" cy="71" rx="50" ry="50"/></svg>
    <span>Nosotros</span><b>${a.score ? a.score.join(' – ') : ''}</b><span>${esc(a.rivals ? a.rivals.join(' ') : 'Rival')}</span></div>${data(a, [goals, assists].filter(Boolean))}</div>`;
  const facts = [a.goals && SP.n1(a.goals, 'gol', 'goles'), a.assists && SP.n1(a.assists, 'asistencia'), a.level && `intensidad ${a.level} de 3`, a.pulse && `pulso medio ${a.pulse}`, a.position && a.position.toLowerCase()].filter(Boolean).join(', ');
  return `<div class="sp sketch"><svg viewBox="0 0 304 132" aria-hidden="true"><path d="M5 7C90 3 210 6 299 5c2 40-1 84 0 121C200 130 95 126 6 128 3 88 7 46 5 7M152 6c2 40-1 82 0 121M6 40c10-1 18 0 25 1 0 17 1 34-1 51-8 1-16 0-24 1M298 41c-9-1-17 0-25 0-1 17 1 34 0 51 8 2 17 0 25 1M152 40c17-1 28 11 28 26s-12 27-28 27-28-12-28-27 11-27 30-25"/>${a.score ? '' : '<path class="go" d="M55 30l10 10m0-10-10 10M85 84l10 10m0-10-10 10M70 90c14-22 22-34 42-40m-8-3 8 3-5 7"/><circle cx="215" cy="42" r="6"/><circle cx="236" cy="88" r="6"/>'}</svg>
    ${a.score ? `<div class="n"><b>${a.score[0]}</b><b>${a.score[1]}</b></div>` : ''}<p>${a.mode ? 'Pachanga' : esc(a.sport)}${a.partners ? ` con ${esc(SP.nameList(a.partners))}` : ''}, ${a.minutes} min</p>${facts || (a.result && !a.score) ? `<p>${esc(cap([a.result && !a.score && SP.RESULTS[a.result].toLowerCase(), facts].filter(Boolean).join(', ')))}</p>` : ''}</div>`;
}
const spinning = a => `<div class="sp ticket"><div class="m"><small>${a.title ? 'Spinning' : 'Entrada'}</small><h4>${esc(a.title || 'Spinning')}</h4>${a.teacher ? `<small>con ${esc(a.teacher)}</small>` : ''}${a.rating ? `<div class="sp-stars" role="img" aria-label="${a.rating} de 5 estrellas">${'★'.repeat(a.rating)}<i>${'★'.repeat(5 - a.rating)}</i></div>` : ''}${a.level ? `<small class="lv">Intensidad ${dots(a.level)}</small>` : ''}</div>
  <div class="s">${cell(a.minutes, 'minutos')}${a.km ? cell(SP.dec(a.km), 'km') : a.watts ? cell(a.watts, 'vatios') : ''}${a.pulse ? cell(a.pulse, 'pulso medio') : ''}</div></div>`;
function hiit(a) {
  const n = Math.min(a.rounds || 0, 30), on = a.work || 2, off = a.work ? a.rest || 0 : 1;
  return `<div class="sp tape">${top('HIIT', cap(SP.interval(a)), a)}${n ? `<div class="sp-bars" aria-hidden="true">${`<i style="flex:${on}"></i>${off ? `<i class="r" style="flex:${off}"></i>` : ''}`.repeat(n)}</div>` : ''}${data(a)}${a.exercises ? `<p class="sp-foot">${esc(cap(a.exercises.join(', ').toLowerCase()))}</p>` : ''}</div>`;
}
const other = a => `<div class="sp tape plain"><div class="sp-top"><div><h4>${esc(a.sport)}</h4>${a.title || a.partners || a.teacher ? `<small>${esc([a.title, (a.partners || a.teacher) && `con ${SP.nameList(a.partners || [a.teacher])}`].filter(Boolean).join(', '))}</small>` : ''}</div><i class="ic">${AC.icon(a.sport)}</i></div>${data(a, a.km ? [cell(`${SP.dec(a.km)} km`, 'distancia'), /corr|run|carrera|trail|camin|sender/i.test(a.sport) && cell(SP.pace(a), 'por km')].filter(Boolean) : [], ['km'])}</div>`;
const DRAW = { padel, football, spinning, hiit, other };
// edit: atributos del botón que abre el formulario
export const card = (a, edit = '') => `<div class="sp-box">${DRAW[SP.kindOf(a.sport)](a)}${edit ? `<button class="sp-edit" ${edit} aria-label="Corregir ${esc(a.sport)}: ${esc(AC.text(a))}"></button>` : ''}</div>`;

// La página va en renglones de 22 px: cada ficha ocupa un número entero de ellos
export const align = root => root.querySelectorAll('.sp-box, .sl-box').forEach(b => { b.style.marginBottom = ''; const h = b.offsetHeight; if (h) b.style.marginBottom = `${22 + ((22 - (h % 22)) % 22)}px`; });

// ---------- Preguntas bajo la ficha del chat ----------
export function askBlock(a, all, err = '') {
  const q = SP.question(a, all);
  if (!q) return '';
  const at = `data-id="${esc(a.id)}" data-q="${q.id}"`;
  return `<div class="sp-ask"><p>${esc(q.ask)}</p>
    <div class="${q.stars ? 'sp-rate' : 'quick'}">${q.options.map((o, i) => `<button data-a="sp-ans" ${at} data-v="${esc(o.v)}" ${q.stars ? `aria-label="${i + 1} de 5"` : ''}>${esc(o.label)}</button>`).join('')}</div>
    ${q.place ? `<form data-sp-ans ${at}><input name="v" autocomplete="off" maxlength="120" ${q.num ? 'inputmode="numeric"' : ''} placeholder="${esc(q.place)}" aria-label="${esc(q.ask)}"><button class="btn ghost small">Guardar</button></form>` : ''}
    ${err ? `<p class="warn-txt small" role="alert">${esc(err)}</p>` : ''}
    <div class="sp-skip"><button data-a="sp-skip" ${at}>Saltar</button>${q.more ? `<button data-a="sp-skip" data-all="1" ${at}>Terminar</button>` : ''}</div></div>`;
}

// ---------- Formulario para corregir ----------
const T = (n, l, o = {}) => ({ n, l, ...o });
const NUM = { num: 1 };
const FORM = {
  mode: T('mode', 'Tipo'), sets: T('sets', 'Sets, los tuyos primero', { ph: '6-4 6-3' }), score: T('score', 'Marcador, el vuestro primero', { ph: '4-2' }), result: T('result', 'Resultado'),
  partners: T('partners', 'Con quién'), rivals: T('rivals', 'Contra quién'), topic: T('topic', 'De qué iba'), teacher: T('teacher', 'Profesor o profesora'), title: T('title', 'Nombre de la sesión'), round: T('round', 'Liga o jornada'), position: T('position', 'Posición'),
  goals: T('goals', 'Goles', NUM), assists: T('assists', 'Asistencias', NUM), rating: T('rating', 'Cuánto te gustó'), km: T('km', 'Kilómetros', { dec: 1 }), watts: T('watts', 'Vatios medios', NUM),
  rounds: T('rounds', 'Rondas', NUM), work: T('work', 'Trabajo (s)', NUM), rest: T('rest', 'Descanso (s)', NUM), exercises: T('exercises', 'Ejercicios'),
  pulse: T('pulse', 'Pulso medio', NUM), pulseMax: T('pulseMax', 'Pulso máximo', NUM), kcal: T('kcal', 'Calorías', NUM),
};
const LISTS = ['partners', 'rivals', 'exercises'], PAIRS = ['sets', 'score'];
const show = (f, x) => (x == null ? '' : f === 'sets' ? SP.setsText(x) : f === 'score' ? x.join('-') : LISTS.includes(f) ? x.join(', ') : f === 'km' ? SP.dec(x) : x);
const select = (n, l, opts, val) => `<label>${l}<select name="${n}"><option value="">Sin indicar</option>${opts.map(([v, t]) => `<option value="${v}" ${String(val ?? '') === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
function field(f, a) {
  const x = FORM[f], val = a[f];
  if (f === 'mode') return select(f, x.l, Object.entries(SP.MODES[SP.kindOf(a.sport)]), val);
  if (f === 'result') return select(f, x.l, Object.entries(SP.RESULTS), val);
  if (f === 'rating') return select(f, x.l, [1, 2, 3, 4, 5].map(n => [n, '★'.repeat(n)]), val);
  return `<label>${x.l}<input name="${f}" value="${esc(show(f, val))}" autocomplete="off" ${x.num ? 'inputmode="numeric"' : x.dec ? 'inputmode="decimal"' : ''} ${x.ph ? `placeholder="${x.ph}"` : ''}></label>`;
}
// Lee el formulario: { datos } o { error }
export function read(raw, sport) {
  const out = {}, bad = l => ({ error: `Revisa «${l}».` });
  for (const [f, v0] of Object.entries(raw)) {
    const v = String(v0).trim(), x = FORM[f];
    if (!x || !v) continue;
    let val = v;
    if (x.num || f === 'rating') { val = Number(v); if (!Number.isInteger(val)) return bad(x.l); }
    else if (x.dec) { val = Number(v.replace(',', '.')); if (!(val > 0)) return bad(x.l); }
    else if (PAIRS.includes(f)) { const m = v.split(/[\s,;]+/).map(s => s.match(/^(\d{1,2})[-–:](\d{1,2})$/)); if (m.some(s => !s) || (f === 'score' && m.length !== 1)) return bad(x.l); val = m.map(s => [+s[1], +s[2]]); if (f === 'score') [val] = val; }
    else if (LISTS.includes(f)) val = SP.splitNames(v);
    const got = SP.details(sport, { mode: raw.mode, [f]: val });
    if (got[f] === undefined) return bad(x.l);
    out[f] = val;
  }
  return out;
}

let open = null;
export function closeEditor() { if (!open) return; const b = open.back; open.remove(); open = null; if (b?.isConnected) b.focus(); }
export const editing = () => !!open;
// save(datos) devuelve { error, out } si no vale; del() borra
export function openEditor(a, { save, del }) {
  closeEditor();
  const el = open = document.createElement('div');
  el.back = document.activeElement;
  el.className = 'sheet-ov sp-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sp-t');
  let cur = { ...a }, sure = false;
  const paint = (err = '') => {
    const own = SP.fieldsFor(SP.kindOf(cur.sport), cur.mode);
    el.innerHTML = `<div class="sheet-bg" data-x="close"></div><form class="sheet" novalidate><div class="bz-grab"></div>
      <div class="row between"><h2 id="sp-t">${AC.icon(cur.sport)} Corregir</h2><button type="button" class="icon-btn" data-x="close" aria-label="Cerrar">✕</button></div>
      <div class="sp-form">${SP.kindOf(cur.sport) in SP.MODES ? field('mode', cur) : ''}<label>Deporte<input name="sport" value="${esc(cur.sport)}" maxlength="40"></label><label>Día<input type="date" name="date" value="${cur.day || dayKey(cur.date)}" max="${dayKey()}"></label><label>Minutos<input name="minutes" inputmode="numeric" value="${esc(cur.minutes)}"></label>
      ${select('level', 'Intensidad', Object.entries(AC.LEVELS).map(([v, l]) => [v, cap(l)]), cur.level)}${own.filter(f => f !== 'mode').map(f => field(f, cur)).join('')}
      <label class="wide">Sensaciones<textarea name="note" rows="2" maxlength="240">${esc(cur.note)}</textarea></label></div>
      <p class="warn-txt small" role="alert">${esc(err)}</p>
      <button class="btn primary big">Guardar</button><button type="button" class="btn ghost big sp-del" data-x="del">Borrar del diario</button></form>`;
  };
  const values = () => Object.fromEntries(new FormData(el.querySelector('form')));
  // Al cambiar el tipo o el deporte cambian los campos, sin perder lo escrito
  el.addEventListener('change', e => {
    if (!['mode', 'sport'].includes(e.target.name)) return;
    const r = values(), name = e.target.name, got = read(r, r.sport || cur.sport);
    cur = { ...cur, ...(got.error ? {} : got), sport: r.sport.trim() || cur.sport, mode: r.mode || undefined, day: r.date, minutes: r.minutes, level: r.level, note: r.note };
    if (!SP.MODES[SP.kindOf(cur.sport)]?.[cur.mode]) delete cur.mode;
    paint(); el.querySelector(`[name="${name}"]`)?.focus();
  });
  el.addEventListener('submit', e => {
    e.preventDefault();
    const r = values(), fail = t => { el.querySelector('[role=alert]').textContent = t; }, minutes = Number(r.minutes);
    if (r.sport.trim().length < 2) return fail('Escribe el deporte.');
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 900) return fail('Revisa los minutos.');
    const own = read(r, r.sport);
    if (own.error) return fail(own.error);
    const res = save({ ...own, sport: r.sport, minutes, level: r.level ? +r.level : null, date: r.date || undefined, note: r.note.trim() });
    if (res?.error) return fail(res.out);
    closeEditor();
  });
  el.addEventListener('click', e => {
    const x = e.target.closest('[data-x]');
    if (x?.dataset.x === 'close') closeEditor();
    if (x?.dataset.x === 'del') { if (!sure) { sure = true; x.textContent = 'Toca otra vez para borrar'; return; } closeEditor(); del(); }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeEditor(); } });
  paint();
  document.body.append(el);
  el.querySelector('.icon-btn').focus();
}
