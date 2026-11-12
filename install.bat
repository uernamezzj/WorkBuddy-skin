@echo off
chcp 936 >nul 2>&1
title WorkBuddy 换肤一键安装器

rem 解除网络下载解压后的文件锁定
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath '%~dp0' -Recurse | Unblock-File -ErrorAction SilentlyContinue" >nul 2>&1

rem 智能检测 Node.js 运行环境
set "NODE_BIN="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 set "NODE_BIN=node"

if not defined NODE_BIN for %%P in (
    "D:\NodeJS\node.exe"
    "C:\Program Files\nodejs\node.exe"
    "C:\Program Files (x86)\nodejs\node.exe"
    "D:\Program Files\nodejs\node.exe"
    "E:\NodeJS\node.exe"
    "%LOCALAPPDATA%\Programs\nodejs\node.exe"
    "%APPDATA%\npm\node.exe"
) do (
    if not defined NODE_BIN if exist "%%~P" set "NODE_BIN=%%~P"
)

cls
echo ========================================================
echo   WorkBuddy 皮肤一键安装注入程序
echo   零依赖原生版 (无需安装任何 npm 依赖，开箱即用)
echo ========================================================
echo.

if not defined NODE_BIN (
    echo [错误] 本机未检测到 Node.js 运行环境！
    echo.
    echo 补丁注入引擎需要 Node.js 支持。
    echo 请前往官网 https://nodejs.org 下载并安装 Node.js 后重试。
    echo.
    pause
    exit /b 1
)

echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
timeout /t 1 /nobreak >nul 2>&1

echo 正在注入皮肤补丁与校准完整性哈希...
"%NODE_BIN%" "%~dp0scripts\apply_patch.js" %*
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [错误] 补丁注入失败，请检查上方日志报错。
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo [成功] WorkBuddy 皮肤已注入成功！
echo 您可以运行 WorkBuddy-Launcher.exe 或官方快捷方式启动体验。
echo ========================================================
echo.
pause
exit /b 0
