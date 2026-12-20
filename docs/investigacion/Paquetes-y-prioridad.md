# DMO v487 · Qué encuentra el cliente en los paquetes

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

La extracción local es parcial y cuatro tablas difieren. Para investigar una ausencia hay que distinguir la ruta solicitada, la entrada del paquete, la copia suelta y lo que finalmente abre el cliente. Se leyeron los paquetes locales y el código fuente. No se ejecutó el juego ni se verificó la configuración del ejecutable instalado.

## Tamers y Digimon

Los 23 tamers (`pack01-tamers.tsv`) tienen en Pack01 un KFM que se pudo interpretar, un NIF base, cinco piezas (Head, Up, Hand, Down, Shoes) y 1.077 referencias KF en conjunto. Se verificó la cabecera Gamebryo de cada base, pieza y KF. Entre los hallazgos están el KFM de Takato y la animación de montura de Masaru. Falta comprobar el montaje y la reproducción de cada conjunto.

* La tabla inglesa TamerList.bin contiene 80001 a 80021. Hay recursos para 80022 (Koichi Kimura) y 80023 (Cleiton) sin ficha en esa tabla. La existencia del modelo por sí sola no demuestra que sea seleccionable.
* Los KFM declaran cuatro nombres de raíz. Hay 18 Bip01, tres Bip001, un Scene Root y un Root. El 80022 apunta a un KFM con taichi en el nombre y a YAMATO_Base.nif. Hay que seguir las referencias internas.
* Las acciones 901231 y 901232 aparecen en 22 tamers cada una. El 80021 carece de ambas. Conviene informar diferencias por actor antes de exigir una lista fija.

El Model.dat extraído coincide byte a byte con el empaquetado (6.923.320 bytes). De sus 1.086 modelos (`pack01-modelos.tsv`), se leyeron 1.058 KFM, incluidos 835 idénticos a las copias y 223 adicionales. Quedan sin localizar 23 KFM de Digimon y cinco de NPC. En 742 Digimon, 287 NPC y 23 tamers se localizaron la base y todas las referencias KF declaradas. El criterio para Digimon y NPC no exige las cinco piezas de tamer.

De 18.164 referencias KF (`pack01-acciones.tsv`), 18.085 tienen entrada y 79 quedan sin resolver. Los seis modelos con KFM localizado y conjunto incompleto son 25521, 41016, 71133, 71134, 90134 y 93308. Revisar la codificación en rutas coreanas antes de declarar un archivo perdido.

## Efectos

De 4.141 rutas de efectos estudiadas (`pack01-efectos.tsv`), 3.993 tienen cabecera Gamebryo, incluidas 1.350 ausentes de la copia. Quedan 148 sin entrada por la ruta probada. De los 3.321 eventos antes marcados como NIF sin ruta directa, 3.062 apuntan a archivos con cabecera y quedan 259 sin resolver. Varias acciones pueden usar el mismo archivo.

Para Agumon 31001, acción 901311, las rutas de ataque, proyectil e inicio bajo Agnimon existen en Pack01. Conservar las tres referencias originales. No corresponde sustituirlas por Agumon/Babyframe.nif.

## Mapas, objetos y portales

De 49 tablas inglesas comparadas (`pack03-tablas.tsv`), 45 coinciden byte a byte. MapList.bin presenta 36 diferencias de campos en 12 ID (`pack03-cambios-mapas.tsv`). El 10 pasa de GM ROOM en la copia a Wasteland Area en el paquete. MapNpc.bin pasa de 2.737 a 2.699 registros, MapPortal.bin de 637 a 638 y Npc.bin de 3.349 a 3.308. Son dos fuentes distintas, sin establecer cuál es más reciente.

Los 153 ID (`pack03-mapas.tsv`) usan 115 terrenos (`pack01-terrenos.tsv`). Se cargaron los 115 NIF desde memoria con NiStream y se analizaron sus XML. En 83 pares ambos archivos coinciden con la extracción y en 32 faltaban ambas copias. Se contaron 109.802 instancias (`pack01-instancias.tsv`) con ruta indexada y 27.346 referencias adicionales resueltas dentro del terreno. Los contornos (`pack01-poligonos.tsv`) se distribuyen entre terreno (18.421), objetos (13.715) y XML (440).

De los 638 portales (`pack03-portales.tsv`), se contrastaron 200 con clase distinta de cero (`pack03-contraste-portales.tsv`). Coinciden ID y destino en 102. En 16 no se encontró un registro de portal en el objeto buscado y en siete coincide el ID pero cambia el destino. De los 75 con otro ID, 50 remiten a un portal de un mapa que usa el mismo terreno, siete a otro terreno y 18 a un ID ausente en la tabla. Estas diferencias no demuestran fallas de juego.

Por ejemplo, los mapas 15 y 18 comparten el objeto 10441. El NIF indica 15001 y la tabla del mapa 18 indica 18001. Ambos llevan al mapa 3. La futura aplicación debería conservar ambos valores y consultar el mapa de origen antes de sugerir cambios.

El atlas (`Atlas-Pack01-Pack03.zip`) incluye índice (`indice-paquetes.tsv`) y 153 PNG verificados. Representa contornos y posiciones de NPC (`pack03-npc.tsv`) y portales, sin simular transitabilidad. En Odaiba 208 (`Odaiba-paquetes.png`) hay 130 registros de NPC y nueve portales. Se confirmó el camión 19930 en la ruta Data\Map\RealWorld\decoraton\D_public_037(Truck).nif.

## Prioridad de lectura y límites

Referencias relativas a client-v487-source. Las líneas identifican la copia local analizada.

1. DProject/main.cpp (70–90 y 374–384) decide el modo según compilación y configuración. En depuración consulta FilePack en dmo.ini. DProject/GlobalData.cpp (90–100) asigna Pack01 a recursos y Pack03 a tablas GSP, Aeria y Steam. Otras regiones eligen otros paquetes.
2. DProject/App/GameApp.cpp (132–183 y 261–266) registra la lectura de Gamebryo. Con paquetes activos busca en el índice 0 y, si falta la entrada, prueba la ruta en disco. Existe una excepción condicional para texturas de interfaz. La comprobación de acceso por prefijo Data no garantiza existencia. Import/Pack01 no constituye por sí solo una carpeta de reemplazo.
3. LibProj/CsGBChar/ModelDataMng.cpp (33) y LibProj/CsGamebryo2.3/PathEngine.cpp (99) tienen vías propias de lectura. Para tablas empaquetadas, LibProj/CsFileTable/nsCsFileTable.h (5), TamerMng.cpp y MapListMng.cpp (471) usan el índice 1.
4. En estos dos índices versión 16 se observaron ocho bytes iniciales y registros de 24 bytes. Pack01 tiene 50.517 entradas y Pack03 tiene 52. Ninguna lectura declarada excede el archivo. En Pack01, 30.576 posiciones superan 4 GiB. Conservar posiciones de 64 bits.
5. LibProj/CsFilePack/FPHeader.cpp (24) normaliza mayúsculas y omite puntos y barras inversas al calcular la clave de búsqueda. Una coincidencia de índice no demuestra por sí sola identidad de ruta o contenido. Las columnas de comparación exacta, cabecera y presencia en índice indican pruebas distintas.

## Próxima comprobación

El NIF del camión tiene 40 instancias en 14 mapas (`camion-por-mapa.tsv`). Odaiba incluye la 19930 y la 21242. Reemplazar el archivo compartido podría cambiar las 40. Para probar una edición individual en una copia aislada, asignar una ruta nueva únicamente a 19930 y comprobar que 21242 y los ocho camiones del mapa 111 conservan su aspecto. Registrar qué fuente abre el cliente. La carga en memoria no acredita que el ejecutable vaya a elegir la copia editada.
