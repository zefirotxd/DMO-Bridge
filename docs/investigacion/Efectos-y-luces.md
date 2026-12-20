# Efectos, materiales y luces de DMO v487

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

Se inspeccionaron 7.833 NIF del árbol extraído de Pack01 mediante el SDK local de Gamebryo 2.3, sin precargar texturas ni crear un dispositivo gráfico. Se aplicó la equivalencia de lectura CsNiNode documentada en la [segunda pasada](Analisis-estructural.md). Esta vez se incluyeron también Camera, Dummy e Interface. Se verificaron los parámetros almacenados, sin ejecutar la simulación dentro del juego.

## Una habilidad completa de Masaru

!Tiempos locales de la habilidad y sus partículas (`Tiempos-efecto.png`)

El modelo 80001 usa la acción 901311. El KF dura 2 segundos y Model.dat activa Effect/Masaru/Skill01_Eff.nif en el instante cero. La máscara 0x110 indica seguimiento de posición y dirección del personaje. En 1,095 s aparecen E_NAtt y dos eventos de sonido. Los tiempos de esa acción se pueden consultar en la [cronología de eventos](Animaciones-y-eventos.md).

| Parte | Dato extraído | Qué preservar desde Blender |
|---|---|---|
| Emisor PArray01 | Emite sobre las caras de Sphere, con 229 vértices, en la dirección de las normales | Conservar la superficie emisora y la orientación de las caras aunque la malla auxiliar no deba verse |
| Sistema | Capacidad de 160, espacio mundial, velocidad 60 | Distinguir el desplazamiento del emisor del movimiento de partículas ya nacidas |
| Emisión | Tasa muestreada de 180 por segundo. Claves de encendido en 0 y apagado en 1,166667 y 3,333333 s | Mantener las claves escalonadas y el ciclo del controlador. La capacidad limita partículas simultáneas |
| Vida | Base 0,5 s y variación 0,333333. Radio inicial 5 y variación 1,25 | El código multiplica la variación de vida por un aleatorio centrado entre −0,5 y 0,5. Para el radio usa otro generador simétrico |
| Color | Blanco transparente al nacer, azul opaco a mitad de vida, azul transparente al final | La curva usa edad dividida por vida individual, independiente del segundo del disparo |
| Material | SFlare.dds en base, dark y detail, 64 × 64, siete niveles, RGBA, UV 0 | Conservar los tres usos. Mezcla local con origen SRCALPHA y destino DESTALPHA, prueba alfa desactivada |

El controlador figura en bucle. La duración visible depende de la retirada del efecto por el cliente, de la cámara y del material. No se ha medido su duración en pantalla.

## Sistemas de partículas

Se localizaron 8.115 sistemas en 2.427 archivos, con 65.955 modificadores. De esos sistemas, 6.732 pertenecen a Effect, 643 a Tamer, 435 a Map, 233 a Digimon, 34 a Npc, 31 a EtcObject y 7 a Item. Hay 6.979 NiParticleSystem y 1.136 NiMeshParticleSystem. Esta última clasificación describe el sistema de representación. La geometría desde la que nacen las partículas se define aparte.

| Tipo de emisor | Cantidad |
|---|---:|
| Malla | 6.695 |
| Caja | 1.229 |
| Esfera | 166 |
| Cilindro | 25 |

Los emisores de malla contienen 6.712 vínculos a geometría. De ellos, 6.249 nacen en superficies de caras, 207 en superficies de aristas, 161 en centros de cara y 95 en vértices. Todos esos vínculos indican velocidad inicial basada en normales. El índice permite distinguir geometrías múltiples de un mismo emisor.

Se localizaron 5.782 sistemas en espacio mundial y 2.333 en espacio local. Hay 7.003 modificadores de rotación, 6.662 de color, 6.015 de crecimiento y desvanecimiento, 2.437 de arrastre, 1.862 de gravedad y 270 gestores de colisión. Preservar el orden guardado y comprobar si cada modificador está activo.

En cada controlador se intentó leer tasa y activación en 101 tiempos uniformes. Se obtuvieron ambas señales en 8.101 controladores. En 14 no se obtuvo la pareja de señales y los ceros de tasa son marcadores sin medición. La segunda lectura recuperó 26.383 claves escalonadas de encendido, 70 claves de tasa y 22.444 claves lineales de color. Una tasa constante puede no tener claves. El muestreo puede omitir pulsos breves.

## Texturas y shaders

Hay 97.261 usos de textura en 7.689 archivos. Se cuentan vínculos por nodo y canal, con repeticiones. En 70.354 se accedió a datos persistentes del renderizador y en 3.063 a datos de píxeles. En 23.844 no se obtuvo ninguno de esos dos contenidos con la precarga desactivada. La ausencia de datos accesibles no prueba que falte la textura.

| Canal | Usos | Observación |
|---|---:|---|
| Base | 58.751 | Todos usan UV 0 |
| Dark | 20.116 | 6.210 usan UV 1 |
| Detail | 12.489 | 3.486 usan UV 2 |
| Glow | 4.134 | 670 usan UV 2 |
| Decal | 1.213 | Dos usan UV 1 |
| Normal | 312 | 252 en Effect y 60 en Map |
| Gloss, shader y bump | 246 | 120, 116 y 10 respectivamente |

En 33.977 usos hay una transformación de textura. Quitar UV secundarios o reducir todo a la textura base perdería información. El torso de Masaru declara masaru_up00.dds con contenido persistente DXT1 de 256 × 256 y nueve niveles. Agumon declara agumon_x.tga en tres geometrías sin datos accesibles en esos enlaces durante esta prueba.

Los archivos locales Char.fx, Object.fx y TR.fx contienen 32, 10 y 3 declaraciones de técnica respectivamente. Char.fx contempla contornos y desenfoque. Object.fx incluye una rama que multiplica textura base, mapa oscuro y color. La existencia de una técnica no demuestra que esté activa en una escena determinada.

Los siete registros de shader de secuencia de Model.dat son ST_BLUR. El cliente busca la geometría por nombre exacto. Se localizaron seis destinos en BishopChessmon y Queenchessmon. En Rookchessmon 51011, acción 901301, la tabla contiene seis signos de interrogación antes de _02 y el NIF contiene cinco. Se verificó la diferencia en los bytes. Se desconoce si el cliente activo utiliza esta pareja de archivos. No renombrar por aproximación.

## Iluminación del escenario y del personaje

Los 114 bloques LightInfo contienen 345 luces, 226 direccionales y 119 puntuales. Están habilitadas 326. El guardado reserva cuatro bytes adicionales por luz al final del bloque. El lector consume registros seguidos y deja ese margen. Se comprobó el tamaño en los 114 archivos.

MapCharLight.bin ocupa 25.892 bytes y aporta 227 luces direccionales para 116 ID de mapa. De las 227, 226 están habilitadas. El cliente las combina con las del terreno. En DATS 1 hay una luz de escenario que afecta a objetos, dos luces de personaje y una destinada a sombra dinámica. Un visor que solo lea el terreno no reproducirá toda la iluminación del tamer.

## Dependencias compartidas

En 760 modelos se encontraron 11.463 referencias a efectos NIF. De ellas, 8.142 resuelven a 2.180 rutas locales. Otras 3.321 apuntan a 1.498 rutas sin coincidencia directa en la extracción. Quedan 463 NIF de Effect sin referencia directa desde esos eventos. Pueden utilizarse desde mapas, ítems u otras rutas del cliente.

**Big_foot.nif figura en 984 eventos de 275 modelos.** Si el objetivo es cambiar la pisada de un único modelo, conviene crear una variante y modificar únicamente sus referencias. El alcance debe mostrarse antes de escribir cambios.

## Datos para revisar

- Efectos por modelo (`efectos-por-modelo.tsv`) · Sistemas (`sistemas-particulas.tsv`) · Emisores (`emisores.tsv`) · Geometrías emisoras (`mallas-emisoras.tsv`)
- Controladores (`control-emision.tsv`) · Claves de emisión (`claves-emision.tsv`) · Color y alfa (`claves-color.tsv`) · Modificadores (`modificadores.tsv`)
- Materiales por nodo (`materiales-nodos.tsv`) · Canales de textura (`texturas-mapas.tsv`) · Luces (`luces.tsv`) · Shaders de secuencia (`shaders-secuencia.tsv`)

En texturas, Almacen 1 indica datos persistentes, 2 píxeles y 0 sin contenido accesible. Formato 0, 1, 2, 4, 5 y 6 corresponde a RGB, RGBA, PAL, DXT1, DXT3 y DXT5. El valor −1 indica dato no obtenido. En materiales se registran propiedades locales sin resolver herencia. En modificadores, P1 a P4 indican fuerza, decaimiento, turbulencia y escala para gravedad. Para crecimiento corresponden a tiempo de crecimiento, tiempo de salida y sus dos generaciones. Para rotación indican velocidad, variación de velocidad, ángulo y variación angular. Para las demás clases se dejaron vacíos.

Las fuentes principales bajo client-v487-source son Gamebryo2.3/CoreLibs/NiParticle/NiPSysEmitter.cpp, NiPSysEmitterCtlr.cpp y NiPSysColorModifier.cpp, las enumeraciones de GB_Include, LibProj/CsGamebryo2.3/CsGBLightMng.cpp desde 301 y 371, LibProj/CsFileTable/MapCharLightMng.cpp desde 350 y LibProj/CsGBChar/AniProperty_Sequence.cpp desde 247. Los shaders examinados están en client/Data/Shaders.
