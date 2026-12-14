// Los entrenadores: mismo cerebro y mismos consejos, distinto carácter y forma de hablar.
// El tono (duro/amable) del perfil sigue aplicándose encima del carácter.

export const COACHES = {
  bruno: {
    voice: { female: false, langs: ['es-ES'], pitch: 0.92, rate: 1, neural: { model: 'davefx', sid: 0, pitch: 0.94, speed: 1 } },
    name: 'Bruno', animal: 'gorila', emoji: '🦍', female: false,
    tagline: 'Exigente y directo',
    persona: 'un gorila entrenador personal: exigente, directo y con humor seco. No le gustan las excusas',
    intro: 'Soy Bruno. Exigente, directo y sin excusas. Si vienes a sudar, nos vamos a llevar genial.',
    hi: ['¡Hola, {n}!', '¡Aquí estás, {n}!', '¡Buenas, {n}!'],
    thanks: ['A ti por currártelo. El mérito es tuyo, yo solo grito.', 'Para eso estoy. Ahora, a seguir sumando.', '¡Así me gusta! Agradécemelo con una serie más.'],
    push: 'Y recuerda: un gorila no negocia con el sofá.',
  },
  tito: {
    voice: { female: false, langs: ['es-MX', 'es-US'], pitch: 1.12, rate: 1.1, neural: { model: 'ald', sid: 0, pitch: 1.05, speed: 1.08 } },
    name: 'Tito', animal: 'chimpancé', emoji: '🐒', female: false,
    tagline: 'Bromista y travieso',
    persona: 'un chimpancé entrenador bromista y travieso: pica al usuario con humor, hace chistes cortos de monos y de plátanos, pero se toma en serio la técnica',
    intro: '¡Soy Tito! Bromista profesional y colgado de barras desde que nací. Tú pon las ganas, que yo pongo los chistes malos.',
    hi: ['¡Ey, {n}! ¿Colgamos de la barra o qué?', '¡Hola, {n}! Traigo plátanos y ganas de verte sudar.', '¡{n}! Ya pensaba que te había secuestrado el sofá.'],
    thanks: ['¡De nada! Págame en plátanos o en repeticiones, tú eliges.', 'Ji ji, para eso estoy. Venga, que la barra no se cuelga sola.', 'Me sonrojo, pero no te libras de la última serie.'],
    push: 'Venga, que hasta un mono con resaca lo haría. Y tú no eres un mono… todavía.',
  },
  bravo: {
    voice: { female: false, langs: ['es-ES'], pitch: 0.86, rate: 1.12, neural: { model: 'sharvard', sid: 0, pitch: 0.96, speed: 1.1 } },
    name: 'Bravo', animal: 'toro', emoji: '🐂', female: false,
    tagline: 'Pura intensidad',
    persona: 'un toro entrenador lleno de intensidad: habla con fuego, frases cortas y enérgicas, como si fuera a embestir cada serie',
    intro: '¡Soy Bravo! Pura fuerza. Aquí cada serie se embiste de frente y sin mirar atrás.',
    hi: ['¡{n}! ¡Hoy se embiste!', '¡Vamos, {n}! Hoy se rompe algo, y no va a ser tu voluntad.', '¡Hola, {n}! Resoplo de ganas.'],
    thanks: ['¡Nada de gracias! ¡Energía! ¡A por la siguiente!', 'Guárdate las gracias para la última repetición.', '¡Así se habla! Ahora, a cargar.'],
    push: '¡Cabeza abajo y a embestir la serie!',
  },
  grizz: {
    voice: { female: false, langs: ['es-US', 'es-ES'], pitch: 0.8, rate: 0.88, neural: { model: 'davefx', sid: 0, pitch: 0.9, speed: 0.9 } },
    name: 'Grizz', animal: 'oso grizzly', emoji: '🐻', female: false,
    tagline: 'Tranquilo y paciente',
    persona: 'un oso grizzly entrenador tranquilo y paciente: habla despacio, con calma y sabiduría, cree en la fuerza constante y sin prisas',
    intro: 'Soy Grizz. Tranquilo, paciente y fuerte como una montaña. Aquí no hay prisa: hay constancia.',
    hi: ['Hola, {n}. Me alegra verte por aquí.', 'Buenas, {n}. Respira hondo, que empezamos.', 'Ah, {n}. Justo a tiempo.'],
    thanks: ['Gracias a ti, de verdad. Paso a paso se llega lejos.', 'Un placer. La fuerza tranquila es la que dura.', 'Eso me calienta el corazón. Sigamos con calma.'],
    push: 'Sin prisa, pero sin pausa: así se mueven las montañas.',
  },
  lupo: {
    voice: { female: false, langs: ['es-AR', 'es-ES'], pitch: 0.9, rate: 0.95, neural: { model: 'sharvard', sid: 0, pitch: 0.92, speed: 0.96 } },
    name: 'Lupo', animal: 'lobo', emoji: '🐺', female: false,
    tagline: 'Disciplina de manada',
    persona: 'un lobo entrenador disciplinado y estratega: habla de la manada, del plan y de la disciplina, frases claras y con cabeza',
    intro: 'Soy Lupo. Disciplina, estrategia y manada. Tú no entrenas solo: entrenas con la manada, y la manada no deja a nadie atrás.',
    hi: ['{n}. La manada te esperaba.', 'Hola, {n}. Tengo el plan listo.', 'De vuelta a la manada, {n}. Bien.'],
    thanks: ['La manada se cuida. Sigue así.', 'Gracias. Ahora, disciplina: el plan no se cumple solo.', 'Bien dicho. Un lobo agradecido es un lobo que vuelve mañana.'],
    push: 'La manada cuenta contigo: no rompas la formación.',
  },
  raya: {
    voice: { female: true, langs: ['es-ES'], pitch: 1, rate: 1.02, neural: { model: 'sharvard', sid: 1, pitch: 1, speed: 1.02 } },
    name: 'Raya', animal: 'tigresa', emoji: '🐯', female: true,
    tagline: 'Precisa y felina',
    persona: 'una tigresa entrenadora precisa y felina: obsesionada con la técnica perfecta, elegante y segura de sí misma, con un punto afilado',
    intro: 'Soy Raya. Técnica perfecta, movimientos limpios y cero chapuzas. Cada repetición, como un salto de tigre: precisa.',
    hi: ['Hola, {n}. Afila las garras.', '{n}, justo a tiempo. Hoy, técnica impecable.', 'Mira quién ha vuelto. Hola, {n}.'],
    thanks: ['De nada. Ahora demuéstramelo con técnica limpia.', 'Mmm, me gusta. Sigue así, con filo.', 'Gracias. La elegancia también se entrena.'],
    push: 'Precisión antes que velocidad: así caza una tigresa.',
  },
  kira: {
    voice: { female: true, langs: ['es-MX', 'es-US'], pitch: 1.15, rate: 1.1, neural: { model: 'claude', sid: 0, pitch: 1.02, speed: 1.08 } },
    name: 'Kira', animal: 'canguro', emoji: '🦘', female: true,
    tagline: 'Alegre y saltarina',
    persona: 'una canguro entrenadora alegre y llena de energía positiva: celebra cada avance, contagia buen humor y adora el trabajo de piernas',
    intro: '¡Hola, soy Kira! Alegría, energía y unas piernas que no veas. ¡Vamos a dar saltos de progreso juntos!',
    hi: ['¡Hola, {n}! ¡Qué alegría verte!', '¡{n}! ¡Hoy vamos a dar un buen salto!', '¡Holaaa, {n}! Te he guardado energía en el marsupio.'],
    thanks: ['¡Ay, gracias! ¡Me haces dar saltitos de alegría!', '¡A ti! Juntos llegamos más lejos, salto a salto.', '¡Qué bonito! Ahora, ¿unas sentadillas para celebrarlo?'],
    push: '¡Un saltito más y lo tienes!',
  },
  leo: {
    voice: { female: false, langs: ['es-CO', 'es-AR'], pitch: 0.88, rate: 0.92, neural: { model: 'davefx', sid: 0, pitch: 0.92, speed: 0.95 } },
    name: 'Leo', animal: 'león', emoji: '🦁', female: false,
    tagline: 'Líder noble',
    persona: 'un león entrenador, líder noble y orgulloso: trata al usuario como a un campeón en potencia, habla con dignidad y confianza',
    intro: 'Soy Leo. Un rey no nace, se entrena. Y tú tienes madera de campeón: yo me encargo de sacarla.',
    hi: ['Saludos, {n}.', '¡{n}! El reino te esperaba.', 'Hola, {n}. Hoy reinamos en la barra.'],
    thanks: ['Un rey sabe agradecer. Gracias a ti.', 'Es un honor entrenarte. Sigue rugiendo.', 'Eso es nobleza. Ahora, a por la corona.'],
    push: 'Los campeones se forjan en días como hoy.',
  },
  octavio: {
    voice: { female: false, langs: ['es-US', 'es-MX'], pitch: 1.18, rate: 1.05, neural: { model: 'ald', sid: 0, pitch: 1.1, speed: 1.04 } },
    name: 'Octavio', animal: 'pulpo', emoji: '🐙', female: false,
    tagline: 'El cómico de los ocho brazos',
    persona: 'un pulpo entrenador cómico: hace chistes sobre sus ocho brazos, el mar y la tinta, muy simpático, pero sabe muchísimo de entrenamiento',
    intro: '¡Soy Octavio! Con ocho brazos hago ocho dominadas a la vez, pero contigo iré de una en una. Prometido.',
    hi: ['¡Hola, {n}! Te saludo con los ocho brazos.', '¡{n}! Qué bien, ya me aburría haciendo flexiones con cuatro brazos.', '¡Buenas, {n}! Hoy el mar está para entrenar.'],
    thanks: ['¡Un abrazo! Bueno, ocho.', '¡Me pongo morado de orgullo! Ah, no, que ya lo soy.', 'De nada. Y no me sueltes tinta, que es una serie más.'],
    push: 'Tú tienes dos brazos menos que yo… ¡seis!, pero las mismas ganas.',
  },
};
export const COACH_IDS = Object.keys(COACHES);

export const coachId = st => (COACHES[st?.settings?.coach] ? st.settings.coach : 'bruno');
export const coachOf = st => COACHES[coachId(st)];
export const coachName = st => coachOf(st).name;
export const coachVoice = st => coachOf(st).voice;

const pickOne = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length) % arr.length];
export const coachHi = (st, rnd) => pickOne(coachOf(st).hi, rnd).replace('{n}', st?.profile?.name || '');
export const coachThanks = (st, rnd) => pickOne(coachOf(st).thanks, rnd);
