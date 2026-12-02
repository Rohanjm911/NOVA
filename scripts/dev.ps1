$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$DesktopDir = Join-Path $Root "apps\desktop"

Write-Host "Starting NOVA Backend (127.0.0.1:8765)..." -ForegroundColor Cyan
$BackendJob = Start-Process -FilePath (Join-Path $BackendDir ".venv\Scripts\python.exe") `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8765" `
    -WorkingDirectory $BackendDir `
    -PassThru

try {
    Write-Host "Starting NOVA Desktop..." -ForegroundColor Cyan
    Set-Location $DesktopDir
    npm run tauri dev
}
finally {
    if ($BackendJob -and -not $BackendJob.HasExited) {
        Write-Host "Stopping NOVA Backend..." -ForegroundColor Yellow
        Stop-Process -Id $BackendJob.Id -Force
    }
}
