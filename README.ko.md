# DMO Bridge: Digimon Masters Online용 지도 편집기

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Windows 검증](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.2 · Windows · 시험 버전**

GLB 모델을 검사하고 애니메이션을 재생하며 장면 계층을 확인할 수 있습니다. v487 랩을 설정하면 오브젝트와 캐릭터를 Blender로 가져가 호환되는 NIF, KF 또는 KFM 사본을 저장할 수 있습니다.

![애니메이션 장면 Baliza를 표시하는 DMO Bridge 뷰어](Vista-previa.png)

## Windows x64 다운로드

[0.20.2 다운로드](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.2) · **DMO-Bridge-0.20.2-Setup-win-x64.exe**를 선택하고 두 번 클릭해 설치하세요. Node.js가 포함되어 있으며 관리자 권한이 필요하지 않습니다. 휴대용 ZIP도 있습니다. WebGL을 지원하는 Chrome 또는 Edge가 필요하며, 뷰어는 DMO 클라이언트 없이 작동합니다.

**호환성:** 호환되는 v16 HF/PF 인덱스를 읽을 수 있습니다. **공식 Bridge는 v32를 지원하지 않으며 추가할 계획도 없습니다.** [클라이언트를 연결하기 전에 호환성 확인](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos).

**독립 포크:** 다른 형식이 필요한 팀은 자체 포크에서 지원을 유지하는 것이 좋습니다. 해당 변형의 시험과 문서화는 각 팀의 책임이며 Bridge 공식 지원에 포함되지 않습니다. [포크 안내 전문](docs/INSTALACION.md#variantes-de-la-comunidad).

카탈로그와 Blender 도구를 사용하려면 랩을 설정하세요. **DMO** 탭에서 구성 요소의 상태를 확인할 수 있습니다. [랩 설정](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip).

## 3D 지도 편집기

**지도 → 3D로 편집**에서 오브젝트, NPC, 포털을 실시간으로 배치·이동·회전할 수 있습니다. 포털 도착 지점을 표시하고 Pack03의 배치를 재사용하며 지형 높이와 바탕색을 편집할 수 있습니다. ZIP 배포판은 JSON 프로젝트를 저장합니다. 네이티브 지형 생성과 v487 테이블 검증에는 배포에 포함되지 않는 비공개 어댑터가 필요합니다. 랩을 연결하면 텍스처가 적용된 로컬 NIF를 사용하고, 카탈로그가 없으면 마커가 표시됩니다. [조작과 제한](docs/MAPAS.md)

## 지도 프로젝트 만들기

**지도**에서 격자 위에 지형을 설계하고 NPC, 오브젝트, 포털을 배치하며 시작점에서 경로를 시험하세요. JSON으로 저장하고 다시 열 수 있습니다. DMO에서 플레이할 수 있는 형식은 아직 준비되지 않았습니다. [지도 편집기 안내](docs/MAPAS.md)

## Blender에서 DMO로

Blender에서 이미지가 포함된 GLB를 내보내세요. **GLB 가져오기 → DMO용 준비**에서 기준 캐릭터를 선택합니다. 패널은 할당되지 않은 동작을 표시하고, 리더가 있으면 스켈레톤을 비교합니다. 사본에서 호환되는 웨이트를 정규화하고 애니메이션 이름을 바꿀 수 있습니다. [작업 흐름과 제한](docs/GUIA.md#preparar-un-glb-para-dmo)

## 정적 오브젝트를 GLB에서 NIF로

DMO 탭에서 만든 오브젝트 템플릿을 사용하세요. Blender에서 **사용자 지정 속성**, UV, **+Y 위쪽** 설정으로 GLB를 내보냅니다. 가져온 다음 **NIF 검증 및 미리 보기**를 실행하고 결과가 맞으면 **NIF 사본 저장**을 선택합니다. 랩이 필요합니다. [절차와 호환성](docs/GUIA.md#convertir-un-glb-estático-a-nif)

## 프로젝트 검증

**프로젝트**에서 `Proyecto.json`이 들어 있는 폴더를 선택하세요. 누락·변경·추가 파일을 확인하고 독립 뷰어에서 같은 캐릭터의 두 버전을 비교할 수 있습니다. [검증 안내](docs/GUIA.md#verificar-y-comparar-proyectos) · [우선순위 작업](docs/PENDIENTES.md)

## 애니메이션 검토

화살표로 포즈를 조정하고 **I**, **O**로 구간을 표시하며 **P**로 3D 화면을 저장하세요. **보고서**로 검토 위치를 저장하고 나중에 복원할 수 있습니다. [검토 위치 복원](docs/GUIA.md#revisión-de-animaciones)

## 소스 코드에서 처음 실행하기

Windows, Git, npm이 포함된 Node.js 26, WebGL 호환 Chrome 또는 Edge를 사용하세요.

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

**스페이스바**로 Baliza를 재생하세요. 계층의 부품을 두 번 클릭하면 화면에 맞춰 표시됩니다. 150 MB 이하의 자체 포함 GLB도 끌어 놓을 수 있습니다.

카탈로그를 읽지 않고 뷰어를 열려면 `npm run demo`를 실행하고 터미널에 표시된 주소를 여세요. Ctrl+C로 서버를 종료합니다.

## 작업 선택

| 목표 | 요구 사항 | 안내 |
| --- | --- | --- |
| GLB 보기 또는 Baliza 체험 | 기본 설치 | [시작하기](docs/GUIA.md#primer-recorrido) |
| v487 카탈로그 탐색 | 호환 Pack01, 3D 미리 보기에는 네이티브 리더 | [랩](docs/INSTALACION.md#laboratorio-v487) |
| 오브젝트, 스켈레톤, 동작 편집 | 랩과 Blender 3.6 | [편집 작업 흐름](docs/GUIA.md) |
| 오브젝트, 테이머, 디지몬의 차이 이해 | 포함된 보고서 | [연구](docs/investigacion/README.md) |
| 변경 사항 개발 및 시험 | 소스 코드와 모듈 테스트 | [아키텍처](docs/ARQUITECTURA.md) · [기여 안내](CONTRIBUTING.md) |

**이 버전의 제한.** Bridge는 사본에서 작업하며 Pack01을 변경하지 않고 읽습니다. 게임 클라이언트 내 검증은 아직 완료되지 않았습니다. 이 저장소에는 클라이언트, 독점 SDK, 추출된 인덱스, 개인 프로젝트, 실행 파일이 포함되지 않습니다.

[전체 설치 안내](docs/INSTALACION.md) · [변경 내역](CHANGELOG.md) · [보안](SECURITY.md)
