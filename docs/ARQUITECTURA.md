# Arquitectura

[Inicio](../README.md) · [Instalación](INSTALACION.md)

```mermaid
flowchart LR
  GLB[GLB local] --> UI[Visor Three.js]
  UI <-->|HTTP local| S[Servidor Node.js]
  S --> C[Catálogo e índices]
  C --> P[Pack01 en lectura]
  C --> R[Lector Gamebryo x86]
  S --> W[Taller y proyectos]
  W --> B[Blender en segundo plano]
  W --> N[Herramientas NIF, KF y KFM]
  N --> O[Copias de trabajo]
```

## Lectura

[server.mjs](../server.mjs) sirve una lista explícita de recursos en 127.0.0.1. El navegador abre los GLB locales. La ruta de demostración omite la inicialización del laboratorio. Si falla el catálogo en el arranque normal, el visor conserva la escena de ejemplo.

[El catálogo](../catalog.mjs) cruza índices con las entradas del paquete. [El lector](../native/reader.cpp) procesa geometría y animación en un proceso aparte. [maps.mjs](../maps.mjs) localiza imágenes y [textures.js](../web/textures.js) decodifica las texturas compatibles.

## Edición

- **Objetos**. [workshop.mjs](../workshop.mjs) coordina el trabajo con Blender y la exportación de posiciones en copias estáticas.
- **Personajes**. [actor.py](../blender/actor.py) prepara la escena y el esqueleto. [actor-export.mjs](../actor-export.mjs) gestiona las copias NIF y [kf-export.mjs](../kf-export.mjs) las acciones KF.
- **Transiciones**. [kfm.mjs](../kfm.mjs) gestiona cambios de referencias y transiciones. [project.mjs](../project.mjs) reúne los archivos de trabajo del personaje.

## Interfaz HTTP interna

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/environment` | Componentes detectados, sin exponer rutas locales ni permitir cambios de configuración |
| GET | `/ping`, `/list` | Actividad de la ventana y estado del catálogo |
| GET | `/item`, `/view` | Ficha y previsualización de una entrada |
| GET | `/workshop` | Estado de un objeto |
| POST | `/workshop`, `/actor`, `/kfm` | Operaciones locales con origen y cabecera X-Bridge verificados |

Las rutas del laboratorio dependen de los recursos instalados. Al solicitar la conversión estática, el navegador envía el GLB al servicio local mediante POST a /workshop. El conversor lee las posiciones y la topología en memoria. La vista previa y el guardado vuelven a ejecutar las comprobaciones del SDK y se comparan por SHA-256. El servidor comprueba el host y rechaza solicitudes marcadas como externas. Mantenelo limitado al equipo local.
