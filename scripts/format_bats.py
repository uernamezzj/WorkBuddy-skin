import os

tool_bat = '''@echo off
chcp 936 >nul 2>&1
title WorkBuddy 定制管理工具 v4.0

rem 解除网络下载解压后的文件锁定（防系统弹出安全警告）
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath '%~dp0' -Recurse -File -ErrorAction SilentlyContinue | Unblock-File" >nul 2>&1

rem 智能检测 Node.js 运行环境
set "NODE_BIN="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 set "NODE_BIN=node"
if not defined NODE_BIN if exist "C:\\Program Files\\nodejs\\node.exe" set "NODE_BIN=C:\\Program Files\\nodejs\\node.exe"
if not defined NODE_BIN if exist "C:\\Program Files (x86)\\nodejs\\node.exe" set "NODE_BIN=C:\\Program Files (x86)\\nodejs\\node.exe"
if not defined NODE_BIN if exist "%LOCALAPPDATA%\\Programs\\nodejs\\node.exe" set "NODE_BIN=%LOCALAPPDATA%\\Programs\\nodejs\\node.exe"

:MENU
cls
echo ========================================================
echo              WorkBuddy 定制管理工具 v4.0
echo ========================================================
echo.
echo   [1] 更改图标 [更新客户端与任务栏高清图标]
echo   [2] 加入自定义壁纸功能 [完整注入毛玻璃、壁纸、防更新]
echo   [3] 一键还原 [完全恢复官方原装纯净状态]
echo   [4] 启动 WorkBuddy [通过防更新自愈启动器]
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

:CHECK_NODE
if defined NODE_BIN goto :EOF
cls
echo ========================================================
echo   [错误] 未检测到 Node.js 运行环境！
echo ========================================================
echo.
echo 注入与还原脚本需要 Node.js 支持。
echo 请前往官方网站下载并安装 Node.js LTS 版本：
echo   https://nodejs.org
echo.
echo 安装完成后，请重新双击运行本工具。
echo.
pause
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

where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 goto NO_PYTHON
python "%~dp0scripts\\update_all_icons.py"
if %ERRORLEVEL% NEQ 0 goto ERR_ICON
echo.
echo [完成] 图标资源已更新完成！
echo [提示] 如任务栏图标未立即刷新，按 Win 键或重启资源管理器即可。
echo.
pause
goto MENU

:NO_PYTHON
echo.
echo [错误] 未检测到 Python 环境，无法执行图标替换脚本。
echo 请先安装 Python 或将 Python 添加至环境变量。
echo.
pause
goto MENU

:ERR_ICON
echo.
echo [错误] 图标更新失败，请检查提示信息。
echo.
pause
goto MENU

:OPT_PATCH
cls
echo ========================================================
echo   [2] 正在注入换肤与自定义壁纸功能...
echo ========================================================
echo.
if not defined NODE_BIN call :CHECK_NODE
if not defined NODE_BIN goto MENU

echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1

"%NODE_BIN%" "%~dp0scripts\\apply_patch.js"
if %ERRORLEVEL% NEQ 0 goto ERR_PATCH
echo.
echo [成功] 自定义壁纸与毛玻璃功能注入成功！
echo 外观设置: 快捷键 Ctrl + Shift + S 打开设置面板。
echo 聊天缩放: Ctrl + 滚轮 缩放聊天区，Ctrl + 0 一键复位。
echo.
pause
goto MENU

:ERR_PATCH
echo.
echo [错误] 注入失败，请检查上方报错提示信息。
echo.
pause
goto MENU

:OPT_RESTORE
cls
echo ========================================================
echo   [3] 正在一键还原官方原装纯净状态...
echo ========================================================
echo.
if not defined NODE_BIN call :CHECK_NODE
if not defined NODE_BIN goto MENU

echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1

"%NODE_BIN%" "%~dp0scripts\\uninstall_patch.js"
if %ERRORLEVEL% NEQ 0 goto ERR_RESTORE
echo.
echo [成功] WorkBuddy 已完全恢复为官方纯净无修改状态。
echo.
pause
goto MENU

:ERR_RESTORE
echo.
echo [错误] 还原失败，请检查上方报错提示信息。
echo.
pause
goto MENU

:OPT_LAUNCH
cls
echo 正在启动 WorkBuddy [自动守护自愈防更新]...
start "" "%~dp0WorkBuddy-Launcher.exe"
goto OPT_EXIT

:OPT_EXIT
exit
'''

uninstall_bat = '''@echo off
chcp 936 >nul 2>&1
title WorkBuddy 换肤卸载还原器

rem 解除网络下载解压后的文件锁定（防系统弹出安全警告）
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath '%~dp0' -Recurse -File -ErrorAction SilentlyContinue | Unblock-File" >nul 2>&1

rem 智能检测 Node.js 运行环境
set "NODE_BIN="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 set "NODE_BIN=node"
if not defined NODE_BIN if exist "C:\\Program Files\\nodejs\\node.exe" set "NODE_BIN=C:\\Program Files\\nodejs\\node.exe"
if not defined NODE_BIN if exist "C:\\Program Files (x86)\\nodejs\\node.exe" set "NODE_BIN=C:\\Program Files (x86)\\nodejs\\node.exe"
if not defined NODE_BIN if exist "%LOCALAPPDATA%\\Programs\\nodejs\\node.exe" set "NODE_BIN=%LOCALAPPDATA%\\Programs\\nodejs\\node.exe"

cls
echo ========================================================
echo   WorkBuddy 皮肤一键卸载还原程序
echo   将 app.asar 与可执行文件还原为官方纯净版
echo ========================================================
echo.

if defined NODE_BIN goto RUN_UNINSTALL
echo [错误] 未检测到 Node.js 运行环境！
echo 还原脚本需要 Node.js 支持，请访问 https://nodejs.org 安装后重试。
echo.
pause
exit /b 1

:RUN_UNINSTALL
echo 正在检查并关闭运行中的 WorkBuddy 进程...
taskkill /f /im WorkBuddy.exe >nul 2>&1
taskkill /f /im WorkBuddyAI.exe >nul 2>&1

"%NODE_BIN%" "%~dp0scripts\\uninstall_patch.js" %*
if %ERRORLEVEL% NEQ 0 goto ERR_RESTORE
echo.
echo [成功] WorkBuddy 已完全恢复为官方原装纯净状态。
echo.
pause
exit /b 0

:ERR_RESTORE
echo.
echo [错误] 卸载还原失败，请检查上方报错提示信息。
echo.
pause
exit /b 1
'''

def write_crlf_gbk(filepath, text):
    text_crlf = text.replace('\r\n', '\n').replace('\n', '\r\n')
    gbk_bytes = text_crlf.encode('gbk')
    with open(filepath, 'wb') as f:
        f.write(gbk_bytes)
    with open(filepath, 'rb') as f:
        data = f.read()
    crlf_cnt = data.count(b'\r\n')
    lf_cnt = data.count(b'\n')
    assert crlf_cnt == lf_cnt, f'Solitary LF detected in {filepath}!'
    data.decode('gbk')
    print(f'OK: {os.path.basename(filepath)} ({len(data)} bytes, {crlf_cnt} CRLF lines, 0 solitary LF)')

if __name__ == '__main__':
    repo = r'D:\Projects\AI\WorkBuddy-skin'
    write_crlf_gbk(os.path.join(repo, 'WorkBuddy-Tool.bat'), tool_bat)
    write_crlf_gbk(os.path.join(repo, 'install.bat'), tool_bat)
    write_crlf_gbk(os.path.join(repo, 'uninstall.bat'), uninstall_bat)

    desktop_tool = os.path.join(r'C:\Users\31305\Desktop', '【WorkBuddy 定制管理工具】.bat')
    desktop_bat_content = f'''@echo off
chcp 936 >nul 2>&1
cd /d "{repo}"
call "{repo}\\WorkBuddy-Tool.bat"
'''
    write_crlf_gbk(desktop_tool, desktop_bat_content)
    print('All files formatted and validated.')
