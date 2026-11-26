@echo off
chcp 936 >nul
setlocal EnableExtensions

set "REPO_DIR=%~dp0"
if "%REPO_DIR:~-1%"=="\" set "REPO_DIR=%REPO_DIR:~0,-1%"

set "SILENT=0"
set "DO_RESTART=0"
for %%A in (%*) do (
    if /i "%%~A"=="--silent" set "SILENT=1"
    if /i "%%~A"=="--restart" set "DO_RESTART=1"
)

set "CDP_PORT=9342"
for /f "usebackq delims=" %%P in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "try{(Get-Content -LiteralPath '%REPO_DIR%\config.json' -Raw | ConvertFrom-Json).port}catch{}"`) do (
    if not "%%P"=="" set "CDP_PORT=%%P"
)

set "NODE_EXE="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\find-node.ps1" -Quiet`) do (
    if not defined NODE_EXE set "NODE_EXE=%%I"
)

if not defined NODE_EXE (
    echo [WorkBuddy CDP Skin] 未检测到 Node.js 22+ 运行时。
    echo 请先安装 Node.js 22+，或确认已安装新版 WorkBuddy 5.11.x+（自带内置 Node 22）。
    if "%SILENT%"=="0" pause
    exit /b 1
)

echo [1/4] 检测到可用 Node 22: "%NODE_EXE%"
echo [2/4] 设置用户环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT=%CDP_PORT% ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\env-setup.ps1" -Action Set -Port "%CDP_PORT%"
if errorlevel 1 (
    echo [错误] 写入环境变量失败。
    if "%SILENT%"=="0" pause
    exit /b 1
)

echo [3/4] 注册登录静默自启守护进程（零控制台黑框）...
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "WorkBuddyCDPSkin" /t REG_SZ /d "wscript.exe //B \"%REPO_DIR%\scripts\run-hidden.vbs\"" /f >nul
if errorlevel 1 (
    echo [错误] 注册开机自启失败。
    if "%SILENT%"=="0" pause
    exit /b 1
)

echo [4/4] 启动后台 CDP 自动换肤守护进程...
"%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --stop --port "%CDP_PORT%" >nul 2>&1
wscript.exe //B "%REPO_DIR%\scripts\run-hidden.vbs"
ping -n 3 127.0.0.1 >nul

echo.
echo [状态检查]
"%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --status --port "%CDP_PORT%"

if "%DO_RESTART%"=="1" (
    set "WB_EXE="
    for /f "usebackq delims=" %%W in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_DIR%\scripts\find-workbuddy.ps1"`) do (
        if not defined WB_EXE set "WB_EXE=%%W"
    )
    if defined WB_EXE (
        echo.
        echo [重启 WorkBuddy] 正在以 CDP 模式重启主程序...
        taskkill /f /im WorkBuddy.exe /t >nul 2>&1
        ping -n 3 127.0.0.1 >nul
        set "WORKBUDDY_REMOTE_DEBUGGING_PORT=%CDP_PORT%"
        start "" "%WB_EXE%"
    )
)

echo.
echo ========================================================================
echo 安装完成！后续直接点击桌面 WorkBuddy 官方图标即可无感自动换肤：
echo   - 不会修改 app.asar 与 WorkBuddy.exe，官方更新后依然有效
echo   - 快捷键 Ctrl+Shift+S 可随时打开皮肤与壁纸裁剪设置面板
echo   - 若当前已打开的 WorkBuddy 在安装前启动，请关闭重开或运行 launch.bat
echo ========================================================================
if "%SILENT%"=="0" pause
exit /b 0
