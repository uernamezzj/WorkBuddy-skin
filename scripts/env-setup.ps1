param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('Set', 'Remove')]
    [string]$Action,
    [string]$Port = '9342'
)

$varName = 'WORKBUDDY_REMOTE_DEBUGGING_PORT'
if ($Action -eq 'Set') {
    [Environment]::SetEnvironmentVariable($varName, $Port, 'User')
} else {
    [Environment]::SetEnvironmentVariable($varName, $null, 'User')
}

Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @'
[DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
public static extern IntPtr SendMessageTimeout(
    IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam,
    uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
'@

$HWND_BROADCAST = [IntPtr]0xffff
$WM_SETTINGCHANGE = 0x001A
$SMTO_ABORTIFHUNG = 0x0002
$result = [UIntPtr]::Zero
[Win32.NativeMethods]::SendMessageTimeout($HWND_BROADCAST, $WM_SETTINGCHANGE, [UIntPtr]::Zero, 'Environment', $SMTO_ABORTIFHUNG, 5000, [ref]$result) | Out-Null
