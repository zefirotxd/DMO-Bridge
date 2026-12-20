# Cómo coloca DMO los objetos y determina por dónde se puede pasar

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Tercera pasada de la [investigación del cliente v487](Informe.md). Los datos corresponden al árbol extraído de Pack01 y a la copia inglesa de Pack03. Se inspeccionaron también mapas de respaldo. Las cifras por archivo físico y por ID de mapa tienen denominadores distintos.

**Resultado principal.** En los 104 XML de navegación asociados a los terrenos estudiados, la malla contiene cuatro vértices y dos triángulos. La mayor parte del detalle de los obstáculos aparece en datos adicionales del terreno y de las instancias. Si se mueve solo la malla visible en Blender, el objeto puede quedar separado de su contorno de navegación.

!Plano técnico de Odaiba (`Odaiba-208.png`)

Descargar 121 planos por ID (`Planos-por-ID.zip`) · Índice con nombre, ruta y cantidades (`indice-planos.tsv`)

Cada plano se dibujó con las coordenadas de los archivos. El marco corresponde al tamaño calculado del terreno. Las figuras se recortan en ese límite. Los símbolos de NPC y portal tienen tamaño fijo para facilitar la lectura. No representan sus radios. Las 121 entradas corresponden a 88 rutas de terreno distintas. Se generó un plano por ID para conservar diferencias de población y destinos. Se verificó la integridad del ZIP y de los 121 PNG.

## 1. Dos ejemplos reproducibles

### Odaiba, mapa 208

El bloque _5_3_1_object contiene el camión 19930. La ruta guardada es Data/Map/RealWorld/decoraton/D_public_037(Truck).nif. Se conserva la grafía original de decoraton. Su posición es (56463,012 · 35548,973 · 4), su escala es 1 y su marca 0x10 corresponde a CAMERA_ALPHA. El contorno se calcula por separado.

1. El CSP contiene un grupo con centro local (4,37277 · 2,85791) y cuatro vértices. El primero es (213,81285 · −1082,71191).
2. El editor rota y escala el desplazamiento del centro y le suma la posición de la instancia. El centro guardado es (56461,15625 · 35544,09375). La mayor diferencia por eje frente al cálculo fue 0,00188 unidades.
3. A los vértices locales se les aplica rotación y escala sin traslación. El código suma 0,5 y convierte a entero truncando hacia cero. Los cuatro pares reproducidos son (−808, 750), (−463, 1002), (809, −749) y (464, −1001). Coinciden exactamente con los guardados.
4. SetShape convierte el centro a (56461, 35544), crea la forma, la coloca en la malla y agrega el agente al contexto. Es la ruta de código observada. Queda pendiente comprobar el recorrido real de un personaje alrededor del camión.

En este mapa se localizaron las rutas de las 4.150 instancias. Solo 35 guardan polígonos propios, con 37 grupos en total. Hay además 590 grupos del terreno, cuatro obstáculos XML de borde, 130 filas de NPC y nueve entradas de portal. La falta de un contorno propio no basta para clasificar una instancia como atravesable.

### DATS, mapa 1

La instancia 10019 está en _5_0_object y usa F_DATS_003(1).nif. Tiene posición (29890, 16156, 0), rotación identidad, escala 1 y cuatro grupos de cuatro puntos. El centro del primer grupo es (38289,715 · 10571,945). La distancia entre ese centro y el origen del objeto muestra por qué hay que conservar el pivote y el desplazamiento local.

| ID | Instancias | Rutas localizadas por instancia | Grupos del terreno | Grupos de objetos | NPC |
|---|---:|---:|---:|---:|---:|
| 1 · DATS | 36 | 36 | 24 | 12 | 1 |
| 3 · DATS | 1.006 | 730 | 172 | 0 | 47 |
| 208 · Odaiba | 4.150 | 4.150 | 590 | 37 | 130 |

El nombre mostrado Dats Center corresponde a dos escenarios con datos distintos. El ID 3 necesita revisar las rutas pendientes y los obstáculos generados durante la carga antes de juzgar su transitabilidad.

## 2. Formato de las instancias

Se recorrieron 114 terrenos, incluidos los bloques de hojas con sufijo _object y los NoPickObj. Se identificaron 77.963 definiciones únicas por pareja de terreno e ID y 15.721 referencias espaciales. Todas las referencias apuntan a una definición del mismo terreno. Se localizaron 76.053 instancias por ruta normalizada. Las otras 1.910 corresponden a 123 rutas distintas. Se normalizaron mayúsculas y prefijos relativos, sin cambiar los archivos. Hay 2.311 rutas normalizadas en total.

| Desplazamiento en bytes desde el inicio del registro | Contenido observado en las definiciones tipo 100 |
|---|---|
| 0 y 4 | Tipo y tamaño declarado, dos enteros de 32 bits |
| 8 y 12 | ID local y campo de ruta de 160 bytes |
| 172–271 | Estado de animación, alineación, tiempos y espacio reservado |
| 272–307 | Matriz 3 × 3 de float por filas |
| 308–323 | Posición XYZ y escala uniforme |
| 324–339 | Límites del objeto |
| 340 y 344 | Máscara de propiedades y selección de textura |
| 348–367 | Número de grupos y puntos, seguido de campos de puntero que el cargador reconstruye |
| Desde 368 | Centros XY float, cantidades de puntos de 16 bits y pares XY enteros de 32 bits. Después aparecen los datos de opción aplicables. |

En 5.794 definiciones se pudo recorrer la sección DARKMAP con contador UV, pares float, contador de píxeles y tres bytes por píxel. En 149 apareció el bloque de portal de 32 bytes. Las 77.963 longitudes resultantes coincidieron con las declaradas. No se validó la apariencia de los mapas de sombra.

**Excepción al recorrer referencias.** El tipo 101 se lee como cabecera e ID, 12 bytes. En 47 referencias el tamaño declarado es 44. El método de guardado del portal agrega 32 al tamaño, pero retorna cuando la clase base escribe una referencia. Se siguió la lectura del cliente, consumiendo 12 y comprobando el margen restante del bloque. Saltar siempre por el tamaño declarado puede desalinear el registro siguiente.

La copia extraída de Map/TableObj.bin solo contiene un contador cero. El cliente tiene una segunda ruta para incorporar objetos de tabla por mapa y nodo. Este conjunto no permite comprobarla con filas reales.

Instancias y matrices (`instancias.tsv`) · Referencias entre hojas (`referencias-espaciales.tsv`) · Registros de portal del terreno (`portales-terreno.tsv`)

## 3. Navegación y diferencias que requieren revisión

| Origen físico | Resultado |
|---|---|
| XML homónimo | 104 archivos con 372 obstáculos base. Diez terrenos no tienen XML homónimo en esta extracción. |
| PathExtra | 15.477 grupos en 114 terrenos. Hay 15.088 cuadriláteros, 67 hexágonos y 322 octágonos. |
| Instancias | 13.227 objetos guardan 17.614 grupos. El cliente puede recalcular formas a partir de cajas cuando falta CSP y se cumplen las condiciones de SetObjPath. |

Se contrastaron 8.744 instancias con un CSP homónimo contra sus contornos guardados. En 8.729 todos los vértices enteros coincidieron y la diferencia máxima por componente del centro fue menor de 0,1. Otras cinco entran al admitir una unidad de diferencia en los vértices. Esta tolerancia se eligió para el análisis y no es un límite del motor.

El bus 10124 de DATS_001 coincide en vértices y difiere en el centro hasta 0,44583. En DATS_Happy hay nueve instancias con CSP disponible y cero grupos guardados. No se debe rellenar esos grupos automáticamente sin comprobar si la variante los omite deliberadamente.

Polígonos locales con su centro (`poligonos.tsv`) · Resumen por terreno (`capas.tsv`) · Comparación de cada CSP (`contraste-csp.tsv`)

## 4. Portales físicos y por NPC

Se leyeron los 38.812 bytes de MapPortal.bin, con 637 registros. Para los 199 de clase objeto se cruzó la ruta resuelta por mapa con el ID local del objeto. En 113 coincidió el destino, en 49 fue distinto y en 37 no se encontró el bloque de portal correspondiente. De las 49 diferencias, 45 tienen también distinto identificador de portal. Un terreno compartido puede tener reglas distintas por mapa.

| Portal con el mismo identificador en ambas fuentes | Destino en la tabla | Destino en el NIF |
|---|---:|---:|
| 4001 | 105 | 0 |
| 209001 | 208 | 0 |
| 1110001 | 2 | 1109 |
| 1111001 | 2 | 1109 |

En LoadingContents.cpp el cliente consulta la tabla por mapa y portal. En línea solicita al servidor la transición o el ingreso a mazmorra. En la rama sin conexión toma de la tabla el destino y las coordenadas. Por eso editar el portal visual no garantiza un cambio de destino en línea.

Para las 438 filas de clase NPC se buscó el mismo ID de NPC en el mapa de origen. Se eligió la ubicación más próxima cuando había varias. En 379 casos está dentro del radio de origen, en 30 queda fuera y en 29 falta esa pareja en MapNpc.bin. Esta comparación es geométrica. No se comprobó que la interacción exija ese radio ni que todos los NPC se creen desde esa tabla.

Portales y destinos (`portales.tsv`) · Distancias a los NPC (`portales-npc.tsv`)

## 5. Criterio para una prueba futura

Usar Odaiba 208 y el camión 19930 como control. Registrar el recorrido original por ambos lados, la cámara detrás del objeto y la posición de las cuatro esquinas. En una copia aislada, trasladar una sola instancia y sus centros de navegación conservando la rotación. Verificar que se libera la posición anterior, que la nueva huella coincide con lo visible y que las demás instancias del mismo recurso siguen iguales. Esta prueba todavía no se ejecutó.

**Fuentes locales** bajo client-v487-source

- LibProj/CsGamebryo2.3/CsGBTerrainLeaf.cpp desde 1079 y 1229, CsGBObject.h y CsGBObject.cpp desde 573 y 703 para definiciones, referencias y contornos.
- CsGBObj_Portal.cpp desde 70 y CsGBTerrainRoot.cpp desde 1880 y 2401, en la misma biblioteca, para extensiones de portal, NoPickObj y PathExtra.
- CsGBObjectResMng.cpp desde 61 y 1155, PathEngine.cpp desde 182 y Tool/MapTool/_DlgMTPlayer.cpp desde 290 para transformación y carga de formas.
- LibProj/CsFileTable/MapPortal.h, MapPortalMng.cpp desde 405 y DProject/_Interface/00.Contents/LoadingContents.cpp desde 391 para la tabla y la transición.

Los planos representan datos guardados. No incluyen todas las formas generadas durante la ejecución, agentes móviles, restricciones del servidor ni el radio efectivo del personaje. Las áreas blancas no certifican paso libre. No se modificaron recursos originales ni se creó la aplicación.
