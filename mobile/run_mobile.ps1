param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$FlutterArgs
)

$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$target = 'C:\sgh_mobile'
$flutter = 'C:\src\flutter\bin\flutter.bat'

if (-not (Test-Path $flutter)) {
    throw "Flutter SDK introuvable : $flutter"
}

New-Item -ItemType Directory -Force -Path $target | Out-Null

foreach ($directory in @('lib', 'test')) {
    $destination = Join-Path $target $directory
    New-Item -ItemType Directory -Force -Path $destination | Out-Null
    & robocopy (Join-Path $source $directory) $destination /E /NFL /NDL /NJH /NJS /NC /NS
    if ($LASTEXITCODE -ge 8) {
        throw "Impossible de synchroniser le dossier $directory."
    }
}

$androidSource = Join-Path $source 'android'
$androidDestination = Join-Path $target 'android'
New-Item -ItemType Directory -Force -Path $androidDestination | Out-Null
& robocopy $androidSource $androidDestination /E /NFL /NDL /NJH /NJS /NC /NS `
    /XD (Join-Path $androidSource '.gradle') `
        (Join-Path $androidSource '.kotlin') `
        (Join-Path $androidSource 'build')
if ($LASTEXITCODE -ge 8) {
    throw 'Impossible de synchroniser le dossier Android.'
}

foreach ($file in @(
    'pubspec.yaml',
    'pubspec.lock',
    'analysis_options.yaml',
    '.metadata',
    '.gitignore',
    'README.md'
)) {
    $path = Join-Path $source $file
    if (Test-Path $path) {
        Copy-Item $path (Join-Path $target $file) -Force
    }
}

Set-Location $target
& $flutter pub get
if ($LASTEXITCODE -ne 0) {
    throw 'Flutter pa t kapab jwenn depandans pwojè a.'
}

if (-not $FlutterArgs -or $FlutterArgs.Count -eq 0) {
    $FlutterArgs = @('run')
}

$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$hasApiOverride = ($FlutterArgs -join ' ') -match 'API_BASE_URL\s*='
if ((Test-Path $adb) -and -not $hasApiOverride) {
    $connectedDevices = @(
        & $adb devices |
            Select-String '^\s*(\S+)\s+device$' |
            ForEach-Object { $_.Matches[0].Groups[1].Value }
    )

    foreach ($serial in $connectedDevices) {
        & $adb -s $serial reverse tcp:8000 tcp:8000
        if ($LASTEXITCODE -ne 0) {
            throw "Pa kapab kreye ADB reverse pou aparèy $serial."
        }
        Write-Host "API backend la konekte ak telefòn nan atravè USB (ADB reverse)."
    }

    if ($connectedDevices.Count -gt 0) {
        $FlutterArgs += '--dart-define=API_BASE_URL=http://127.0.0.1:8000'
    }
}

& $flutter @FlutterArgs
exit $LASTEXITCODE
