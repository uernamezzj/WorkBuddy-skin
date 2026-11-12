@echo off
chcp 936 >nul 2>&1
title WorkBuddy 开发者调试启动器 (端口 9222)

echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1

set "WB_EXE="
if exist "%LOCALAPPDATA%\Programs\WorkBuddy\WorkBuddy.exe" set "WB_EXE=%LOCALAPPDATA%\Programs\WorkBuddy\WorkBuddy.exe"
if exist "%LOCALAPPDATA%\Programs\WorkBuddyAI\WorkBuddyAI.exe" set "WB_EXE=%LOCALAPPDATA%\Programs\WorkBuddyAI\WorkBuddyAI.exe"

if not defined WB_EXE for %%D in (D C E) do (
    if exist "%%D:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddyAI\WorkBuddyAI.exe" (
        set "WB_EXE=%%D:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddyAI\WorkBuddyAI.exe"
    )
    if not defined WB_EXE if exist "%%D:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe" (
        set "WB_EXE=%%D:\Users\%USERNAME%\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe"
    )
)

if not defined WB_EXE (
    echo [错误] 未能找到 WorkBuddy 安装路径！
    echo 请确认程序是否安装在 AppData\Local\Programs 下。
    pause
    exit /b 1
)

echo 正在以远程调试模式启动 WorkBuddy...
echo 调试程序: "%WB_EXE%"
echo 调试端口: 9222 (已配置 --remote-allow-origins=*，解决 401 拦截)
echo 打开方式: 在 Chrome 或 Edge 地址栏输入 chrome://inspect 点击 inspect
echo.
start "" "%WB_EXE%" --remote-debugging-port=9222 --remote-allow-origins=* --auto-open-devtools-for-tabs
exit /b 0
