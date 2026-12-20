# Qué falta para tener una primera aplicación usable

> Informe histórico de la investigación v487. Los nombres de tablas se refieren a datos locales excluidos de Git. [Volver al índice](README.md)

**Escritura directa comprobada en laboratorio.** El [ensayo del SDK](Escritura-directa.md) logró modificar la malla del camión sin cambiar su bloque de colisión. Para deshacer una edición, restaurar los datos originales. La operación inversa dejó diferencias de redondeo. Sigue pendiente trasladar una edición concreta de Blender al NIF original y comprobar su aspecto en el cliente aislado.

**Resultado de la prueba con Blender.** En el [ensayo de seis NIF](Blender-ida-y-vuelta.md), la exportación directa perdió colisiones, datos de terreno y partículas. Para la primera prueba del camión, trabajar sobre una copia del NIF original y cambiar únicamente la geometría autorizada. Verificar que las referencias ajenas a la edición se conservan, que el objeto de colisión sigue presente y que el contorno de navegación no cambia. La numeración de vértices puede variar incluso sin editar.

**Materiales y partículas.** En una prueba de ida y vuelta con Blender, comprobar los cinco sistemas del proyectil de Agumon, las propiedades heredadas de profundidad y los índices UV de MoonMillenniummon. El [informe de materiales](Materiales-de-combate.md) detalla qué comparar antes y después y qué queda pendiente de validar en pantalla.

**Evolución y combate.** Conservar la familia, la ranura y el ID de destino por separado. En la línea de tiempo mostrar el lanzamiento visual, las marcas de impacto y el tiempo de vuelo calculado por distancia. Los [casos de Agumon y Renamon](Evoluciones-y-combate.md) permiten probar esta distinción.

**Digimon.** Separar la ficha del Digimon, su modelo, los ID de habilidad y las acciones del KFM. Para monturas, resolver el modelo de cambio y probar 901211 y 901212. El [ensayo de 742 actores](Digimon-en-movimiento.md) permite comprobar si un visor distingue una acción activa de una pose que cambia y si informa cuándo solo pudo actualizar el esqueleto.

**Antes de abrir equipamiento.** El [cruce de ítems y modelos](Equipo-por-personaje.md) identificó una ruta de calzado que devuelve un KFM, cinco entradas vacías de contenido útil y un NIF que interrumpió la sonda. Validar el tipo y la integridad antes de cargar. Aislar la lectura del SDK para que un archivo defectuoso no cierre la sesión. Mostrar por separado la categoría, la entrada en el paquete, la lectura y los huesos con peso.

**Cabezas y texturas.** Conservar también la geometría rígida de la base, su padre y su transformación local. El [caso de Takuya](Cabezas-y-texturas.md) permite probar si la edición mantiene la cabeza al cambiar ropa. Para los tres últimos modelos, comprobar además las siete TGA externas sin eliminar los datos de textura integrados en otras mallas.

**Edición de personajes.** El [ensayo de montaje](Montaje-y-deformacion.md) encontró archivos idénticos en varias ranuras y una cabeza sin malla con skin. Antes de exportar, mostrar por separado ranura, archivo, contenido repetido y mallas enlazables. Mantener cada ruta original y comprobar el efecto de editar una sola pieza.

Documento de investigación. El proyecto se plantea desde cero, independiente de aplicaciones, interfaces, perfiles y código de herramientas anteriores. La referencia de compatibilidad son los recursos de DMO, su cliente y pruebas reproducibles. No se inició la implementación.

## Primer resultado que merecería llamarse usable

**Actualización tras revisar los [paquetes](Paquetes-y-prioridad.md).** Antes de editar el camión 19930, identificar qué copia carga el cliente de prueba. Con paquetes activos, el archivo suelto puede quedar oculto. Registrar mapa, terreno, ID de instancia, ruta de modelo y origen de cada lectura. Comprobar el cambio en una copia aislada y verificar que las demás instancias sigan iguales.

Propuesta pendiente de decidir. Abrir una carpeta extraída de DMO, encontrar un objeto por ID o ruta, ver dónde se utiliza, recibir desde Blender una modificación visual y generar una copia separada que el cliente de prueba pueda cargar. El primer ensayo sería el camión 19930 de Odaiba 208. Sus cuatro puntos de navegación ya se pudieron reproducir. Al principio se mantendrían posición, escala y contorno para aislar el cambio visual.

Esto permitiría probar un recorrido completo de edición. La creación de mapas nuevos, tamers y Digimon jugables seguiría siendo un alcance posterior.

| Paso | Evidencia disponible | Prueba que falta |
|---|---|---|
| Seleccionar recursos | Se identificaron modelos, acciones, tablas, instancias y rutas compartidas | Confirmar qué versiones y paquetes resuelve el cliente activo y cómo prioriza archivos sueltos y empaquetados |
| Intercambiar con Blender | Se conocen transformaciones, canales UV, pesos y varios tipos de material | Medir ejes, unidades, pivote y normales con una malla asimétrica y comparar una ida y vuelta sin cambios |
| Conservar el original | Se conocen bloques propios como CsNiNode, datos de terreno y texturas persistentes | Probar lectura y escritura en copia, mantener los bloques no editados y comprobar que el cliente vuelve a abrir el resultado |
| Mostrar una vista previa | Se separaron materiales, luces del escenario, luces del actor y controladores | Comparar transparencias, orientación, color y sombras con capturas equivalentes del juego |
| Detectar problemas | Hay ejemplos reales de rutas sin resolver, nombres divergentes y tiempos fuera de intervalo | Distinguir un dato ausente en la extracción de un fallo de carga. Identificar archivo, nodo y repercusión antes de proponer cambios |
| Probar y restaurar | Hay controles documentados para terreno, ropa y animación | Cargar en una copia aislada, registrar el cambio visible y restaurar el control sin alterar los originales |

## Qué puede bloquear la conversión

1. **Prioridad de recursos.** Una ruta que funciona en una carpeta de análisis puede no ser la que abre el juego. Esta es la primera cuestión técnica pendiente.
2. **Escritura fiel.** Poder leer un NIF no garantiza poder guardarlo sin perder clases propias, datos de texturas o vínculos. Primero hay que medir qué cambia al guardar sin editar.
3. **Alcance de la edición.** Una malla puede utilizarse en varias instancias. Para cambiar solo una hay que separar el recurso, actualizar la referencia adecuada y mantener las referencias espaciales.
4. **Validación dentro de DMO.** Una revisión estructural no certifica renderizado, tránsito, sonido ni funcionamiento en servidor.

## Controles para etapas posteriores

- Para un tamer, equipar y retirar una prenda, comprobar costuras, movimiento y postura de montura.
- Para un Digimon, reproducir una acción por ID e índice y comprobar tiempos de sonido, proyectil, impacto y retorno al reposo.
- Para un efecto, comparar la activación, curva de color, duración y retirada de PArray01 en Masaru.
- Para un mapa, mover una instancia con su contorno y comprobar que se libera la posición anterior sin cambiar las demás.

No hay una estimación fiable de fecha o porcentaje de desarrollo hasta comprobar la resolución de paquetes y la escritura en copia. Los inventarios obtenidos miden cobertura de investigación.
