# Equipamiento de los 23 tamers y accesorios Digimon

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se compararon las tablas inglesas de Pack03 con los recursos de Pack01 y el código local. Las pruebas usaron Gamebryo 2.3 en procesos temporales, sin ejecutar el juego. Los resultados corresponden a estos paquetes. No determinan qué objetos vende el juego, posee una cuenta o admite el servidor.

## Qué puede mostrar cada tamer

El resumen por personaje (`equipo-por-tamer.tsv`) separa los ítems admitidos por la categoría visual, los que tienen entrada en el índice, los que se abren y los contenidos distintos por comparación exacta dentro de cada modelo y grupo. Un traje puede tener varios ID de ítem o varias rutas con los mismos bytes.

| Grupo | ID de ítem | Pares tamer e ítem admitidos por categoría | Con entrada | Abren con el SDK |
|---|---:|---:|---:|---:|
| Cinco prendas básicas, tipos 21–25 | 770 | 17.664 | 8.166 | 8.094 |
| Trajes, tipo 26 | 702 | 11.679 | 4.019 | 4.019 |
| Accesorios, tipo 27 | 109 | 2.047 | 602 | 602 |

Los 4.019 pares de traje que abren corresponden a 412 rutas. Al agrupar copias byte a byte por tamer quedan 359 contenidos. En Masaru abren 500 ID de traje con 45 contenidos distintos. En Takuya abren 479 con solo cinco contenidos. En Jyenrya abren 16 y quedan cuatro contenidos. Estas cifras no miden apariencias únicas en pantalla.

En 7.660 pares de traje la categoría acepta al tamer pero falta la entrada por la ruta solicitada. En otros 242 hay entrada pero la categoría visual lo excluye. En la carga inicial examinada, ambas situaciones llevan a las cinco piezas predeterminadas. El control de existencia por sí solo no comprueba que el contenido se pueda leer. No se simularon caducidad, inventario, condiciones temporales ni cambios posteriores de equipo.

## Siete rutas que requieren diagnóstico

De 1.384 rutas de equipamiento tamer con entrada, incluidas las que la categoría descarta, se pudieron abrir 1.377. Se revisaron los bytes de las otras siete.

* **Jyenrya 80013, K_shoes34.nif.** El ítem 15019 Black Board Shoes solicita esta ruta. Su clave de índice coincide con la del KFM del Digimon 45163, Zhuqiaomon_Champion. La entrada tiene 9.030 bytes y empieza con una cabecera KFM que apunta a 0045163_Zhuqiaomon.nif. No se puede considerar calzado disponible. Una escritura por clave sin verificar el contenido podría afectar otro modelo.
* **Takuya 80021, G_hand35, G_hand40, G_hand41, G_hand42 y G_hand43.** Cada entrada de 1.588.974 bytes contiene exclusivamente ceros. El índice las reconoce y el SDK no las abre.
* **Takuya 80021, G_hand34.nif.** Tiene cabecera Gamebryo y termina en 540.398 bytes a cero. La sonda se interrumpió al procesar esta entrada y continuó en otro proceso desde la siguiente. Se marcó como fallo. La causa exacta y el comportamiento del cliente quedan pendientes. Entre los ítems afectados están 13019 y 70047.

Las seis rutas de Takuya afectan 71 pares admitidos de prenda e ítem. En Jyenrya se suma un par. No se repararon ni sustituyeron archivos.

## Huesos con peso

En 25 rutas de tamer que abrieron apareció al menos un hueso sin nombre equivalente en la base. En siete se observaron pesos positivos asociados a esos nombres en las particiones inspeccionadas. Son G_hand52 de Masaru y L_up10 a L_up15 de Ikuto. Son candidatos a inspección visual. No se descartaron automáticamente. La muestra procede de los ítems de la tabla y difiere del barrido anterior de carpetas.

## Piezas Digimon

La sección final de ItemList.bin contiene dos registros (`equipo-digimon.tsv`). El 37000, Expression Recovery Process, lleva ID de Digimon cero, ranura 1 y el marcador de archivo «-». No acredita una pieza gráfica universal.

El 37001, Expression Process- OmegamonX Anode, corresponde al Digimon 75902 en la ranura 1. Su ruta es Data\Effect\OmegamonX\OmegamonX_Skin3.nif. Se abrió con el SDK y se encontraron 61 geometrías, 25 con skin. Dos de estas últimas estaban en ramas marcadas como ocultas. Las 25 referencias óseas y las raíces del skin encontraron nombres correspondientes en el NIF base de OmegamonX. Falta comprobar la apariencia al equiparlo. El recuento cubre esta tabla de piezas, sin incluir otros sistemas de efectos, monturas o evoluciones.

En DProject/Digimon.cpp, SetPostDParts consulta el próximo ID de personaje y reemplaza la entrada pendiente de la misma ranura. En LibProj/CsFileTable/ItemMng.cpp, GetDPartsInfo exige coincidencia del ítem y del Digimon. En LibProj/CsGBChar/03_DPartObject.cpp, ChangeParts retira la pieza anterior de esa ranura y pide el archivo indicado por la tabla.

## Método y archivos para reproducir el cruce

Se leyeron 18.613 registros con ID únicos en el primer bloque de ItemList.bin. En esta copia ocupan 1.596 bytes cada uno. Se contrastaron los campos con CsFileTable/Item.h, _ItemDefine.h e ItemMng.cpp. La sección final de piezas se comprobó hasta el último byte. Las reglas se tomaron de CsGBChar/ModelDataMng.h, ModelDataMng.cpp y 04_PartObject.cpp bajo client-v487-source/LibProj.

Los nombres de constante COSTUME_ID_2601 a COSTUME_ID_2617 representan los valores 1 a 17. La categoría 1 es común. Las siguientes usan listas explícitas de grupos y personajes. Se evaluó CostumeCategory, la función de selección visual. La excepción de CostumeCategory_DProject para la categoría 2 no se aplicó a la selección del NIF.

1. Buscar el ID en el catálogo de 1.581 ítems (`equipo-items.tsv`).
2. Consultar modelo e ítem en los 36.363 pares (`equipo-cruce.tsv`). CategoriaVisual indica el resultado de la regla de categoría. EnPack solo indica presencia en el índice.
3. Comparar la ruta con el contenido real (`equipo-contenido.tsv`) y las mallas y enlaces óseos (`equipo-mallas.tsv`). IgualA identifica la primera ruta de contenido idéntico dentro del modelo. Los pesos cuentan entradas positivas de partición, no vértices únicos. Abre describe la lectura del SDK, sin certificar que la pieza sea visible.
