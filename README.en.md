# DMO Bridge: Map editor for Digimon Masters Online

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Windows checks](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.2 · Windows · Experimental**

Inspect GLB models, play their animations and review the scene hierarchy. With the v487 lab configured, you can also bring objects and characters into Blender and save compatible NIF, KF or KFM copies.

![DMO Bridge viewer displaying the animated Baliza scene](Vista-previa.png)

## Download for Windows x64

[Version 0.20.2 downloads](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.2) · Choose **DMO-Bridge-0.20.2-Setup-win-x64.exe** and double-click it to install. It includes Node.js and does not need administrator rights. There is also a portable ZIP. Use Chrome or Edge with WebGL. The viewer works without the DMO client.

**Compatibility:** The package reader works with compatible v16 HF/PF indexes. **Official Bridge does not support v32 and does not plan to add it.** [Check compatibility before connecting a client](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos).

**Independent forks:** If your team needs another format, we recommend maintaining support in your own fork. Your team is responsible for testing and documenting that variant; it is not part of official Bridge. [Full note on forks](docs/INSTALACION.md#variantes-de-la-comunidad).

Follow the lab setup guide to use the catalog and Blender tools. The **DMO** tab shows the status of each component. [Lab setup](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip).

## 3D map editor

In **Maps → Edit in 3D**, place, move and rotate objects, NPCs and portals in real time. Mark portal arrivals on the ground, reuse Pack03 positions, sculpt terrain and paint terrain base colors. The ZIP saves JSON projects. Native generation and v487 table verification require private adapters that are not distributed. Connect the lab to use local textured NIFs; markers stand in for them without a catalog. [Controls and limits](docs/MAPAS.md)

## Create a map project

Open **Maps** to design terrain on a grid, place NPCs, objects and portals, and test routes from the spawn point. Save and reopen your map as JSON. The playable DMO format is still pending. [Map editor guide](docs/MAPAS.md)

## From Blender to DMO

Export a GLB with embedded images from Blender. Choose **Import GLB → Prepare for DMO** and select a reference character. The panel lists unassigned actions and compares the skeleton if the reader is available. You can normalize compatible weights and rename animations in a copy. [Workflow and limits](docs/GUIA.md#preparar-un-glb-para-dmo)

## From GLB to NIF for static objects

Use an object template created in the DMO tab. Export GLB from Blender with **Custom Properties**, UVs and **+Y Up**. Import it, choose **Verify and preview NIF** and, if the preview is correct, **Save NIF copy**. This requires the lab. [Steps and compatibility](docs/GUIA.md#convertir-un-glb-estático-a-nif)

## Verify a project

In **Projects**, select the folder containing `Proyecto.json`. Check for missing, modified or additional files and compare two versions of the same actor in the standalone viewer. [Verification guide](docs/GUIA.md#verificar-y-comparar-proyectos) · [Prioritized backlog](docs/PENDIENTES.md)

## Review an animation

Use the arrow keys to adjust the pose, **I** and **O** to mark a range, and **P** to save the 3D view. Use **Report** to save the review position and restore it later. [Restore a review](docs/GUIA.md#revisión-de-animaciones)

## First run from source

Use Windows, Git, Node.js 26 with npm, and Chrome or Edge with WebGL.

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

Press **Space** to play Baliza. Double-click a part of the hierarchy to frame it. You can also drop a self-contained GLB up to 150 MB.

To open the viewer without checking the catalog, run `npm run demo` and open the address printed in the terminal. Press Ctrl+C to stop the server.

## Choose your workflow

| Goal | Requirements | Guide |
| --- | --- | --- |
| View a GLB or try Baliza | Basic installation | [Getting started](docs/GUIA.md#primer-recorrido) |
| Browse the v487 catalog | Compatible Pack01; native reader for 3D previews | [Lab](docs/INSTALACION.md#laboratorio-v487) |
| Edit objects, skeletons and actions | Lab and Blender 3.6 | [Editing workflows](docs/GUIA.md) |
| Understand how objects, Tamers and Digimon differ | Included reports | [Research](docs/investigacion/README.md) |
| Develop and test changes | Source code and module tests | [Architecture](docs/ARQUITECTURA.md) · [Contributing](CONTRIBUTING.md) |

**Release limits.** Bridge works on copies and reads Pack01 without changing it. Testing inside the game client is still pending. The repository excludes the client, proprietary SDK, extracted indexes, personal projects and executables.

[Full installation guide](docs/INSTALACION.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)
