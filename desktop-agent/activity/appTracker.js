const { execFile } = require('child_process');

const PS_SCRIPT = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32Fg {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
}
"@
$hwnd = [Win32Fg]::GetForegroundWindow()
if ($hwnd -ne [IntPtr]::Zero) {
  $procId = [uint32]0
  [Win32Fg]::GetWindowThreadProcessId($hwnd, [ref]$procId) | Out-Null
  if ($procId -gt 0) {
    (Get-Process -Id $procId -ErrorAction SilentlyContinue).ProcessName
  }
}
`;

let isChecking = false;

function getForegroundAppName() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || isChecking) {
      return resolve(null);
    }
    isChecking = true;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_SCRIPT],
      { timeout: 3500, windowsHide: true },
      (err, stdout) => {
        isChecking = false;
        if (err || !stdout) {
          return resolve(null);
        }
        const name = stdout.trim();
        resolve(name || null);
      }
    );
  });
}

module.exports = { getForegroundAppName };
