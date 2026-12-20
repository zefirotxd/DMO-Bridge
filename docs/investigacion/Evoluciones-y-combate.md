# Evoluciones, proyectiles e impactos

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se cruzaron DigimonEvo.bin, Digimon_List.bin y Skill.bin del Pack03 inglés con Model.dat, el índice de Pack01 y las [acciones medidas en Gamebryo](Digimon-en-movimiento.md). Se examinó el código local de v487. No se ejecutaron combates, cinematográficas ni operaciones de servidor.

## Cómo cambia de forma un Digimon

Hay 161 familias (`evo-familias.tsv`), 795 registros de forma (`evo-formas.tsv`) y 617 ID distintos. Todos tienen ficha de Digimon. Un ID puede aparecer en varias familias. Dentro de cada familia las ranuras y los ID de forma son únicos. Se encontraron 1.716 enlaces (`evo-enlaces.tsv`), de los cuales 1.084 ocupan las primeras ocho posiciones de avance y 632 la novena, reservada al retorno.

En 1.704 enlaces el ID de destino coincide con la forma de la ranura indicada. Los otros 12 requieren revisión. En la familia 31019, por ejemplo, la forma 41021 apunta a 75003 en la ranura 6, pero allí está 71045. Hay también destinos cero y enlaces desde la ficha 99999, Digimon Empty. No se corrigieron automáticamente. Una discrepancia puede corresponder a una reserva o a datos de otra versión.

En la familia de Agumon 31001, la primera forma apunta a GeoGreymon 41004, RizeGreymon 51007 y ShineGreymon 61011. El paso hacia GeoGreymon ilustra por qué hacen falta dos modelos. El origen tiene la acción 901701 de 1,333 s. El destino tiene 901702 de 1,667 s. El cliente modifica la transparencia y cambia el KFM con las piezas pendientes. La duración de la escena depende también de sus pausas y temporizadores.

### Transformaciones conjuntas

En DProject/Digimon.cpp, líneas 1033–1044, el cliente selecciona 901703 cuando el destino tiene tipo de chipset y además una misión de apertura o árbol Jogress de valor 2. En los demás casos de esa ruta selecciona 901701. La rama común cambia el KFM y solicita 901702 alrededor de las líneas 1434–1437.

Al aplicar esa condición a la forma de destino de cada familia, 187 enlaces de avance coincidentes son candidatos a 901703. En 99 se midió la acción y en 88, correspondientes a 45 orígenes, no aparece en el muestreo. Hay que comprobar qué variante se selecciona al ejecutar el cliente. La columna de inicio es una predicción por destino. No se verificó el recorrido inverso con esa regla. La duración de 901702 se ofrece como inventario del destino, sin presuponer que toda rama la reproduce.

Un guion en las duraciones significa que no hubo medición. Por ejemplo, Coredramon Green 41016 quedó fuera del ensayo completo aunque su archivo de 901702 sí está indexado.

### Diferencias entre el binario y el código

El bloque de familias consume exactamente los 262.696 bytes de DigimonEvo.bin, con registros de 328 bytes. El lector de CDigimonEvolution.cpp intenta leer después otro contador de evolución de batalla. En esta entrada no quedan bytes para ese contador. No se interpretaron datos de la entrada siguiente.

DigimonEvolveObj.h declara tres posiciones de socios. En las cinco familias que contienen la forma 71118, el contador indica cuatro y el entero final contiene el cuarto ID esperado de entre 33001, 33002, 33003, 33005 y 45159. También hay dos enteros finales distintos de cero con contador cero. Se conserva el campo como EnteroFinal sin afirmar que el ejecutable lo use. La rama opcional de pruebas que agrega 990001 a la familia 31011 no se incluyó en el inventario del paquete.

## Cómo se programa un impacto

Se cruzaron las 1.421 referencias de habilidad que tenían una ficha Skill y una acción activa del mismo orden. La ruta de DProject/network/cCliGameReceive.cpp, líneas 3107–3165, selecciona ATTACK_SKILL1 más el índice de habilidad para Digimon. LibProj/CsGBChar/11_LoadSequence.cpp, líneas 221–232, cuenta como marcas de ataque los eventos de tipo 3 con índices 0, 1 y 2. Los índices 100, 101 y 102 corresponden al inicio, archivo y final del ataque a distancia. Los sonidos se registran aparte.

| Tipo de la ficha | Con evento de proyectil 101 | Sin evento 101 | Total |
|---|---:|---:|---:|
| 1 | 13 | 1.007 | 1.020 |
| 2 | 339 | 62 | 401 |

En la ruta analizada solo el tipo 2 suma tiempo de vuelo. Para una marca de tiempo local t, el cliente divide t por el factor de velocidad de animación. Después suma (√(v² + 2ad) − v) / a para el tipo 2, con distancia horizontal d, velocidad inicial v y aceleración a. El modo de batalla puede alterar esos factores. Las columnas Vuelo500 y Vuelo1000 usan distancias ilustrativas en unidades del juego, sin modificadores. Ninguna de las 401 referencias de tipo 2 tenía aceleración cero. Fuentes locales adicionales en AniProperty.cpp, CalEventTime, y AttackProperty.h, CalRangeHitTime.

* **Agumon, Baby Flame 3100111.** El proyectil figura en 0,882 s y la marca de impacto en 0,902 s. La ficha es de tipo 1. Esta ruta no añade tiempo de vuelo aunque haya un proyectil visible.
* **Renamon, Touhakken 3100611.** Es de tipo 2, con velocidad 1.000 y aceleración 2.500. El proyectil figura en 1,385 s y los impactos en 1,500, 1,558 y 1,712 s. A 500 unidades el vuelo añade 0,348 s. Con factor de animación 1, el primer impacto calculado queda en 1,848 s. A 1.000 unidades queda en 2,080 s.
* **Astamon, Hellfire 5215521.** Se contaron 22 marcas de ataque en la acción 901312 de tres segundos. Es el máximo del cruce. No equivale a 22 resultados de daño confirmados por el servidor.

En 40 referencias con acción activa no se encontraron eventos en el inventario de Model.dat. Se conservaron como casos pendientes. Se contaron 6.335 usos de NIF en 2.128 rutas diferentes. En 6.318 usos se había comprobado la cabecera Gamebryo y en 17, correspondientes a diez rutas, faltaba una entrada por el nombre probado. La comprobación de cabecera no garantiza reproducción visual.

Marcas y tiempos por habilidad (`combate-marcas.tsv`) · Referencias de efectos por acción (`combate-efectos.tsv`) · Habilidades que quedaron fuera del cruce y casos incluidos (`digimon-habilidades.tsv`)
