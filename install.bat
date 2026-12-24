@echo off
chcp 936 >nul
setlocal EnableExtensions

set "REPO_DIR=%~dp0"
if "%REPO_DIR:~-1%"=="\" set "REPO_DIR=%REPO_DIR:~0,-1%"

set "SILENT=0"
set "RESTART_ARG="
for %%A in (%*) do (
    if /i "%%~A"=="--silent" set "SILENT=1"
    if /i "%%~A"=="--restart" set "RESTART_ARG=--restart"
)

set "NODE_EXE="
for /f "delims=" %%I in ('where node 2^>nul') do (
    if not defined NODE_EXE (
        "%%~fI" -e "process.exit(parseInt(process.versions.node,10)>=22?0:1)" >nul 2>&1
        if not errorlevel 1 set "NODE_EXE=%%~fI"
    )
)

if not defined NODE_EXE (
    for %%B in ("%USERPROFILE%\.workbuddy" "%USERPROFILE%\.workbuddy-ai") do (
        for /d %%D in ("%%~B\binaries\node\versions\*") do (
            if exist "%%~fD\node.exe" (
                "%%~fD\node.exe" -e "process.exit(parseInt(process.versions.node,10)>=22?0:1)" >nul 2>&1
                if not errorlevel 1 set "NODE_EXE=%%~fD\node.exe"
            )
        )
    )
)

if not defined NODE_EXE (
    echo [WorkBuddy Skin] 未检测到 Node.js 22+ 运行时。
    echo 请先安装新版 WorkBuddy 5.11.x+（自带内置 Node 22）或 Node.js 22+。
    if "%SILENT%"=="0" pause
    exit /b 1
)

"%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --win-install %RESTART_ARG%
if errorlevel 1 (
    echo [错误] 安装失败，请检查权限后重试。
    if "%SILENT%"=="0" pause
    exit /b 1
)

echo.
echo ========================================================================
echo 安装完成！请彻底退出 WorkBuddy 并重新点击官方图标打开：
echo   - 以后开机和直接点官方图标都会自动换肤（不修改 app.asar）
echo   - 快捷键 Ctrl+Shift+S 可随时打开皮肤与壁纸裁剪面板
echo ========================================================================
if "%SILENT%"=="0" pause
exit /b 0
