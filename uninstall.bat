@echo off
setlocal
title WorkBuddy Skin - Uninstall

echo.
echo   ==============================================
echo     WorkBuddy Custom Skin - Uninstaller
echo   ==============================================
echo.

echo [1/2] Locating WorkBuddy installation...
set "ASAR="
set "WB1=C:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddy\resources\app.asar"
set "WB2=%LOCALAPPDATA%\Programs\WorkBuddy\resources\app.asar"
set "WB3=D:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddy\resources\app.asar"
if exist "%WB1%" set "ASAR=%WB1%"
if exist "%WB2%" set "ASAR=%WB2%"
if exist "%WB3%" set "ASAR=%WB3%"

if "%ASAR%"=="" (
    echo [ERROR] WorkBuddy app.asar was not found.
    pause
    exit /b 1
)
echo         Found app.asar: %ASAR%

echo [2/2] Restoring original app.asar from backup...
taskkill /f /im WorkBuddy.exe >nul 2>&1
timeout /t 2 /nobreak >nul

set "BAK=%ASAR%.wb-skin-bak"
if not exist "%BAK%" (
    echo [ERROR] Backup file not found: %BAK%
    pause
    exit /b 1
)

copy /y "%BAK%" "%ASAR%" >nul
if errorlevel 1 (
    echo [ERROR] Failed to restore app.asar from backup.
    pause
    exit /b 1
)
del /f "%BAK%" >nul 2>&1

echo.
echo   ==============================================
echo     Uninstall Completed Successfully!
echo     WorkBuddy has been restored to default state.
echo   ==============================================
echo.
pause
