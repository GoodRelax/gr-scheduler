#Requires -Version 5.1
# MSP trial 8: 1 hour of work stands for 1 kg of sand. Two people carry 100 kg; at 50 kg a third one joins.
#   Part A (Project alone, over COM): task type x EffortDriven, before and after the third person joins
#   Part B: the XML that Project wrote for part A, opened again as it is, and without TimephasedData
#   Part C: a file with a user baseline (Number 0) and one more baseline (Number 10) added by this script
# If Project was not running, this script starts it and quits it without saving. Existing projects are not edited.
# The log holds no path and no user name. Nobody has to press a button (Merge = 0).
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutputDir (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$log = Join-Path $dir 'run.txt'
$exitCode = 0
$app = $null
function Say($text) {
    # Another program may be reading the log, so try again for up to 5 seconds.
    Write-Host $text
    for ($try = 1; $true; $try++) {
        try { Add-Content -LiteralPath $log -Value $text -Encoding UTF8; return }
        catch { if ($try -ge 25) { throw }; Start-Sleep -Milliseconds 200 }
    }
}

function Invoke-Named($name, $values, $argNames) {
    $plain = New-Object 'object[]' $values.Count
    for ($i = 0; $i -lt $values.Count; $i++) { $plain[$i] = [string]$values[$i] }
    $app.GetType().InvokeMember($name, [Reflection.BindingFlags]::InvokeMethod, $null, $app,
        $plain, $null, $null, [string[]]$argNames)
}
function Save-Xml($path) {
    Invoke-Named 'FileSaveAs' @($path, 'MSProject.XML') @('Name', 'FormatID') | Out-Null
    if (-not (Test-Path -LiteralPath $path)) { throw "Project did not create $(Split-Path $path -Leaf)" }
}
function Read-Xml($path) {
    $x = New-Object System.Xml.XmlDocument
    $x.PreserveWhitespace = $true
    $x.Load($path)
    return ,$x
}
function Get-Leaf($element, $name) {
    if ($null -eq $element) { return '(none)' }
    $e = $element[$name]
    if ($null -eq $e) { return '(none)' }
    return $e.InnerText
}
function Get-TaskElement($xml, $name) {
    foreach ($e in @($xml.DocumentElement['Tasks'].ChildNodes)) {
        if ($e.LocalName -eq 'Task' -and (Get-Leaf $e 'Name') -eq $name) { return $e }
    }
    throw "Task '$name' is not in the XML."
}
function Get-AssignmentElements($xml, $uid) {
    foreach ($a in @($xml.DocumentElement['Assignments'].ChildNodes)) {
        if ($a.LocalName -eq 'Assignment' -and (Get-Leaf $a 'TaskUID') -eq $uid) { $a }
    }
}
function Add-Baseline($element, $pairs) {
    # Baseline comes before OutlineCode, the publishing elements and TimephasedData.
    $doc = $element.OwnerDocument
    $b = $doc.CreateElement('Baseline', $element.NamespaceURI)
    foreach ($p in $pairs) {
        $c = $doc.CreateElement($p[0], $element.NamespaceURI); $c.InnerText = [string]$p[1]; $b.AppendChild($c) | Out-Null
    }
    $before = $null
    foreach ($c in @($element.ChildNodes)) {
        if ($null -eq $before -and @('OutlineCode', 'IsPublished', 'StatusManager', 'CommitmentStart', 'CommitmentFinish', 'CommitmentType', 'TimephasedData') -contains $c.LocalName) { $before = $c }
    }
    if ($null -eq $before) { $element.AppendChild($b) | Out-Null } else { $element.InsertBefore($b, $before) | Out-Null }
}


$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
function Format-Hours($m) { if ("$m" -match '^-?[\d.]+$') { [string][math]::Round([double]$m / 60, 2) + 'h' } else { "$m" } }
function D($d) { if ($d -is [datetime]) { $d.ToString('MM-dd HH:mm') } else { "$d" } }
function Show-Sand($t, $label) {
    Say "  [$label] Percent=$($t.PercentComplete); PercentWork=$($t.PercentWorkComplete); Work=$(Format-Hours $t.Work); Done=$(Format-Hours $t.ActualWork); Left=$(Format-Hours $t.RemainingWork); Duration=$(Format-Hours $t.Duration); ActualDuration=$(Format-Hours $t.ActualDuration); Start=$(D $t.Start); Finish=$(D $t.Finish); Stop=$(D $t.Stop); Resume=$(D $t.Resume); BaselineFinish=$(D $t.BaselineFinish); BaselineWork=$(Format-Hours $t.BaselineWork)"
    foreach ($a in @($t.Assignments)) { Say "      $($a.ResourceName): Work=$(Format-Hours $a.Work); Done=$(Format-Hours $a.ActualWork); Left=$(Format-Hours $a.RemainingWork); Units=$($a.Units); Start=$(D $a.Start); Finish=$(D $a.Finish); ActualStart=$(D $a.ActualStart)" }
}
function Open-Xml($path) {
    $before = $app.Projects.Count
    Invoke-Named 'FileOpenEx' @($path, 0, 'MSProject.XML') @('Name', 'Merge', 'FormatID') | Out-Null
    if ($app.Projects.Count -le $before) { throw "Project did not open $(Split-Path $path -Leaf)" }
    return $app.ActiveProject
}
function Find-Task($project, $name) {
    foreach ($t in @($project.Tasks)) { if ($null -ne $t -and $t.Name -eq $name) { return $t } }
    throw "Task '$name' is not in the project."
}
function New-Plan {
    $app.FileNew() | Out-Null
    $q = $app.ActiveProject
    if ($q.Tasks.Count -ne 0) { throw 'The new project is not empty. Nothing was changed.' }
    $q.ProjectStart = [datetime]'2026-04-06T08:00:00'
    return $q
}
function New-Sand($name, $type, $effort) {
    $t = $p.Tasks.Add($name); $t.Manual = $false
    $t.Type = 0; $t.EffortDriven = $false
    $t.Duration = 3000
    $t.Assignments.Add($t.ID, $first.ID, 1) | Out-Null
    $t.Assignments.Add($t.ID, $second.ID, 1) | Out-Null
    $t.Type = $type
    if ($type -ne 2) { $t.EffortDriven = $effort }
    return $t
}
function Add-Third($t) { $t.Assignments.Add($t.ID, $third.ID, 1) | Out-Null; $app.CalculateAll() | Out-Null }
function Third-Of($t) { foreach ($a in @($t.Assignments)) { if ($a.ResourceName -eq 'P3') { return $a } }; throw 'P3 is not assigned' }

try {
    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"
    $p = New-Plan
    $first = $p.Resources.Add('P1'); $second = $p.Resources.Add('P2'); $third = $p.Resources.Add('P3')
    $probe = $p.Tasks.Add('default'); Say "Default of a new task: Type=$($probe.Type); EffortDriven=$($probe.EffortDriven)"; $probe.Delete() | Out-Null

    # ---- Part A ----
    $cases = @(
        @('S1 fixed units, EffortDriven on', 0, $true), @('S2 fixed units, EffortDriven off', 0, $false),
        @('S3 fixed duration, EffortDriven on', 1, $true), @('S4 fixed duration, EffortDriven off', 1, $false),
        @('S5 fixed work', 2, $true))
    $made = @()
    foreach ($c in $cases) { $made += New-Sand $c[0] $c[1] $c[2] }
    $s6 = New-Sand 'S6 like S1, the third joins before the start' 0 $true
    $s7 = New-Sand 'S7 like S2, the third joins before the start' 0 $false
    $app.CalculateAll() | Out-Null
    $app.BaselineSave($true) | Out-Null
    foreach ($t in $made) {
        Say "[$($t.Name)] Type=$($t.Type); EffortDriven=$($t.EffortDriven)"
        Show-Sand $t 'plan'
        $t.PercentComplete = 50
        Show-Sand $t '50 % done by two'
        try { Add-Third $t; Show-Sand $t 'third added' } catch { Say "  NG add: $($_.Exception.GetBaseException().Message)" }
    }
    foreach ($t in @($s6, $s7)) {
        Say "[$($t.Name)]"
        Add-Third $t; Show-Sand $t 'third added'
        $t.PercentComplete = 50; Show-Sand $t '50 %'
    }
    $partA = Join-Path $dir 'part-a.xml'
    Save-Xml $partA

    # ---- Part B ----
    $asIs = Join-Path $dir 'as-is.xml'; Copy-Item -LiteralPath $partA -Destination $asIs
    $bare = Join-Path $dir 'bare.xml'
    $x = Read-Xml $partA
    foreach ($group in 'Tasks', 'Assignments') {
        foreach ($e in @($x.DocumentElement[$group].ChildNodes)) {
            foreach ($d in @($e.ChildNodes)) { if ($d.LocalName -eq 'TimephasedData') { $e.RemoveChild($d) | Out-Null } }
        }
    }
    $x.Save($bare)
    foreach ($file in $asIs, $bare) {
        $q = Open-Xml $file
        Say "Part B: opened $(Split-Path $file -Leaf)"
        foreach ($c in $cases) { Show-Sand (Find-Task $q $c[0]) $c[0] }
    }
    # A fresh copy of part A: the third person starts to carry (10 h).
    $go = Join-Path $dir 'go-on.xml'; Copy-Item -LiteralPath $partA -Destination $go
    $q = Open-Xml $go
    Say 'Part B2: the third person carries 10'
    foreach ($c in $cases[0], $cases[1]) {
        $t = Find-Task $q $c[0]
        (Third-Of $t).ActualWork = 600
        $app.CalculateAll() | Out-Null
        Show-Sand $t $c[0]
    }

    # ---- Part C ----
    $p = New-Plan
    $first = $p.Resources.Add('P1')
    foreach ($n in 'B1 half done', 'B2 not started') {
        $t = $p.Tasks.Add($n); $t.Manual = $false; $t.Duration = 4800; $t.Assignments.Add($t.ID, $first.ID, 1) | Out-Null
    }
    $app.CalculateAll() | Out-Null
    $app.BaselineSave($true) | Out-Null
    (Find-Task $p 'B1 half done').PercentComplete = 50
    $user = Join-Path $dir 'user-baseline.xml'
    Save-Xml $user
    $x = Read-Xml $user
    foreach ($n in 'B1 half done', 'B2 not started') {
        Add-Baseline (Get-TaskElement $x $n) @(@('Number', 10), @('Interim', 0), @('Start', '2026-05-11T08:00:00'), @('Finish', '2026-05-22T17:00:00'), @('Duration', 'PT80H0M0S'), @('DurationFormat', 7), @('EstimatedDuration', 0), @('Work', 'PT80H0M0S'))
    }
    $sent = Join-Path $dir 'two-baselines.xml'; $x.Save($sent)
    $q = Open-Xml $sent
    $resaved = Join-Path $dir 'two-baselines-resaved.xml'
    Save-Xml $resaved
    $r = Read-Xml $resaved
    Say 'Part C: Number 0 is the user baseline, Number 10 was added by the script'
    foreach ($n in 'B1 half done', 'B2 not started') {
        $t = Find-Task $q $n
        Say "  [$n] live: Start=$(D $t.Start); Finish=$(D $t.Finish); FinishVariance=$(Format-Hours $t.FinishVariance); Baseline=$(D $t.BaselineStart)..$(D $t.BaselineFinish); Baseline10=$(D $t.Baseline10Start)..$(D $t.Baseline10Finish)"
        foreach ($e in @((Get-TaskElement $r $n).ChildNodes)) {
            if ($e.LocalName -eq 'Baseline') { Say "      saved Baseline Number=$(Get-Leaf $e 'Number'): $(Get-Leaf $e 'Start') .. $(Get-Leaf $e 'Finish'); Duration=$(Get-Leaf $e 'Duration'); Work=$(Get-Leaf $e 'Work')" }
        }
    }
    Say "OK: run folder $(Split-Path $dir -Leaf)"
} catch {
    $exitCode = 1
    Say "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
} finally {
    if ($null -ne $app -and -not $running) { try { $app.Quit(0) | Out-Null } catch { Say 'NG: Project did not quit' } }
}
exit $exitCode
