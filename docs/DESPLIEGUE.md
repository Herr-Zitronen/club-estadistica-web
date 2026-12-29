# Poner la web en línea

> **La publicación oficial de esta guía no se ha probado con cuentas reales.** Los pasos marcados **[sin probar]** salen de la documentación oficial, consultada el 24-12-2026. Los nombres de los botones pueden variar. Lo que sí se comprobó en la laptop se indica como tal.

## Vista previa en línea

https://club-estadistica-avance.pages.dev

- Proyecto de Cloudflare **Pages** `club-estadistica-avance`, con el contenido de `muestra/contenido`: todo rotulado como ejemplo, sin datos de personas. Con `noindex`; la abre quien tenga el enlace.
- **Se actualiza sola:** cada push a `main` pasa las pruebas en GitHub Actions y, si salen bien, el trabajo `desplegar` de `.github/workflows/ci.yml` sube la web. Lighthouse informa, pero no bloquea.
- **Rediseño en revisión:** cada push a la rama `claude/rediseno-base` con su PR abierto sube, tras las mismas pruebas, a https://rediseno.club-estadistica-avance.pages.dev. No toca el enlace principal. Al aprobarse el rediseño, quitar esta condición de `ci.yml`.
- Necesita dos secretos en el repositorio: `CLOUDFLARE_API_TOKEN` (permiso *Cloudflare Pages: Edit*) y `CLOUDFLARE_ACCOUNT_ID`. Se guardan con `gh secret set NOMBRE`, que pide el valor sin mostrarlo.

La versión oficial seguirá los pasos de abajo, con una cuenta del club. Las secciones 2 a 5 siguen sin probar.

## Antes de empezar

- Un correo del club que se herede, y no uno personal. Todas las cuentas se crean con él.
- Verificación en dos pasos y dos personas con acceso a cada cuenta. El docente guarda los códigos de recuperación.
- **El repositorio es público: no subir ningún nombre ni foto sin el permiso previo de la persona.** `consentimiento: false` impide publicar la web, pero el dato queda a la vista en el repositorio y en su historial, y Pages CMS guarda directamente en `main`. Antes de cargar datos reales, decidir si pasa a privado.

## Cómo decide la web si se publica

| Variable | Valor | Efecto |
|---|---|---|
| `PUBLICAR` | `1` | Exige el contenido completo: sin marcadores `[ ]` y con todos los permisos. Si falta algo, la construcción se detiene y sigue en línea la versión anterior |
| `PUBLICAR` | sin definir | Borrador: se construye con marcadores y pide a los buscadores que no lo indexen |
| `SITE_URL` | `https://…` | Dirección pública. Obligatoria con `PUBLICAR=1` |
| `CONTENIDO` | `prueba` | Datos inventados, para la CI y para diseñar. En Cloudflare detiene la construcción a propósito |
| `CONTENIDO` | `muestra` | Datos rotulados como ejemplo, para la vista previa. No admite `PUBLICAR=1` |

Comprobado en la laptop: con el contenido actual, `PUBLICAR=1` se detiene y enumera lo que falta; con el contenido de prueba, termina bien.

Para ver en local páginas completas, en PowerShell:

```powershell
$env:CONTENIDO = 'prueba'; npm run dev
```

La política de seguridad no actúa con `npm run dev`. Para verla hay que construir y usar `npm run preview`.

## 1. GitHub

El código ya está en GitHub, en una cuenta personal. Para la versión oficial:

1. Crear una organización del club y transferirle el repositorio **[sin probar]**.
2. Volver a guardar los secretos si la transferencia no los conserva.
3. Los cambios de código entran por PR, con la CI en verde.

## 2. Cloudflare Pages [sin probar]

1. En Workers & Pages, crear un proyecto de **Pages** conectado al repositorio. No uno de Workers: exige que el dominio esté en Cloudflare, y el de la institución no lo estará.
2. Configurarlo así:

   | Campo | Valor |
   |---|---|
   | Rama de producción | `main` |
   | Comando de construcción | `npm run check && npm run build` |
   | Carpeta de salida | `dist` |

   La versión de Node sale de `.node-version`. Si Cloudflare no la ofrece, usar otra 22 igual o posterior a la 22.23.4, que es la mínima de Astro.
3. En las variables, **solo en Production**: `PUBLICAR` = `1` y `SITE_URL` = `https://<proyecto>.pages.dev`.
4. En Preview no definir `PUBLICAR`. Las vistas previas mostrarán borradores.
5. Proteger las vistas previas con Cloudflare Access. `noindex` solo se lo pide a los buscadores: cualquiera con el enlace vería a personas que aún no han dado su permiso.
6. Activar un aviso por correo cuando falle una construcción. Sin él, quien edita no sabrá que su cambio no salió.

Los pesos no están en el comando de construcción a propósito: un proyecto más podría pasar el límite, y quien edita no sabría arreglarlo. Los vigila la CI.

Después del primer despliegue, comprobar:

- [ ] Una dirección inventada devuelve el código 404 y muestra la página propia.
- [ ] Las cabeceras de `public/_headers` llegan, y las de `/_astro/` incluyen la caché de un año.
- [ ] La consola del navegador no muestra bloqueos de la política de seguridad.

Si Cloudflare añade un script propio, como su analítica, la política lo bloqueará. Habría que autorizarlo en `astro.config.mjs`.

## 3. Pages CMS [sin probar]

1. Entrar en app.pagescms.org con la cuenta de GitHub del club y dar acceso solo a este repositorio.
2. Abrir el proyecto. La configuración está en `.pages.yml`.
3. En Collaborators, invitar por correo a quienes editarán. No necesitan cuenta de GitHub.
4. Hacer una prueba completa antes de entregarlo:
   - [ ] Editar la próxima reunión, dejar campos vacíos, guardar y confirmar que la web se construye.
   - [ ] Subir una foto desde un celular y confirmar que se ve.
   - [ ] Revisar en GitHub que el cambio no borró otros campos.

Quien edita puede cambiar todo el contenido: el plan gratuito no separa permisos. Si `main` exige revisiones o la CI en verde, el editor no podrá guardar directamente.

## 4. Subdominio de la institución [sin probar]

El orden importa: si el registro se crea antes que el dominio en Pages, la web da un error 522.

1. Con un despliegue de producción ya hecho, en el proyecto: Custom domains → Set up a custom domain, y escribir el subdominio.
2. Pedir a la institución un registro **CNAME** del subdominio hacia `<proyecto>.pages.dev`. Si su dominio tiene registros CAA, deben permitir las autoridades que indica Cloudflare: `letsencrypt.org`, `pki.goog` y `ssl.com`.
3. Cuando esté activo, cambiar `SITE_URL` a la dirección nueva y volver a construir. Con eso se actualizan las direcciones canónicas y el mapa del sitio.
4. Cambiar también la dirección en «Datos del club», que es informativa.
5. Redirigir la dirección `pages.dev` a la nueva con Bulk Redirects.

## 5. Reconstrucción semanal (opcional, apagada)

La web oculta sola la reunión pasada en el navegador. Reconstruirla solo pone al día a los buscadores y a quien navega sin JavaScript. Para encenderla **[sin probar]**:

1. En Cloudflare Pages, crear un deploy hook de la rama `main`.
2. En GitHub, guardar su dirección como el secreto `CLOUDFLARE_DEPLOY_HOOK`. Es una llave: no se comparte.
3. Crear la variable `RECONSTRUIR` con el valor `si`.

## Relevo de directiva

- [ ] Cambiar la contraseña del correo del club y revisar sus métodos de recuperación.
- [ ] GitHub: añadir a dos responsables nuevos a la organización **antes** de quitar a los anteriores.
- [ ] Cloudflare: lo mismo con los miembros de la cuenta.
- [ ] Pages CMS: invitar a los nuevos y quitar a quienes salen.
- [ ] Formulario: confirmar quién es dueño y quién lee las respuestas; borrar las que ya no hagan falta según el aviso de privacidad.
- [ ] Renovar los códigos de recuperación y entregarlos al docente.
- [ ] Si se usa la reconstrucción semanal, crear un deploy hook nuevo y borrar el anterior.
- [ ] Comprobar el acceso con un cambio pequeño en el editor.

## Si algo sale mal

- **La construcción falla:** el registro de Cloudflare enumera cada dato con su ubicación, como `proyectos › 2.º › resultado`. La versión anterior sigue en línea.
- **Salió algo incorrecto:** en Deployments, volver a la última versión buena **[sin probar]** y después corregir el contenido. Si no, el siguiente cambio lo publicará otra vez.
- **Hay que irse de Cloudflare:** `dist/` funciona en cualquier alojamiento de archivos. Solo habría que trasladar las cabeceras de `public/_headers`.
