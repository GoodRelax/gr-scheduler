#Requires -Version 5.1
# MSP trials 2 and 3: does Project accept the progress that GRS plans to write into MSPDI?
#   base.xml    : written by Project (every task 25% complete)
#   sent.xml    : base.xml edited by this script into the form of tables T-762 to T-764 (NOT written by GRS)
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
    if ($case.Finished) {
        Set-Leaf $task 'ActualFinish' $case.End 'ActualStart'
        Remove-Leaves $task @('Stop')
    } else {
        Set-Leaf $task 'Stop' $case.End 'Work'
    }
    Remove-Leaves $task @('Resume')
    Set-Leaf $task 'ResumeValid' $case.ResumeValid 'Work'
    Set-Leaf $task 'PercentComplete' ([string]$case.Percent) 'FixedCostAccrual'
    Set-Leaf $task 'ActualDuration' "PT$($case.Hours)H0M0S" 'ActualStart'
    Remove-Leaves $task (@('RemainingDuration','PercentWorkComplete','PhysicalPercentComplete') + $work + $cost)
    $uid = Get-Leaf $task 'UID'
    foreach ($a in @($xml.DocumentElement['Assignments'].ChildNodes)) {
        if ($a.LocalName -ne 'Assignment' -or (Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        Remove-Leaves $a (@('PercentWorkComplete','ActualStart','ActualFinish','Stop','Resume') + $work + $cost)
        foreach ($d in @($a.ChildNodes)) {
            if ($d.LocalName -eq 'TimephasedData' -and @('1','2','3') -contains (Get-Leaf $d 'Type')) {
                $a.RemoveChild($d) | Out-Null
            }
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
    $forms = @(
        @{ Label = '進行中50';  Finished = $false; End = '2026-04-10T17:00:00'; Percent = 50;  Hours = 40;  ResumeValid = '1' }
        @{ Label = '完了60';    Finished = $true;  End = '2026-04-13T17:00:00'; Percent = 60;  Hours = 48;  ResumeValid = '1' }
        @{ Label = '完了160';   Finished = $true;  End = '2026-04-27T17:00:00'; Percent = 160; Hours = 128; ResumeValid = '1' }
        @{ Label = '進行中160'; Finished = $false; End = '2026-04-27T17:00:00'; Percent = 160; Hours = 128; ResumeValid = '1' }
        @{ Label = '完了100';   Finished = $true;  End = '2026-04-17T17:00:00'; Percent = 100; Hours = 80;  ResumeValid = '1' }
        @{ Label = '再開日未定50'; Finished = $false; End = '2026-04-10T17:00:00'; Percent = 50; Hours = 40; ResumeValid = '0' }
    )
    $cases = @()
    foreach ($group in '担当なし','担当あり') {
        foreach ($f in $forms) { $c = $f.Clone(); $c.Name = "$group $($f.Label)"; $cases += $c }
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
    try {
        Test-Open $sent (Join-Path $dir 'resaved.xml') $names
        Write-Host "OK: run folder $(Split-Path $dir -Leaf)"
    } catch {
        Write-Host "The file with all cases failed (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
        Write-Host 'Trying one case per file.'
        $i = 0
        foreach ($c in $cases) {
            $i++
            try {
                $xml = Read-Xml $base
                Edit-Task $xml $c
                $sent = Join-Path $dir "sent-$i.xml"
                $xml.Save($sent)
                Test-Open $sent (Join-Path $dir "resaved-$i.xml") @($c.Name)
            } catch {
                Write-Host "[$($c.Name)] FAILED (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
            }
        }
        Write-Host "DONE, one case per file: $dir"
    }
} catch {
    $exitCode = 1
    Write-Host "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
} finally {
    Stop-Transcript | Out-Null
}
exit $exitCode
