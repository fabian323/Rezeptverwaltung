# Baut Frontend und Backend zu einer einzigen ausführbaren JAR.
# Aufruf im Ordner speckit:  powershell -ExecutionPolicy Bypass -File .\build.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$static = Join-Path $root 'backend\src\main\resources\static'

Write-Host '==> Frontend bauen' -ForegroundColor Cyan
Push-Location (Join-Path $root 'frontend')
try {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'npm ci fehlgeschlagen' }
    npx ng build --configuration production
    if ($LASTEXITCODE -ne 0) { throw 'ng build fehlgeschlagen' }
} finally {
    Pop-Location
}

Write-Host '==> Frontend nach backend/src/main/resources/static kopieren' -ForegroundColor Cyan
$browserOut = Join-Path $root 'frontend\dist\frontend\browser'
if (-not (Test-Path (Join-Path $browserOut 'index.html'))) {
    throw "Build-Ausgabe nicht gefunden: $browserOut"
}
if (Test-Path $static) { Remove-Item -Recurse -Force -Confirm:$false $static }
New-Item -ItemType Directory -Force -Path $static | Out-Null
Copy-Item -Path (Join-Path $browserOut '*') -Destination $static -Recurse -Force

Write-Host '==> Backend-JAR bauen' -ForegroundColor Cyan
Push-Location (Join-Path $root 'backend')
try {
    .\mvnw.cmd -q package -DskipTests
    if ($LASTEXITCODE -ne 0) { throw 'Maven-Build fehlgeschlagen' }
} finally {
    Pop-Location
}

Write-Host "Fertig: $(Join-Path $root 'backend\target\rezeptverwaltung.jar')" -ForegroundColor Green
