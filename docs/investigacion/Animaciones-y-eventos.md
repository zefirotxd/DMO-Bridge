# Cómo sincroniza DMO una animación con sus efectos y sonidos

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Cuarta parte del [informe v487](Informe.md). Se examinaron los archivos de Pack01 y el código del cliente. Las pruebas de carga y muestreo se realizaron con el SDK local de Gamebryo 2.3 en procesos temporales, sin abrir el juego ni modificar los originales.

**Conclusión para Blender.** Para conservar una habilidad hay que identificar el modelo, el ID de acción, el archivo KF y su índice interno. Después hay que comprobar la duración y volver a revisar los eventos de Model.dat. Poner una marca de disparo en la línea de tiempo de Blender no basta para generar el proyectil en este cliente.

!Cronología de Masaru, Agumon y Renamon (`Cronologia.png`)

## 1. Qué lee el cliente

1. NiActorManager toma el archivo y el índice del KFM. NiControllerSequence selecciona el objeto de ese índice en el flujo KF. En los 890 KFM hay 13.946 asociaciones. En 108 el índice es distinto de cero.
2. CsC_LoadSequence::Init omite secuencias que el actor no pudo cargar. Para las restantes comprueba mediante una aserción que el inicio sea cero, copia final y ciclo y ejecuta SetTextKeys(NULL).
3. ApplyModelData busca el mismo modelo e ID de secuencia y añade contador de bucles, eventos y shaders. La ruta analizada corresponde a personajes. No se ha comprobado que una puerta u otro objeto use la misma lógica de eventos.
4. En AniProperty_Sequence.cpp se avanza el reloj de la acción y se recorren en orden las marcas alcanzadas antes de tratar el fin del ciclo. Un evento ligeramente posterior al final podría alcanzarse en el fotograma que cruza ese límite. Las cifras de este informe son tiempos locales y no predicen por sí solas el tiempo de reloj, el impacto en servidor ni el aspecto final.

### Ejemplos

**Masaru, 80001, acción 901311.** El clip dura 2 s y solo contiene start y end. Model.dat añade masaru/Skill01_Eff.nif en cero y tres registros en 1,095 s, dos de sonido y E_NAtt. La ruta del efecto está disponible. El KF Masaru_Skill01_Attack.kf es otro recurso, con una marca effect en 0,4667 s. Elegirlo por similitud de nombre cambiaría la acción.

**Agumon, 31001, acción 901311.** El clip dura 1,4 s. El KF contiene Shoot en 0,900 s. La tabla indica inicio de ataque a distancia y efecto de proyectil en 0,882 s. En 0,902 s figuran sonido y efecto de choque. El registro del proyectil tiene desplazamiento (−8, −33, 65), escala 6 y fundido 0,15. Sus tres referencias NIF apuntan a Agnimon y no se localizaron por ruta directa. Existe Agumon/Babyframe.nif, pero no se demostró que sustituya a esos tres recursos. No corregir las rutas basándose en el nombre de la especie.

**Renamon, 31006, acción 901201.** El KF repite un ciclo de 1,133333 s. Las pisadas están en 0,596, 1,308, 1,952, 2,615 y 3,279 s. Solo la primera cae dentro del ciclo. Es un buen caso para grabar varios pasos y contrastar el sonido con el contacto del pie antes de cambiar tiempos.

**NPC Bulletin_board.** Un mismo archivo KF contiene seis secuencias. Los índices 0 a 5 seleccionan board_idle, board_shk, board_idle_c, board_ask, board_yes y board_no. Una asociación que conserve únicamente el nombre del archivo perdería esa distinción.

**Puerta 04_WireDoor.** Sus acciones 0, 1 y 2 duran 3,333333 s cada una. Cerrada y abierta usan LOOP. La apertura usa CLAMP y queda en el extremo final. La activación del paso físico requiere una comprobación separada.

## 2. Cobertura de archivos y carga conjunta

De 13.823 archivos con extensión KF se abrieron 13.822. El restante, Effect/Belphemon_ragemode/Idle.kf, tiene firma DDS. Se leyeron 13.971 secuencias, todas con inicio cero, duración positiva y frecuencia 1. Hay 52 archivos con más de una secuencia. Se encontraron 3.919 secuencias LOOP y 10.052 CLAMP. Las 312 secuencias sin asociación en los KFM inspeccionados podrían tener otros usos.

| Grupo | KFM intentados | Actores abiertos | Acciones con secuencia cargada | De ellas, con algún nombre sin destino en la base |
|---|---:|---:|---:|---:|
| Tamer | 13 | 12 | 533 | 154 |
| Digimon | 596 | 595 | 11.865 | 1.886 |
| NPC | 243 | 240 | 1.259 | 133 |
| Mapa | 36 | 36 | 98 | 7 |
| Efecto y Dummy | 2 | 2 | 15 | 1 |
| Total | 890 | 885 | 13.770 | 2.181 |

Los cinco rechazos coinciden con NIF base no localizados en Jyenrya, Digivice04, Dracomon NPC, Impmon_tteok2 y Banchyo_RaidBoss. Juntos declaran 79 acciones. Entre los actores abiertos quedaron 97 referencias KF sin secuencia cargable. Abrir el actor no valida todas sus acciones. Scene Root puede ser la raíz del NIF mientras Bip01 es la raíz declarada para la animación.

**Control del validador.** El ejecutable existente TheBlender-Gamebryo devolvió KFM_MODEL_LOAD en ocho ejemplos. Se repitió la carga con cuatro configuraciones de una sonda independiente, manteniendo las mismas entradas. Con el módulo NiCollision activo abrieron los ocho tanto con precarga predeterminada como con precarga desactivada. Sin ese módulo fallaron los ocho en ambas variantes. NiCollision.h registra NiCollisionSDM. El archivo de compilación de TheBlender examinado no enlaza NiCollision.lib. Este control identifica una causa reproducible de falsos rechazos en la muestra. No se modificó el validador.

La consulta de transiciones por pares de acciones devolvió 271.284 resultados. Por tipo resuelto hay 269.208 CROSSFADE, 2.054 BLEND y 22 CHAIN. Se conservaron tipo almacenado, tipo resuelto y duración. El anexo no reconstruye las etapas internas de cada cadena.

Carga por actor (`carga-actores.tsv`) · Control de cuatro configuraciones (`controles-sdk.tsv`) · Clips e índices (`clips.tsv`) · Transiciones (`transiciones.tsv`) · Secuencias sin enlace (`secuencias-sin-enlace.tsv`)

## 3. Qué sucede cuando falta un nodo

Se compararon los nombres exactos de los destinos de pistas con el árbol base del NIF, antes de vestir al personaje. El segundo recorrido comprobó esos nombres mediante GetObjectByName en el actor cargado. Para las referencias sin destino se muestrearon las transformaciones locales en 61 instantes uniformes, incluidos los extremos. Se midió la diferencia máxima frente a la primera muestra, no el desplazamiento mundial ni la deformación final.

| Resultado por acción y nombre de nodo | Referencias |
|---|---:|
| Sin cambio apreciable en las muestras | 9.601 |
| Traslación, rotación o escala variable | 2.560 |
| Sin muestra de transformación aplicable | 272 |

Se usaron umbrales de análisis de 0,001 unidades de traslación, 0,1 grados y 0,0001 de escala. No son límites del motor. Una pista constante puede fijar una pose importante. Un movimiento muy breve puede quedar entre muestras. Las referencias cuentan combinaciones de acción y nombre, no huesos únicos.

- Masaru tiene 343 referencias sin nombre coincidente en la base. Ninguna superó esos umbrales. Su carrera declara diez destinos ausentes, entre ellos extremos de dedos y cabeza.
- En Mimi hay 293 referencias variables. Bone01 aparece en G_hand46 a G_hand49. Bone02 y Bone03 no se encontraron en los NIF de su carpeta. En Yoshino hay 22 referencias variables. Eyelid_Left y Eyelid_Left01 aparecen en Costume33.nif.
- En esos ejemplos, encontrar un nodo homónimo en una prenda no demuestra que se use como hueso de piel ni que el controlador llegue a vincularse después de vestir al actor. Conviene comparar la misma acción con la prenda puesta y retirada. No reasignar por parecido de nombres.

Se observaron 456.135 pistas NiBSplineCompTransformInterpolator y 384.027 NiTransformInterpolator. En el anexo de pistas, posición, rotación y escala cuentan puntos de control para splines o claves para interpoladores convencionales. Cero no excluye un valor constante. La muestra incluye tamers, ambos Agumon y objetos de mapa.

Nombres sin destino (`destinos-a-revisar.tsv`) · Movimiento muestreado (`movimiento-sin-destino.tsv`) · Cruce con prendas (`destinos-tamer.tsv`) · Pistas de ejemplo (`pistas-muestra.tsv`)

## 4. Eventos, efectos y sonido

Se recorrieron de nuevo los 6.923.320 bytes de Model.dat. Sus 11.746 entradas de secuencia contienen 33.969 eventos y siete registros de shader. Los eventos están en orden no decreciente dentro de cada secuencia. Conservar el orden de los que comparten tiempo, ya que el código consulta registros contiguos en ataques a distancia.

| Cruce con el KF indicado por el KFM | Eventos |
|---|---:|
| Dentro del intervalo con tolerancia de 1 ms | 26.479 |
| Posteriores al final en más de 1 ms | 34 |
| KFM no localizado | 6.797 |
| ID sin entrada en el KFM localizado | 627 |
| KF no localizado para una acción declarada | 32 |

Los 34 eventos posteriores corresponden a 12 acciones de 12 modelos de Digimon. Se midieron contra el KF legible, independientemente de que la base estuviera disponible. No se asumió que un evento sin referencia local sea obsoleto.

El tipo 1 corresponde a efecto de archivo, el 2 a sonido de archivo y los tipos 3 y 4 a eventos de efecto y sonido definidos mediante índice. Estos últimos también pueden incluir nombres de archivo. Al resolver literalmente bajo Effect y Sound se localizaron 8.142 de 11.463 referencias NIF y 11.543 de 12.008 de audio. Las demás requieren revisar paquetes y rutas de idioma. Son recuentos de usos repetidos. Las columnas de Vida a Borrado del anexo son los campos de cuatro bits de s_dwPlag, de menor a mayor, según 11_LoadSequence.h.

34 eventos posteriores (`eventos-posteriores.tsv`) · Todos los tiempos (`tiempos-eventos.tsv`) · Cruces pendientes (`eventos-revisar.tsv`) · Parámetros y archivos (`parametros-eventos.tsv`) · Contadores por secuencia (`secuencias-modeldat.tsv`) · Marcas nativas (`marcas-kf.tsv`)

## 5. Fuentes y comprobaciones pendientes

Fuentes bajo client-v487-source, con líneas de referencia para esta copia.

- Gamebryo2.3/CoreLibs/NiAnimation/NiActorManager.cpp desde 124 y 255, y NiControllerSequence.cpp desde 85. Apertura del actor y selección por índice.
- Gamebryo2.3/GB_Include/NiCollision.h, NiKFMTool.h, NiTimeController.h y NiBSplineTransformInterpolator.h. Registro y enumeraciones del SDK.
- LibProj/CsGBChar/11_LoadSequence.cpp desde 69, 95, 109 y 197. Lectura de tiempos, retirada de marcas y aplicación de eventos.
- LibProj/CsGBChar/AniProperty_Sequence.cpp desde 95, 02_AvObject_CallBack.cpp desde 128 y 347, 11_LoadSequence.h y 04_PartObject.cpp desde 697. Reloj, efectos, sonidos y montaje de prendas.

La comprobación en juego de mayor valor sería contrastar la carrera de Masaru con la de Renamon, revisar la gesticulación de Yoshino con Costume33 y observar el disparo de Agumon con los paquetes activos. Las pruebas locales acreditan lectura, coincidencia de nombres y variación de pistas. No certifican renderizado, sonido audible, tránsito ni daño aplicado por el servidor.
