# Prueba de movimiento y piezas de los 23 tamers

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se probaron las referencias de Pack01 con Gamebryo 2.3 en procesos temporales de 32 bits, sin ejecutar el juego. Cada actor se creó desde su KFM con NiActorManager. Las lecturas de los archivos se atendieron desde el paquete en memoria. Se desactivó la precarga de texturas. Las cinco piezas de cada modelo se abrieron por separado con NiStream.

## Acciones

Las 1.077 acciones (`tamers-muestreo.tsv`) de los 23 modelos (`tamers-prueba.tsv`) se cargaron y permanecieron activas en las nueve muestras de cada acción. Se reinició el gestor antes de cambiar de acción, se actualizó el actor y su raíz y se compararon las transformaciones locales de los nodos de destino con la primera muestra. Los tiempos van desde cero hasta ocho novenos de la duración. Se midió cualquier diferencia numérica, sin umbral de visibilidad.

* En 1.075 acciones cambió al menos una transformación. Esto incluye los modelos 80022 y 80023, aunque no tengan ficha en la tabla inglesa analizada.
* En Ruki 80012, Ride_Idle_Bike.kf (901221, 1,333 s) y Ride_Run_Bike.kf (901222, 0,667 s) mantuvieron la pose en los 57 nodos encontrados. Se repitió con 121 tiempos por acción, desde cero hasta 120/121 de la duración. Ambas permanecieron activas sin cambios. Como control, 901223 y 901224 cambiaron 17 y 18 nodos. Falta comprobar el movimiento del vehículo y del conjunto en el cliente.
* En 307 acciones de 11 modelos hubo 1.963 referencias de pistas sin nodo homónimo (`tamers-pistas.tsv`) en el actor base. De ellas, 1.087 terminan en Nub. También hay nombres como Dummy004, eye_R y root NonAccum. Todas esas acciones presentaron cambios en otros nodos. La búsqueda por nombre no establece qué hace el cliente tras montar ropa y accesorios.

## Piezas

Las 115 piezas (`tamers-piezas.tsv`) se abrieron. De 1.829 referencias óseas de geometrías con skin, 1.827 encontraron un nodo por nombre en el actor. Esto no comprueba que la pose de enlace, la jerarquía y los pesos produzcan una deformación correcta.

| Caso | Observación | Comprobación pendiente |
|---|---|---|
| Ikuto 80004, Hand | De 25 referencias, Bip01 L Finger2Nub y Bip01 R Finger2Nub existen en la pieza pero carecen de coincidencia en el actor. No aparecieron en las paletas de pesos examinadas. | Verificar el enlace de la mano durante una flexión y si el cliente descarta los extremos sin influencia. |
| Takuya 80021, Head | El NIF abre y contiene geometría, pero no se detectó geometría con NiSkinInstance. El cero en referencias sin correspondencia se debe a que no hubo huesos que comparar. | Identificar dónde se obtiene la cabeza visible y cómo se une al cuerpo antes de exigir skin en cada pieza. |

## Consecuencia para la aplicación futura

Separar los resultados de lectura, activación, cambio de pose, correspondencia de huesos y montaje visual. Una pista sin destino merece un aviso con modelo, acción y nombre del nodo. Una pose estática puede ser válida en una montura. No borrar pistas, inventar huesos ni cambiar pesos automáticamente.

La prueba siguiente debe comparar el montaje de un tamer de control y los casos de Ikuto y Takuya. Para Ruki hace falta observar por separado la transformación de la bicicleta y la del personaje. Estas mediciones no evalúan texturas, eventos de Model.dat, transiciones entre acciones, deformación final ni comportamiento del servidor.
