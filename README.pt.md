# DMO Bridge: Editor de mapas para Digimon Masters Online

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Verificações no Windows](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.2 · Windows · Experimental**

Inspecione modelos GLB, reproduza as animações e veja a hierarquia da cena. Com o laboratório v487 configurado, também é possível levar objetos e personagens ao Blender e salvar cópias NIF, KF ou KFM compatíveis.

![Visualizador do DMO Bridge com a cena animada Baliza](Vista-previa.png)

## Download para Windows x64

[Downloads da versão 0.20.2](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.2) · Escolha **DMO-Bridge-0.20.2-Setup-win-x64.exe** e clique duas vezes para instalar. Inclui Node.js e não exige privilégios de administrador. Há também um ZIP portátil. Use Chrome ou Edge com WebGL. O visualizador funciona sem o cliente DMO.

**Compatibilidade:** O leitor aceita índices HF/PF v16 compatíveis. **O Bridge oficial não oferece suporte a v32 e não planeja adicioná-lo.** [Confira a compatibilidade antes de conectar um cliente](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos).

**Forks independentes:** Se sua equipe precisa de outro formato, recomendamos manter o suporte em um fork próprio. A equipe testa e documenta sua variante; ela não faz parte do Bridge oficial. [Nota completa sobre forks](docs/INSTALACION.md#variantes-de-la-comunidad).

Para usar o catálogo e as ferramentas do Blender, configure o laboratório. A aba **DMO** exibe o estado de cada componente. [Configuração do laboratório](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip).

## Editor de mapas 3D

Em **Mapas → Editar em 3D**, posicione, mova e gire objetos, NPCs e portais em tempo real. Marque a chegada de portais no chão, reutilize posições do Pack03, esculpa o relevo e pinte a cor base. O ZIP salva projetos JSON. A geração nativa e a verificação de tabelas v487 requerem adaptadores privados não distribuídos. Conecte o laboratório para usar NIFs locais com texturas; sem catálogo, aparecem marcadores. [Controles e limites](docs/MAPAS.md)

## Criar um projeto de mapa

Abra **Mapas** para desenhar o terreno em uma grade, colocar NPCs, objetos e portais e testar caminhos desde o ponto inicial. Salve e reabra o projeto como JSON. O formato jogável no DMO ainda está pendente. [Guia do editor](docs/MAPAS.md)

## Do Blender ao DMO

Exporte um GLB com imagens incorporadas no Blender. Escolha **Importar GLB → Preparar para DMO** e selecione o personagem de referência. O painel lista ações sem associação e compara o esqueleto se o leitor estiver disponível. É possível normalizar pesos compatíveis e renomear animações em uma cópia. [Fluxo e limites](docs/GUIA.md#preparar-un-glb-para-dmo)

## De GLB para NIF em objetos estáticos

Use um modelo de objeto criado na aba DMO. Exporte GLB no Blender com **Propriedades personalizadas**, UV e **+Y para cima**. Importe, escolha **Verificar e pré-visualizar NIF** e, se estiver correto, **Salvar cópia NIF**. Exige o laboratório. [Etapas e compatibilidade](docs/GUIA.md#convertir-un-glb-estático-a-nif)

## Verificar um projeto

Em **Projetos**, selecione a pasta com `Proyecto.json`. Verifique arquivos ausentes, alterados ou adicionais e compare duas versões do mesmo personagem no visualizador independente. [Guia de verificação](docs/GUIA.md#verificar-y-comparar-proyectos) · [Pendências priorizadas](docs/PENDIENTES.md)

## Revisar uma animação

Use as setas para ajustar a pose, **I** e **O** para marcar o intervalo e **P** para salvar a vista 3D. Use **Relatório** para guardar a posição de revisão e restaurá-la depois. [Restaurar uma revisão](docs/GUIA.md#revisión-de-animaciones)

## Primeira execução a partir do código-fonte

Use Windows, Git, Node.js 26 com npm e Chrome ou Edge com WebGL.

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

Pressione **Espaço** para animar Baliza. Clique duas vezes em uma peça da hierarquia para enquadrá-la. É possível arrastar um GLB autocontido de até 150 MB.

Para abrir o visualizador sem consultar o catálogo, execute `npm run demo` e abra o endereço exibido no terminal. Encerre o servidor com Ctrl+C.

## Escolha seu fluxo

| Objetivo | Requisitos | Guia |
| --- | --- | --- |
| Ver um GLB ou experimentar Baliza | Instalação básica | [Primeiros passos](docs/GUIA.md#primer-recorrido) |
| Explorar o catálogo v487 | Pack01 compatível; leitor nativo para prévias 3D | [Laboratório](docs/INSTALACION.md#laboratorio-v487) |
| Editar objetos, esqueletos e ações | Laboratório e Blender 3.6 | [Fluxos de edição](docs/GUIA.md) |
| Entender as diferenças entre objetos, Tamers e Digimon | Relatórios incluídos | [Pesquisa](docs/investigacion/README.md) |
| Desenvolver e testar mudanças | Código-fonte e testes dos módulos | [Arquitetura](docs/ARQUITECTURA.md) · [Contribuir](CONTRIBUTING.md) |

**Limites desta versão.** O Bridge trabalha com cópias e lê o Pack01 sem modificá-lo. A verificação no cliente do jogo ainda não foi concluída. O repositório não inclui o cliente, o SDK proprietário, índices extraídos, projetos pessoais ou executáveis.

[Guia completo de instalação](docs/INSTALACION.md) · [Histórico de mudanças](CHANGELOG.md) · [Segurança](SECURITY.md)
