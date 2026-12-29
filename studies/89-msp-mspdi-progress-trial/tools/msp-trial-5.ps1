#Requires -Version 5.1
# MSP trial 5: how to write early, late and overrunning tasks so that Project keeps their dates.
#   base.xml    : written by Project (every task 25% complete)
#   sent.xml    : base.xml edited by this script, one combination of elements per task (NOT written by GRS)
#   resaved.xml : sent.xml opened by Project and saved again
# Each run uses its own folder. Existing projects are not edited.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $OutputDir (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$exitCode = 0
$app = $null
Start-Transcript -Path (Join-Path $dir 'run.log') | Out-Null

function Invoke-Named($name, $values, $argNames) {
    # Join-Path returns a wrapped string that Project rejects, so pass plain strings.
    $plain = New-Object 'object[]' $values.Count
    for ($i = 0; $i -lt $values.Count; $i++) { $plain[$i] = [string]$values[$i] }
    $app.GetType().InvokeMember($name, [Reflection.BindingFlags]::InvokeMethod, $null, $app,
        $plain, $null, $null, [string[]]$argNames)
}
function Save-Xml($path) {
    Invoke-Named 'FileSaveAs' @($path, 'MSProject.XML') @('Name', 'FormatID') | Out-Null
    if (-not (Test-Path -LiteralPath $path)) { throw "Project did not create $path" }
}
function Read-Xml($path) {
    $x = New-Object System.Xml.XmlDocument
    $x.PreserveWhitespace = $true
    $x.Load($path)
    return ,$x
}
function Get-Leaf($element, $name) {
    $e = $element[$name]
    if ($null -eq $e) { return '(none)' }
    return $e.InnerText
}
function Set-Leaf($element, $name, $value, $after) {
    $e = $element[$name]
    if ($null -eq $e) {
        $e = $element.OwnerDocument.CreateElement($name, $element.NamespaceURI)
        $element.InsertAfter($e, $element[$after]) | Out-Null
    }
    $e.InnerText = $value
}
function Remove-Leaves($element, $names) {
    foreach ($n in $names) {
        $e = $element[$n]
        if ($null -ne $e) { $element.RemoveChild($e) | Out-Null }
    }
}
function Get-TaskElement($xml, $name) {
    foreach ($e in @($xml.DocumentElement['Tasks'].ChildNodes)) {
        if ($e.LocalName -eq 'Task' -and (Get-Leaf $e 'Name') -eq $name) { return $e }
    }
    throw "Task '$name' is not in the XML."
}

$work = 'ActualWork','RemainingWork','ActualOvertimeWork','RemainingOvertimeWork'
$cost = 'ActualCost','RemainingCost','ActualOvertimeCost','RemainingOvertimeCost'
function Edit-Task($xml, $case) {
    $task = Get-TaskElement $xml $case.Name
    $uid = Get-Leaf $task 'UID'
    $hasResource = $case.Name.StartsWith('担当あり')
    if ($case.Finished) {
        Set-Leaf $task 'ActualFinish' $case.End 'ActualStart'
        Remove-Leaves $task @('Stop')
    } else {
        Set-Leaf $task 'Stop' $case.End 'Work'
    }
    Remove-Leaves $task @('Resume')
    $valid = if ($case.ResumeValid) { $case.ResumeValid } else { '1' }
    Set-Leaf $task 'ResumeValid' $valid 'Work'
    Set-Leaf $task 'PercentComplete' ([string]$case.Percent) 'FixedCostAccrual'
    Set-Leaf $task 'ActualDuration' "PT$($case.Hours)H0M0S" 'ActualStart'
    Remove-Leaves $task (@('PhysicalPercentComplete') + $cost)
    if ($null -ne $case.Left) { Set-Leaf $task 'RemainingDuration' "PT$($case.Left)H0M0S" 'ActualDuration' }
    else { Remove-Leaves $task @('RemainingDuration') }
    if ($case.Duration) {
        Set-Leaf $task 'Duration' "PT$($case.Duration)H0M0S" 'Finish'
        Set-Leaf $task 'Finish' $case.Finish 'Start'
    }
    $workPercent = [string][math]::Round(100 * $case.Done / ($case.Done + $case.ToDo))
    if ($case.TaskWork -and $hasResource) {
        Set-Leaf $task 'PercentWorkComplete' $workPercent 'PercentComplete'
        Set-Leaf $task 'ActualWork' "PT$($case.Done)H0M0S" 'ActualDuration'
        Set-Leaf $task 'RemainingWork' "PT$($case.ToDo)H0M0S" 'ActualWork'
        Remove-Leaves $task @('ActualOvertimeWork','RemainingOvertimeWork')
    } else {
        Remove-Leaves $task (@('PercentWorkComplete') + $work)
    }
    if ($case.Strip11) {
        foreach ($d in @($task.ChildNodes)) {
            if ($d.LocalName -eq 'TimephasedData' -and (Get-Leaf $d 'Type') -eq '11') { $task.RemoveChild($d) | Out-Null }
        }
    }
    if ($case.Assign -eq 'keep') { return }
    foreach ($a in @($xml.DocumentElement['Assignments'].ChildNodes)) {
        if ($a.LocalName -ne 'Assignment' -or (Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        if ($case.Assign -eq 'delete') { $a.ParentNode.RemoveChild($a) | Out-Null; continue }
        foreach ($d in @($a.ChildNodes)) {
            if ($d.LocalName -eq 'TimephasedData' -and @('1','2','3') -contains (Get-Leaf $d 'Type')) {
                $a.RemoveChild($d) | Out-Null
            }
        }
        Remove-Leaves $a @('Resume')
        if ($case.AssignFinish) { Set-Leaf $a 'Finish' $case.AssignFinish 'Delay' }
        if ($case.AssignWork) {
            Set-Leaf $a 'Work' "PT$($case.AssignWork)H0M0S" 'VAC'
            Set-Leaf $a 'RegularWork' "PT$($case.AssignWork)H0M0S" 'OvertimeWork'
        }
        if (@('dates','both') -contains $case.Assign) {
            if ($case.Finished) {
                Set-Leaf $a 'ActualFinish' $case.End 'ActualCost'
                Remove-Leaves $a @('Stop')
            } else {
                Set-Leaf $a 'Stop' $case.End 'Start'
            }
        } else {
            Remove-Leaves $a @('ActualStart','ActualFinish','Stop')
        }
        if (@('work','both') -contains $case.Assign) {
            Set-Leaf $a 'PercentWorkComplete' $workPercent 'ResourceUID'
            Set-Leaf $a 'ActualWork' "PT$($case.Done)H0M0S" 'ActualStart'
            Set-Leaf $a 'RemainingWork' "PT$($case.ToDo)H0M0S" 'RegularWork'
            Remove-Leaves $a (@('ActualOvertimeWork','RemainingOvertimeWork') + $cost)
        } else {
            Remove-Leaves $a (@('PercentWorkComplete') + $work + $cost)
        }
    }
}

$fields = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','ResumeValid','PercentComplete','PercentWorkComplete','ActualDuration','RemainingDuration','Work','ActualWork','RemainingWork','Cost','ActualCost'
$live = 'Finish','Duration','ActualFinish','PercentComplete','PercentWorkComplete','ActualDuration','RemainingDuration','ActualWork','ActualCost'
function Test-Open($sent, $resaved, $names) {
    $before = $app.Projects.Count
    # Merge = 0 (do not merge) answers the import wizard beforehand, so nobody has to press Finish.
    Invoke-Named 'FileOpenEx' @($sent, 0, 'MSProject.XML') @('Name', 'Merge', 'FormatID') | Out-Null
    if ($app.Projects.Count -le $before) { throw "Project did not open $sent" }
    $opened = $app.ActiveProject
    Write-Host "Opened as: $($opened.Name)"
    foreach ($t in $opened.Tasks) {
        if ($null -eq $t -or $names -notcontains $t.Name) { continue }
        $line = foreach ($f in $live) { try { "$f=$($t.$f)" } catch { "$f=(unreadable)" } }
        Write-Host "  SCREEN [$($t.Name)] $($line -join '; ')"
    }
    Save-Xml $resaved
    $s = Read-Xml $sent
    $r = Read-Xml $resaved
    foreach ($n in $names) {
        $a = Get-TaskElement $s $n
        $b = Get-TaskElement $r $n
        Write-Host "[$n]"
        foreach ($f in $fields) {
            $x = Get-Leaf $a $f
            $y = Get-Leaf $b $f
            $mark = if ($x -eq $y) { '  ' } else { '* ' }
            Write-Host "  $mark$f : $x -> $y"
        }
    }
}

try {
    $start = @{ End = '2026-04-06T08:00:00'; Percent = 0; Hours = 0; Done = 0; ToDo = 80; Assign = 'none' }
    $half = @{ End = '2026-04-10T17:00:00'; Percent = 50; Hours = 40; Done = 40; ToDo = 40; Assign = 'none' }
    $full = @{ Finished = $true; End = '2026-04-17T17:00:00'; Percent = 100; Hours = 80; Done = 80; ToDo = 0; Assign = 'none' }
    $early = @{ Finished = $true; End = '2026-04-13T17:00:00'; Percent = 60; Hours = 48; Done = 80; ToDo = 0; Assign = 'none' }
    $late = @{ Finished = $true; End = '2026-04-27T17:00:00'; Percent = 160; Hours = 128; Done = 80; ToDo = 0; Assign = 'none' }
    $over = @{ End = '2026-04-27T17:00:00'; Percent = 160; Hours = 128; Done = 80; ToDo = 0; Assign = 'none' }
    $end = '2026-04-27T17:00:00'
    function With($set, $changes) { $c = $set.Clone(); foreach ($k in $changes.Keys) { $c[$k] = $changes[$k] }; return $c }
    $forms = @(
        (With $start @{ Label = 'D01 割当なし 着手だけ'; Assign = 'delete'; Only = '担当なし' })
        (With $half @{ Label = 'D02 割当なし 再開日未定50'; Assign = 'delete'; ResumeValid = '0'; Only = '担当なし' })
        (With $full @{ Label = 'D03 割当なし 完了100'; Assign = 'delete'; Only = '担当なし' })
        (With $early @{ Label = 'D04 割当なし 完了60'; Assign = 'delete'; Only = '担当なし' })
        (With $late @{ Label = 'D05 割当なし 完了160'; Assign = 'delete'; Only = '担当なし' })
        (With $late @{ Label = 'D06 割当なし 完了160+期間も実績'; Assign = 'delete'; Duration = 128; Finish = $end; Only = '担当なし' })
        (With $over @{ Label = 'D07 割当なし 進行中160'; Assign = 'delete'; Only = '担当なし' })
        (With $over @{ Label = 'D08 割当なし 進行中160+残存8時間'; Assign = 'delete'; Left = 8; Only = '担当なし' })
        (With $start @{ Label = 'S01 着手だけ 日付作業'; Assign = 'both' })
        (With $half @{ Label = 'S02 再開日未定50 日付作業'; Assign = 'both'; ResumeValid = '0' })
        (With $full @{ Label = 'S03 完了100 日付作業'; Assign = 'both' })
        (With $early @{ Label = 'E11 完了60 日付作業 残存期間なし'; Assign = 'both' })
        (With $early @{ Label = 'E12 完了60 日付だけ'; Assign = 'dates' })
        (With $late @{ Label = 'L11 完了160 日付作業80'; Assign = 'both' })
        (With $late @{ Label = 'L12 完了160 日付だけ'; Assign = 'dates' })
        (With $late @{ Label = 'L13 完了160 日付作業80+割当終了'; Assign = 'both'; AssignFinish = $end })
        (With $late @{ Label = 'L14 完了160 日付作業80+割当終了+期間'; Assign = 'both'; AssignFinish = $end; Duration = 128; Finish = $end })
        (With $late @{ Label = 'L15 完了160 実績作業128'; Assign = 'both'; Done = 128 })
        (With $late @{ Label = 'L16 完了160 作業も128'; Assign = 'both'; Done = 128; AssignWork = 128 })
        (With $late @{ Label = 'L17 完了160 作業も128+割当終了+期間'; Assign = 'both'; Done = 128; AssignWork = 128; AssignFinish = $end; Duration = 128; Finish = $end })
        (With $over @{ Label = 'O11 進行中160 日付作業80'; Assign = 'both' })
        (With $over @{ Label = 'O12 進行中160 残存8時間 作業75と5'; Assign = 'both'; Left = 8; Done = 75; ToDo = 5 })
        (With $over @{ Label = 'O13 進行中160 作業128と8'; Assign = 'both'; Left = 8; Done = 128; ToDo = 8; AssignWork = 136 })
    )
    $cases = @()
    foreach ($group in '担当なし','担当あり') {
        foreach ($f in $forms) { if ($f.Only -and $f.Only -ne $group) { continue }; $c = $f.Clone(); $c.Name = "$group $($f.Label)"; $cases += $c }
    }
    $controls = '担当なし 変更なし25','担当あり 変更なし25'
    $names = @($controls) + @($cases | ForEach-Object { $_.Name })

    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    Write-Host "Project version: $($app.Version) build $($app.Build)"
    $app.FileNew() | Out-Null
    $project = $app.ActiveProject
    if ($project.Tasks.Count -ne 0) { throw "The active project '$($project.Name)' is not empty. Nothing was changed." }
    $project.ProjectStart = [datetime]'2026-04-06T08:00:00'
    $resource = $project.Resources.Add('担当')
    $resource.StandardRate = 1000
    foreach ($n in $names) {
        $t = $project.Tasks.Add($n)
        $t.Manual = $false
        $t.Duration = 4800
        if ($n.StartsWith('担当あり')) { $t.Assignments.Add($t.ID, $resource.ID, 1) | Out-Null }
        $t.PercentComplete = 25
    }
    $app.CalculateAll() | Out-Null
    $base = Join-Path $dir 'base.xml'
    Save-Xml $base
    Write-Host 'Base saved.'

    $xml = Read-Xml $base
    foreach ($c in $cases) { Edit-Task $xml $c }
    $sent = Join-Path $dir 'sent.xml'
    $xml.Save($sent)
    Test-Open $sent (Join-Path $dir 'resaved.xml') $names
    Write-Host "OK: run folder $(Split-Path $dir -Leaf)"
} catch {
    $exitCode = 1
    Write-Host "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
} finally {
    Stop-Transcript | Out-Null
}
exit $exitCode
