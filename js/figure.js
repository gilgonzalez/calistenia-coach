// Figuras de ejercicios: muñeco vectorial en vista lateral, animado entre dos poses.
// Pose (ángulos absolutos en grados; 0 = derecha, 90 = abajo, -90 = arriba; el muñeco mira a la derecha):
//   { x, y,          posición de la cadera
//     t,             tronco (cadera → hombros)
//     h?,            cuello/cabeza (por defecto = t)
//     ua: [cerca, lejos], fa: [..]   brazo y antebrazo
//     th: [..], sh: [..], ft?: [..]  muslo, espinilla, pie (por defecto perpendicular a la espinilla) }
// Escena: viewBox 0 0 200 160 (spec.vb lo cambia), suelo en y = 140. De pie: cadera en y ≈ 73.

const LEN = { torso: 38, neck: 13, head: 8.5, ua: 21, fa: 19, th: 33, sh: 31, ft: 9 };
const GROUND = 140;
const rad = d => (d * Math.PI) / 180;
const step = (p, ang, len) => [p[0] + Math.cos(rad(ang)) * len, p[1] + Math.sin(rad(ang)) * len];
const n = v => Math.round(v * 10) / 10;
const pt = p => `${n(p[0])} ${n(p[1])}`;

export function joints(p) {
  const hip = [p.x, p.y];
  const sho = step(hip, p.t, LEN.torso);
  const head = step(sho, p.h ?? p.t, LEN.neck);
  const J = { hip, sho, head, elbow: [], hand: [], knee: [], ankle: [], toe: [] };
  for (const i of [0, 1]) {
    J.elbow[i] = step(sho, p.ua[i], LEN.ua);
    J.hand[i] = step(J.elbow[i], p.fa[i], LEN.fa);
    J.knee[i] = step(hip, p.th[i], LEN.th);
    J.ankle[i] = step(J.knee[i], p.sh[i], LEN.sh);
    J.toe[i] = step(J.ankle[i], p.ft?.[i] ?? p.sh[i] - 90, LEN.ft);
  }
  return J;
}

// Cinemática inversa de dos huesos: devuelve [ángulo superior, ángulo inferior] para llegar a target.
// bend = 1 dobla la articulación hacia el lado "antihorario" del segmento raíz→objetivo (rodillas adelante de pie).
const deg = r => (r * 180) / Math.PI;
function twoBone(root, target, a, b, bend = 1) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy) || 0.01));
  const phi = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const u = phi - bend * alpha;
  const mid = [root[0] + Math.cos(u) * a, root[1] + Math.sin(u) * a];
  return [deg(u), deg(Math.atan2(target[1] - mid[1], target[0] - mid[0]))];
}

// Pose a partir de puntos: { hip, t, h?, hands?: [cerca, lejos], feet?: [..] (tobillos), eb?: [±1, ±1], kb?: [..], y overrides ua/fa/th/sh/ft }
export function ik(k) {
  const p = { x: k.hip[0], y: k.hip[1], t: k.t };
  if (k.h != null) p.h = k.h;
  const sho = step(k.hip, k.t, LEN.torso);
  p.ua = [0, 0]; p.fa = [0, 0]; p.th = [0, 0]; p.sh = [0, 0];
  for (const i of [0, 1]) {
    if (k.hands) [p.ua[i], p.fa[i]] = twoBone(sho, k.hands[i], LEN.ua, LEN.fa, k.eb?.[i] ?? 1);
    if (k.feet) [p.th[i], p.sh[i]] = twoBone(k.hip, k.feet[i], LEN.th, LEN.sh, k.kb?.[i] ?? 1);
  }
  for (const key of ['ua', 'fa', 'th', 'sh', 'ft']) if (k[key]) p[key] = k[key].map((v, i) => v ?? p[key]?.[i]);
  return p;
}

const line = (a, b, cls) => `<path class="${cls}" d="M${pt(a)}L${pt(b)}"/>`;
const rect = (x, y, w, h, cls) => `<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="2"/>`;

// Material. Cada uno recibe su configuración ({ x, y, w }) y las articulaciones (para lo que va a la mano).
export const PROPS = {
  floor: () => line([6, GROUND], [194, GROUND], 'fp fp-floor'),
  wall: (o) => rect(o.x ?? 182, 8, 10, GROUND - 8, 'fp fp-wall'),
  bar: (o) => {
    const x = o.x ?? 100, y = o.y ?? 8, w = o.w ?? 46;
    return `<g class="fp fp-bar">${line([x - w, y], [x - w, GROUND], 'fp-post')}${line([x + w, y], [x + w, GROUND], 'fp-post')}${line([x - w, y], [x + w, y], 'fp-rod')}</g>`;
  },
  dips: (o) => {
    const x = o.x ?? 100, y = o.y ?? 84, w = o.w ?? 36;
    return `<g class="fp fp-dips">${line([x - w, y], [x - w, GROUND], 'fp-post')}${line([x + w, y], [x + w, GROUND], 'fp-post')}${line([x - w - 6, y], [x + w + 6, y], 'fp-rod')}</g>`;
  },
  bench: (o) => {
    const x = o.x ?? 40, y = o.y ?? 112, w = o.w ?? 46;
    return `<g class="fp fp-bench">${rect(x, y, w, 7, 'fp-top')}${line([x + 5, y + 7], [x + 5, GROUND], 'fp-post')}${line([x + w - 5, y + 7], [x + w - 5, GROUND], 'fp-post')}</g>`;
  },
  box: (o) => {
    const x = o.x ?? 150, y = o.y ?? 118, w = o.w ?? 36;
    return `<g class="fp fp-box">${rect(x, y, w, GROUND - y, 'fp-top')}</g>`;
  },
  chair: (o) => {
    const x = o.x ?? 52, y = o.y ?? 112, w = o.w ?? 30;
    return `<g class="fp fp-chair">${rect(x, y, w, 6, 'fp-top')}${line([x + 3, y + 6], [x + 3, GROUND], 'fp-post')}${line([x + w - 3, y + 6], [x + w - 3, GROUND], 'fp-post')}${line([x + 3, y], [x + 3, y - 38], 'fp-post')}</g>`;
  },
  table: (o) => {
    const x = o.x ?? 96, y = o.y ?? 80, w = o.w ?? 80;
    return `<g class="fp fp-table">${rect(x, y, w, 6, 'fp-top')}${line([x + 6, y + 6], [x + 6, GROUND], 'fp-post')}${line([x + w - 6, y + 6], [x + w - 6, GROUND], 'fp-post')}</g>`;
  },
  door: (o, J) => {
    const x = o.x ?? 176, y = o.y ?? 96;
    const h = J ? J.hand[0] : [x - 30, y];
    return `<g class="fp fp-door">${rect(x, 10, 8, GROUND - 10, 'fp-wall')}<circle class="fp-knob" cx="${x}" cy="${y}" r="3"/>${line([x, y], h, 'fp-towel')}</g>`;
  },
  rings: (o, J) => {
    const h = J ? J.hand[0] : [o.x ?? 120, o.y ?? 70];
    const top = [o.x ?? h[0], 4];
    return `<g class="fp fp-rings">${line(top, [h[0], h[1] - 6], 'fp-strap')}<circle class="fp-ring" cx="${n(h[0])}" cy="${n(h[1] - 2)}" r="6"/></g>`;
  },
  band: (o, J) => {
    const k = J ? J.knee[0] : [100, 100];
    const x = o.x ?? 100, y = o.y ?? 24;
    return `<g class="fp fp-band"><path class="fp-band-l" d="M${pt([x - 8, y])}Q${pt([k[0], k[1] + 14])} ${pt([x + 8, y])}"/></g>`;
  },
};

function body(p, props) {
  const J = joints(p);
  const arm = i => `<path class="${i ? 'f-far' : 'f-near'} f-limb" d="M${pt(J.sho)}L${pt(J.elbow[i])}L${pt(J.hand[i])}"/>`;
  const leg = i => `<path class="${i ? 'f-far' : 'f-near'} f-limb" d="M${pt(J.hip)}L${pt(J.knee[i])}L${pt(J.ankle[i])}L${pt(J.toe[i])}"/>`;
  const pr = (props || []).map(q => {
    const o = typeof q === 'string' ? { k: q } : q;
    return PROPS[o.k] ? PROPS[o.k](o, J) : '';
  });
  // Material detrás del muñeco, salvo lo que se agarra con la mano cercana
  const front = (props || []).map(q => (typeof q === 'string' ? q : q.k)).map(k => k === 'rings' || k === 'band');
  return `${pr.filter((_, i) => !front[i]).join('')}${arm(1)}${leg(1)}${line(J.hip, J.sho, 'f-torso')}<circle class="f-head" cx="${n(J.head[0])}" cy="${n(J.head[1])}" r="${LEN.head}"/>${leg(0)}${arm(0)}${pr.filter((_, i) => front[i]).join('')}`;
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => {
  let d = ((b - a) % 360 + 540) % 360 - 180;
  return a + d * k;
};

export function poseAt(a, b, k) {
  const out = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), t: lerpAng(a.t, b.t, k) };
  if (a.h != null || b.h != null) out.h = lerpAng(a.h ?? a.t, b.h ?? b.t, k);
  for (const key of ['ua', 'fa', 'th', 'sh', 'ft']) {
    if (!a[key] && !b[key]) continue;
    const def = (p, i) => (key === 'ft' ? p.sh[i] - 90 : p[key][i]);
    out[key] = [0, 1].map(i => lerpAng(a[key]?.[i] ?? def(a, i), b[key]?.[i] ?? def(b, i), k));
  }
  return out;
}

const attr = o => JSON.stringify(o).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function figureSVG(spec, { size, animate = false, cls = '' } = {}) {
  const anim = animate && spec.b;
  const vb = spec.vb || [0, 0, 200, 160];
  const dims = size ? ` width="${size}" height="${Math.round((size * vb[3]) / vb[2])}"` : '';
  return `<svg class="fig ${cls}" viewBox="${vb.join(' ')}"${dims} role="img" aria-hidden="true"${anim ? ` data-pose-a="${attr(spec.a)}" data-pose-b="${attr(spec.b)}" data-props="${attr(spec.props || [])}"` : ''}><g class="f-scene">${body(spec.a, spec.props)}</g></svg>`;
}

// Anima todas las figuras con pose b dentro de root. Se detiene sola cuando la figura sale del DOM.
const running = new WeakSet();
export function animateFigures(root) {
  if (typeof window === 'undefined' || !root) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    root.querySelectorAll('svg[data-pose-b]').forEach(svg => {
      svg.querySelector('.f-scene').innerHTML = body(JSON.parse(svg.dataset.poseB), JSON.parse(svg.dataset.props));
    });
    return;
  }
  root.querySelectorAll('svg[data-pose-b]').forEach(svg => {
    if (running.has(svg)) return;
    running.add(svg);
    const a = JSON.parse(svg.dataset.poseA), b = JSON.parse(svg.dataset.poseB), props = JSON.parse(svg.dataset.props);
    const g = svg.querySelector('.f-scene');
    const MOVE = 1600, HOLD = 450, CYCLE = 2 * (MOVE + HOLD);
    const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const t0 = performance.now();
    const frame = now => {
      if (!svg.isConnected) { running.delete(svg); return; }
      const t = (now - t0) % CYCLE;
      let k;
      if (t < HOLD) k = 0;
      else if (t < HOLD + MOVE) k = ease((t - HOLD) / MOVE);
      else if (t < 2 * HOLD + MOVE) k = 1;
      else k = 1 - ease((t - 2 * HOLD - MOVE) / MOVE);
      g.innerHTML = body(poseAt(a, b, k), props);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
