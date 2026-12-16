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
  for (const key of ['ua', 'fa', 'th', 'sh', 'ft']) if (k[key]) p[key] = k[key].map((v, i) => v ?? (p[key]?.[i] ?? p.sh[i] - 90));
  for (const key of ['hd', 'fl', 'pl']) if (k[key] != null) p[key] = k[key];
  return p;
}

const line = (a, b, cls) => `<path class="${cls}" d="M${pt(a)}L${pt(b)}"/>`;
const rect = (x, y, w, h, cls) => `<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="2"/>`;

// Material. Cada uno recibe su configuración ({ x, y, w }) y las articulaciones (para lo que va a la mano).
export const PROPS = {
  floor: () => line([6, GROUND], [194, GROUND], 'fp fp-floor'),
  wall: (o) => rect(o.x ?? 182, -50, 10, GROUND + 50, 'fp fp-wall'),
  bar: (o) => {
    const x = o.x ?? 100, y = o.y ?? 8, w = o.w ?? 46, end = o.end ?? GROUND;
    return `<g class="fp fp-bar">${line([x - w, y], [x - w, end], 'fp-post')}${line([x + w, y], [x + w, end], 'fp-post')}${line([x - w, y], [x + w, y], 'fp-rod')}</g>`;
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
  pole: ({ x = 135 }) => `<g class="fp fp-pole">${line([x, -40], [x, GROUND], 'fp-rod')}</g>`,
  // Mochila: en el regazo o a la espalda
  pack: (o, J) => {
    const m = [(J.hip[0] + J.sho[0]) / 2, (J.hip[1] + J.sho[1]) / 2], a = (Math.atan2(J.sho[1] - J.hip[1], J.sho[0] - J.hip[0]) * 180) / Math.PI;
    const q = o.lap ? [J.hip[0] + 19, J.hip[1] - 14] : step(m, a + 90, 13);
    return `<rect class="fp fp-pack" x="-9" y="-11" width="18" height="22" rx="5" transform="translate(${pt(q)})rotate(${n(o.lap ? 0 : a + 90)})"/>`;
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

// ---------- Dominadas: vista de espaldas ----------
// Las manos quedan fijas en la barra y los brazos se calculan en cada fotograma, así el agarre no resbala.
// Pose: { back: 1, y: altura de los hombros, up: hombros encogidos hacia las orejas, g: medio agarre, dx: desplazamiento lateral }
export const BACKVB = [-6, 4, 212, 171];
const BACK = { bar: 30, sho: 15.5, ua: 22, fa: 21 };
// Segmento con volumen: r1 y r2 son los radios en cada extremo
function limb(a, r1, b, r2, cls) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  const at = (p, r) => pt([p[0] + u[0] * r, p[1] + u[1] * r]);
  return `<path class="${cls}" d="M${at(a, r1)}L${at(b, r2)}A${r2} ${r2} 0 0 0 ${at(b, -r2)}L${at(a, -r1)}A${r1} ${r1} 0 0 0 ${at(a, r1)}Z"/>`;
}
const backUp = p => Math.min(1, Math.max(0, (70 - p.y) / 34)); // 0 colgado, 1 arriba
export function backArm(p, s) { // s: 1 derecha, -1 izquierda
  const { bar, ua, fa } = BACK, cx = 100 + p.dx;
  const sho = [cx + s * BACK.sho, p.y - p.up], hand = [100 + s * p.g, bar];
  const dx = hand[0] - sho[0], dy = hand[1] - sho[1], real = Math.hypot(dx, dy), d = Math.min(real, ua + fa - 0.05);
  const m = (ua * ua - fa * fa + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ua * ua - m * m));
  const elbow = [sho[0] + (dx * m - s * dy * h) / real, sho[1] + (dy * m + s * dx * h) / real];
  // Arriba los codos acaban pegados al cuerpo, bajo la mano; el brazo que queda abierto (arquero) no
  const w = backUp(p) * Math.min(1, Math.max(0, (30 - Math.abs(dx)) / 12));
  return { sho, hand, elbow: [lerp(elbow[0], hand[0] + s * 1.5, w), lerp(elbow[1], Math.max(bar, sho[1]) + 17, w)] };
}
function bodyBack(p) {
  const { bar } = BACK, { y, up } = p, cx = 100 + p.dx;
  const k = backUp(p);
  const both = f => f(-1) + f(1);
  const X = (s, v) => n(cx + s * v), Y = v => n(y + v);
  const lat = 15.5 + 2.5 * k;
  const side = (s, pts) => pts.map(([a, b]) => `${X(s, a)} ${Y(b)}`).join(' ');
  const post = s => line([100 + s * 74, bar], [100 + s * 74, 176], 'fp-post');
  const legs = s => {
    const hip = [cx + s * 5.6, y + 41], knee = [cx + s * 6.6, y + 67 - 4 * k], ank = [cx - s * 2.6, y + 90 - 7 * k];
    return limb(knee, 4.7, ank, 2.9, 'f-skin') + limb([ank[0] - s * 0.6, ank[1] + 1], 3.4, [ank[0] - s * 2.2, ank[1] + 7], 3, 'f-shoe')
      + limb(hip, 6.6, knee, 4.8, 'f-skin') + limb(hip, 7.2, [(hip[0] + knee[0] * 1.3) / 2.3, (hip[1] + knee[1] * 1.3) / 2.3], 6.5, 'f-short');
  };
  const arm = s => {
    const a = backArm(p, s);
    return limb(a.elbow, 4.3, a.hand, 2.9, 'f-skin') + limb(a.sho, 5.7, a.elbow, 4.2, 'f-skin')
      + `<circle class="f-skin" cx="${n(a.sho[0])}" cy="${n(a.sho[1] + 0.5)}" r="6.4"/><rect class="f-skin" x="${n(a.hand[0] - 4.2)}" y="${bar - 4}" width="8.4" height="8.6" rx="3.6"/>`
      + [-1.4, 1.4].map(q => `<path class="f-ink" d="M${n(a.hand[0] + q)} ${bar - 2.2}v3.6"/>`).join('');
  };
  // Espalda en V: trapecio y hombros en piel, camiseta de tirantes encima
  const skin = `M${X(-1, 4)} ${Y(-9)}C${side(-1, [[5, -4], [10, -4 - up], [16, -4 - up]])}C${side(-1, [[20, 4], [lat, 8], [lat, 14]])}L${X(-1, 9)} ${Y(36)}H${X(1, 9)}L${X(1, lat)} ${Y(14)}C${side(1, [[lat, 8], [20, 4], [16, -4 - up]])}C${side(1, [[10, -4 - up], [5, -4], [4, -9]])}Z`;
  const shirt = `M${X(-1, 10.5)} ${Y(-4 - up * 0.5)}C${side(-1, [[9, 5], [11, 9], [lat + 0.4, 12]])}C${side(-1, [[lat, 20], [9.5, 27], [9.6, 39]])}Q${X(1, 0)} ${Y(42)} ${X(1, 9.6)} ${Y(39)}C${side(1, [[9.5, 27], [lat, 20], [lat + 0.4, 12]])}C${side(1, [[11, 9], [9, 5], [10.5, -4 - up * 0.5]])}L${X(1, 5.5)} ${Y(-4)}Q${X(1, 0)} ${Y(7)} ${X(-1, 5.5)} ${Y(-4)}Z`;
  const blade = s => `<path class="f-ink" d="M${side(s, [[8 - 3 * k, 8]])}Q${side(s, [[3.4 - 1.2 * k, 14], [7.5 - 2 * k, 20]])}"/>`;
  const hy = y - 16.5;
  return `<g class="fp fp-bar">${both(post)}${line([22, bar], [178, bar], 'fp-rod')}</g>`
    + both(legs) + `<path class="f-skin" d="${skin}"/>` + both(arm) + `<path class="f-shirt" d="${shirt}"/>`
    + both(blade) + `<path class="f-ink" d="M${X(1, 0)} ${Y(9)}V${Y(34)}"/>`
    + both(s => `<circle class="f-skin" cx="${X(s, 8)}" cy="${n(hy + 1.5)}" r="2"/>`)
    + `<ellipse class="f-skin" cx="${n(cx)}" cy="${n(hy + 1)}" rx="7.8" ry="9.2"/>`
    + `<path class="f-hair" d="M${X(-1, 8.2)} ${n(hy + 1)}C${X(-1, 9.4)} ${n(hy - 13.5)} ${X(1, 9.4)} ${n(hy - 13.5)} ${X(1, 8.2)} ${n(hy + 1)}L${X(1, 6)} ${n(hy + 4.5)}Q${n(cx)} ${n(hy + 6.5)} ${X(-1, 6)} ${n(hy + 4.5)}Z"/>`;
}

// ---------- Vista lateral con volumen ----------
// Opciones de la pose: hd = hacia dónde apuntan los dedos con la mano apoyada (0 = suelo, -90 = pared; sin hd, puño cerrado),
// fl = 1 si mira hacia el otro lado del cuerpo (remos, boca arriba con la cabeza a la derecha), pl = 1 si se mueve recto como una tabla.
export const SIDEVB = [12, 28, 170, 136];
const HEAD = '<path class="f-skin" d="M-6.4-3C-6.4-10.5 7.2-11 7.4-3.4L9.6 .6 7.6 1.6C7.8 5.4 6.6 7.4 3 7.4L-3.6 6.4Z"/><path class="f-hair" d="M6.9-5.2C5.6-12.4-8.4-12.6-8.4-2.6-8.4 1.6-7 4.6-4.6 5.4L-2.4 1.2-1.6-3.2Q3-3.4 6.9-5.2Z"/><circle class="f-skin" cx="-1.2" cy="0" r="2"/><circle class="f-eye" cx="4.9" cy="-1.2" r="1"/>';
const TORSO = '<path class="f-shirt" d="M-8.2-4C-7.6-10-6.6-14-7.4-20-9-27-9.6-34-5.6-39.5Q-1-43 3.8-40C9-37 11.6-31 10.6-25.5 9.6-19 7-13 7.8-4Q0-1.4-8.2-4Z"/><path class="f-ink" d="M-3.4-25Q-5.6-19-3.6-12"/>';
function bodySide(p, J, behind, front) {
  const far = i => (i ? ' far' : '');
  const arm = i => limb(J.elbow[i], 4.2, J.hand[i], 2.9, `f-skin${far(i)}`) + limb(J.sho, 5.8, J.elbow[i], 4.1, `f-skin${far(i)}`)
    + (p.hd != null ? limb(step(J.hand[i], p.hd, -2), 2.7, step(J.hand[i], p.hd, 6), 1.8, `f-skin${far(i)}`)
      : limb(J.hand[i], 3.5, step(J.hand[i], p.fa[i], 2), 3.2, `f-skin${far(i)}`));
  const leg = i => {
    const K = J.knee[i], A = J.ankle[i];
    return limb(K, 5, A, 3, `f-skin${far(i)}`) + limb(step(A, p.sh[i], 2.5), 3.7, J.toe[i], 2.9, `f-shoe${far(i)}`)
      + limb(J.hip, 7.4, K, 5, `f-skin${far(i)}`) + limb(J.hip, 8, step(J.hip, p.th[i], 19), 6.9, `f-short${far(i)}`);
  };
  const put = (q, ang, inner) => `<g transform="translate(${pt(q)})rotate(${n(ang + 90)})${p.fl ? 'scale(-1 1)' : ''}">${inner}</g>`;
  return behind + arm(1) + leg(1) + limb(J.sho, 5, J.head, 4.4, 'f-skin') + put(J.head, p.h ?? p.t, HEAD)
    + leg(0) + put(J.hip, p.t, TORSO) + arm(0) + front;
}
// Pose intermedia en la que las manos y los pies que no cambian de sitio se quedan clavados:
// los brazos y las piernas se recalculan hasta ellos
const PIN = 10, onFloor = p => p[1] >= GROUND - 6;
function pinned(a, b, out, k) {
  const A = joints(a), B = joints(b), mix = (u, v) => [lerp(u[0], v[0], k), lerp(u[1], v[1], k)];
  const side = (hi, lo, i) => { // hacia qué lado dobla: lo decide la pose más flexionada
    const d = [a, b].map(q => ((q[lo][i] - q[hi][i]) % 360 + 540) % 360 - 180);
    return (Math.abs(d[0]) > Math.abs(d[1]) ? d[0] : d[1]) < 0 ? -1 : 1;
  };
  if (!a.pl || !b.pl) {
    const hip = [out.x, out.y], sho = step(hip, out.t, LEN.torso), near = (u, v) => (onFloor(u) && onFloor(v)) || Math.hypot(u[0] - v[0], u[1] - v[1]) < PIN;
    for (const i of [0, 1]) {
      if (near(A.hand[i], B.hand[i])) [out.ua[i], out.fa[i]] = twoBone(sho, mix(A.hand[i], B.hand[i]), LEN.ua, LEN.fa, side('ua', 'fa', i));
      if (near(A.ankle[i], B.ankle[i])) [out.th[i], out.sh[i]] = twoBone(hip, mix(A.ankle[i], B.ankle[i]), LEN.th, LEN.sh, side('th', 'sh', i));
    }
    return out;
  }
  // El cuerpo gira recto como una tabla desde el apoyo: los tobillos o, con las piernas dobladas, las rodillas
  const bent = Math.abs(((a.sh[0] - a.th[0]) % 360 + 540) % 360 - 180) > 20;
  const base = bent ? mix(A.knee[0], B.knee[0]) : mix(A.ankle[0], B.ankle[0]);
  const aim = mix(A.sho, B.sho), t = deg(Math.atan2(aim[1] - base[1], aim[0] - base[0]));
  const hip = step(base, t, bent ? LEN.th : LEN.th + LEN.sh - 0.1), sho = step(hip, t, LEN.torso);
  Object.assign(out, { x: hip[0], y: hip[1], t });
  for (const i of [0, 1]) {
    [out.ua[i], out.fa[i]] = twoBone(sho, mix(A.hand[i], B.hand[i]), LEN.ua, LEN.fa, side('ua', 'fa', i));
    [out.th[i], out.sh[i]] = twoBone(hip, mix(A.ankle[i], B.ankle[i]), LEN.th, LEN.sh, side('th', 'sh', i));
  }
  return out;
}

function body(p, props) {
  if (p.back) return bodyBack(p);
  const J = joints(p);
  const pr = (props || []).map(q => {
    const o = typeof q === 'string' ? { k: q } : q;
    return PROPS[o.k] ? PROPS[o.k](o, J) : '';
  });
  // Material detrás del muñeco, salvo lo que se agarra con la mano cercana
  const front = (props || []).map(q => (typeof q === 'string' ? q : q.k)).map(k => k === 'rings' || k === 'band');
  return bodySide(p, J, pr.filter((_, i) => !front[i]).join(''), pr.filter((_, i) => front[i]).join(''));
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => {
  let d = ((b - a) % 360 + 540) % 360 - 180;
  return a + d * k;
};

export function poseAt(a, b, k) {
  if (a.back) return Object.fromEntries(Object.keys(a).map(key => [key, lerp(a[key], b[key], k)]));
  const out = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), t: lerpAng(a.t, b.t, k) };
  if (a.h != null || b.h != null) out.h = lerpAng(a.h ?? a.t, b.h ?? b.t, k);
  for (const key of ['ua', 'fa', 'th', 'sh', 'ft']) {
    if (!a[key] && !b[key]) continue;
    const def = (p, i) => (key === 'ft' ? p.sh[i] - 90 : p[key][i]);
    out[key] = [0, 1].map(i => lerpAng(a[key]?.[i] ?? def(a, i), b[key]?.[i] ?? def(b, i), k));
  }
  for (const key of ['hd', 'fl', 'pl']) if (a[key] != null && b[key] != null) out[key] = a[key];
  return pinned(a, b, out, k);
}

const attr = o => JSON.stringify(o).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function figureSVG(spec, { size, animate = false, cls = '' } = {}) {
  const anim = animate && spec.b;
  const vb = spec.vb || [0, 0, 200, 160];
  const dims = size ? ` width="${size}" height="${Math.round((size * vb[3]) / vb[2])}"` : '';
  return `<svg class="fig ${spec.a.back ? 'fig-back ' : 'fig-side '}${cls}" viewBox="${vb.join(' ')}"${dims} role="img" aria-hidden="true"${anim ? ` data-pose-a="${attr(spec.a)}" data-pose-b="${attr(spec.b)}" data-props="${attr(spec.props || [])}"${spec.seq ? ` data-seq="${attr(spec.seq)}"` : ''}` : ''}><g class="f-scene">${body(spec.a, spec.props)}</g></svg>`;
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
    const seq = svg.dataset.seq && JSON.parse(svg.dataset.seq); // varias posturas encadenadas en bucle (burpee)
    const STEP = 430, REST = 90;
    const MOVE = 1600, HOLD = 450, CYCLE = 2 * (MOVE + HOLD);
    const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const t0 = performance.now();
    const frame = now => {
      if (!svg.isConnected) { running.delete(svg); return; }
      if (seq) {
        const at = Math.max(0, now - t0) / (STEP + REST), i = Math.floor(at) % seq.length;
        g.innerHTML = body(poseAt(seq[i], seq[(i + 1) % seq.length], ease(Math.min(1, ((at % 1) * (STEP + REST)) / STEP))), props);
        requestAnimationFrame(frame);
        return;
      }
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
