# Dónde está la cabeza de Takuya

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

El modelo 80021 incluye una malla rígida llamada takuya en Taichi_base.nif. Es hija directa de Bip01 Head y tiene 367 vértices, 550 triángulos y un juego de UV. Su textura externa takuya.tga se pudo decodificar desde Pack01. La ausencia de una malla con skin en Head.nif no significa que falte la cabeza del personaje.

En las acciones 901101, 901202, 901221 y 901222 se tomaron 13 muestras por acción. En las 12 posteriores a la inicial cambió la transformación mundial de la malla y se mantuvo su transformación local respecto al hueso. No había una marca AppCulled en esa rama al inspeccionarla. Esta prueba demuestra que la malla acompaña al hueso. La contribución exacta de cada superficie al rostro visible requiere una prueba gráfica.

## Tres personajes con geometría en la base

| Modelo | Malla bajo Bip01 Head | Vértices | Textura verificada |
|---|---|---:|---|
| 80021 Takuya | takuya | 367 | takuya.tga, 512 × 512 RGBA |
| 80022 Koichi Kimura | kouichi head | 7.588 | kouichi.tga, 2.048 × 2.048 RGB |
| 80023 Cleiton | Hiro Head | 940 | headhiro.tga, 1.024 × 1.024 RGB |

En Cleiton también se encontró Hiro bag bajo Bip01 Spine1. En Koichi la cabeza cambió de transformación mundial en tres de las cuatro acciones. Los nombres internos no bastan para identificar al personaje. Para localizar una pieza conviene conservar el ID, el NIF, el nombre de malla y su padre.

En Takuya coexisten dos mecanismos. La malla rígida acompaña al hueso por jerarquía y las copias de taichi_costume43 en Up, Down y Shoes tienen cada una 1.013 entradas de partición con peso positivo en Bip01 Head. Esto último no identifica qué triángulos se ven como cara. Las entradas pueden repetir vértices. Ver pesos de cabeza por partición (`tamers-influencia-cabeza.tsv`) y comparación de las copias (`montaje-duplicados.tsv`).

## Alcance de la comprobación

Se analizaron las bases y las cinco piezas de 23 tamers. Los 252 registros de movimiento (`tamers-rigidos.tsv`) corresponden a mallas de la base con UV y sin NiSkinInstance, repetidas por acción. Todos los modelos tienen al menos una, incluidos ojos y accesorios. Las columnas de cambios cuentan muestras distintas de la inicial, sin umbral visual. La columna de ocultación refleja el estado al recorrer la jerarquía antes de animar.

En las 179 geometrías con UV (`tamers-textura-base.tsv`), 161 enlaces al mapa base expusieron datos persistentes de renderizado. Los otros 18 corresponden exclusivamente a 80021, 80022 y 80023. Se resolvieron con siete TGA externas (`tamers-texturas-externas.tsv`) en las carpetas de los modelos. Las siete se decodificaron completas en memoria. Se verificó formato, dimensiones y canales. Para los enlaces con datos persistentes, encontrar otro archivo candidato en el índice no determina cuál elige el cliente. El recuento cubre el mapa base, sin afirmar cobertura de todos los canales.

## Qué elige el cliente al vestir al personaje

En client-v487-source/LibProj/CsGBChar/04_PartObject.cpp, líneas 185–276 y 794–920, la ruta sin traje consulta las cinco ranuras. Con ID de equipo cero usa Head, Up, Hand, Down y Shoes. Con equipo consulta el nombre NIF de la tabla de ítems. Si la categoría no corresponde al modelo durante la carga inicial, puede volver a la pieza básica. La rama de traje se procesa aparte. No se observó el equipo de una cuenta en ejecución.

En ModelDataMng.cpp, líneas 398–495, CostumeCategory distingue la categoría común 2601, grupos 2602–2605 y casos individuales 2606–2617. Las listas de género de esa versión usan códigos explícitos. No se deben deducir de la ficha inglesa. CostumeCategory_DProject admite además la categoría 2602 para personajes Adventure, mientras la selección visual examinada llama a CostumeCategory. Que el equipo se admita y que su modelo se muestre son comprobaciones distintas.

## Prueba pendiente en cliente aislado

Con el equipo registrado, comparar la base de Takuya sola, la base con las piezas por defecto y la base con un traje compatible. Seguir por separado la malla takuya, los dos ojos y taichi_costume43. Revisar si las copias coincidentes se dibujan simultáneamente y si las texturas RGBA conservan su transparencia. No se modificó el cliente ni se generaron modelos o animaciones.
