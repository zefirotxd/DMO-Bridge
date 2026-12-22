# DMO Bridge: Digimon Masters Online 向けマップエディター

[Español](README.md) · [English](README.en.md) · [Português](README.pt.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

[![Windows での検証](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zefirotxd/digimon-masters-map-editor/actions/workflows/ci.yml)
**0.20.3 · Windows · 実験版**

GLB モデルの確認、アニメーションの再生、シーン階層の確認ができます。v487 ラボを設定すると、オブジェクトやキャラクターを Blender に移し、互換性のある NIF・KF・KFM のコピーを保存できます。

![アニメーションシーン Baliza を表示した DMO Bridge ビューアー](Vista-previa.png)

## Windows x64 版のダウンロード

[バージョン 0.20.3 のダウンロード](https://github.com/zefirotxd/digimon-masters-map-editor/releases/tag/v0.20.3) · **DMO-Bridge-0.20.3-Setup-win-x64.exe** を選び、ダブルクリックしてインストールします。Node.js が含まれ、管理者権限は不要です。ポータブル ZIP も利用できます。WebGL 対応の Chrome または Edge が必要です。ビューアーは DMO クライアントなしで動きます。

**互換性:** 対応する v16 の HF/PF インデックスを読み込めます。**公式 Bridge は v32 をサポートせず、追加予定もありません。** [クライアント接続前に互換性を確認](docs/INSTALACION.md#compatibilidad-de-clientes-y-recursos).

**独立したフォーク:** 別形式が必要なチームには、自分たちのフォークで対応を維持することを勧めます。検証と文書化は各チームが担当し、公式 Bridge のサポートには含まれません。 [フォークに関する詳しい案内](docs/INSTALACION.md#variantes-de-la-comunidad).

カタログと Blender のツールを使うにはラボを設定します。各コンポーネントの状態は **DMO** タブで確認できます。 [ラボの設定](docs/INSTALACION.md#activar-el-laboratorio-desde-el-zip).

## 3D マップエディター

**マップ → 3D で編集**でオブジェクト、NPC、ポータルをリアルタイムに配置、移動、回転します。地面でポータルの到着地点を指定し、Pack03 の配置を再利用して、地形の起伏や基本色を編集できます。ZIP 版は JSON プロジェクトを保存できます。ネイティブ生成と v487 テーブルの検証には未配布の非公開アダプターが必要です。ラボに接続するとローカルのテクスチャ付き NIF を利用でき、カタログがない場合はマーカーが表示されます。 [操作と制限](docs/MAPAS.md)

## マッププロジェクトの作成

**マップ**を開き、グリッド上で地形を設計し、NPC、オブジェクト、ポータルを配置して、開始地点からの経路を確認します。JSON で保存して再度開けます。DMO でプレイできる形式への対応は未完了です。 [エディターの使い方](docs/MAPAS.md)

## Blender から DMO へ

Blender から画像を埋め込んだ GLB を書き出します。**GLB を読み込む → DMO 用に準備**で基準キャラクターを選びます。未割り当てのアクションが一覧に表示され、リーダーがあればスケルトンを比較できます。コピー上で対応するウェイトの正規化やアニメーション名の変更が可能です。 [手順と制限](docs/GUIA.md#preparar-un-glb-para-dmo)

## 静的オブジェクトを GLB から NIF へ

DMO タブで作成したオブジェクトテンプレートを使用します。Blender で **カスタムプロパティ**、UV、**+Y 上方向**を有効にして GLB を書き出します。読み込み後、**NIF を検証してプレビュー**し、問題なければ **NIF のコピーを保存**します。ラボが必要です。 [手順と互換性](docs/GUIA.md#convertir-un-glb-estático-a-nif)

## プロジェクトの検証

**プロジェクト**で `Proyecto.json` のあるフォルダーを選びます。不足、変更、追加されたファイルを確認し、独立ビューアーで同じキャラクターの二つの版を比較できます。 [検証ガイド](docs/GUIA.md#verificar-y-comparar-proyectos) · [優先度付きの未対応項目](docs/PENDIENTES.md)

## アニメーションのレビュー

矢印キーでポーズを調整し、**I** と **O** で範囲を設定し、**P** で 3D ビューを保存します。**レポート**でレビュー位置を保存し、後で復元できます。 [レビューの復元](docs/GUIA.md#revisión-de-animaciones)

## ソースから初めて起動する

Windows、Git、npm 付き Node.js 26、WebGL 対応の Chrome または Edge を使用してください。

```powershell
git clone https://github.com/zefirotxd/digimon-masters-map-editor.git
cd digimon-masters-map-editor
npm ci
npm test
npm start
```

**スペース**で Baliza を再生します。階層内の部品をダブルクリックすると画面に収まるように表示されます。自己完結型の GLB は 150 MB までドラッグして開けます。

カタログを参照せずにビューアーを起動するには `npm run demo` を実行し、ターミナルに表示されたアドレスを開きます。サーバーは Ctrl+C で停止します。

## 作業フローを選ぶ

| 目的 | 必要なもの | ガイド |
| --- | --- | --- |
| GLB を見る・Baliza を試す | 基本インストール | [はじめに](docs/GUIA.md#primer-recorrido) |
| v487 カタログを閲覧 | 互換 Pack01・3D プレビュー用ネイティブリーダー | [ラボ](docs/INSTALACION.md#laboratorio-v487) |
| オブジェクト、スケルトン、アクションを編集 | ラボと Blender 3.6 | [編集フロー](docs/GUIA.md) |
| オブジェクト、テイマー、デジモンの違いを理解する | 付属レポート | [調査資料](docs/investigacion/README.md) |
| 変更を開発・テストする | ソースと各モジュールのテスト | [アーキテクチャ](docs/ARQUITECTURA.md) · [貢献ガイド](CONTRIBUTING.md) |

**この版の制限.** Bridge はコピー上で作業し、Pack01 を変更せずに読み込みます。ゲームクライアント内での検証は未完了です。リポジトリにはクライアント、専有 SDK、抽出したインデックス、個人プロジェクト、実行ファイルは含まれません。

[完全なインストールガイド](docs/INSTALACION.md) · [変更履歴](CHANGELOG.md) · [セキュリティ](SECURITY.md)
