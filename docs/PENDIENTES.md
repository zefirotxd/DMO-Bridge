# Pendientes de DMO Bridge

[Inicio](../README.md) · [Guía](GUIA.md) · [Historial](../CHANGELOG.md)

Orden propuesto después de la versión 0.17. Las pruebas del visor, la comprobación con el SDK y la validación dentro del cliente cubren etapas diferentes.

## Prioridad alta

- [x] Comparar el GLB con las acciones y los nodos de referencia, señalar posibles faltantes y ofrecer normalización de pesos compatibles y renombrado en una copia.
- [x] Convertir posiciones de GLB estáticos con plantilla a copias NIF, con vista previa y comprobación del SDK.
- [ ] Conectar el GLB de personajes con la exportación NIF/KF. Exigir correspondencia de topología, esqueleto, transformaciones y acciones con una plantilla autorizada. Reabrir el resultado con el SDK y contrastarlo con Blender antes de permitir una prueba en cliente.

- [x] Verificar carpetas de personaje contra Proyecto.json y comparar dos versiones del mismo actor. Comprobado con los actores 31001 y 80001.
- [ ] Reabrir una copia guardada en el visor 3D. Comprobar que la geometría y las acciones salen de la carpeta elegida y que la vista no sustituye archivos ausentes por originales.
- [ ] Proteger el cambio de versión. Detectar proyectos de la instalación previa, ofrecer una copia a una carpeta nueva, verificar su integridad y conservar los originales. Recuperar la configuración solo con confirmación.
- [ ] Detectar índices obsoletos. Asociar objetos.json al cliente y las tablas que lo generaron. Si cambian, desactivar los filtros de candidatos hasta regenerarlo. Una interrupción debe conservar el último índice completo.
- [ ] Validar en un cliente de prueba autorizado. Registrar por separado carga, escala, texturas, reproducción de acciones, transiciones y colisiones para un objeto, un Tamer y un Digimon. Conservar evidencia y una forma de volver al estado original.

## Mapas

- [x] Crear y reabrir planos con obstáculos, objetos, aparición, NPC y portales. Validar alcance en grilla e IDs con tablas locales.
- [x] Generar terreno con alturas, color base, objetos, obstáculos y colisiones. Reabrirlo en el editor y el motor.
- [x] Importar ubicaciones de Pack03 y comprobar las tablas parciales de NPC y portales normales con los lectores nativos.
- [ ] Completar las capas de textura de detalle, los portales por diálogo de NPC y las condiciones de mazmorras.
- [ ] Generar y verificar la navegación y las colisiones independientes del modelo visible.
- [ ] Validar los registros de cliente y servidor, la entrada y salida por portal y la reconexión en un entorno de prueba. [Criterios de aceptación](MAPAS.md)

## Edición y compatibilidad

- [ ] Editar animaciones desde el visor. Empezar por una transformación de un hueso con clave, deshacer, rehacer y previsualización. Exportar una copia KF solo cuando el SDK confirme el resultado y la conservación de eventos.
- [ ] Mejorar el montaje de Tamers. Elegir piezas compatibles y comprobar huesos, superposiciones y deformación al cambiar de acción.
- [ ] Ampliar materiales. Priorizar transparencia, modos de mezcla, transformaciones UV y mapas secundarios con capturas comparativas.
- [ ] Ampliar KFM. Mantener en consulta los grupos y cadenas hasta poder comprobar referencias y transiciones completas.
- [ ] Ampliar la edición de mallas. Validar UV, pesos y cambios de topología por separado antes de habilitar escritura.

## Distribución

- [ ] Firmar el lanzador y verificar instalación, actualización y desinstalación en una máquina limpia.
- [ ] Antes de una distribución pública, revisar permisos de redistribución, dependencias, informes e historial. El SDK y los datos del cliente permanecen separados.
