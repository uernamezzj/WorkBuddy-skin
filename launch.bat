@echo off
chcp 936 >nul
setlocal EnableExtensions

set "REPO_DIR=%~dp0"
if "%REPO_DIR:~-1%"=="\" set "REPO_DIR=%REPO_DIR:~0,-1%"

set "CDP_PORT=9342"
for /f "usebackq delims=" %%P in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "try{(Get-Content -LiteralPath '%REPO_DIR%\config.json' -Raw | ConvertFrom-Json).port}catch{}"`) do (
    if not "%%P"=="" set "CDP_PORT=%%P"
)

set "WB_EXE="
for /f "usebackq delims=" %%W in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\find-workbuddy.ps1"`) do (
    if not defined WB_EXE set "WB_EXE=%%W"
)

if not defined WB_EXE (
    echo [错误] 未找到 WorkBuddy.exe 安装路径。
    pause
    exit /b 1
)

echo [1/2] 确保后台静默 CDP 守护进程运行中...
wscript.exe //B "%REPO_DIR%\scripts\run-hidden.vbs"

echo [2/2] 以 CDP 调试端口 %CDP_PORT% 启动 WorkBuddy...
set "WORKBUDDY_REMOTE_DEBUGGING_PORT=%CDP_PORT%"
start "" "%WB_EXE%"
exit /b 0
