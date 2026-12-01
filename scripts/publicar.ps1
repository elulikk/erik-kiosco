# Publica una versión nueva de la app en GitHub Releases para que las tablets se actualicen solas.
# Uso (desde C:\ERIK_KIOSCO, con la versión ya subida en app.json y package.json, y el APK ya generado):
#   .\scripts\publicar.ps1
# Lee la versión de app.json, exige que exista dist\erik-kiosco.apk y crea el release «v<versión>» con el APK.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

$app = Get-Content app.json -Raw | ConvertFrom-Json
$version = $app.expo.version
$apk = 'dist\erik-kiosco.apk'
if (-not (Test-Path $apk)) { throw "Falta $apk. Generalo primero (ver «APK» en el README)." }

Write-Host "Publicando v$version (versionCode $($app.expo.android.versionCode))..."
gh release create "v$version" $apk --title "ERIK Kiosco $version" --generate-notes
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el release.' }
Write-Host "Listo: las tablets lo van a ver en Ajustes → Versión de la app."
