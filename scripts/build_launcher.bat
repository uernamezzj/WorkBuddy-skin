@echo off
chcp 936 >nul
echo 正在编译 WorkBuddy 自愈启动器 (WorkBuddy-Launcher.exe)...
"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /target:winexe /optimize /win32icon:"..\launcher_icon.ico" /out:"..\WorkBuddy-Launcher.exe" Launcher.cs
if %ERRORLEVEL% EQU 0 (
    echo [OK] 编译成功！产物位于: D:\Projects\AI\WorkBuddy-skin\WorkBuddy-Launcher.exe
) else (
    echo [ERROR] 编译失败，请检查 C# 编译器环境。
)
pause
