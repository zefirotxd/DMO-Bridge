"""Build a self-contained Windows setup from the verified public portable ZIP."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
stem = f"DMO-Bridge-{version}-win-x64"
archive = root / "dist" / (stem + ".zip")
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
expected, filename = archive.with_suffix(".zip.sha256").read_text(encoding="ascii").split()
if digest != expected or archive.name != filename:
    raise ValueError("El ZIP no coincide con la huella publicada.")
with zipfile.ZipFile(archive) as package:
    manifest = json.loads(package.read(f"{stem}/distribucion.json"))
    if manifest.get("version") != version:
        raise ValueError("La version del ZIP es incorrecta.")
    if set(package.namelist()) != {f"{stem}/distribucion.json", *(f"{stem}/{name}" for name in manifest["files"])}:
        raise ValueError("El ZIP no coincide con el manifiesto.")

compiler = Path(os.environ["SystemRoot"]) / "Microsoft.NET" / "Framework" / "v4.0.30319" / "csc.exe"
setup = root / "dist" / f"DMO-Bridge-{version}-Setup-win-x64.exe"
subprocess.run([compiler, "/nologo", "/target:winexe", "/platform:x64", "/optimize+",
                "/reference:System.Windows.Forms.dll", "/reference:System.IO.Compression.dll",
                f"/out:{setup}", f"/resource:{archive},Bridge.Payload", root / "native" / "Setup.cs"], check=True)
subprocess.run([setup, "--self-test"], check=True, timeout=90)
setup.with_suffix(".exe.sha256").write_text(
    f"{hashlib.sha256(setup.read_bytes()).hexdigest()}  {setup.name}\n", encoding="ascii")
print(f"Instalador probado en carpeta temporal: {setup.name}")
