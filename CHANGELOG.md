# Historial de cambios

## 0.20.3

- Interfaz en ocho idiomas con preferencia persistente y árabe de derecha a izquierda. Algunos diagnósticos técnicos siguen en español.
- Traducción de avisos de importación y lectura de mapas; los nombres internos de los recursos no cambian.
- Editor experimental de apariciones en una copia TSV o JSON, sin conectarse a servidores. Consultá [la guía de apariciones](docs/MOBS.md).
- Instalador y ZIP para Windows; documentación disponible en los ocho idiomas.

## 0.20.2 · Tabla de modelos automática

- Bridge detecta Model.dat en Pack01 o en la carpeta Data del cliente, sin pedir el archivo aparte. Si falta o es incompatible, el editor y los mapas siguen disponibles.

## 0.20.1 · Inicio sin carpetas internas

- El editor abre sin cliente. Conectar mi cliente de DMO es opcional y solo pide la carpeta del juego o Data.
- Un cliente compatible habilita la lectura de modelos y terrenos desde los paquetes originales sin requerir los informes del laboratorio.
- Se mantienen las configuraciones avanzadas existentes y el Setup de Windows incluye la versión corregida.

## 0.20.0 · Recorrer y editar mapas

- Modo Recorrer con cámara orbital, controles WASD y Agumon como compañero cuando se dispone de los recursos locales.
- Vista previa automática de objetos, NPC, iconos, materiales y efectos compatibles; opción de ampliar la vista.
- Pinceles para pintar texturas de terreno y zonas de bloqueo, repetición de pisos, población de objetos sin superponerlos y atajos de edición.
- Lectura local de archivos HF/PF compatibles, capas de terreno, portales y animaciones, sin incluir datos del juego.
- Versión preliminar: no incluye mapas privados, partidas, paquetes, SDK ni adaptadores privados. No implica validación de exportaciones dentro de DMO.

## 0.19.0 · Escultura de terreno, NPC y portales

- Pinceles 3D para elevar, hundir, suavizar, nivelar y pintar el color base del terreno.
- Apertura de terrenos NIF v487 compatibles y su capa de color _BM.cst. Se pueden reutilizar el relieve y los elementos de otro proyecto.
- Selección de la llegada de un portal sobre el terreno y edición de los radios de acceso y llegada.
- Con datos locales, importación de objetos de Pack01 y ubicaciones de NPC y portales normales de Pack03. Avisos sobre dimensiones y registros incompatibles.
- En el laboratorio privado, generación y reapertura de terreno, verificación de colisiones y lectura de tablas parciales. El ZIP público guarda proyectos de Bridge y excluye los adaptadores de exportación nativa. La prueba jugable en el cliente y el servidor sigue pendiente.

## 0.18.0 · Mapas en 3D

- Colocación y arrastre en una escena 3D sincronizada con el plano 2D.
- Modelos NIF de objetos y NPC desde el catálogo local con búsqueda, altura, giro, escala y enfoque.
- Los planos siguen siendo proyectos de Bridge. La exportación de terreno jugable queda pendiente.

## 0.17.0 · Editor de planos

- Diseño de mapas 2D con colocación de objetos, obstáculos, NPC, portales y aparición.
- Comprobación de rutas por celdas, límites de destinos e IDs de referencia cuando están disponibles.
- Edición de coordenadas, deshacer, descarga y reapertura del proyecto JSON, e informe de diagnóstico.
- Los planos aún no generan los archivos de terreno, navegación y servidor que necesita el juego.

## 0.16.0 · Conversión de GLB estático a NIF

- Importación de posiciones de objetos de una o varias piezas exportados con la plantilla de Blender.
- Comprobaciones de origen, transformaciones, índices, UV, costuras y límites antes de crear una copia.
- Vista previa de Gamebryo sin guardar en el proyecto. Guardado separado con verificación de la huella del resultado.
- Se mantienen las normales, colisiones y texturas de origen. Personajes y acciones siguen usando sus flujos de laboratorio.

## 0.15.0 · Preparación de GLB para DMO

- Diagnóstico de geometría, texturas, UV, huesos y pesos tras abrir un GLB.
- Comparación con el catálogo de acciones de un Tamer o Digimon y con los nodos que entrega el lector nativo.
- Asignación manual de animaciones, informe de faltantes y copia GLB con correcciones opcionales de nombres y pesos.
- El paso directo de un GLB arbitrario a NIF/KF y la prueba en cliente siguen pendientes.

## 0.14.0 · Verificación de proyectos

- Apertura de carpetas de proyectos de personaje en el navegador, incluso sin el laboratorio.
- Verificación de tamaños y SHA-256 contra Proyecto.json, con alertas de archivos faltantes, cambiados o adicionales.
- Comparación de dos versiones del mismo actor, búsqueda, filtro de diferencias y exportación de resultados JSON.
- Pruebas con proyectos de Tamer y Digimon, alteraciones controladas y descarga en Chrome.

## 0.13.0 · Instalación y laboratorio configurable

- Instalación opcional por usuario en Windows con verificación de archivos y acceso en Inicio.
- Selector de carpeta local y diagnóstico de Pack01, índices, herramientas nativas y Blender desde DMO.
- Fuentes nativas y scripts de Blender incluidos en el ZIP. Compilación e indexación disponibles sin instalar npm.
- El visor puede abrirse aunque falte el laboratorio o el índice opcional de objetos esté dañado.

## 0.12.0 · Revisión de animaciones

- Avance por cuadro, posición numérica y frecuencias de revisión de 24, 25, 30 y 60 fps.
- Marcas A y B con repetición parcial y pausa al final del tramo.
- Captura PNG de la vista 3D sin paneles.
- Guardado y recuperación de revisiones en JSON con comprobación de escena, acción y límites.
- Pruebas de navegador para los controles, las descargas y el diseño en cinco anchos.

## 0.11.1 · Visor portátil para Windows x64

- El lanzador usa el Node.js incluido en el ZIP y abre Baliza sin consultar el catálogo local.
- El paquete incluye Three.js, Lucide y sus licencias. Se puede usar sin instalar npm.
- El proceso de empaquetado verifica el SHA-256 de Node.js, ejecuta pruebas con el runtime incluido y genera una suma de verificación para el ZIP.

## 0.11.0 · Primera versión en GitHub

Esta versión reúne el desarrollo local anterior en una sola entrega experimental.

- Visor GLB con escena Baliza, jerarquía, controles de animación e informes de diagnóstico.
- Catálogo v487 con objetos de mapa, tamers y Digimon, lectura de piel y texturas base.
- Taller de Blender para objetos y personajes compatibles, copias NIF y acciones KF.
- Proyectos de personaje con edición de varias transiciones y referencias KFM.
- Modo de demostración independiente, pruebas de HTTP y texturas, compilación del lanzador en Windows y documentación de investigación.

La compatibilidad dentro del cliente queda pendiente de validación.
