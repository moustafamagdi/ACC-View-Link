param([ValidateSet(2024,2027)][int]$Year=2027)
$ErrorActionPreference='Stop'
$runtime=Join-Path $PSScriptRoot 'tests-runtime'
$src=Join-Path $PSScriptRoot 'source'
$nav="C:\Program Files\Autodesk\Navisworks Manage $Year"
if(-not(Test-Path "$nav\Autodesk.Navisworks.Api.dll")){throw "Manage $Year is not installed"}
New-Item -ItemType Directory -Force $runtime | Out-Null
Copy-Item "$src\Browser.js","$src\Setup.html" -Destination $runtime -Force
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$section=if($Year -eq 2024){"$src\SectionTransferLegacy.cs"}else{"$src\SectionTransfer.cs"}
$define=if($Year -eq 2024){'/define:LEGACY_SECTION'}else{'/define:MODERN_SECTION'}
& $csc /nologo /target:library /platform:x64 $define "/out:$runtime\CompatibilityTest$Year.dll" "/r:$nav\Autodesk.Navisworks.Api.dll" /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Security.dll "$src\CompatibilityTest.cs" "$src\AccViewLink.cs" $section "$src\SectionTransferLegacyCompare.cs" "$src\SyncLease.cs" "$src\CameraComparison.cs" "$src\SelectionBridge.cs"
if($LASTEXITCODE -ne 0){throw 'Native test compilation failed'}
& $csc /nologo /target:exe /platform:x64 "/out:$runtime\CompatibilityRunner$Year.exe" "/r:$nav\Autodesk.Navisworks.Automation.dll" "$src\CompatibilityRunner$Year.cs"
if($LASTEXITCODE -ne 0){throw 'Native runner compilation failed'}
$report=Join-Path $runtime ('Compatibility-'+$Year+'-'+[guid]::NewGuid().ToString('N')+'.txt')
$process=Start-Process "$runtime\CompatibilityRunner$Year.exe" -ArgumentList @(('"'+$runtime+"\CompatibilityTest$Year.dll"+'"'),('"'+$report+'"')) -WindowStyle Hidden -PassThru
$deadline=(Get-Date).AddSeconds(50)
while(-not(Test-Path $report)) {if($process.HasExited -or (Get-Date) -gt $deadline){throw 'Test process did not produce a report'};Start-Sleep -Milliseconds 500}
$content=Get-Content -Raw $report
if($content.Contains('FAIL:')){throw $content}
Copy-Item -LiteralPath $report -Destination "$PSScriptRoot\Compatibility-$Year.txt" -Force
Write-Output $content
& "$PSScriptRoot\TestMulti.ps1" -Year $Year
$process.WaitForExit()
if($process.ExitCode -ne 0){throw 'Native test process failed'}
