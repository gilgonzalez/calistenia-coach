// El diario como cuaderno: páginas que se pasan con el dedo, el mes y la comparación con la regla.
// Se gestiona solo dentro de su contenedor (atributos data-j) para poder animar sin repintar toda la app.
import * as J from './journal.js';
import * as PDB from './photo-db.js';
import * as MD from './media.js';
import { num } from './challenges.js';
import { TIER_LABEL } from './data.js';
import * as AC from './activities.js';
import * as SP from './sports.js';
import { card as sportCard, align } from './sports-view.js';
import { card as nightCard } from './sleep-view.js';
import * as SL from './sleep.js';
import { dayKey, daysBetween } from './coach.js';
import { EXINFO } from './exinfo.js';
import { figureSVG, animateFigures } from './figure.js';

const v = { tab: 'day', day: null, week: null, month: null, stop: 0, edit: null, busy: false, saving: false };
let ctx = null, root = null, viewer = null;
let d = null; // datos calculados: { st, hl, mk, days }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const at = k => new Date(`${k}T12:00`);
const cap = s => s[0].toUpperCase() + s.slice(1);
const fmt = (k, o) => at(k).toLocaleDateString('es-ES', o);
const monthName = k => fmt(k, { month: 'long' });
const longDay = k => fmt(k, { day: 'numeric', month: 'long' });
const cut = (t, n) => (t.length > n ? `${t.slice(0, n).trim()}…` : t);
const monday = k => J.shift(k, -((at(k).getDay() + 6) % 7));
const WD = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WD_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function compute() {
  const st = ctx.state(), hl = J.highlights(st), mk = J.marks(st, hl);
  d = { st, hl, mk, days: J.days(st, mk) };
}

// ---------- Piezas dibujadas ----------
// Rayas de cinco en cinco. Cada una vale lo justo para que quepan; la cifra exacta va debajo
function tally(n) {
  const u = [1, 5, 10, 25, 50, 100, 250].find(x => n / x < 25) || 500, k = Math.max(1, Math.floor(n / u));
  let x = 2, o = '';
  for (let i = 0; i < k; i++) {
    if (i % 5 === 4) { o += `<path d="M${x - 31} 31 L${x - 2} 11"/>`; x += 9; }
    else { const j = (i * 7) % 4; o += `<path d="M${x + j * 0.5} ${8 + j} L${x - 1 + j * 0.4} ${33 + j * 0.6}"/>`; x += 7.5; }
  }
  return { u, svg: `<svg class="jn-tally" viewBox="0 0 200 44" aria-hidden="true">${o}</svg>` };
}
// Texto de sello en dos líneas parecidas
function twoLines(t) {
  const w = t.split(' ');
  if (w.length < 2) return [t];
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  return cuts.sort((a, b) => Math.max(...a.map(x => x.length)) - Math.max(...b.map(x => x.length)))[0];
}
const burst = (n, r1, r2) => [...Array(n * 2)].map((_, i) => { const a = (Math.PI * i) / n, r = i % 2 ? r2 : r1; return `${(45 + r * Math.sin(a)).toFixed(1)},${(45 - r * Math.cos(a)).toFixed(1)}`; }).join(' ');
function stamp(title, special) {
  const l = twoLines(title), size = Math.min(16, 96 / Math.max(...l.map(x => x.length)) + 2);
  return `<svg class="jn-stamp ${special ? 'special' : ''}" viewBox="0 0 90 90" role="img" aria-label="Sello: ${esc(title)}"><g filter="url(#jn-ink)" fill="none" stroke="currentColor">
    ${special ? `<polygon points="${burst(20, 44, 39)}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="45" cy="45" r="34" stroke-width="1.4"/><path d="M45 14l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="currentColor" stroke="none"/>` : '<circle cx="45" cy="45" r="41" stroke-width="3.5"/><circle cx="45" cy="45" r="35" stroke-width="1.3"/>'}
    ${l.map((x, i) => `<text x="45" y="${((special ? 50 : 45) + size * 0.35 + (i - (l.length - 1) / 2) * (size + 1.5)).toFixed(1)}" text-anchor="middle" fill="currentColor" stroke="none" font-weight="700" font-size="${size.toFixed(1)}">${esc(x)}</text>`).join('')}</g></svg>`;
}
const INK = '<svg width="0" height="0" class="jn-defs" aria-hidden="true"><filter id="jn-ink" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 4.7" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in" result="c"/><feDisplacementMap in="c" in2="n" scale="1.6"/></filter></svg>';

const coachSays = t => `<div class="jn-coach">${ctx.mascot(32)}<p>${esc(t)}</p></div>`;
const figure = exId => (EXINFO[exId]?.pose ? figureSVG(EXINFO[exId].pose, { animate: true }) : '');
const mediaAlt = m => `${m.type === 'video' ? 'Vídeo' : 'Foto'} del ${longDay(m.day)}`;

function mediaCard(m, big) {
  const key = m.type === 'video' ? m.thumb || '' : big ? m.key : m.thumb || m.key;
  return `<button class="jn-ph ${big ? 'big' : ''} ${m.type}" data-j="open" data-id="${esc(m.id)}" aria-label="Abrir: ${esc(mediaAlt(m))}"><span class="jn-in">
    <img data-key="${esc(key)}" alt="">${m.type === 'video' ? `<span class="jn-play">${m.secs ? mmss(m.secs) : 'Vídeo'}</span>` : ''}</span></button>`;
}
const mediaBlock = list => (list.length ? `<div class="jn-media ${list.length > 1 ? 'many' : ''}">${list.map((m, i) => mediaCard(m, i === 0 && list.length % 2 === 1)).join('')}</div>` : '');

// Medalla: insignia de metal pegada en la hoja
const medalCard = m => `<li class="jn-medal ${esc(m.tier)}"><span class="jn-badge"><svg viewBox="0 0 90 90" aria-hidden="true"><polygon points="${burst(14, 44, 38)}"/><circle cx="45" cy="45" r="31"/></svg><i>${m.icon}</i></span><span><b>${esc(m.name)}</b><small>${esc(m.desc)}</small><span class="sr"> Medalla de ${esc((TIER_LABEL[m.tier] || '').toLowerCase())}.</span></span></li>`;
const momentCard = m => (m.kind === 'level'
  ? `<a class="jn-unlock" href="#/ex/${esc(m.exId)}">${figure(m.exId)}<span><b>${esc(m.title)}</b><br>${esc(m.text)}</span></a>`
  : `<div class="jn-flag"><i>${m.icon}</i><span><b>${esc(m.title)}</b><br>${esc(m.text)}</span></div>`);

// ---------- Página de un día ----------
function editor() {
  const e = v.edit;
  const dream = e.kind === 'dream';
  return `<form class="jn-edit ${dream ? 'dream' : ''}"><textarea data-j-text rows="3" maxlength="${J.MAX_TEXT}" aria-label="${dream ? 'Lo que soñaste' : 'Texto de la nota'}" placeholder="${dream ? '¿Qué soñaste?' : '¿Qué quieres recordar?'}">${esc(e.text)}</textarea>
    <div class="jn-acts"><button type="submit" class="on">Guardar</button><button type="button" data-j="edit-cancel">Cancelar</button>${e.id ? `<button type="button" class="del" data-j="note-del">${e.sure ? '¿Seguro?' : 'Borrar'}</button>` : ''}</div></form>`;
}
function actions(live, night) {
  if (!live) return '<div class="jn-gap"></div>';
  if (v.edit && !v.edit.id) return editor();
  return `<div class="jn-acts"><button type="button" data-j="write">Escribir</button>${night ? '' : '<button type="button" data-j="night">Cómo dormí</button>'}<button type="button" data-j="dream">Un sueño</button><label class="${v.saving ? 'wait' : ''}">${v.saving ? 'Guardando…' : 'Foto o vídeo'}<input type="file" accept="image/*,video/*" multiple data-j-file ${v.saving ? 'disabled' : ''}></label></div>`;
}
const noteBlock = (n, live) => (live && v.edit?.id === n.id ? editor()
  : `<div class="jn-note ${n.kind === 'dream' ? 'dream' : ''}">${n.kind === 'dream' ? '<small>☾ Soñé</small>' : ''}<button data-j="edit" data-id="${esc(n.id)}" title="Editar esta nota">${esc(n.text)}</button></div>${n.reply ? coachSays(n.reply) : ''}`);

function sessionBlock(s) {
  const title = `<span class="hl">${esc(s.title)}${s.duration ? `, ${s.duration} min` : ''}</span>`;
  return `<div class="jn-log"><b>${s.mobility ? title : `<a href="#/workout/${esc(s.id)}">${title}</a>`}</b>${s.rows.map(r => `<span>${esc(r.name)}</span><i>${r.sets.join(' ')}${r.unit}</i>`).join('')}</div>${s.comment ? coachSays(s.comment) : ''}`;
}
function challengeBlock(c, m) {
  const t = tally(c.n);
  return `<div class="jn-reto ${c.met || m ? 'met' : ''}">${t.svg}<p>${num(c.n)} ${esc(c.name.toLowerCase())} de ${num(c.goal)}</p>${m ? `<p>${esc(m.short)}</p>` : t.u > 1 ? `<p class="jn-dim">Cada raya son ${t.u}</p>` : ''}${m ? stamp(m.title, true) : c.met ? stamp('Reto cumplido') : ''}</div>`;
}

function dayPage(k, live = true) {
  const p = J.pageOf(d.st, k, d.hl), today = k === dayKey();
  const special = Object.fromEntries(p.moments.filter(m => m.ref).map(m => [m.ref, m]));
  const said = kind => p.notes.some(n => n.kind === kind);
  const felt = p.checkin && [p.checkin.badSleep && !said('sleep') && !p.sleep && 'había dormido mal', p.checkin.pain.length && !said('pain') && `tenía molestias (${p.checkin.pain.join(', ').toLowerCase()})`].filter(Boolean).join(' y ');
  const old = today && !p.notes.length ? J.echo(d.st) : null;
  const top = p.empty || (today && !p.notes.length); // sin nada escrito, lo primero es invitar a escribir
  const writing = live && v.edit && !v.edit.id;
  return `<h2>${cap(fmt(k, { weekday: 'long' }))} ${at(k).getDate()}</h2><p class="jn-date">de ${monthName(k)} de ${k.slice(0, 4)}${today ? ', hoy' : ''}</p>
    ${top ? `${writing ? '' : `<p class="jn-dim">${today ? 'Hoy todavía no has escrito nada.' : 'Esta página está en blanco.'}</p>`}${actions(live, p.sleep)}` : ''}
    ${old ? `<p>${old.months === 12 ? 'Hace un año' : old.months === 1 ? 'Hace un mes' : `Hace ${old.months} meses`} escribiste: «${esc(cut(old.text, 180))}»</p>` : ''}
    ${p.moments.filter(m => !m.ref).map(momentCard).join('')}
    ${p.sleep ? nightCard(p.sleep, `data-j="night" data-day="${k}"`) : ''}
    ${mediaBlock(p.media)}
    ${p.notes.map(n => noteBlock(n, live)).join('')}
    ${felt ? `<p>Antes de entrenar, ${esc(felt)}.</p>` : ''}
    ${p.sessions.map(sessionBlock).join('')}
    ${p.sports.map(a => `${sportCard(a, `data-j="sport" data-id="${esc(a.id)}"`)}${a.note ? `<p>${esc(a.note)}</p>` : ''}${a.reply ? coachSays(a.reply) : ''}`).join('')}
    ${p.tech.map(a => `<div class="jn-log"><b><a href="#/report/${esc(a.id)}"><span class="hl">Técnica: ${esc(a.name)}</span></a></b><span>Nota</span><i>${esc(a.score)} de 100</i></div>`).join('')}
    ${p.challenges.map(c => challengeBlock(c, special[c.id])).join('')}
    ${p.medals.length ? `<ul class="jn-medals ${p.medals.length > 3 ? 'many' : ''}">${p.medals.map(medalCard).join('')}</ul>` : ''}
    ${p.weight != null ? `<p>Peso: ${String(p.weight).replace('.', ',')} kg</p>` : ''}
    ${top ? '' : actions(live, p.sleep)}`;
}

// ---------- Mes ----------
const firstMonth = () => d.days[0].slice(0, 7);
const nextMonth = (ym, n) => J.plusMonths(`${ym}-01`, n).slice(0, 7);

function monthThumbs(ym) {
  const out = {};
  for (const p of d.st.photos || []) { const k = dayKey(p.date); if (k.startsWith(ym) && p.shots[0]) out[k] = p.shots[0].key; }
  for (const x of d.st.journal?.media || []) if (x.day.startsWith(ym)) out[x.day] = x.thumb || (x.type === 'photo' ? x.key : '');
  return out;
}
function monthCell(k, i, thumb) {
  const a = d.mk[k] || {}, today = dayKey();
  const what = [a.s && 'sesión', a.met && 'reto cumplido', a.p && 'foto o vídeo', a.n && 'nota', a.star && 'momento destacado'].filter(Boolean).join(', ');
  return `<button data-j="go" data-day="${k}" class="${a.met ? 'met ' : ''}${d.mk[k] ? '' : 'off '}${k === today ? 'now' : ''}" ${k > today ? 'disabled' : ''} aria-label="${i + 1} de ${monthName(k)}${what ? `: ${what}` : ''}"><b>${i + 1}</b>${a.star ? '<i class="star">★</i>' : ''}${thumb != null ? `<span class="th"><img data-key="${esc(thumb)}" alt=""></span>` : `${a.s ? '<i class="s"></i>' : ''}${a.n ? '<i class="n"></i>' : ''}`}</button>`;
}
function sportsOf(ym) {
  const l = AC.all(d.st).filter(a => dayKey(a.date).startsWith(ym)), best = SP.favourites(l);
  return l.length ? `<h3>Tus deportes</h3><ul class="jn-sports">${SP.totals(l).map(x => `<li><i>${AC.icon(x.sport)}</i><b>${esc(x.sport)}</b><b>${esc(x.count)}</b><span>${esc(x.text)}</span></li>`).join('')}</ul>
    ${best.length ? `<h3>Clases que repetir</h3>${best.map(a => sportCard(a, `data-j="go" data-day="${dayKey(a.date)}"`).replace('Corregir', 'Abrir el día de')).join('')}` : ''}` : '';
}
function sleepOf(ym) {
  const m = SL.month(d.st, ym);
  if (!m) return '';
  const avg = [m.minutes && `${SL.hm(m.minutes)} de media`, m.score != null && `${m.score} puntos de media`].filter(Boolean).join(', ');
  const best = m.nights > 1 ? `<ul class="jn-list"><li><button data-j="go" data-day="${m.best.day}"><i>☾</i><span><b>Tu mejor noche, el día ${at(m.best.day).getDate()}</b><br>${esc(SL.text(m.best))}</span></button></li></ul>` : '';
  return `<h3>Tu sueño</h3><p>${m.nights} ${m.nights === 1 ? 'noche apuntada' : 'noches apuntadas'}${avg ? `: ${avg}` : ''}.</p>${best}`;
}
function monthPage(ym) {
  const [y, m] = ym.split('-').map(Number), gap = (new Date(y, m - 1, 1).getDay() + 6) % 7, now = dayKey().slice(0, 7);
  const keys = [...Array(new Date(y, m, 0).getDate())].map((_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
  const count = f => keys.filter(k => d.mk[k]?.[f]).length;
  const thumbs = monthThumbs(ym), moments = J.monthMoments(d.st, ym, d.hl), act = count('s'), met = count('met');
  const sum = [act && `${act} ${act === 1 ? 'día' : 'días'} de deporte`, met && `${met} con reto cumplido`].filter(Boolean).join(', ');
  return `<div class="jn-mhead"><h2>${cap(monthName(`${ym}-01`))}</h2><span><button data-j="near" data-n="-1" aria-label="Mes anterior" ${ym <= firstMonth() ? 'disabled' : ''}>‹</button><button data-j="near" data-n="1" aria-label="Mes siguiente" ${ym >= now ? 'disabled' : ''}>›</button></span></div>
    <p class="jn-date">${sum || y}</p>
    <div class="jn-cal">${WD.map((x, i) => `<span aria-label="${WD_LONG[i]}">${x}</span>`).join('')}${'<span></span>'.repeat(gap)}${keys.map((k, i) => monthCell(k, i, thumbs[k])).join('')}</div>
    <div class="jn-key"><span><i class="s"></i>Sesión</span><span><i class="r"></i>Reto cumplido</span><span><i class="p"></i>Foto o vídeo</span><span><i class="n"></i>Nota</span></div>
    ${sportsOf(ym)}
    ${sleepOf(ym)}
    ${moments.length ? `<h3>Momentos del mes</h3><ul class="jn-list">${moments.map(x => `<li><button data-j="go" data-day="${x.day}"><i>${x.icon}</i><span><b>Día ${at(x.day).getDate()}: ${esc(x.title)}</b><br>${esc(x.text)}</span></button></li>`).join('')}</ul>` : ''}`;
}

// ---------- Antes y ahora ----------
const sideOf = (x, when) => `<div class="jn-side"><div class="jn-ph"><span class="jn-in">${x.key ? `<img data-key="${esc(x.key)}" alt="Foto: ${esc(when)}">` : figure(x.exId) || '<span class="jn-none">Sin foto</span>'}</span></div><p>${esc(when)}</p></div>`;
function thenParts(r) {
  const s = r.stops[v.stop], c = J.compare(d.st, s), other = s.from.slice(0, 4) !== dayKey().slice(0, 4);
  const name = r.unit === 'month' ? monthName(s.from) : longDay(s.from);
  const gap = daysBetween(s.from, dayKey()), weeks = Math.round(gap / 7);
  const short = k => fmt(k, { day: 'numeric', month: 'short', ...(k.slice(0, 4) === dayKey().slice(0, 4) ? {} : { year: '2-digit' }) });
  return {
    head: `<h2 class="long">${r.unit === 'month' ? 'De' : 'Del'} ${name} a hoy</h2><p class="jn-date">${gap < 60 ? `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}` : `${Math.round(gap / 30.4)} meses`} de diferencia${other ? `, desde ${s.from.slice(0, 4)}` : ''}</p>`,
    pair: sideOf(c.before, c.before.key ? short(c.before.day) : 'entonces') + sideOf(c.now, c.now.key ? short(c.now.day) : 'ahora'),
    rows: `<table class="jn-cmp"><thead><tr><th><span class="sr">Marca</span></th><th>antes</th><th>ahora</th></tr></thead><tbody>${c.rows.map(x => `<tr><th scope="row">${esc(x.label)}</th><td>${x.a}</td><td>${x.b}</td></tr>${x.subA ? `<tr class="names"><td colspan="3">${esc(x.subA)}; ahora, ${esc(x.subB.toLowerCase())}</td></tr>` : ''}`).join('')}</tbody></table>`,
    note: c.note ? `<p>El ${longDay(c.note.day)} escribiste: «${esc(cut(c.note.text, 220))}»</p><div class="jn-acts"><button data-j="go" data-day="${c.note.day}">Abrir esa página</button></div>` : '',
  };
}
function thenPage() {
  const r = d.ruler = J.ruler(d.st, d.days), n = r.stops.length;
  if (!n) return `<h2>Antes y ahora</h2><p class="jn-date">Tu cuaderno acaba de empezar</p><p>A partir del ${longDay(r.ready)} podrás comparar cómo empezaste con cómo estás.</p><p>Hazte una foto hoy: será tu «antes».</p><div class="jn-acts"><a href="#/photos">Hacerme fotos</a></div>`;
  v.stop = Math.min(v.stop, n - 1);
  const t = thenParts(r), step = Math.ceil(n / 6);
  return `<div data-part="head">${t.head}</div><div class="jn-pair" data-part="pair">${t.pair}</div>
    <div class="jn-rule"><svg viewBox="0 0 320 66" preserveAspectRatio="none" aria-hidden="true">${[...Array(51)].map((_, i) => `<path d="M${(19 + i * 5.64).toFixed(1)} 0V${i % 10 ? (i % 5 ? 8 : 13) : 20}"/>`).join('')}</svg>
      ${r.stops.map((s, i) => (i % step ? '' : `<span style="--p:${n === 1 ? 0 : i / (n - 1)}">${esc(s.label)}</span>`)).join('')}
      <input type="range" min="0" max="${n - 1}" value="${v.stop}" data-j-rule aria-label="Fecha con la que comparar" aria-valuetext="${esc(r.stops[v.stop].label)}"></div>
    <div data-part="rows">${t.rows}</div><div data-part="note">${t.note}</div>`;
}

// ---------- Pintar ----------
function leaf(content, over) {
  const e = document.createElement('div');
  e.className = `jn-leaf${over ? ' over' : ''}`;
  e.innerHTML = content;
  hydrate(e);
  return e;
}
function hydrate(el) {
  el.querySelectorAll('img[data-key]').forEach(async img => {
    const miss = () => img.closest('.jn-in, .th')?.classList.add('missing');
    try {
      const u = img.dataset.key && await PDB.photoURL(img.dataset.key);
      if (u) img.src = u; else miss();
    } catch { miss(); }
  });
}

// Página con contenido anterior (-1) o siguiente (1); en «Mes», el mes
function near(n) {
  if (v.tab === 'day') return n < 0 ? d.days.filter(k => k < v.day).pop() : d.days.find(k => k > v.day);
  if (v.tab === 'month') { const ym = nextMonth(v.month, n); return ym >= firstMonth() && ym <= dayKey().slice(0, 7) ? ym : undefined; }
  return undefined;
}

function strip() {
  const el = root.querySelector('.jn-strip'), today = dayKey();
  el.hidden = v.tab !== 'day';
  if (el.hidden) return;
  el.innerHTML = `<button class="go" data-j="near" data-n="-1" aria-label="Página anterior" ${near(-1) ? '' : 'disabled'}>‹</button>${WD.map((w, i) => {
    const k = J.shift(v.week, i), m = d.mk[k] || {};
    return `<button class="d ${m.met ? 'met' : ''} ${d.mk[k] ? '' : 'off'}" data-j="go" data-day="${k}" ${k > today ? 'disabled' : ''} ${k === v.day ? 'aria-current="date"' : ''} aria-label="${WD_LONG[i]} ${longDay(k)}">${w}<b>${at(k).getDate()}</b><span>${m.star ? '<i class="star">★</i>' : ''}${m.s ? '<i class="s"></i>' : ''}${m.p ? '<i class="p"></i>' : ''}${m.n ? '<i class="n"></i>' : ''}</span></button>`;
  }).join('')}<button class="go" data-j="near" data-n="1" aria-label="Página siguiente" ${near(1) ? '' : 'disabled'}>›</button>`;
}

function grow(t) { if (t) { t.style.height = 'auto'; t.style.height = `${Math.ceil(t.scrollHeight / 22) * 22}px`; } }
function draw({ keep = false } = {}) {
  const pages = root.querySelector('.jn-pages'), y = keep ? pages.querySelector('.jn-leaf')?.scrollTop || 0 : 0;
  const l = leaf(v.tab === 'day' ? dayPage(v.day) : v.tab === 'month' ? monthPage(v.month) : thenPage());
  pages.replaceChildren(l);
  align(l);
  l.scrollTop = y;
  root.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.tab === v.tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  strip();
  animateFigures(l);
  grow(l.querySelector('[data-j-text]'));
}

// ---------- Paso de página: hacia delante se levanta la hoja actual; hacia atrás vuelve la anterior desde el lomo ----------
const cur = () => (v.tab === 'day' ? v.day : v.month);
const tilt = (el, a) => { el.style.transform = `rotateY(${a}deg)`; el.style.filter = `brightness(${1 + a / 420})`; };
function begin(k) {
  const fwd = k > cur(), pages = root.querySelector('.jn-pages'), now = pages.querySelector('.jn-leaf');
  const other = leaf(v.tab === 'day' ? dayPage(k, false) : monthPage(k), !fwd);
  if (fwd) { now.classList.add('over'); pages.prepend(other); } else { tilt(other, -100); pages.append(other); }
  align(other);
  return { k, fwd, mv: fwd ? now : other, a: fwd ? 0 : -100 };
}
function settle(t, ok) {
  v.busy = true;
  const here = root, to = (t.fwd ? ok : !ok) ? -100 : 0, from = t.a, ms = calm() ? 1 : 120 + Math.abs(to - from) * 3.2, t0 = performance.now();
  requestAnimationFrame(function step(n) {
    if (here !== root) return; // salió del diario o se volvió a montar
    const x = Math.min(1, Math.max(0, (n - t0) / ms));
    tilt(t.mv, from + (to - from) * (1 - (1 - x) ** 3));
    if (x < 1) { requestAnimationFrame(step); return; }
    v.busy = false;
    if (ok) setCur(t.k);
    draw();
  });
}
function setCur(k) {
  if (v.tab === 'month') { v.month = k; return; }
  v.day = k; v.week = monday(k);
  history.replaceState(null, '', `#/journal/${k}`);
}
function turnTo(k) {
  if (v.busy || !k) return;
  if (k === cur()) { if (v.tab === 'day' && v.week !== monday(k)) { v.week = monday(k); strip(); } return; }
  commitDraft();
  settle(begin(k), true);
}
function openDay(k) {
  if (v.busy) return;
  if (v.tab === 'day') { turnTo(k); return; }
  v.tab = 'day'; setCur(k); draw();
}

// ---------- Notas y archivos ----------
// Lo que se está escribiendo no se pierde al pasar página o salir
function commitDraft() {
  const e = v.edit;
  v.edit = null;
  if (!e || !e.text.trim() || e.text === e.was) return;
  const st = ctx.state();
  const r = e.id ? J.editNote(st, e.id, { text: e.text }) : J.addNote(st, { text: e.text, day: e.day, kind: e.kind || 'anecdote' });
  if (r.error) { ctx.toast(esc(r.out)); return; }
  ctx.persist(); compute();
}

async function addFiles(files) {
  const day = v.day;
  v.saving = true; draw({ keep: true });
  let n = 0;
  for (const f of files) {
    try { await MD.saveFile(ctx.state, f, { day }); n++; ctx.persist(); } catch (e) { ctx.toast(`⚠️ ${esc(e.message)}`); }
  }
  v.saving = false;
  if (n) ctx.toast(n === 1 ? '📔 Guardado en tu diario' : `📔 ${n} archivos guardados en tu diario`);
  if (root && !v.busy) { compute(); draw(); }
}

// ---------- Visor ----------
async function openViewer(id) {
  const m = J.pageOf(d.st, v.day, d.hl).media.find(x => x.id === id);
  if (!m) return;
  const url = await PDB.photoURL(m.key).catch(() => null);
  closeViewer();
  const el = viewer = document.createElement('div');
  el.back = document.activeElement;
  el.className = 'jn-viewer';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', mediaAlt(m));
  el.innerHTML = `<div class="top"><button data-x="close">Cerrar</button>${m.track ? '<a href="#/photos">Ver seguimiento</a>' : '<button data-x="del">Borrar</button>'}</div>
    ${!url ? '<p>Este archivo ya no está en el móvil. Las copias exportadas no incluyen fotos ni vídeos.</p>' : m.type === 'video' ? `<video src="${url}" controls autoplay playsinline></video>` : `<img src="${url}" alt="${esc(mediaAlt(m))}">`}`;
  let sure = false;
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]');
    if (b?.dataset.x === 'close' || e.target === el) { closeViewer(); return; }
    if (b?.dataset.x !== 'del') return;
    if (!sure) { sure = true; b.textContent = 'Toca otra vez para borrar'; return; }
    closeViewer();
    await MD.dropMedia(ctx.state(), [id]);
    ctx.persist();
    refresh();
  });
  document.body.append(el);
  el.querySelector('button').focus();
}
function closeViewer() { if (!viewer) return; const b = viewer.back; viewer.remove(); viewer = null; if (b?.isConnected) b.focus(); }

// ---------- Eventos ----------
const write = () => { const t = root.querySelector('[data-j-text]'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } };
const DO = {
  tab: el => { if (v.busy || el.dataset.tab === v.tab) return; commitDraft(); v.tab = el.dataset.tab; if (v.tab === 'month') v.month = v.day.slice(0, 7); draw(); },
  go: el => openDay(el.dataset.day),
  near: el => turnTo(near(+el.dataset.n)),
  write: () => { v.edit = { id: null, day: v.day, text: '', was: '' }; draw({ keep: true }); write(); },
  dream: () => { v.edit = { id: null, day: v.day, text: '', was: '', kind: 'dream' }; draw({ keep: true }); write(); },
  night: () => { commitDraft(); ctx.editSleep(v.day); },
  edit: el => {
    commitDraft();
    const n = d.st.journal?.notes.find(x => x.id === el.dataset.id);
    if (!n) return;
    v.edit = { id: n.id, day: n.day, text: n.text, was: n.text, kind: n.kind };
    draw({ keep: true }); write();
  },
  'edit-cancel': () => { v.edit = null; draw({ keep: true }); },
  'note-del': () => {
    if (!v.edit.sure) { v.edit.sure = true; draw({ keep: true }); return; }
    J.removeNote(ctx.state(), v.edit.id);
    v.edit = null; ctx.persist(); refresh();
  },
  open: el => openViewer(el.dataset.id),
  sport: el => { commitDraft(); ctx.editSport(el.dataset.id); },
};

function wire(el) {
  const pages = el.querySelector('.jn-pages'), week = el.querySelector('.jn-strip');
  let drag = null, sx = null, moved = false; // moved: el toque ha sido un arrastre, no una pulsación
  const wasDrag = () => { moved = true; setTimeout(() => { moved = false; }, 60); };

  el.addEventListener('click', e => {
    if (moved) { e.preventDefault(); return; }
    const b = e.target.closest('[data-j]');
    if (b && !b.disabled) DO[b.dataset.j]?.(b);
  });
  el.addEventListener('submit', e => {
    e.preventDefault();
    if (!v.edit?.text.trim()) { ctx.toast('Escribe algo antes de guardar.'); return; }
    commitDraft(); draw({ keep: true });
  });
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-j-text]')) { v.edit.text = t.value; grow(t); }
    if (!t.matches('[data-j-rule]') || +t.value === v.stop) return;
    v.stop = +t.value;
    t.setAttribute('aria-valuetext', d.ruler.stops[v.stop].label);
    for (const [k, h] of Object.entries(thenParts(d.ruler))) { const box = el.querySelector(`[data-part="${k}"]`); box.innerHTML = h; hydrate(box); animateFigures(box); }
  });
  el.addEventListener('change', e => { if (e.target.matches('[data-j-file]') && e.target.files.length) addFiles([...e.target.files]); });
  el.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.matches('textarea, input')) return;
    const dir = e.key === 'ArrowLeft' ? -1 : 1;
    if (!e.target.matches('[role=tab]')) { turnTo(near(dir)); return; }
    const all = [...el.querySelectorAll('[role=tab]')], n = all[(all.indexOf(e.target) + dir + all.length) % all.length];
    DO.tab(n); n.focus();
  });

  // Arrastrar la hoja
  pages.addEventListener('pointerdown', e => { if (v.tab !== 'then' && !v.busy && !v.edit && !e.button) drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  pages.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = Math.abs(e.clientY - drag.y);
    if (!drag.t) {
      if (Math.max(Math.abs(dx), dy) < 10) return;
      const k = dy < Math.abs(dx) && near(dx < 0 ? 1 : -1);
      if (!k) { drag = null; return; }
      drag.t = begin(k);
      pages.setPointerCapture(e.pointerId);
    }
    drag.p = Math.max(0, Math.min(1, (drag.t.fwd ? -dx : dx) / pages.clientWidth));
    drag.t.a = drag.t.fwd ? -100 * drag.p : -100 + 100 * drag.p;
    tilt(drag.t.mv, drag.t.a);
  });
  const end = e => { if (drag?.t) { wasDrag(); settle(drag.t, e.type === 'pointerup' && drag.p > 0.2); } drag = null; };
  pages.addEventListener('pointerup', end);
  pages.addEventListener('pointercancel', end);
  pages.addEventListener('dragstart', e => e.preventDefault());

  // Deslizar la semana sin cambiar de página
  week.addEventListener('pointerdown', e => { sx = e.clientX; });
  week.addEventListener('pointerup', e => {
    const dx = sx == null ? 0 : e.clientX - sx;
    sx = null;
    if (Math.abs(dx) < 40) return;
    wasDrag();
    const w = J.shift(v.week, dx > 0 ? -7 : 7);
    if (w > monday(dayKey()) || w < monday(d.days[0])) return;
    v.week = w; strip();
  });
}

export const shell = '<main class="jn" id="jn"></main>';
export const current = () => (v.tab === 'day' ? `la página del ${v.day} de su diario` : v.tab === 'month' ? 'el mes en su diario' : 'la comparación entre antes y ahora de su diario');
export const goToday = () => { v.day = null; v.week = null; v.tab = 'day'; };
// Tras un cambio hecho fuera (el chat), se repinta sin perder lo que se está escribiendo
export function refresh() { if (root && !v.busy) { compute(); draw({ keep: true }); } }
export function leave() { if (!root) return; commitDraft(); closeViewer(); document.body.classList.remove('jn-on'); root = null; v.busy = false; }

// arg: un día, «month» o «then». Sin arg, sigue donde estaba (la primera vez, hoy)
export function mount(el, arg, c) {
  ctx = c; root = el; v.busy = false;
  compute();
  const today = dayKey();
  if (arg === 'month' || arg === 'then') v.tab = arg;
  else if (J.validDay(arg) && arg <= today) { v.tab = 'day'; v.day = arg; v.week = monday(arg); }
  if (!v.day || v.day > today) v.day = today;
  v.week ||= monday(v.day);
  v.month ||= v.day.slice(0, 7);
  document.body.classList.add('jn-on');
  el.innerHTML = `${INK}<div class="jn-tabs" role="tablist" aria-label="Apartados del diario">${[['day', 'Días'], ['month', 'Mes'], ['then', 'Antes y ahora']].map(([k, l]) => `<button role="tab" data-j="tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div class="jn-book"><div class="jn-pages"></div></div><div class="jn-strip"></div>`;
  wire(el);
  draw();
}
