using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Win32;

namespace WorkBuddyLauncher
{
    static class Program
    {
        private const string ConfigFileName = "workbuddy_location.cfg";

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
                // 1. 全自动多级智能查找 WorkBuddy 主程序
                string wbExe = FindWorkBuddyExe();
                if (string.IsNullOrEmpty(wbExe) || !File.Exists(wbExe))
                {
                    MessageBox.Show(
                        "无法找到 WorkBuddy.exe 主程序。\n请确认 WorkBuddy 是否已安装，或在弹出的窗口中手动指定程序位置。",
                        "WorkBuddy 自愈启动器",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning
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
                    Path.Combine(localApp, "@genieworkbuddy-desktop-updater"),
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
                if (!File.Exists(asarPath)) return false;
                string bak = asarPath + ".wb-skin-bak";
                if (!File.Exists(bak)) return true;

                using (FileStream fs = new FileStream(asarPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    byte[] hdr = new byte[16];
                    if (fs.Read(hdr, 0, 16) < 16) return true;
                    // ASAR 标准规范: uint32 @ 4 为 headerSize
                    uint headerSize = BitConverter.ToUInt32(hdr, 4);
                    uint jsonSize = BitConverter.ToUInt32(hdr, 12);
                    if (headerSize == 0 || jsonSize == 0 || headerSize > 30 * 1024 * 1024) return true;

                    byte[] jsonBytes = new byte[jsonSize];
                    if (fs.Read(jsonBytes, 0, (int)jsonSize) < jsonSize) return true;
                    string headerJson = Encoding.UTF8.GetString(jsonBytes);

                    int idx = headerJson.IndexOf("\"index.html\":");
                    if (idx == -1) return true;

                    int searchLen = Math.Min(300, headerJson.Length - idx);
                    Match m = Regex.Match(headerJson.Substring(idx, searchLen), "\"offset\":\"(\\d+)\"");
                    if (!m.Success) return true;

                    long offset = long.Parse(m.Groups[1].Value);
                    // 标准数据区起点: 8 + headerSize
                    long dataStart = 8 + (long)headerSize;
                    fs.Seek(dataStart + offset, SeekOrigin.Begin);

                    byte[] htmlBuf = new byte[36000];
                    int readLen = fs.Read(htmlBuf, 0, htmlBuf.Length);
                    string html = Encoding.UTF8.GetString(htmlBuf, 0, readLen);
                    return !html.Contains("wb-skin-style");
                }
            }
            catch (Exception ex)
            {
                LogHeal("NeedsHeal exception: " + ex.Message);
                return false;
            }
        }

        static void LogHeal(string msg)
        {
            try
            {
                string logFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "workbuddy_skin_heal.log");
                File.AppendAllText(logFile, string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}\r\n", DateTime.Now, msg), Encoding.UTF8);
            }
            catch {}
        }

        static string FindNodeExe()
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo("where", "node");
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                using (Process p = Process.Start(psi))
                {
                    string outStr = p.StandardOutput.ReadToEnd();
                    p.WaitForExit(2000);
                    if (!string.IsNullOrEmpty(outStr))
                    {
                        string[] lns = outStr.Split(new char[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                        if (lns.Length > 0 && File.Exists(lns[0].Trim())) return lns[0].Trim();
                    }
                }
            }
            catch {}

            string[] candidates = new string[]
            {
                @"D:\NodeJS\node.exe",
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe",
                @"D:\Program Files\nodejs\node.exe",
                @"E:\NodeJS\node.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\nodejs\node.exe")
            };
            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return "node";
        }

        static void PerformAutoHeal(string asarPath)
        {
            try
            {
                string projDir = FindProjectDir();
                if (string.IsNullOrEmpty(projDir))
                {
                    LogHeal("AutoHeal failed: project directory not found.");
                    return;
                }

                string patchScript = Path.Combine(projDir, "scripts", "apply_patch.js");
                if (!File.Exists(patchScript))
                {
                    LogHeal("AutoHeal failed: apply_patch.js not found at " + patchScript);
                    return;
                }

                string nodeExe = FindNodeExe();
                LogHeal("Executing AutoHeal using node: " + nodeExe);

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExe;
                psi.Arguments = string.Format("\"{0}\" \"{1}\"", patchScript, asarPath);
                psi.WorkingDirectory = projDir;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;

                using (Process p = Process.Start(psi))
                {
                    string stdout = p.StandardOutput.ReadToEnd();
                    string stderr = p.StandardError.ReadToEnd();
                    p.WaitForExit(15000);
                    LogHeal(string.Format("AutoHeal exited with code {0}. Out: {1} Err: {2}", p.ExitCode, stdout, stderr));
                }
            }
            catch (Exception ex)
            {
                LogHeal("PerformAutoHeal exception: " + ex.Message);
            }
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
            string cfgPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ConfigFileName);

            // 1. 检查本地配置文件
            if (File.Exists(cfgPath))
            {
                try
                {
                    string saved = File.ReadAllText(cfgPath, Encoding.UTF8).Trim().Trim('\uFEFF', '\"', '\'');
                    if (!string.IsNullOrEmpty(saved) && File.Exists(saved)) return saved;
                }
                catch {}
            }

            // 2. 检查启动器同目录与父目录
            string currentDir = AppDomain.CurrentDomain.BaseDirectory;
            foreach (string name in new string[] { "WorkBuddyAI.exe", "WorkBuddy.exe" })
            {
                string localWb = Path.Combine(currentDir, name);
                if (File.Exists(localWb)) { SaveConfig(cfgPath, localWb); return localWb; }
            }

            string parentDir = Path.GetDirectoryName(currentDir.TrimEnd('\\', '/'));
            if (!string.IsNullOrEmpty(parentDir))
            {
                foreach (string name in new string[] { "WorkBuddyAI.exe", "WorkBuddy.exe" })
                {
                    string parentWb = Path.Combine(parentDir, name);
                    if (File.Exists(parentWb)) { SaveConfig(cfgPath, parentWb); return parentWb; }
                }
            }

            // 3. 检查当前运行中的进程
            try
            {
                foreach (string procName in new string[] { "WorkBuddyAI", "WorkBuddy" })
                {
                    Process[] procs = Process.GetProcessesByName(procName);
                    foreach (Process p in procs)
                    {
                        try
                        {
                            string pPath = p.MainModule.FileName;
                            if (!string.IsNullOrEmpty(pPath) && File.Exists(pPath))
                            {
                                SaveConfig(cfgPath, pPath);
                                return pPath;
                            }
                        }
                        catch {}
                    }
                }
            }
            catch {}

            // 4. 检查 Windows 注册表 (极速、全自动、100% 精确)
            string[] regKeys = new string[]
            {
                @"HKEY_CURRENT_USER\Software\Classes\workbuddyai\shell\open\command",
                @"HKEY_CURRENT_USER\Software\Classes\workbuddy\shell\open\command",
                @"HKEY_CURRENT_USER\Software\Classes\Applications\WorkBuddyAI.exe\shell\open\command",
                @"HKEY_CURRENT_USER\Software\Classes\Applications\WorkBuddy.exe\shell\open\command",
                @"HKEY_LOCAL_MACHINE\Software\Classes\workbuddyai\shell\open\command",
                @"HKEY_LOCAL_MACHINE\Software\Classes\workbuddy\shell\open\command",
                @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddyAI.exe",
                @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddy.exe",
                @"HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddyAI.exe",
                @"HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddy.exe"
            };

            foreach (string rk in regKeys)
            {
                try
                {
                    object val = Registry.GetValue(rk, "", null);
                    if (val != null)
                    {
                        string p = ExtractExePath(val.ToString());
                        if (!string.IsNullOrEmpty(p) && File.Exists(p))
                        {
                            SaveConfig(cfgPath, p);
                            return p;
                        }
                    }
                }
                catch {}
            }

            // 5. 检查系统常见安装路径 (遍历所有驱动器)
            string user = Environment.UserName;
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pfx86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);

            string[] folderPairs = new string[] { "WorkBuddyAI", "WorkBuddy" };
            foreach (string folder in folderPairs)
            {
                string exeName = folder + ".exe";
                string[] commonTries = new string[]
                {
                    Path.Combine(localApp, "Programs", folder, exeName),
                    Path.Combine(pf, folder, exeName),
                    Path.Combine(pfx86, folder, exeName),
                    @"D:\Users\" + user + @"\AppData\Local\Programs\" + folder + @"\" + exeName,
                    @"C:\Users\" + user + @"\AppData\Local\Programs\" + folder + @"\" + exeName
                };

                foreach (string ct in commonTries)
                {
                    if (File.Exists(ct))
                    {
                        SaveConfig(cfgPath, ct);
                        return ct;
                    }
                }
            }

            string[] drives = new string[] { "C", "D", "E", "F", "G" };
            foreach (string d in drives)
            {
                foreach (string folder in folderPairs)
                {
                    string exeName = folder + ".exe";
                    string p1 = d + @":\Users\" + user + @"\AppData\Local\Programs\" + folder + @"\" + exeName;
                    if (File.Exists(p1)) { SaveConfig(cfgPath, p1); return p1; }
                    string p2 = d + @":\Programs\" + folder + @"\" + exeName;
                    if (File.Exists(p2)) { SaveConfig(cfgPath, p2); return p2; }
                    string p3 = d + @":\" + folder + @"\" + exeName;
                    if (File.Exists(p3)) { SaveConfig(cfgPath, p3); return p3; }
                }
            }

            // 6. 若以上均未找到，弹出原生文件选择对话框让用户点选一次并记住
            try
            {
                using (OpenFileDialog ofd = new OpenFileDialog())
                {
                    ofd.Title = "请选择 WorkBuddy 或 WorkBuddy AI 主程序所在位置";
                    ofd.Filter = "WorkBuddy 主程序 (*WorkBuddy*.exe)|WorkBuddy.exe;WorkBuddyAI.exe|所有可执行文件 (*.exe)|*.exe";
                    ofd.InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
                    if (ofd.ShowDialog() == DialogResult.OK && File.Exists(ofd.FileName))
                    {
                        SaveConfig(cfgPath, ofd.FileName);
                        return ofd.FileName;
                    }
                }
            }
            catch {}

            return null;
        }

        static string ExtractExePath(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return null;
            Match m = Regex.Match(raw, "\"([^\"]+WorkBuddy(?:AI)?\\.exe)\"", RegexOptions.IgnoreCase);
            if (m.Success) return m.Groups[1].Value;
            m = Regex.Match(raw, "([^\\s\"]+WorkBuddy(?:AI)?\\.exe)", RegexOptions.IgnoreCase);
            if (m.Success) return m.Groups[1].Value;
            return raw.Trim('"', ' ');
        }

        static void SaveConfig(string cfgPath, string val)
        {
            try
            {
                File.WriteAllText(cfgPath, val, new UTF8Encoding(false));
            }
            catch {}
        }
    }
}
