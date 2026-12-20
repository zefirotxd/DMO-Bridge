# Qué conserva la escritura directa con Gamebryo 2.3

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

El camión de Odaiba se pudo modificar en una copia sin alterar el bloque de colisión. La prueba más útil para la futura aplicación es conservar el NIF original y modificar únicamente los datos de la edición. La [prueba anterior con Blender](Blender-ida-y-vuelta.md) mostró que reconstruir el archivo completo con el perfil automático perdía colisiones, información del terreno y partículas.

## Seis NIF sin edición

Se leyeron los mismos seis recursos de Pack01 en copias temporales. Se utilizó NiStream para cargar, guardar y volver a cargar, sin precargar texturas. El resultado se contrastó por bytes, clases de bloque y mediciones independientes del árbol.

| Recurso | Resultado del primer guardado |
|---|---|
| Camión 19930 | Idéntico en los 80.530 bytes. Conserva NiCollisionData. |
| Base de Masaru | Idéntica en los 287.050 bytes. |
| Torso de Masaru | Idéntico en los 272.480 bytes. |
| Proyectil de Baby Flame | Idéntico en los 2.725.157 bytes. Conserva los cinco sistemas, 19 mapas y 12 transformaciones UV. |
| Agumon | Conserva 307.565 bytes y 99 bloques. Cambian el orden de clases y datos de varios bloques. El segundo guardado es idéntico al primero. |
| Odaiba 208 | Con la clase CsNiNode conservada pasa de 8.666.888 a 8.666.880 bytes. Se mantienen los 76 bloques binarios. |

En la comparación de NIF (`sdk-nif.tsv`), el sufijo 0 identifica la entrada y 1 el primer guardado. En Odaiba, odaiba1 usa el lector simplificado y cs1, cs2 y cs3 conservan la clase del cliente. En el camión, moved indica el desplazamiento y back su reversión.

## Modificación controlada del camión

Se sumó una unidad al eje X local de los 1.840 vértices de la geometría truck y al centro de su esfera envolvente. Se mantuvieron el radio, los ejes Y y Z y la transformación del objeto. Después de volver a abrir la copia, las 1.840 posiciones coincidieron con el desplazamiento calculado en precisión simple. Solo cambió NiTriStripsData entre los 11 bloques. Se mantuvieron los 1.215 triángulos con tres índices distintos y el contenido binario de la colisión.

La colisión quedó deliberadamente en su posición original para aislar la edición. Este resultado no prueba que siga alineada con la malla desplazada. No se cambió la referencia de la instancia 19930 ni se cargó el mapa en el juego.

Al restar una unidad y guardar otra vez, dos vértices quedaron a 0,0000076294 unidades de su valor de origen. El archivo difiere del inicial en dos bytes. Para restaurar con exactitud conviene conservar los datos previos. Diferencias por vértice (`sdk-redondeo.tsv`)

## Por qué el terreno requiere su propia prueba

Registrar CsNiNode como NiNode permitió leer la escena pero cambió el nombre de clase al escribir. Se repitió la prueba con la clase de client-v487-source/LibProj/CsGamebryo2.3/CsNiNode.cpp y su cabecera adaptadas al proceso temporal. Se mantuvieron sus métodos de lectura y escritura. Se omitió la actualización del búfer del terreno, pues no había una escena del cliente conectada.

Con esa clase, se verificaron los 76 bloques por nombre y contenido (`sdk-odaiba.tsv`), incluidos RootInfo, PathExtra, FieldExtra y LightInfo. Suman 8.655.116 bytes de carga útil. Cambió el orden de almacenamiento. Al comparar los bloques por clase y contenido, solo NiTriStrips quedó diferente. Entre el primer y segundo guardado cambiaron cuatro bytes en ese bloque y entre el segundo y tercero no hubo diferencias. No se estableció el significado visual de ese cambio. La estabilidad binaria por sí sola no verifica la navegación.

## Animaciones y transiciones

Se guardaron los KF mediante NiStream y los KFM mediante NiKFMTool en binario little-endian. En cada variante se creó el actor con NiActorManager y se tomaron nueve muestras por acción.

* Los 68 KF (`sdk-kf.tsv`) resultaron idénticos a sus originales, 20 de Agumon y 48 de Masaru.
* Los dos KFM (`sdk-kfm.tsv`) cambiaron de bytes pero mantuvieron sus tamaños, parámetros predeterminados, nombres de archivo, índices internos e ID. Comparados sin depender del orden, coincidieron el tipo almacenado, el tipo resuelto y la duración de 380 transiciones de Agumon y 2.256 de Masaru. No se reprodujeron individualmente todas las transiciones.
* En las 272 pruebas de acción (`sdk-acciones.tsv`) se compararon cuatro variantes de las 68 acciones. Se usó el conjunto original, después la base reescrita, después base y KF reescritos y finalmente base, KF y KFM reescritos. En todas se mantuvo la acción activa durante las nueve muestras y hubo movimiento. Coincidieron los recuentos de nodos, pistas sin destino y nodos que cambiaron, además de la duración. No se verificó igualdad de cada matriz ni del renderizado.

## Alcance y siguiente comprobación

La prueba valida el guardado y una edición acotada de vértices en copias. No valida cambios de topología ni la creación de un actor nuevo. Falta aplicar una edición de Blender a la malla original con correspondencia de UV, normales y posiciones por esquina. El camión es un buen control porque Blender cambió su recuento de vértices de 1.840 a 1.877. Después habrá que comprobar la instancia elegida y las demás que comparten su archivo. No se ejecutó el cliente ni se escribieron paquetes.
