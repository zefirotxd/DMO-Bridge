# Guía de uso de DMO Bridge 0.17

[Inicio](../README.md) · [Instalación](INSTALACION.md) · [Arquitectura](ARQUITECTURA.md)

[Editor de mapas y comprobación de rutas](MAPAS.md)

## Primer recorrido

1. En la escena Baliza, pulsá espacio para reproducir la levitación. Seleccioná una pieza directamente en el visor o desplegá su grupo. El ojo oculta la rama. Un doble clic en la jerarquía la encuadra.
2. Para abrir tu modelo, exportalo desde Blender con Archivo → Exportar → glTF 2.0 → glTF binario (.glb). Incluí los materiales y animaciones. Usá Importar GLB o arrastralo sobre la ventana. Se acepta un GLB con sus recursos integrados de hasta 150 MB. No se admite abrir directamente .blend en esta versión. Para generar el archivo editable, seguí la [guía de instalación](INSTALACION.md).
3. En DMO buscá un modelo por nombre, ruta o ID. Probá 31001 para Agumon, 80001 para Masaru, 31028 para Drimogemon o D_public_037(Truck) para el camión de Odaiba. Seleccioná una acción en el menú inferior. Volvé a Escena para inspeccionar la geometría cargada. Los objetos de mapa se agrupan por ruta y muestran un ID de instancia representativo.
4. El botón de imagen junto al alambre alterna entre texturas y geometría gris. En el Inspector, Mapas base muestra la cobertura por superficie y el origen de las imágenes. El JSON mantiene esta información incluso con las texturas ocultas.
5. El panel Diagnóstico enumera las comprobaciones iniciales. Informe descarga un JSON de la escena actual. No certifica el comportamiento del juego.

Usá clic izquierdo y arrastre para orbitar, rueda para acercar y botón derecho para desplazar. F encuadra la selección, W alterna el alambre, G alterna la cuadrícula, / abre la búsqueda y Escape sale de la vista ampliada.

## Preparar un GLB para DMO

1. En Blender exportá glTF binario con mallas, armadura, materiales, imágenes integradas y las acciones que quieras revisar. Abrí el archivo con **Importar GLB**. El diagnóstico se abre automáticamente.
2. En **Preparar para DMO** revisá normales, escala, UV de los mapas, materiales sin color base, grupos de vértices, índices de huesos y suma de pesos. Una superficie de color plano puede ser intencional. Revisá los avisos antes de tocarla.
3. Con el catálogo v487 elegí el Tamer o Digimon de destino. Con el lector nativo se comparan nombres de nodos y padres directos. La jerarquía de referencia incluye nodos auxiliares. Esta comparación no certifica la pose de reposo, las matrices de enlace ni la deformación.
4. En **Acciones del destino**, cada fila muestra el ID y el KF de referencia. El visor sugiere coincidencias por ID numérico aislado o por nombre de archivo sin extensión. Si una animación tiene otro nombre, elegila en la fila correspondiente. Comprobá el movimiento en el visor. Una fila sin asignar puede ser una acción ausente o una diferencia de nombres. El catálogo describe ese actor concreto, no una lista universal de animaciones obligatorias.
5. Marcá las correcciones que aceptás y descargá una copia. La normalización automática requiere pesos flotantes comprobables, cuatro componentes, índices válidos, valores no negativos y suma positiva. Conserva las proporciones. Los vértices sin peso necesitan asignación manual. Renombrar cambia el nombre de la animación al ID y conserva sus curvas. No se inventan animaciones ni se reconstruyen texturas o huesos.
6. Importá la copia, elegí el mismo actor y comprobá los resultados. Guardá **Informe JSON** para conservar IDs, nombres KF, asignaciones, nodos sin coincidencia y controles pendientes.

**Paso a Gamebryo.** El GLB revisado sigue siendo un GLB. Para producir copias compatibles hoy hay que trabajar desde los proyectos de Blender generados por el laboratorio y seguir los flujos NIF, KF y KFM de esta guía. Abrir una copia con el SDK es una comprobación separada de su prueba en el cliente. La aplicación no instala ni modifica Pack01.

## Convertir un GLB estático a NIF

1. Con el laboratorio configurado, buscá un objeto de mapa en **DMO → Candidatos a edición**. También podés buscarlo por nombre si todavía no generaste el índice. Creá su proyecto .blend y abrilo en Blender.
2. Mové solo vértices en modo Edición. Conservá el objeto, las piezas, las caras, las UV y las propiedades `nif_source` y `nif_part`. Las plantillas nuevas también llevan `nif_path` para sugerir el objeto original.
3. En Blender 3.6 elegí **Archivo → Exportar → glTF 2.0**, formato **GLB**. En Incluir activá **Propiedades personalizadas** (Custom Properties). Conservá **+Y arriba** y las UV. Desactivá animaciones y compresión. Exportá la escena completa sin agregar luces, cámaras ni otros objetos.
4. Importá el GLB en Bridge. En **Objeto estático → NIF**, comprobá la plantilla sugerida o elegí el original. Al pulsar **Verificar y previsualizar NIF** se envía el GLB al servicio local de este equipo. El SDK genera y vuelve a leer una copia temporal. El panel muestra cuántos vértices cambiaron.
5. Revisá el resultado. **Volver al GLB** descarta la vista temporal. **Guardar copia NIF** repite las comprobaciones, compara la huella del resultado con la de la vista previa y guarda un archivo nuevo en la carpeta de trabajo. El informe JSON registra las huellas de entrada y salida.

El conversor admite piezas con una superficie de triángulos indexados y coordenadas de coma flotante. Reconstruye la correspondencia por las esquinas de cada cara y permite vértices separados por costuras si conservan posiciones y UV coherentes. Si Blender reordena caras o descarta vértices, usá la exportación directa desde el .blend. El SDK controla además el desplazamiento, la esfera envolvente y la orientación.

Solo se transfieren posiciones. Los materiales, mapas, normales y colisiones permanecen como estaban en la plantilla. Esta vía no crea personajes ni animaciones, no instala archivos en Pack01 y no acredita la prueba dentro del juego.

## Revisión de animaciones

1. Elegí una acción y fijá la frecuencia de revisión en 24, 25, 30 o 60 fps. La cuenta empieza en cero. Cambiar los fps modifica el paso del visor y conserva el tiempo de la animación. Los cuadros intermedios pueden estar interpolados.
2. Con la reproducción en pausa, usá las flechas izquierda y derecha o escribí un cuadro y pulsá Enter. El último paso puede ser más corto cuando la duración no coincide con un cuadro entero.
3. Marcá el inicio **A** con **I** y el final **B** con **O**. El tramo aparece resaltado en la regla. Espacio reproduce la selección y el botón de repetición decide si vuelve a A o se detiene en B. Podés arrastrar el cursor fuera del tramo para redefinirlo. El botón de restablecer borra ambos límites. Cambiar de acción también los reinicia.
4. Pulsá **P** o la cámara para pausar y descargar un PNG del lienzo 3D con fondo transparente. Incluye la cuadrícula, los huesos y el recuadro de selección cuando están visibles. Ocultalos antes de capturar si querés una imagen limpia.
5. Usá **Informe** para guardar la revisión. Volvé a abrir la misma escena y acción y elegí **Diagnóstico → Abrir informe JSON**. La escena debe coincidir byte por byte con el GLB o la previsualización nativa original. Se restauran posición, límites, fps, velocidad y repetición en pausa. La cámara y la selección de mallas quedan como están. Los informes antiguos sin revisión y los archivos de más de 16 MB no se pueden restaurar.

Los atajos de letras y flechas se usan fuera de campos de texto y selectores. La revisión no escribe cambios en las animaciones originales.

## Verificar y comparar proyectos

1. Abrí **Proyectos → Abrir carpeta** y seleccioná una carpeta individual `Proyecto-…` con su `Proyecto.json`. El navegador pide permiso para leer la carpeta. Los archivos se procesan localmente, sin enviarlos al servidor.
2. Revisá las filas. **Coincide** indica igualdad de tamaño y SHA-256 con el manifiesto. Los archivos extra se enumeran sin leer su contenido. Si falla la lectura o el tamaño difiere, no se calcula el hash. Las texturas pendientes declaradas en el manifiesto se muestran por separado.
3. Usá **Comparar con otra** para elegir una segunda carpeta del mismo actor. Cambiá entre A, B y la comparación para distinguir una modificación entre versiones de una discrepancia con un manifiesto. Una fila **Sin verificar** carece de una huella calculada en al menos un lado necesario.
4. Filtrá por nombre o elegí **Solo diferencias**. **Exportar JSON** guarda todas las filas, incluidas las ocultas, con nombres y huellas completas. Guardá el informe fuera del proyecto para que no figure como archivo extra. Volvé a seleccionar la carpeta si cambió en disco.

Límites por proyecto de esta versión: carpeta plana, 4096 archivos contando el manifiesto, manifiesto de hasta 2 MB, 128 MB por recurso declarado y 1 GB declarado en total. El manifiesto debe declarar NIF, KF y exactamente un KFM. La revisión comprueba coherencia con el manifiesto local. Si alguien reemplaza tanto los archivos como el manifiesto, la revisión no demuestra autenticidad. Tampoco carga el proyecto en el SDK ni valida su comportamiento en el cliente.

## Crear un proyecto de personaje y editar varias transiciones

1. En DMO abrí un Tamer o Digimon. En el Inspector pulsá Editar transición KFM. Elegí Origen y Destino, y ajustá la duración de esa dirección entre 0 y 10 segundos. Ese intervalo es un límite del editor.
2. Intercambiar los KF de ambas acciones permuta las referencias a archivo e índice de las dos acciones. Los ID permanecen en sus lugares y los archivos KF no se modifican. El intercambio afecta a cualquier uso de esos dos ID. Una misma acción no puede participar en dos intercambios a la vez.
3. Pulsá Añadir o actualizar par antes de elegir otro origen o destino. Seleccioná un par de la lista con los desplegables para recuperar sus valores y usá la cruz para quitarlo. El par actual se incluye una vez aunque ya esté en la lista. El máximo es 32 pares. El borrador se pierde al volver al original, cambiar de modelo o cerrar la aplicación.
4. Probar transición verifica cada par con Gamebryo y muestra el par actual. El cambio se solicita a partir de medio segundo. El SDK debe confirmar la acción de origen y llegar al destino. Guardar copia KFM crea el archivo y su informe en una carpeta KFM del actor. Cada prueba parte del original de Pack01 y aplica la lista de la sesión.
5. Crear proyecto prepara una carpeta Proyecto dentro de proyectos/Actor-ID. Incluye la copia KFM con todos los cambios, los NIF base y de vestuario, los KF referenciados y las texturas base externas DDS o TGA que el lector localiza. Las texturas incrustadas se conservan en los NIF. La opción Incluir las últimas copias NIF y KF utiliza la última exportación de geometría del actor y la última por acción de las exportaciones KF, cuando existen. Se contrastan los archivos con las huellas originales y de salida de los informes. Si falla una comprobación se cancela el proyecto. Sin esa opción se usan los NIF y KF originales.
6. Revisá Proyecto.json. El manifiesto indica el origen, tamaño y huella SHA-256 de cada archivo, los cambios KFM, las acciones cargadas y los mapas base pendientes. El SDK abre el modelo desde la carpeta sin usar Pack01, comprueba que se resuelvan las secuencias y reproduce el par actual. La app usa Pack01 para localizar las imágenes externas. Las demás transiciones de la lista se comprueban sobre los NIF y KF originales antes de armar el proyecto. El ensayo no cubre efectos, sonidos, texturas secundarias, dependencias fuera de la carpeta del actor ni la ejecución en el cliente.

En pruebas con dos transiciones se cargaron 20 acciones de Agumon desde 23 archivos y 48 de Masaru desde 55 archivos, sin contar el manifiesto. También se verificó la incorporación de copias NIF y KF con informe y el rechazo de un archivo alterado después de la exportación.

Las cadenas, los pares de mezcla y los KFM con grupos quedan en consulta. No se agregan ni eliminan acciones. Si una transición usa una duración heredada, cambiarla crea una duración explícita para ese par. El SDK puede reordenar los registros al guardar. Por eso se comparan los parámetros del modelo, los valores predeterminados, cada ID, su KF e índice y las transiciones ordenadas por origen y destino. Sin edición se copia el archivo original byte por byte.

En Agumon y Masaru se comprobaron las tablas de 20 y 48 acciones, con 380 y 2.256 transiciones respectivamente. Se ensayó 901101 a 901102 con duración original, con 0,42 segundos y con intercambio de KF. No se reprodujeron todas las combinaciones ni se instaló una copia en el juego.

## Guardar una acción editada como copia KF

1. En DMO seleccioná un actor y una acción. En el Inspector pulsá Importar KF a Blender y luego Abrir acción en Blender. Si ya existe el proyecto de esa acción, la aplicación lo conserva.
2. Editá las curvas de la acción activa en Blender. Podés ajustar la posición, la rotación en cuaterniones y la escala uniforme positiva de huesos con pista propia. Conservá el esqueleto, la duración, la lista de canales y el intervalo de fotogramas. Guardá el archivo con Ctrl + S.
3. Volvé a la misma acción y pulsá Generar copia KF. El visor carga la copia con el modelo y el KFM originales. Usá espacio para revisar la reproducción y Ver original para regresar al catálogo.
4. Dentro de la carpeta del actor se crea una subcarpeta KF con el ID y la fecha. Allí se guardan el archivo con su nombre original e Informe.json con las pistas modificadas, duración, fotogramas, error máximo y huellas SHA-256. El informe del visor también incluye la ruta de salida.

La exportación es experimental. Se toma la acción activa guardada en disco y se evalúa sobre el esqueleto reconstruido a partir de los datos originales. La copia no incluye cambios de geometría del proyecto NIF. No se exportan cambios de duración, fotogramas por segundo, eventos, restricciones, capas NLA, controladores ni animaciones de objetos. Se requiere una única secuencia KF de frecuencia 1 y una pista de transformación inequívoca con nombre ASCII por cada hueso editado. No se admite modificar Scene Root. Se rechazan los cambios incompatibles detectados y se conserva Pack01 en modo de lectura.

El comparador usa los fotogramas enteros importados, hasta 121. Las ediciones que solo afectan valores entre esas muestras pueden perderse. Si no se detectan cambios, se copia el KF original byte por byte. Las pistas editadas se reconstruyen con claves lineales, también cuando la pista original estaba comprimida. Para cerrar el intervalo se repite la primera muestra en ciclos y la última en las demás acciones. Se verifican la secuencia, los destinos, el ciclo, la duración y las marcas de texto. La app recarga la acción con el KFM original y exige un error de posición inferior al 0,05 % de la diagonal de referencia en todos los fotogramas muestreados. No evalúa transiciones ni certifica la reproducción en el cliente.

En las pruebas de la acción 901101 de los modelos 31001 y 80001 se comprobaron 45 y 69 fotogramas. Se verificaron copias idénticas sin edición, cambios de traslación y rotación en dos pistas, diferencias en los vértices reproducidos y rechazo de escala no uniforme. El error máximo de las copias editadas fue inferior al 0,02 %.

## Exportar una copia NIF de un personaje

1. En DMO seleccioná un Tamer o Digimon y elegí una acción para comprobar el resultado. En Esqueleto en Blender usá Crear esqueleto .blend si falta el proyecto en reposo. Después pulsá Abrir en Blender. La copia usa Actor-ID.blend y su informe Verificacion.json. Los proyectos con sufijo KF son independientes.
2. Seleccioná la malla en Blender. En modo Edición mové vértices, sin agregar ni eliminar geometría. No modifiques las UV, el esqueleto ni los pesos. Dejá los huesos en reposo y guardá con Ctrl + S. No se trasladan los materiales ni los cambios de textura.
3. Pulsá Generar copia NIF en el inspector. El visor carga los archivos generados y reproduce la acción seleccionada al pulsar espacio. Ver original restaura el modelo de Pack01 y permite elegir otra acción. Los resultados quedan en una carpeta NIF con fecha dentro del proyecto. El informe JSON incluye el origen de cada pieza, el número de vértices editados, las huellas SHA-256 y los errores de tres poses de prueba.
4. Cada Digimon conserva su NIF y cada Tamer conserva el NIF base y sus cinco archivos de vestuario. El exportador usa el índice del archivo de origen y comprueba que la tabla de posiciones de cada malla editada sea única dentro de ese archivo. Si dos piezas tienen la misma geometría en archivos distintos, solo cambia la pieza editada. En el visor pueden quedar superficies superpuestas.

La app usa las posiciones originales de los vértices intactos y transforma los editados al espacio local de la malla. Solo reemplaza las tablas de posiciones. El SDK vuelve a abrir la copia con el KFM y los KF originales, comprueba las posiciones y compara tres muestras con Blender. Se aplica el mismo umbral relativo del 0,05 % que al crear el esqueleto. La exportación rechaza desplazamientos superiores al 15 % del radio de la malla, salidas de la esfera original y caras invertidas o aplastadas detectadas por sus normales. Son límites de este ensayo. No se recalculan normales, colisiones ni volúmenes de los huesos. La verificación no garantiza que el cliente muestre correctamente las modificaciones.

Se probaron cuatro actores con copias temporales. En cada uno se verificó la igualdad binaria sin cambios, la edición del 1 % de escala de una malla, la reapertura y el rechazo de pesos modificados. Se editaron 1.508 vértices de Agumon, 419 del torso de Masaru, 2.593 de la pieza Up de Takuya y 40 del cuerno de Drimogemon. Los paquetes del cliente se mantienen en modo lectura.

## Importar una acción KF en Blender

1. En DMO elegí un Tamer o Digimon. Seleccioná una acción en el menú debajo del visor.
2. En el Inspector buscá Acción en Blender y pulsá Importar KF a Blender. La app lee el KF asociado por el KFM y crea una copia del modelo de Pack01 con la acción seleccionada. No usa las ediciones del archivo de reposo.
3. Pulsá Abrir acción en Blender. Usá la barra espaciadora para reproducir y el editor de acciones para revisar las curvas de posición, rotación en cuaterniones y escala.
4. Para elegir otro clip, cambiá la acción del visor. Cada acción tiene un archivo Actor-ID-KF-ACCIÓN.blend y un informe Verificacion-KF-ACCIÓN.json en la carpeta del actor. Si existe el archivo, se conserva. El informe registra la comprobación de creación, no las ediciones posteriores.

La reproducción se basa en las transformaciones evaluadas por el SDK, con la misma cantidad de muestras que el visor y un máximo de 121. La frecuencia de Blender se ajusta a la duración del ciclo. Las claves usan interpolación lineal y continuidad de signo para los cuaterniones. No se conserva la curva KF original ni se importan sonidos, partículas, eventos o transiciones KFM. En acciones largas la separación entre muestras aumenta. El importador admite duraciones positivas de hasta 120 segundos.

Cada fotograma se contrasta con las posiciones de referencia del lector. El umbral experimental es 0,05 % de la diagonal de la primera muestra. En cuatro acciones de prueba se comprobaron 92 fotogramas en total. El mayor error relativo medido al importar fue del 0,0165 %. La prueba de interfaz incluyó otra acción de 69 fotogramas y comprobó el cambio de selección. La escritura KF se hace por separado con Generar copia KF.

## Esqueletos de Tamers y Digimon en Blender

En DMO elegí el actor y la acción de prueba. En el Inspector usá Crear esqueleto .blend y después Abrir en Blender. Si ya existe un proyecto, la aplicación lo conserva. El archivo Actor-ID.blend y el resumen Verificacion.json quedan dentro de proyectos/Actor-ID. La prueba refleja el estado al crear el proyecto y no se repite al cambiar la acción del visor ni al editar el archivo en Blender.

En Blender seleccioná el esqueleto y entrá en modo Pose para probar huesos. Para ver los pesos, seleccioná una malla y usá los grupos de vértices y el modo Pintura de pesos. El proyecto se guarda en reposo. En el proyecto de reposo las acciones se usan solo para comprobar la deformación. El importador KF conserva los clips en proyectos separados. La copia NIF toma las posiciones del proyecto de reposo y conserva el vínculo original con el esqueleto.

El lector utiliza las particiones de piel de Gamebryo. Las piezas rígidas se asocian a un nodo con peso completo. Los nodos de la jerarquía y las piezas rígidas se incluyen en el recuento de Blender, por lo que puede diferir del número de huesos dibujados en el visor. Las piezas con matrices de enlace distintas pueden requerir huesos auxiliares con restricciones de copia de transformaciones. En Takuya fueron necesarios 22. Pueden superponerse mallas repetidas en las piezas de vestuario.

Se comparan las posiciones de todos los vértices evaluados por Blender y el lector del SDK al inicio, al tercio y a los dos tercios de la acción elegida. El error se expresa como la distancia máxima dividida por la diagonal de la caja de la primera muestra. El límite experimental elegido para guardar es 0,05 %. Este control no garantiza que todas las acciones o el cliente se comporten igual.

| Modelo | Mallas | Vértices | Acción inicial | Otra acción comprobada |
|---|---:|---:|---|---|
| 31001 Agumon | 3 | 1.562 | 901101 | 901311 |
| 80001 Masaru | 7 | 1.935 | 901101 | 901202 |
| 31028 Drimogemon | 5 | 1.023 | 901101 | 901212 |
| 80021 Takuya | 7 | 8.562 | 901101 | 901222 |

En estas 24 muestras el mayor error relativo fue de 0,021 %. Se reabrieron los archivos con Blender 3.6 para comprobar los modificadores, grupos y la presencia de imágenes empaquetadas. La validación se limita a estos ejemplos.

## Edición experimental de objetos estáticos

1. En DMO elegí Candidatos a edición. Buscá por ejemplo 202_Street_RecyclingBin_01 o D_public_037(Truck). Al seleccionar un objeto el programa vuelve a inspeccionar el NIF. Cuando la estructura no es compatible, el inspector indica el motivo.
2. En el Inspector pulsá Crear proyecto .blend y después Abrir en Blender. La aplicación utiliza Blender 3.6 en su ubicación habitual o la ruta indicada por BRIDGE_BLENDER. Cada ruta NIF tiene una carpeta propia dentro de proyectos. El camión conserva la carpeta Camion-19930 de la versión anterior. Cuando es posible se empaqueta el mapa base como referencia.
3. Usá Tab para entrar en modo Edición. Mové vértices y guardá con Ctrl + S en el mismo archivo. Se lee la última versión guardada en disco. Usá únicamente proyectos locales de confianza.
4. Pulsá Generar copia NIF. El inspector muestra el resultado y la ruta con fecha. Ver original vuelve a Pack01. El informe JSON registra la salida, la huella del original, el número de colisiones NiCollisionData y los vértices modificados.
5. Para volver al proyecto inicial, guardá tu trabajo con otro nombre, mové el .blend original fuera de su carpeta y volvé a seleccionar el objeto.

Para trabajar por piezas, elegí Varias mallas editables y buscá forklift. Abrí la pestaña Escena para identificar cada pieza por su número. En Blender cada malla tiene el mismo prefijo numérico. Podés renombrarla sin perder el vínculo. Conservá los atributos nif_part y nif_id. Editá las posiciones en modo Edición, sin unir, duplicar ni eliminar piezas. La app muestra el número de piezas modificadas y el informe JSON detalla los cambios por malla.

En proyectos con varias mallas, Blender recibe las transformaciones mundiales acumuladas de las piezas. Las posiciones se guardan en coordenadas locales. El NIF conserva la jerarquía original. En proyectos de una sola malla se mantiene el espacio local de las versiones anteriores.

El análisis de objetos.json incluye 2.785 rutas. Pasaron la comprobación inicial del SDK 1.278 objetos, de los cuales 887 tienen una malla y 391 tienen varias. Se descartaron 1.236 por controladores o nodos ocultos, 213 por cambios ajenos al guardar, 34 por posiciones ambiguas o compartidas, 15 por esqueletos, 4 por tamaño superior a 16 MB, 4 por superar 128 mallas y uno por su estructura de raíces. Se cuenta el primer motivo encontrado. Ejecutá npm run scan y reiniciá la aplicación si cambia el catálogo. El filtro usa esta lista y la exportación vuelve a comprobar el objeto.

El SDK vuelve a abrir cada copia. La app comprueba que todos los bytes ajenos a la tabla de posiciones sean idénticos al original. Valida la secuencia de caras y las coordenadas UV mediante el atributo nif_id. Rechaza desplazamientos superiores al 15 % del radio, puntos fuera de la esfera original e inversiones de caras detectadas por el producto de sus normales. Son límites del ensayo. No se trasladan materiales, normales, colisión, animación ni transformaciones de objeto. La colisión y las normales originales pueden quedar desalineadas con la forma editada. Las imágenes externas se resuelven desde Pack01 y no quedan incrustadas en el NIF.

Se comprobó la ida y vuelta por Blender sin cambios y con una modificación de escala en el camión, 105_VendingMachine_02_Red, 202_Street_RecyclingBin_01, 207_Street_BlokingBar_01, 212_stage03_road_paint y Christmas_GiftBox04. Las muestras incluyen de cero a tres capas UV. También se editaron por separado las segundas piezas de 202_Car_D_public_036(forklift), 202_Tree_01, 212_lamp02 y 105R_3_DatsCenter_01 con 2, 3, 4 y 32 mallas respectivamente. En cada copia se compararon los bytes anteriores y posteriores a la tabla de posiciones de la segunda pieza. Se rechazó la duplicación de un identificador. Estos ensayos cubren diez objetos del conjunto de 1.278 candidatos.

En examples/Prueba-19930 hay una prueba al 92 % de escala alrededor del centro de la esfera, aplicada en los vértices. La copia conserva todos los bytes salvo posiciones. El ejemplo sirve para comprobar la escritura y no está validado para instalarlo en el juego.

## Qué se ha probado

- Se comprobó visualmente la textura TGA externa de Agumon en tres mallas, los mapas incrustados de Masaru en siete y el DDS externo del camión en una. La cobertura cuenta superficies, aunque varias usen la misma imagen.

- Blender 3.6.0 generó la escena original Baliza con 95 mallas, 11.028 triángulos, siete materiales y una animación. Su fuente reproducible está en examples/crear_baliza.py. Ejecutarla en Blender en segundo plano regenera ambos ejemplos.
- El catálogo actual reúne 742 Digimon, 23 tamers, 265 NPC y 2.785 rutas de objetos. Se usan las tablas observadas en Investigacion-DMO-v487 y los paquetes de client/Data. Solo se incluyen rutas admitidas por el lector actual. Estos recuentos no equivalen a una prueba completa de todos los archivos.
- Se verificaron muestras con movimiento de Agumon 901311, Masaru 901101 y Drimogemon 901212. El camión devolvió 1.840 vértices y 1.215 triángulos sin índices repetidos.
- Las pruebas de navegador comprueban el ejemplo, el informe, la selección de recursos, una segunda acción de Agumon, la importación de GLB y que un GLB inválido deja abierta la escena anterior.

## Alcance

El visor de Blender usa Three.js con materiales glTF. No incluye los decodificadores opcionales de Draco, Meshopt o KTX2. El visor DMO muestra el mapa base sin iluminación adicional. Lee imágenes incrustadas y busca DDS o TGA externos por nombre en la carpeta del NIF dentro de Pack01. Admite DXT1, DXT3, DXT5, algunas variantes RGB y TGA de 24 o 32 bits. Si no consigue una imagen, muestra la malla en gris. No aplica mapas secundarios, transformaciones UV ni todos los modos de mezcla del juego. Muestra huesos asociados a la piel y sus ancestros. Para los tamers intenta enlazar las cinco piezas por defecto. No reproduce el vestuario real de una cuenta, partículas, iluminación del cliente ni sonidos. Las geometrías repetidas de distintas piezas pueden superponerse.

El lector utiliza NiActorManager y controladores de transformación del SDK Gamebryo 2.3. La piel se calcula en CPU a partir de las particiones y se interpola entre muestras, hasta 121 por acción. La previsualización se limita a seis millones de posiciones por solicitud. El proceso se aísla para que un error del SDK se pueda comunicar al visor. Las rutas no ASCII quedan fuera de esta primera lectura. El catálogo no permite introducir rutas arbitrarias en el proceso nativo.

La generación de copias NIF admite posiciones de objetos estáticos y personajes compatibles. Puede guardar copias KF de acciones compatibles. Puede ajustar varias transiciones KFM e intercambiar referencias a KF. No repara archivos, no modifica paquetes y no abre DMO. La validación visual y funcional dentro del cliente sigue pendiente.
