# Cómo contribuir

Creá una rama por cambio. Describí el caso que falla, el comportamiento esperado y los pasos para reproducirlo. Incluí una prueba cuando cambies la lectura o la escritura de un formato.

1. Ejecutá `npm ci` y `npm test`. La prueba independiente verifica texturas, recursos HTTP, restricciones de acceso y la estructura del GLB animado.
2. Para cambios en C++, recompilá con `npm run build:native`. Si disponés del [laboratorio](docs/INSTALACION.md), ejecutá `npm run test:lab` y registrá los resultados por separado.
3. Revisá `git diff --cached --check` y `git diff --cached --stat`. Excluí archivos generados, rutas personales y recursos propietarios.
4. Abrí una solicitud de cambios con los resultados y las limitaciones pendientes.

Para probar el visor en Chrome ejecutá `npm run test:review`. Para verificar un paquete ya extraído, pasá su carpeta como argumento mediante `npm run test:review -- "ruta a la carpeta"`. La prueba usa Baliza y deja capturas de la línea de tiempo en `dist`.

La verificación automática usa Windows y Node.js 26. Comprueba sintaxis, pruebas independientes y compilación del lanzador. La validación con Gamebryo y Blender requiere el entorno local.
