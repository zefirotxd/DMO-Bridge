using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
class Launcher {
    [STAThread]
    static void Main(string[] args) {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        try {
            if (args.Length == 1 && args[0] == "--configure") {
                using (var dialog = new FolderBrowserDialog()) {
                    dialog.Description = "Elegí la carpeta que contiene client e Investigacion-DMO-v487.";
                    dialog.ShowNewFolderButton = false;
                    if (dialog.ShowDialog() != DialogResult.OK) return;
                    var lab = dialog.SelectedPath;
                    if (!Directory.Exists(Path.Combine(lab, "client", "Data")) ||
                        !Directory.Exists(Path.Combine(lab, "Investigacion-DMO-v487")))
                        throw new Exception("No encontré client\\Data e Investigacion-DMO-v487 en esa carpeta.");
                    File.WriteAllText(Path.Combine(root, "laboratorio.txt"), lab);
                    MessageBox.Show("Carpeta guardada. Cerrá y volvé a abrir DMO Bridge. Revisá el estado en la pestaña DMO.", "DMO Bridge");
                    return;
                }
            }
            if (!File.Exists(Path.Combine(root, "server.mjs")) ||
                !File.Exists(Path.Combine(root, "node_modules", "three", "build", "three.module.js")))
                throw new Exception("Faltan archivos de DMO Bridge. Revisá la carpeta de instalación.");
            string runtime = Path.Combine(root, "runtime", "node.exe");
            bool portable = File.Exists(runtime);
            var start = new ProcessStartInfo(portable ? runtime : "node.exe",
                "server.mjs --app") {
                WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true
            };
            using (var p = Process.Start(start)) {
                if (p.WaitForExit(2500) && p.ExitCode != 0)
                    throw new Exception("No se pudo iniciar el servicio local. Ejecutá node server.mjs desde la carpeta de DMO Bridge para ver el detalle.");
            }
        } catch (Exception e) {
            MessageBox.Show(e.Message + "\n\nRevisá la carpeta de instalación y los permisos de escritura.", "DMO Bridge", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
