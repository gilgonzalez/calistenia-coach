# Programa por etapas + fichas ilustradas — diseño

Fecha: 2026-12-06

## Intención

El usuario echa en falta **un programa estructurado, paso a paso, en el que conseguir metas abra ejercicios nuevos o suba la dificultad, para ver de verdad la progresión**.

Hoy la app ya sube de nivel sola (2 sesiones seguidas cumpliendo el checkpoint → siguiente ejercicio de la escalera), pero lo hace "en silencio": no hay un camino visible, ni metas con nombre, ni sensación de desbloqueo. Este trabajo añade **estructura** (etapas con metas) y **visibilidad** (mapa, fichas ilustradas, momentos de desbloqueo), reutilizando el motor existente.

Inspiración de formato: las páginas de muestra del PDF "200 Ejercicios y Progresiones Ilustradas de Calistenia" (ficha con objetivo, dosis, paso a paso, consejo, error frecuente, variante; escaleras con "Sube si"; plan con sesiones A/B/C y casilla de hecho). El usuario **no** ha comprado el PDF: no se copia texto ni imágenes, solo el formato.

## Objetivos

1. Un **Programa** de 7 etapas que se avanzan **cumpliendo metas**, no por calendario.
2. Cada etapa define sus sesiones A/B/C; el ejercicio concreto de cada hueco sale del nivel del usuario en esa escalera.
3. **Desbloqueos visibles**: al subir de nivel en una escalera o completar una etapa, pantalla/tarjeta de "🔓 Desbloqueado" con la figura del ejercicio nuevo.
4. **Mapa** de cada escalera: hecho ✓ / actual ● / bloqueado 🔒, cada ejercicio con su ficha.
5. **Ficha ilustrada** por ejercicio en el formato descrito, con una **figura vectorial animada** (posición inicial ↔ final) y el material (barra, paralelas, banco, pared, suelo, silla/mesa).

## No-objetivos

- Fotos o imágenes rasterizadas. Nada copiado del PDF.
- Nutrición, backend, cuentas, sincronización.
- Cambiar el algoritmo de subida de nivel (sigue siendo: 2 sesiones cumpliendo checkpoint).
- Reescribir el check-in, molestias, agujetas, modos (ataque/calidad/fatiga) o Bruno: se reutilizan tal cual.

## Anti-objetivos (sería un fracaso aunque funcione)

- Que se avance por paso del tiempo y no por logros.
- Que un usuario con historial pierda niveles, XP o datos al activar el programa.
- Que las figuras sean ilegibles en el móvil o rompan el modo offline / pesen mucho.
- Que el programa y el entreno adaptativo den órdenes contradictorias.

## Restricciones

- PWA vanilla JS, sin dependencias ni build. Módulos ES en `js/`.
- Estado en `localStorage` (`js/store.js`); `load()`/`parseImport()` deben aceptar estados antiguos sin el campo nuevo.
- `sw.js`: subir `VERSION` y añadir los ficheros nuevos a la caché.
- El repo es público (GitHub Pages): todo el contenido es redactado por nosotros.
- Debe funcionar sin barra de dominadas (los ejercicios tienen `alt` vía `exerciseFor`).

## Enfoques considerados

- **A. Programa por etapas con metas (elegido).** Avance por logros, desbloqueos visibles, reutiliza motor. Más trabajo.
- B. Plan cerrado por semanas (estilo PDF). Simple, pero avanza por tiempo: contradice el porqué.
- C. Solo mapa de desbloqueos. Barato, pero no da el "paso a paso".

El usuario eligió **A**.

## Diseño

### 1. Datos de etapas (`js/program.js`, nuevo)

```js
export const STAGES = [
  { id: 'cimientos', icon: '🧱', name: 'Cimientos',
    intro: 'Aprender los patrones básicos sin dolor.',
    sessions: { A: ['push','pull','legs','core'], B: ['pull','legs','core','push'], C: ['legs','push','pull','core'] },
    goals: [ { track: 'push', level: 2 }, { track: 'pull', level: 2 }, { track: 'legs', level: 1 }, { track: 'core', level: 2 } ] },
  ...
];
```

Una meta = "alcanzar el nivel N en la escalera T". Se cumple cuando `state.levels[T] >= N`. Así las metas se alimentan del mecanismo de checkpoints que ya existe y el texto de la meta muestra el nombre del ejercicio (vía `exerciseFor`, que respeta el material: si no hay barra, la meta muestra la alternativa).

Propuesta inicial de etapas (los niveles son índices de `TRACKS[t].levels`; el implementador puede afinar):

| # | Etapa | Escaleras en sesiones | Metas |
|---|-------|----------------------|-------|
| 1 | 🧱 Cimientos | push, pull, legs, core | push 2, pull 2, legs 1, core 2 |
| 2 | 🪵 Base sólida | + dips | push 3, pull 3, legs 2, core 3, dips 2 |
| 3 | 🧗 Primera dominada | push, pull, legs, core, dips | pull 4, dips 3, legs 3, core 4 |
| 4 | ⬇️ Empuje fuerte | + handstand | dips 4, push 5, handstand 1, core 5 |
| 5 | 📈 Fuerza real | todas | pull 5, legs 5, handstand 3, core 6 |
| 6 | 🤸 Habilidades | todas | handstand 5, core 7, push 6, dips 6 |
| 7 | 👑 Maestría | todas | pull 8, legs 7, handstand 7, push 8 |

Las sesiones A/B/C de cada etapa: A = fuerza (tracción + empuje primero), B = volumen/piernas, C = habilidades + core (pino/L-sit cuando estén en la etapa). Siempre 4–5 bloques.

### 2. Estado

Nuevo campo `state.program = { active: bool, stage: idx, startedAt: iso, stageStartedAt: iso, completed: [{ id, date }] }`, por defecto `null`. `defaultState`, `load` y `parseImport` lo toleran ausente.

Funciones en `program.js`:
- `stageInfo(state)` → etapa actual, metas con `{ done, current exercise name, target exercise name, pct }`, progreso global (etapa n/7).
- `startProgram(state)` → activa; **auto-completa** las etapas cuyas metas ya cumple el usuario (por su nivel actual) y le coloca en la primera no cumplida. Las auto-completadas se marcan como "ya superada" (sin celebración individual; una sola tarjeta "Empiezas en la etapa X").
- `checkStage(state)` → tras cada sesión; si todas las metas de la etapa actual se cumplen, registra en `completed`, avanza `stage` y devuelve el evento para celebrar. Puede encadenar varias etapas si un mismo entreno cumple más.
- Al completar la etapa 7: programa terminado (pantalla final; el usuario sigue entrenando en modo adaptativo normal).

### 3. Integración con el motor (`js/coach.js`)

- `buildSession`: si `state.program?.active`, la composición de bloques sale de `STAGES[stage].sessions[tpl]` en lugar de `TEMPLATES[tpl].tracks`. Todo lo demás (objetivo de perfil primero, molestias, agujetas, modos, intentos de checkpoint, formato) se aplica igual encima.
- Las **metas pendientes** de la etapa tienen prioridad: si una escalera con meta pendiente no está en la plantilla de hoy, no se añade (el reparto A/B/C ya las cubre), pero en la nota de sesión se indica "Hoy trabajas hacia: …".
- Dosis (series × reps, descanso) **la sigue marcando el ejercicio** (`sets`, `target`), porque es el checkpoint. El programa no cambia volúmenes.
- El ciclo de 4 semanas (`PHASES`) y las evaluaciones siguen funcionando igual.
- `finishSession`: tras calcular `levelUps`, si el programa está activo llama a `checkStage` y añade `res.stageUp` (y `res.unlocks` = los level-ups formateados como desbloqueos).
- Programa inactivo ⇒ comportamiento idéntico al actual.

### 4. Interfaz (`js/app.js`)

- La pestaña **"Progreso" (🪜) pasa a llamarse "Programa" (🗺️)**. Sin programa activo: tarjeta que lo explica y botón "Empezar programa" + las escaleras como hoy. Con programa activo, arriba:
  - **Camino de etapas**: 7 nodos en vertical (completada ✓ / actual resaltada / bloqueada 🔒) con nombre e icono.
  - **Etapa actual**: intro + lista de metas, cada una con barra (nivel actual vs meta en esa escalera) y "Ahora: X → Meta: Y".
  - Debajo, **las 6 escaleras como mapa**: cada peldaño ✓/●/🔒 con miniatura de la figura; tocar abre la ficha. Los bloqueados muestran la ficha (para ver qué viene) con etiqueta "Bloqueado: supera N antes".
- **Hoy (home)**: la tarjeta de objetivo pasa a mostrar la etapa actual y su meta más cercana cuando el programa está activo.
- **Pantalla de fin de sesión**: si hay `unlocks`, tarjeta grande "🔓 Desbloqueado: <ejercicio>" con figura animada; si hay `stageUp`, celebración de etapa (Bruno `proud`, voz si está activa, vibración) con la siguiente etapa y sus metas.
- **Durante el entreno**: el desplegable "¿Cómo se hace?" se sustituye por un botón que abre la **ficha** (overlay) sin perder el temporizador.
- Perfil: opción "Salir del programa" (conserva niveles; `active=false`, mantiene `completed`).

### 5. Fichas (`#/ex/<id>`)

Formato (inspirado en el PDF, redactado por nosotros):
- Cabecera: número de peldaño en su escalera, nombre de la escalera, nombre del ejercicio.
- **Objetivo** (1 frase, campo nuevo `aim`).
- **Figura animada**.
- **Dosis**: series × objetivo, descanso, y "Sube si: N sesiones cumpliendo S × T" (derivado de datos y regla del motor: 2 sesiones).
- **Paso a paso** (campo nuevo `steps`, 3–4 pasos numerados; si falta, se usa `desc`).
- **Consejo** (verde; primer `cue` o campo `tip`), **Error frecuente** (rojo; primer `mistakes` + corrección, campo nuevo `fix`), **Variante** (amarillo; campo nuevo `variant`: más fácil / más difícil).
- Tus registros: récord personal (`state.prs`) y últimas marcas (`lastPerf`).
- Enlace de vídeo de YouTube existente (si hay).

Hay que redactar `aim`, `steps`, `fix`, `variant` para los ~60 ejercicios de `TRACKS` (incluidos `alt`). Los de molestias/recuperación/finishers pueden quedarse con la ficha mínima (desc + cues).

### 6. Figuras (`js/figure.js`, nuevo)

- Renderizador SVG de una figura humana estilizada (vista lateral) a partir de una **pose** = ángulos de articulaciones (tronco, cuello, hombro, codo, cadera, rodilla, tobillo; lado cercano y lejano) + posición/rotación de la raíz.
- Cada ejercicio tiene `pose: { a: {...}, b: {...}, props: ['bar'|'dips'|'bench'|'wall'|'floor'|'chair'|'table'|'towel-door'], camera }`. La animación interpola a ↔ b en bucle (requestAnimationFrame o SMIL), con pausa en los extremos. Respeta `prefers-reduced-motion` (pose b estática).
- Estilo coherente con Bruno/CSS actual: trazos redondeados gruesos, colores de la app, miembro lejano en tono más apagado. Debe leerse bien a 64 px (miniatura del mapa) y a ~260 px (ficha).
- Poses reutilizables: muchas variantes comparten pose base con pequeños cambios (p. ej. flexiones inclinada/rodillas/completa/declinada cambian raíz y apoyo).

### 7. Offline / versión

`sw.js`: añadir `js/program.js`, `js/figure.js` a la lista y subir `VERSION`.

## Llamadas tomadas por el diseñador (revisar)

- Programa = 7 etapas, metas = niveles de escalera (no repeticiones sueltas). Reusa los checkpoints; no inventa un segundo sistema de progreso.
- El programa no cambia la dosis; solo la composición de sesiones y la presentación.
- Pestaña Progreso → Programa (no se añade una 7.ª pestaña: la barra ya tiene 6).
- Los usuarios con niveles altos empiezan directamente en su etapa.
- Figuras vectoriales animadas propias en lugar de fotos.

## Lo que queda al implementador

- Afinar niveles exactos de las metas y el reparto A/B/C por etapa.
- Redacción del contenido de fichas y poses de cada ejercicio.
- Detalles visuales (CSS) de mapa, camino y fichas, siguiendo `css/styles.css`.
