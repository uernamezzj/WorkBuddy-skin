param([switch]$Quiet)

function Test-NodeMajor22 {
    param([string]$ExePath)
    if (-not $ExePath -or -not (Test-Path -LiteralPath $ExePath)) { return $false }
    try {
        $verText = & $ExePath -p "parseInt(process.versions.node, 10)" 2>$null
        $major = 0
        if ([int]::TryParse(($verText | Select-Object -First 1).ToString().Trim(), [ref]$major)) {
            return $major -ge 22
        }
    } catch {}
    return $false
}

$candidates = @()

$cmd = Get-Command node -ErrorAction SilentlyContinue
if ($cmd -and $cmd.Source) {
    $candidates += $cmd.Source
}

$wbNodeRoot = Join-Path $env:USERPROFILE '.workbuddy\binaries\node\versions'
if (Test-Path -LiteralPath $wbNodeRoot) {
    $dirs = Get-ChildItem -LiteralPath $wbNodeRoot -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending
    foreach ($d in $dirs) {
        $p = Join-Path $d.FullName 'node.exe'
        if (Test-Path -LiteralPath $p) {
            $candidates += $p
        }
    }
}

foreach ($exe in ($candidates | Select-Object -Unique)) {
    if (Test-NodeMajor22 -ExePath $exe) {
        Write-Output $exe
        exit 0
    }
}

if (-not $Quiet) {
    Write-Error 'No Node.js >= 22 found in PATH or %USERPROFILE%\.workbuddy\binaries\node\versions.'
}
exit 1
