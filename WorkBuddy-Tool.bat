@echo off
chcp 936 >nul
title WorkBuddy 定制管理工具 v4.0

:MENU
cls
echo ========================================================
echo              WorkBuddy 定制管理工具 v4.0
echo ========================================================
echo.
echo   [1] 更改图标 (更新客户端与任务栏高清图标)
echo   [2] 加入自定义壁纸功能 (完整注入毛玻璃/壁纸/防更新)
echo   [3] 一键还原 (完全恢复官方原装纯净状态)
echo   [4] 启动 WorkBuddy (通过防更新自愈启动器)
echo   [0] 退出
echo.
echo ========================================================
set "choice="
set /p choice=请输入选项编号 [1-4, 0]: 

if "%choice%"=="1" goto OPT_ICON
if "%choice%"=="2" goto OPT_PATCH
if "%choice%"=="3" goto OPT_RESTORE
if "%choice%"=="4" goto OPT_LAUNCH
if "%choice%"=="0" goto OPT_EXIT
echo.
echo [提示] 输入有误，请重新输入！
timeout /t 2 >nul
goto MENU

:OPT_ICON
cls
echo ========================================================
echo   [1] 正在更新 WorkBuddy 图标资源...
echo ========================================================
echo.
echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
python "%~dp0scripts\update_all_icons.py"
echo.
echo [完成] 图标资源已更新完成！
echo (如任务栏图标未立即刷新，按 Win 键或重启资源管理器即可)
echo.
pause
goto MENU

:OPT_PATCH
cls
echo ========================================================
echo   [2] 正在注入换肤与自定义壁纸功能...
echo ========================================================
echo.
echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
node "%~dp0scripts\apply_patch.js"
echo.
if %ERRORLEVEL% EQU 0 (
    echo [成功] 自定义壁纸与毛玻璃功能注入成功！
    echo 快捷键: Ctrl + Shift + S 打开外观设置面板。
    echo 缩放键: Ctrl + 滚轮 缩放聊天区，Ctrl + 0 一键复位。
) else (
    echo [错误] 注入失败，请检查提示信息。
)
echo.
pause
goto MENU

:OPT_RESTORE
cls
echo ========================================================
echo   [3] 正在一键还原官方原装纯净状态...
echo ========================================================
echo.
echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1
node "%~dp0scripts\uninstall_patch.js"
echo.
if %ERRORLEVEL% EQU 0 (
    echo [成功] WorkBuddy 已完全恢复为官方纯净无修改状态。
) else (
    echo [错误] 还原失败，请检查提示信息。
)
echo.
pause
goto MENU

:OPT_LAUNCH
cls
echo 正在启动 WorkBuddy (自动守护自愈防更新)...
start "" "%~dp0WorkBuddy-Launcher.exe"
goto OPT_EXIT

:OPT_EXIT
exit
