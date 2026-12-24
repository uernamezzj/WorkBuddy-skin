@echo off
chcp 936 >nul
setlocal EnableExtensions

set "REPO_DIR=%~dp0"
if "%REPO_DIR:~-1%"=="\" set "REPO_DIR=%REPO_DIR:~0,-1%"

set "SILENT=0"
for %%A in (%*) do (
    if /i "%%~A"=="--silent" set "SILENT=1"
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

if defined NODE_EXE (
    "%NODE_EXE%" "%REPO_DIR%\src\cdp-daemon.mjs" --win-uninstall
) else (
    reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "WorkBuddyCDPSkin" /f >nul 2>&1
    reg delete "HKCU\Environment" /v "WORKBUDDY_REMOTE_DEBUGGING_PORT" /f >nul 2>&1
)

echo.
echo [完成] 已关闭后台换肤并实时恢复官方原版界面（未删除本地文件）。
if "%SILENT%"=="0" pause
exit /b 0
