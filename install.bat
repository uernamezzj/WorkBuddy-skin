@echo off
title WorkBuddy Skin Injector

echo ==================================================
echo   WorkBuddy Skin One-Click Installer
echo ==================================================
echo.

node scripts/apply_patch.js %*

echo.
if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] WorkBuddy skin patch applied successfully!
    echo You can now close this window and launch WorkBuddy directly.
) else (
    echo [ERROR] Failed to apply skin patch.
    echo Please make sure WorkBuddy is closed and try again.
)
echo.
pause
