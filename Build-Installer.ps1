$ErrorActionPreference='Stop'
$payloadDir=Join-Path $PSScriptRoot 'installer-payload-1.4.0'
New-Item -ItemType Directory -Force "$payloadDir\source" | Out-Null
$names=@('AccViewLink.cs','SectionTransfer.cs','SectionTransferLegacy.cs','SyncLease.cs','CameraComparison.cs','SelectionBridge.cs','FloatingRibbon.cs','FloatingTools.xaml','Browser.js','Setup.html')
foreach($name in $names){Copy-Item "$PSScriptRoot\source\$name" -Destination "$payloadDir\source" -Force}
Copy-Item "$PSScriptRoot\source\Icons" -Destination "$payloadDir\source" -Recurse -Force
$payload=Join-Path $PSScriptRoot 'InstallerPayload-1.4.0.zip'
Compress-Archive -Path "$payloadDir\source" -DestinationPath $payload -Force
$dest=Join-Path $PSScriptRoot 'dist'
New-Item -ItemType Directory -Force $dest | Out-Null
$exe=Join-Path $dest 'ACC-View-Link-Setup-1.4.0.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$exe" "/win32icon:$PSScriptRoot\Installer.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Web.Extensions.dll /r:Microsoft.CSharp.dll "/resource:$payload,Payload.zip" "/resource:$PSScriptRoot\source\Icons\acclink64.png,Logo.png" "$PSScriptRoot\source\Installer.cs" "$PSScriptRoot\source\MultiBuild.cs"
if($LASTEXITCODE -ne 0){throw 'Installer build failed'}
Write-Host "Built $exe"
