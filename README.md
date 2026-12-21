# Calistenia Coach

PWA personal: instructor de calistenia desde cero. Sin dependencias ni build; los datos se guardan solo en el dispositivo (localStorage).

## Probar en el ordenador
```
cd ~/Desktop/calistenia-coach
python3 -m http.server 8080
```
Abre http://localhost:8080

## Instalar en el móvil
Una PWA necesita HTTPS. Lo más sencillo es subir la carpeta tal cual a un hosting estático gratuito:
- **Netlify Drop**: arrastra la carpeta a https://app.netlify.com/drop
- **GitHub Pages**: sube la carpeta a un repo y activa Pages.

Luego ábrela en el móvil → iOS: Compartir → "Añadir a pantalla de inicio". Android/Chrome: menú → "Instalar app".

## Estructura
- `js/data.js` — progresiones (6 escaleras), logros, rangos, mensajes del coach
- `js/coach.js` — motor de adaptación del entreno, progresión, evaluaciones, broncas
- `js/journal.js` — diario: páginas, momentos destacados y comparación; `js/journal-view.js` lo pinta como cuaderno y `js/media.js` guarda sus fotos y vídeos
- `js/app.js` — interfaz
- `sw.js` — offline + recordatorios. **Sube `VERSION` cuando cambies archivos.**

Haz copias con Perfil → Exportar: si borras los datos del navegador, se pierde el historial.
