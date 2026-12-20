# Digimon en movimiento

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se crearon los 742 actores clasificados como Digimon que tenían KFM, base y todas las referencias KF localizadas en Pack01. Es un conjunto de modelos que también incluye objetos de evento, jefes y variantes. Las 775 fichas inglesas de Digimon_List.bin forman un conjunto distinto. Se usó Gamebryo 2.3 sin ejecutar el juego, precargar texturas ni abrir un dispositivo gráfico.

## Esqueleto y acciones

| Modalidad | Actores | Acciones activas en nueve muestras | Con cambios locales |
|---|---:|---:|---:|
| Actualización de la escena por el SDK | 723 | 14.861 | 14.782 |
| Controladores de transformación aislados | 19 | 462 | 404 |
| Total | 742 | 15.323 | 15.186 |

En 735 bases se encontraron geometrías con skin. Las 50.630 referencias óseas examinadas encontraron un nombre correspondiente en su propia base. Esa comparación no valida pesos ni unicidad de nombres. En 2.293 acciones se contaron 12.385 pistas con interpolador y nombre de destino que no se encontró en la base. Una pista sin destino puede coexistir con movimiento en otros nodos.

Para cada acción se reinició NiActorManager, se solicitó el ID del KFM y se tomaron nueve muestras desde cero hasta ocho novenos de la duración. Se contó cualquier cambio de transformación local de los destinos encontrados respecto de la primera muestra. En 137 acciones no hubo cambios con este criterio. Solo Darktower 16042 y Deathx_Egg 16056 carecieron de cambios en todas sus acciones. No se evaluaron cambios de materiales o partículas con esa métrica.

### Límite de la prueba aislada

En 19 casos la sonda se interrumpió durante la actualización de la raíz, después de crear el actor. Se reprodujo el fallo por etapas. Al actualizar únicamente el gestor de controladores y las clases de transformación, incluidas las de varios destinos, y recalcular la transformación mundial de cada nodo, los 19 completaron el muestreo. No se identificó el controlador concreto que explica la interrupción. No se infiere que el cliente falle.

Como control, en Agumon 31001, Renamon 31006 y Drimogemon 31028 coincidieron los registros de acciones y anclajes de ambas modalidades. Las mediciones finales usan la escena completa para esos tres. Actualizar únicamente el gestor sin los controladores de transformación no reprodujo el movimiento y se descartó como prueba de pose.

Resumen de actores (`digimon-ensayo.tsv`) · Acciones, KF y eventos (`digimon-acciones.tsv`) · Pistas sin destino (`digimon-pistas.tsv`) · Primera ejecución (`digimon-procesos.tsv`) · Prueba de transformaciones y controles (`digimon-transformaciones.tsv`)

## Habilidades

En las 775 fichas de Digimon_List.bin se examinaron las cuatro ranuras de CsDigimon y se encontraron 1.616 referencias no nulas, correspondientes a 1.361 ID distintos. El primer bloque de Skill.bin contiene 6.164 registros de 736 bytes. Las fichas de Digimon ocupan 572 bytes y el primer par de ID de habilidad y nivel previo está a 396 bytes del inicio del registro. Las cifras corresponden a estos archivos locales.

El código de AniProperty_Sequence.h enumera ATTACK_SKILL1 a ATTACK_SKILL4 como 901311 a 901314. Se cruzó cada ranura con la acción candidata del mismo orden. En 1.424 casos se activó, en 166 el actor probado no declaró ese ID y en 26 el modelo quedó fuera del ensayo. Los jefes también cuentan con secuencias específicas. La ausencia del ID candidato no demuestra que la habilidad sea inutilizable.

* En 1.610 referencias se encontró ficha de habilidad. Las seis sin coincidencia son 5102411 de SkullGreymon, 6103021 de BanchouLeomon (Raid Boss) y 6900611, 6900621, 6900631 y 6900641 de ImperialDramon FighterMode Minor.
* Agumon 31001 proporciona un control sencillo. Baby Flame 3100111 se corresponde por ranura con 901311, de 1,4 segundos y seis eventos. Spitfire 3100121 se cruza con 901312, de 2,333 segundos y ocho eventos. Se contaron las marcas de Model.dat sin ejecutar daño, audio ni efectos.
* Skill.bin contiene dos registros con ID 8002131, Hiro Passive(No) y Leadership s Kanbara(Va). Ninguna de las cuatro ranuras estudiadas de Digimon usa ese ID. Una importación que sobrescriba filas repetidas perdería información.

Cruce por ficha, habilidad y acción candidata (`digimon-habilidades.tsv`)

## Monturas

Las 171 filas de Ride.bin apuntan a 169 modelos candidatos distintos. Se usó el modelo de cambio si estaba indicado y, en su defecto, el modelo de la ficha. En 170 filas se encontró el nodo exacto ride, incluidas 61 que antes carecían de copia extraída. En las 170 cambió su posición mundial en las dos acciones 901211 y 901212. Se midió la distancia máxima desde la posición inicial en nueve muestras, sin añadir un jinete ni desplazamiento externo del juego.

Los Digimon 61037 y 61074 remiten a 62037 y 62074. Estos dos modelos solo declaran las dos acciones de montura. Exigir reposo y carrera ordinarios descartaría ambos por error.

La excepción es Gallantmon Awakend 67001, tal como se escribe en la ficha inglesa. No indica modelo de cambio. En Dukemon_Re.nif no se encontró ride y el KFM no declara 901211 ni 901212. GetRidePos en DProject/Digimon.cpp devuelve la posición del personaje si no encuentra el nodo. Queda pendiente comprobar en el cliente si se selecciona otra variante o se aplica ese comportamiento.

Entre todos los actores ensayados hubo 208 con nodo ride. La presencia del nodo por sí sola no acredita que exista una ficha de montura habilitada.

Las dos acciones por montura (`digimon-monturas.tsv`) · Posiciones y desplazamientos en todas las acciones con asiento (`digimon-asientos.tsv`) · Tabla original de monturas (`monturas.tsv`)
