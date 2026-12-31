# Contenido para redes — Nacho Foussats

Este repo es el espacio de trabajo para el **contenido de redes de Nacho Foussats como diseñador web**:
mostrar sus trabajos y conseguir clientes. Reels de presentación de webs, posteos para X / Threads /
Instagram y su programación.

> El contenido de la **tienda Iartist** va en otro repo (`iartist-contenido`). **No mezclar.**

## Quién es y links
- Nacho Foussats — diseñador web. Web: https://nachofoussats.com · Instagram: @nachofoussats
- LinkedIn: https://www.linkedin.com/in/nachofoussats/
- Mail de contacto: info@iartist.design

## Reglas de estilo (siempre)
- Idioma: **castellano rioplatense** (vos). Nada en inglés salvo que lo pida.
- **Cierre de los reels: mínimo, sin propaganda.** Solo "Nacho Foussats", "diseñador web" y los links
  (@nachofoussats · nachofoussats.com). Nada de "¿Querés una web así?", "Escribime", "Hablemos", ni notas extra.
- Íconos de los links **alineados verticalmente con el texto** (flex + align-items:center, svg display:block).
- **Cada reel tiene que tener una estética distinta** a los anteriores (van todos al mismo feed) y sacada
  del rubro / de la propia web. Ver la tabla de abajo antes de diseñar uno nuevo.
- No inventar datos: especificaciones, precios, promos y textos salen de la web o de Tiendanube.
- Chill Air es una aerolínea ficticia (recreación de una web de aerolínea real). **No nombrar a Wamos Air.**
- Formato: 1080×1920, 30 fps, MP4 H.264 + pista de audio muda (la música se agrega en la app).
  Texto importante dentro de la zona segura (y 230–1640). Portada = un cuadro del gancho.
- No publicar nada sin el OK de Nacho, salvo que exista una tarea programada aprobada para eso.

## Estéticas ya usadas (no repetir)
| Proyecto | Carpeta | Estética |
|---|---|---|
| Chill Air (aerolínea, Framer) | reels/chill-air | violeta oscuro, blobs, mockups de celular y navegador centrados, Exo 2 |
| Taller Los Magníficos (detailing) | reels/los-magnificos | negro + lima, Quantico, HUD de cámara (REC/TC), persiana y barrido diagonal, celular inclinado 3D |
| Chapawoods (casitas, surf) | reels/chapawoods | web a pantalla completa (1080×1920 desktop) + anotaciones a mano (Caveat) en coral, ola como transición |
| Iartist Blog (CMS, iartistblog.com) | reels/iartist-blog | gris editorial, Didot, ventanas "○○○", fichas/tablas de CMS, banda negra con categorías |

## Posteos (carrusel de feed)
| Proyecto | Carpeta | Formato |
|---|---|---|
| Chapawoods | posteos/chapawoods-carrusel | 8 slides 1080×1350: la web tal cual sobre negro, sin texto. Desktop (videos de scroll con mouse + fotos) y después mobile (video + fotos, pantalla con esquinas redondeadas). `scripts/capture.js <escena>` → `scripts/compose.py` |
| Grant Legal (prototipo, grantlegal.framer.website) | posteos/grant-carrusel | 9 slides 1080×1350 con el mood del sitio: fondos de su paleta alternados (salvia, tostado, oliva, beige) + grano de papel, ventana desktop con esquinas suaves y sombra, pantalla mobile redondeada. Videos: loader + hero + Nosotros; tarjetas de soluciones apiladas; mobile con menú y cambio ES→EN (toques marcados); mobile solo abriendo el menú (`v_menu`) |
| SEAS Golf (viajes de golf, seasgolf.com) | posteos/seas-golf-carrusel | 8 slides 1080×1350: fondos petróleo, lima, menta (con la pelota de hoyuelos de la web) y césped cortado a rayas. Desktop: hero + salidas con filtro por país, destinos + nosotros + pasos, 2 fotos. Mobile: recorrido, menú, 2 fotos. La marca `start` de la captura define desde dónde arranca el video. Portada: el inicio de la web a sangre, 1080×1350 (`scripts/portada.js 1240`) |
| Mirada Geek (ecommerce de figuras de acción, Tiendanube, miradageekstore.com) | posteos/mirada-geek-carrusel | Portada + 8 slides 1080×1350, con la vitrina como protagonista. Portada 3D (Blender, `pip install bpy`): iPhone parado en un estante de madera desenfocado, con "Elegí tu universo" en pantalla y la firma "Ignacio Foussats" / "Web Design" abajo (`scripts/pantalla-universos.js` → `portada3d.py` → `portada-firma.js`). A Nacho no le gustaron las portadas con título, la web a sangre ni el fondo con la estética de la web: prefiere el mockup de pared neutra. Vitrina: neón y estante, y el neón del fondo copia el color y el parpadeo de la web. Resto: rayos de historieta con trama de puntos (violeta, naranja, rojo, azul, verde), marco blanco y sombra dura. Ventana desktop 1280×960 |

## Cómo se arma un reel (pipeline)
1. **Explorar** la web con Playwright (probe/screenshots) y leer textos reales.
2. **Capturar** escenas reales del sitio publicado con CDP screencast (`scripts/capture*.js <escena>`):
   - mobile: viewport 390×844 con `--force-device-scale-factor=2` (cuadros 780×1688).
   - si hace falta resolución 2x a 1080×1920, usar el truco de cámara lenta (`capture5.js`: reloj de la
     página ×0.2 + Animation.setPlaybackRate) para tener ~35 fps reales.
   - se ocultan el badge y la barra de edición de Framer.
   - las capturas van a `cap/<escena>/` (ignorado por git); `data.js` guarda los timestamps.
3. **Componer** en un HTML 1080×1920 con `window.render(t)` determinístico (keyframes, reveals, transiciones).
4. **Renderizar** cuadro por cuadro con Playwright (`scripts/render*.js`) → `frames/`, y codificar con ffmpeg:
   `ffmpeg -framerate 30 -i frames/es/%05d.jpg -f lavfi -i anullsrc=r=48000:cl=stereo -shortest -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart -c:a aac out/reel.mp4`
5. Revisar con hojas de contacto (`sheet.py`) antes de entregar.

> Las capturas (`cap/`) no se guardan en el repo: para volver a renderizar un reel hay que correr de nuevo
> su script de captura (las webs pueden haber cambiado; revisar tiempos en el HTML).

## Pendiente / ideas
- Cuentas personales en **X** y **Threads** (Threads = la cuenta de IG @nachofoussats) para contenido de
  diseñador web. Automatizar con el conector **Buffer** + tarea programada semanal: contenido adaptado a cada
  red, resumen semanal. DMs/comentarios/interacción con otras cuentas: a mano (reglas de las plataformas).
- Contenido sugerido: casos de cada web (hilo por proyecto), tips de diseño/Framer, antes y después, proceso.
