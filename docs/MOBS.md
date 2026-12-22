# Apariciones de mobs (borrador local)

En **Mapas → Apariciones de mobs**, abrí una copia TSV o JSON de tu tabla, o creá una nueva. Elegí el mapa, el ID del mob, el centro, el radio, la cantidad y los segundos de reaparición. Para tomar coordenadas del plano, primero hacé clic en el terreno o seleccioná un elemento. El plano 2D muestra el centro y el radio de cada aparición del mapa actual.

## Intercambio con un servidor

Bridge usa un formato intermedio, no el esquema de una base de datos. El archivo TSV tiene una cabecera fija y siete columnas numéricas:

```tsv
mapId	mobId	x	y	radius	count	respawnSeconds
123	42	1500	2500	500	8	45
```

X, Y y radio están en unidades del mapa. Un adaptador debe conservar su procedencia y convertir a las unidades y campos del servidor. También se acepta JSON con `format: "DMO-Bridge-Spawns"`, `version: 1` y un arreglo `rows` con esos mismos campos. La exportación conserva las filas de otros mapas de la tabla abierta.

El editor comprueba límites y el centro contra la navegación que tiene disponible. Una grilla estimada no garantiza que se pueda caminar dentro del juego. No comprueba IDs del catálogo del servidor, comportamiento de combate, todos los puntos del radio ni reaparición efectiva. No modifica binarios, no se conecta a una base y no instala mobs. Probá la importación solo en una copia de tu servidor.
