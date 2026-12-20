# Instalación y diagnóstico

[Inicio](../README.md) · [Guía de uso](GUIA.md)

## Visor portátil

Descargá el ZIP win-x64 y su archivo .sha256 de la [release](https://github.com/zefirotxd/DMO-Bridge/releases/tag/v0.11.1). Compará el resultado de `Get-FileHash .\DMO-Bridge-0.11.1-win-x64.zip` con la suma publicada. Extraé el ZIP completo en una carpeta nueva y abrí DMO-Bridge.exe. El lanzador propio carece de firma digital. Esta distribución abre el visor en modo demo y no incluye el laboratorio.

Para crear el paquete desde el código fuente en Windows x64, instalá Python 3.11 o posterior, Node.js 26 y .NET Framework 4. Ejecutá `npm ci` y `npm run package:win`. La compilación necesita conexión para obtener las dependencias y la licencia de Node.js. El ZIP y su suma quedan en `dist`.

## Visor independiente

Después de clonar, ejecutá `npm ci` en la raíz. El archivo de bloqueo fija las versiones de Three.js, Lucide y Playwright Core. La instalación inicial necesita acceso al registro npm. El visor sirve las dependencias desde el equipo.

- `npm start` abre la ventana de la app. Chrome o Edge usan un perfil separado. El servicio termina tras unos tres minutos sin recibir señales de la ventana.
- `Iniciar.cmd` permite arrancar con doble clic después de instalar las dependencias.
- `npm run build:launcher` genera `DMO-Bridge.exe` con el compilador de .NET Framework 4 de Windows. Conservá el ejecutable en la raíz junto al código y las dependencias.
- `npm run demo` muestra una URL local e ignora el catálogo incluso si existe.

Para regenerar Baliza desde su fuente original, ejecutá el comando en una copia de trabajo. Sobrescribe el GLB y genera el archivo editable de Blender en la carpeta del ejemplo.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 3.6\blender.exe' -b --factory-startup --python-exit-code 1 -P examples/crear_baliza.py
```

## Laboratorio v487

Usá únicamente recursos locales autorizados. El laboratorio espera carpetas hermanas. Los informes Markdown incluidos documentan la investigación y los TSV deben existir por separado.

```text
carpeta-de-trabajo/
├── DMO-Bridge/
├── client/Data/
│   ├── pack01.hf
│   └── pack01.pf
├── client-v487-source/Gamebryo2.3/
│   ├── GB_Include/
│   └── GB_Lib/ReleaseLib/
└── Investigacion-DMO-v487/
    ├── digimon.tsv
    ├── fichas-tamer.tsv
    ├── pack01-modelos.tsv
    ├── pack01-acciones.tsv
    └── pack01-instancias.tsv
```

El índice HF debe ser versión 16 y corresponder al PF. Los TSV se leen en UTF-8, con encabezado y columnas separadas por tabulaciones. El orden importa.

| Tabla | Columnas en orden |
| --- | --- |
| digimon.tsv | ID, Modelo, Nombre, Ruta, Extraido |
| fichas-tamer.tsv | ID, Nombre, Sonido, Tipo, Habilidades, Parte, Genero, Modelo, KFMextraido |
| pack01-modelos.tsv | Modelo, Grupo, KFM, Extraido, EnPack, ComparacionKFM, NIF, NIFenPack, Raiz, Declaradas, Leidas, KFsinIndice, EstructuraLocalizada |
| pack01-acciones.tsv | Modelo, ID, KF, Indice, EnPack |
| pack01-instancias.tsv | Terreno, ID, Ruta, EnIndice, X, Y, Z, Escala, Grupos, Puntos, Flags, Hoja |

1. Instalá Visual Studio 2022 Community con herramientas de C++ para x86 y Windows SDK. [El script](../native/build.cmd) usa la ruta predeterminada de Community y las bibliotecas x86 NiCollision, NiParticle, NiAnimation, NiMain y NiSystem.
2. Ejecutá `npm run build:native` para compilar reader, truck, kf y kfm.
3. Instalá Blender 3.6 en la ruta del ejemplo o definí `$env:BRIDGE_BLENDER` con la ruta completa del ejecutable. Para las pruebas de interfaz instalá Chrome.
4. Ejecutá `npm run scan` para crear el índice local de candidatos `objetos.json`. Reiniciá la app tras actualizarlo.
5. Ejecutá `npm run test:lab` para comprobar lectura, edición, exportación e interfaz. Estas pruebas generan archivos locales. Usá un entorno de pruebas separado de tus proyectos.

## Diagnóstico

| Síntoma | Comprobación |
| --- | --- |
| Solo aparece Baliza | Si usaste demo es lo esperado. Ejecutá `node server.mjs` para ver el error de catálogo en la terminal. |
| El catálogo abre pero falla la vista 3D | Verificá la compilación x86 y que el PF corresponda al índice HF. |
| Malla gris | Revisá Mapas base en el inspector. Puede faltar la imagen o su formato puede ser incompatible. |
| El GLB no carga | Exportá como binario con recursos integrados, sin Draco, Meshopt ni KTX2. |
| Puerto ocupado | Quitá la variable `BRIDGE_PORT` para volver al puerto automático. |

`BRIDGE_PROJECT` permite cambiar la ubicación de trabajo del taller. Elegí una carpeta de pruebas independiente.
