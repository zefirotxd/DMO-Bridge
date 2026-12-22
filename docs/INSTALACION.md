# Instalación y diagnóstico

[Inicio](../README.md) · [Guía de uso](GUIA.md)

## Instalar con Setup.exe

Desde la [versión 0.20.3](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.3), descargá **DMO-Bridge-0.20.3-Setup-win-x64.exe** y ejecutalo. Crea un acceso en Inicio y no necesita permisos de administrador. No carga archivos del juego ni altera instalaciones anteriores; tampoco sobrescribe una versión que ya esté instalada. El ejecutable no tiene firma digital. El archivo .sha256 de GitHub permite comprobar su integridad. El catálogo y las herramientas del laboratorio todavía requieren configuración aparte.

## Visor portátil

Descargá el ZIP win-x64 y su archivo .sha256 de la [release](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.3). Compará el resultado de `Get-FileHash .\DMO-Bridge-0.20.3-win-x64.zip` con la suma publicada. Extraé el ZIP completo en una carpeta nueva y abrí DMO-Bridge.exe. El lanzador propio carece de firma digital. Sin configuración se inicia el visor independiente. La distribución incluye los scripts de Blender y el código de las herramientas nativas.

El editor de **Mapas** permite diseñar y guardar planos sin instalar el cliente. La compilación de herramientas del catálogo y Blender no instala el generador de terrenos de MapTool. Los adaptadores de exportación nativa, el SDK y los datos del juego quedan fuera del ZIP. Consultá la [guía de mapas](MAPAS.md).

## Instalación opcional por usuario

Ejecutá **Instalar.cmd** desde el ZIP extraído. Comprueba los archivos contra el manifiesto, copia la distribución en `%LOCALAPPDATA%\Programs\DMO Bridge\0.20.3` y crea un acceso en Inicio. Si la versión ya existe, conserva la carpeta y se detiene. No requiere permisos de administrador. La carpeta original sigue funcionando como aplicación portátil.

Cada versión mantiene sus proyectos, índices generados y configuración por separado. Respaldá `proyectos` antes de retirar una instalación. Para desinstalar, cerrá la app y quitá únicamente el acceso directo y la carpeta de esa versión tras resguardar tus archivos.

## Compatibilidad de clientes y recursos

| Caso | Estado en DMO Bridge 0.20.3 |
| --- | --- |
| Visor GLB y planos de Bridge | Funcionan sin cliente de DMO ni carpeta de laboratorio. |
| Cliente v487 con Pack01 HF/PF v16 del formato comprobado | Lectura local del catálogo. Se detecta Model.dat dentro de Pack01 o en el Data del mismo cliente. |
| Pack03 HF/PF v16 compatible | Tablas de mapas, NPC y portales. Es opcional para el visor; los datos del juego no vienen en el instalador. |
| Clientes con índices HF v32 | **No soportado.** Elegir Model.dat aparte, cambiarle el nombre al paquete o usar Windows de 64 bits no agrega compatibilidad. |
| Otras variantes de cliente o paquetes protegidos | No se garantiza compatibilidad ni se saltan protecciones. El visor independiente sigue disponible. |
| Vistas nativas NIF/KF/KFM, algunos objetos y flujos de Blender | Requieren herramientas locales y, en algunos casos, índices adicionales compatibles. |
| Instalar o recorrer en DMO un mapa exportado por Bridge | No está validado en la versión pública. Guardar un plano de Bridge no modifica el juego. |

El número v16 o v32 identifica el formato del índice del paquete, no la arquitectura de Windows. Si el catálogo falla, comprobá el formato del cliente antes de buscar un archivo aparte. No mezcles archivos de servidores distintos.

### Variantes de la comunidad

**No está previsto añadir compatibilidad con índices v32 al Bridge oficial.** Si tu equipo mantiene un cliente con un formato distinto y necesita integrarlo, recomendamos que mantenga esa compatibilidad en su **propio fork**, siempre que cuente con permiso para reutilizar el código y los datos necesarios. Para esas variantes, utilicen interfaces, herramientas o exportaciones autorizadas del cliente. No es un cambio de arquitectura de Windows ni alcanza con indicar otro Model.dat.

Cada fork debería documentar los clientes y las funciones que verificó con sus propios ejemplos, y dejar claro qué no probó. La tabla de arriba describe **DMO Bridge oficial**; un fork es independiente y no agrega soporte al proyecto oficial.

## Activar el laboratorio desde el ZIP

No se necesita un laboratorio para abrir el editor. En la pestaña **DMO**, elegí **Conectar mi cliente de DMO**, o ejecutá **Conectar mi cliente de DMO.cmd**. Seleccioná tu carpeta del cliente o su subcarpeta Data. Bridge guarda la ruta en cliente.txt y lee Pack01 y, si existe, Pack03 sin copiarlos ni descomprimirlos. Cerrá y volvé a abrir Bridge después de elegir la carpeta. Bridge detecta Model.dat automáticamente dentro de Pack01 o, si no está en el paquete, en ese mismo Data. No hay que buscar ni extraer el archivo por separado.

Con un cliente compatible, podés consultar modelos y abrir terrenos desde Pack03 sin nuestros informes privados. Para algunas vistas 3D, el catálogo avanzado de objetos y los flujos de Blender se necesitan herramientas o índices adicionales. No bloquean el editor.

### Configuración avanzada

Un laboratorio ya configurado sigue funcionando. Los usuarios que necesiten el SDK y estas funciones pueden indicar la raíz mediante BRIDGE_ROOT o laboratorio.txt y seguir la referencia de laboratorio de más abajo. El selector de cliente no toca esa configuración.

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
