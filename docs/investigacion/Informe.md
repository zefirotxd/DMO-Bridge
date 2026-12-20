# DMO v487 · Qué necesita cada tipo de recurso

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

**Decimoquinta pasada** · [Escritura directa con Gamebryo](Escritura-directa.md) · Comparación de NIF (`sdk-nif.tsv`) · Acciones comprobadas (`sdk-acciones.tsv`)

**Decimocuarta pasada** · [Prueba de ida y vuelta por Blender](Blender-ida-y-vuelta.md) · Comparación de seis NIF (`blender-prueba.tsv`) · Movimiento de Agumon y Masaru (`blender-movimiento.tsv`)

**Decimotercera pasada** · [Materiales y partículas de combate](Materiales-de-combate.md) · Inventario de 2.118 efectos (`fx-resumen.tsv`)

**Duodécima pasada** · [Evoluciones, proyectiles e impactos](Evoluciones-y-combate.md) · Enlaces entre formas (`evo-enlaces.tsv`) · Marcas de combate (`combate-marcas.tsv`)

**Undécima pasada** · [742 actores Digimon, habilidades y monturas](Digimon-en-movimiento.md) · Resultados por modelo (`digimon-ensayo.tsv`)

**Décima pasada** · [Equipamiento por personaje y accesorios Digimon](Equipo-por-personaje.md) · Cobertura de los 23 tamers (`equipo-por-tamer.tsv`)

**Novena pasada** · [Cabezas, mallas rígidas y texturas externas](Cabezas-y-texturas.md) · Mediciones por acción (`tamers-rigidos.tsv`)

**Octava pasada** · [Montaje y movimiento de las piezas](Montaje-y-deformacion.md) · Piezas idénticas (`montaje-duplicados.tsv`)

**Séptima pasada** · [Pruebas de movimiento y piezas de los 23 tamers](Prueba-de-tamers.md) · Resultados por modelo (`tamers-prueba.tsv`)

**Sexta pasada** · [Paquetes, prioridades y diferencias con la extracción](Paquetes-y-prioridad.md) · Atlas de los 153 mapas (`Atlas-Pack01-Pack03.zip`) · Tamers en Pack01 (`pack01-tamers.tsv`)

Las ausencias indicadas en las primeras cinco pasadas corresponden a las copias examinadas. Para comprobar disponibilidad en los paquetes locales, consultá la sexta pasada.

**Quinta pasada** · [Efectos, texturas e iluminación](Efectos-y-luces.md) · [Qué falta para una aplicación nueva](Aplicacion-nueva.md)

**Cuarta pasada** · [Animaciones, eventos y pruebas de carga](Animaciones-y-eventos.md) · Cronología de tres acciones (`Cronologia.png`) · Resultados por actor (`carga-actores.tsv`)

**Tercera pasada** · [Objetos, navegación y portales](Objetos-y-navegacion.md) · Plano de Odaiba (`Odaiba-208.png`) · 121 planos por ID (`Planos-por-ID.zip`)

**Segunda pasada** · [Huesos, pesos, monturas, efectos y estructura de terrenos](Analisis-estructural.md). Incluye la lectura de los 206 CSP y de los datos internos de 114 terrenos.

Investigación local del 19 de diciembre de 2026. Se examinaron archivos y código en modo lectura. No se ejecutó el juego ni se modificaron paquetes, tablas, modelos, servidor o aplicación.

## Resultado principal

Un tamer se ensambla durante la carga. Una prenda debe deformarse con el esqueleto del personaje y poder quitarse para volver al cuerpo base. Un Digimon se resuelve por su ID de modelo y puede cambiar de presentación al evolucionar o montar. Un NPC, incluso si representa a la misma criatura, puede usar otro esqueleto, otras secuencias y otra ficha. La extensión del archivo por sí sola no determina su función.

| Evidencia | Tamer Masaru | Agumon compañero | Agumon NPC |
|---|---|---|---|
| ID en Model.dat | 80001 | 31001 | 93306 |
| KFM | 0080001_masaru.kfm | 1031001_Agumon.kfm | 0093306_Agumon.kfm |
| NIF y raíz | masaru_base.nif · Bip01 | Agumon.nif · Bip01 | 0093306_Agumon.nif · Scene Root |
| Escala, alto, ancho registrados | 1 / 1,88 / 0,4 | 0,833 / 1,17 / 0,39 | 1 / 1,2 / 0,56 |
| Acciones KFM con KF localizado | 46 de 48 | 20 de 20 | 3 de 3 |
| Secuencias en Model.dat y eventos | 34 y 28 | 23 y 64 | 3 y 0 |

Los valores de tamaño son campos del cliente. La equivalencia con metros de Blender sigue abierta. Los recuentos del KFM y de Model.dat pueden diferir en ambos sentidos. Hay que cruzar los ID de secuencia y comprobar qué pide cada estado.

## Qué necesita un tamer

1. **Identidad.** En el ejemplo, TamerList.bin registra 80001 como Marcus Damon, tipo 1, grupo Savers y habilidades 19, 20, 21, 0, 0. Model.dat dirige el mismo ID a la carpeta Masaru. No se debe deducir la ruta del nombre visible. Hay cinco posiciones para habilidades. Hiro, Ruli y Kiyoshirou tienen las cinco en cero en esta tabla, mientras que Takuya ocupa las cinco. Para un alta jugable hay que comprobar también selección, creación, habilidades, datos del servidor y persistencia.
2. **Base animada.** Resolver el KFM, su NIF, la raíz declarada y las referencias KF. Hikari usa Scene Root y Takeru usa takeru.nif. No imponer Bip01 ni el sufijo _base. En Masaru el NIF base contiene nodos, controladores, geometría y colisión. La tabla de bloques de Up.nif añade NiSkinInstance, NiSkinData y NiSkinPartition.
3. **Cuerpo sin equipo.** El cargador toma la carpeta del KFM. Para Head, Coat, Glove, Pants y Shoes resuelve respectivamente Head.nif, Up.nif, Hand.nif, Down.nif y Shoes.nif. Las cinco piezas están en los 12 directorios con base localizada. Al importar desde Blender hay que conservar nombres de huesos, jerarquía, pose de enlace, pesos y transformaciones relativas. El cliente busca cada hueso por nombre en el árbol base y reasigna la referencia si lo encuentra. Una prenda puede abrir correctamente por separado y deformarse mal al equiparla.
4. **Equipo y traje.** Para una pieza equipada se usa el campo s_cNif del ítem y la extensión .nif. Hay reglas de categoría y sustitución para Costume. Masaru tiene 44 archivos Costume*.nif, Joe tiene uno. No hay evidencia de que un personaje nuevo necesite 44 trajes. Probar cada ranura, traje completo, ocultación, retirada y restauración. Aura, Digivice y XAI tienen rutas de efectos específicas según configuración. Revisar también los archivos digi_clock cuando corresponda.
5. **Movimiento y acciones.** Los 12 casos anteriores comparten 43 IDs con KF localizado. Incluyen reposo, recoger, sentarse y levantarse, carrera, fatiga, muerte, cartas, gestos y varias posturas de montura. Es una referencia empírica, no un mínimo obligatorio del motor. Para Masaru, 901105 recoge, 901202 corre, 901204 corre fatigado y 901311 usa skill01. No exigir caminar 901201 a todos los tamers. Ver matriz de acciones (`comparacion-tamers.tsv`), donde un guion indica que el KFM no declara ese ID y AUSENTE indica una referencia sin archivo local.
6. **Presentación y tiempos.** En Masaru aparecen 0080001_masaruL.tga y 0080001_masaruS.tga. Verificar sus usos en selección e interfaz. El evento de recogida dispara system\\itemget03.nif en 0,262 y la habilidad 901311 referencia masaru\\Skill01_Eff.nif en 0. La carrera registra dos pasos en 0,176 y 0,548. Si se cambia la duración de una acción, revisar los tiempos junto con animación, sonido y efecto.

**Cobertura comprobada.** Model.dat y el enum de referencia del servidor contienen 80001–80023. La copia inglesa de TamerList.bin contiene 80001–80021 y luego nueve emociones. Faltan en esa tabla las fichas 80022 y 80023. En el árbol extraído se localizaron 13 KFM de tamer. Para 80011, 80012 y 80016–80023 no se localizó el KFM indicado. Para 80013, Henry/Jyenrya, hay KFM pero faltan su base, las cinco piezas y 44 de 48 referencias KF. Es un mal patrón para empezar. En los otros 12 faltan localmente las mismas dos referencias, 901231 y 901232, Ride_idle_arms_cross.kf y Ride_run_arms_cross.kf. No se ha acreditado su ausencia en el PF ni un fallo durante el juego.

## Digimon, monturas, NPC y monstruos

**Digimon.** Se leyeron los ID, modelos y nombres de 775 fichas de Digimon_List.bin. En 57 difieren ID y modelo. La ficha 31044 utiliza 31043 y Culumon 21138 utiliza 92102 bajo Npc. De las 775 fichas, 627 llegan a un KFM local, 137 a una ruta no localizada y 11 no enlazan con un ID de Model.dat. No inventar el nombre del KFM rellenando el ID con ceros. Para una forma nueva revisar DigimonEvo.bin, Skill.bin, efectos de evolución, atributos, dimensiones, desplazamiento, ataques, daño, muerte y datos del servidor. La disponibilidad de un KF no habilita una habilidad.

**Combate.** De 596 KFM de la carpeta Digimon, 566 tienen base y todas sus referencias KF localizadas. En Agumon el ataque 901301 presenta E_NAtt y S_Att_H en 0,383. Al correr coinciden el segundo sonido de pisada y system\\footstep.nif en 0,670. Son marcas del cliente. No prueban cuándo el servidor aplica daño. Las secuencias de monstruo contemplan inicio, bucle y uso. Un enemigo necesita además su definición y aparición en Monster.bin y MapMonsterList.bin.

**Montura.** Ride.bin contiene 171 registros. El cliente diferencia las acciones 901211 y 901212 del Digimon de los pares de postura y movimiento del jinete. Revisar cambio de modelo, tipo, velocidad, requisitos, posición, giro y escala con ambos actores. Cinco filas de tipo 10 corresponden a 71049, 71088, 71120, 75720 y 75909. El switch de reposo en Digimon.cpp, alrededor de la línea 695, cubre 1–9 y llega a una aserción en el caso predeterminado. Es un riesgo de versión. La relación del tipo 10 con 901231/901232 es una hipótesis. El campo declarado como ritmo presenta el patrón entero 242632 en 170 filas. Se conservó sin interpretarlo como velocidad útil.

**NPC.** Hay 243 KFM en Npc, 236 con base y todos los KF localizados. MapNpc.bin aporta 2.737 filas con ID de NPC, mapa, X, Y y rotación. La colocación es independiente de la malla. Comprobar diálogo, comercio o misión por separado. El Agumon NPC de la comparación tiene tres acciones y ningún evento en Model.dat.

## Objetos, escenarios y navegación

| Familia | Observación y consecuencia práctica |
|---|---|
| Decoración y estructuras | Map contiene 3.114 NIF, incluidos terrenos y efectos. Preservar transformación, propiedades de usuario y referencias. El código distingue sombra, niebla, luz, transparencia de cámara, colisión de cámara, portal y objeto de tabla. |
| Objetos animados | Hay 36 KFM bajo Map. La puerta 04_WireDoor usa 0 cerrado, 1 abrir y 2 abierto. Verificar también qué activa la transición y cuándo se puede atravesar. |
| Ítems | De 87 NIF en Item, 85 declaran NiCollisionData y siete NiParticleSystem. Un objeto visual del suelo, su icono, la ficha de inventario y la prenda equipada son recursos distintos. |
| Indicadores | Entre los 46 NIF de EtcObject hay MovePoint, QuestArrow, marcadores de objetivo y daño. Revisar orientación, transparencia, escala y visibilidad según estado. |
| Efectos | De 2.643 NIF bajo Effect, 1.795 declaran NiParticleSystem y 2.611 NiAlphaProperty. Un efecto puede incluir geometría, controladores y materiales sin partículas. |

**Ejemplo trazable.** El mapa 1 usa Data\\Map\\RealWorld\\town1\\DATS\\DATS_001.nif, dimensiones de tabla 60000 × 60000, música Real_dats_center.mp3 y una fila en MapNpc. El mapa 3 también figura como Dats Center, pero apunta a otra ruta y tiene 47 filas. Usar ID y ruta para escoger una prueba. De 153 entradas de MapList.bin, 121 tienen NIF y XML disponibles, correspondientes a 88 rutas distintas al normalizar mayúsculas. Otras 32 carecen de ambos en esta extracción.

El cargador abre el NIF, lee datos adicionales y construye la malla de PathEngine con el XML homónimo cuando el sistema está activo. En DATS_001 existen además _BM, _AM, _SM, _EM y _SMorg en CST, un EMR y un TGA. Hay ramas distintas de carga para juego y herramientas. El archivo 04.XML de DatsUnderground declara mesh 5.8 con mesh3D y vértices. Para objetos, SetObjPath consulta el CSP y, cuando falta, examina propiedades y colisión con tratamiento especial de portales. La colisión de cámara, la geometría visible y el tránsito deben probarse individualmente. No generar un XML por simple triangulación sin validar la escala y conectividad.

Conservar MapObject.bin, MapPortal.bin, MapRegion.bin, MapMonsterList.bin, MapNpc.bin, MapCharLight.bin y TableObj.bin durante una prueba visual. No se ha reconstruido la escritura de CST, EMR, CMI, CSP ni las reglas completas de aparición o portales.

## Materiales, Blender y validación

El proyecto incluye Gamebryo 2.3. Los 890 KFM declaran 2.2.0.0b. De 22.233 archivos NIF, KF y CST, 22.232 declaran Gamebryo 20.3.0.9. Effect\\Belphemon_ragemode\\Idle.kf comienza con firma DDS. Cake.nif y Cake.kf requieren revisar el orden de bytes, por lo que sus tipos se marcaron con interrogación. No renombrar ni reparar por extensión.

Hay NiPersistentSrcTextureRendererData en 1.074 NIF de tamer, 604 de Digimon y los 87 de Item. No basta buscar un DDS junto a cada modelo. Revisar datos internos, NiSourceTexture, UV, material, alfa, profundidad y controladores. En Map aparecen 4.786 DDS externos. Estas cifras indican presencia de tipos de bloque, no que cada textura se haya decodificado o renderizado.

| Desde Blender | Tratamiento propuesto y comprobación pendiente |
|---|---|
| Malla, normales, UV, colores y transformaciones | Comparar con NiTriShape o NiTriStrips del patrón. Medir ejes, escala, pivote, costuras y normales con un objeto asimétrico. |
| Armature, pesos y acciones | Mantener nombres y pose de enlace. Verificar particiones, huesos y destinos reales de KF. Reconstruir KFM y eventos con los ID originales. |
| Materiales y nodos procedurales | Hornear texturas cuando proceda. Reconstruir propiedades de Gamebryo, mezcla, recorte y profundidad. Contrastar bajo la misma luz en el cliente. |
| Partículas, luces, restricciones y simulaciones | Evaluar horneado de movimiento y reconstrucción con controladores compatibles. No se ha demostrado equivalencia directa. |
| Terreno, interacción y navegación | Preservar metadatos y tablas. Verificar trayectos, cámara, portal, NPC y retorno al mapa por separado. |

**Primera prueba propuesta, aún sin ejecutar.** En una copia aislada, registrar primero a Masaru sin cambios y comprobar qué recursos resuelve realmente. Repetir con una sola modificación visual de Up.nif manteniendo esqueleto, KFM, eventos y tablas. Comparar selección, reposo, carrera, sentado, cambio de chaqueta, traje, retirada y reconexión. Registrar capturas, errores y diferencias respecto al control. Para objetos, repetir con una decoración sin cambiar pivote ni colisión y recorrer el mismo trayecto. Para Digimon usar Agumon 31001 y revisar pisadas, ataque, impacto y retorno a reposo. Probar la montura tipo 10 aparte. El criterio es que la única diferencia sea la prevista y que restaurar la copia reproduzca el control.

## Alcance, fuentes y anexos

Se inventariaron 33.713 archivos de client/Data/Import/Pack01/Data. Se cruzaron con extrator de pack/Pack03/Data/Bin/English y el código de client-v487-source. Son fuentes locales potencialmente de revisiones distintas. El Model.dat extraído y el de build-mapas coinciden por SHA-256. No se cotejó cada entrada con los contenedores HF/PF activos. La referencia odmo-legacy no acredita la configuración del servidor en ejecución.

Model.dat se recorrió hasta el byte 6.923.320. Tras el contador se leyeron cabeceras de modelo de 196 bytes, secuencias de 16, eventos de 192 y shaders de 68. Resultaron 769 registros con ruta Digimon, 294 Npc y 23 Tamer. Se contrastaron las rutas KF con su longitud binaria y el ID precedente. Las 13.946 referencias detectadas coinciden en cantidad con lo declarado por cada KFM. No se validaron todas las curvas ni transiciones. El 1 en las columnas de presencia significa archivo localizado en la ruta extraída, el 0 ausencia local y el guion falta de asociación.

**Código de referencia** bajo client-v487-source/LibProj

- CsGBChar/04_PartObject.cpp, líneas 110, 149–182, 697–729 y 864–919. Carpeta, carga, huesos y piezas.
- CsGBChar/ModelData.h, ModelDataMng.cpp y AniProperty_Sequence.h. Registros, lectura e ID de acción.
- CsFileTable/Tamer.h, TamerMng.cpp, Digimon.h, Ride.h, MapListMng.cpp y MapNpc.h. Estructuras de tablas.
- CsGamebryo2.3/CsGBTerrainRoot_SaveLoad.cpp, CsGBObjectResMng.cpp desde 1155 y CsGBObject_UserDefine.h. Terreno, navegación y propiedades.
- En DProject, Tamer.cpp y Digimon.cpp. En odmo-legacy, CharacterModelEnum.cs y CharacterModelBehavior.cs. Son referencias de comportamiento, no una ejecución.

**Anexos de consulta** en formato TSV, texto UTF-8 separado por tabulaciones

- Fichas de tamer (`fichas-tamer.tsv`) · Piezas y trajes por carpeta (`tamers.tsv`) · Acciones lado a lado (`comparacion-tamers.tsv`)
- Digimon y modelos (`digimon.tsv`) · Monturas (`monturas.tsv`) · Mapas (`mapas.tsv`) · Posiciones NPC (`npc-en-mapas.tsv`)
- Inventario (`inventario.tsv`) · Tipos de bloque (`flujos.tsv`) · KFM (`gestores.tsv`) · Referencias KF (`acciones.tsv`) · Model.dat (`modelos.tsv`) · Eventos (`eventos.tsv`)
