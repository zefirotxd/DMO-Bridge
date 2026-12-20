# Cómo se montan y se mueven las piezas

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se ensayaron 23 tamers y cuatro Digimon con Gamebryo 2.3, leyendo Pack01 en memoria. El resultado más importante para editar personajes es que cinco archivos pueden representar muchos menos de cinco contenidos distintos.

## Qué cambia entre tamer y Digimon

| Operación | Tamer | Digimon |
|---|---|---|
| Cuerpo de los modelos examinados | En 22 bases no se detectó malla con skin fuera de ramas marcadas como ocultas. En KatoJury 80016 apareció Puppet, de 339 vértices. | Agumon, Lalamon, Gaomon y Renamon ya traen una malla con skin en su base. |
| Selección de mallas para piezas | Busca la primera geometría con skin de cada rama hija y omite ramas con AppCulled. | Para una pieza adicional recorre los hijos y procesa las geometrías trianguladas. |
| Hueso ausente | Conserva la referencia anterior y continúa con el resto. | La función devuelve false en esa geometría. No revierte los enlaces anteriores. El llamador continúa y adjunta la pieza. |
| Unión | Sustituye el hijo en la posición del tipo de pieza más dos. Un traje equipado retira las cinco piezas básicas. | Intenta enlazar también el padre raíz del skin por nombre y agrega la pieza como hija. |

Evidencia del código local bajo client-v487-source. DProject/Tamer.h y Digimon.h indican las clases base. LibProj/CsGBChar/04_PartObject.h define las posiciones. En 04_PartObject.cpp se consultaron _SetPart y GetFileName_FromID, y en LibProj/CsGamebryo2.3/CsGBFunc.cpp, GetSkinGeomety y GetSkinGeometyList. La ruta de Digimon se encuentra en LibProj/CsGBChar/03_DPartObject.cpp, funciones _SetParts, RemapObjectSkinInstance y RemapGeomSkinInstance. El comportamiento de accesorios Digimon se deduce del código. La prueba dinámica de esos cuatro personajes usó únicamente sus bases.

## Qué se midió

Se cargó cada actor con NiActorManager. En tamers se buscaron Head, Up, Hand, Down y Shoes, se reasignaron los huesos encontrados por nombre y se colocaron las piezas con skin en los índices 2 a 6. Ninguna de esas posiciones estaba ocupada. Se siguió la rama _GIVE que omite una pieza si la lista queda vacía. Otras compilaciones incluyen una aserción. No se confirmó la variante del ejecutable instalado.

Se probaron las acciones disponibles entre 901101, 901201, 901202, 901311, 901221 y 901222. Fueron 110 combinaciones de tamer y acción y 16 de Digimon y acción. Se reinició el gestor entre acciones y se tomaron 13 muestras entre cero y 12/13 de la duración. En cada partición se aplicó a la posición de origen la transformación de enlace hacia cada hueso y luego su transformación mundial, sumando por peso. Se comparó contra la primera muestra con umbral de 0,001 unidades. El desplazamiento incluye el movimiento global del personaje.

Las 568 mediciones por componente y acción (`montaje-movimiento.tsv`) registraron la acción activa en las 13 muestras, sin posiciones no finitas, índices inválidos detectados ni sumas de pesos fuera de tolerancia de 0,001. Una entrada de partición puede repetir un vértice. Por ejemplo, Agumon tiene 1.508 vértices y 1.546 entradas. El ensayo calcula posiciones en CPU. No comprueba el renderizado, las costuras, la interacción con una montura ni el aspecto dentro del juego.

## Casos para conservar como pruebas

* **Ikuto 80004.** Se enlazaron 23 de 25 huesos de Hand. Los dos extremos de dedo ausentes quedaron sin reasignar. Las 354 entradas se movieron durante 901202, con un máximo de 57,038 unidades. En 901222 ninguna superó el umbral. El dato respalda conservar los enlaces originales hasta inspeccionar visualmente la mano.
* **Takuya 80021.** Head no aportó malla apta para esta ruta. Up, Down y Shoes son idénticos byte por byte. Cada archivo aportó 2.755 entradas con el mismo máximo de desplazamiento en 901202. Hand es distinto. Queda pendiente identificar dónde se representa la cara y qué partes dibuja el cliente.
* **Koichi 80022 y Cleiton 80023.** En cada modelo, los cinco archivos son copias exactas entre sí. Los 23 pares idénticos de estos dos modelos y Takuya ocupan posiciones distintas en Pack01. En 901202 cada copia de Koichi aportó 2.368 entradas y cada una de Cleiton, 2.410. La igualdad de contenido no demuestra que las cinco se dibujen juntas.
* **Joe 80015.** Head aportó tres mallas. Elegir solo la primera de todo el archivo dejaría dos fuera del análisis.
* **Monturas.** Las 57 mediciones sin desplazamiento superior al umbral corresponden a 901221 o 901222. En Ruki y Yoshino las cinco piezas se mantuvieron bajo el umbral en ambas acciones. El cambio de un nodo del actor no garantiza que la ropa se mueva.

En total, 114 de las 115 piezas ofrecieron mallas para el montaje y las 114 mostraron movimiento en alguna acción. Se realizaron 1.827 enlaces por nombre. Para editar, conviene mostrar las rutas repetidas, conservar las ranuras y permitir comparar cada malla por separado. No fusionar ni borrar archivos por igualdad de contenido.

## Datos de control

Enlaces por pieza (`montaje-piezas.tsv`) · Comparaciones byte a byte y posiciones en Pack01 (`montaje-duplicados.tsv`) · Mallas con skin de las bases examinadas (`montaje-base.tsv`) · [Muestreo previo de pistas](Prueba-de-tamers.md)
