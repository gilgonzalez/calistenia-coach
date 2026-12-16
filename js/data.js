// Contenido del coach: progresiones, logros, rangos, mensajes.

const L = (id, name, type, sets, target, o = {}) => ({
  id, name, type, sets, target, side: false, equip: null, joints: [], cues: [], mistakes: [], desc: '', ...o,
});

export const EQUIP_LABEL = { bar: 'barra de dominadas', dips: 'paralelas o dos sillas robustas' };

export const TRACK_ORDER = ['push', 'pull', 'legs', 'core', 'dips', 'handstand'];

export const TRACKS = {
  push: {
    name: 'Empuje', icon: '🫸', region: 'upper',
    levels: [
      L('push0', 'Flexiones en pared', 'reps', 3, 15, {
        desc: 'De pie frente a una pared, manos a la altura del pecho, un paso atrás.',
        cues: ['Cuerpo recto como una tabla de cabeza a talones', 'Codos a unos 45° del cuerpo, no abiertos en T', 'Baja hasta que la nariz casi toque la pared'],
        mistakes: ['Sacar el culo hacia atrás', 'Hacer medio recorrido'],
      }),
      L('push1', 'Flexiones inclinadas', 'reps', 3, 12, {
        joints: ['wrist'], desc: 'Manos sobre una mesa, banco o encimera estable. Cuanto más bajo, más difícil.',
        cues: ['Glúteos y abdomen apretados todo el rato', 'El pecho llega al borde del apoyo', 'Arriba, empuja el suelo y separa las escápulas'],
        mistakes: ['Cadera hundida', 'Adelantar la cabeza buscando el apoyo'],
      }),
      L('push2', 'Flexiones de rodillas', 'reps', 3, 12, {
        joints: ['wrist'], desc: 'Rodillas en el suelo (con algo blando), manos bajo los hombros.',
        cues: ['Línea recta de rodillas a cabeza', 'Manos justo debajo de los hombros', 'El pecho baja al suelo, no la barbilla'],
        mistakes: ['Cadera doblada hacia arriba', 'Codos abiertos a 90°'],
      }),
      L('push3', 'Flexiones completas', 'reps', 3, 10, {
        joints: ['wrist'], milestone: 'Flexiones de verdad',
        desc: 'La flexión estándar. La base de todo el empuje.',
        cues: ['Plancha perfecta: glúteos y abdomen activos', 'Codos a 45°, antebrazos verticales abajo', 'Pecho casi al suelo, brazos totalmente extendidos arriba'],
        mistakes: ['Cadera caída (arco lumbar)', 'Rango parcial', 'Cabeza colgando'],
      }),
      L('push4', 'Flexiones diamante', 'reps', 3, 10, {
        joints: ['wrist', 'elbow'], desc: 'Manos juntas bajo el esternón formando un rombo con pulgares e índices.',
        cues: ['Manos bajo el esternón', 'Codos pegados al cuerpo hacia atrás', 'Controla la bajada en 2 segundos'],
        mistakes: ['Codos abiertos hacia fuera', 'Cadera alta'],
      }),
      L('push5', 'Flexiones declinadas', 'reps', 3, 12, {
        joints: ['wrist', 'shoulder'], desc: 'Pies elevados en una silla o banco. Más carga en hombro y pecho alto.',
        cues: ['No dejes caer la cadera al elevar los pies', 'Cabeza neutra mirando un poco adelante', 'Pecho al suelo cada repetición'],
        mistakes: ['Lumbar hundida', 'Codos en T'],
      }),
      L('push6', 'Flexiones arqueras', 'reps', 3, 6, {
        side: true, joints: ['wrist', 'shoulder'], desc: 'Manos muy abiertas; bajas hacia un lado mientras el otro brazo queda estirado.',
        cues: ['El brazo de apoyo hace el trabajo', 'El brazo estirado solo ayuda, no empuja', 'Mantén el tronco paralelo al suelo'],
        mistakes: ['Girar la cadera', 'Doblar el brazo "estirado"'],
      }),
      L('push7', 'Flexiones pseudo planche', 'reps', 3, 8, {
        joints: ['wrist', 'shoulder'], desc: 'Manos a la altura de la cintura, dedos hacia fuera, hombros adelantados por delante de las manos.',
        cues: ['Hombros por delante de las muñecas todo el recorrido', 'Escápulas separadas (protracción)', 'Cuerpo en hollow'],
        mistakes: ['Perder la inclinación al subir', 'Escápulas juntas arriba'],
      }),
      L('push8', 'Flexiones a una mano (asistida)', 'reps', 3, 5, {
        side: true, joints: ['wrist', 'shoulder'], milestone: 'Flexión a una mano',
        desc: 'Una mano en el suelo, la otra apoyada en un balón o libro para asistir lo mínimo.',
        cues: ['Piernas abiertas para estabilidad', 'Tronco sin rotar', 'Asistencia mínima con la otra mano'],
        mistakes: ['Rotar el cuerpo', 'Apoyarse demasiado en la mano asistente'],
      }),
    ],
  },
  pull: {
    name: 'Tirón', icon: '🧗', region: 'upper',
    levels: [
      L('pull0', 'Colgado activo', 'time', 3, 20, {
        equip: 'bar', joints: ['shoulder'], desc: 'Cuélgate de la barra con agarre prono, brazos estirados.',
        cues: ['Hombros lejos de las orejas', 'Abdomen activo, piernas juntas', 'Agarre completo con el pulgar'],
        mistakes: ['Hombros encogidos', 'Balancearse'],
        alt: L('pull0b', 'Remo con toalla en puerta', 'reps', 3, 10, {
          desc: 'Pasa una toalla por el pomo de una puerta cerrada (comprueba que aguanta), agarra los extremos e inclínate hacia atrás.',
          cues: ['Cuerpo recto inclinado hacia atrás', 'Junta las escápulas al tirar', 'Baja controlando'],
          mistakes: ['Tirar solo con los brazos', 'Cadera doblada'],
        }),
      }),
      L('pull1', 'Retracciones escapulares colgado', 'reps', 3, 10, {
        equip: 'bar', joints: ['shoulder'], desc: 'Colgado con brazos estirados, sube el cuerpo unos centímetros solo bajando las escápulas.',
        cues: ['Brazos totalmente estirados', 'Sube el pecho hacia la barra sin doblar codos', 'Pausa 1 s arriba'],
        mistakes: ['Doblar los codos', 'Hacerlo con impulso'],
        alt: L('pull1b', 'Remo bajo mesa (rodillas dobladas)', 'reps', 3, 8, {
          desc: 'Túmbate bajo una mesa robusta, agarra el borde y tira del pecho hacia ella con las rodillas dobladas.',
          cues: ['Comprueba que la mesa no vuelca', 'Pecho al borde', 'Cadera alineada'],
          mistakes: ['Cadera caída', 'Medio recorrido'],
        }),
      }),
      L('pull2', 'Remo australiano', 'reps', 3, 10, {
        joints: ['elbow'], desc: 'Bajo una barra baja o una mesa robusta, cuerpo recto, tira del pecho hacia ella.',
        cues: ['Cuerpo rígido de talones a cabeza', 'Lleva la barra/borde al pecho, no al cuello', 'Junta las escápulas arriba'],
        mistakes: ['Cadera que cae', 'Cabeza adelantada buscando la barra'],
      }),
      L('pull3', 'Dominadas negativas', 'reps', 3, 5, {
        equip: 'bar', joints: ['elbow', 'shoulder'], desc: 'Sube con un salto o una silla y baja lo más lento posible (5 s).',
        cues: ['Arriba barbilla sobre la barra', 'Baja en 5 segundos contando', 'Controla también el último tramo'],
        mistakes: ['Dejarse caer al final', 'Bajar en 1-2 segundos'],
        alt: L('pull3b', 'Remo australiano pies elevados', 'reps', 3, 10, {
          joints: ['elbow'], desc: 'Remo australiano con los pies sobre una silla: más carga.',
          cues: ['Cuerpo recto', 'Pecho al borde', 'Bajada en 2 s'], mistakes: ['Cadera caída', 'Rango parcial'],
        }),
      }),
      L('pull4', 'Dominadas supinas (chin-ups)', 'reps', 3, 5, {
        equip: 'bar', joints: ['elbow', 'shoulder'], milestone: 'Primeras dominadas',
        desc: 'Agarre con palmas hacia ti, al ancho de hombros.',
        cues: ['Empieza bajando escápulas', 'Barbilla por encima de la barra', 'Brazos totalmente estirados abajo'],
        mistakes: ['Patadas o impulso', 'No estirar los brazos abajo'],
        alt: L('pull4b', 'Remo australiano con pausa', 'reps', 3, 10, {
          joints: ['elbow'], desc: 'Pies elevados y 2 s de pausa con el pecho pegado arriba.',
          cues: ['Pausa real de 2 s', 'Escápulas juntas', 'Bajada lenta'], mistakes: ['Saltarse la pausa'],
        }),
      }),
      L('pull5', 'Dominadas pronas', 'reps', 3, 8, {
        equip: 'bar', joints: ['elbow', 'shoulder'], desc: 'Palmas hacia fuera, algo más abiertas que los hombros.',
        cues: ['Pecho hacia la barra', 'Piernas juntas y quietas', 'Bajada controlada'],
        mistakes: ['Medio recorrido', 'Kipping'],
        alt: L('pull5b', 'Remo a una mano con toalla', 'reps', 3, 6, {
          side: true, joints: ['elbow'], desc: 'Toalla en el pomo, una sola mano. Cuerpo inclinado.',
          cues: ['Sin girar el tronco', 'Codo pegado'], mistakes: ['Rotar para ayudarte'],
        }),
      }),
      L('pull6', 'Dominadas explosivas al pecho', 'reps', 3, 6, {
        equip: 'bar', joints: ['elbow', 'shoulder'], desc: 'Tira tan fuerte que el pecho toque la barra.',
        cues: ['Intención máxima de velocidad', 'Pecho a la barra', 'Bajada controlada'],
        mistakes: ['Perder la tensión abajo'],
        alt: L('pull6b', 'Remo a una mano pies elevados', 'reps', 3, 6, {
          side: true, joints: ['elbow'], desc: 'Remo unilateral bajo mesa o toalla con más inclinación.', cues: ['Sin rotar'], mistakes: ['Rango corto'],
        }),
      }),
      L('pull7', 'Dominadas arqueras', 'reps', 3, 4, {
        side: true, equip: 'bar', joints: ['elbow', 'shoulder'], desc: 'Agarre muy abierto, subes hacia una mano manteniendo la otra estirada.',
        cues: ['El brazo estirado solo asiste', 'Barbilla sobre la mano de trabajo'], mistakes: ['Doblar el brazo de apoyo'],
        alt: L('pull7b', 'Remo a una mano pies elevados con pausa', 'reps', 3, 6, { side: true, joints: ['elbow'], cues: ['Pausa 2 s arriba'] }),
      }),
      L('pull8', 'Muscle-up', 'reps', 3, 3, {
        equip: 'bar', joints: ['elbow', 'shoulder', 'wrist'], milestone: 'Muscle-up',
        desc: 'Dominada explosiva que termina en fondo por encima de la barra.',
        cues: ['Tira hacia la cadera, no hacia el pecho', 'Muñecas rápidas por encima', 'Termina con un fondo completo'],
        mistakes: ['Subir un brazo antes que otro (chicken wing)'],
        alt: L('pull8b', 'Remo a una mano lastrado (mochila)', 'reps', 3, 6, { side: true, joints: ['elbow'] }),
      }),
    ],
  },
  legs: {
    name: 'Piernas', icon: '🦵', region: 'lower',
    levels: [
      L('legs0', 'Sentadilla a silla', 'reps', 3, 15, {
        joints: ['knee'], desc: 'Siéntate y levántate de una silla sin usar las manos.',
        cues: ['Peso en talones y medio pie', 'Rodillas en la dirección de las puntas', 'Toca la silla, no te dejes caer'],
        mistakes: ['Rodillas hacia dentro', 'Dejarse caer en la silla'],
      }),
      L('legs1', 'Sentadilla libre', 'reps', 3, 20, {
        joints: ['knee'], desc: 'Pies al ancho de hombros, baja hasta que la cadera pase por debajo de las rodillas si puedes.',
        cues: ['Pecho orgulloso, espalda neutra', 'Rodillas hacia fuera', 'Sube empujando el suelo'],
        mistakes: ['Talones despegados', 'Espalda redondeada abajo'],
      }),
      L('legs2', 'Zancadas alternas', 'reps', 3, 10, {
        side: true, joints: ['knee'], desc: 'Paso largo adelante, la rodilla de atrás casi roza el suelo.',
        cues: ['Tronco erguido', 'Rodilla delantera sobre el tobillo', 'Empuja con el talón delantero'],
        mistakes: ['Paso corto', 'Rodilla delantera hacia dentro'],
      }),
      L('legs3', 'Sentadilla búlgara', 'reps', 3, 10, {
        side: true, joints: ['knee'], desc: 'Empeine del pie trasero sobre una silla; baja con la pierna delantera.',
        cues: ['Ligera inclinación del tronco', 'La pierna delantera hace el trabajo', 'Baja controlado'],
        mistakes: ['Pie delantero demasiado cerca', 'Rebote abajo'],
      }),
      L('legs4', 'Sentadilla con salto', 'reps', 3, 12, {
        joints: ['knee'], desc: 'Sentadilla completa y salto explosivo. Aterriza suave.',
        cues: ['Aterriza en silencio', 'Baja a la siguiente rep amortiguando', 'Explosivo hacia arriba'],
        mistakes: ['Aterrizar con rodillas rígidas', 'Rodillas hacia dentro'],
      }),
      L('legs5', 'Pistol asistida', 'reps', 3, 6, {
        side: true, joints: ['knee'], desc: 'Sentadilla a una pierna agarrado a un marco de puerta o poste.',
        cues: ['Usa las manos lo mínimo', 'Pierna libre estirada adelante', 'Talón apoyado'],
        mistakes: ['Tirar con los brazos', 'Rodilla hacia dentro'],
      }),
      L('legs6', 'Shrimp squat asistida', 'reps', 3, 6, {
        side: true, joints: ['knee'], desc: 'A una pierna, agarras el pie trasero detrás y bajas la rodilla al suelo.',
        cues: ['Rodilla trasera toca suave', 'Tronco inclinado adelante'], mistakes: ['Golpear la rodilla'],
      }),
      L('legs7', 'Pistol squat', 'reps', 3, 5, {
        side: true, joints: ['knee'], milestone: 'Pistol squat',
        desc: 'Sentadilla completa a una pierna, sin ayuda.',
        cues: ['Brazos adelante como contrapeso', 'Control total abajo', 'Talón pegado'], mistakes: ['Rebotar abajo', 'Levantar el talón'],
      }),
    ],
  },
  core: {
    name: 'Core', icon: '🧱', region: 'core',
    levels: [
      L('core0', 'Plancha frontal', 'time', 3, 30, {
        desc: 'Antebrazos en el suelo, cuerpo recto.',
        cues: ['Aprieta glúteos', 'Ombligo hacia la columna', 'Codos bajo los hombros'],
        mistakes: ['Cadera alta o caída', 'Aguantar la respiración'],
      }),
      L('core1', 'Dead bug', 'reps', 3, 10, {
        side: true, desc: 'Boca arriba, brazos al techo, rodillas a 90°. Extiende brazo y pierna contrarios.',
        cues: ['La lumbar no se despega del suelo', 'Movimiento lento', 'Exhala al extender'],
        mistakes: ['Arquear la espalda', 'Ir rápido'],
      }),
      L('core2', 'Hollow body (rodillas recogidas)', 'time', 3, 20, {
        desc: 'Boca arriba, lumbar pegada, hombros y pies despegados, rodillas al pecho.',
        cues: ['Lumbar pegada al suelo SIEMPRE', 'Hombros despegados', 'Respira corto'], mistakes: ['Lumbar despegada'],
      }),
      L('core3', 'Hollow body hold', 'time', 3, 30, {
        desc: 'Como el anterior pero con piernas y brazos estirados. Forma de plátano.',
        cues: ['Si la lumbar se despega, sube las piernas', 'Brazos junto a las orejas', 'Puntas estiradas'],
        mistakes: ['Lumbar arqueada', 'Cuello tenso'],
      }),
      L('core4', 'Elevaciones de rodillas colgado', 'reps', 3, 12, {
        equip: 'bar', joints: ['lower_back'], desc: 'Colgado de la barra, sube las rodillas al pecho sin balanceo.',
        cues: ['Inclina la pelvis al final', 'Sin balanceo', 'Baja controlado'], mistakes: ['Usar impulso'],
        alt: L('core4b', 'Elevaciones de cadera tumbado', 'reps', 3, 15, {
          desc: 'Boca arriba, rodillas dobladas, levanta la cadera del suelo llevando rodillas al pecho.',
          cues: ['Despega la cadera', 'Baja lento'], mistakes: ['Impulso con las piernas'],
        }),
      }),
      L('core5', 'Tuck L-sit', 'time', 3, 15, {
        equip: 'dips', joints: ['wrist'], desc: 'Apoyado en paralelas/sillas con brazos estirados y rodillas recogidas en el aire.',
        cues: ['Hombros abajo, lejos de las orejas', 'Brazos bloqueados', 'Rodillas altas'], mistakes: ['Hombros encogidos'],
        alt: L('core5b', 'Tuck L-sit en el suelo', 'time', 3, 10, {
          joints: ['wrist'], desc: 'Manos en el suelo junto a la cadera (o sobre libros), empuja y despega el culo con rodillas recogidas.',
          cues: ['Empuja el suelo', 'Hombros abajo'], mistakes: ['Brazos doblados'],
        }),
      }),
      L('core6', 'Elevaciones de piernas colgado', 'reps', 3, 10, {
        equip: 'bar', joints: ['lower_back'], desc: 'Colgado, piernas estiradas hasta la horizontal o más.',
        cues: ['Piernas estiradas', 'Sin balanceo', 'Bajada en 2 s'], mistakes: ['Doblar las rodillas', 'Balancearse'],
        alt: L('core6b', 'Elevaciones de piernas tumbado', 'reps', 3, 15, {
          joints: ['lower_back'], desc: 'Boca arriba, piernas estiradas arriba y abajo sin tocar el suelo.',
          cues: ['Lumbar pegada', 'Lento'], mistakes: ['Arquear la espalda'],
        }),
      }),
      L('core7', 'L-sit', 'time', 3, 15, {
        equip: 'dips', joints: ['wrist'], milestone: 'L-sit',
        desc: 'Apoyado con brazos estirados, piernas estiradas paralelas al suelo.',
        cues: ['Cuádriceps apretados', 'Puntas estiradas', 'Hombros abajo'], mistakes: ['Rodillas dobladas', 'Piernas cayendo'],
        alt: L('core7b', 'L-sit en el suelo (libros)', 'time', 3, 10, { joints: ['wrist'], cues: ['Empuja fuerte el suelo'] }),
      }),
      L('core8', 'Toes to bar', 'reps', 3, 8, {
        equip: 'bar', joints: ['lower_back', 'shoulder'], desc: 'Colgado, lleva las puntas de los pies a la barra.',
        cues: ['Control, sin kipping', 'Brazos estirados'], mistakes: ['Balanceo'],
        alt: L('core8b', 'V-ups', 'reps', 3, 12, { joints: ['lower_back'], desc: 'Tumbado, sube piernas y tronco a la vez y toca los pies.' }),
      }),
    ],
  },
  dips: {
    name: 'Fondos', icon: '⬇️', region: 'upper',
    levels: [
      L('dips0', 'Fondos en banco (rodillas dobladas)', 'reps', 3, 10, {
        joints: ['shoulder', 'elbow', 'wrist'], desc: 'Manos en una silla o banco detrás de ti, pies en el suelo con rodillas dobladas.',
        cues: ['Espalda pegada al banco', 'Baja hasta codos a 90°', 'Hombros abajo'],
        mistakes: ['Bajar demasiado (dolor de hombro)', 'Hombros hacia las orejas'],
      }),
      L('dips1', 'Fondos en banco (piernas estiradas)', 'reps', 3, 12, {
        joints: ['shoulder', 'elbow', 'wrist'], desc: 'Igual pero con piernas estiradas.',
        cues: ['Codos hacia atrás, no hacia fuera', 'Controla la bajada'], mistakes: ['Codos abiertos'],
      }),
      L('dips2', 'Soporte en paralelas', 'time', 3, 20, {
        equip: 'dips', joints: ['shoulder', 'wrist'], desc: 'Arriba en las paralelas (o dos sillas robustas), brazos estirados.',
        cues: ['Brazos bloqueados', 'Hombros abajo', 'Cuerpo quieto'], mistakes: ['Hombros encogidos'],
        alt: L('dips2b', 'Fondos en banco pies elevados', 'reps', 3, 12, {
          joints: ['shoulder', 'elbow', 'wrist'], desc: 'Pies sobre otra silla.', cues: ['Codos a 90°'], mistakes: ['Bajar demasiado'],
        }),
      }),
      L('dips3', 'Fondos negativos', 'reps', 3, 5, {
        equip: 'dips', joints: ['shoulder', 'elbow', 'wrist'], desc: 'Arriba en paralelas, baja lento en 5 s.',
        cues: ['5 segundos de bajada', 'Inclina un poco el tronco adelante'], mistakes: ['Dejarse caer'],
        alt: L('dips3b', 'Fondos en banco pies elevados lentos', 'reps', 3, 10, { joints: ['shoulder', 'elbow', 'wrist'], cues: ['3 s bajando'] }),
      }),
      L('dips4', 'Fondos en paralelas', 'reps', 3, 8, {
        equip: 'dips', joints: ['shoulder', 'elbow', 'wrist'], milestone: 'Fondos en paralelas',
        desc: 'Fondo completo: baja hasta hombros a la altura de los codos.',
        cues: ['Hombros abajo y atrás', 'Codos hacia atrás', 'Arriba, bloquea brazos'], mistakes: ['Rango parcial', 'Bajar demasiado con dolor'],
        alt: L('dips4b', 'Fondos en banco lastrados', 'reps', 3, 12, { joints: ['shoulder', 'elbow', 'wrist'], desc: 'Con una mochila en el regazo.' }),
      }),
      L('dips5', 'Fondos en paralelas (volumen)', 'reps', 3, 15, {
        equip: 'dips', joints: ['shoulder', 'elbow', 'wrist'], desc: 'Fondos completos, ahora a por volumen.',
        cues: ['Ritmo constante', 'Sin perder rango'], mistakes: ['Acortar el recorrido al cansarte'],
        alt: L('dips5b', 'Flexiones diamante lentas', 'reps', 3, 12, { joints: ['wrist', 'elbow'] }),
      }),
      L('dips6', 'Fondos en barra recta', 'reps', 3, 8, {
        equip: 'bar', joints: ['shoulder', 'elbow', 'wrist'], desc: 'Fondos sobre una barra recta, base del muscle-up.',
        cues: ['Inclínate sobre la barra', 'Codos atrás'], mistakes: ['Hombros adelantados en exceso'],
        alt: L('dips6b', 'Flexiones diamante declinadas', 'reps', 3, 10, { joints: ['wrist', 'elbow', 'shoulder'] }),
      }),
    ],
  },
  handstand: {
    name: 'Pino', icon: '🤸', region: 'upper',
    levels: [
      L('hs0', 'Flexiones pike', 'reps', 3, 8, {
        joints: ['wrist', 'shoulder'], desc: 'Forma de V invertida, cadera alta. Baja la cabeza hacia el suelo entre las manos.',
        cues: ['Cadera alta', 'La cabeza forma un triángulo con las manos', 'Codos hacia atrás'], mistakes: ['Convertirla en flexión normal'],
      }),
      L('hs1', 'Plancha con pies en pared', 'time', 3, 20, {
        joints: ['wrist', 'shoulder'], desc: 'De espaldas a la pared, sube los pies por ella hasta formar una L o más inclinado.',
        cues: ['Brazos bloqueados', 'Empuja el suelo (hombros a las orejas)', 'Abdomen apretado'], mistakes: ['Hombros hundidos'],
      }),
      L('hs2', 'Pino de cara a la pared', 'time', 3, 30, {
        joints: ['wrist', 'shoulder'], desc: 'Sube caminando con los pies por la pared hasta quedar casi vertical, pecho hacia la pared.',
        cues: ['Manos a un palmo de la pared', 'Cuerpo en línea, glúteos apretados', 'Mira entre las manos'],
        mistakes: ['Espalda arqueada (plátano)', 'Hombros sin empujar'],
      }),
      L('hs3', 'Flexiones pike pies elevados', 'reps', 3, 8, {
        joints: ['wrist', 'shoulder'], desc: 'Pike push-up con los pies en una silla. Tronco más vertical.',
        cues: ['Cadera encima de los hombros', 'Cabeza adelante de las manos abajo'], mistakes: ['Codos abiertos'],
      }),
      L('hs4', 'Pino de cara a la pared (largo)', 'time', 3, 60, {
        joints: ['wrist', 'shoulder'], desc: 'Igual que antes pero 60 s de calidad.',
        cues: ['Cuerpo recto', 'Prueba a separar un pie de la pared'], mistakes: ['Banana'],
      }),
      L('hs5', 'Flexiones en pino negativas', 'reps', 3, 4, {
        joints: ['wrist', 'shoulder', 'elbow'], desc: 'En pino contra la pared, baja la cabeza al suelo en 4 s (pon un cojín).',
        cues: ['4 s de bajada', 'Codos hacia delante, no abiertos'], mistakes: ['Golpearse la cabeza'],
      }),
      L('hs6', 'Pino libre (intentos)', 'time', 5, 10, {
        joints: ['wrist', 'shoulder'], milestone: 'Pino libre',
        desc: 'Patada al pino sin pared. Aprende a salir rotando (rueda) antes de intentarlo.',
        cues: ['Equilibra con los dedos', 'Cuerpo recto y apretado', 'Mirada entre las manos'], mistakes: ['Patada demasiado fuerte'],
      }),
      L('hs7', 'Flexiones en pino contra pared', 'reps', 3, 5, {
        joints: ['wrist', 'shoulder', 'elbow'], milestone: 'Flexiones en pino',
        desc: 'Flexión completa en pino con la pared de apoyo.',
        cues: ['Cabeza al suelo controlada', 'Empuja hasta bloquear'], mistakes: ['Rango parcial'],
      }),
    ],
  },
};

// Rotación de sesiones (full body hasta que el nivel pida otra cosa)
export const TEMPLATES = {
  A: { name: 'Sesión A · Empuje + tirón', tracks: ['push', 'pull', 'legs', 'core'] },
  B: { name: 'Sesión B · Tirón + pino', tracks: ['pull', 'dips', 'legs', 'handstand', 'core'] },
  C: { name: 'Sesión C · Fuerza completa', tracks: ['push', 'pull', 'legs', 'dips', 'core'] },
};

// Sustituciones por molestia (zona → track). "mod" modifica el mismo ejercicio.
export const PAIN_SWAP = {
  wrist: {
    push: { mod: ' (sobre puños o agarres)', cue: 'Apoya sobre los puños o agarres para mantener la muñeca neutra' },
    handstand: L('pw_hs', 'Dolphin hold (pino sobre antebrazos)', 'time', 3, 30, { joints: ['shoulder'], desc: 'Antebrazos en el suelo, cadera alta en V invertida. Carga el hombro sin la muñeca.', cues: ['Empuja con los antebrazos', 'Cadera alta'] }),
    dips: L('pw_dips', 'Extensiones de tríceps con toalla en pared', 'reps', 3, 12, { desc: 'Antebrazos en la pared, empuja hasta estirar brazos (muñeca neutra).', cues: ['Muñeca recta'] }),
    core: L('pw_core', 'Hollow body hold', 'time', 3, 30, { cues: ['Lumbar pegada'] }),
  },
  shoulder: {
    push: L('ps_push', 'Rotación externa isométrica (toalla)', 'time', 3, 30, { desc: 'Codos pegados a 90°, tira de una toalla hacia fuera con ambas manos sin dolor.', cues: ['Sin dolor, tensión media'] }),
    dips: L('ps_dips', 'Y-T-W tumbado boca abajo', 'reps', 3, 8, { desc: 'Boca abajo, levanta brazos en forma de Y, T y W. Cuenta como 1 rep.', cues: ['Pulgares arriba', 'Escápulas abajo'] }),
    handstand: L('ps_hs', 'Puente de glúteo a una pierna', 'reps', 3, 12, { side: true, desc: 'Boca arriba, un pie en el suelo, sube la cadera.', cues: ['Aprieta glúteo arriba 1 s'] }),
    pull: L('ps_pull', 'Retracción escapular tumbado', 'reps', 3, 12, { desc: 'Boca abajo, brazos a los lados, junta escápulas y mantén 2 s.', cues: ['Sin encoger hombros'] }),
  },
  elbow: {
    pull: L('pe_pull', 'Colgado activo con escápulas', 'time', 3, 20, { desc: 'Colgado (o remo isométrico bajo mesa con brazos estirados) trabajando solo escápulas.', cues: ['Codos estirados, sin tirar'] }),
    dips: L('pe_dips', 'Plancha alta con protracción', 'reps', 3, 12, { joints: ['wrist'], desc: 'En plancha alta, separa y junta escápulas sin doblar codos.', cues: ['Codos bloqueados'] }),
    push: { mod: ' (agarre abierto, codos cómodos)', cue: 'Abre un poco las manos y para el rango antes de cualquier dolor' },
  },
  knee: {
    legs: L('pk_legs', 'Puente de glúteo a una pierna', 'reps', 3, 12, { side: true, desc: 'Cadera arriba con una pierna. Trabaja cadena posterior sin cargar la rodilla.', cues: ['Rodilla a 90°, sin dolor', 'Pausa 1 s arriba'] }),
  },
  lower_back: {
    core: L('pl_core', 'Plancha lateral', 'time', 3, 30, { side: true, desc: 'Sobre un antebrazo, cuerpo recto de lado.', cues: ['Cadera alta', 'Cuerpo en línea'] }),
  },
};

// Movilidad / flush para zonas con muchas agujetas
export const RECOVERY = {
  upper: [
    L('rec_u1', 'Movilidad de hombros con toalla (dislocaciones)', 'reps', 2, 12, { desc: 'Toalla agarrada ancha, pásala por delante y por detrás de la cabeza con brazos estirados.' }),
    L('rec_u2', 'Colgado pasivo / estiramiento de pectoral en puerta', 'time', 2, 30, { desc: 'Relaja hombros. Sin dolor.' }),
    L('rec_u3', 'Cat-cow + rotaciones torácicas', 'reps', 2, 10, { desc: 'A cuatro patas, alterna arquear y redondear; luego abre el brazo girando el tronco.' }),
  ],
  lower: [
    L('rec_l1', 'Sentadilla profunda sostenida', 'time', 2, 45, { desc: 'Quédate abajo en sentadilla, agarrado a algo si hace falta. Respira.' }),
    L('rec_l2', 'Estiramiento de flexor de cadera', 'time', 2, 30, { side: true, desc: 'Rodilla atrás en el suelo, empuja la cadera adelante.' }),
  ],
  core: [
    L('rec_c1', 'Postura del niño + cobra suave', 'time', 2, 40, { desc: 'Alterna 20 s cada una, respirando profundo.' }),
  ],
};

// Ejercicios extra para regiones frescas cuando otra está cargada
export const EXTRA = {
  lower: L('ex_lower', 'Puente de glúteo a una pierna', 'reps', 3, 12, { side: true, joints: [], desc: 'Cadena posterior: glúteo e isquios.', cues: ['Pausa 1 s arriba', 'Cadera alineada'] }),
  core: L('ex_core', 'Plancha lateral', 'time', 3, 30, { side: true, desc: 'Oblicuos y estabilidad.', cues: ['Cadera alta'] }),
  upper: L('ex_upper', 'Remo isométrico + flexiones lentas', 'reps', 3, 8, { joints: ['wrist'], desc: 'Flexiones al nivel que domines con 3 s de bajada.' }),
};

export const FINISHERS = {
  power: [
    L('fin_burpee', 'Finisher: burpees', 'reps', 3, 8, { desc: 'Rápidos pero con flexión y salto completos.' }),
    L('fin_mc', 'Finisher: mountain climbers', 'time', 3, 30, { desc: 'A tope de velocidad con la cadera baja.' }),
    L('fin_jsq', 'Finisher: sentadilla con salto', 'reps', 3, 10, { joints: ['knee'], desc: 'Explosivo, aterrizaje suave.' }),
  ],
  iso: [
    L('fin_hollow', 'Isométrico: hollow hold', 'time', 3, 25, { desc: 'Tensión máxima, lumbar pegada.' }),
    L('fin_wall', 'Isométrico: sentadilla en pared', 'time', 3, 40, { joints: ['knee'], desc: 'Espalda en la pared, muslos paralelos al suelo.' }),
    L('fin_plank', 'Isométrico: plancha RKC', 'time', 3, 20, { desc: 'Plancha apretando todo al máximo: glúteos, abdomen, puños.' }),
  ],
};

// Un ejercicio distinto en cada sesión normal, para variar sin frenar la progresión de las escaleras
export const VARIETY = [
  L('var_taps', 'Toques de hombro en plancha', 'reps', 2, 16, { region: 'core', joints: ['wrist'], desc: 'En plancha alta, toca el hombro contrario con cada mano sin que la cadera baile. Cuenta todos los toques.', cues: ['Pies algo separados', 'Cadera quieta'] }),
  L('var_super', 'Superman con pausa', 'reps', 2, 12, { region: 'core', joints: ['lower_back'], desc: 'Boca abajo, levanta brazos y piernas a la vez y aguanta 2 s arriba.', cues: ['Mirada al suelo', 'Aprieta los glúteos'] }),
  L('var_bear', 'Paseo del oso', 'time', 2, 30, { region: 'upper', joints: ['wrist'], desc: 'A cuatro patas con las rodillas a un palmo del suelo, avanza y retrocede moviendo brazo y pierna contrarios.', cues: ['Espalda plana', 'Pasos cortos'] }),
  L('var_side', 'Plancha lateral con elevación', 'reps', 2, 10, { region: 'core', side: true, desc: 'En plancha lateral sobre el antebrazo, baja la cadera casi al suelo y vuelve a subir.', cues: ['Cuerpo en línea'] }),
  L('var_bridge', 'Puente de glúteo con marcha', 'reps', 2, 12, { region: 'lower', desc: 'Tumbado boca arriba con la cadera arriba, despega un pie y luego el otro sin que la cadera baje.', cues: ['Cadera alta', 'Pasos lentos'] }),
  L('var_skater', 'Saltos de patinador', 'reps', 2, 16, { region: 'lower', joints: ['knee'], desc: 'Salta de lado a lado cayendo sobre una pierna, con la otra cruzada por detrás. Cuenta todos los saltos.', cues: ['Aterriza suave', 'Rodilla en línea con el pie'] }),
  L('var_crab', 'Paseo del cangrejo', 'time', 2, 25, { region: 'upper', joints: ['wrist', 'shoulder'], desc: 'Sentado, manos detrás, levanta la cadera y camina adelante y atrás.', cues: ['Pecho abierto', 'Cadera arriba'] }),
  L('var_bird', 'Bird dog con pausa', 'reps', 2, 8, { region: 'core', side: true, desc: 'A cuatro patas, estira brazo y pierna contrarios y aguanta 3 s sin mover la cadera.', cues: ['Espalda plana'] }),
];

// Rutinas guiadas: secs = temporizador, reps = repeticiones, sets = rondas, side = por lado
export const WARMUP = {
  general: [
    { name: 'Marcha rápida o saltos de tijera', secs: 60, yt: 'jumping jacks', desc: 'Marcha en el sitio subiendo rodillas, o saltos abriendo y cerrando brazos y piernas. Objetivo: subir pulsaciones y temperatura.' },
    { name: 'Círculos de brazos', secs: 30, desc: 'Brazos estirados en cruz. Círculos pequeños que se van haciendo grandes: 15 s hacia delante y 15 s hacia atrás.' },
    { name: 'Gato-camello (cat-cow)', reps: 8, yt: 'cat cow stretch', desc: 'A cuatro patas, manos bajo los hombros y rodillas bajo la cadera. Al coger aire hunde la espalda y mira al frente; al soltarlo redondea la espalda empujando el suelo y mete la barbilla. Lento, siguiendo la respiración.' },
    { name: 'Sentadillas lentas', reps: 10, desc: 'Sentadillas a peso corporal bajando en 3 segundos. Lubrican rodillas y caderas.' },
  ],
  wrist: { name: 'Movilidad de muñecas', secs: 60, yt: 'wrist warm up calisthenics', desc: 'De rodillas, apoya las palmas con los dedos hacia delante y balancea el peso adelante y atrás. Luego dedos hacia los lados, después hacia ti. Termina apoyando el dorso de la mano. Suave, sin dolor.' },
  scap: { name: 'Flexiones escapulares', reps: 10, yt: 'scapular push ups', desc: 'En posición de flexión con los brazos estirados, deja que el pecho baje juntando los omóplatos sin doblar los codos, y después empuja el suelo separándolos al máximo.' },
  hips: { name: 'Círculos de cadera + zancada con giro', reps: 6, side: true, yt: 'lunge with rotation', desc: 'Manos en la cintura, 5 círculos amplios de cadera a cada lado. Luego zancada adelante y gira el tronco hacia la pierna de delante.' },
  shoulder: { name: 'Dislocaciones con toalla', reps: 10, yt: 'shoulder dislocates towel', desc: 'Agarra una toalla o palo con las manos muy abiertas. Con los brazos estirados, pásalo por encima de la cabeza hasta detrás de la espalda y vuelve. Cuanto más juntes las manos, más difícil.' },
};

export const COOLDOWN = [
  { name: 'Estiramiento de pectoral en puerta', secs: 30, side: true, yt: 'doorway chest stretch', desc: 'Apoya el antebrazo en el marco de una puerta con el codo a la altura del hombro y da un paso adelante hasta notar que se estira el pecho.' },
  { name: 'Estiramiento de dorsal', secs: 30, side: true, yt: 'lat stretch door frame', desc: 'Agárrate a un marco o barra a la altura del pecho y lleva la cadera hacia atrás y hacia un lado, notando cómo se estira el costado.' },
  { name: 'Estiramiento de cuádriceps de pie', secs: 30, side: true, desc: 'De pie (apóyate en la pared si hace falta), agarra el empeine y lleva el talón al glúteo. Rodillas juntas y cadera ligeramente adelante.' },
  { name: 'Postura del niño', secs: 60, yt: 'child pose', desc: 'De rodillas, siéntate sobre los talones y estira los brazos al frente con la frente en el suelo. Respira profundo notando cómo se hincha la espalda.' },
];

export const MOBILITY = [
  { ...WARMUP.wrist },
  { ...WARMUP.shoulder, reps: 12, sets: 2 },
  { name: 'Gato-camello (cat-cow)', reps: 10, sets: 2, yt: 'cat cow stretch', desc: WARMUP.general[2].desc },
  { name: 'Sentadilla profunda sostenida', secs: 45, sets: 2, yt: 'deep squat hold', desc: 'Baja a sentadilla completa y quédate abajo con los talones en el suelo y el pecho arriba. Agárrate a algo si te caes hacia atrás. Respira.' },
  { name: 'Estiramiento de flexor de cadera', secs: 30, side: true, yt: 'hip flexor stretch kneeling', desc: 'Rodilla de atrás en el suelo (con algo blando), pie delantero adelantado. Aprieta el glúteo de atrás y lleva la cadera adelante.' },
  { name: 'Pinza sentado (pike)', secs: 60, yt: 'seated pike stretch', desc: 'Sentado con las piernas estiradas y juntas, espalda recta. Inclínate desde la cadera hacia los pies sin redondear la espalda.' },
  { name: 'Puente (o puente de glúteo)', secs: 10, sets: 3, yt: 'bridge stretch beginner', desc: 'Tumbado boca arriba, pies cerca del glúteo y manos junto a las orejas: empuja para arquear el cuerpo. Si aún no puedes, sube solo la cadera con los brazos estirados por encima de la cabeza.' },
  { name: 'Colgado pasivo', secs: 30, sets: 2, yt: 'passive dead hang', desc: 'Cuélgate de la barra dejando los hombros relajados. Descomprime la columna. Sin barra, sáltatelo.' },
];

export const MODES = {
  standard: { label: 'Sesión de fuerza', emoji: '⚙️', desc: 'Estás en condiciones normales: trabajo de fuerza a tu nivel, buscando superar el checkpoint.' },
  attack: { label: 'Día de ataque', emoji: '🔥', desc: 'Estás fresco y descansado. Hoy no basta con cumplir: probamos el siguiente nivel y metemos más volumen.' },
  quality: { label: 'Día de calidad', emoji: '🎯', desc: 'Con poca energía o mal sueño la fuerza máxima cae, pero el control no. Mismo trabajo, otro estímulo: tempo lento, excéntricas y tensión. Más tiempo bajo tensión, menos riesgo.' },
  fatigue: { label: 'Cambio de estímulo', emoji: '🔄', desc: 'Tus últimas sesiones han sido muy exigentes. Si sigues apretando igual te estancas. Hoy toca tempo e isométricos para seguir progresando sin acumular fatiga.' },
  reentry: { label: 'Re-entrada', emoji: '🔁', desc: 'Llevas demasiados días sin entrenar. Hoy re-evaluamos: haces tu nivel actual y vemos dónde estás de verdad. Sin heroicidades, pero sin regalar nada.' },
  coach: { label: 'Rutina de tu entrenador', emoji: '🤝', desc: 'La que acordasteis en el chat. Los ejercicios que coinciden con tu peldaño actual y su dosis cuentan para subir de nivel.' },
  mygym: { label: 'Rutina MyGym', emoji: '🏋️', desc: 'Rutina traída de MyGym. Cuenta como entreno y se sincroniza, pero no mueve tus escaleras: los niveles solo los sube el coach.' },
};

export const RPE_OPTIONS = [
  { v: 6, label: 'Fácil', sub: 'Me sobraban 4+' },
  { v: 7, label: 'Moderado', sub: '3 en reserva' },
  { v: 8, label: 'Duro', sub: '2 en reserva' },
  { v: 9, label: 'Muy duro', sub: '1 en reserva' },
  { v: 10, label: 'Al fallo', sub: 'No podía más' },
];

export const PAIN_ZONES = { wrist: 'Muñecas', shoulder: 'Hombros', elbow: 'Codos', knee: 'Rodillas', lower_back: 'Lumbar' };

export const RANKS = [
  { xp: 0, name: 'Novato', icon: '🥚' },
  { xp: 400, name: 'Iniciado', icon: '🐣' },
  { xp: 1200, name: 'Aprendiz', icon: '🌱' },
  { xp: 3000, name: 'Practicante', icon: '🔨' },
  { xp: 6000, name: 'Atleta', icon: '⚡' },
  { xp: 10000, name: 'Guerrero', icon: '⚔️' },
  { xp: 16000, name: 'Élite', icon: '🦾' },
  { xp: 25000, name: 'Maestro', icon: '🥋' },
  { xp: 40000, name: 'Leyenda', icon: '👑' },
];

// Cada logro recibe las estadísticas calculadas por coach.computeStats
export const ACHIEVEMENTS = [
  { id: 'w1', icon: '👟', tier: 'bronze', name: 'Primer paso', desc: 'Completa tu primer entreno.', check: s => s.workouts >= 1 },
  { id: 'w5', icon: '🔥', tier: 'bronze', name: 'Calentando motores', desc: '5 entrenos completados.', check: s => s.workouts >= 5 },
  { id: 'w10', icon: '🧩', tier: 'bronze', name: 'Hábito en marcha', desc: '10 entrenos completados.', check: s => s.workouts >= 10 },
  { id: 'w25', icon: '🏗️', tier: 'silver', name: 'Comprometido', desc: '25 entrenos completados.', check: s => s.workouts >= 25 },
  { id: 'w50', icon: '🚂', tier: 'silver', name: 'Imparable', desc: '50 entrenos completados.', check: s => s.workouts >= 50 },
  { id: 'w100', icon: '💯', tier: 'gold', name: 'Centurión', desc: '100 entrenos completados.', check: s => s.workouts >= 100 },
  { id: 'wk2', icon: '📅', tier: 'bronze', name: 'Dos semanas cumplidas', desc: '2 semanas seguidas cumpliendo tus días.', check: s => s.weekStreak >= 2 },
  { id: 'wk4', icon: '🗓️', tier: 'silver', name: 'Un mes sin fallar', desc: '4 semanas seguidas cumpliendo.', check: s => s.weekStreak >= 4 },
  { id: 'wk12', icon: '🛡️', tier: 'gold', name: 'Trimestre de hierro', desc: '12 semanas seguidas cumpliendo.', check: s => s.weekStreak >= 12 },
  { id: 'r1k', icon: '🔢', tier: 'bronze', name: 'Mil repeticiones', desc: '1.000 repeticiones acumuladas.', check: s => s.totalReps >= 1000 },
  { id: 'r5k', icon: '📈', tier: 'silver', name: 'Cinco mil', desc: '5.000 repeticiones acumuladas.', check: s => s.totalReps >= 5000 },
  { id: 'r20k', icon: '🏔️', tier: 'gold', name: 'Montaña de reps', desc: '20.000 repeticiones acumuladas.', check: s => s.totalReps >= 20000 },
  { id: 'lvl1', icon: '🚩', tier: 'bronze', name: 'Primer checkpoint', desc: 'Sube de nivel en cualquier progresión.', check: s => s.levelUps >= 1 },
  { id: 'lvl10', icon: '🪜', tier: 'silver', name: 'Escalador', desc: '10 checkpoints superados.', check: s => s.levelUps >= 10 },
  { id: 'push3', icon: '🫸', tier: 'bronze', name: 'Flexiones de verdad', desc: 'Llega al nivel de flexiones completas.', check: s => s.levels.push >= 3 },
  { id: 'pull4', icon: '🧗', tier: 'silver', name: 'Primera dominada', desc: 'Llega al nivel de dominadas.', check: s => s.levels.pull >= 4 && s.bar },
  { id: 'dips4', icon: '⬇️', tier: 'silver', name: 'Fondos en paralelas', desc: 'Llega al nivel de fondos completos.', check: s => s.levels.dips >= 4 && s.dipsEq },
  { id: 'legs7', icon: '🔫', tier: 'gold', name: 'Pistol squat', desc: 'Llega al pistol squat completo.', check: s => s.levels.legs >= 7 },
  { id: 'core7', icon: '📐', tier: 'gold', name: 'L-sit', desc: 'Llega al L-sit completo.', check: s => s.levels.core >= 7 },
  { id: 'hs6', icon: '🤸', tier: 'gold', name: 'Pino libre', desc: 'Llega al pino libre.', check: s => s.levels.handstand >= 6 },
  { id: 'mu', icon: '👑', tier: 'gold', name: 'Muscle-up', desc: 'Llega al muscle-up.', check: s => s.levels.pull >= 8 && s.bar },
  { id: 't1', icon: '📏', tier: 'bronze', name: 'Primera medición', desc: 'Completa una evaluación.', check: s => s.tests >= 1 },
  { id: 't4', icon: '🔬', tier: 'silver', name: 'Científico del músculo', desc: '4 evaluaciones completadas.', check: s => s.tests >= 4 },
  { id: 'perf1', icon: '✨', tier: 'bronze', name: 'Sesión perfecta', desc: 'Cumple todos los objetivos de una sesión.', check: s => s.perfect >= 1 },
  { id: 'perf10', icon: '💎', tier: 'silver', name: 'Perfeccionista', desc: '10 sesiones perfectas.', check: s => s.perfect >= 10 },
  { id: 'comeback', icon: '🔁', tier: 'bronze', name: 'El regreso', desc: 'Vuelve a entrenar tras 7+ días parado.', check: s => s.comeback },
  { id: 'early', icon: '🌅', tier: 'bronze', name: 'Madrugador', desc: 'Entrena antes de las 8:00.', check: s => s.early },
  { id: 'late', icon: '🌙', tier: 'bronze', name: 'Nocturno', desc: 'Entrena después de las 22:00.', check: s => s.late },
  { id: 'grit', icon: '🪨', tier: 'silver', name: 'Disciplina > motivación', desc: 'Entrena 3 veces con energía muy baja.', check: s => s.grit >= 3 },
  { id: 'attack', icon: '⚔️', tier: 'bronze', name: 'Al asalto', desc: 'Completa entero un intento de checkpoint.', check: s => s.attemptsHit >= 1 },
  { id: 'mob5', icon: '🧘', tier: 'bronze', name: 'Cuerpo de goma', desc: '5 sesiones de movilidad en días de descanso.', check: s => s.mobility >= 5 },
  { id: 'vid1', icon: '📹', tier: 'bronze', name: 'Bajo la lupa', desc: 'Analiza tu técnica en vídeo por primera vez.', check: s => s.analyses >= 1 },
  { id: 'vid10', icon: '🎬', tier: 'silver', name: 'Director de tu técnica', desc: '10 análisis de vídeo.', check: s => s.analyses >= 10 },
  { id: 'vid90', icon: '🎯', tier: 'gold', name: 'Técnica de manual', desc: 'Saca 90+ en un análisis de 5 o más repeticiones.', check: s => s.analysisTop },
  { id: 'pr1', icon: '🏆', tier: 'bronze', name: 'Récord personal', desc: 'Bate tu primer récord personal.', check: s => s.prs >= 1 },
  { id: 'pr10', icon: '🥇', tier: 'silver', name: 'Rompe-récords', desc: 'Bate 10 récords personales.', check: s => s.prs >= 10 },
  { id: 'cycle', icon: '🔄', tier: 'silver', name: 'Ciclo completo', desc: 'Completa un ciclo de 4 semanas y su evaluación.', check: s => s.tests >= 2 },
  { id: 'body5', icon: '⚖️', tier: 'bronze', name: 'Báscula amiga', desc: 'Registra tu peso 5 veces.', check: s => s.bodyLogs >= 5 },
];

// Búsquedas de vídeo de ejemplo para nombres poco claros
export const YT = {
  push0: 'wall push up', push1: 'incline push up', push2: 'knee push up', push3: 'push up perfect form', push4: 'diamond push up',
  push5: 'decline push up', push6: 'archer push up', push7: 'pseudo planche push up', push8: 'assisted one arm push up',
  pull0: 'active dead hang', pull0b: 'door towel row', pull1: 'scapular pull up', pull1b: 'table row bodyweight', pull2: 'australian pull up',
  pull3: 'negative pull up', pull3b: 'feet elevated inverted row', pull4: 'chin up form', pull5: 'pull up form', pull6: 'explosive chest to bar pull up',
  pull7: 'archer pull up', pull8: 'muscle up tutorial', legs0: 'box squat bodyweight', legs1: 'bodyweight squat form', legs2: 'alternating lunges',
  legs3: 'bulgarian split squat bodyweight', legs4: 'jump squat', legs5: 'assisted pistol squat', legs6: 'assisted shrimp squat', legs7: 'pistol squat tutorial',
  core0: 'forearm plank form', core1: 'dead bug exercise', core2: 'tuck hollow body hold', core3: 'hollow body hold', core4: 'hanging knee raise',
  core4b: 'reverse crunch', core5: 'tuck l-sit parallettes', core5b: 'tuck l-sit floor', core6: 'hanging leg raise', core6b: 'lying leg raise',
  core7: 'l-sit tutorial', core8: 'toes to bar strict', dips0: 'bench dips bent knees', dips1: 'bench dips', dips2: 'parallel bar support hold',
  dips3: 'negative dips', dips4: 'parallel bar dips form', dips6: 'straight bar dips', hs0: 'pike push up', hs1: 'wall plank handstand',
  hs2: 'chest to wall handstand', hs3: 'elevated pike push up', hs4: 'chest to wall handstand hold', hs5: 'negative handstand push up',
  hs6: 'freestanding handstand kick up', hs7: 'wall handstand push up',
  pw_hs: 'dolphin pose hold', ps_dips: 'ytw exercise prone', rec_u1: 'shoulder dislocates towel', rec_u3: 'thoracic rotation quadruped',
  fin_mc: 'mountain climbers', fin_plank: 'rkc plank', fin_wall: 'wall sit', ex_core: 'side plank', ex_lower: 'single leg glute bridge',
};

// Objetivos principales: el track objetivo se entrena primero en todas las sesiones
export const GOALS = [
  { id: 'general', icon: '💪', name: 'Fuerza y hábito general', track: null, level: null },
  { id: 'pushup', icon: '🫸', name: 'Flexiones de verdad', track: 'push', level: 3 },
  { id: 'pullup', icon: '🧗', name: 'Primera dominada', track: 'pull', level: 4 },
  { id: 'dips', icon: '⬇️', name: 'Fondos en paralelas', track: 'dips', level: 4 },
  { id: 'pistol', icon: '🦵', name: 'Pistol squat', track: 'legs', level: 7 },
  { id: 'lsit', icon: '📐', name: 'L-sit', track: 'core', level: 7 },
  { id: 'handstand', icon: '🤸', name: 'Pino libre', track: 'handstand', level: 6 },
  { id: 'muscleup', icon: '👑', name: 'Muscle-up', track: 'pull', level: 8 },
];

// Fases del ciclo de 4 semanas (se reinicia con cada evaluación)
export const PHASES = [
  { name: 'Base', icon: '🧱', desc: 'Asentamos técnica y volumen en tu nivel actual.' },
  { name: 'Carga', icon: '📈', desc: 'Subimos el volumen: una repetición más por serie.' },
  { name: 'Intensificación', icon: '⚔️', desc: 'Semana fuerte: más intentos de checkpoint.' },
  { name: 'Descarga', icon: '🌊', desc: 'Menos volumen para asimilar el trabajo de 3 semanas. Al final, evaluación.' },
];

export const TIPS = [
  { icon: '🥩', text: 'Proteína: apunta a 1,6-2 g por kg de peso al día, repartida en 3-4 comidas. Sin materia prima no hay músculo.' },
  { icon: '😴', text: 'El músculo se construye durmiendo. 7-9 horas valen más que cualquier suplemento.' },
  { icon: '💧', text: 'Bebe agua antes de tener sed. Un 2% de deshidratación ya resta fuerza.' },
  { icon: '🎯', text: 'Deja 1-2 repeticiones en reserva. El fallo constante frena el progreso más que acelerarlo.' },
  { icon: '🐢', text: 'La bajada lenta (excéntrica) es donde más fuerza construyes. No la regales.' },
  { icon: '🧠', text: 'La motivación va y viene; el hábito se queda. Entrena aunque no te apetezca: es cuando más cuenta.' },
  { icon: '🚶', text: 'En días de descanso, camina 30-45 minutos. La recuperación activa reduce las agujetas.' },
  { icon: '📹', text: 'Grábate una vez por semana. Lo que sientes que haces y lo que haces no siempre coincide.' },
  { icon: '🍌', text: 'Come algo con hidratos 1-2 horas antes de entrenar si vas a hacer una sesión dura.' },
  { icon: '🧊', text: 'Las agujetas no indican un buen entreno. Indican algo nuevo. No las persigas.' },
  { icon: '🫁', text: 'Respira: suelta el aire en el esfuerzo y cógelo en la bajada. Aguantar la respiración en series largas agota.' },
  { icon: '📏', text: 'Calidad antes que cantidad: 5 repeticiones perfectas valen más que 10 a medias.' },
  { icon: '🧘', text: 'La movilidad de muñecas y hombros es tu seguro de vida en calistenia. Nunca te saltes el calentamiento.' },
  { icon: '📅', text: 'La constancia gana a la intensidad: 3 sesiones semanales durante un año cambian tu cuerpo.' },
  { icon: '🏋️', text: 'Progresar no siempre es más repeticiones: también es mejor técnica, más control o menos descanso.' },
  { icon: '☕', text: 'Si tomas cafeína, que sea 30-60 min antes de entrenar y no después de las 16:00: no sacrifiques el sueño.' },
  { icon: '🩹', text: 'Molestia que mejora al calentar: vigila. Dolor que empeora al moverte: para y consulta.' },
  { icon: '🥦', text: 'Fruta y verdura en cada comida: los micronutrientes también recuperan.' },
  { icon: '🎵', text: 'Música que te active en las series difíciles. Es un pequeño empujón que se nota.' },
  { icon: '📓', text: 'Mira tu historial de vez en cuando. Tu yo de hace 2 meses no podía hacer lo que haces hoy.' },
];

export const TIER_LABEL = { bronze: 'Bronce', silver: 'Plata', gold: 'Oro' };

// Mensajes del coach
export const MSG = {
  first: ['{name}, hoy empieza todo. La primera sesión es la más difícil de empezar y la más fácil de hacer. Al lío.'],
  doneToday: [
    'Hecho por hoy, {name}. Ahora come bien, duerme y deja que el cuerpo construya.',
    'Entreno cumplido. Así se construye un atleta: un día detrás de otro.',
    'Bien. Hoy has hecho lo que la mayoría solo piensa hacer.',
  ],
  restDay: [
    'Hoy es día de descanso. Descansar también es entrenar… pero 10 minutos de movilidad no te van a matar.',
    'Día libre. Recupera, camina, estira. Mañana te quiero fresco.',
  ],
  trainDay: [
    'Hoy toca entrenar. Antes de nada, dime cómo estás y adapto la sesión.',
    'Día de entreno, {name}. Tu próximo checkpoint está más cerca de lo que crees.',
    'Hoy se entrena. No hace falta motivación, hace falta aparecer.',
  ],
  warn: {
    duro: [
      '{days} días sin entrenar, {name}. Todavía no es grave, pero ya empieza a oler a excusa.',
      'Llevas {days} días parado. Los músculos no tienen memoria de tus buenas intenciones.',
    ],
    suave: ['{days} días sin entrenar. Buen momento para retomar hoy, ¿no?'],
  },
  bad: {
    duro: [
      '{days} días sin aparecer. ¿Qué ha pasado con lo de convertirte en deportista? Hoy no se negocia: entrenas.',
      '{name}, {days} días. Cada día que pasa, lo que ganaste se va escapando. Levanta.',
      'He contado {days} días sin un solo entreno. No te pido un entreno perfecto, te pido que aparezcas.',
    ],
    suave: ['Llevas {days} días sin entrenar. Sin dramas, pero hay que volver: hoy una sesión y recuperamos el ritmo.'],
  },
  terrible: {
    duro: [
      '{days} días. Una semana entera a la basura. Se acabaron las excusas: hoy haces la re-entrada y punto.',
      'Esto ya no es un bache, es abandono. {days} días sin entrenar. Si de verdad quieres esto, demuéstralo hoy.',
      '{name}, ¿sigues ahí? {days} días. La barra te echa de menos y tu progreso se está evaporando.',
    ],
    suave: ['{days} días sin entrenar. Pasa, la vida se complica. Pero lo que no se usa se pierde: hoy, re-entrada suave.'],
  },
  lowWeek: 'Esta semana llevas {done} de {target} sesiones y ya es {weekday}. Así no se llega a ningún sitio.',
  testDue: 'Tienes la evaluación pendiente. Sin medir no hay progreso: hazla en tu próximo día de entreno.',
  photoFirst: 'Hazte las fotos de inicio: dentro de unas semanas no te acordarás de cómo estabas y el espejo engaña. Te guío paso a paso.',
  photoDue: 'Han pasado {days} días desde tus últimas fotos. Toca seguimiento visual: misma luz, mismo sitio, y comparamos.',
  skipping: 'Últimamente te saltas ejercicios. Saltarse lo difícil es justo lo que te mantiene en el mismo sitio.',
  struggle: 'En {track} llevas varias sesiones muy lejos del objetivo. Mira la pestaña Programa: quizá toca bajar un nivel y hacerlo bien.',
};

export const TEST_FIELDS = [
  { k: 'pushups', label: 'Flexiones completas seguidas', unit: 'reps', help: 'Pecho casi al suelo, cuerpo recto. Para cuando pierdas la técnica.', show: () => true },
  { k: 'kneePushups', label: 'Flexiones de rodillas seguidas', unit: 'reps', help: 'Solo porque no llegas a 3 completas.', show: r => (r.pushups ?? 0) < 3 },
  { k: 'pullups', label: 'Dominadas estrictas', unit: 'reps', help: 'Desde brazos estirados hasta barbilla sobre la barra. 0 si no puedes.', show: (r, eq) => eq.bar },
  { k: 'hang', label: 'Tiempo colgado de la barra', unit: 's', help: 'Brazos estirados, hasta que te sueltes.', show: (r, eq) => eq.bar && (r.pullups ?? 0) < 1 },
  { k: 'rows', label: 'Remos bajo mesa seguidos', unit: 'reps', help: 'Tumbado bajo una mesa robusta, tirando del pecho hacia el borde.', show: (r, eq) => !eq.bar },
  { k: 'dips', label: 'Fondos en paralelas/sillas', unit: 'reps', help: 'Fondo completo. 0 si no puedes.', show: (r, eq) => eq.dips },
  { k: 'benchDips', label: 'Fondos en banco (rodillas dobladas)', unit: 'reps', help: 'Manos en una silla detrás de ti.', show: (r, eq) => !eq.dips || (r.dips ?? 0) < 1 },
  { k: 'squats', label: 'Sentadillas seguidas', unit: 'reps', help: 'Completas y sin parar. Tope 100.', show: () => true },
  { k: 'plank', label: 'Plancha frontal máxima', unit: 's', help: 'Antebrazos. Para cuando la cadera caiga.', show: () => true },
  { k: 'wallHs', label: 'Pino de cara a la pared', unit: 's', help: 'Si nunca lo has hecho o no te ves seguro, pon 0.', show: () => true },
];

export const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
