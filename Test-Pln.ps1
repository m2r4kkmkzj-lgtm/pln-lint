#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position=0)][string[]]$Path,
    [switch]$Json,
    [switch]$Strict
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
function Test-Plan([string]$File) {
    $items = [Collections.Generic.List[object]]::new()
    function Add($level,$code,$message) {
        $items.Add([pscustomobject]@{severity=$level;code=$code;message=$message})
    }
    function Result {
        [pscustomobject]@{file=$File;findings=$items.ToArray()}
    }
    $stream=$null; $reader=$null
    try {
        $resolved=Convert-Path -LiteralPath $File
        $stream=[IO.File]::OpenRead($resolved)
        if ($stream.Length -gt 4194304) { Add error FILE_SIZE 'PLN exceeds the 4 MiB parser limit.'; return Result }
        $cfg=[Xml.XmlReaderSettings]::new()
        $cfg.DtdProcessing=[Xml.DtdProcessing]::Prohibit
        $cfg.XmlResolver=$null
        $cfg.MaxCharactersInDocument=4194304
        $reader=[Xml.XmlReader]::Create($stream,$cfg)
        $doc=[Xml.XmlDocument]::new()
        $doc.XmlResolver=$null
        $doc.Load($reader)
    } catch {
        Add error READ_OR_XML $_.Exception.Message
        return Result
    } finally {
        if ($null -ne $reader) { $reader.Dispose() }
        if ($null -ne $stream) { $stream.Dispose() }
    }

    $plan=$doc.SelectSingleNode('/SimBase.Document/FlightPlan.FlightPlan')
    if ($null -eq $plan) {
        Add error PLAN_ROOT 'Expected SimBase.Document / FlightPlan.FlightPlan.'
        return Result
    }
    function Get-Value([string]$xpath) {
        $n=$plan.SelectSingleNode($xpath)
        if ($null -ne $n) { return $n.InnerText.Trim() }
        return ''
    }
    foreach ($field in @('Title','Descr','FPType','CruisingAlt','AppVersion')) {
        $n=$plan.SelectNodes($field)
        if ($n.Count -eq 0 -or [string]::IsNullOrWhiteSpace($n[0].InnerText)) { Add error REQUIRED "Missing or empty field: $field." }
        elseif ($n.Count -gt 1) { Add error DUPLICATE_FIELD "Repeated required field: $field." }
    }
    $type=Get-Value 'FPType'
    if ($type -and $type -cnotin @('VFR','IFR')) { Add error FLIGHT_TYPE 'FPType must be IFR or VFR.' }
    $raw=Get-Value 'CruisingAlt'; $alt=0.0
    if ($raw -and (-not [double]::TryParse($raw,[Globalization.NumberStyles]::Float,[Globalization.CultureInfo]::InvariantCulture,[ref]$alt) -or -not [double]::IsFinite($alt))) {
        Add error CRUISE_ALT 'CruisingAlt must be a finite number in feet.'
    }
    $raw=Get-Value 'AppVersion/AppVersionMajor'; $ver=0
    if (-not [int]::TryParse($raw,[ref]$ver) -or $ver -lt 12) { Add error APP_VERSION 'MSFS 2024 EFB expects AppVersionMajor 12 or later.' }
    foreach($field in @('DepartureID','DestinationID')) {
        $id=Get-Value $field
        if ($id -and $id -cnotmatch '^[A-Z0-9]{1,8}$') { Add warning AIRPORT_ID "$field is not a typical uppercase airport identifier." }
    }
    $waypoints=$plan.SelectNodes('ATCWaypoint')
    if ($waypoints.Count -eq 0) { Add warning NO_WAYPOINTS 'No ATCWaypoint entries to check.' }
    $i=0
    foreach($wp in $waypoints) {
        ++$i
        if ([string]::IsNullOrWhiteSpace($wp.GetAttribute('id'))) { Add warning WAYPOINT_ID "Waypoint #$i has no id." }
    }
    return Result
}
$results=@(foreach($name in $Path){Test-Plan $name})
$all=@(foreach($r in $results){$r.findings})
if ($Json) {
    ConvertTo-Json -InputObject $results -Depth 5
} else {
    foreach ($r in $results) {
        Write-Output $r.file
        if ($r.findings.Count -eq 0) { Write-Output '  OK: no supported checks found issues.' }
        foreach($f in $r.findings) { Write-Output ('  {0} {1}: {2}' -f $f.severity.ToUpperInvariant(),$f.code,$f.message) }
    }
}
if ($all.Where({$_.severity -eq 'error'}).Count -gt 0) { exit 1 }
if ($Strict -and $all.Where({$_.severity -eq 'warning'}).Count -gt 0) { exit 2 }
exit 0
