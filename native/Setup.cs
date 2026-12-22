using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

internal static class Setup {
    [STAThread]
    static int Main(string[] args) {
        bool check = args.Length == 1 && args[0] == "--self-test";
        if (args.Length != 0 && !check) return 2;
        if (!Environment.Is64BitOperatingSystem) {
            if (!check) MessageBox.Show("DMO Bridge requiere Windows de 64 bits.", "DMO Bridge");
            return 3;
        }
        if (!check && MessageBox.Show("Instalar DMO Bridge para tu usuario y crear un acceso en Inicio?\n\nNo se instalaran archivos de DMO ni se modificaran tus versiones anteriores.",
            "DMO Bridge Setup", MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return 0;

        string parent = Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        string folder = Path.Combine(parent, "DMO-Bridge-Setup-" + Guid.NewGuid().ToString("N"));
        try {
            Directory.CreateDirectory(folder);
            string prefix = folder + Path.DirectorySeparatorChar;
            using (var payload = Assembly.GetExecutingAssembly().GetManifestResourceStream("Bridge.Payload"))
            using (var zip = new ZipArchive(payload, ZipArchiveMode.Read)) {
                if (zip.Entries.Count > 2000) throw new InvalidDataException("Paquete invalido.");
                long size = 0;
                foreach (var entry in zip.Entries) {
                    if (entry.Name.Length == 0) continue;
                    if (entry.FullName.IndexOf(':') >= 0 || entry.FullName.IndexOf('\\') >= 0 ||
                        entry.FullName.StartsWith("/") || Array.IndexOf(entry.FullName.Split('/'), "..") >= 0)
                        throw new InvalidDataException("Ruta invalida en el paquete.");
                    size = checked(size + entry.Length);
                    if (size > 250L * 1024 * 1024) throw new InvalidDataException("Paquete demasiado grande.");
                    string file = Path.GetFullPath(Path.Combine(folder, entry.FullName));
                    if (!file.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("Un archivo quedaria fuera del instalador.");
                    Directory.CreateDirectory(Path.GetDirectoryName(file));
                    using (var input = entry.Open())
                    using (var output = new FileStream(file, FileMode.CreateNew)) input.CopyTo(output);
                }
            }

            var directories = Directory.GetDirectories(folder, "DMO-Bridge-*-win-x64");
            if (directories.Length != 1) throw new InvalidDataException("No se encontro la distribucion.");
            string app = directories[0];
            Run(app, "scripts\\local.mjs " + (check ? "check-install" : "install"));

            if (check) {
                string[] tests = Directory.GetDirectories(app, "prueba-*");
                if (tests.Length != 1 || Directory.GetFiles(tests[0], "*.lnk").Length != 1)
                    throw new InvalidDataException("El acceso de Inicio no se creo.");
                string[] versions = Directory.GetDirectories(Path.Combine(tests[0], "Programs", "DMO Bridge"));
                if (versions.Length != 1 || !File.Exists(Path.Combine(versions[0], "DMO-Bridge.exe")))
                    throw new InvalidDataException("No se encontro la aplicacion instalada.");
                Run(versions[0], "tests\\viewer.mjs");
            } else {
                MessageBox.Show("Listo. Busca DMO Bridge en el menu Inicio.", "DMO Bridge", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            return 0;
        } catch (Exception error) {
            if (!check) MessageBox.Show(error.Message, "No se pudo instalar", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        } finally {
            try {
                string full = Path.GetFullPath(folder);
                if (Directory.Exists(full) && full.StartsWith(parent + "DMO-Bridge-Setup-", StringComparison.OrdinalIgnoreCase) &&
                    String.Equals(Path.GetDirectoryName(full).TrimEnd(Path.DirectorySeparatorChar),parent.TrimEnd(Path.DirectorySeparatorChar),StringComparison.OrdinalIgnoreCase))
                    Directory.Delete(full, true);
            } catch (IOException) {} catch (UnauthorizedAccessException) {}
        }
    }

    static void Run(string root, string arguments) {
        var info = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe"), arguments) {
            UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = root,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
        using (var proc = new Process()) {
            proc.StartInfo = info;
            string reason = "";
            proc.ErrorDataReceived += (sender, ev) => { if (ev.Data != null) reason += ev.Data + "\n"; };
            proc.OutputDataReceived += (sender, ev) => {};
            proc.Start();
            proc.BeginErrorReadLine();
            proc.BeginOutputReadLine();
            proc.WaitForExit();
            if (proc.ExitCode != 0) throw new InvalidOperationException(
                String.IsNullOrWhiteSpace(reason) ? "Error del instalador: " + proc.ExitCode : reason.Trim());
        }
    }
}
