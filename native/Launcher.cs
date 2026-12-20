using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
class Launcher {
    [STAThread]
    static void Main() {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        try {
            if (!File.Exists(Path.Combine(root, "server.mjs")) ||
                !File.Exists(Path.Combine(root, "node_modules", "three", "build", "three.module.js")))
                throw new Exception("Faltan archivos de DMO Bridge. Revisá la carpeta de instalación.");
            string runtime = Path.Combine(root, "runtime", "node.exe");
            bool portable = File.Exists(runtime);
            var start = new ProcessStartInfo(portable ? runtime : "node.exe",
                portable ? "server.mjs --app --demo" : "server.mjs --app") {
                WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true
            };
            using (var p = Process.Start(start)) {
                if (p.WaitForExit(2500) && p.ExitCode != 0)
                    throw new Exception("No se pudo iniciar el servicio local. Ejecutá node server.mjs desde la carpeta de DMO Bridge para ver el detalle.");
            }
        } catch (Exception e) {
            MessageBox.Show(e.Message + "\n\nExtraé el ZIP completo o instalá Node.js si usás el código fuente.", "DMO Bridge", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
