$ErrorActionPreference = 'SilentlyContinue'

$proc = Get-Process -Name WorkBuddy | Where-Object { $_.Path -and (Test-Path -LiteralPath $_.Path) } | Select-Object -First 1
if ($proc) {
    Write-Output $proc.Path
    exit 0
}

$regPaths = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
foreach ($rp in $regPaths) {
    $items = Get-ItemProperty $rp | Where-Object { $_.DisplayName -like '*WorkBuddy*' }
    foreach ($it in $items) {
        if ($it.InstallLocation) {
            $exe = Join-Path $it.InstallLocation 'WorkBuddy.exe'
            if (Test-Path -LiteralPath $exe) {
                Write-Output $exe
                exit 0
            }
        }
        if ($it.DisplayIcon) {
            $icon = ($it.DisplayIcon -split ',')[0].Trim('"')
            if ($icon -like '*WorkBuddy.exe' -and (Test-Path -LiteralPath $icon)) {
                Write-Output $icon
                exit 0
            }
        }
    }
}

$fallbacks = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\WorkBuddy\WorkBuddy.exe'),
    (Join-Path $env:ProgramFiles 'WorkBuddy\WorkBuddy.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'WorkBuddy\WorkBuddy.exe')
)
foreach ($fb in $fallbacks) {
    if ($fb -and (Test-Path -LiteralPath $fb)) {
        Write-Output $fb
        exit 0
    }
}

exit 1
