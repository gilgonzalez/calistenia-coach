// La noche dibujada: un papel azul noche con la puntuación, las fases y los despertares. Solo se dibuja lo que hay.
// También el formulario para apuntarla o corregirla.
import * as SL from './sleep.js';
import { dayKey } from './coach.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PHASES = [['deep', 'Profundo'], ['light', 'Ligero'], ['rem', 'REM'], ['awake', 'Despierto']];

function ring(score) {
  const r = 24, len = 2 * Math.PI * r, tone = ['', 'bad', 'bad', 'mid', 'good', 'good'][SL.rating({ score })];
  return `<div class="sl-ring ${tone}" role="img" aria-label="Puntuación ${score} de 100"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="${r}"/><circle class="on" cx="30" cy="30" r="${r}" stroke-dasharray="${(len * score / 100).toFixed(1)} ${len.toFixed(1)}"/></svg><b>${score}</b><small>puntos</small></div>`;
}
// Unas estrellas fijas para el cielo
const SKY = '<svg class="sl-sky" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><circle cx="18" cy="12" r="1.2"/><circle cx="64" cy="40" r=".9"/><circle cx="120" cy="9" r="1.1"/><circle cx="168" cy="30" r=".8"/><circle cx="212" cy="14" r="1.3"/><circle cx="250" cy="44" r=".9"/><circle cx="288" cy="20" r="1"/></svg>';

export function card(n, edit = '') {
  const have = PHASES.filter(([f]) => n[f] != null && n[f] > 0), total = have.reduce((t, [f]) => t + n[f], 0);
  const times = n.bed && n.up ? `${n.bed} a ${n.up}` : n.bed ? `a la cama a las ${n.bed}` : n.up ? `en pie a las ${n.up}` : '';
  const foot = [n.wakes != null && (n.wakes ? `${n.wakes === 1 ? 'Un despertar' : `${n.wakes} despertares`}` : 'Sin despertares')].filter(Boolean);
  const label = `Noche: ${SL.text(n)}`;
  return `<div class="sl-box"><div class="sl">${SKY}
    <div class="sl-top"><div><small>☾ Noche${times ? `, ${esc(times)}` : ''}</small><h4>${n.minutes ? SL.hm(n.minutes) : 'Sin horas'}</h4>${foot.length ? `<small>${foot.join(', ')}</small>` : ''}</div>${n.score != null ? ring(n.score) : ''}</div>
    ${have.length > 1 ? `<div class="sl-bar" aria-hidden="true">${have.map(([f]) => `<i class="${f}" style="flex:${n[f]}"></i>`).join('')}</div>` : ''}
    ${have.length ? `<div class="sl-legend">${have.map(([f, l]) => `<span><i class="${f}"></i>${l} <b>${SL.hm(n[f])}</b>${have.length > 1 && total ? ` <em>${Math.round((n[f] / total) * 100)} %</em>` : ''}</span>`).join('')}</div>` : ''}
    ${n.note ? `<p class="sl-note">${esc(n.note)}</p>` : ''}
  </div>${edit ? `<button class="sp-edit" ${edit} aria-label="Corregir. ${esc(label)}"></button>` : ''}</div>`;
}

// ---------- Formulario ----------
const show = m => (m == null ? '' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
// «7:20», «7h20», «7 h», «440»; con big, una cifra pequeña son horas (7 → 7 h)
export function dur(v, big = false) {
  const t = String(v).trim().toLowerCase().replace(',', '.');
  if (!t) return null;
  let m = t.match(/^(\d{1,2})\s*[:h.]\s*(\d{1,2})?\s*(?:m|min)?$/);
  if (m && (t.includes(':') || t.includes('h'))) return +m[1] * 60 + +(m[2] || 0);
  m = t.match(/^(\d+(?:\.\d+)?)\s*(h|min|m)?$/);
  if (!m) return NaN;
  const x = +m[1];
  return m[2] === 'h' || (!m[2] && big && x <= 16) ? Math.round(x * 60) : Number.isInteger(x) ? x : NaN;
}
const FORM = [['minutes', 'Tiempo dormido', '7:20'], ['score', 'Puntuación', '0 a 100'], ['deep', 'Profundo', '1:10'], ['light', 'Ligero', '4:00'], ['rem', 'REM', '1:30'], ['awake', 'Despierto', '0:20'], ['wakes', 'Despertares', '2']];
const DUR = ['minutes', 'deep', 'light', 'rem', 'awake'];

// Lee el formulario: { datos } o { error }
export function read(raw) {
  const out = {};
  for (const [f, l] of FORM) {
    const v = String(raw[f] ?? '').trim();
    if (!v) continue;
    const x = DUR.includes(f) ? dur(v, f === 'minutes') : Number(v);
    if (!Number.isInteger(x) || SL.clean({ [f]: x })[f] === undefined) return { error: `Revisa «${l}».` };
    out[f] = x;
  }
  for (const f of ['bed', 'up']) if (raw[f]) out[f] = raw[f];
  if (raw.note?.trim()) out.note = raw.note.trim();
  if (!Object.keys(out).length) return { error: 'Apunta al menos un dato.' };
  return out;
}

let open = null;
export function closeEditor() { if (!open) return; const b = open.back; open.remove(); open = null; if (b?.isConnected) b.focus(); }
// n: la noche, o { day } para una nueva. save(datos con date) devuelve { error, out } si no vale; del() la borra
export function openEditor(n, { save, del }) {
  closeEditor();
  const el = open = document.createElement('div');
  el.back = document.activeElement;
  el.className = 'sheet-ov sp-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sl-t');
  const isNew = !n.id;
  let sure = false;
  el.innerHTML = `<div class="sheet-bg" data-x="close"></div><form class="sheet" novalidate><div class="bz-grab"></div>
    <div class="row between"><h2 id="sl-t">😴 ${isNew ? 'Cómo dormiste' : 'Corregir la noche'}</h2><button type="button" class="icon-btn" data-x="close" aria-label="Cerrar">✕</button></div>
    <p class="small muted">Copia lo que te dé tu reloj; lo que no tengas, déjalo en blanco. Las horas, así: 7:20.</p>
    <div class="sp-form"><label>Me desperté el<input type="date" name="date" value="${n.day}" max="${dayKey()}"></label>
    ${FORM.map(([f, l, ph]) => `<label>${l}<input name="${f}" value="${esc(DUR.includes(f) ? show(n[f]) : n[f])}" autocomplete="off" inputmode="${DUR.includes(f) ? 'text' : 'numeric'}" placeholder="${ph}"></label>`).join('')}
    <label>A la cama<input type="time" name="bed" value="${esc(n.bed || '')}"></label><label>En pie<input type="time" name="up" value="${esc(n.up || '')}"></label>
    <label class="wide">Cómo te has levantado<textarea name="note" rows="2" maxlength="240">${esc(n.note || '')}</textarea></label></div>
    <p class="warn-txt small" role="alert"></p>
    <button class="btn primary big">Guardar</button>${isNew ? '' : '<button type="button" class="btn ghost big sp-del" data-x="del">Borrar la noche</button>'}</form>`;
  el.addEventListener('submit', e => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(el.querySelector('form'))), fail = t => { el.querySelector('[role=alert]').textContent = t; };
    const got = read(raw);
    if (got.error) return fail(got.error);
    const res = save({ ...got, date: raw.date || n.day });
    if (res?.error) return fail(res.out);
    closeEditor();
  });
  el.addEventListener('click', e => {
    const x = e.target.closest('[data-x]');
    if (x?.dataset.x === 'close') closeEditor();
    if (x?.dataset.x === 'del') { if (!sure) { sure = true; x.textContent = 'Toca otra vez para borrar'; return; } closeEditor(); del(); }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeEditor(); } });
  document.body.append(el);
  el.querySelector('input[name="minutes"]').focus();
}
