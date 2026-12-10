param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8000
)

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$processIds = @(
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
)

foreach ($listenerOwnerId in $processIds) {
    if ($listenerOwnerId -eq 0) {
        throw "Le port $Port est utilisé par un processus système et ne peut pas être libéré automatiquement."
    }

    $ownerProcess = Get-Process -Id $listenerOwnerId -ErrorAction Stop
    Write-Host "Arrêt du processus $($ownerProcess.ProcessName) (PID $listenerOwnerId) qui utilise le port $Port..."
    Stop-Process -Id $listenerOwnerId -Force -ErrorAction Stop
}

$deadline = (Get-Date).AddSeconds(10)
do {
    $remainingListeners = @(
        Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    )
    if ($remainingListeners.Count -eq 0) {
        break
    }

    Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)

if ($remainingListeners.Count -gt 0) {
    throw "Le port $Port est toujours occupé après la tentative de libération."
}

$venvPython = Join-Path $PSScriptRoot "venv\Scripts\python.exe"
if (Test-Path -LiteralPath $venvPython) {
    $python = $venvPython
} else {
    $python = (Get-Command python -ErrorAction Stop).Source
}

Write-Host "Démarrage du backend sur le port $Port..."
& $python -m uvicorn app.main:app --reload --host 127.0.0.1 --port $Port
exit $LASTEXITCODE
