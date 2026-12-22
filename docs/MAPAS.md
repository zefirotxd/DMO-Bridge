# Mapas en DMO Bridge

[Inicio](../README.md) · [Pendientes](PENDIENTES.md) · [Análisis de navegación v487](investigacion/Objetos-y-navegacion.md)

La versión 0.19 edita un mismo proyecto JSON en 2D y 3D. El visor independiente funciona sin cliente ni SDK. El formato de proyecto de Bridge no se puede instalar en DMO.

**Alcance del ZIP público.** Podés esculpir, pintar el color base, abrir un terreno NIF compatible con su CST, ubicar elementos y guardar el proyecto JSON. El catálogo y las tablas de Pack03 requieren datos locales. La generación de terreno nativo, la máscara EMR y la verificación de tablas en Gamebryo requieren adaptadores privados que se prueban por separado.

## Abrir un terreno existente

En **Mapas → Importar terreno**, buscá el nombre de un mapa local de Pack01 o elegí **Abrir NIF y color CST** para leer un archivo Gamebryo 20.3.0.9 compatible. El límite de archivo manual es 32 MiB. Pack01 se consulta en modo de solo lectura. La copia cambia el plano actual y se puede deshacer. Guardá el proyecto antes de cambiar de escena para conservarlo en disco.

La copia empieza con ID cero y sin aparición. Lee las dimensiones y las alturas de FieldExtra, redondeadas a unidades enteras. Si supera 128 celdas por eje, reduce la resolución de la grilla manteniendo los límites del terreno. El mensaje de importación indica el muestreo y los registros omitidos. El relieve de colisión puede diferir de la superficie visual.

Con **Incluir objetos 3D** se importan referencias a modelos, posición, giro y escala. El buscador de escena muestra hasta 150 coincidencias. Filtrá por nombre o número y pulsá **Seleccionar y enfocar**. Las coordenadas X e Y permiten ajustar posiciones dentro de una celda. El giro se aplica sobre la orientación importada. Los cambios se guardan en el JSON y las referencias requieren un catálogo local para mostrar la geometría.

El visor prioriza el objeto seleccionado y conserva hasta 12 modelos distintos a la vez. En escenas con más de 150 elementos usa marcadores agrupados y limita las instancias detalladas a 100 más la selección. Los marcadores no representan colisiones. El NIF puede incluir destinos y radios de portal. Las ubicaciones de NPC y la configuración vigente de los portales vienen de tablas separadas. La importación no reconstruye las capas CST de detalle ni las colisiones de cada objeto. No se escribe en Pack01. La exportación del suelo no es una copia jugable del mapa original.

Al crear una copia desde Pack01, elegí **Sin tablas de Pack03** o **NPC y portales del mapa** con el ID de origen. Varios mapas pueden compartir el mismo NIF. Si Pack03 indica otras dimensiones, se muestra un aviso y se conservan las dimensiones del terreno y las posiciones en unidades originales. La opción con tablas trae los NPC por ID y posición, actualiza los portales normales por ID de objeto y muestra cuántos registros se omitieron. Sin modelo se usa un marcador. Si el destino original era el propio mapa y querés que ahora apunte a la copia, marcá la nueva llegada después de asignar el ID.

La prueba local `node tests/map-ui.mjs --lab --large` comprueba el guardado de una escena grande y la edición de DATS. Agregar `--terrain` verifica también la recuperación de alturas después de exportar un NIF esculpido.

## Pintar el suelo

Al importar de Pack01 se intenta leer automáticamente el color base. Para abrir archivos sueltos, seleccioná el NIF y su compañero con sufijo _BM.cst en la misma ventana. Se admite hasta 32 MiB por archivo manual. Si abrís el NIF solo, el proyecto parte sin colores.

En **Esculpir en 3D**, elegí **Pintar color base**, seleccioná un color y ajustá radio e intensidad. Arrastrá sobre la superficie. La aplicación guarda un color RGB por celda en el JSON. La exportación nativa modifica únicamente el CST de la copia recién generada y verifica los colores antes de reabrir el terreno. No modifica Pack01.

Se toma una muestra por celda. Este proceso no conserva todos los píxeles de las capas originales de mayor resolución. El resultado visual también depende de la iluminación y las texturas de detalle que use el cliente.

## Edición en 3D

En **Mapas → Editar en 3D**, elegí una herramienta y hacé clic en el suelo. Usá Seleccionar y arrastrá con el botón izquierdo para mover. Girá la cámara con el botón derecho, usá la rueda para acercarte y el botón central para desplazar la cámara. Encuadrar vuelve al plano completo.

Para objetos y NPC buscá un nombre o ID en el panel derecho y elegí el modelo. Enfocar modelo acerca la cámara al recurso. Altura, giro y escala se guardan con el plano. El lector de Gamebryo obtiene geometría y texturas de tu Pack01. La escena admite hasta 12 rutas NIF distintas en memoria y reutiliza instancias. Cuando no hay modelo disponible, se muestra un marcador. Los NPC se representan en una pose estática y su ID de ubicación se configura por separado.

El terreno sigue siendo plano. La comprobación de rutas usa el rectángulo de la grilla al soltar el objeto. Girar y escalar el modelo visual no ajusta automáticamente esa zona. El JSON conserva referencias, sin incrustar recursos.

## Primer plano

1. Abrí **Mapas** y elegí el nombre y el ID de trabajo. Si el laboratorio tiene tablas de referencia, revisá que el ID no esté ocupado. Esto no reserva un ID en el servidor.
2. Definí filas y columnas, de 4 a 128 por eje, y el paso, de 1 a 10.000 unidades por celda. El origen está abajo a la izquierda. Los índices empiezan en cero. La posición central de una celda es (columna + 0,5, fila + 0,5) multiplicada por el paso.
3. Colocá la **Aparición** y agregá obstáculos. El ancho y el alto están en celdas y crecen hacia arriba y hacia la derecha. Para mover una entidad elegí **Seleccionar** y arrastrala. Podés editar sus coordenadas en el panel derecho o retroceder hasta 50 cambios.
4. Agregá un **NPC** y escribí su ID. Colocá un **Portal** y definí el ID del mapa de destino y las coordenadas de llegada en unidades de mundo. La ruta dibujada al seleccionar un punto corresponde al camino desde la aparición hasta ese punto en el mapa actual.
5. Con el laboratorio conectado, **Objeto** permite asociar una ruta NIF del catálogo a un rectángulo. **Bloquear paso** usa ese rectángulo como obstáculo provisional. La geometría visible y los polígonos reales de colisión se calculan por separado en v487.
6. Elegí **Guardar plano** para descargar un archivo .bridge.json. Usá **Abrir** para seguir editándolo. **Descargar diagnóstico** produce un informe distinto con avisos y coordenadas centrales. Guardá el proyecto antes de cerrar la app. No se escribe en el cliente.

El editor admite hasta 8192 elementos por plano. La importación de proyectos JSON acepta hasta 16 MB. El alcance usa una búsqueda por anchura con cuatro vecinos, sin diagonales. El jugador se representa como un punto. Se comprueba que haya una aparición, que los puntos no coincidan ni queden dentro de obstáculos y que los destinos locales estén dentro de los límites. Un recorrido 2D válido no garantiza que el cliente pueda cargar o recorrer el mapa.

## NPC y portales en el laboratorio v487

1. Agregá un **NPC** con un ID presente en las ubicaciones locales. Cada ID admite una única posición. El giro se edita en grados. El modelo elegido, la altura y la escala se conservan para la vista previa. La definición de juego se obtiene de la tabla global de NPC.
2. Agregá un **Portal**, elegí un modelo normal del catálogo y ajustá el radio de acceso. Para un viaje interno, pulsá **Marcar llegada en este mapa** y hacé clic sobre el terreno. El círculo violeta marca el acceso y el dorado la llegada. Para otro mapa, ingresá el ID de destino, X, Y y radio. Usá posiciones enteras en unidades del mundo.
3. Generá el terreno con la opción de solo suelo desmarcada. El editor revisa la ruta desde la aparición hasta cada NPC, portal y llegada local en el EMR generado con colisiones. Se verifica el centro de cada destino. El radio completo de llegada y la navegación en otros mapas requieren una prueba aparte.
4. Volvé a abrir **Mapa.bridge.json** para recuperar toda la escena, incluidos los NPC. El NIF por sí solo no contiene la tabla de ubicaciones.

El adaptador privado BridgeInteractions.exe incluye los fragmentos de integración en native/terrain-objects.inl al colocar los objetos y native/terrain-tables.inl antes de reabrir el NIF. El generador comprueba las transformaciones, radios y destinos guardados y usa el ID nativo de cada objeto para crear el vínculo. Los portales normales reciben el ID del mapa multiplicado por 1000 más su posición en la lista de portales, del 1 al 999. Los IDs pueden cambiar al quitar o reordenar portales. Los viajes por diálogo de NPC, actores especiales y reglas de mazmorra quedan fuera.

**No reemplaces las tablas globales del cliente.** La carpeta Tables-test contiene solo los registros del mapa de prueba. MapNpc.bin guarda las ubicaciones y MapPortal.bin agrupa los portales del mapa. El lector nativo abre las tablas en dos procesos aislados, uno de editor y otro en modo de carga del motor. Esto no registra el mapa en un servidor ni verifica el traslado de un jugador.

La prueba de lectura de todos los mapas locales se ejecuta con `node tests/map-sources.mjs`. La prueba integrada se ejecuta con `node tests/map-ui.mjs --lab --terrain --links`. Incluye la importación desde Pack03, la selección de una llegada en 3D, la generación nativa y la lectura del portal desde el NIF de salida.

## Referencias locales opcionales

En la carpeta Investigacion-DMO-v487 se consultan archivos TSV con cabecera, separados por tabulaciones. Los campos se leen según su posición. La distribución no incluye esas tablas.

- **pack03-mapas.tsv**. ID, nombre, ruta, música, ancho y alto. Se detectan IDs existentes y coordenadas de llegada fuera de los límites del mapa de destino.
- **pack03-npc.tsv** contiene el ID del NPC, mapa, X, Y y giro en radianes. Si falta este archivo, el diagnóstico puede consultar los IDs de **npc-en-mapas.tsv**.
- **pack03-portales.tsv** aporta los destinos, radios e ID del objeto. La copia con tablas requiere ambos archivos de Pack03 además de la lista de mapas.

En modo demo las tablas no se consultan. Los destinos de otros mapas solo se contrastan con los datos disponibles. No se comprueban obstáculos del mapa remoto, condiciones de acceso ni permisos del servidor.

## Requisitos para una prueba dentro de DMO

| Etapa | Evidencia necesaria |
| --- | --- |
| Terreno 3D | Alturas, escala, divisiones del terreno y materiales se reabren en una copia con Gamebryo. |
| Colocación | Posición, rotación, altura, escala, identificadores e instancias coinciden con el plano. |
| Navegación | XML, obstáculos, polígonos, centros y colisiones concuerdan con el terreno y el radio del personaje. |
| Integración | Las tablas de mapa, aparición, NPC y portales coinciden entre cliente y servidor de pruebas. |
| Prueba jugable | El personaje entra, recorre el mapa, interactúa, sale, vuelve y se reconecta sin quedar atrapado. |
| Recuperación | Se puede retirar la copia de prueba y recuperar el estado anterior. |

Estos requisitos siguen pendientes. No modifiques Pack01 o Pack03 con el JSON del editor.

## Punto experimental de reaparición

En el editor, colocá una aparición, asigná un ID nuevo y resolvé los avisos del plano. Ingresá un radio entero positivo en unidades del mundo y elegí **Descargar punto TSV**. El radio se indica para la descarga y no se guarda en el proyecto.

El archivo `BridgeResurrection.tsv` contiene una fila sin encabezado con cuatro enteros separados por tabulaciones (ID de mapa, X, Y y radio). Se toma el centro de la celda de aparición como propuesta de reaparición. El círculo completo debe quedar dentro del plano sin tocar obstáculos ni objetos marcados como sólidos. Sin tablas locales, el editor avisa que no pudo comprobar si el ID está ocupado.

Este formato corresponde al lector experimental local de MapTool. La distribución pública no incluye ese lector. El TSV no sustituye las tablas del juego ni genera terreno, colisión 3D o navegación. Antes de usar el punto hay que verificar el origen de coordenadas, la altura y el tránsito en el terreno final.

## Controles 3D para el laboratorio

Con Visual Studio 2022 y Gamebryo 2.3 locales, ejecutá native\test-gizmos.cmd desde la raíz del repositorio. El script crea una carpeta nueva bajo dist, compila el generador x86 y escribe doce NIF originales en ToolData. Los vuelve a abrir con NiStream, verifica la estructura de nodos y materiales y comprueba que una segunda ejecución se niegue a escribir en la carpeta existente.

Estos controles experimentales sirven para probar el arranque del editor nativo. La selección con el mouse, las dimensiones visuales y la manipulación de luces aún requieren pruebas interactivas. Los controles no forman parte del terreno ni se instalan en el cliente. El SDK y MapTool se mantienen fuera del repositorio.

## Terreno plano de laboratorio

La prueba local creó un terreno de 32 × 24 celdas de 1000 unidades con cuatro hojas y una luz direccional aplicada a personajes y objetos. El guardado de MapTool produjo un NIF y cinco CST. PathEngine generó el XML de navegación y el generador calculó el EMR de movimiento. Los ocho archivos comparten el nombre base Bridge con los sufijos correspondientes.

En procesos distintos, MapTool reabrió el terreno en modo de edición y en modo CT_FILELOAD. Ambos devolvieron 33 × 25 vértices, cuatro hojas y altura cero en (3500, 4500). La prueba usó una adaptación local de MapTool y no ejecutó el cliente ni el servidor.

### Repetir la prueba de navegación en Windows

Con Visual Studio 2022, la cabecera local de PathEngine y una DLL x86 compatible de confianza, ejecutá desde la raíz del proyecto lo siguiente.

~~~bat
native\test-ground.cmd "C:\ruta\local\PathEngine.dll"
~~~

El script compila en una carpeta nueva de dist, genera Bridge.xml y Bridge.emr y comprueba el rechazo de dimensiones inválidas y de sobrescrituras. El ejecutable recibe ancho y alto en unidades del mundo, ruta XML y ruta EMR opcional. Reabre la malla XML en memoria y busca una ruta diagonal con un agente cuadrado de 120 unidades de lado. Para el EMR comprueba las cuatro esquinas de cada celda de 100 unidades y bloquea el borde exterior. La prueba limita el EMR a cuatro millones de celdas.

Solo sirve para un rectángulo plano vacío. No incluye objetos, desniveles ni obstáculos del proyecto. La prueba de navegación no genera el NIF ni los CST. La versión pública no incluye MapTool, el SDK, la DLL o tablas del juego.

## Crear terreno nativo desde DMO Bridge

En Mapas, elegí un ID libre, indicá un nombre y usá dimensiones pares con paso múltiplo de 100. Colocá una sola aparición y escribí el radio. Para una primera prueba sirven 32 × 24 celdas, paso 1000, aparición en columna 3 y fila 4 y radio 250. Pulsá **Crear terreno nativo**. La aplicación informa la ruta de una carpeta nueva en `dist/mapas`. Conservá una copia fuera de dist antes de limpiar las compilaciones.

El generador admite terreno plano o esculpido con una aparición, objetos compatibles de Pack01, obstáculos rectangulares, NPC y portales normales. Al marcar **Exportar solo el suelo y la aparición**, la navegación ignora los demás elementos y se guarda una copia completa de la escena en el JSON. El JSON conserva el proyecto y el TSV propone un punto de reaparición. No se registra el mapa en el servidor. La prueba de carga proporciona el ID explícitamente al cargador de MapTool y no comprueba el registro de ese ID en el juego.

El botón requiere Windows, referencias locales de mapas y una adaptación privada de MapTool. En `dist/maptool-sln` se necesitan BridgeTerrain.exe, ground.exe con soporte EMR, PathEngine.dll, ToolData y Data/Shaders. El ejecutable interactivo de MapTool no sustituye a BridgeTerrain.exe. El ZIP público no incluye el motor privado y mantiene el botón desactivado sin él.

Cada ejecución usa una carpeta temporal propia. BridgeTerrain lee terrain.in (columnas, filas, paso e ID), genera TerrainTest/Bridge.nif y cinco CST con subdivisión de nivel 1 y luz direccional. Cuando el NIF ya existe, lo abre en modo editor o en modo de carga del motor con BRIDGE_RUNTIME=1. Cada proceso comprueba dimensiones, nivel e ID y registra el resultado en terrain.log. El servidor comprueba los archivos y la celda EMR de aparición antes de entregar el resultado. Para repetir la prueba completa con el laboratorio configurado, ejecutá `node tests/map-ui.mjs --lab --terrain`.

## Objetos y obstáculos en el terreno nativo

En el laboratorio local, colocá un objeto con un NIF del catálogo. Ajustá posición, giro, altura y escala. Al exportar, el adaptador local BridgeObjects.exe registra las instancias, calcula sus límites y transforma los contornos CSP disponibles. Los modelos y CSP se leen de Pack01 en una carpeta temporal, con un límite de 384 MiB. En la carpeta final quedan las referencias a los modelos, no una copia de los recursos. Para visualizar las instancias en otro entorno se necesita el mismo catálogo y las rutas de recursos correspondientes.

Los objetos usan la colisión de su modelo aunque la casilla esté desactivada. **Exigir colisión y bloquear en la grilla** además reserva la huella en la simulación 2D y detiene la exportación si el NIF no guarda un contorno. Para marcar una zona prohibida independiente de un modelo, usá **Obstáculo**. Estos rectángulos se guardan como zonas de navegación invisibles, no como paredes visibles. Al volver a importar se recuperan los rectángulos alineados con la grilla. Otros polígonos pueden quedar fuera.

El editor verifica que las instancias y transformaciones sobrevivan al guardado. Compara los obstáculos con los registros PathExtra y controla la aparición contra el EMR resultante. Tras exportar, **Ver bloqueos EMR en rojo** muestra las celdas bloqueadas en 2D y 3D. La vista se invalida al modificar el plano. El EMR indica colisión local, no asegura que exista una ruta completa entre dos puntos.

El adaptador usa el fragmento de integración local en native/terrain-objects.inl tras crear el terreno y aplicar el relieve, antes de guardarlo. Requiere el entorno privado de MapTool. Los binarios, SDK, mapas y recursos de juego quedan fuera del repositorio. Para la prueba integrada ejecutá `node tests/map-ui.mjs --lab --terrain`.

## Esculpir y reutilizar planos

En **Esculpir en 3D**, elegí Elevar, Hundir, Suavizar o Nivelar hacia altura. Arrastrá con el botón izquierdo. El radio se mide en celdas y la fuerza limita el cambio de altura por muestra. Una pasada se deshace con un clic. Elegí Seleccionar para volver a mover elementos. Al reducir las dimensiones se recorta el relieve desde los bordes superior y derecho. Al ampliar, los nuevos vértices empiezan en cero.

**Guardar plano** conserva las alturas por vértice en el JSON. Las versiones anteriores pueden ignorar ese campo. **Traer relieve** reemplaza las alturas desde otro JSON con las mismas dimensiones y paso. **Traer elementos** agrega los elementos excepto la aparición, renumera identificadores y adapta los portales internos al nuevo ID. Requiere el mismo paso y posiciones que quepan en el destino. Revisá los avisos de superposición después de importar. **Duplicar elemento** copia las propiedades de la selección.

La exportación de relieve local requiere BridgeRelief.exe y GroundRelief.exe. El primero escribe las alturas en las cuatro hojas y verifica los vértices al abrir. El segundo usa una malla de navegación triangulada y calcula el EMR. Se rechazan saltos entre vértices vecinos mayores al paso como límite preventivo de esta herramienta. El diagnóstico 2D no verifica pendientes ni garantiza tránsito en el cliente. Faltan la pintura de texturas de detalle y la integración de las tablas globales con el servidor.

## Copia experimental de un mapa original

1. En **Mapas**, abrí un terreno del paquete con **Incluir objetos 3D** activado.
2. Seleccioná un objeto decorativo existente, tocá **Duplicar elemento** y mové la copia. El primer guardado no admite otros cambios simultáneos ni objetos con colisión de navegación, portales o scripts.
3. Tocá **Descargar copia NIF**. Se descarga un archivo aparte. No cambia Pack01, el archivo de navegación EMR, ni las tablas de NPC o portales. Conservá **Guardar plano** para el resto de las ediciones.

La copia todavía no se instala ni se comprueba dentro del cliente de DMO. El editor no ofrece sobrescribir el original.
