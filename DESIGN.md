# Club de Estadística · Especificación de diseño

Dirección elegida: **Superficie**. La web construida (`src/`) es la referencia visual.

## Decisiones vigentes

| Aspecto | Elección |
|---|---|
| Paleta | Petróleo |
| Fuente | STIX Two con Geologica; IBM Plex Mono en etiquetas |
| Escala de títulos | Hasta 104 px |
| Aparición de los titulares | Líneas que suben |
| Datos destacados | El margen se cierra |
| Color en los datos | Pasan de la tinta a petróleo claro al convertirse en encuestas |
| Movimiento de la historia | Suavizado, con la cámara fija |
| Cambio de sección | Borde de curva normal donde cambia el color; sin adornos sobre los títulos |
| Entrada de las secciones | El contenido sube |
| Forma de los botones | Rectos, 3 px; la flecha avanza y el botón se hunde al pulsarlo |
| Navegación | Isla: cápsula oscura centrada arriba, sin logo, igual en todo el sitio |
| Encabezado de página | Oscuro en Proyectos, El club y Unirme, con una cifra del contenido |
| Persona sin foto | Relieve propio |
| Cursor sobre el relieve | La luz lo sigue |
| Composición de Equipo | Directorio con ficha; cambio de persona con cortina |
| Composición de Unirme | Respuestas y solicitud |
| Cierre de página | Hoja sobre relieve |
| Cambio de página | Fundido breve |

- **Celular primero:** se diseña para 320 a 430 px y se amplía.
- **Objetivo de Inicio:** dar prestigio ante la universidad y docentes, con el trabajo del club al frente.
- **Orden de Inicio:** portada, próxima reunión en una línea, proyectos, historia corta, el club y unirse.
- **Desplazamiento normal.** Solo la tabla de Galton y la historia fijan la vista, tramos cortos que siguen al desplazamiento, sin frenos ni paradas.
- **Proyectos:** con ejemplos rotulados hasta que el club entregue reales.

## Idea

La estadística como un relieve bien iluminado: una sola figura matemática grande y precisa por página, y todo lo demás en calma. Serio, como un instituto. Sin juegos, objetos girados ni colores de juguete.

## Color

| Token | Uso |
|---|---|
| `--bg` | Fondo |
| `--hoja` | Hojas elevadas |
| `--ink` | Texto |
| `--mut` | Texto secundario |
| `--acc` | Botones, selección y datos |
| `--acc2` | Botón al pasar el cursor |
| `--sobre-acc` | Texto sobre el acento |
| `--osc` | Panel de una persona sin foto |
| `--lin` | Líneas decorativas entre filas |
| `--borde` | Borde de campos y botones secundarios |

Un solo color de acento. El color nunca informa solo: los estados llevan forma y texto.

### La otra dimensión

`data-dim="noche"` redefine los tokens: los dos colores principales se intercambian. Lo usan la portada, la tabla de Galton, la historia y los encabezados de página.

La isla tiene tokens propios del petróleo, iguales de día y de noche: `--isla` `#12404A`, `--isla-caja` `#1F5A67`, `--isla-texto` `#F0F5F6`, `--isla-claro` `#E4E9EA` e `--isla-marca` `#B6CBD0`.

Petróleo:

| Token | Día | Noche |
|---|---|---|
| `--bg` | `#F6F4EE` | `#0B2930` |
| `--hoja` | `#FFFFFF` | `#12404A` |
| `--ink` | `#122023` | `#F0F5F6` |
| `--mut` | `#47575B` | `#B6CBD0` |
| `--acc` | `#0D4653` | `#E4E9EA` |
| `--acc2` | `#09343E` | `#FFFFFF` |
| `--sobre-acc` | `#FFFFFF` | `#0D4653` |
| `--osc` | `#0D4653` | `#12404A` |
| `--lin` | `#DDD9CF` | `#2E545D` |
| `--borde` | `#73848A` | `#84A3AB` |
| `--error` | `#8A2525` | `#FFC2B8` |

Contraste mínimo calculado, sobre fondo y sobre hoja: tinta 10,3:1; secundario 6,7:1; botón 9,2:1; borde de campo 3,5:1.

Todo borde entre una zona clara y una oscura es una **curva normal**: recto al asomar, arqueado a mitad de camino y recto al llegar. Es una silueta fija (`Divisor.astro`) que solo se estira en vertical. Se anima una variable y no `transform`, para que se repinte nítida y no como una imagen ampliada; sin soporte o con movimiento reducido, el borde es recto.

En Inicio hay tres: al pie de la portada, sobre la tabla de Galton y bajo la historia. Este último va en una franja oscura propia de 72 px, para no tapar el texto ni «Saltar la historia». Entre la tabla y la historia no hay borde: las dos son oscuras.

## Tabla de Galton

Franja oscura antes de la historia. El dibujo queda fijo, dejando arriba el hueco de la isla, durante 80svh en táctil y 160svh con ratón (`pointer: fine` y 861 px o más); la franja da el fondo y lo fijo no lleva ninguno. Las bolas empiezan a caer cuando la tabla ya ocupa casi toda la pantalla y la curva queda terminada al 85 % del tramo, para poder verla. El avance alcanza al desplazamiento con una constante de 120 ms en táctil y 220 ms con ratón. Con movimiento reducido o poca altura no hay tramo fijo y se ve terminada; sin JS no aparece.

## Portada e historia

La portada es una página normal: titular, «Unirme» y el relieve. En celular el relieve va debajo del texto.

La historia («La encuesta») va después de los proyectos. La vista queda fija durante 200svh en táctil y 320svh con ratón en pantallas de 861 px o más, y el avance sale directamente del desplazamiento:

| Avance `s` | Qué ocurre |
|---|---|
| 1 a 1,5 | Aparecen los puntos sobre las curvas de nivel |
| 1,6 a 2,1 | Los puntos se reordenan: cada uno pasa a ser una encuesta simulada |
| 2,4 a 3,35 | De 100 a 400 y a 1600 personas; el margen se cierra |

- Los puntos usan la misma densidad y la misma proyección que el relieve.
- Las encuestas se simulan de verdad (sí o no con probabilidad 0,5). No presentarlas como datos del club.
- WebGL: 2400 puntos en escritorio y 1100 en celular. Los puntos se suben una vez y la tarjeta gráfica los mueve; el eje y el margen son HTML. Se prepara con la página en reposo. Sin WebGL quedan las dos partes de texto.
- Los datos pasan de la tinta a `#0A6C80` cuando se vuelven encuestas. No hay fondos de color fijos: se atribuye a ellos el color que Safari dejaba tras sus barras.
- El avance alcanza al desplazamiento con una constante de 100 ms en táctil y 220 ms con ratón. El desplazamiento del navegador no se toca.
- En celular los lienzos se limitan a 1,5 píxeles por punto. Lo que no se ve no se dibuja.
- Los botones 100, 400 y 1600 llevan a cada paso.
- Con movimiento reducido, o con poca altura, no hay tramo fijo.

## Tipografía

**Titulares y cifras grandes:** STIX Two Text (OFL) en 400, nunca en negrita. **Texto:** Geologica (OFL), 300 a 500. Respaldo de los titulares con serifa. **Etiquetas y botones de barra:** IBM Plex Mono (OFL) en 400, 12 px, mayúsculas, con 0,08 em de interletra.

En Inicio, el rótulo de sección va entre corchetes en color de acento: «[ Proyectos ]», «[ La encuesta ]», «[ El club ]». En Proyectos y El club el rótulo es el propio h2. El enlace que sigue a una sección es un botón de barra, de 26 rem como máximo.

| Estilo | Tamaño | Interlínea | Interletra |
|---|---|---|---|
| h1 | 44 a 104 px | 1 | −0,04 em |
| h2 | 30 a 46 px | 1,14 | −0,026 em |
| h3 | 24 px | 1,22 | −0,016 em |
| Entrada | 18 a 21 px | 1,5 | 0 |
| Cuerpo | 18 px | 1,6 | 0 |
| Apoyo | 16 px, mínimo | 1,5 | 0 |

Tamaños en `rem`, cifras tabulares, espacio duro entre número y unidad. Los titulares reparten sus líneas (`balance`) y el texto evita palabras sueltas al final (`pretty`).

## Espacio y profundidad

- Contenido de 1240 px; márgenes de 20 a 48 px. Entre secciones, 88 a 152 px. Corte a una columna en 860 px.
- Radio único de 3 px.
- Tres niveles: relieve (fondo), página y hoja. La hoja lleva una sombra amplia y suave y se solapa con el relieve.

## Componentes

- **Isla de navegación:** recogida muestra la página actual en una caja y «Unirme». Se abre al pasar el cursor sobre la página actual, al tocarla o al llegar con el teclado, y muestra Inicio, Proyectos y El club. Se cierra con Escape, tocando fuera o al salir. En lo alto de la página se abre sola y no hay nada que cerrar. Al bajar se oculta y al subir vuelve; no se oculta cerca del principio, abierta, con el foco ni con movimiento reducido. En Unirme, Privacidad y la 404 va siempre abierta, porque ninguna de las tres secciones es la actual. Sin JavaScript se ven todos los enlaces.
- **Encabezado de página:** título, entrada y una cifra contada del contenido (proyectos publicados, actividades). Si no hay dato, no hay cifra. Cierra con la curva. Unirme no lleva cifra: el contenido no guarda la duración de la reunión como dato.
- **Próxima reunión:** una línea bajo la portada. Pasada la fecha dice «fecha por confirmar».
- **Proyectos:** tarjetas iguales en `/proyectos/` e Inicio, pulsables enteras, y una ficha por proyecto: pregunta, datos, método, resultado, autores y figura. El gráfico sale de los datos (`lib/graficos.mjs`): histograma si las etiquetas son tramos, puntos si son conteos y piruleta en el resto. Con ratón la tarjeta se levanta.
- **Actividades en Inicio:** tarjetas con la frecuencia escrita y, si se entiende, las 16 semanas de un semestre en cuadros.
- **Pie:** banda oscura en tres columnas, con la firma «estadística» pequeña.
- **El club:** «Qué hacemos» y el directorio del equipo, en `/el-club/`.
- **Encuesta:** integrada en la escena de la portada. Normal con error típico √(0,25/n) y margen de 1,96 errores: 100, 400 y 1600 personas dan ±9,8, ±4,9 y ±2,5 puntos.
- **Equipo:** directorio de nombres con ficha; el docente va primero. En celular la ficha se abre bajo el nombre. Flechas arriba y abajo. Sin foto, un relieve propio.
- **Unirme:** respuestas a la izquierda y hoja de solicitud a la derecha. Formulario externo.
- **Cierre de la portada:** hoja de Unirme sobre el relieve.

## Movimiento

Curva única `cubic-bezier(.22,.8,.24,1)`; la isla usa un muelle (`linear()`).
| Momento | Qué ocurre |
|---|---|
| Titulares | El título de cada página sube entero, solo con CSS |
| Cifra con margen | La cifra no se mueve; el margen se cierra |
| Entre páginas | Fundido de 0,22 s; nunca en táctil |
| Portada | Aparecen las líneas y luego la luz; la luz sigue al cursor o, en táctil, al desplazamiento |
| Ficha | La imagen entra como cortina, 0,52 s, en el sentido de la lista |
| Secciones | El contenido sube 16 px en 0,6 s, una vez |
| Isla | Muelle de 0,7 s: la caja se desliza con el borde delantero antes que el trasero; al cambiar de página desde ella, la cápsula rebota |
| Botones | Se hunden al 96 % mientras se pulsan |

Límites: solo se mueven `transform`, `opacity` y, en transiciones breves, `clip-path`; la isla anima además el ancho de sus enlaces y su caja. Nada en bucle; nada dibuja en reposo. La luz son capas superpuestas que solo cambian de opacidad. Con movimiento reducido todo aparece en su estado final. La historia es la excepción: dibuja con WebGL mientras se desplaza. Sin librerías, `backdrop-filter` ni capas fijas a pantalla completa.

## Presupuesto por página

HTML ≤ 15 KB y JS ≤ 10 KB comprimidos, fuentes ≤ 40 KB, imágenes del relieve ≤ 70 KB en escritorio y ≤ 40 KB en celular.
