#Requires -Version 5.1
# MSP trial 6: can the plan and the actual both survive a trip through Project, and where does work live?
#   Part A (Project alone, over COM): what happens to Start, Work and split parts when a person edits them
#   Part B: base.xml (written by Project) -> sent.xml (edited by this script, NOT written by GRS)
#           -> resaved.xml (opened by Project and saved again)
# Existing projects are not edited. The log holds no path and no user name.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutputDir (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$log = Join-Path $dir 'run.txt'
$exitCode = 0
$app = $null
function Say($text) { Write-Host $text; Add-Content -LiteralPath $log -Value $text -Encoding UTF8 }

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
function Edit-Task($xml, $c) {
    $task = Get-TaskElement $xml $c.Name
    $assignments = @(Get-AssignmentElements $xml (Get-Leaf $task 'UID'))
    foreach ($d in @($task.ChildNodes)) { if ($d.LocalName -eq 'TimephasedData') { $task.RemoveChild($d) | Out-Null } }
    Remove-Leaves $task @('Stop','Resume','ActualFinish','PhysicalPercentComplete','ActualCost','RemainingCost','ActualOvertimeCost','RemainingOvertimeCost','ActualOvertimeWork','RemainingOvertimeWork','PercentWorkComplete','ActualWork','RemainingWork')
    Set-Leaf $task $taskOrder 'Start' $c.Start
    Set-Leaf $task $taskOrder 'Finish' $c.Finish
    Set-Leaf $task $taskOrder 'Duration' (Hours $c.Duration)
    Set-Leaf $task $taskOrder 'ActualStart' $c.ActualStart
    Set-Leaf $task $taskOrder 'ActualDuration' (Hours $c.Done)
    Set-Leaf $task $taskOrder 'RemainingDuration' (Hours $c.Left)
    Set-Leaf $task $taskOrder 'ResumeValid' '0'
    if ($c.ActualFinish) {
        Set-Leaf $task $taskOrder 'ActualFinish' $c.ActualFinish
        Set-Leaf $task $taskOrder 'PercentComplete' 100
    } else {
        Set-Leaf $task $taskOrder 'Stop' $c.Stop
        Set-Leaf $task $taskOrder 'Resume' $c.Resume
        Set-Leaf $task $taskOrder 'PercentComplete' ([math]::Round(100 * $c.Done / ($c.Done + $c.Left)))
    }
    if ($c.Baseline) {
        Add-Baseline $task @(@('Number', 0), @('Interim', 0), @('Start', $planStart), @('Finish', $planFinish), @('Duration', (Hours 80)), @('DurationFormat', 7), @('EstimatedDuration', 0), @('Work', (Hours (80 * [math]::Max(1, $c.Works.Count)))))
    }
    if ($c.NoAssignment) {
        foreach ($a in $assignments) { $a.ParentNode.RemoveChild($a) | Out-Null }
        if ($c.TaskWork) {
            Set-Leaf $task $taskOrder 'Work' (Hours ($c.TaskWork[0] + $c.TaskWork[1]))
            Set-Leaf $task $taskOrder 'ActualWork' (Hours $c.TaskWork[0])
            Set-Leaf $task $taskOrder 'RemainingWork' (Hours $c.TaskWork[1])
        }
        return
    }
    if ($assignments.Count -ne $c.Works.Count) { throw "$($c.Name): $($assignments.Count) assignments, $($c.Works.Count) works" }
    $sumDone = 0; $sumLeft = 0
    for ($i = 0; $i -lt $assignments.Count; $i++) {
        $a = $assignments[$i]; $done = $c.Works[$i][0]; $left = $c.Works[$i][1]
        $sumDone += $done; $sumLeft += $left
        foreach ($d in @($a.ChildNodes)) { if ($d.LocalName -eq 'TimephasedData') { $a.RemoveChild($d) | Out-Null } }
        Remove-Leaves $a @('Stop','Resume','ActualFinish','ActualCost','RemainingCost','Cost','ActualOvertimeCost','RemainingOvertimeCost','ActualOvertimeWork','RemainingOvertimeWork')
        Set-Leaf $a $assignOrder 'Start' $c.Start
        Set-Leaf $a $assignOrder 'Finish' $c.Finish
        Set-Leaf $a $assignOrder 'ActualStart' $c.ActualStart
        if ($c.ActualFinish) { Set-Leaf $a $assignOrder 'ActualFinish' $c.ActualFinish }
        else { Set-Leaf $a $assignOrder 'Stop' $c.Stop; Set-Leaf $a $assignOrder 'Resume' $c.Resume }
        Set-Leaf $a $assignOrder 'PercentWorkComplete' ([math]::Round(100 * $done / ($done + $left)))
        Set-Leaf $a $assignOrder 'ActualWork' (Hours $done)
        Set-Leaf $a $assignOrder 'RemainingWork' (Hours $left)
        Set-Leaf $a $assignOrder 'RegularWork' (Hours ($done + $left))
        Set-Leaf $a $assignOrder 'Work' (Hours ($done + $left))
        if ($c.AssignmentBaseline) {
            Add-Baseline $a @(@('Number', 0), @('Start', $planStart), @('Finish', $planFinish), @('Work', (Hours 80)))
        }
    }
    Set-Leaf $task $taskOrder 'Work' (Hours ($sumDone + $sumLeft))
    Set-Leaf $task $taskOrder 'ActualWork' (Hours $sumDone)
    Set-Leaf $task $taskOrder 'RemainingWork' (Hours $sumLeft)
    Set-Leaf $task $taskOrder 'PercentWorkComplete' ([math]::Round(100 * $sumDone / ($sumDone + $sumLeft)))
}

$taskFields = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','ResumeValid','PercentComplete','PercentWorkComplete','ActualDuration','RemainingDuration','StartVariance','FinishVariance','Work','ActualWork','RemainingWork','Cost','ActualCost'
$baselineFields = 'Start','Finish','Duration','Work'
$assignFields = 'ResourceUID','Units','Start','Finish','Work','ActualWork','RemainingWork','PercentWorkComplete','ActualCost'
function Compare-Line($label, $x, $y) {
    $mark = if ($x -eq $y) { '  ' } else { '* ' }
    Say "  $mark$label : $x -> $y"
}
function Get-Baseline0($element) {
    foreach ($b in @($element.ChildNodes)) { if ($b.LocalName -eq 'Baseline' -and (Get-Leaf $b 'Number') -eq '0') { return $b } }
    return $null
}
function Show-Live($t, $label) {
    $f = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','PercentComplete','ActualDuration','RemainingDuration','BaselineStart','BaselineFinish','Work','ActualWork','RemainingWork'
    $line = foreach ($n in $f) { try { "$n=$($t.$n)" } catch { "$n=(unreadable)" } }
    Say "  [$label] $($line -join '; ')"
    foreach ($a in @($t.Assignments)) { Say "      $($a.ResourceName): Work=$($a.Work); ActualWork=$($a.ActualWork); RemainingWork=$($a.RemainingWork); Units=$($a.Units)" }
}

try {
    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    Say "Project version: $($app.Version) build $($app.Build)"

    # ---- Part A ----
    $app.FileNew() | Out-Null
    $p = $app.ActiveProject
    if ($p.Tasks.Count -ne 0) { throw 'The new project is not empty. Nothing was changed.' }
    $p.ProjectStart = [datetime]'2026-04-06T08:00:00'
    $person = $p.Resources.Add('Person'); $person.StandardRate = 1000
    $machine = $p.Resources.Add('Test machine'); $machine.StandardRate = 3000
    Say "Resource types: Person=$($person.Type), Test machine=$($machine.Type) (0 = work, 1 = material, 2 = cost)"
    function New-Task($name, $resources) {
        $t = $p.Tasks.Add($name); $t.Manual = $false; $t.Duration = 4800
        foreach ($r in $resources) { $t.Assignments.Add($t.ID, $r.ID, 1) | Out-Null }
        return $t
    }
    $a1 = New-Task 'A1 start late' @($person)
    $a2 = New-Task 'A2 finish late' @($person)
    $a3 = New-Task 'A3 task-level work, two resources' @($person, $machine)
    $a4 = New-Task 'A4 split twice' @($person)
    $a5 = New-Task 'A5 task-level work, no resource' @()
    $app.CalculateAll() | Out-Null
    $app.BaselineSave($true) | Out-Null
    Say 'Part A: Project alone. The baseline was saved before any edit.'
    Show-Live $a1 'A1 before'
    $a1.ActualStart = [datetime]'2026-04-08T08:00:00'
    Show-Live $a1 'A1 after ActualStart = 04-08'
    Show-Live $a2 'A2 before'
    $a2.ActualStart = [datetime]'2026-04-06T08:00:00'
    $a2.ActualFinish = [datetime]'2026-04-27T17:00:00'
    Show-Live $a2 'A2 after ActualFinish = 04-27'
    Show-Live $a3 'A3 before'
    $a3.Work = 6000
    Show-Live $a3 'A3 after typing Work = 100 h on the task'
    $a3.ActualWork = 1800
    Show-Live $a3 'A3 after typing ActualWork = 30 h on the task'
    $a4.Split([datetime]'2026-04-08T08:00:00', [datetime]'2026-04-10T08:00:00') | Out-Null
    $a4.Split([datetime]'2026-04-14T08:00:00', [datetime]'2026-04-16T08:00:00') | Out-Null
    Show-Live $a4 'A4 after two splits'
    foreach ($s in @($a4.SplitParts)) { Say "      part: $($s.Start) - $($s.Finish)" }
    Show-Live $a5 'A5 before'
    try { $a5.Work = 1200 } catch { Say "  A5: typing Work was refused: $($_.Exception.Message)" }
    Show-Live $a5 'A5 after typing Work = 20 h'
    $partA = Join-Path $dir 'part-a.xml'
    Save-Xml $partA

    # ---- Part B ----
    $late = @{ ActualStart = '2026-04-08T08:00:00'; Stop = '2026-04-14T17:00:00'; Resume = '2026-04-15T08:00:00'; Done = 40; Left = 40; Works = @(, @(40, 40)) }
    $asPlan = @{ Start = $planStart; Finish = $planFinish; Duration = 80 }
    $asNow = @{ Start = '2026-04-08T08:00:00'; Finish = '2026-04-21T17:00:00'; Duration = 80 }
    $doneLate = @{ ActualStart = '2026-04-08T08:00:00'; ActualFinish = '2026-04-29T17:00:00'; Done = 128; Left = 0; Works = @(, @(128, 0)) }
    $doneLateNow = @{ Start = '2026-04-08T08:00:00'; Finish = '2026-04-29T17:00:00'; Duration = 128 }
    $doneEarly = @{ ActualStart = '2026-04-08T08:00:00'; ActualFinish = '2026-04-13T17:00:00'; Done = 32; Left = 0; Works = @(, @(32, 0)); Start = '2026-04-08T08:00:00'; Finish = '2026-04-13T17:00:00'; Duration = 32 }
    $half = @{ ActualStart = $planStart; Stop = '2026-04-10T17:00:00'; Resume = '2026-04-13T08:00:00'; Done = 40; Left = 40; Start = $planStart; Finish = $planFinish; Duration = 80 }
    $full = @{ ActualStart = $planStart; ActualFinish = $planFinish; Done = 80; Left = 0; Start = $planStart; Finish = $planFinish; Duration = 80 }
    $long = @{ ActualStart = $planStart; ActualFinish = '2026-04-27T17:00:00'; Done = 128; Left = 0; Start = $planStart; Finish = '2026-04-27T17:00:00'; Duration = 128 }
    function Join-Sets($name, $sets) { $r = @{ Name = $name }; foreach ($s in $sets) { foreach ($k in $s.Keys) { $r[$k] = $s[$k] } }; return $r }
    $bl = @{ Baseline = $true }
    $blBoth = @{ Baseline = $true; AssignmentBaseline = $true }
    $none = @{ NoAssignment = $true }
    $cases = @(
        (Join-Sets 'B01 in progress, Start and Finish stay at the plan' @($late, $asPlan))
        (Join-Sets 'B02 in progress, Start and Finish follow the actual' @($late, $asNow))
        (Join-Sets 'B03 as B01 + task baseline' @($late, $asPlan, $bl))
        (Join-Sets 'B04 as B02 + task baseline' @($late, $asNow, $bl))
        (Join-Sets 'B05 as B02 + task and assignment baseline' @($late, $asNow, $blBoth))
        (Join-Sets 'B06 finished late, Start and Finish stay at the plan + baseline' @($doneLate, $asPlan, $bl))
        (Join-Sets 'B07 finished late, Start and Finish follow the actual + baseline' @($doneLate, $doneLateNow, $bl))
        (Join-Sets 'B08 finished early + baseline' @($doneEarly, $bl))
        (Join-Sets 'B09 no assignment, in progress + baseline' @($late, $asNow, $bl, $none))
        (Join-Sets 'B10 no assignment, finished late + baseline' @($doneLate, $doneLateNow, $bl, $none))
        (Join-Sets 'B11 no assignment, finished early + baseline' @($doneEarly, $bl, $none))
        (Join-Sets 'B12 person 80 h and machine 20 h, finished' @($full, @{ Works = @(@(80, 0), @(20, 0)) }))
        (Join-Sets 'B13 person 30+50 h and machine 10+5 h, in progress' @($half, @{ Works = @(@(30, 50), @(10, 5)) }))
        (Join-Sets 'B14 person 30+50 h, in progress' @($half, @{ Works = @(, @(30, 50)) }))
        (Join-Sets 'B15 duration 128 h, work 96 h, finished' @($long, @{ Works = @(, @(96, 0)) }))
        (Join-Sets 'B16 no assignment, work 10+10 h on the task only' @($half, $none, @{ TaskWork = @(10, 10); Works = @() }))
        (Join-Sets 'B17 placeholder assignment, work 10+10 h' @($half, @{ Placeholder = $true; Works = @(, @(10, 10)) }))
    )
    $app.FileNew() | Out-Null
    $p = $app.ActiveProject
    if ($p.Tasks.Count -ne 0) { throw 'The new project is not empty. Nothing was changed.' }
    $p.ProjectStart = [datetime]'2026-04-06T08:00:00'
    $person = $p.Resources.Add('Person'); $person.StandardRate = 1000
    $machine = $p.Resources.Add('Test machine'); $machine.StandardRate = 3000
    foreach ($c in $cases) {
        $resources = if ($c.NoAssignment -or $c.Placeholder) { @() } elseif ($c.Works.Count -eq 2) { @($person, $machine) } else { @($person) }
        $t = New-Task $c.Name $resources
        $t.PercentComplete = 25
    }
    $app.CalculateAll() | Out-Null
    $base = Join-Path $dir 'base.xml'
    Save-Xml $base
    $xml = Read-Xml $base
    foreach ($c in $cases) { Edit-Task $xml $c }
    $sent = Join-Path $dir 'sent.xml'
    $xml.Save($sent)
    Say 'Part B: sent.xml is ready.'
    $before = $app.Projects.Count
    # Merge = 0 (do not merge) answers the import wizard beforehand, so nobody has to press Finish.
    Invoke-Named 'FileOpenEx' @($sent, 0, 'MSProject.XML') @('Name', 'Merge', 'FormatID') | Out-Null
    if ($app.Projects.Count -le $before) { throw 'Project did not open sent.xml' }
    foreach ($t in @($app.ActiveProject.Tasks)) { if ($null -ne $t) { Show-Live $t $t.Name } }
    $resaved = Join-Path $dir 'resaved.xml'
    Save-Xml $resaved
    $s = Read-Xml $sent; $r = Read-Xml $resaved
    foreach ($c in $cases) {
        $a = Get-TaskElement $s $c.Name; $b = Get-TaskElement $r $c.Name
        Say "[$($c.Name)]"
        foreach ($f in $taskFields) { Compare-Line $f (Get-Leaf $a $f) (Get-Leaf $b $f) }
        $x = Get-Baseline0 $a; $y = Get-Baseline0 $b
        foreach ($f in $baselineFields) { Compare-Line "Baseline/$f" (Get-Leaf $x $f) (Get-Leaf $y $f) }
        $x = @(Get-AssignmentElements $s (Get-Leaf $a 'UID')); $y = @(Get-AssignmentElements $r (Get-Leaf $b 'UID'))
        for ($i = 0; $i -lt [math]::Max($x.Count, $y.Count); $i++) {
            foreach ($f in $assignFields) { Compare-Line "Assignment$($i + 1)/$f" (Get-Leaf $x[$i] $f) (Get-Leaf $y[$i] $f) }
        }
    }
    Say "OK: run folder $(Split-Path $dir -Leaf)"
} catch {
    $exitCode = 1
    Say "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
}
exit $exitCode
