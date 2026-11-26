@echo off
chcp 936 >nul
setlocal EnableExtensions

set "REPO_DIR=%~dp0"
if "%REPO_DIR:~-1%"=="\" set "REPO_DIR=%REPO_DIR:~0,-1%"

set "SILENT=0"
for %%A in (%*) do (
    if /i "%%~A"=="--silent" set "SILENT=1"
)

set "CDP_PORT=9342"
for /f "usebackq delims=" %%P in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "try{(Get-Content -LiteralPath '%REPO_DIR%\config.json' -Raw | ConvertFrom-Json).port}catch{}"`) do (
    if not "%%P"=="" set "CDP_PORT=%%P"
)

set "NODE_EXE="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\find-node.ps1" -Quiet`) do (
    if not defined NODE_EXE set "NODE_EXE=%%I"
)

echo [1/4] 停止后台 CDP 守护进程...
if defined NODE_EXE (
    "%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --stop --port "%CDP_PORT%"
)

echo [2/4] 实时还原正在运行窗口的官方原版外观...
if defined NODE_EXE (
    "%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --revert --port "%CDP_PORT%"
)

echo [3/4] 移除登录自启注册表项...
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "WorkBuddyCDPSkin" /f >nul 2>&1

echo [4/4] 清理用户环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT...
powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\env-setup.ps1" -Action Remove

echo.
echo [完成] 已关闭 CDP 换肤模式并还原为原版界面（未删除本地项目文件）。
if "%SILENT%"=="0" pause
exit /b 0
