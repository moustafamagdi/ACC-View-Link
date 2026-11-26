$ErrorActionPreference='Stop'
& "$PSScriptRoot\Build-Installer.ps1"
$report=Join-Path $PSScriptRoot 'LastBuildDirectory.txt'
$exe=Join-Path $PSScriptRoot 'dist\ACC-View-Link-Setup-1.3.0.exe'
$process=Start-Process -FilePath $exe -ArgumentList @('--build-only',('"'+$report+'"')) -WindowStyle Hidden -Wait -PassThru
if($process.ExitCode -ne 0){throw (Get-Content -Raw $report)}
$built=(Get-Content -Raw $report).Trim()
Write-Host "Version-specific bundles built successfully: $built"
