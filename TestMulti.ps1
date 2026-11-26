param([int]$Year=2024)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$key=[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$env:LOCALAPPDATA\MMTools\AccViewLink\pairing.dat"),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))
$port=[regex]::Match([IO.File]::ReadAllText("$PSScriptRoot\Compatibility-$Year.txt"),'SERVER_PORT=(\d+)').Groups[1].Value
if(-not $port){throw 'No test server port'}
$base='http://localhost:'+$port;$headers=@{'X-MHT-Token'=$key}
$status=Invoke-RestMethod "$base/status" -Headers $headers
if($status.version -ne '1.4.0'){throw 'Expected 1.4.0'}
$headers['X-MHT-Binding']=$status.binding
function ReadView {Invoke-RestMethod "$base/camera?includeSection=1" -Headers $headers}
function Post($path,$data){Invoke-RestMethod "$base$path" -Method Post -Headers $headers -ContentType 'application/json' -Body ($data|ConvertTo-Json -Depth 10 -Compress)}
function ClonePacket($data){$data|ConvertTo-Json -Depth 10|ConvertFrom-Json}
$original=ReadView;$lease=$null
try{
 $lease=Post '/sync/start' @{direction='acc';includeSection=$false}
 $p=ClonePacket $original;$p.section=$null;$p.eye[0]+=.1;$p.target[0]+=.1
 $headers['X-MHT-Sync']=$lease.id;$null=Post '/camera' $p;$headers.Remove('X-MHT-Sync')
 $stale=$lease.id;$lease=Post '/sync/options' @{id=$lease.id;includeSection=$true}
 if($lease.id -eq $stale){throw 'Old updates not invalidated'}
 $headers['X-MHT-Sync']=$stale
 try{$null=Post '/camera' $p;throw 'Stale update accepted'}catch{if(-not $_.Exception.Response -or [int]$_.Exception.Response.StatusCode -ne 409){throw}}
 $headers['X-MHT-Sync']=$lease.id;$p.section=@{planes=,@(1,0,0,-20)};$null=Post '/camera' $p
 $headers.Remove('X-MHT-Sync');$section=(ReadView).section|ConvertTo-Json -Depth 5 -Compress
 $lease=Post '/sync/options' @{id=$lease.id;includeSection=$false};$p.section=$null;$p.eye[0]+=.1;$p.target[0]+=.1
 $headers['X-MHT-Sync']=$lease.id;$null=Post '/camera' $p;$headers.Remove('X-MHT-Sync')
 if(((ReadView).section|ConvertTo-Json -Depth 5 -Compress) -ne $section){throw 'Disabling section changed destination clipping'}
 $null=Post '/sync/stop' @{id=$lease.id};$lease=$null;$null=Post '/undo' @{}
 $restored=ReadView
 if([Math]::Abs($restored.target[0]-$original.target[0]) -gt 1e-7 -or ($restored.section|ConvertTo-Json -Depth 5 -Compress) -ne ($original.section|ConvertTo-Json -Depth 5 -Compress)){throw 'Undo baseline changed during options update'}
 $lease=Post '/sync/start' @{direction='navis';includeSection=$false};$headers['X-MHT-Sync']=$lease.id
 if((ReadView).section){throw 'Disabled forward section still included'}
 $headers.Remove('X-MHT-Sync');$lease=Post '/sync/options' @{id=$lease.id;includeSection=$true};$headers['X-MHT-Sync']=$lease.id
 if(-not (ReadView).section){throw 'Enabling forward section failed'}
}finally{
 $headers.Remove('X-MHT-Sync');if($lease){$null=Post '/sync/stop' @{id=$lease.id}}
 $null=Post '/camera' $original
}
@{version='1.4.0';liveSectionToggleBothDirections='PASS';staleUpdatesRejected='PASS';disabledPreservesDestination='PASS';undoBaseline='PASS';originalRestored=$true}|ConvertTo-Json|Tee-Object "$PSScriptRoot\Toggle-validation-$Year-1.4.0.json"
