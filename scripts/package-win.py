"""Build a portable viewer from an explicit file list and a verified Node runtime."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf8'))['version']
NODE = 'v26.13.1'
SHA256 = 'f5109dc868ec38703ad8f305e0aceece717cb60d4889873f434017af4e96cccb'
NAME = f'DMO-Bridge-{VERSION}-win-x64'
DEST = ROOT / 'dist'
FILES = """
DMO-Bridge.exe server.mjs terrain.mjs terrain-import.mjs terrain-color.mjs terrain-objects.mjs terrain-tables.mjs actor-export.mjs catalog.mjs kf-export.mjs kfm.mjs
static-glb.mjs maps.mjs project.mjs workshop.mjs web/app.js web/i18n.js web/index.html web/style.css
web/textures.js web/projects.js web/audit.js web/prepare.js web/preflight.js web/map-model.js web/map-editor.js web/mob-spawns.js web/map-3d.js web/map-effects.js web/map-terrain-detail.js examples/Baliza.glb docs/GUIA.md docs/INSTALACION.md
docs/ARQUITECTURA.md docs/PENDIENTES.md docs/MAPAS.md docs/MOBS.md README.md README.en.md README.pt.md README.ko.md README.ja.md README.zh-CN.md README.ru.md README.ar.md CHANGELOG.md SECURITY.md Vista-previa.png
tests/viewer.mjs tests/textures.mjs tests/scan.mjs environment.mjs scripts/local.mjs
native/build.cmd native/reader.cpp native/terrain-stream.cpp native/kf.cpp native/kfm.cpp native/material.h
native/rig.h native/truck.cpp blender/actor.py blender/export_actor.py
blender/export_kf.py blender/skin_data.py blender/truck.py Instalar.cmd
""".split() + ['Conectar mi cliente de DMO.cmd', 'Compilar herramientas.cmd', 'Indexar objetos.cmd']
VENDOR = """
lucide/LICENSE lucide/dist/umd/lucide.min.js three/LICENSE three/package.json
three/build/three.module.js three/build/three.core.js
three/examples/jsm/controls/OrbitControls.js three/examples/jsm/loaders/GLTFLoader.js
three/examples/jsm/loaders/TGALoader.js three/examples/jsm/utils/BufferGeometryUtils.js
""".split()


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def download(url, target):
    with urllib.request.urlopen(url, timeout=90) as response, target.open('wb') as out:
        shutil.copyfileobj(response, out)


def copy(source, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def build():
    DEST.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='bridge-package-') as tmp:
        work = Path(tmp)
        app = work / NAME
        for name in FILES:
            copy(ROOT / name, app / name)
        for name in ['package.json', 'package-lock.json']:
            copy(ROOT / name, work / name)
        subprocess.run(['npm.cmd', 'ci', '--omit=dev', '--ignore-scripts', '--no-audit',
                        '--no-fund'], cwd=work, check=True)
        for name in VENDOR:
            copy(work / 'node_modules' / name, app / 'node_modules' / name)
        runtime = app / 'runtime'
        runtime.mkdir()
        node = runtime / 'node.exe'
        local = Path(shutil.which('node.exe'))
        if digest(local) == SHA256:
            copy(local, node)
        else:
            download(f'https://nodejs.org/dist/{NODE}/win-x64/node.exe', node)
        if digest(node) != SHA256:
            raise ValueError('SHA-256 de Node.js incorrecto')
        download(f'https://raw.githubusercontent.com/nodejs/node/{NODE}/LICENSE',
                 runtime / 'LICENSE.txt')
        (app / 'LEEME.txt').write_text(
            f'DMO Bridge {VERSION} para Windows x64\n\n'
            'Extraé toda la carpeta y abrí DMO-Bridge.exe. Usá Chrome o Edge con WebGL.\n'
            'Espacio reproduce Baliza. Flechas cambian de cuadro. I y O marcan el tramo. P guarda PNG.\n'
            'Para instalar en tu cuenta de Windows ejecutá Instalar.cmd.\n'
            'Conectar mi cliente de DMO.cmd es opcional; elegí la carpeta Data de tu cliente.\n'
            'En Mapas podés esculpir, pintar y guardar el proyecto JSON. Consultá docs/MAPAS.md.\n'
            'Los adaptadores privados de exportación de terrenos no están incluidos.\n'
            'Consultá docs/INSTALACION.md. El SDK y los datos de v487 se obtienen por separado.\n', encoding='utf-8-sig')
        for test in ['textures', 'viewer']:
            subprocess.run([node, f'tests/{test}.mjs'], cwd=app, check=True, timeout=40)
        manifest = {p.relative_to(app).as_posix(): digest(p)
                    for p in sorted(app.rglob('*')) if p.is_file()}
        (app / 'distribucion.json').write_text(
            json.dumps({'version': VERSION, 'files': manifest}, indent=2), encoding='utf8')
        archive = DEST / (NAME + '.zip')
        with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as out:
            for path in sorted(app.rglob('*')):
                if path.is_file():
                    out.write(path, path.relative_to(work))
        checksum = digest(archive)
        archive.with_suffix('.zip.sha256').write_text(
            f'{checksum}  {archive.name}\n', encoding='ascii')
        print(archive, checksum)


if __name__ == '__main__':
    build()
