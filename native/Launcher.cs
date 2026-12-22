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
                    dialog.Description = "Elegi tu cliente de DMO o su carpeta Data. Es opcional para usar el editor.";
                    dialog.ShowNewFolderButton = false;
                    if (dialog.ShowDialog() != DialogResult.OK) return;
                    var selected = dialog.SelectedPath;
                    if (selected.StartsWith(@"\\"))
                        throw new Exception("Elegi una carpeta local de tu PC.");
                    var data = Path.Combine(selected, "Data");
                    if (!(File.Exists(Path.Combine(data,"Pack01.hf")) && File.Exists(Path.Combine(data,"Pack01.pf"))))
                        data = selected;
                    if (!(File.Exists(Path.Combine(data,"Pack01.hf")) && File.Exists(Path.Combine(data,"Pack01.pf"))))
                        throw new Exception("No encontre Pack01.hf y Pack01.pf. Elegi tu cliente de DMO o la carpeta Data.");
                    File.WriteAllText(Path.Combine(root, "cliente.txt"), data);
                    MessageBox.Show("Cliente guardado. Cerra y volve a abrir DMO Bridge para leerlo.", "DMO Bridge");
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
