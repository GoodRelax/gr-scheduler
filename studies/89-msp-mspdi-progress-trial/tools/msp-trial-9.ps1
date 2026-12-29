#Requires -Version 5.1
# MSP trial 9: why did trial 7 case C12 turn 50 % into 33 %? The dates of the assignee who has not begun.
#   base.xml (written by Project) -> sent.xml (edited by this script, NOT written by GRS) -> resaved.xml
# If Project was not running, this script starts it and quits it without saving. Existing projects are not edited.
# The log holds no path and no user name. Nobody has to press a button (Merge = 0).
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutputDir (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$log = Join-Path $dir 'run.txt'
$exitCode = 0
$app = $null
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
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
$taskOrder = 'UID','GUID','ID','Name','Active','Manual','Type','IsNull','CreateDate','Contact','WBS','WBSLevel','OutlineNumber','OutlineLevel','Priority','Start','Finish','Duration','ManualStart','ManualFinish','ManualDuration','DurationFormat','Work','Stop','Resume','ResumeValid','EffortDriven','Recurring','OverAllocated','Estimated','Milestone','Summary','DisplayAsSummary','Critical','IsSubproject','IsSubprojectReadOnly','SubprojectName','ExternalTask','ExternalTaskProject','EarlyStart','EarlyFinish','LateStart','LateFinish','StartVariance','FinishVariance','WorkVariance','FreeSlack','TotalSlack','StartSlack','FinishSlack','FixedCost','FixedCostAccrual','PercentComplete','PercentWorkComplete','Cost','OvertimeCost','OvertimeWork','ActualStart','ActualFinish','ActualDuration','ActualCost','ActualOvertimeCost','ActualWork','ActualOvertimeWork','RegularWork','RemainingDuration','RemainingCost','RemainingWork'
$assignOrder = 'UID','GUID','TaskUID','ResourceUID','PercentWorkComplete','ActualCost','ActualFinish','ActualOvertimeCost','ActualOvertimeWork','ActualStart','ActualWork','ACWP','Confirmed','Cost','CostRateTable','RateScale','CostVariance','CV','Delay','Finish','FinishVariance','WorkVariance','HasFixedRateUnits','FixedMaterial','LevelingDelay','LevelingDelayFormat','LinkedFields','Milestone','Notes','Overallocated','OvertimeCost','OvertimeWork','PeakUnits','RegularWork','RemainingCost','RemainingOvertimeCost','RemainingOvertimeWork','RemainingWork','ResponsePending','Start','Stop','Resume','StartVariance','Units','UpdateNeeded','VAC','Work'
function Set-Leaf($element, $order, $name, $value) {
    # Keeps the XSD order: a new element goes after the nearest earlier sibling that exists.
    $e = $element[$name]
    if ($null -eq $e) {
        $at = [array]::IndexOf($order, $name)
        if ($at -lt 1) { throw "No place is known for $name" }
        $after = $null
        for ($i = $at - 1; $i -ge 0 -and $null -eq $after; $i--) { $after = $element[$order[$i]] }
        $e = $element.OwnerDocument.CreateElement($name, $element.NamespaceURI)
        $element.InsertAfter($e, $after) | Out-Null
    }
    $e.InnerText = [string]$value
}
function Remove-Leaves($element, $names) {
    foreach ($n in $names) { $e = $element[$n]; if ($null -ne $e) { $element.RemoveChild($e) | Out-Null } }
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
function Hours($h) { "PT$($h)H0M0S" }

$planStart = '2026-04-06T08:00:00'
$planFinish = '2026-04-17T17:00:00'
function Minutes($m) { "PT$([math]::Floor($m / 60))H$($m % 60)M0S" }
# One case: Start, Finish, Done, Left (minutes); ActualStart, ActualFinish, Stop, Resume; Percent;
# Works = one table per assignment: Done, Left (minutes), Units, and its own ActualStart, ActualFinish, Stop, Resume.
# TaskBaseWork and AssignBaseWork are baseline work in minutes.
function Edit-Task($xml, $c) {
    $task = Get-TaskElement $xml $c.Name
    $assignments = @(Get-AssignmentElements $xml (Get-Leaf $task 'UID'))
    foreach ($d in @($task.ChildNodes)) { if ($d.LocalName -eq 'TimephasedData') { $task.RemoveChild($d) | Out-Null } }
    Remove-Leaves $task @('Stop','Resume','ActualStart','ActualFinish','PhysicalPercentComplete','Cost','ActualCost','RemainingCost','ActualOvertimeCost','RemainingOvertimeCost','ActualOvertimeWork','RemainingOvertimeWork')
    Set-Leaf $task $taskOrder 'Start' $c.Start
    Set-Leaf $task $taskOrder 'Finish' $c.Finish
    Set-Leaf $task $taskOrder 'Duration' (Minutes ($c.Done + $c.Left))
    Set-Leaf $task $taskOrder 'ActualDuration' (Minutes $c.Done)
    Set-Leaf $task $taskOrder 'RemainingDuration' (Minutes $c.Left)
    Set-Leaf $task $taskOrder 'ResumeValid' '0'
    Set-Leaf $task $taskOrder 'PercentComplete' $c.Percent
    foreach ($n in 'ActualStart','ActualFinish','Stop','Resume') { if ($c[$n]) { Set-Leaf $task $taskOrder $n $c[$n] } }
    if ($null -ne $c.TaskBaseWork) {
        Add-Baseline $task @(@('Number', 0), @('Interim', 0), @('Start', $planStart), @('Finish', $planFinish), @('Duration', (Hours 80)), @('DurationFormat', 7), @('EstimatedDuration', 0), @('Work', (Minutes $c.TaskBaseWork)))
    }
    if ($assignments.Count -ne $c.Works.Count) { throw "$($c.Name): $($assignments.Count) assignments, $($c.Works.Count) works" }
    $sumDone = 0; $sumLeft = 0
    for ($i = 0; $i -lt $assignments.Count; $i++) {
        $a = $assignments[$i]; $w = $c.Works[$i]
        $sumDone += $w.Done; $sumLeft += $w.Left
        foreach ($d in @($a.ChildNodes)) { if ($d.LocalName -eq 'TimephasedData') { $a.RemoveChild($d) | Out-Null } }
        Remove-Leaves $a @('Stop','Resume','ActualStart','ActualFinish','Cost','ActualCost','RemainingCost','ActualOvertimeCost','RemainingOvertimeCost','ActualOvertimeWork','RemainingOvertimeWork','PeakUnits')
        Set-Leaf $a $assignOrder 'Start' $(if ($w.Start) { $w.Start } else { $c.Start })
        $end = if ($w.Finish) { $w.Finish } else { $c.Finish }
        Set-Leaf $a $assignOrder 'Finish' $end
        foreach ($n in 'ActualStart','ActualFinish','Stop','Resume') { if ($w[$n]) { Set-Leaf $a $assignOrder $n $w[$n] } }
        Set-Leaf $a $assignOrder 'Units' $w.Units
        Set-Leaf $a $assignOrder 'PercentWorkComplete' ([math]::Floor(100 * $w.Done / ($w.Done + $w.Left)))
        Set-Leaf $a $assignOrder 'ActualWork' (Minutes $w.Done)
        Set-Leaf $a $assignOrder 'RemainingWork' (Minutes $w.Left)
        Set-Leaf $a $assignOrder 'RegularWork' (Minutes ($w.Done + $w.Left))
        Set-Leaf $a $assignOrder 'Work' (Minutes ($w.Done + $w.Left))
        if ($null -ne $c.AssignBaseWork) {
            Add-Baseline $a @(@('Number', 0), @('Start', $planStart), @('Finish', $planFinish), @('Work', (Minutes $c.AssignBaseWork)))
        }
    }
    Set-Leaf $task $taskOrder 'Work' (Minutes ($sumDone + $sumLeft))
    Set-Leaf $task $taskOrder 'ActualWork' (Minutes $sumDone)
    Set-Leaf $task $taskOrder 'RemainingWork' (Minutes $sumLeft)
    Set-Leaf $task $taskOrder 'PercentWorkComplete' ([math]::Floor(100 * $sumDone / ($sumDone + $sumLeft)))
}
function Get-CustomValues($xml, $task) {
    # Custom fields as "alias or field name = value"
    $names = @{}
    foreach ($e in @($xml.DocumentElement['ExtendedAttributes'].ChildNodes)) {
        if ($e.LocalName -eq 'ExtendedAttribute') { $names[(Get-Leaf $e 'FieldID')] = (Get-Leaf $e 'FieldName') }
    }
    $out = foreach ($e in @($task.ChildNodes)) {
        if ($e.LocalName -eq 'ExtendedAttribute') { "$($names[(Get-Leaf $e 'FieldID')])=$(Get-Leaf $e 'Value')" }
    }
    return ($out -join '; ')
}

$taskFields = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','ResumeValid','PercentComplete','PercentWorkComplete','ActualDuration','RemainingDuration','StartVariance','FinishVariance','Work','ActualWork','RemainingWork','Cost','ActualCost'
$baselineFields = 'Start','Finish','Duration','Work'
$assignFields = 'ResourceUID','Units','Start','Finish','ActualStart','ActualFinish','Stop','Resume','Work','ActualWork','RemainingWork','PercentWorkComplete','ActualCost'
function Compare-Line($label, $x, $y) {
    $mark = if ($x -eq $y) { '  ' } else { '* ' }
    Say "  $mark$label : $x -> $y"
}
function Get-Baseline0($element) {
    if ($null -eq $element) { return $null }
    foreach ($b in @($element.ChildNodes)) { if ($b.LocalName -eq 'Baseline' -and (Get-Leaf $b 'Number') -eq '0') { return $b } }
    return $null
}
function Show-Live($t, $label) {
    $f = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','PercentComplete','ActualDuration','RemainingDuration','BaselineStart','BaselineFinish','Work','ActualWork','RemainingWork','Start10','Finish10'
    $line = foreach ($n in $f) { try { "$n=$($t.$n)" } catch { "$n=(unreadable)" } }
    Say "  [$label] $($line -join '; ')"
    foreach ($a in @($t.Assignments)) { Say "      $($a.ResourceName): Work=$($a.Work); ActualWork=$($a.ActualWork); RemainingWork=$($a.RemainingWork); Units=$($a.Units)" }
}

try {
    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    Say "Project version: $($app.Version) build $($app.Build)"
    function New-Task($name, $resources) {
        $t = $p.Tasks.Add($name); $t.Manual = $false; $t.Duration = 4800
        foreach ($r in $resources) { $t.Assignments.Add($t.ID, $r.ID, 1) | Out-Null }
        return $t
    }
    function New-Plan {
        $app.FileNew() | Out-Null
        $q = $app.ActiveProject
        if ($q.Tasks.Count -ne 0) { throw 'The new project is not empty. Nothing was changed.' }
        $q.ProjectStart = [datetime]'2026-04-06T08:00:00'
        return $q
    }

    $s0 = $planStart; $f0 = $planFinish
    $going = @{ Start = $s0; Finish = $f0; Done = 2400; Left = 2400; Percent = 50; ActualStart = $s0; Stop = '2026-04-10T17:00:00'; Resume = '2026-04-13T08:00:00' }
    $goingA = @{ ActualStart = $s0; Stop = '2026-04-10T17:00:00'; Resume = '2026-04-13T08:00:00' }
    $over = @{ Start = $s0; Finish = '2026-04-27T17:00:00'; Done = 7680; Left = 0; Percent = 100; ActualStart = $s0; ActualFinish = '2026-04-27T17:00:00' }
    $overA = @{ ActualStart = $s0; ActualFinish = '2026-04-27T17:00:00' }
    $done = @{ Start = $s0; Finish = $f0; Done = 4800; Left = 0; Percent = 100; ActualStart = $s0; ActualFinish = $f0 }
    $doneA = @{ ActualStart = $s0; ActualFinish = $f0 }
    $wait = @{ Start = $s0; Finish = $f0; Done = 0; Left = 4800; Percent = 0 }
    function Join-Sets($name, $sets) { $r = @{}; foreach ($s in $sets) { foreach ($k in $s.Keys) { $r[$k] = $s[$k] } }; if ($name) { $r.Name = $name }; return $r }
    function W($done, $left, $units, $dates) { return (Join-Sets '' @(@{ Done = $done; Left = $left; Units = $units }, $dates)) }
    $late = @{ Start = '2026-04-13T08:00:00' }
    $cases = @(
        (Join-Sets 'D1 trial 7 C12 again: the second starts with the task' @($going, @{ Works = @((W 2400 2400 1 $goingA), (W 0 2400 0.5 @{})) }))
        (Join-Sets 'D2 the second starts at Resume, work 40 h, Units 1' @($going, @{ Works = @((W 2400 2400 1 $goingA), (W 0 2400 1 $late)) }))
        (Join-Sets 'D3 the second starts at Resume, work 20 h, Units 0.5' @($going, @{ Works = @((W 2400 2400 1 $goingA), (W 0 1200 0.5 $late)) }))
        (Join-Sets 'D4 the second starts at Resume, work 40 h, Units 0.5 (= Work / Duration)' @($going, @{ Works = @((W 2400 2400 1 $goingA), (W 0 2400 0.5 $late)) }))
        (Join-Sets 'D5 total kept: left 20 h each, the second starts at Resume, 60 h long' @($going, @{ Finish = '2026-04-15T12:00:00'; Left = 1200; Percent = 67; Works = @((W 2400 1200 1 $goingA), (W 0 1200 1 $late)) }))
        (Join-Sets 'D6 like D2, but the second starts with the task' @($going, @{ Works = @((W 2400 2400 1 $goingA), (W 0 2400 1 @{})) }))
    )
    $p = New-Plan
    $person = $p.Resources.Add('Person'); $person.StandardRate = 1000
    $machine = $p.Resources.Add('Test machine'); $machine.StandardRate = 3000
    foreach ($c in $cases) {
        $resources = if ($c.Works.Count -eq 2) { @($person, $machine) } else { @($person) }
        $t = New-Task $c.Name $resources
        $t.Start10 = [datetime]$planStart; $t.Finish10 = [datetime]$planFinish
        $t.PercentComplete = 25
    }
    $app.CalculateAll() | Out-Null
    $base = Join-Path $dir 'base.xml'
    Save-Xml $base
    $xml = Read-Xml $base
    foreach ($c in $cases) { Edit-Task $xml $c }
    $sent = Join-Path $dir 'sent.xml'
    $xml.Save($sent)
    Say 'sent.xml is ready.'
    $before = $app.Projects.Count
    # Merge = 0 (do not merge) answers the import wizard beforehand, so nobody has to press Finish.
    Invoke-Named 'FileOpenEx' @($sent, 0, 'MSProject.XML') @('Name', 'Merge', 'FormatID') | Out-Null
    if ($app.Projects.Count -le $before) { throw 'Project did not open sent.xml' }
    $resaved = Join-Path $dir 'resaved.xml'
    Save-Xml $resaved
    $s = Read-Xml $sent; $r = Read-Xml $resaved
    foreach ($c in $cases) {
        $a = Get-TaskElement $s $c.Name; $b = Get-TaskElement $r $c.Name
        Say "[$($c.Name)]"
        foreach ($f in $taskFields) { Compare-Line $f (Get-Leaf $a $f) (Get-Leaf $b $f) }
        Compare-Line 'Custom fields' (Get-CustomValues $s $a) (Get-CustomValues $r $b)
        $x = Get-Baseline0 $a; $y = Get-Baseline0 $b
        foreach ($f in $baselineFields) { Compare-Line "Baseline/$f" (Get-Leaf $x $f) (Get-Leaf $y $f) }
        $x = @(Get-AssignmentElements $s (Get-Leaf $a 'UID')); $y = @(Get-AssignmentElements $r (Get-Leaf $b 'UID'))
        for ($i = 0; $i -lt [math]::Max($x.Count, $y.Count); $i++) {
            foreach ($f in $assignFields) { Compare-Line "Assignment$($i + 1)/$f" (Get-Leaf $x[$i] $f) (Get-Leaf $y[$i] $f) }
            Compare-Line "Assignment$($i + 1)/Baseline/Work" (Get-Leaf (Get-Baseline0 $x[$i]) 'Work') (Get-Leaf (Get-Baseline0 $y[$i]) 'Work')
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
