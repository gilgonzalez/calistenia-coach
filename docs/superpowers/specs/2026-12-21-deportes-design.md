# Otros deportes: registro con fichas y recuerdos en el diario

**Por qué.** Quiere registrar pádel, fútbol, spinning y HIIT sin rellenarlos a mano. Leerlos del reloj por Bluetooth no es viable, así que se los cuenta al coach. El registro debe ser estructurado y vistoso, en el chat y en el diario. Boceto aprobado: `2026-12-21-deportes-boceto.html`.

**Fuera de alcance.** Bluetooth, Zepp, archivos GPX y capturas. La calistenia, que ya registra la app. No cambian XP, rachas ni plan.

## Datos por deporte

| Deporte | Pregunta si falta | Guarda si lo cuenta |
|---|---|---|
| Pádel, partido (siempre amistoso, nunca competición) | resultado o sets, pareja | rivales |
| Pádel, clase | de qué iba | profesor |
| Fútbol, competición | resultado, goles, asistencias | rival, jornada, posición |
| Fútbol, pachanga | goles | resultado, con quién |
| Spinning | cuánto gustó (1-5); con 4 o 5, profesor y nombre de la sesión | km, vatios |
| HIIT | trabajo y descanso, rondas | ejercicios |
| Otros | nada propio | km (y ritmo) |

En pádel y fútbol, lo primero es el tipo, si no se deduce. En todos: duración (obligatoria), intensidad (última pregunta), pulso medio y máximo, calorías, sensaciones y un comentario del coach.

## Comportamiento

- Guarda primero y pregunta después. Las preguntas las hace la app bajo la ficha, de una en una, con botones, un campo para escribir, «Saltar» y «Terminar». La ficha se completa a la vista.
- Ofrece los nombres ya usados (parejas, profesores, sesiones).
- Se corrige hablando con el coach o tocando la ficha (chat, diario e historial), en un formulario.
- Sin Claude se entienden frases sencillas: «pádel 90 minutos 6-3 6-4 con Marta».
- «Deshacer» quita la actividad entera, también tras responder preguntas.

## Diario

- Cada deporte es un papel distinto: pista-marcador (pádel), pizarra (clase de pádel), campo impreso (competición), campo a boli (pachanga), entrada (spinning), intervalos (HIIT) y ficha sencilla (otros). Nunca se dibuja un dato que no se tiene.
- Mes: «Tus deportes», con totales, y «Clases que repetir» (spinning con 5 estrellas).
- Momentos destacados: primera victoria; 3, 5 y 10 victorias seguidas; tres goles o más.

## Enfoques

Elegido: ampliar `state.activities` con campos propios. Descartados: un formulario aparte (obliga a rellenar a mano) y texto libre (no permite sumar goles o victorias).

Las actividades antiguas se conservan y se ven con la ficha nueva.

## Archivos

`js/sports.js` (datos, preguntas, totales), `js/sports-view.js` (fichas y formulario), `css/sports.css`; enganches en `activities.js`, `brain.js`, `journal.js`, `journal-view.js`, `app.js`.
