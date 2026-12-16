// Bit's World RPG — executável (Windows).
// O app (o HTML compilado) vai dentro do .exe. Ao abrir:
//   1. grava o HTML em %LOCALAPPDATA%\BitsWorldRPG\Bits_World_RPG.html (só se mudou);
//   2. abre numa janela própria do Edge (modo aplicativo, sem barra de endereço);
//      sem Edge, tenta o Chrome; sem os dois, abre no navegador padrão.
// O caminho é sempre o mesmo, então as fichas e o livro salvos continuam lá entre uma abertura e outra.
// Compilado por tools/exe/build-exe.ps1 (usa o csc.exe que vem com o Windows).
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Bit's World RPG")]
[assembly: AssemblyProduct("Bit's World RPG")]
[assembly: AssemblyDescription("Grimório, fichas, treinamento, simulador e multiplayer de Bit's World RPG")]

static class BitsWorldLauncher
{
    const string ResourceName = "BitsWorldRPG.html";

    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BitsWorldRPG");
            Directory.CreateDirectory(dir);
            string html = Path.Combine(dir, "Bits_World_RPG.html");
            WriteIfChanged(html);

            string url = new Uri(html).AbsoluteUri;
            string browser = FindBrowser();
            if (browser != null)
            {
                var psi = new ProcessStartInfo(browser, "--app=\"" + url + "\" --start-maximized");
                psi.UseShellExecute = false;
                Process.Start(psi);
            }
            else
            {
                Process.Start(new ProcessStartInfo(html) { UseShellExecute = true });
            }
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show("Não consegui abrir o Bit's World RPG.\n\n" + ex.Message, "Bit's World RPG", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    static void WriteIfChanged(string path)
    {
        byte[] data;
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(ResourceName))
        {
            if (s == null) throw new Exception("O app não está dentro do executável (recurso " + ResourceName + " ausente).");
            using (var ms = new MemoryStream()) { s.CopyTo(ms); data = ms.ToArray(); }
        }
        if (File.Exists(path))
        {
            byte[] old = File.ReadAllBytes(path);
            if (old.Length == data.Length && Hash(old) == Hash(data)) return; // mesma versão: não regrava
        }
        string tmp = path + ".tmp";
        File.WriteAllBytes(tmp, data);
        if (File.Exists(path)) File.Delete(path);
        File.Move(tmp, path);
    }

    static string Hash(byte[] b)
    {
        using (var sha = SHA256.Create()) return Convert.ToBase64String(sha.ComputeHash(b));
    }

    static string FindBrowser()
    {
        string[] names = { "msedge.exe", "chrome.exe" };
        foreach (string name in names)
        {
            foreach (RegistryKey root in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                try
                {
                    using (RegistryKey k = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + name))
                    {
                        string p = k == null ? null : k.GetValue("") as string;
                        if (!string.IsNullOrEmpty(p) && File.Exists(p.Trim('"'))) return p.Trim('"');
                    }
                }
                catch { }
            }
        }
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] guesses = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(local, @"Google\Chrome\Application\chrome.exe")
        };
        foreach (string g in guesses) if (File.Exists(g)) return g;
        return null;
    }
}
