#Requires -Version 7.0
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$lint=Join-Path $root 'Test-Pln.ps1'
$pwsh=(Get-Process -Id $PID).Path
$scratch=Join-Path ([IO.Path]::GetTempPath()) ('pln-lint-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $scratch | Out-Null
$sample=Get-Content -Raw (Join-Path $root 'examples/Example.pln')
function Check($name,$xml,$expected,$code='',$strict=$false) {
    $f=Join-Path $scratch "$name.pln"
    if ($null -ne $xml) { [IO.File]::WriteAllText($f,$xml) }
    $opts=@('-NoProfile','-File',$lint,$f,'-Json')
    if ($strict) { $opts+= '-Strict' }
    $observed=& $pwsh @opts
    $exitCode=$LASTEXITCODE
    $parsed=ConvertFrom-Json -InputObject ($observed -join "`n") -NoEnumerate
    if ($exitCode -ne $expected -or $parsed.Count -ne 1 -or ($code -and $code -notin @($parsed[0].findings | ForEach-Object code))) { throw "$name failed (exit $exitCode): $observed" }
    "PASS $name"
}
Check 'valid' $sample 0
Check 'format' '<bad>' 1 'READ_OR_XML'
Check 'dtd' ('<!DOCTYPE SimBase.Document []>' + ($sample -replace '^<\?xml[^>]+>','')) 1 'READ_OR_XML'
Check 'wrong-root' '<Other/>' 1 'PLAN_ROOT'
Check 'required' ($sample -replace '<Descr>[^<]+</Descr>','') 1 'REQUIRED'
Check 'duplicate' ($sample -replace '</Title>','</Title><Title>Other</Title>') 1 'DUPLICATE_FIELD'
Check 'old-version' ($sample -replace '<AppVersionMajor>12','<AppVersionMajor>11') 1 'APP_VERSION'
Check 'infinite' ($sample -replace '>3500<','>Infinity<') 1 'CRUISE_ALT'
Check 'flight-type' ($sample -replace '>VFR<','>other<') 1 'FLIGHT_TYPE'
Check 'strict' ($sample -replace 'id="KORD"','id=""') 2 'WAYPOINT_ID' $true
Check 'warning' ($sample -replace 'id="KORD"','id=""') 0 'WAYPOINT_ID'
Check 'optional-airports' ($sample -replace '<(Departure|Destination)ID>[A-Z]+</\1ID>','') 0
Check 'missing-file' $null 1 'READ_OR_XML'
Check 'max-file' ('x' * 4194305) 1 'FILE_SIZE'
