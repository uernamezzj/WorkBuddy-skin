@echo off
title WorkBuddy Skin - Uninstaller

echo ==================================================
echo   WorkBuddy Custom Skin - Uninstaller
echo ==================================================
echo.

node scripts/uninstall_patch.js %*

echo.
if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] WorkBuddy skin uninstalled and original state restored.
) else (
    echo [ERROR] Failed to uninstall skin patch.
)
echo.
pause
