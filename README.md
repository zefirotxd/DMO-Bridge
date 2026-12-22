# DMO Bridge: editor de mapas para Digimon Masters Online

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Verificación en Windows](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.3 · Windows · Experimental**

Inspeccioná modelos GLB, reproducí sus animaciones y revisá la jerarquía de la escena. Con el laboratorio v487 configurado también podés llevar objetos y personajes a Blender y guardar copias NIF, KF o KFM compatibles.

![Visor de DMO Bridge con la escena animada Baliza](Vista-previa.png)

## Descarga para Windows x64

En [Descargas de la versión 0.20.3](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.3), elegí **DMO-Bridge-0.20.3-Setup-win-x64.exe** e instalá con doble clic. No requiere administrador e incluye Node.js. También podés usar el ZIP portátil. Necesitás Chrome o Edge con WebGL; el visor funciona sin el cliente de DMO.

**Compatibilidad:** el lector de paquetes soporta índices HF/PF v16 compatibles. **Bridge oficial no soporta índices v32 y no tiene previsto añadir ese soporte.** Consultá [qué funciona y qué no](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos) antes de conectar un cliente.

**Forks independientes:** Si tu equipo necesita compatibilidad con otro formato, recomendamos mantenerla en su propio fork. Cada equipo se hace cargo de probar y documentar su variante; ese soporte no forma parte de DMO Bridge oficial. [Ver la nota completa en la guía](https://github.com/zefirotxd/digimon-masters-map-editor/blob/main/docs/INSTALACION.md#variantes-de-la-comunidad).

Para activar el catálogo y las herramientas de Blender, seguí la [configuración del laboratorio](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip). La pestaña **DMO** muestra el estado de cada componente.

## Editor 3D de mapas

En **Mapas → Editar en 3D** colocá, mové y orientá objetos, NPC y portales en tiempo real. Podés marcar la llegada de un portal sobre el suelo y reutilizar ubicaciones de Pack03. Esculpí el relieve y pintá el color base. El ZIP permite guardar proyectos JSON. La generación nativa y la verificación de tablas en v487 requieren adaptadores privados fuera de la distribución. Conectá tu laboratorio para usar modelos NIF locales con texturas. Sin catálogo se muestran marcadores. [Controles y límites](docs/MAPAS.md)

## Crear un plano

Abrí **Mapas** para diseñar el terreno en una grilla, ubicar NPC, objetos y portales, y probar rutas desde la aparición. Guardá y reabrí el plano como JSON. El formato jugable de DMO sigue pendiente. [Guía del editor](docs/MAPAS.md)

## De Blender a DMO

Exportá desde Blender en GLB con imágenes integradas. Abrí **Importar GLB → Preparar para DMO** y elegí el personaje de referencia. El panel lista las acciones sin asignar y compara el esqueleto si está disponible el lector. Podés normalizar pesos compatibles y renombrar animaciones en una copia. [Ver el recorrido y sus límites](docs/GUIA.md#preparar-un-glb-para-dmo).

## De GLB a NIF para objetos estáticos

Usá una plantilla de objeto creada en la pestaña DMO. Exportá el GLB desde Blender con **Propiedades personalizadas**, UV y **+Y arriba**. Al importarlo, elegí **Verificar y previsualizar NIF** y, si el resultado es correcto, **Guardar copia NIF**. Requiere el laboratorio. [Pasos y compatibilidad](docs/GUIA.md#convertir-un-glb-estático-a-nif).

## Verificar un proyecto

En **Proyectos** seleccioná la carpeta que contiene `Proyecto.json`. Podés revisar archivos faltantes, modificados o adicionales y comparar dos versiones del mismo actor desde el visor independiente. [Guía de verificación](docs/GUIA.md#verificar-y-comparar-proyectos) · [Pendientes priorizados](docs/PENDIENTES.md)

## Revisar una animación

Usá las flechas para afinar la pose, **I** y **O** para marcar el tramo y **P** para guardar la vista 3D. Con **Informe** podés guardar el punto de revisión y [recuperarlo después](docs/GUIA.md#revisión-de-animaciones).

## Primer inicio desde el código fuente

Usá Windows, Git, Node.js 26 con npm y Chrome o Edge con WebGL.

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

Presioná **Espacio** para animar Baliza. Hacé doble clic en una pieza de la jerarquía para encuadrarla. También podés arrastrar un GLB autocontenido de hasta 150 MB.

Para abrir el visor sin consultar el catálogo, ejecutá `npm run demo` y abrí la dirección que aparece en la terminal. Cerrá el servidor con Ctrl+C.

## Elegí el recorrido

| Objetivo | Qué necesitás | Guía |
| --- | --- | --- |
| Ver un GLB o probar Baliza | Instalación básica | [Primer recorrido](docs/GUIA.md#primer-recorrido) |
| Explorar el catálogo v487 | Pack01 compatible y lector nativo para la vista 3D | [Laboratorio](docs/INSTALACION.md#laboratorio-v487) |
| Editar objetos, esqueletos y acciones | Laboratorio y Blender 3.6 | [Flujos de edición](docs/GUIA.md) |
| Entender las diferencias entre objetos, tamers y Digimon | Informes incluidos | [Investigación](docs/investigacion/README.md) |
| Desarrollar y probar cambios | Código fuente y pruebas según el módulo | [Arquitectura](docs/ARQUITECTURA.md) · [Contribuir](CONTRIBUTING.md) |

**Límite de la versión**. El editor trabaja con copias y lee Pack01 sin modificarlo. La comprobación dentro del cliente sigue pendiente. El repositorio excluye el cliente, el SDK propietario, los índices extraídos, proyectos personales y ejecutables.

[Instalación completa](docs/INSTALACION.md) · [Cambios](CHANGELOG.md) · [Seguridad](SECURITY.md)
