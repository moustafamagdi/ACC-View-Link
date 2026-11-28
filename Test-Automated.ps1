param([switch]$IncludeEdge,[ValidateSet(2024,2027)][int[]]$NativeYears=@())
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$run=Join-Path $PSScriptRoot ('tests-runtime\automated-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'-'+[guid]::NewGuid().ToString('N').Substring(0,6))
New-Item -ItemType Directory -Force $run | Out-Null
$results=[System.Collections.Generic.List[object]]::new()
function Suite($name,$layer,[scriptblock]$action){
 $watch=[Diagnostics.Stopwatch]::StartNew();$status='PASS';$errorText=$null
 try { & $action 2>&1 | Tee-Object -FilePath (Join-Path $run ($name+'.txt')) | Write-Output } catch {$status='FAIL';$errorText=$_.Exception.Message;Write-Output "$name FAILED: $errorText"}
 $results.Add([pscustomobject]@{suite=$name;layer=$layer;status=$status;durationMs=$watch.ElapsedMilliseconds;error=$errorText})
}
foreach($test in @('BrowserTests','WorkflowTests','LiveSyncTests','AcceptanceTests')){
 Suite $test 'Mocked browser / service contract' { & node ("source\"+$test+'.cjs');if($LASTEXITCODE -ne 0){throw "$test returned $LASTEXITCODE"} }
}
if($IncludeEdge){Suite 'PanelUITests' 'Real Edge DOM/CSS; mocked viewer and server' { & node source/PanelUITests.cjs;if($LASTEXITCODE -ne 0){throw 'Edge UI test failed; run npm ci and ensure Microsoft Edge is installed.'} }}
foreach($year in $NativeYears){Suite ("Native"+$year) 'Actual Navisworks API + loopback HTTP on bundled Autodesk sample; no real ACC viewer' { & .\Test-Native.ps1 -Year $year }}
$report=[ordered]@{createdAt=(Get-Date).ToUniversalTime().ToString('o');version='1.6.0';realACC='NOT TESTED by this runner';suites=@($results.ToArray());acceptance=if(Test-Path tests-runtime/Acceptance-results.json){Get-Content tests-runtime/Acceptance-results.json -Raw|ConvertFrom-Json}else{$null}}
$report|ConvertTo-Json -Depth 10|Set-Content (Join-Path $run 'results.json')
$lines=@('# Automated test results','','Real ACC project acceptance: **NOT TESTED**.','','| Suite | Layer | Result | Duration ms |','| --- | --- | --- | --- |')
foreach($r in $results){$lines+='| '+$r.suite+' | '+$r.layer+' | '+$r.status+' | '+$r.durationMs+' |'}
$lines|Set-Content (Join-Path $run 'results.md')
Write-Output "Reports: $run"
if(@($results|Where-Object status -eq 'FAIL').Count){throw 'One or more test suites failed. See results.json and the suite logs.'}
