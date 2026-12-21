# Diario — diseño

Fecha: 2026-12-21. Estado: aprobado el 2026-12-21, con medallas, retos memorables e hitos añadidos a petición del usuario.

Las decisiones marcadas con **(propuesta)** no las ha pedido el usuario: son elecciones nuestras que puede corregir.

## Intención

El usuario quiere un cuaderno de bitácora dentro de la app para **rememorar un día concreto** y **ver la evolución de antes a ahora**. Se escribe casi solo (sesiones y retos), recoge lo que le cuenta al coach («dormí mal», «molestias») y las anécdotas que le pide anotar, y da acceso a las fotos y vídeos de cada día. Debe ser **la parte más vistosa de la aplicación**.

## Objetivos

1. Cada día con actividad tiene su página, incluidos los días anteriores a esta función.
2. El coach apunta en el diario lo que se le cuenta, y siempre se ve que lo ha hecho.
3. Cada página enseña las fotos y vídeos de ese día.
4. Navegación entre días muy cómoda: pasar página, semana a un toque y mes completo.
5. Comparar cualquier momento pasado con hoy.
6. Aspecto de cuaderno real, según el boceto aprobado.
7. Las medallas, los retos memorables y los hitos destacan en su día.

## No-objetivos

- Compartir páginas, imprimirlas o subirlas a la nube.
- Recuperar vídeos de análisis anteriores: nunca se guardaron.
- Que el coach vea las imágenes.

## Anti-objetivos

- Que parezca otra lista de tarjetas de la app.
- Que haya que rellenarlo a mano para que tenga gracia.
- Que un día sin foto o sin entreno se vea vacío o como un fracaso.
- Que el coach escriba cosas inventadas o que el usuario no ha contado.
- Perder un informe, una nota o una foto porque el móvil no tenga espacio.

## Restricciones

- PWA en JS sin dependencias ni build; funciona sin conexión.
- Estado en `localStorage`; imágenes y vídeos en IndexedDB (`js/photo-db.js`).
- Las copias antiguas se importan sin errores (`load()` y `parseImport()` en `js/store.js`).
- Al cambiar archivos se sube `VERSION` en `sw.js` y se añaden los nuevos a `ASSETS`.

## Enfoques

### Aspecto (elegido por el usuario)

- **Cuaderno (elegido, segunda versión).** El mejor para contar un día; queda bien sin fotos.
- Ascensión: una montaña de repeticiones. Transmite avance, pero esconde las anécdotas.
- Máquina del tiempo: pantalla completa con un mando. Depende de tener muchas fotos. Su mando sobrevive como la regla de «Antes y ahora».

### Datos (propuesta)

- **La página se compone al abrirla (elegido).** Sesiones, retos, deportes, peso, medallas y fotos se leen de donde ya están; solo se guardan aparte las notas y los archivos nuevos. El pasado aparece desde el primer día y las correcciones se reflejan solas.
- Guardar una copia fija de cada día: duplica datos, se desactualiza al corregir y deja el pasado vacío.
- Llevar todo a una base de datos propia: más capacidad, pero obliga a migrar la app entera sin beneficio visible.

## Diseño

### 1. Datos (`js/journal.js`, lógica sin DOM)

```js
state.journal = {
  notes: [{ id, day: 'AAAA-MM-DD', at: ISO, text, kind: 'anecdote'|'sleep'|'pain'|'mood'|'other', via: 'user'|'coach', reply: '' }],
  media: [{ id, day, at: ISO, type: 'photo'|'video', key, thumb, secs, caption, analysisId }],
}
```

- `text` es la voz del usuario (azul); `reply`, el comentario del coach (rojo).
- `pageOf(state, day)` devuelve la página ya ordenada: medios, notas, sesiones, otros deportes, retos, hitos y comentarios.
- `daysWithContent(state)` y `marks(state, day)` alimentan la semana y el mes. Hoy siempre tiene página.
- De cada fuente se toma:

| Fuente | En la página |
|---|---|
| `workouts` | Título, minutos y series de cada ejercicio. Los saltados no aparecen. Movilidad e importados de MyGym, también |
| `workouts[].checkin` | Una línea si durmió mal (2 o menos sobre 5) o marcó molestias |
| `challenges[].days` | Palotes y cifra; sello si llegó al objetivo de ese día |
| `activities` | Deporte, minutos, nivel y nota |
| `photos` | Las fotos de seguimiento, todas las poses |
| `analyses` | Nota de técnica con enlace al informe, y su vídeo si existe |
| `levelLog`, `achievements`, medallas de retos, `tests`, `body` | Momentos destacados (apartado 5) y peso |

### 2. Lo que escribe el coach

- Herramienta nueva `write_journal { text, day?, kind, reply? }`. La usa **cuando se lo piden** y también **por iniciativa propia cuando le cuentan algo propio de un día**: molestias, mal sueño, estado de ánimo, un logro o una anécdota. El texto va en primera persona y se ciñe a lo dicho.
- `edit_journal` y `delete_journal` para corregir. No acepta fechas futuras.
- Es distinto de `remember`: la memoria guarda lo duradero («suele dormir mal»); el diario, lo que pasó un día. Puede usar ambas.
- Cada anotación se confirma en el chat con «📔 Apuntado en tu diario» y un enlace a la página.
- El coach puede leer el diario (`get_app_data`, apartado `journal`), para responder a «¿cuándo me empezó a doler el hombro?».
- Sin Claude: «apunta en el diario que…» funciona igual, y las molestias y el mal sueño detectados en el chat se apuntan con las palabras del usuario.
- Tras cada entreno, el coach deja una frase al margen: con Claude, la escribe él; sin Claude, el veredicto que ya calcula la app **(propuesta)**.

### 3. Fotos y vídeos

- En cualquier página, «Foto o vídeo» permite añadir archivos a ese día. Las fotos se reducen a 1600 px de lado mayor.
- Los vídeos analizados en Técnica **se guardan desde ahora** en su día. Se puede desactivar en Perfil → Cuenta, donde también se ve el espacio ocupado y se borran los vídeos **(propuesta)**.
- Límite de 150 MB por vídeo **(propuesta)**. Si no cabe, se avisa y se conserva todo lo demás, incluido el informe.
- Al tocar una foto o un vídeo se abre a pantalla completa, con opción de borrarlo.
- Los medios se quedan en el móvil. **La copia exportada lleva las notas, no las imágenes ni los vídeos**, igual que hoy; donde falte un archivo se muestra un hueco que lo explica.

### 4. Sección Diario

Referencia visual: boceto `cuaderno-v2.html`, copiado a `docs/superpowers/specs/2026-12-21-diario-boceto.html`.

- **Separadores:** Días, Mes, Antes y ahora.
- **Papel:** cuadrícula de 22 px, margen rojo, tapa azul. Todo el texto se apoya en las líneas.
- **Tres voces:** azul a bolígrafo (usuario y registro), rojo al margen (coach), tinta de sello (retos cumplidos).
- **Letra:** Mynerve y Caveat Brush, incluidas en la app para que funcionen sin conexión. Botones y sello, con la letra normal de la app.
- **Días:** la hoja se pasa arrastrando y sigue al dedo. Las flechas y el arrastre saltan días vacíos. La tira inferior enseña la semana, se desliza a otras semanas y marca sesión, foto, nota y reto.
- **Mes:** calendario con miniaturas, retos rodeados a mano y resumen. Tocar un día abre su página. El mes muestra los días vacíos atenuados; tocarlos permite escribir en ellos si no son futuros.
- **Hoy sin contenido:** invita a escribir, con «Escribir» y «Foto o vídeo». Si hay una nota de hace 1, 3, 6 o 12 meses exactos, la recuerda.
- **Palotes:** cada uno vale 1, 5 o 10 repeticiones según el total, para que quepan; la cifra exacta va siempre debajo.
- **Notas:** se editan y se borran tocándolas, también las que escribió el coach.
- **Accesibilidad:** sin animación si el móvil pide reducir movimiento; todo se alcanza con botones, no solo arrastrando; palotes y sellos con texto alternativo.

### 5. Momentos destacados

Se calculan con los datos que ya existen, así que también salen en los días pasados.

- **Medallas:** las de logros y las de cada reto, pegadas en la página como una insignia de bronce, plata u oro, con su nombre y por qué se ganó. Si caen varias el mismo día, van juntas.
- **Retos memorables:** primera vez que se cumple un reto, mejor marca en un día, el doble del objetivo, todos los retos cumplidos el mismo día y rachas de 7, 30 y 100 días. Llevan un sello especial en lugar del normal. El doble del objetivo destaca solo la primera vez, y el pleno, la primera y luego en cifras redondas (10, 25, 50, 100…), para que sigan siendo especiales.
- **Hitos:** primer entreno, entrenos número 10, 25, 50, 100 y cada 100 más, subida de nivel con la figura del ejercicio desbloqueado, primera evaluación, primeras fotos, vuelta tras 7 días o más parado y aniversarios de 1, 3, 6 y 12 meses y cada año.
- La mejor marca de un reto solo cuenta a partir del tercer día con registros y si supera el objetivo, para que no salga cada día al principio.
- Como mucho, tres momentos por página, más las medallas; primero los menos frecuentes. Así siguen siendo especiales.
- En la semana y el mes, el día lleva una estrella. En «Mes» se listan los momentos del mes y al tocarlos se abre su página.
- Si se corrige o borra un dato, el momento que dependía de él desaparece.

### 6. Antes y ahora

- La regla recorre desde el primer día con contenido hasta hoy, por meses; por semanas si hay menos de tres meses.
- Fotos: misma pose en las dos fechas si existe; si no, la foto más cercana. Sin fotos, la figura del ejercicio que hacía entonces.
- Marcas: mejor serie de empuje y de tirón con el nombre del ejercicio, peso, peldaños y días escritos. Solo salen las que tienen dato en ambas fechas; no se inventa ninguna.
- Debajo, una nota escrita en aquella época.
- Con menos de dos semanas de historia, explica cuándo empezará a haber comparación.

### 7. Encaje en la app

- Barra inferior: Hoy, Programa, **Diario**, Técnica, **Progreso**, Perfil. Progreso reúne Historial y Logros en dos pestañas; los enlaces antiguos siguen funcionando.
- El Diario se puede abrir con un entreno en curso sin perderlo.
- El resumen de fin de entreno enlaza a la página de hoy.

### 8. Borrados

- **Reiniciar progreso** conserva las notas, fotos y vídeos del diario, y borra sesiones, retos y fotos de seguimiento, como ahora **(propuesta)**. Hoy vacía todas las imágenes: debe borrar solo las de seguimiento.
- **Borrar todo** elimina también el diario entero.
- Borrar un informe, foto o vídeo borra su archivo.

## Comprobación

- Pruebas de `js/journal.js`: composición de páginas, cambio de día a medianoche, días vacíos, comparación con datos incompletos, copias antiguas.
- Pruebas de los momentos destacados: que salgan el día correcto, una sola vez, y desaparezcan al corregir datos.
- Pruebas de las herramientas del coach, con y sin Claude, y de los borrados.
- Revisión en pantalla estrecha y con un año de datos: pasar página debe ir fluido.
- Prueba manual en un móvil real del arrastre, la cámara y los vídeos; en el ordenador no basta.

## A criterio de quien lo construya

Curvas y sombras del paso de página, textura de la tinta, inclinación de las fotos, textos menores y reparto interno de archivos, siempre fiel al boceto.
