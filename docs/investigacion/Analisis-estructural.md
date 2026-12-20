# Qué une las piezas de un tamer y qué hace transitable un escenario

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Segunda pasada de la [investigación v487](Informe.md). Se leyó el contenido de 7.826 NIF de Tamer, Digimon, Npc, Map, Effect, Item y EtcObject. Para la inspección se usaron sondas temporales de lectura compiladas con el SDK local de Gamebryo 2.3. No se exportó ningún recurso ni se alteró la instalación. No se ejecutó el cliente.

## 1. De la prenda al esqueleto

**Resultado.** Las 60 piezas básicas examinadas tienen piel y particiones. En 59, todos los nombres de hueso referenciados aparecen en la base del personaje. La excepción es Hand.nif de Ikuto. Declara dos extremos de dedos ausentes en la base, pero ninguno aparece en las paletas de pesos examinadas. Tratarlo como incompatibilidad fatal daría un diagnóstico injustificado.

Se usaron los 12 tamers con NIF base localizado. En cada carpeta se compararon los nombres de NiSkinInstance con los nodos de su propia base. Por cada nombre ausente se volvió a recorrer la paleta de las particiones para medir su influencia real.

| Grupo | Archivos | Con piel detectada | Con nombres ausentes | Con peso positivo en esos nombres |
|---|---:|---:|---:|---:|
| Cinco piezas por tamer | 60 | 60 | 1 | 0 |
| Costume | 276 | 276 | 1 | 0 |
| Otros NIF de esas carpetas | 715 | 708 | 25 | 9 |

De 46 combinaciones pieza–hueso ausente, nueve tienen peso positivo. Son L_up10 a L_up15 y L_up60 de Ikuto, G_hand52 de Masaru y L_up60 de Yoshino. En G_hand52, Bip01 L Finger0Nub participa en tres entradas con peso máximo 0,101828. En Yoshino hay una entrada de Scene Root:232 con peso 0,059640. Revisar estas prendas en movimiento antes de reasignar huesos. No se probó que causen defectos visibles.

### Masaru como control para crear ropa

| Pieza | Nombres de hueso distintos | Particiones | Máximo de influencias positivas por entrada |
|---|---:|---:|---:|
| Head | 3 | 1 | 2 |
| Up | 13 | 1 | 2 |
| Hand | 22 | 11 | 3 |
| Down | 6 | 1 | 3 |
| Shoes | 6 | 1 | 2 |

Up.nif usa masaru_up00.dds y la partición contiene 419 entradas. Ninguna de las cinco piezas difiere de la base en nombre de padre o traslación local de los huesos comparados. En el conjunto de 60 piezas, 11 presentan alguna diferencia de padre y ocho de traslación. Se comparó por nombre exacto y por componente local con tolerancia de 0,01 unidades. Los nombres repetidos, las rotaciones y las matrices inversas de enlace requieren una comparación adicional. Una diferencia local no demuestra que cambie la pose global.

**Pesos.** Las 19.361 particiones de todos los grupos inspeccionados reservan cuatro posiciones por entrada. Sobre 4.584.327 entradas, dos sumas se alejaron de 1 en más de 0,001. Las dos corresponden al NPC Banchyo, 1371062_banchyo.nif, malla Editable Mesh. No aparecieron pesos negativos ni no finitos. Las particiones pueden repetir vértices. La cifra de cuatro es un perfil observado, no una demostración del límite del motor.

**Para preparar una prenda en Blender**, tomar la base del personaje elegido y una pieza de la misma ranura. Mantener nombres, transformaciones de enlace y puntos de unión del cuello, la cintura, las muñecas y los tobillos. Verificar que ninguna influencia se pierda al generar las paletas. Comparar con y sin traje, en reposo, carrera, sentado y montura. Para aislar el problema de los dedos, contrastar Hand.nif de Masaru con G_hand52 bajo la misma animación.

Piezas (`piezas.tsv`) · Correspondencia por hueso (`vinculos.tsv`) · Pesos de nombres ausentes (`huesos-no-localizados.tsv`) · Particiones (`particiones.tsv`) · Árboles de personajes (`nodos.tsv`)

## 2. Monturas y puntos de anclaje

En DProject/Digimon.cpp, líneas 2016–2028, GetRidePos busca un nodo llamado exactamente **ride**. Devuelve su posición mundial. Si aún no se cargó el actor o falta ese nodo, devuelve GetPos(). Por eso calcular el asiento a partir de la altura de la criatura puede colocar mal al jinete.

Para cada una de las 171 filas de Ride.bin se tomó el modelo de cambio cuando era distinto de cero y, en otro caso, el modelo asociado a la ficha del Digimon. De 109 candidatos con archivo localizado, los 109 contenían ride. Otros 62 quedaron sin resolver. Drimogemon 31028 lo tiene bajo Bip01 Spine1 y Lucemon Satanmode 71088 bajo Bip01 Neck. Las coordenadas del anexo son locales y no se pueden trasladar entre esqueletos.

**Caso de prueba prioritario.** El 71088 es el único de los cinco candidatos de tipo 10 con NIF localizado. Su anclaje existe. Comprobar por separado la selección de postura del tamer, la secuencia del Digimon y la posición mundial al entrar, correr, girar y desmontar. El anclaje por sí solo no resuelve la discrepancia de tipo 10 documentada en la primera pasada.

Anclajes por montura (`anclajes.tsv`) · Ficha de monturas (`monturas.tsv`)

## 3. Materiales, efectos y colisiones

Se registraron las propiedades directas de geometría. El valor −1 indica que no se obtuvo una propiedad alfa local. Puede haber herencia desde un padre. El anexo incluye geometría auxiliar y partículas, por lo que sus totales no representan llamadas de dibujo ni triángulos visibles. Se desactivó la precarga de texturas y no se creó un dispositivo gráfico.

| Caso observado | Interpretación |
|---|---|
| Effect, 20.695 geometrías con mezcla 6/0 y prueba alfa desactivada | SRCALPHA y ONE. La contribución se suma al fondo. |
| Effect, 4.942 con 6/7 y prueba desactivada | SRCALPHA e INVSRCALPHA. El fondo se atenúa según el alfa. |
| Map, 642 con mezcla apagada y prueba activa, factores registrados 6/7 | El recorte es independiente de la mezcla. Conservar la referencia y verificar la función de comparación. |
| Digimon_Evo.nif | Digital_Red.dds y HoneyComb.dds usan 6/0 en cilindros. NGonBW.dds aparece con 6/7 en Hedra01. No aplicar una sola receta al efecto completo. |

Los números siguen NiAlphaProperty.h. La textura registrada es la del mapa base directo. La ausencia de píxeles accesibles por el SDK no demuestra que el archivo requiera una imagen externa. El cliente registra un lector DX9 específico en CsGBDX9Renderer.cpp. Las curvas de emisión, el orden de dibujo y el resultado visual siguen pendientes.

En 1.450 registros de colisión se observó modo 4, USE_ABV. En Map, 215 usan propagación 0, ON_SUCCESS, y 42 usan 3, NEVER. En Digimon los 601 registros usan 3. El modo describe el uso de un volumen, sin identificar por sí solo su forma ni su efecto sobre el tránsito.

Geometría y materiales (`geometria.tsv`) · Colisiones por nodo (`colisiones.tsv`)

## 4. Qué contiene realmente un terreno

El SDK sin extensiones abrió 7.712 de 7.826 NIF. Los 114 restantes declaraban CsNiNode. CsGBTerrainMng.cpp registra esa clase y CsNiNode.cpp delega LoadBinary y LinkObject en NiNode. Se registró temporalmente el lector de NiNode para ese nombre en el proceso de análisis. Así se pudieron inspeccionar los 114. Esta equivalencia solo prueba lectura estructural. Guardar desde ese lector podría perder la clase propia del cliente.

Los 114 contienen RootInfo de 700 bytes con versión 0x00010013, igual a MAP_RES_VERSION de CsGBTerrainDefine.h. Se inventariaron 12.085 bloques binarios. Los 114 contienen FieldExtra, PathExtra, LightInfo, SkyBoxInfo y CellObjectInfo con datos. NoPickObj tiene datos en 11 y ToolRootInfo en 112. En los 114, el tamaño de FieldExtra equivale a X × Y × 4 bytes, consistente con la matriz de alturas float del código.

**DATS_001.** Tiene 13 × 13 vértices, 7 × 7 por nodo, cuatro hojas y paso 5000. Sus 12 intervalos por eje dan 60000 × 60000, igual a la tabla. FieldExtra ocupa 676 bytes. PathExtra ocupa 1012. En DatsUnderground 04 hay 25 × 25 vértices, paso 1000 y 64 hojas. No se puede fijar el paso de DATS para todos los mapas.

Se contrastó (vértices − 1) × paso por eje con las 121 filas de MapList que tienen archivo. Coinciden 116. Las restantes requieren comprobar límites jugables, reutilización de terreno y revisión del paquete.

| ID | Tabla | Cuadrícula calculada |
|---|---|---|
| 105 | 60000 × 80000 | 60000 × 52000 |
| 1608 y 1614 | 44000 × 44000 | 32000 × 28000 |
| 1701 y 1704 | 52000 × 52000 | 64000 × 64000 |

Terrenos (`terrenos.tsv`) · Claves y tamaños (`bloques-terreno.tsv`) · Diferencias (`dimensiones-divergentes.tsv`)

## 5. Cómo se describe el paso alrededor de un objeto

Se recorrieron los 206 CSP hasta el último byte. Todos contienen la versión 0x00010001 definida por CSPATHENGINE_EXPORTER_VERSION. El lector de Tool/MapTool/_DlgMTPlayer.cpp, líneas 290–346, confirma la siguiente disposición en orden little-endian.

| Campo | Tipo |
|---|---|
| Versión, número de grupos y total de puntos | Tres enteros sin signo de 32 bits |
| Por grupo, desplazamiento X e Y | Dos float de 32 bits |
| Número de puntos del grupo | Entero sin signo de 16 bits |
| Por punto, X e Y locales | Dos float de 32 bits |

Se comprobaron 1.138 grupos y 4.723 puntos. Hay 1.087 grupos de cuatro puntos y 51 con entre cinco y catorce. En 189 CSP existe un NIF de igual nombre y carpeta. Los otros 17 necesitan rastreo de referencias. El editor transforma el desplazamiento mediante rotación y escala y luego suma la posición mundial. A los puntos locales les aplica la transformación sin traslación y convierte cada componente a entero tras sumar 0,5. Conviene probar valores negativos porque esa conversión trunca hacia cero.

Cuando falta CSP, CsGBObjectResMng.cpp, desde la línea 1155, contempla generar contornos a partir de cajas bajo condiciones concretas de propagación y excluye portales. En la rama inspeccionada usa extent[0] en ambos ejes. Probar una caja rectangular girada contra una con CSP explícito antes de atribuir el resultado a la malla. Caminar alrededor del objeto, cruzar una puerta y acercar la cámara son tres pruebas distintas.

Resumen CSP (`csp.tsv`) · Polígonos locales (`contornos.tsv`)

## Qué falta validar

La siguiente comprobación de mayor valor es identificar dentro de los bloques del mapa una instancia concreta y seguir su ruta, transformación, contorno y estado hasta el XML de navegación. Para ropa queda verificar las matrices de enlace y las costuras animadas. No se ha demostrado que el cliente activo cargue exactamente esta extracción ni que las divergencias detectadas produzcan errores en pantalla.
