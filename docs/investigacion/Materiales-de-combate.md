# Materiales y partículas de combate

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se abrieron con Gamebryo 2.3 los 2.118 NIF que tenían cabecera de las 2.128 rutas distintas del cruce de combate (`combate-efectos.tsv`). Las otras diez siguen sin entrada por las rutas ensayadas. Esta muestra procede de Pack01 y se superpone con la [inspección de la extracción](Efectos-y-luces.md). No se deben sumar ambas.

## Un caso para probar la exportación

Baby Flame de Agumon 31001, acción 901311, usa tres archivos de la carpeta Agnimon. El efecto inicial tiene cuatro sistemas, el proyectil cinco y el impacto tres. El [análisis de combate](Evoluciones-y-combate.md) sitúa el lanzamiento en 0,882 s y la marca de impacto en 0,902 s.

En Agumon_Bullet_Babyframe_New.nif se encontraron 19 usos de textura, 12 con transformación. Los cinco sistemas tienen prueba de profundidad habilitada y escritura deshabilitada según las propiedades del árbol. Con la operación de suma habitual, los dos primeros atenúan el color del fondo y los otros tres añaden luz.

| Sistema | Capacidad | Origen | Destino |
|---|---:|---|---|
| FrameDark | 30 | ZERO | INVSRCCOLOR |
| FireSMK_Blen | 61 | ZERO | INVSRCCOLOR |
| Fire.ifl | 1.010 | SRCALPHA | ONE |
| Ring | 45 | SRCALPHA | ONE |
| RedLight | 45 | SRCALPHA | ONE |

La capacidad total de 1.191 es el máximo combinado declarado. La cantidad visible depende de la emisión, la vida de las partículas y el instante observado. Una sola mezcla aditiva para todo el proyectil perdería las dos capas oscuras.

## Inventario de Pack01

* En 1.708 archivos hay 13.183 sistemas, con 10.698 NiParticleSystem y 2.485 NiMeshParticleSystem. Usan espacio mundial 9.692 y espacio local 3.491. Los otros 410 NIF cargados no mostraron sistemas en el árbol recorrido.
* Se leyeron 111.085 modificadores. Los emisores se distribuyen entre malla (8.331), caja (4.580), esfera (149) y cilindro (123). El tipo de emisor y el tipo de representación son propiedades distintas.
* En los 13.183 controladores de emisión se obtuvieron tasa y activación en 101 tiempos uniformes. El muestreo puede omitir pulsos breves. No sustituye a las claves originales ni reproduce una simulación.
* Se identificaron 12.546 sistemas con mezcla habilitada, 29 con mezcla deshabilitada y 608 sin propiedad alfa localizada en la rama. Hubo 971 con prueba alfa habilitada. Prueba y mezcla se registraron por separado.
* En 9.696 sistemas la propiedad de profundidad más cercana estaba en un ancestro. En 3.487 estaba en el sistema. En conjunto, 13.156 prueban profundidad sin escribir, 25 prueban y escriben, y dos tienen ambas operaciones desactivadas.

El número de nodo indica orden de recorrido dentro del NIF, empezando en uno. Sirve para unir las tablas de esta inspección aunque haya nombres duplicados. No es un ID persistente para un archivo reexportado. En la tabla de partículas, NodoAlfa y NodoZ indican el origen más próximo encontrado. Un valor −1 indica propiedad no localizada. No se midió el estado final de la GPU.

## Texturas

De 82.941 enlaces, 43.086 ofrecen datos persistentes del renderizador y 39.728 datos de píxeles. En 127 enlaces de 16 NIF no se obtuvo ninguno con la precarga desactivada. Se probaron el nombre junto al NIF, la ruta indicada, la ruta bajo Data y una subcarpeta texture. En 95 enlaces se localizaron 28 DDS distintas y se decodificaron por completo en memoria. Quedan 32 enlaces con nueve nombres sin resolver. Los candidatos no demuestran qué archivo elige el cliente en ejecución.

Hay 41.651 enlaces con transformación de textura y 532 con UV distinto de cero. Glow usa UV 1 en 229 enlaces y UV 2 en 131. Dark usa UV 1 en 152 y detail en 20. En el anexo de texturas, Datos vale 1 para datos persistentes, 2 para píxeles y 0 para ninguno accesible. Un carácter de control de un nombre de Alphamon se representa como [0x0B] para que no divida la fila.

## Qué añade el cliente al material

En client-v487-source/LibProj/CsGBChar/SEffectMgr.cpp, CShaderEffect_OutLine::ConstantTable actualiza el ancho y color del contorno, selecciona los shaders y excluye del pase las geometrías marcadas GP_PARTICLE o GP_NO_ZBUFFER_WRITE. Después vuelve a activar el shader del nodo. En client/Data/Shaders/Char.fx la técnica Char_OutLine_Blur_Eff usa SRCALPHA y ONE, activa prueba y escritura de profundidad y desactiva la prueba alfa. Es una ruta específica de contorno. No demuestra que ese pase se aplique a cada habilidad. Los valores de mezcla se interpretaron con NiAlphaProperty.h del SDK local.

## Pruebas propuestas para Blender

| Caso | Comprobación al volver a abrir una copia exportada |
|---|---|
| Agumon, proyectil de Baby Flame | Conservar los cinco sistemas, sus dos modos de mezcla, las capacidades y el origen de la propiedad de profundidad. Comparar sobre fondo claro y oscuro. |
| MoonMillenniummon, moonmillenniummon_1skill.nif | La malla Editable Poly del nodo 25 usa glow con UV 2. Comprobar la capa y el orden de los UV, además del nombre de la textura. |
| Astamon, astamon_skill02_eff.nif | SuperSpray01, nodo 81, escribe profundidad. Revisar la oclusión al cruzar otra superficie. |
| ExamonX, fx_examonx_st_skill04_17.nif | Contiene 260 sistemas, capacidad combinada de 13.841 y 714 enlaces de textura. Medir carga de una copia antes de usarlo como prueba de rendimiento. |

Para una edición solo de geometría conviene mantener los bloques originales de partículas y sus referencias, y comprobar si cambió una superficie emisora. Comparar también jerarquía, canales, UV, filtros, transformaciones, curvas, orden de modificadores y duración. Si el exportador no puede representar un bloque, identificarlo antes de escribir. No se realizó una exportación desde Blender ni una comparación visual en el cliente.

## Datos

Resumen por NIF (`fx-resumen.tsv`) · Sistemas y profundidad (`fx-particulas.tsv`) · Materiales locales (`fx-materiales.tsv`) · Texturas por nodo (`fx-texturas.tsv`) · Enlaces sin datos integrados accesibles (`fx-texturas-revisar.tsv`) · DDS comprobadas (`fx-externas.tsv`)

Emisores (`fx-emisores.tsv`) · Controladores (`fx-control.tsv`) · Modificadores (`fx-modificadores.tsv`)

En modificadores, A–D contienen fuerza, caída, turbulencia y escala en gravedad, tiempos de crecimiento y desvanecimiento y sus generaciones en GrowFade, o velocidad angular inicial, variación de velocidad, ángulo inicial y variación de ángulo en rotación. Para otras clases se dejaron vacíos. En emisores, X, Y y H representan ancho, profundidad y altura de caja. X es radio para esfera y cilindro, y H es altura para cilindro.
