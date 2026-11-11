using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

namespace WorkBuddyLauncher
{
    static class Program
    {
        private static readonly string[] KnownProjDirs = new string[]
        {
            AppDomain.CurrentDomain.BaseDirectory,
            Path.GetDirectoryName(AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/')),
            @"D:\Projects\AI\WorkBuddy-skin",
            @"C:\Projects\AI\WorkBuddy-skin",
            @"E:\Projects\AI\WorkBuddy-skin"
        };

        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                // 1. 查找 WorkBuddy 主程序
                string wbExe = FindWorkBuddyExe();
                if (string.IsNullOrEmpty(wbExe) || !File.Exists(wbExe))
                {
                    MessageBox.Show(
                        "无法找到 WorkBuddy.exe，请确认 WorkBuddy 是否已正确安装。",
                        "WorkBuddy 自愈启动器",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                string wbDir = Path.GetDirectoryName(wbExe);
                string asarPath = Path.Combine(wbDir, "resources", "app.asar");

                // 2. 清理官方潜在的待更新临时文件，阻断静默自动更新覆盖
                BlockPendingAutoUpdates(wbDir);

                // 3. 检测是否需要自愈补丁（若被官方覆盖自动静默重新打补丁）
                if (File.Exists(asarPath) && NeedsHeal(asarPath))
                {
                    PerformAutoHeal(asarPath);
                }

                // 4. 拉起 WorkBuddy 客户端
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = wbExe;
                psi.WorkingDirectory = wbDir;
                psi.UseShellExecute = true;

                if (args != null && args.Length > 0)
                {
                    psi.Arguments = string.Join(" ", args);
                }

                Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "启动时发生异常: " + ex.Message,
                    "WorkBuddy 自愈启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
            }
        }

        static void BlockPendingAutoUpdates(string wbDir)
        {
            try
            {
                string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                string appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);

                string[] updaterCaches = new string[]
                {
                    Path.Combine(localApp, "workbuddy-updater"),
                    Path.Combine(localApp, "WorkBuddy-updater"),
                    Path.Combine(appData, "WorkBuddy", "pending-update"),
                    Path.Combine(appData, "WorkBuddy", "Code Cache", "update")
                };

                foreach (string cache in updaterCaches)
                {
                    if (Directory.Exists(cache))
                    {
                        try { Directory.Delete(cache, true); } catch {}
                    }
                }
            }
            catch {}
        }

        static bool NeedsHeal(string asarPath)
        {
            try
            {
                using (FileStream fs = new FileStream(asarPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    int readLen = (int)Math.Min(256 * 1024, fs.Length);
                    byte[] buffer = new byte[readLen];
                    fs.Read(buffer, 0, readLen);

                    string headerText = Encoding.UTF8.GetString(buffer);
                    if (headerText.Contains("wb-skin-style"))
                    {
                        return false;
                    }
                }
            }
            catch
            {
                return false;
            }

            return true;
        }

        static void PerformAutoHeal(string asarPath)
        {
            try
            {
                string projDir = FindProjectDir();
                if (string.IsNullOrEmpty(projDir)) return;

                string patchScript = Path.Combine(projDir, "scripts", "apply_patch.js");
                if (!File.Exists(patchScript)) return;

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = "node";
                psi.Arguments = string.Format("\"{0}\" \"{1}\"", patchScript, asarPath);
                psi.WorkingDirectory = projDir;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.WindowStyle = ProcessWindowStyle.Hidden;

                using (Process p = Process.Start(psi))
                {
                    p.WaitForExit(10000);
                }
            }
            catch {}
        }

        static string FindProjectDir()
        {
            foreach (string dir in KnownProjDirs)
            {
                if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir))
                {
                    string checkScript = Path.Combine(dir, "scripts", "apply_patch.js");
                    if (File.Exists(checkScript))
                    {
                        return dir;
                    }
                }
            }
            return null;
        }

        static string FindWorkBuddyExe()
        {
            string currentDir = AppDomain.CurrentDomain.BaseDirectory;
            string localWb = Path.Combine(currentDir, "WorkBuddy.exe");
            if (File.Exists(localWb)) return localWb;

            string parentDir = Path.GetDirectoryName(currentDir.TrimEnd('\\', '/'));
            if (!string.IsNullOrEmpty(parentDir))
            {
                string parentWb = Path.Combine(parentDir, "WorkBuddy.exe");
                if (File.Exists(parentWb)) return parentWb;
            }

            string customPath = @"D:\Users\31305\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe";
            if (File.Exists(customPath)) return customPath;

            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string userWb = Path.Combine(localApp, "Programs", "WorkBuddy", "WorkBuddy.exe");
            if (File.Exists(userWb)) return userWb;

            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pfWb = Path.Combine(pf, "WorkBuddy", "WorkBuddy.exe");
            if (File.Exists(pfWb)) return pfWb;

            return null;
        }
    }
}