# DMO Bridge: Digimon Masters Online 地图编辑器

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Windows 验证](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.2 · Windows · 实验版本**

查看 GLB 模型、播放动画并检查场景层级。配置 v487 实验室后，还可以将物体和角色带入 Blender，保存兼容的 NIF、KF 或 KFM 副本。

![显示 Baliza 动画场景的 DMO Bridge 查看器](Vista-previa.png)

## 下载 Windows x64 版

[0.20.2 版下载](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.2) · 选择 **DMO-Bridge-0.20.2-Setup-win-x64.exe** 并双击安装。包含 Node.js，无需管理员权限。也可使用便携 ZIP。请使用支持 WebGL 的 Chrome 或 Edge。查看器不依赖 DMO 客户端。

**兼容性:** 读取器支持兼容的 v16 HF/PF 索引。**官方 Bridge 不支持 v32，也不计划加入支持。** [连接客户端前请查看兼容性](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos).

**独立分支:** 如果你的团队需要支持其他格式，建议在自己的 fork 中维护。各团队负责测试并记录自己的变体，不属于 Bridge 官方支持。 [查看分支说明](docs/INSTALACION.md#variantes-de-la-comunidad).

请按实验室指南配置目录和 Blender 工具。**DMO** 选项卡显示各组件的状态。 [实验室配置](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip).

## 3D 地图编辑器

在 **地图 → 以 3D 编辑** 中实时放置、移动和旋转物体、NPC 和传送门。可在地面标记传送门到达点、复用 Pack03 位置、塑造地形及绘制底色。ZIP 版可保存 JSON 项目。原生生成和 v487 表格验证需要未随软件分发的专用适配器。连接实验室可使用带纹理的本地 NIF；无目录时会显示标记。 [操作与限制](docs/MAPAS.md)

## 创建地图项目

打开 **地图**，在网格上设计地形、放置 NPC、物体和传送门，并检查从出生点出发的路径。项目可保存为 JSON 并重新打开。DMO 可游玩格式仍未完成。 [地图编辑指南](docs/MAPAS.md)

## 从 Blender 到 DMO

从 Blender 导出内嵌图像的 GLB。选择 **导入 GLB → 为 DMO 准备**，然后选择参考角色。面板显示未分配的动作；若有读取器，也可比较骨架。可以在副本中归一化兼容的权重并重命名动画。 [流程与限制](docs/GUIA.md#preparar-un-glb-para-dmo)

## 静态物体：从 GLB 转为 NIF

使用在 DMO 选项卡创建的物体模板。在 Blender 中启用 **自定义属性**、UV 和 **+Y 向上** 导出 GLB。导入后选择 **验证并预览 NIF**；确认无误后选择 **保存 NIF 副本**。需要实验室。 [步骤与兼容性](docs/GUIA.md#convertir-un-glb-estático-a-nif)

## 验证项目

在 **项目** 中选择包含 `Proyecto.json` 的文件夹。可检查缺失、修改和额外文件，也可在独立查看器中比较同一角色的两个版本。 [验证指南](docs/GUIA.md#verificar-y-comparar-proyectos) · [优先待办事项](docs/PENDIENTES.md)

## 检查动画

使用方向键调整姿势、用 **I** 和 **O** 标记区间、用 **P** 保存 3D 视图。通过 **报告** 保存检查位置，稍后可恢复。 [恢复检查位置](docs/GUIA.md#revisión-de-animaciones)

## 首次从源码运行

请使用 Windows、Git、带 npm 的 Node.js 26，以及支持 WebGL 的 Chrome 或 Edge。

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

按 **空格键** 播放 Baliza。双击层级中的部件可在视图中聚焦。也可以拖入不超过 150 MB 的自包含 GLB。

若不读取目录即可打开查看器，运行 `npm run demo` 并打开终端显示的网址。按 Ctrl+C 停止服务。

## 选择工作流程

| 目标 | 要求 | 指南 |
| --- | --- | --- |
| 查看 GLB 或试用 Baliza | 基础安装 | [快速入门](docs/GUIA.md#primer-recorrido) |
| 浏览 v487 目录 | 兼容的 Pack01；3D 预览需原生读取器 | [实验室](docs/INSTALACION.md#laboratorio-v487) |
| 编辑物体、骨架与动作 | 实验室和 Blender 3.6 | [编辑流程](docs/GUIA.md) |
| 了解物体、驯兽师和数码兽的区别 | 随附报告 | [研究](docs/investigacion/README.md) |
| 开发和测试修改 | 源码及模块测试 | [架构](docs/ARQUITECTURA.md) · [参与贡献](CONTRIBUTING.md) |

**版本限制.** Bridge 在副本上工作，读取 Pack01 时不会修改它。游戏客户端内验证仍未完成。仓库不包含游戏客户端、专有 SDK、提取的索引、个人项目或可执行文件。

[完整安装指南](docs/INSTALACION.md) · [变更记录](CHANGELOG.md) · [安全](SECURITY.md)
