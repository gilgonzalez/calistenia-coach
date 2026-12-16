// Calentamiento y estiramientos: biblioteca con ids, variedad automática y los que elige el entrenador.
// Cada hueco tiene varias opciones que rotan con tus entrenos, para no repetir siempre lo mismo.
// Formato guiado: secs = temporizador, reps = repeticiones, sets = rondas, side = por lado.
import { WARMUP, COOLDOWN, MOBILITY } from './data.js';

const g = (id, name, dose, desc, o = {}) => ({ id, name, ...dose, desc, ...o });
const [jacks, arms, cat, squats] = WARMUP.general;
const [chest, lat, quad, child] = COOLDOWN;
const mob = name => MOBILITY.find(x => x.name.startsWith(name));

// joints: zonas que carga; con molestias ahí, se elige otra opción del mismo hueco
const WARM = {
  pulse: [
    { id: 'w_jacks', ...jacks },
    g('w_rope', 'Comba imaginaria', { secs: 60 }, 'Salta bajito con los pies juntos girando las muñecas como si llevaras una comba. Aterriza suave, sobre la parte delantera del pie.', { yt: 'imaginary jump rope' }),
    g('w_boxer', 'Desplazamientos de boxeador', { secs: 60 }, 'Pasos rápidos y cortos a los lados con la guardia alta, soltando golpes suaves al aire. Hombros relajados.', { yt: 'boxer shuffle warm up' }),
    g('w_knees', 'Skipping suave', { secs: 45 }, 'Carrera en el sitio subiendo las rodillas a la altura de la cadera, con braceo. Ritmo alegre, sin ahogarte.', { yt: 'high knees' }),
  ],
  arms: [
    { id: 'w_arms', ...arms },
    g('w_hug', 'Abrazos cruzados', { secs: 30 }, 'Abre los brazos en cruz y ciérralos abrazándote, alternando el que va por encima. De suave a amplio.', { yt: 'arm hugs dynamic stretch' }),
    g('w_wall_angels', 'Ángeles en la pared', { reps: 10 }, 'Espalda y lumbar contra la pared, brazos en forma de W. Súbelos hasta la Y sin despegar las manos y vuelve.', { yt: 'wall angels' }),
    g('w_swim', 'Nadador de pie', { secs: 40 }, 'Brazadas de crol amplias 20 s y de espalda otros 20 s, dejando que el tronco gire.', { yt: 'arm swings swimmer warm up' }),
  ],
  spine: [
    { id: 'w_cat', ...cat },
    g('w_thread', 'Enhebrar la aguja', { reps: 6, side: true }, 'A cuatro patas, pasa un brazo por debajo del otro girando la espalda alta y vuelve abriéndolo hacia el techo.', { yt: 'thread the needle stretch' }),
    g('w_inch', 'Oruga (inchworm)', { reps: 6 }, 'De pie, baja las manos al suelo, camina con ellas hasta la plancha y vuelve. Rodillas blandas si tiran los isquios.', { yt: 'inchworm exercise', joints: ['wrist'] }),
    g('w_roll', 'Rodar vértebra a vértebra', { reps: 6 }, 'De pie, baja redondeando la espalda poco a poco desde el cuello, deja caer los brazos y sube igual de despacio.', { yt: 'standing roll down' }),
  ],
  legs: [
    { id: 'w_squat', ...squats },
    g('w_swing', 'Balanceos de pierna', { reps: 12, side: true }, 'Apoyado en la pared, balancea la pierna adelante y atrás, cada vez un poco más amplio y sin mover la espalda.', { yt: 'leg swings' }),
    g('w_bridge', 'Puente de glúteo', { reps: 12 }, 'Tumbado boca arriba, pies cerca del glúteo. Sube la cadera apretando y aguanta 1 s arriba.', { yt: 'glute bridge' }),
    g('w_lunge', 'Zancadas atrás alternas', { reps: 10 }, 'Paso atrás, baja con control hasta casi tocar el suelo con la rodilla y vuelve. Alterna las piernas.', { yt: 'reverse lunge', joints: ['knee'] }),
  ],
  wrist: [
    { id: 'w_wrist', ...WARMUP.wrist },
    g('w_wrist_circ', 'Círculos de muñeca con dedos entrelazados', { secs: 40 }, 'Entrelaza los dedos y dibuja ochos amplios con las muñecas, 20 s en cada sentido. Termina abriendo y cerrando los puños.', { yt: 'wrist circles interlaced' }),
    g('w_wrist_pulse', 'Elevaciones de palma en el suelo', { reps: 12 }, 'A cuatro patas, despega la base de la palma dejando los dedos apoyados y baja despacio. Fortalece y calienta el antebrazo.', { yt: 'wrist push ups palm raises', joints: ['wrist'] }),
  ],
  scap: [
    { id: 'w_scap', ...WARMUP.scap },
    g('w_ytw', 'Y-T-W tumbado', { reps: 6 }, 'Boca abajo, levanta los brazos formando una Y, luego una T y luego una W, juntando los omóplatos. Eso es una repetición.', { yt: 'prone YTW' }),
    g('w_scap_pull', 'Retracciones de escápulas de pie', { reps: 12 }, 'Brazos al frente; junta los omóplatos tirando de los codos hacia atrás, aguanta 1 s y suelta.', { yt: 'standing scapular retraction' }),
  ],
  shoulder: [
    { id: 'w_shoulder', ...WARMUP.shoulder },
    g('w_downdog', 'Perro boca abajo a plancha', { reps: 8 }, 'Desde la plancha, lleva la cadera arriba y atrás empujando el suelo con los hombros junto a las orejas. Vuelve a la plancha.', { yt: 'downward dog to plank', joints: ['wrist'] }),
    g('w_wall_slide', 'Deslizamientos de antebrazo en pared', { reps: 10 }, 'Antebrazos apoyados en la pared, deslízalos hacia arriba empujando suavemente y baja con control.', { yt: 'forearm wall slides' }),
  ],
  hips: [
    { id: 'w_hips', ...WARMUP.hips },
    g('w_9090', 'Cambios 90/90', { reps: 8 }, 'Sentado con las rodillas dobladas a 90°, llévalas a un lado y al otro sin despegar los talones. Apóyate en las manos si hace falta.', { yt: '90 90 hip switches' }),
    g('w_worlds', 'El mejor estiramiento del mundo', { reps: 5, side: true }, 'Zancada larga, codo hacia el pie de delante y después gira abriendo ese brazo hacia el techo.', { yt: 'worlds greatest stretch' }),
  ],
};
const COOL = {
  chest: [
    { id: 's_chest', ...chest },
    g('s_chest_floor', 'Pectoral tumbado con giro', { secs: 30, side: true }, 'Boca abajo con un brazo en cruz, gira el cuerpo hacia ese lado hasta notar el pecho. Suave.', { yt: 'prone chest stretch floor', joints: ['shoulder'] }),
    g('s_triceps', 'Tríceps por detrás de la cabeza', { secs: 30, side: true }, 'Lleva la mano a la espalda por encima del hombro y empuja el codo con la otra mano, sin arquear la lumbar.', { yt: 'overhead triceps stretch' }),
    g('s_sphinx', 'Esfinge', { secs: 45 }, 'Boca abajo, apoya los antebrazos y levanta el pecho alejando los hombros de las orejas. Abre pecho y abdomen.', { yt: 'sphinx pose', joints: ['lower_back'] }),
  ],
  back: [
    { id: 's_lat', ...lat },
    g('s_puppy', 'Cachorro (hombros y dorsal)', { secs: 45 }, 'A cuatro patas, camina con las manos hacia delante y lleva el pecho al suelo con la cadera sobre las rodillas.', { yt: 'puppy pose' }),
    g('s_cross', 'Hombro cruzado', { secs: 30, side: true }, 'Cruza un brazo estirado por delante del pecho y acércalo con el otro. Hombro abajo.', { yt: 'cross body shoulder stretch' }),
    g('s_side', 'Inclinación lateral de pie', { secs: 30, side: true }, 'Brazo por encima de la cabeza e inclínate hacia el lado contrario, alargando todo el costado.', { yt: 'standing side bend stretch' }),
  ],
  legs: [
    { id: 's_quad', ...quad },
    { id: 's_pike', ...mob('Pinza') },
    g('s_ham', 'Isquios con pierna adelantada', { secs: 30, side: true }, 'Talón de delante apoyado con la pierna estirada, cadera atrás y espalda larga, hasta notar la parte trasera del muslo.', { yt: 'standing hamstring stretch' }),
    g('s_calf', 'Gemelo en la pared', { secs: 30, side: true }, 'Manos en la pared, pierna de atrás estirada y talón pegado al suelo. Lleva la cadera hacia delante.', { yt: 'wall calf stretch' }),
  ],
  hips: [
    { id: 's_flexor', ...mob('Estiramiento de flexor') },
    g('s_fig4', 'Figura 4 tumbado (glúteo)', { secs: 40, side: true }, 'Boca arriba, cruza un tobillo sobre la rodilla contraria y tira del muslo hacia ti.', { yt: 'figure 4 stretch supine' }),
    g('s_butterfly', 'Mariposa', { secs: 45 }, 'Sentado con las plantas juntas, deja caer las rodillas e inclínate con la espalda larga.', { yt: 'butterfly stretch' }),
    { id: 's_squat', ...mob('Sentadilla profunda'), secs: 40, sets: 1, joints: ['knee'] },
  ],
  calm: [
    { id: 's_child', ...child },
    g('s_twist', 'Torsión tumbado', { secs: 40, side: true }, 'Boca arriba, lleva las rodillas dobladas a un lado y mira al contrario. Suelta el aire y deja que pese.', { yt: 'supine spinal twist' }),
    g('s_legs_up', 'Piernas en la pared', { secs: 90 }, 'Tumbado con las piernas apoyadas en vertical contra la pared. Respira lento: 4 s al coger aire, 6 s al soltarlo.', { yt: 'legs up the wall' }),
    g('s_breath', 'Respiración 4-6 tumbado', { secs: 60 }, 'Boca arriba, una mano en el abdomen. Coge aire 4 s y suéltalo en 6. Baja las pulsaciones.', { yt: 'diaphragmatic breathing' }),
  ],
};

export const PARTS = { warmup: { icon: '🔥', name: 'Calentamiento' }, cooldown: { icon: '🧊', name: 'Estiramientos' } };
const BOOK = new Map([...Object.values(WARM), ...Object.values(COOL)].flat().map(x => [x.id, x]));
export const items = () => [...BOOK.values()];

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const find = ref => BOOK.get(ref) || items().find(x => norm(x.name) === norm(ref)) || null;

// ---------- Automático ----------
// turn: cuántos entrenos llevas. Cada hueco avanza una opción por entreno: dos seguidos nunca coinciden.
const choose = (pool, turn, pains) => { const ok = pool.filter(x => !x.joints?.some(j => pains.includes(j))); return { ...ok[turn % ok.length] }; };
const some = (tracks, list) => list.some(t => tracks.has(t));

export function autoWarmup(tracks, turn = 0, pains = []) {
  const slots = ['pulse', 'arms', 'spine', 'legs'];
  if (some(tracks, ['push', 'handstand', 'dips'])) slots.push('wrist');
  if (some(tracks, ['pull', 'dips'])) slots.push('scap');
  if (tracks.has('handstand')) slots.push('shoulder');
  if (tracks.has('legs')) slots.push('hips');
  return slots.map(s => choose(WARM[s], turn, pains));
}

export function autoCooldown(tracks, turn = 0, pains = []) {
  const any = ![...tracks].some(Boolean); // sin saber qué se trabaja (MyGym, ejercicios libres): un poco de todo
  const slots = [];
  if (any || some(tracks, ['push', 'handstand', 'dips'])) slots.push('chest');
  if (any || some(tracks, ['pull', 'dips', 'handstand'])) slots.push('back');
  if (any || tracks.has('legs')) slots.push('legs');
  slots.push('hips', 'calm');
  return slots.map(s => choose(COOL[s], turn, pains));
}

// ---------- Elegido por el entrenador ----------
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const validGuided = x => !!x && typeof x === 'object' && typeof x.exercise === 'string' && x.exercise.trim().length > 1
  && (x.secs == null || int(x.secs, 5, 600)) && (x.reps == null || int(x.reps, 1, 100)) && !(x.secs != null && x.reps != null)
  && (x.sets == null || int(x.sets, 1, 5)) && (x.per_side == null || typeof x.per_side === 'boolean') && (x.how_to == null || typeof x.how_to === 'string');
export const validList = l => Array.isArray(l) && l.length >= 1 && l.length <= 12 && l.every(validGuided);

// Lo que pide el entrenador → ejercicio guiado. known: busca en el catálogo principal, por si usa uno de ahí
export function toItem(x, known) {
  const ref = x.exercise.trim();
  const base = find(ref);
  const k = base ? null : known?.(ref);
  const it = base ? { ...base } : k ? { name: k.name, desc: k.desc, side: !!k.side, ...(k.type === 'time' ? { secs: Math.min(k.target, 45) } : { reps: Math.min(k.target, 12) }) }
    : { name: ref.slice(0, 80), desc: '', secs: 30 };
  if (x.secs != null) { delete it.reps; it.secs = x.secs; }
  if (x.reps != null) { delete it.secs; it.reps = x.reps; }
  if (x.sets != null) it.sets = x.sets;
  if (x.per_side != null) it.side = x.per_side;
  if (x.how_to && !it.desc) it.desc = x.how_to.slice(0, 400);
  return it;
}

export const dose = it => `${it.secs ? `${it.secs} s` : `${it.reps} reps`}${it.side ? ' por lado' : ''}${(it.sets || 1) > 1 ? ` · ${it.sets} rondas` : ''}`;
export const listText = l => l.map(it => `${it.id ? `${it.id} ` : ''}${it.name} (${dose(it)})`).join(', ');
export const catalogText = () => Object.entries({ Calentamiento: WARM, Estiramientos: COOL })
  .map(([t, pools]) => `${t}:\n${Object.values(pools).flat().map(x => `${x.id} = ${x.name} (${dose(x)})`).join('\n')}`).join('\n');
