@echo off
chcp 936 >nul
title WorkBuddy 换肤卸载还原器

echo ========================================================
echo   WorkBuddy 皮肤一键卸载还原程序
echo   将 app.asar 与 WorkBuddy.exe 还原为官方纯净版
echo ========================================================
echo.

node "%~dp0scripts\uninstall_patch.js" %*

echo.
if %ERRORLEVEL% EQU 0 (
    echo [成功] WorkBuddy 已完全恢复为官方原装纯净状态。
) else (
    echo [错误] 卸载恢复失败。
)
echo.
pause
