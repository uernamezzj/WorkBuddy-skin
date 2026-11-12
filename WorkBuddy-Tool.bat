@echo off
chcp 936 >nul 2>&1
title WorkBuddy 换肤工具箱 (零依赖纯净版)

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

:MENU
cls
echo ========================================================
echo           WorkBuddy 换肤管理工具 (零依赖纯净版)
echo ========================================================
echo.
echo   [1] 编译自愈启动器 (WorkBuddy-Launcher.exe)
echo   [2] 注入皮肤补丁 (一键生效 / 修复换肤)
echo   [3] 卸载换肤补丁 (100%% 还原官方原版)
echo   [4] 开发者调试启动 (开放 9222 端口，允许 Chrome 调试)
echo   [5] 退出
echo.
echo ========================================================
set /p opt="请输入选项 [1-5]: "

if "%opt%"=="1" goto BUILD_LAUNCHER
if "%opt%"=="2" goto APPLY_PATCH
if "%opt%"=="3" goto UNINSTALL
if "%opt%"=="4" goto DEV_LAUNCH
if "%opt%"=="5" exit /b 0
goto MENU

:CHECK_NODE
if not defined NODE_BIN (
    echo.
    echo [错误] 本机未检测到 Node.js 运行环境！
    echo 请安装 Node.js (https://nodejs.org) 后重试。
    echo.
    pause
    goto MENU
)
goto :eof

:BUILD_LAUNCHER
echo.
call "%~dp0scripts\build_launcher.bat"
echo.
pause
goto MENU

:APPLY_PATCH
call :CHECK_NODE
echo.
echo 正在关闭 WorkBuddy 进程并执行补丁注入...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
"%NODE_BIN%" "%~dp0scripts\apply_patch.js"
echo.
pause
goto MENU

:UNINSTALL
call :CHECK_NODE
echo.
echo 正在关闭 WorkBuddy 进程并还原官方原装文件...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
"%NODE_BIN%" "%~dp0scripts\uninstall_patch.js"
echo.
pause
goto MENU

:DEV_LAUNCH
call "%~dp0Launch-DevTools.bat"
goto MENU
