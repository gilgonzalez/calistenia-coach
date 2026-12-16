// Fichas de ejercicio: objetivo, paso a paso, corrección del error típico, variante y figura animada.
// Formato inspirado en las fichas de guías ilustradas de calistenia; todo el contenido es propio.
import { TRACKS } from './data.js';
import { ik, joints, BACKVB, SIDEVB } from './figure.js';

// ---------- Poses ----------
const AY = 136;            // tobillo apoyado en el suelo
const HAND = 138;          // mano apoyada en el suelo
const ang = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const toward = (a, b, len) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) / d) * len, a[1] + ((b[1] - a[1]) / d) * len]; };
const LEG = 64;
// Cuerpo recto (plancha) del tobillo A hacia el hombro S
const plank = (A, S, o = {}) => { const hip = toward(A, S, LEG); return ik({ hip, t: ang(hip, S), feet: [A, [A[0] - 3, A[1]]], ...o }); };
// Cuerpo con las rodillas como apoyo (K = rodilla)
const kneePlank = (K, S, o = {}) => { const hip = toward(K, S, 33); return ik({ hip, t: ang(hip, S), th: [ang(hip, K), ang(hip, K)], sh: [195, 192], ...o }); };
const V = (a, b, props, vb) => ({ a, b, props, ...(vb ? { vb } : {}) });
const HANGVB = [-10, 0, 220, 176];
const INVVB = [0, -40, 200, 200];

const standArmsFwd = (hip = [100, 73], t = -90, feet = [[103, AY], [97, AY]]) => ik({ hip, t, ua: [0, -4], fa: [0, -4], feet });

// Flexiones en el suelo
const PU = {
  top: plank([30, 130], [128, 98], { hands: [[128, HAND], [124, HAND]], eb: [-1, -1] }),
  bot: plank([30, 130], [134, 124], { hands: [[128, HAND], [124, HAND]], eb: [-1, -1] }),
};
const pushPose = (A, top, bot, hand, o = {}) => ({
  a: plank(A, top, { hands: [hand, [hand[0] - 4, hand[1]]], eb: [-1, -1], ...o }),
  b: plank(A, bot, { hands: [hand, [hand[0] - 4, hand[1]]], eb: [-1, -1], ...o }),
});

// Barra alta
const BAR = 8;

// Dominadas, vistas de espaldas (y = altura de los hombros)
const up = (y, o = {}) => ({ back: 1, y, up: 0, g: 30, dx: 0, ...o });

// Remo australiano: cuerpo recto boca arriba bajo una barra baja; el pecho sube hasta ella
const RB = [106, 77];
const ROWBAR = { k: 'bar', x: RB[0], y: RB[1], w: 30 };
const row = (A, S, o = {}) => { const hip = toward(A, S, LEG), leg = ang(hip, A); return ik({ hip, t: ang(hip, S), hands: [RB, [RB[0] + 3, RB[1]]], th: [leg, leg], sh: [leg, leg], ft: [leg + 90, leg + 86], eb: [1, 1], fl: 1, pl: 1, ...o }); };
const rowUp = (o = {}, far) => ({ a: row([20, 98], [121, 112], far && { hands: [RB, [92, 112]], eb: [1, -1] }), b: row([20, 98], [120, 86], far && { hands: [RB, [92, 92]], eb: [1, -1] }), ...o });

// Remo con toalla en la puerta (puerta a la derecha)
const towel = far => ({
  a: ik({ hip: [112, 80], t: -118, hands: [[131, 58], far ? [112, 74] : [129, 60]], feet: [[140, AY], [136, AY]], eb: [-1, -1] }),
  b: ik({ hip: [126, 75], t: -100, hands: [[138, 56], far ? [125, 69] : [136, 58]], feet: [[140, AY], [136, AY]], eb: [-1, -1] }),
});

// Sentadillas
const squat = (hip, t = -55, feet = [[104, AY], [99, AY]]) => ik({ hip, t, ua: [-4, -8], fa: [-4, -8], feet });

// Suelo boca arriba (cabeza a la izquierda)
const SUP = 130;
const supine = (o) => ik({ hip: [100, SUP], t: 180, h: 180, ...o });

// Soporte en paralelas (barras en y = 70)
const DIPY = 70;
const DIPS = { k: 'dips', x: 100, y: DIPY, w: 30 };
const dip = (sy, lean = 0, o = {}) => ik({ hip: [102 - lean / 2, sy + 38], t: -90 + lean, hands: [[102, DIPY], [98, DIPY]], eb: [-1, -1], th: [80, 84], sh: [158, 162], ft: [132, 136], ...o });

// Fondos en banco (banco detrás, a la izquierda)
const BENCH = { k: 'bench', x: 34, y: 104, w: 50 };
const benchDip = (sy, feet, o = {}) => ik({ hip: [86, sy + 38], t: -92, hands: [[80, 104], [76, 104]], eb: [-1, -1], hd: 0, feet, ...o });

// Pino / pike (cabeza abajo)
const pike = (hip, t, feet, hand, o = {}) => ik({ hip, t, hands: [[hand, HAND], [hand - 4, HAND]], eb: [-1, -1], feet: [feet, [feet[0] - 4, feet[1]]], ft: [50, 50], hd: 0, ...o });
// Pino de espaldas a la pared (pared a la derecha) y de cara a ella (pared a la izquierda)
const hstand = (hip, t, o = {}) => ik({ hip, t, hands: [[156, HAND], [152, HAND]], eb: [-1, -1], th: [-88, -92], sh: [-88, -92], hd: 0, ...o });
const HSWALL = ik({ hip: [60, 61], t: 84, hands: [[66, HAND], [62, HAND]], eb: [-1, -1], th: [-104, -104], sh: [-104, -104], hd: 0 });
// Colgado de lado, con las piernas estiradas
const hangSide = (hip, t, o) => ik({ hip, t, hands: [[100, BAR], [97, BAR]], eb: [1, 1], ...o });
const HANG0 = hangSide([98, 86], -92, { th: [82, 84], sh: [82, 84], ft: [70, 72] });

const P = {
  push0: pushPose([62, 136], [112, 47], [130, 60], [149, 58], { ft: [0, 0] }),
  push1: pushPose([24, 130], [104, 67], [116, 87], [126, 97]),
  push2: { a: kneePlank([64, 134], [128, 98], { hands: [[128, HAND], [124, HAND]], eb: [-1, -1] }), b: kneePlank([64, 134], [134, 124], { hands: [[128, HAND], [124, HAND]], eb: [-1, -1] }) },
  push3: PU,
  push4: pushPose([30, 130], [124, 98], [130, 124], [124, HAND]),
  push5: pushPose([36, 102], [130, 98], [136, 124], [130, HAND]),
  push6: { a: PU.a ?? PU.top, b: plank([30, 130], [134, 124], { hands: [[128, HAND], [172, HAND]], eb: [-1, -1] }) },
  push7: pushPose([30, 128], [124, 96], [132, 122], [115, HAND]),
  push8: { a: plank([30, 130], [128, 98], { hands: [[128, HAND], [160, 122]], eb: [-1, 1] }), b: plank([30, 130], [134, 122], { hands: [[128, HAND], [160, 122]], eb: [-1, 1] }) },

  pull0: { a: up(70) },
  pull0b: towel(),
  pull1: { a: up(74.5, { up: 5 }), b: up(68) },
  pull1b: {
    a: ik({ hip: [84, 121], t: -3, hands: [[100, 87], [103, 87]], eb: [1, 1], kb: [-1, -1], feet: [[54, AY], [50, AY]], fl: 1 }),
    b: ik({ hip: [76, 115], t: -18, hands: [[100, 87], [103, 87]], eb: [1, 1], kb: [-1, -1], feet: [[54, AY], [50, AY]], fl: 1 }),
  },
  pull2: { a: row([24, 134], [124, 113]), b: row([24, 134], [115, 87]) },
  pull3: { a: up(34), b: up(70) },
  pull3b: rowUp(),
  pull4: { a: up(72, { g: 18 }), b: up(35, { g: 18 }) },
  pull4b: rowUp(),
  pull5: { a: up(70), b: up(34) },
  pull5b: towel(1),
  pull6: { a: up(70), b: up(31) },
  pull6b: rowUp({}, 1),
  pull7: { a: up(66.5, { g: 37 }), b: up(35, { g: 37, dx: -18 }) },
  pull7b: rowUp({}, 1),
  pull8: {
    a: ik({ hip: [88, 96], t: -86, hands: [[100, 20], [97, 20]], eb: [-1, -1], th: [72, 76], sh: [156, 160], ft: [130, 134] }),
    b: ik({ hip: [100, 20], t: -88, hands: [[100, 20], [97, 20]], eb: [-1, -1], th: [92, 96], sh: [104, 108], ft: [80, 84] }),
  },
  pull8b: rowUp({}, 1),

  legs0: { a: standArmsFwd(), b: squat([74, 100], -58) },
  legs1: { a: standArmsFwd(), b: squat([80, 104], -52) },
  legs2: { a: ik({ hip: [100, 72], t: -90, ua: [94, 86], fa: [94, 86], feet: [[104, AY], [94, 131]], ft: [0, 50] }), b: ik({ hip: [100, 98], t: -90, ua: [94, 86], fa: [94, 86], feet: [[126, AY], [70, 128]], kb: [1, 1], ft: [null, 80] }) },
  legs3: { a: ik({ hip: [104, 76], t: -88, ua: [94, 86], fa: [94, 86], feet: [[124, AY], [62, 98]], ft: [null, 160] }), b: ik({ hip: [100, 98], t: -82, ua: [94, 86], fa: [94, 86], feet: [[124, AY], [62, 98]], ft: [null, 160] }) },
  legs4: { a: squat([80, 104], -52), b: ik({ hip: [100, 54], t: -90, ua: [-100, -96], fa: [-96, -92], feet: [[102, 118], [98, 118]] }) },
  legs5: {
    a: ik({ hip: [100, 72], t: -90, hands: [[133, 58], [133, 63]], eb: [-1, -1], feet: [[103, AY], [116, 126]] }),
    b: ik({ hip: [90, 112], t: -60, hands: [[133, 62], [133, 67]], eb: [-1, -1], feet: [[106, AY], [150, 112]] }),
  },
  legs6: {
    a: ik({ hip: [100, 72], t: -90, hands: [[139, 34], [84, 74]], eb: [1, -1], feet: [[103, AY], [80, 78]], th: [null, 98], sh: [null, 244], ft: [0, 205] }),
    b: ik({ hip: [94, 108], t: -58, hands: [[153, 74], [60, 108]], eb: [1, -1], feet: [[106, AY], [56, 111]], th: [null, 126], sh: [null, 228], ft: [0, 190] }),
  },
  legs7: { a: ik({ hip: [100, 73], t: -90, ua: [0, -4], fa: [0, -4], feet: [[103, AY], [114, 128]] }), b: ik({ hip: [90, 112], t: -58, ua: [-4, -8], fa: [-4, -8], feet: [[106, AY], [150, 112]] }) },

  core0: { a: ik({ hip: toward([30, 130], [128, 116], LEG), t: ang([30, 130], [128, 116]), ua: [90, 92], fa: [0, 0], feet: [[30, 130], [27, 130]], hd: 0 }) },
  core1: {
    a: supine({ ua: [-90, -86], fa: [-90, -86], th: [-90, -86], sh: [0, 4] }),
    b: supine({ ua: [182, -86], fa: [182, -86], th: [-90, -6], sh: [0, -2] }),
  },
  core2: {
    a: ik({ hip: [100, 130], t: 181, h: 183, ua: [2, 4], fa: [2, 4], th: [-60, -56], sh: [75, 79] }),
    b: ik({ hip: [100, 128], t: 205, h: 210, ua: [10, 12], fa: [10, 12], th: [-108, -104], sh: [8, 12] }),
  },
  core3: { a: ik({ hip: [100, 128], t: 194, h: 196, ua: [192, 194], fa: [192, 194], th: [-12, -10], sh: [-12, -10] }) },
  core4: { a: HANG0, b: hangSide([103, 85], -99, { th: [-30, -26], sh: [78, 82], ft: [40, 44] }) },
  core4b: {
    a: supine({ ua: [2, 2], fa: [2, 2], th: [-90, -86], sh: [-2, 0] }),
    b: ik({ hip: [100, 118], t: 168, h: 176, ua: [2, 2], fa: [2, 2], th: [-150, -146], sh: [-80, -76] }),
  },
  core5: { a: dip(30, 0, { th: [-30, -26], sh: [84, 88], ft: [40, 44] }) },
  core5b: { a: ik({ hip: [88, 121], t: -90, hands: [[91, 126], [87, 126]], th: [-58, -54], sh: [64, 68], ft: [10, 14], hd: 0 }) },
  core6: { a: HANG0, b: hangSide([103, 85], -99, { th: [-8, -6], sh: [-8, -6], ft: [-30, -28] }) },
  core6b: { a: supine({ ua: [2, 2], fa: [2, 2], th: [-10, -8], sh: [-10, -8] }), b: supine({ ua: [2, 2], fa: [2, 2], th: [-88, -86], sh: [-88, -86] }) },
  core7: { a: dip(30, 0, { th: [-2, 0], sh: [-2, 0], ft: [-30, -28] }) },
  core7b: { a: ik({ hip: [92, 120], t: -72, hands: [[105, 126], [101, 126]], th: [-2, 0], sh: [-2, 0], ft: [-30, -28], hd: 0 }) },
  core8: { a: HANG0, b: hangSide([118, 80], -130, { th: [-92, -90], sh: [-94, -92], ft: [-110, -108] }) },
  core8b: {
    a: supine({ ua: [178, 180], fa: [178, 180], th: [-4, -2], sh: [-4, -2] }),
    b: ik({ hip: [100, 131], t: -115, h: -105, ua: [-24, -20], fa: [-20, -16], th: [-56, -54], sh: [-56, -54] }),
  },

  dips0: { a: benchDip(64, [[134, AY], [130, AY]]), b: benchDip(84, [[134, AY], [130, AY]]) },
  dips1: { a: benchDip(64, [[156, AY], [152, AY]], { ft: [-80, -76] }), b: benchDip(84, [[156, AY], [152, AY]], { ft: [-80, -76] }) },
  dips2: { a: dip(30) },
  dips2b: { a: benchDip(64, [[164, 112], [160, 112]]), b: benchDip(84, [[164, 112], [160, 112]]) },
  dips3: { a: dip(30), b: dip(45, 24) },
  dips3b: { a: benchDip(64, [[164, 112], [160, 112]]), b: benchDip(86, [[164, 112], [160, 112]]) },
  dips4: { a: dip(30), b: dip(45, 24) },
  dips4b: { a: benchDip(64, [[156, AY], [152, AY]], { ft: [-80, -76] }), b: benchDip(84, [[156, AY], [152, AY]], { ft: [-80, -76] }) },
  dips5: { a: dip(30), b: dip(45, 24) },
  dips6: {
    a: ik({ hip: [98, 69], t: -82, hands: [[104, 70], [100, 70]], eb: [-1, -1], th: [78, 82], sh: [128, 132], ft: [104, 108] }),
    b: ik({ hip: [84, 80], t: -50, hands: [[104, 70], [100, 70]], eb: [-1, -1], th: [62, 66], sh: [140, 144], ft: [116, 120] }),
  },
};
// Flexiones con volumen: dedos hacia la pared en push0, al frente en el resto; la cabeza mira un poco adelante
P.push3 = { a: PU.top, b: PU.bot };
for (let i = 0; i <= 8; i++) for (const q of Object.values(P[`push${i}`])) { q.pl = 1; q.hd = i ? 0 : -90; q.h = q.t - (i ? 14 : 0); }
P.dips5b = P.push4;
P.dips6b = P.push5;
Object.assign(P, {
  hs0: { a: pike([92, 72], 48, [66, 130], 127), b: pike([105, 80], 50, [66, 130], 127, { h: 62 }) },
  hs1: { a: plank([44, 130], [142, 99], { hands: [[140, HAND], [136, HAND]], eb: [-1, -1], hd: 0 }), b: ik({ hip: [108, 62], t: 90, hands: [[108, HAND], [104, HAND]], eb: [-1, -1], th: [180, 178], sh: [180, 178], hd: 0 }) },
  hs2: { a: plank([42, 84], [143, 99], { hands: [[143, HAND], [139, HAND]], eb: [-1, -1], hd: 0 }), b: HSWALL },
  hs3: { a: pike([108, 62], 75, [54, 98], 123), b: pike([112, 72], 74, [54, 98], 123, { h: 78 }) },
  hs4: { a: HSWALL },
  hs5: { a: hstand([164, 61], 92), b: hstand([166, 76], 92) },
  hs6: { a: ik({ hip: [90, 76], t: 40, hands: [[127, HAND], [123, HAND]], eb: [-1, -1], feet: [[58, 130], [40, 50]], th: [null, 204], sh: [null, 206], ft: [50, 190], hd: 0 }), b: hstand([124, 61], 90, { hands: [[127, HAND], [123, HAND]], ft: [null, null] }) },
  hs7: { a: hstand([166, 76], 92), b: hstand([164, 61], 92) },
});

// Burpee: de pie → manos al suelo → plancha → flexión → plancha → recoger → salto
const BP = { hands: [[128, HAND], [124, HAND]], eb: [-1, -1], hd: 0 };
const BP_SQUAT = ik({ hip: [88, 110], t: -20, feet: [[103, AY], [98, AY]], ft: [0, 0], h: -34, ...BP });
const BP_HOP = ik({ hip: [83, 98], t: 0, feet: [[64, 116], [60, 116]], ft: [100, 100], h: -16, ...BP }); // los pies van por el aire
const BP_PLANK = plank([27, 130], [126, 99], { ...BP, pl: 1 });
const BP_LOW = plank([27, 130], [130, 124], { ...BP, pl: 1 });
const BURPEE = [
  ik({ hip: [100, 72], t: -90, ua: [94, 86], fa: [84, 76], feet: [[103, AY], [97, AY]], ft: [0, 0] }),
  BP_SQUAT, BP_HOP, BP_PLANK, BP_LOW, BP_PLANK, BP_HOP, BP_SQUAT,
  ik({ hip: [100, 48], t: -90, ua: [-70, -66], fa: [-80, -76], feet: [[102, 112], [98, 112]], ft: [60, 64] }),
];

const ROWBOX = { k: 'box', x: 2, y: 102, w: 32 };
const SIDEBAR = { k: 'bar', y: BAR, end: 176 };
const PROPS = {
  push0: [{ k: 'wall', x: 152 }, 'floor'], push1: [{ k: 'bench', x: 120, y: 100, w: 48 }, 'floor'], push5: [{ k: 'box', x: 14, y: 113, w: 34 }, 'floor'],
  push8: [{ k: 'box', x: 152, y: 125, w: 20 }, 'floor'],
  pull0b: ['door', 'floor'], pull5b: ['door', 'floor'], pull1b: [{ k: 'table', x: 97, y: 82, w: 84 }, 'floor'],
  pull2: [ROWBAR, 'floor'], pull3b: [ROWBAR, ROWBOX, 'floor'], pull4b: [ROWBAR, ROWBOX, 'floor'],
  pull6b: [ROWBAR, ROWBOX, 'floor'], pull7b: [ROWBAR, ROWBOX, 'floor'], pull8b: [ROWBAR, ROWBOX, 'floor', 'pack'],
  pull8: [{ k: 'bar', y: 20, end: 160 }], core4: [SIDEBAR], core6: [SIDEBAR], core8: [SIDEBAR],
  legs0: [{ k: 'chair', x: 50, y: 104, w: 30 }, 'floor'], legs3: [{ k: 'bench', x: 34, y: 104, w: 40 }, 'floor'], legs5: [{ k: 'pole', x: 135 }, 'floor'],
  core5: [DIPS, 'floor'], core7: [DIPS, 'floor'], core5b: [{ k: 'box', x: 80, y: 129, w: 22 }, 'floor'], core7b: [{ k: 'box', x: 95, y: 129, w: 20 }, 'floor'],
  dips0: [BENCH, 'floor'], dips1: [BENCH, 'floor'], dips4b: [BENCH, 'floor', { k: 'pack', lap: 1 }],
  dips2b: [BENCH, { k: 'box', x: 150, y: 116, w: 34 }, 'floor'], dips3b: [BENCH, { k: 'box', x: 150, y: 116, w: 34 }, 'floor'],
  dips2: [DIPS, 'floor'], dips3: [DIPS, 'floor'], dips4: [DIPS, 'floor'], dips5: [DIPS, 'floor'], dips6: [{ k: 'bar', x: 104, y: 70, w: 34 }, 'floor'],
  dips5b: ['floor'], dips6b: [{ k: 'box', x: 20, y: 113, w: 34 }, 'floor'],
  hs1: [{ k: 'wall', x: 30 }, 'floor'], hs2: [{ k: 'wall', x: 26 }, 'floor'], hs4: [{ k: 'wall', x: 26 }, 'floor'], hs5: [{ k: 'wall', x: 173 }, 'floor'], hs7: [{ k: 'wall', x: 173 }, 'floor'],
  hs3: [{ k: 'box', x: 32, y: 108, w: 34 }, 'floor'],
};
const LEGRAISE = ['core4', 'core6', 'core8'];
const INVERTED = ['pull8', 'hs2', 'hs4', 'hs5', 'hs6', 'hs7', 'hs1', 'legs4'];
const poseFor = id => {
  const p = P[id];
  if (!p) return null;
  const props = PROPS[id] || ['floor'];
  // Pies planos cuando el tobillo está a ras de suelo
  for (const q of [p.a, p.b]) if (q && !q.back && !q.ft) { const A = joints(q).ankle; q.ft = [0, 1].map(i => (Math.abs(A[i][1] - AY) < 1 ? 0 : q.sh[i] - 90)); }
  return V(p.a ?? p.top, p.b ?? p.bot, props, p.a?.back ? BACKVB : p.a?.pl && !p.a.hd ? SIDEVB : INVERTED.includes(id) ? INVVB : LEGRAISE.includes(id) ? HANGVB : null);
};

// ---------- Contenido ----------
// aim: para qué sirve · steps: paso a paso · tip: consejo (si falta, la primera clave) · fix: cómo corregir el error típico · variant: más fácil / más difícil
const C = {
  push0: { aim: 'Aprender el patrón de empuje con muy poca carga.', steps: ['Ponte a un paso largo de la pared y apoya las manos a la altura del pecho', 'Aprieta glúteos y abdomen: el cuerpo es una tabla', 'Dobla los codos hasta que la nariz casi toque la pared', 'Empuja la pared hasta estirar los brazos'], fix: 'Si sacas el culo, acerca los pies a la pared y aprieta glúteos antes de cada repetición.', variant: 'Más fácil: acércate a la pared. Más difícil: aléjate o baja las manos a una encimera.' },
  push1: { aim: 'Flexión con el cuerpo inclinado: el puente entre la pared y el suelo.', steps: ['Manos en el borde de una mesa o banco estable, al ancho de los hombros', 'Camina hacia atrás hasta tener el cuerpo recto', 'Baja el pecho al borde con los codos a 45°', 'Empuja hasta bloquear los brazos'], fix: 'Si la cadera se hunde, reduce la inclinación y piensa en "costillas abajo, glúteo apretado".', variant: 'Cuanto más bajo el apoyo, más difícil. Prueba una silla cuando la mesa se quede corta.' },
  push2: { aim: 'Recorrido completo de la flexión con la mitad de la carga.', steps: ['Rodillas en el suelo sobre algo blando, manos bajo los hombros', 'Alinea rodillas, cadera y cabeza', 'Baja el pecho hasta casi tocar el suelo', 'Empuja el suelo hasta estirar los brazos'], fix: 'Si la cadera se dobla hacia arriba, adelanta un poco las rodillas y aprieta glúteos: la línea va de rodillas a cabeza.', variant: 'Más difícil: haz la bajada en 3 segundos o las últimas 2 reps sobre los pies.' },
  push3: { aim: 'La flexión estándar: la base de todo el empuje.', steps: ['Manos bajo los hombros, pies juntos, cuerpo en plancha', 'Baja con los codos a 45° del cuerpo', 'El pecho casi toca el suelo', 'Empuja hasta bloquear los codos y separa las escápulas arriba'], fix: 'Cadera caída: aprieta glúteos y mete las costillas antes de bajar. Si no aguantas la línea, vuelve a las de rodillas en las últimas series.', variant: 'Más fácil: manos en un escalón. Más difícil: pausa de 2 s abajo.' },
  push4: { aim: 'Llevar el empuje a los tríceps con las manos juntas.', steps: ['Junta las manos bajo el esternón formando un rombo', 'Cuerpo en plancha, pies juntos', 'Baja con los codos pegados, apuntando hacia atrás', 'Empuja hasta estirar sin abrir los codos'], fix: 'Si los codos se abren hacia fuera, separa un poco las manos hasta que puedas mantenerlos pegados.', variant: 'Más fácil: de rodillas. Más difícil: pies elevados.' },
  push5: { aim: 'Más carga en hombro y pecho alto con los pies elevados.', steps: ['Pies sobre una silla o banco, manos en el suelo bajo los hombros', 'Cuerpo recto de talones a cabeza', 'Baja hasta casi tocar el suelo con la frente adelantada', 'Empuja fuerte hasta bloquear'], fix: 'Si la cadera se dobla, el ejercicio se convierte en un pike: aprieta abdomen o baja la altura de los pies.', variant: 'Más alto el apoyo de los pies, más difícil.' },
  push6: { aim: 'Cargar un brazo cada vez: el camino hacia la flexión a una mano.', steps: ['Manos muy abiertas, dedos un poco hacia fuera', 'Baja hacia una mano mientras el otro brazo queda estirado', 'Pecho junto a la mano que trabaja', 'Sube y repite hacia el otro lado'], fix: 'Si giras la cadera, el core se ha apagado: separa un poco los pies y aprieta glúteos.', variant: 'Más fácil: el brazo estirado sobre un balón. Más difícil: pausa abajo.' },
  push7: { aim: 'Adelantar los hombros por delante de las manos: fuerza de plancha.', steps: ['Manos a la altura de la cintura, dedos hacia fuera', 'Inclínate hasta que los hombros pasen por delante de las manos', 'Baja manteniendo esa inclinación', 'Empuja separando las escápulas'], fix: 'Si pierdes la inclinación al bajar, reduce cuánto te adelantas y hazlo más lento.', variant: 'Más fácil: menos inclinación. Más difícil: pies elevados.' },
  push8: { aim: 'Casi todo el peso sobre un brazo con la mínima ayuda.', steps: ['Una mano en el suelo bajo el hombro, la otra sobre un libro o balón', 'Pies abiertos para equilibrar', 'Baja controlando que no gire la cadera', 'Empuja sobre todo con la mano del suelo'], fix: 'Si giras el tronco, abre más los pies y usa un apoyo más alto para la mano de ayuda.', variant: 'Más difícil: apoyo más bajo o solo con la punta de los dedos.' },

  pull0: { aim: 'Fuerza de agarre y hombros activos colgado de la barra.', steps: ['Agarra la barra con las palmas hacia fuera, al ancho de los hombros', 'Cuélgate con los brazos estirados', 'Baja las escápulas: aleja los hombros de las orejas', 'Aguanta respirando con normalidad'], fix: 'Si los hombros suben a las orejas, piensa en "meter los hombros en los bolsillos de atrás".', variant: 'Más fácil: con los pies apoyados en una silla. Más difícil: a una mano alternando.' },
  pull0b: { aim: 'Primer patrón de tracción sin barra.', steps: ['Pasa una toalla por el pomo de una puerta cerrada y comprueba que aguanta', 'Agarra los extremos y pon los pies cerca de la puerta', 'Inclínate hacia atrás con los brazos estirados', 'Tira del pecho hacia la puerta juntando las escápulas'], fix: 'Si tiras solo con los brazos, empieza cada repetición juntando las escápulas.', variant: 'Cuanto más cerca de la puerta pones los pies, más difícil.' },
  pull1: { aim: 'Aprender a tirar con la espalda antes que con los brazos.', steps: ['Cuélgate de la barra con los brazos estirados', 'Sin doblar los codos, baja las escápulas', 'El cuerpo sube unos centímetros', 'Baja controlando y repite'], fix: 'Si doblas los codos, ya es una dominada: piensa en "pecho arriba, codos bloqueados".', variant: 'Más difícil: 2 s de pausa arriba.' },
  pull1b: { aim: 'Tracción horizontal con poca carga y casi sin material.', steps: ['Túmbate bajo una mesa robusta y agarra el borde', 'Dobla las rodillas con los pies en el suelo', 'Tira del pecho hacia la mesa', 'Baja hasta estirar los brazos'], fix: 'Si la cadera cae, aprieta glúteos y empuja con los talones.', variant: 'Más difícil: estira las piernas.' },
  pull2: { aim: 'Tirar del cuerpo hacia una barra baja con los pies en el suelo.', steps: ['Barra a la altura de la cadera, agarre al ancho de los hombros', 'Cuerpo recto con los talones en el suelo', 'Tira hasta que el pecho toque la barra juntando escápulas', 'Baja con control hasta estirar los brazos'], fix: 'Cadera colgando: aprieta glúteos y abdomen; si no puedes, flexiona las rodillas.', variant: 'Más fácil: rodillas dobladas. Más difícil: pies elevados.' },
  pull3: { aim: 'Fuerza en la parte excéntrica de la dominada: la bajada.', steps: ['Sube con un salto o una silla hasta tener la barbilla sobre la barra', 'Aprieta y empieza a bajar', 'Baja lo más lento que puedas (5 s)', 'Llega abajo con los brazos estirados'], fix: 'Si caes de golpe en la mitad, haz pausas de 1 s arriba, a mitad y abajo.', variant: 'Más difícil: 8 s de bajada.' },
  pull3b: { aim: 'Remo australiano con más peso del cuerpo.', steps: ['Pies sobre una silla, cuerpo recto bajo la barra o mesa', 'Agarre al ancho de los hombros', 'Tira del pecho hacia la barra', 'Baja con control'], fix: 'Si la cadera cae, vuelve a poner los pies en el suelo hasta dominar la línea.', variant: 'Más difícil: pausa de 2 s arriba.' },
  pull4: { aim: 'Tu primera dominada, con el agarre más asequible.', steps: ['Agarre con las palmas hacia ti, al ancho de los hombros', 'Cuélgate y baja las escápulas', 'Tira hasta pasar la barbilla por encima de la barra', 'Baja hasta estirar los brazos'], fix: 'Si te balanceas, cruza los pies y aprieta glúteos y abdomen.', variant: 'Más fácil: con una goma o con negativas. Más difícil: pausa arriba.' },
  pull4b: { aim: 'Aguantar arriba: la parte más dura de la tracción.', steps: ['Pies elevados, cuerpo recto bajo la barra', 'Tira hasta tocar la barra con el pecho', 'Aguanta 2 s arriba con las escápulas juntas', 'Baja con control'], fix: 'Si no llegas arriba, reduce la inclinación antes que acortar la pausa.', variant: 'Más difícil: 3 s de pausa.' },
  pull5: { aim: 'La dominada clásica con las palmas hacia fuera.', steps: ['Agarre prono, algo más abierto que los hombros', 'Cuélgate con las escápulas activas', 'Tira llevando los codos hacia las costillas', 'Barbilla sobre la barra y baja controlado'], fix: 'Medias repeticiones: baja siempre hasta estirar los brazos; cuenta solo las completas.', variant: 'Más difícil: agarre más estrecho o pausa arriba.' },
  pull5b: { aim: 'Remo a una mano: más carga sin barra.', steps: ['Toalla en el pomo, agárrala con una mano', 'Inclínate hacia atrás con el cuerpo recto', 'Tira sin girar el tronco', 'Baja con control y cambia de lado'], fix: 'Si giras el tronco, acerca los pies a la puerta: menos inclinación, más control.', variant: 'Más difícil: pies más cerca de la puerta.' },
  pull6: { aim: 'Potencia de tirón: la base del muscle-up.', steps: ['Cuélgate con las escápulas activas', 'Tira tan rápido y fuerte como puedas', 'Intenta que el pecho toque la barra', 'Baja controlado'], fix: 'Si usas impulso de piernas, aprieta glúteos y piernas juntas: la fuerza sale de la espalda.', variant: 'Más difícil: que la barra toque el esternón o más abajo.' },
  pull6b: { aim: 'Remo unilateral con mucha inclinación.', steps: ['Pies elevados, una mano en la barra o la mesa', 'Cuerpo recto y cadera cuadrada', 'Tira llevando el codo hacia atrás', 'Baja con control'], fix: 'Si giras la cadera, separa los pies para tener más base.', variant: 'Más difícil: pausa arriba.' },
  pull7: { aim: 'Cargar un brazo en la dominada.', steps: ['Agarre muy abierto', 'Tira hacia una mano mientras la otra queda estirada', 'Barbilla sobre la mano que trabaja', 'Baja y alterna'], fix: 'Si doblas el brazo de ayuda, haz menos recorrido hacia un lado hasta que puedas mantenerlo recto.', variant: 'Más fácil: el brazo de ayuda en una toalla más baja.' },
  pull7b: { aim: 'Remo a una mano con pausa: control total.', steps: ['Pies elevados, una mano en la barra', 'Tira hasta arriba', 'Aguanta 2 s sin girar', 'Baja controlado'], fix: 'Si la pausa te gira, reduce la inclinación del cuerpo.', variant: 'Más difícil: pausa de 3 s.' },
  pull8: { aim: 'Pasar de colgado a soporte por encima de la barra.', steps: ['Cuélgate con agarre algo más estrecho que los hombros', 'Tira explosivo hacia la cadera, no hacia la barbilla', 'Gira las muñecas y lleva el pecho por encima de la barra', 'Empuja como en un fondo hasta estirar los brazos'], fix: 'Si un brazo pasa antes que el otro, practica más dominadas explosivas y fondos en barra recta.', variant: 'Más fácil: con goma o negativas desde arriba.' },
  pull8b: { aim: 'Remo a una mano con peso extra.', steps: ['Mochila con peso a la espalda', 'Pies elevados, una mano en la barra', 'Tira sin girar el tronco', 'Baja con control'], fix: 'Si el peso te gira, quita carga antes que perder la línea.', variant: 'Ajusta la dificultad con el peso de la mochila.' },

  legs0: { aim: 'Aprender a sentarte y levantarte con la cadera atrás.', steps: ['De pie delante de una silla, pies al ancho de los hombros', 'Lleva la cadera atrás y abajo con los brazos al frente', 'Roza la silla sin dejarte caer', 'Sube empujando el suelo con todo el pie'], fix: 'Si las rodillas se juntan al subir, empújalas hacia fuera, en la línea de los pies.', variant: 'Más difícil: silla más baja o pausa de 2 s sentado.' },
  legs1: { aim: 'La sentadilla completa a peso corporal.', steps: ['Pies al ancho de los hombros, puntas un poco hacia fuera', 'Baja con la cadera atrás y el pecho alto', 'La cadera pasa por debajo de las rodillas si puedes', 'Sube empujando con todo el pie'], fix: 'Talones que se levantan: reparte el peso en todo el pie y trabaja la movilidad de tobillo.', variant: 'Más difícil: 3 s de bajada o pausa abajo.' },
  legs2: { aim: 'Fuerza y equilibrio sobre una pierna cada vez.', steps: ['De pie, da un paso largo adelante', 'Baja hasta que la rodilla de atrás casi roce el suelo', 'El tronco se mantiene vertical', 'Empuja con el pie de delante para volver'], fix: 'Si la rodilla delantera se va hacia dentro, apunta con ella al dedo pequeño del pie.', variant: 'Más difícil: zancadas hacia atrás o caminando.' },
  legs3: { aim: 'Sentadilla a una pierna con el pie de atrás apoyado.', steps: ['Empeine trasero sobre una silla o banco', 'Pie delantero a un paso largo', 'Baja recto con la pierna de delante', 'Sube empujando con el talón delantero'], fix: 'Si te empuja la pierna de atrás, adelanta más el pie delantero y carga el peso en él.', variant: 'Más difícil: 3 s de bajada o con mochila.' },
  legs4: { aim: 'Potencia de piernas y aterrizajes seguros.', steps: ['Baja a sentadilla completa', 'Salta explosivo estirando todo el cuerpo', 'Aterriza suave sobre la parte delantera del pie', 'Encadena la siguiente bajada'], fix: 'Si aterrizas con ruido y rodillas rígidas, amortigua doblando cadera y rodillas a la vez.', variant: 'Más fácil: sin salto, subiendo de puntillas.' },
  legs5: { aim: 'Sentadilla a una pierna con ayuda de las manos.', steps: ['Agárrate a un marco de puerta o poste', 'Pierna libre estirada al frente', 'Baja todo lo que puedas sobre una pierna', 'Sube usando las manos lo mínimo'], fix: 'Si el talón se levanta, pon un libro bajo el talón mientras ganas movilidad.', variant: 'Menos ayuda de las manos cada semana.' },
  legs6: { aim: 'Sentadilla a una pierna con la rodilla de atrás hacia el suelo.', steps: ['De pie sobre una pierna, agarra el pie trasero', 'Baja doblando la pierna de apoyo', 'Toca el suelo suave con la rodilla de atrás', 'Sube sin impulso'], fix: 'Si te inclinas mucho hacia delante, apóyate en la pared con la mano libre.', variant: 'Más difícil: sin soltar el pie ni apoyarte.' },
  legs7: { aim: 'Sentadilla completa a una pierna sin ayuda.', steps: ['De pie sobre una pierna, brazos al frente', 'Pierna libre estirada delante', 'Baja hasta el fondo controlando', 'Sube sin rebote'], fix: 'Si pierdes el equilibrio atrás, adelanta más los brazos o sujeta un peso ligero delante.', variant: 'Más fácil: bajar a una caja o banco.' },

  core0: { aim: 'Aguantar el tronco recto: la base de todo el core.', steps: ['Antebrazos en el suelo con los codos bajo los hombros', 'Pies juntos y cuerpo recto', 'Aprieta glúteos y mete las costillas', 'Aguanta respirando'], fix: 'Si se hunde la lumbar, aprieta glúteos y empuja el suelo con los antebrazos.', variant: 'Más fácil: de rodillas. Más difícil: levanta un pie.' },
  core1: { aim: 'Mover brazos y piernas sin que se mueva la lumbar.', steps: ['Boca arriba, brazos al techo, rodillas a 90°', 'Pega la lumbar al suelo', 'Estira un brazo y la pierna contraria a la vez', 'Vuelve y alterna'], fix: 'Si la lumbar se despega, no bajes tanto la pierna.', variant: 'Más difícil: más lento, con pausa de 2 s estirado.' },
  core2: { aim: 'Aprender la posición "hollow" con palanca corta.', steps: ['Boca arriba, lumbar pegada al suelo', 'Despega hombros y pies', 'Rodillas recogidas hacia el pecho', 'Aguanta respirando'], fix: 'Si se despega la lumbar, recoge más las rodillas.', variant: 'Más difícil: estira una pierna.' },
  core3: { aim: 'La posición base de la gimnasia: forma de plátano.', steps: ['Boca arriba, lumbar pegada', 'Brazos estirados por detrás de la cabeza', 'Piernas estiradas y juntas, a un palmo del suelo', 'Aguanta sin que se despegue la lumbar'], fix: 'Si se arquea la espalda, sube las piernas o acerca los brazos a los costados.', variant: 'Más difícil: balanceo en hollow (hollow rocks).' },
  core4: { aim: 'Core colgado de la barra.', steps: ['Cuélgate con las escápulas activas', 'Sube las rodillas al pecho', 'Redondea un poco la pelvis arriba', 'Baja lento sin balanceo'], fix: 'Si te balanceas, para un segundo abajo antes de cada repetición.', variant: 'Más difícil: piernas estiradas.' },
  core4b: { aim: 'Elevar la pelvis: core inferior en el suelo.', steps: ['Boca arriba, rodillas dobladas en el aire', 'Brazos en el suelo a los lados', 'Lleva las rodillas al pecho despegando la cadera', 'Baja lento'], fix: 'Si usas impulso, baja en 3 segundos.', variant: 'Más difícil: piernas más estiradas.' },
  core5: { aim: 'Primer paso del L-sit: aguantar con las rodillas recogidas.', steps: ['Apóyate en paralelas o dos sillas con los brazos estirados', 'Baja los hombros, lejos de las orejas', 'Recoge las rodillas al pecho', 'Aguanta sin balancearte'], fix: 'Si se te suben los hombros, empuja las barras hacia abajo.', variant: 'Más difícil: estira una pierna.' },
  core5b: { aim: 'Tuck L-sit en el suelo: empuje y compresión.', steps: ['Siéntate con las manos junto a la cadera', 'Empuja el suelo hasta despegar el culo', 'Recoge las rodillas', 'Aguanta'], fix: 'Si no despegas, usa libros bajo las manos para ganar altura.', variant: 'Más difícil: menos altura bajo las manos.' },
  core6: { aim: 'Elevaciones de piernas estiradas colgado.', steps: ['Cuélgate con las escápulas activas', 'Piernas juntas y estiradas', 'Súbelas hasta la horizontal o más', 'Baja lento'], fix: 'Si doblas las rodillas, sube menos pero con las piernas estiradas.', variant: 'Más difícil: hasta tocar la barra.' },
  core6b: { aim: 'Elevaciones de piernas en el suelo.', steps: ['Boca arriba, lumbar pegada', 'Piernas estiradas y juntas', 'Súbelas hasta la vertical', 'Baja sin tocar el suelo'], fix: 'Si se despega la lumbar al bajar, para antes del suelo.', variant: 'Más difícil: baja en 4 s.' },
  core7: { aim: 'El L-sit completo: piernas estiradas al frente.', steps: ['Apóyate con los brazos estirados', 'Hombros abajo', 'Estira las piernas paralelas al suelo', 'Aguanta con las rodillas bloqueadas'], fix: 'Si se te doblan las rodillas, aprieta los cuádriceps y saca las puntas.', variant: 'Más fácil: una pierna recogida.' },
  core7b: { aim: 'L-sit en el suelo con libros bajo las manos.', steps: ['Siéntate con las manos sobre libros junto a la cadera', 'Empuja y despega el culo', 'Estira las piernas al frente', 'Aguanta'], fix: 'Si los talones tocan el suelo, recoge una pierna.', variant: 'Más difícil: menos libros.' },
  core8: { aim: 'Llevar los pies a la barra con control.', steps: ['Cuélgate con las escápulas activas', 'Sube las piernas estiradas', 'Toca la barra con las puntas', 'Baja lento sin balanceo'], fix: 'Si te balanceas, empieza cada repetición desde parado.', variant: 'Más fácil: rodillas a los codos.' },
  core8b: { aim: 'Compresión explosiva en el suelo.', steps: ['Tumbado estirado, brazos por detrás de la cabeza', 'Sube piernas y tronco a la vez', 'Toca los pies arriba', 'Baja controlado'], fix: 'Si las piernas se doblan, haz menos recorrido.', variant: 'Más fácil: una pierna cada vez.' },

  dips0: { aim: 'Fondos con poca carga para preparar hombros y tríceps.', steps: ['Manos en el borde de un banco o silla detrás de ti', 'Pies en el suelo con las rodillas dobladas', 'Baja hasta que los codos lleguen a 90°', 'Empuja hasta estirar los brazos'], fix: 'Si los hombros se van hacia delante, mantén la espalda cerca del banco y el pecho abierto.', variant: 'Más difícil: piernas estiradas.' },
  dips1: { aim: 'Fondos en banco con más carga.', steps: ['Manos en el banco, piernas estiradas', 'Espalda cerca del banco', 'Baja hasta 90° de codo', 'Empuja hasta estirar'], fix: 'Si notas el hombro delante, reduce la profundidad.', variant: 'Más difícil: pies elevados.' },
  dips2: { aim: 'Aguantar arriba en paralelas: hombros fuertes y estables.', steps: ['Súbete a las paralelas con los brazos bloqueados', 'Hombros abajo, pecho abierto', 'Piernas juntas y quietas', 'Aguanta'], fix: 'Encoger los hombros: empuja el suelo lejos de ti y alarga el cuello.', variant: 'Más difícil: con leves inclinaciones adelante y atrás.' },
  dips2b: { aim: 'Fondos en banco con los pies elevados.', steps: ['Manos en un banco, pies en otra silla', 'Cadera cerca del banco', 'Baja hasta 90° de codo', 'Empuja hasta estirar'], fix: 'Si te alejas del banco, el hombro sufre: roza el borde con la espalda.', variant: 'Más difícil: lento o con peso en el regazo.' },
  dips3: { aim: 'Fuerza de fondo trabajando la bajada.', steps: ['Empieza arriba en las paralelas', 'Inclina un poco el tronco adelante', 'Baja en 4-5 segundos', 'Apoya los pies para volver arriba'], fix: 'Si caes al final, para la bajada donde aún controlas.', variant: 'Más difícil: 8 s de bajada.' },
  dips3b: { aim: 'Fondos en banco lentos: tiempo bajo tensión.', steps: ['Pies elevados, manos en el banco', 'Baja en 3 segundos', 'Pausa de 1 s abajo', 'Sube'], fix: 'Si aceleras, cuenta en voz alta.', variant: 'Más difícil: con peso.' },
  dips4: { aim: 'El fondo completo en paralelas.', steps: ['Arriba con los brazos bloqueados', 'Inclínate un poco hacia delante', 'Baja hasta que los hombros queden a la altura de los codos', 'Empuja hasta bloquear'], fix: 'Si encoges los hombros abajo, reduce la profundidad y piensa en "hombros lejos de las orejas".', variant: 'Más fácil: negativas. Más difícil: pausa abajo.' },
  dips4b: { aim: 'Fondos en banco con peso.', steps: ['Mochila en el regazo', 'Manos en el banco, piernas estiradas', 'Baja hasta 90° de codo', 'Empuja hasta estirar'], fix: 'Si te duele delante del hombro, quita peso o profundidad.', variant: 'Ajusta con el peso de la mochila.' },
  dips5: { aim: 'Volumen de fondos: resistencia de empuje.', steps: ['Fondos completos', 'Ritmo constante', 'Sin rebotes abajo', 'Bloquea arriba en cada repetición'], fix: 'Si se acorta el recorrido al cansarte, para la serie ahí.', variant: 'Más difícil: con lastre.' },
  dips5b: { aim: 'Flexiones diamante lentas: tríceps a tope.', steps: ['Manos en rombo bajo el esternón', 'Baja en 3 segundos', 'Pausa abajo', 'Empuja'], fix: 'Si los codos se abren, separa un poco las manos.', variant: 'Más difícil: pies elevados.' },
  dips6: { aim: 'Fondos sobre una barra recta: la segunda mitad del muscle-up.', steps: ['Apóyate sobre la barra con los brazos estirados', 'La barra queda delante de la cadera', 'Baja inclinando el tronco adelante', 'Empuja hasta estirar'], fix: 'Si la barra se te clava en la tripa, inclínate más adelante.', variant: 'Más fácil: negativas.' },
  dips6b: { aim: 'Diamante con los pies elevados.', steps: ['Pies en una silla, manos en rombo', 'Cuerpo recto', 'Baja con los codos pegados', 'Empuja'], fix: 'Si la cadera se dobla, baja la altura de los pies.', variant: 'Más difícil: más altura.' },

  hs0: { aim: 'Empuje vertical: el primer paso hacia el pino.', steps: ['Ponte en V invertida con la cadera alta', 'Manos al ancho de los hombros', 'Baja la cabeza hacia el suelo, por delante de las manos', 'Empuja hasta estirar los brazos'], fix: 'Si la cabeza cae entre las manos, el hombro no trabaja: la cabeza baja formando un triángulo con las manos.', variant: 'Más difícil: acerca los pies a las manos.' },
  hs1: { aim: 'Acostumbrarte a cargar los hombros boca abajo.', steps: ['Manos en el suelo, de espaldas a la pared', 'Sube los pies por la pared', 'Forma una L con cadera sobre hombros', 'Aguanta empujando el suelo'], fix: 'Si los hombros se hunden, empuja el suelo y alarga los brazos.', variant: 'Más fácil: pies más bajos en la pared.' },
  hs2: { aim: 'Pino de cara a la pared: la línea correcta.', steps: ['De espaldas a la pared, manos en el suelo', 'Camina con los pies por la pared', 'Acerca las manos hasta quedar casi vertical', 'Aguanta con el cuerpo recto y empujando'], fix: 'Si arqueas la espalda, aprieta glúteos y mete las costillas.', variant: 'Más difícil: manos más cerca de la pared.' },
  hs3: { aim: 'Pike con los pies elevados: más carga vertical.', steps: ['Pies en una silla, manos en el suelo', 'Cadera sobre los hombros', 'Baja la cabeza hacia el suelo', 'Empuja hasta estirar'], fix: 'Si el tronco no está vertical, acerca las manos a la silla.', variant: 'Más difícil: más altura.' },
  hs4: { aim: 'Pino de cara a la pared aguantando más tiempo.', steps: ['Sube como en el pino de cara a la pared', 'Cuerpo recto y apretado', 'Empuja el suelo todo el rato', 'Aguanta 60 s de calidad'], fix: 'Si te hundes al final, corta la serie antes y suma tiempo poco a poco.', variant: 'Más difícil: hombros abiertos y manos más cerca de la pared.' },
  hs5: { aim: 'Fuerza para la flexión en pino: la bajada.', steps: ['En pino contra la pared', 'Pon un cojín bajo la cabeza', 'Baja en 4 segundos', 'Baja del pino y repite'], fix: 'Si los codos se abren, coloca las manos un poco más estrechas.', variant: 'Más difícil: 6 s de bajada.' },
  hs6: { aim: 'Equilibrio en pino sin pared.', steps: ['Aprende antes a salir rodando o girando', 'Patada suave al pino', 'Busca la línea recta', 'Corrige con los dedos'], fix: 'Si te pasas, sal girando: nunca te quedes rígido cayendo.', variant: 'Más fácil: despegar solo un pie de la pared.' },
  hs7: { aim: 'Flexión completa en pino contra la pared.', steps: ['En pino contra la pared', 'Baja hasta tocar el suelo con la cabeza', 'Empuja hasta estirar los brazos', 'Mantén el cuerpo apretado'], fix: 'Si arqueas la espalda al empujar, aprieta glúteos.', variant: 'Más difícil: déficit con las manos sobre libros.' },
};

export const EXINFO = Object.fromEntries(Object.keys(C).map(id => [id, { ...C[id], pose: poseFor(id) }]));
EXINFO.burpee = { pose: { a: BURPEE[0], b: BP_PLANK, seq: BURPEE, props: ['floor'], vb: [0, -34, 200, 186] } };

// Índice: id → { track, index, isAlt, base }
const INDEX = {};
for (const [t, tr] of Object.entries(TRACKS)) {
  tr.levels.forEach((l, i) => {
    INDEX[l.id] = { track: t, index: i, isAlt: false, ex: l };
    if (l.alt) INDEX[l.alt.id] = { track: t, index: i, isAlt: true, ex: { ...l, ...l.alt } };
  });
}

export function exInfo(id) {
  const ix = INDEX[id];
  if (!ix) return null;
  return { ...ix.ex, id, track: ix.track, index: ix.index, isAlt: ix.isAlt, cues: ix.ex.cues || [], mistakes: ix.ex.mistakes || [], ...EXINFO[id] };
}
