# Qué sobrevive al paso por Blender

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

**Resultado principal.** Se pudieron abrir en Gamebryo las seis copias exportadas sin edición. Las seis conservaron la versión 20.3.0.9. En el camión desapareció la colisión, en Odaiba faltaron los bloques binarios del terreno y en Baby Flame se perdieron los cinco sistemas de partículas. La versión y el recuento de triángulos son controles insuficientes para aprobar una exportación.

## Condiciones de la prueba

Se usó Blender 3.6.0 en segundo plano, con configuración de fábrica, ejecución automática de scripts deshabilitada y el complemento local Niftools 0.1.1 habilitado solo en esa sesión. Se usó como herramienta de comparación. No se incorporó su código a ningún proyecto. Se procesó cada muestra en una escena vacía, en un proceso distinto, con copias temporales de Pack01. Se importó el NIF y se exportó la selección completa sin cambios deliberados y con los valores predeterminados. Las texturas externas no se copiaron junto a los NIF. Se observaron avisos de archivos de imagen ausentes y de selección ambigua del juego.

Las mediciones de entrada y salida se hicieron con el SDK local Gamebryo 2.3, sin precarga de texturas. Para los mapas se registró CsNiNode con el lector NiNode. Una primera sonda de materiales se interrumpió al consultar canales fijos en las salidas. Se repitió enumerando solo las entradas existentes de GetMaps y se completaron las doce lecturas. Los datos de textura corresponden a esos mapas y no a una prueba de renderizado.

## Resultados de los NIF

| Muestra | Vértices de entrada → salida | Triángulos con tres índices distintos, en ambos | Diferencia observada |
|---|---:|---:|---|
| Camión 19930 | 1.840 → 1.877 | 1.215 | Una colisión NiCollisionData pasa a cero. Se conservan dos capas UV en el recuento. |
| Agumon 31001 | 1.562 → 1.660 | 2.234 | Pierde una colisión. Conserva 25 referencias óseas y dos particiones. |
| Masaru 80001, base | 8.171 → 8.189 | 3.534 | Pierde una colisión. Los dos enlaces de textura dejan de exponer contenido integrado. |
| Masaru, Up.nif | 6.377 → 6.394 | 2.914 | Conserva 13 referencias óseas y una partición. El mapa de textura deja de exponer contenido integrado. |
| Odaiba 208 | 272 → 272 | 480 | Los 76 bloques NiBinaryExtraData detectados pasan a cero. El archivo baja de 8.666.888 a 20.886 bytes. |
| Proyectil de Baby Flame | 1.781 → 2.738 | 968 | Los sistemas pasan de cinco a cero, los mapas de 19 a 12 y sus transformaciones de 12 a cero. |

Los totales de vértices incluyen las geometrías que recorrió el SDK. El contador bruto de triángulos puede incluir índices repetidos usados al conectar tiras. En el camión el bruto baja de 2.956 a 1.215, pero ambas versiones tienen 1.215 triángulos con tres índices distintos. Ese filtro no demuestra igualdad de posiciones, normales, orientación, UV o área. Tampoco demuestra que cada vértice tenga la misma función.

Mediciones completas por archivo (`blender-prueba.tsv`). La columna ConDatos cuenta mapas con datos persistentes del renderizador o de píxeles accesibles. No determina si la textura externa se puede resolver en el cliente.

## KF, KFM y movimiento

En la configuración probada se registraron operadores de NIF y KF. No se encontró un operador de KFM. El importador eligió automáticamente el perfil BULLY_SE porque reconoció varios perfiles compatibles con la cabecera. No se forzó un perfil de otro juego para producir un KF.

* El KF de Baby Flame, 901311 de Agumon, produjo una acción de Blender sobre una armadura de 40 huesos.
* El KF de reposo 901101 de Masaru generó 48 acciones de Blender al cargarlo en la base sin armadura reconocida. Sobre Up.nif se detectó una armadura de 57 huesos y el mismo KF produjo una acción. El número de acciones de Blender no equivale al número de secuencias KFM.
* Los tres intentos definitivos de exportar KF fueron rechazados por el complemento para el perfil elegido. No se generó un KF nuevo validado. La primera llamada de prueba se corrigió porque el operador no admite el argumento directory.

En un ensayo separado se mantuvieron los KFM y KF originales de cada personaje y se intercambió solo su NIF base temporal. Con NiActorManager se cargaron 20 acciones de Agumon y 48 de Masaru tanto antes como después. Las 68 se mantuvieron activas en nueve tiempos y mostraron cambios de pose en ambas variantes. Por acción coincidieron duración, número de destinos, pistas sin nodo y cantidad de nodos que cambiaron. Masaru mantuvo las 343 referencias de pistas sin destino que ya tenía el original. Estos recuentos no establecen igualdad de matrices, deformación o resultado visual.

Carga por acción (`blender-actores.tsv`) · Muestreo de movimiento (`blender-movimiento.tsv`)

## Prueba siguiente para una aplicación independiente

1. Usar el camión como primer caso. En una copia aislada comprobar primero una ida y vuelta sin edición y después una modificación visible acotada. Conservar la jerarquía y la colisión del original. Comparar posiciones y UV por esquina de triángulo, sin depender de la numeración de los vértices.
2. Separar los cambios de malla del terreno y sus registros de objetos, navegación y luces. Si se pretende editar una sola instancia, comprobar que no cambien las otras 39 que usan el modelo compartido.
3. Para personajes, verificar transformaciones y pesos además de repetir las 68 acciones. Para partículas, comparar emisores, controladores y enlaces antes de considerar válida la salida.

No se ejecutó el cliente, no se guardaron cambios de preferencias y no se modificaron los paquetes. Las conclusiones se limitan a estas versiones y opciones. No se probó una exportación con otros perfiles ni un flujo de creación desde cero.
