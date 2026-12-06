# Programa por etapas + fichas ilustradas — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Programa de 7 etapas que se avanzan cumpliendo metas (niveles de escalera), con desbloqueos visibles, mapa de escaleras y fichas de ejercicio con figura vectorial animada.

**Architecture:** Lógica pura en `js/program.js` (etapas, metas, avance) consumida por `js/coach.js` (composición de sesiones y fin de sesión). Contenido de fichas y poses en `js/exinfo.js`; renderizado de figuras en `js/figure.js`. La UI vive en `js/app.js` (vista Programa sustituye a Progreso, ruta `#/ex/<id>`).

**Tech Stack:** JS vanilla (módulos ES), sin dependencias. Tests con `node --test` (Node 22, sin package.json).

**Spec:** `docs/superpowers/specs/2026-12-06-programa-etapas-design.md`

## Global Constraints

- Sin dependencias ni build; los ficheros nuevos se añaden a `ASSETS` en `sw.js` y se sube `VERSION` (`cc-v8` → `cc-v9`).
- `load()` y `parseImport()` deben aceptar estados sin `program`.
- Programa inactivo ⇒ `buildSession`/`finishSession` se comportan exactamente como ahora.
- El programa no cambia dosis (`sets`, `target`, descansos).
- Todo el texto en español, redactado por nosotros; nada copiado del PDF.
- Figuras: SVG propio, legible a 64 px y ~260 px, respeta `prefers-reduced-motion`.

## Review Focus

- Usuario con niveles altos que activa el programa → empieza en la primera etapa no cumplida, sin celebraciones en cadena.
- Un entreno que cumple las metas de dos etapas a la vez → avanza ambas y lo dice una vez.
- Usuario sin barra → metas y mapa muestran el `alt` (`exerciseFor`), y la meta cuenta igual.
- Bajar de nivel a mano en una escalera después de completar una etapa → la etapa sigue completada (no se retrocede).
- Copia de seguridad antigua importada → no rompe; programa inactivo.

---

### Task 1: Lógica del programa

**Files:**
- Create: `js/program.js`
- Test: `tests/program.test.mjs`

**Interfaces:**
- Consumes: `TRACKS` (`js/data.js`), `exerciseFor(state, track, level)` (`js/coach.js`).
- Produces:
  - `STAGES: Array<{ id, icon, name, intro, sessions: {A,B,C: string[]}, goals: {track, level}[] }>` con las 7 etapas de la tabla del spec.
  - `stageInfo(state) -> null | { index, total, stage, goals: [{ track, level, done, cur, now: string, target: string, pct }], done: number, finished: boolean }`
  - `startProgram(state) -> { skipped: number }` (muta `state.program`).
  - `checkStage(state) -> Array<{ id, name, icon }>` etapas completadas en esta llamada (muta).
  - `stopProgram(state)`.
  - `sessionTracks(state, tpl) -> string[] | null` (null si inactivo o terminado).

- [ ] **Step 1: Tests** — `node:test` + `assert`:
  - `STAGES.length === 7`; cada meta apunta a un track existente y `level < TRACKS[t].levels.length`; cada etapa tiene sesiones A/B/C de 4–5 tracks válidos.
  - `startProgram` con todos los niveles a 0 → `program.stage === 0`, `skipped === 0`.
  - `startProgram` con niveles que cumplen etapas 1 y 2 → `stage === 2`, `completed.length === 2`, `skipped === 2`.
  - `checkStage` tras subir niveles que cumplen etapa actual y la siguiente → devuelve 2 etapas.
  - `checkStage` sin cumplir → `[]`; bajar niveles tras completar no cambia `stage`.
  - Sin barra (`profile.equip = {}`): `stageInfo(...).goals[i].target` es el nombre del `alt` para metas de `pull`.
  - Completar la etapa 7 → `stageInfo(state).finished === true`, `sessionTracks` → `null`.
- [ ] **Step 2:** `node --test tests/` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `js/program.js`.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit.

### Task 2: Integración con motor y estado

**Files:**
- Modify: `js/coach.js` (`buildSession`, `finishSession`), `js/store.js` (`defaultState`)
- Test: `tests/coach-program.test.mjs`

**Interfaces:**
- Consumes: `sessionTracks`, `checkStage`, `stageInfo`.
- Produces: `res.stageUps: Array<{id,name,icon}>` en el resultado de `finishSession` (siempre presente, `[]` si inactivo); nota de sesión con icono `🗺️` "Etapa X: hoy trabajas hacia …" cuando activo.

- [ ] **Step 1: Tests:** con un `state` mínimo (`defaultState()` + `profile: { equip: { bar: true, dips: true } }`):
  - Programa inactivo: los tracks de `buildSession(state, {})` coinciden con `TEMPLATES[tpl].tracks` (en el orden actual).
  - Programa activo en etapa 0: tracks de los bloques `main` = `STAGES[0].sessions[tpl]`.
  - `finishSession` con logs que provocan el level-up que cierra la etapa → `res.stageUps.length === 1`.
  - `defaultState().program === null`.
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar (en `buildSession`, sustituir `TEMPLATES[tpl].tracks` por `sessionTracks(state, tpl) ?? TEMPLATES[tpl].tracks`; añadir nota; en `finishSession`, tras el bucle, `res.stageUps = state.program?.active ? checkStage(state) : []`, +150 XP por etapa).
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit.

### Task 3: Figuras SVG

**Files:**
- Create: `js/figure.js`
- Test: `tests/figure.test.mjs`

**Interfaces:**
- Produces:
  - `Pose = { x, y, rot, neck, sh: [near, far], el: [near, far], hip: [near, far], kn: [near, far], an?: [near, far] }` (grados; raíz = cadera).
  - `figureSVG(spec, { size, animate }) -> string` donde `spec = { a: Pose, b?: Pose, props?: string[] }`. Con `animate` y `b`, emite atributos `data-pose-a/b` que anima `animateFigures(root)`.
  - `animateFigures(root: Element)` — rAF que interpola a↔b (2 s ida, pausa 0,4 s en extremos); no hace nada si `prefers-reduced-motion`.
  - Props soportados: `floor, bar, dips, bench, wall, chair, table, door, rings-free`.
- [ ] **Step 1: Tests:** `figureSVG` devuelve string que empieza por `<svg`, no contiene `NaN`; incluye un elemento por prop pedido (clase `fp-<prop>`); con `b` y `animate` incluye `data-pose-b`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (cinemática directa: cadera → tronco → hombro → codo → mano; cadera → rodilla → tobillo; cabeza en el extremo del tronco + cuello). **Step 4:** PASS. **Step 5:** Commit.

### Task 4: Contenido de fichas y poses

**Files:**
- Create: `js/exinfo.js`
- Test: `tests/exinfo.test.mjs`

**Interfaces:**
- Produces: `EXINFO: Record<exId, { aim: string, steps: string[], tip?: string, fix: string, variant: string, pose: spec }>` y `exInfo(id) -> merged info | null`.
- [ ] **Step 1: Tests:** para cada nivel de `TRACKS` y su `alt`: existe `EXINFO[id]`, `aim` no vacío, `steps.length` 3–4, `fix` y `variant` no vacíos, `figureSVG(pose)` sin `NaN`.
- [ ] **Step 2:** FAIL. **Step 3:** Redactar contenido y poses para los ~70 ids. **Step 4:** PASS. **Step 5:** Commit.

### Task 5: Interfaz

**Files:**
- Modify: `js/app.js` (nav, `vProgress` → `vProgram`, nueva `vExercise`, `vSummary`, `vHome`, `vRun`, `vProfile`, router, acciones), `css/styles.css`, `sw.js`

- [ ] **Step 1:** Pestaña `['program','🗺️','Programa']` (ruta `progress` redirige a `program`; incluir `program`, `ex` en la lista de vistas permitidas durante un entreno activo).
- [ ] **Step 2:** `vProgram`: sin programa → tarjeta explicativa + botón `data-a="program-start"`; con programa → camino de 7 nodos, tarjeta etapa actual con metas (barra `pct`, "Ahora → Meta"), y mapa de escaleras (peldaños ✓/●/🔒 con miniatura `figureSVG(size 56, sin animar)`, tocar → `#/ex/<id>`). Conservar botones subir/bajar nivel dentro de un `<details>`.
- [ ] **Step 3:** `vExercise(id)`: ficha completa según spec §5 (figura animada 260 px, objetivo, dosis + "Sube si: 2 sesiones cumpliendo S × T", pasos, consejo verde, error rojo con `fix`, variante amarilla, récord y último registro, vídeo). Estado bloqueado si su índice > nivel actual.
- [ ] **Step 4:** `vSummary`: tarjetas `🔓 Desbloqueado: <to>` con figura animada (reemplaza la de checkpoint) y, si `stageUps`, celebración de etapa + siguiente etapa; Bruno `proud` vía `bzPush` y `T.say`.
- [ ] **Step 5:** `vHome`: con programa activo la tarjeta de objetivo muestra etapa + meta más cercana. `vRun`: botón "📋 Ficha" que abre la ficha en overlay sin cambiar de ruta. `vProfile`: "Salir del programa".
- [ ] **Step 6:** CSS (camino, peldaños, ficha con bloques verde/rojo/amarillo, miniaturas). `sw.js`: añadir `./js/program.js`, `./js/figure.js`, `./js/exinfo.js`; `VERSION='cc-v9'`.
- [ ] **Step 7:** `node --test tests/` → PASS; `node --check` de cada js.
- [ ] **Step 8:** Verificación en navegador (`python -m http.server`): activar programa, ver mapa, abrir 3 fichas (barra, suelo, paralelas), completar una sesión que sube nivel y ver desbloqueo; sin errores en consola.
- [ ] **Step 9:** Commit.
