param(
    [ValidateRange(1, 65535)]
    [int]$PortBackend = 8000,
    [ValidateRange(1, 65535)]
    [int]$PortPublic = 5173,
    [ValidateRange(1, 65535)]
    [int]$PortAdministration = 5174,
    [switch]$OuvrirNavigateurs
)

$ErrorActionPreference = "Stop"
$racine = $PSScriptRoot

function Attendre-Url {
    param(
        [Parameter(Mandatory)]
        [string]$Url,
        [int]$DelaiSecondes = 30
    )

    $echeance = (Get-Date).AddSeconds($DelaiSecondes)
    do {
        try {
            $reponse = Invoke-WebRequest -Uri $Url -TimeoutSec 2 -UseBasicParsing
            if ($reponse.StatusCode -ge 200 -and $reponse.StatusCode -lt 500) {
                return $true
            }
        } catch {
            Start-Sleep -Milliseconds 500
        }
    } while ((Get-Date) -lt $echeance)

    return $false
}

Write-Host "Démarrage de la plateforme SGH..."

Start-Process -FilePath "powershell.exe" -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", (Join-Path $racine "backend\demarrer.ps1"),
    "-Port", $PortBackend
) | Out-Null

Start-Process -FilePath "powershell.exe" -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-Command",
    "Set-Location -LiteralPath '$($racine)\frontend-public'; `$env:VITE_URL_ADMINISTRATION='http://127.0.0.1:$PortAdministration'; npm run dev -- --host 127.0.0.1 --port $PortPublic"
) | Out-Null

Start-Process -FilePath "powershell.exe" -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-Command",
    "Set-Location -LiteralPath '$($racine)\frontend-admin'; `$env:VITE_URL_PUBLIQUE='http://127.0.0.1:$PortPublic'; npm run dev -- --host 127.0.0.1 --port $PortAdministration"
) | Out-Null

$urls = @{
    "Backend" = "http://127.0.0.1:$PortBackend/sante"
    "Portail public" = "http://127.0.0.1:$PortPublic"
    "Administration" = "http://127.0.0.1:$PortAdministration"
}

foreach ($nom in $urls.Keys) {
    $pret = Attendre-Url -Url $urls[$nom]
    if ($pret) {
        Write-Host "$nom pret: $($urls[$nom])"
    } else {
        Write-Warning "$nom n'a pas répondu dans les délais prévus: $($urls[$nom])"
    }
}

if ($OuvrirNavigateurs) {
    Start-Process $urls["Portail public"]
    Start-Process $urls["Administration"]
}
