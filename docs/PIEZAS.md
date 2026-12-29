# Contrato entre piezas

Quién hace qué en `src/`. Diseño: `../DESIGN.md`.

## Común

- `src/styles/base.css`: tokens, tipografía y clases `ancho entrada tenue apoyo hoja boton enlace titular solo-lector t1 t2 t3`. Lo demás va en el `<style>` de cada componente. Ningún color literal.
- **Celular primero:** la regla base sirve de 320 a 430 px y se amplía con `min-width`. El corte a dos columnas es 861 px. Texto ≥ 16 px, zonas pulsables ≥ 44 px, sin desbordes a 320 px ni con texto al 200 %.
- `data-dim="noche"` invierte los colores de lo que contiene.
- Sin JS todo se lee y se usa. Con movimiento reducido, estado final. Solo se animan `transform` y `opacity`, y `clip-path` en transiciones breves. Nada dibuja en reposo.
- JS solo en `<script>` normales de Astro o módulos `.ts` de `src/lib`. Nunca `is:inline`, `style=""` con reglas ni atributos `on…`: los bloquea la política de seguridad. `style="--variable:…"` sí.
- Los límites por página son 15 KB de HTML y 10 KB de JS, con gzip.

## Interfaces

| Pieza | Uso |
|---|---|
| `Flecha.astro` | `<Flecha />`: SVG dentro de `.boton` o `.enlace` |
| `Relieve.astro` | `<Relieve variante="portada" \| "cierre" prioridad? />`: llena a su padre (posicionado y con alto); imágenes de `src/assets/relieve` |
| `Divisor.astro` | `<Divisor abajo? dim? />`: borde de curva normal dentro de una sección oscura (con `position:relative` y sin recorte) |
| `lib/luz.ts` | `luz(relieve: HTMLElement, zona?: HTMLElement): { pon(x: number): void }`; `x` de 0 a 1 mueve la luz de izquierda a derecha. Con ratón la sigue sola |
| `lib/entradas.ts` | Se importa y actúa: `data-titular` (líneas que suben) y `data-entra` (sube 18 px), una sola vez y solo si aún no estaban en pantalla |
| `Cabecera.astro` | `<Cabecera />`, la misma en la escena y en las páginas interiores |
| `Barra.astro` | `<Barra secciones={[{ id, texto }]} />`, solo en Inicio. Se activa al pasar `[data-escena]` |
| `Escena.astro` | `<Escena />`: raíz `[data-escena]`; incluye `Cabecera`, `Relieve` y el `h1` |
| `Proyectos.astro` | `<Proyectos proyectos nivel={2 \| 3} />`: la lista, con el primero destacado; el título de la sección lo pone la página |
| `Figura.astro` | `<Figura figura />`: gráfico de barras en SVG de un proyecto |
| `Reunion.astro` | `<Reunion />`, solo en Inicio: `#proxima`, una línea que pasa sola a «fecha por confirmar» |
| `Directorio.astro` | `<Directorio docentes directiva nivel={2 \| 3} />` |
| `Solicitud.astro` | `<Solicitud nivel={2 \| 3} />`: la hoja con lo que se pide |
| `Base.astro` | `<Base titulo descripcion sinIndice inicio>`; con `inicio` no pone la cabecera |

Secciones de Inicio, en orden: portada, `proxima` (Reunion), `proyectos` (los tres primeros; no sale sin proyectos), escena, `el-club` y `unirse` (Unirse al club).

Páginas: `/`, `/proyectos/`, `/proyectos/<id>/`, `/el-club/` (Actividades y Directorio), `/unirme/`, `/privacidad/` y 404.
