#Requires -Version 5.1
# MSP trial 10: approved plan (baseline), plan changed on site (interim plan), forecast and actual
#   Part A: baseline -> move the plan -> save an interim plan into Start1 / Finish1 -> start -> look at the XML
#   Part B: one assignee starts later than the task
#   Part C: a started file without an interim plan; this script adds Start1 / Finish1 to the XML, Project opens it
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
function Show-Live($t, $label) {
    Say "  [$label] Start..Finish=$(D $t.Start)..$(D $t.Finish); Baseline=$(D $t.BaselineStart)..$(D $t.BaselineFinish); Start1..Finish1=$(D $t.Start1)..$(D $t.Finish1); Actual=$(D $t.ActualStart)..$(D $t.ActualFinish); Percent=$($t.PercentComplete); FinishVariance=$(Format-Hours $t.FinishVariance)"
}
function Show-Xml($path, $name) {
    $x = Read-Xml $path
    Say "  XML $(Split-Path $path -Leaf) [$name]"
    $defs = $x.DocumentElement['ExtendedAttributes']
    if ($null -ne $defs) { foreach ($e in @($defs.ChildNodes)) { if ($e.LocalName -eq 'ExtendedAttribute') { Say "      definition: FieldID=$(Get-Leaf $e 'FieldID'); FieldName=$(Get-Leaf $e 'FieldName'); Alias=$(Get-Leaf $e 'Alias')" } } }
    $t = Get-TaskElement $x $name
    Say "      Task: Start=$(Get-Leaf $t 'Start'); Finish=$(Get-Leaf $t 'Finish'); ActualStart=$(Get-Leaf $t 'ActualStart'); PercentComplete=$(Get-Leaf $t 'PercentComplete')"
    foreach ($e in @($t.ChildNodes)) {
        if ($e.LocalName -eq 'Baseline') { Say "      Baseline: Number=$(Get-Leaf $e 'Number'); Interim=$(Get-Leaf $e 'Interim'); Start=$(Get-Leaf $e 'Start'); Finish=$(Get-Leaf $e 'Finish')" }
        if ($e.LocalName -eq 'ExtendedAttribute') { Say "      ExtendedAttribute: FieldID=$(Get-Leaf $e 'FieldID'); Value=$(Get-Leaf $e 'Value')" }
    }
    foreach ($a in @(Get-AssignmentElements $x (Get-Leaf $t 'UID'))) { Say "      Assignment: ResourceUID=$(Get-Leaf $a 'ResourceUID'); Start=$(Get-Leaf $a 'Start'); Finish=$(Get-Leaf $a 'Finish')" }
}
function New-Work($name, $people) {
    $t = $p.Tasks.Add($name); $t.Manual = $false; $t.Type = 0; $t.EffortDriven = $false; $t.Duration = 4800
    foreach ($r in $people) { $t.Assignments.Add($t.ID, $r.ID, 1) | Out-Null }
    return $t
}
function Add-Node($parent, $name, $pairs, $before) {
    $doc = $parent.OwnerDocument; $n = $doc.CreateElement($name, $parent.NamespaceURI)
    foreach ($q in $pairs) { $c = $doc.CreateElement($q[0], $parent.NamespaceURI); $c.InnerText = [string]$q[1]; $n.AppendChild($c) | Out-Null }
    if ($null -eq $before) { $parent.AppendChild($n) | Out-Null } else { $parent.InsertBefore($n, $before) | Out-Null }
}

try {
    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    # ---- Part A and B ----
    $p = New-Plan
    $first = $p.Resources.Add('P1'); $second = $p.Resources.Add('P2')
    $x1 = New-Work 'X' @($first)
    $y = New-Work 'Y' @($first, $second)
    $app.CalculateAll() | Out-Null
    $app.BaselineSave($true, 0, 0) | Out-Null
    Show-Live $x1 'X approved: baseline saved'
    $x1.Start = [datetime]'2026-04-13T08:00:00'
    $app.CalculateAll() | Out-Null
    Show-Live $x1 'X plan moved one week, not started'
    $app.BaselineSave($true, 0, 1) | Out-Null
    Show-Live $x1 'X interim plan saved into Start1 / Finish1'
    $x1.ActualStart = [datetime]'2026-04-15T08:00:00'
    $x1.PercentComplete = 50
    Show-Live $x1 'X started on 04-15, 50 %'
    foreach ($a in @($y.Assignments)) { if ($a.ResourceName -eq 'P2') { $a.Start = [datetime]'2026-04-15T08:00:00' } }
    $app.CalculateAll() | Out-Null
    Show-Live $y 'Y: P2 joins on 04-15'
    foreach ($a in @($y.Assignments)) { Say "      $($a.ResourceName): $(D $a.Start)..$(D $a.Finish); Work=$(Format-Hours $a.Work)" }
    $partA = Join-Path $dir 'interim.xml'
    Save-Xml $partA
    Show-Xml $partA 'X'
    Show-Xml $partA 'Y'

    # ---- Part C ----
    $p = New-Plan
    $first = $p.Resources.Add('P1')
    $z = New-Work 'Z' @($first)
    $app.CalculateAll() | Out-Null
    $app.BaselineSave($true, 0, 0) | Out-Null
    $z.ActualStart = [datetime]'2026-04-15T08:00:00'
    $z.PercentComplete = 50
    $plain = Join-Path $dir 'no-interim.xml'
    Save-Xml $plain
    Show-Xml $plain 'Z'
    $x = Read-Xml $plain
    $root = $x.DocumentElement
    $defs = $root['ExtendedAttributes']
    if ($null -eq $defs) { throw 'The file has no ExtendedAttributes element' }
    Add-Node $defs 'ExtendedAttribute' @(@('FieldID', 188743732), @('FieldName', 'Start1')) $null
    Add-Node $defs 'ExtendedAttribute' @(@('FieldID', 188743733), @('FieldName', 'Finish1')) $null
    $t = Get-TaskElement $x 'Z'
    $before = $t['Baseline']
    Add-Node $t 'ExtendedAttribute' @(@('FieldID', 188743732), @('Value', '2026-04-13T08:00:00')) $before
    Add-Node $t 'ExtendedAttribute' @(@('FieldID', 188743733), @('Value', '2026-04-24T17:00:00')) $before
    $sent = Join-Path $dir 'added-interim.xml'; $x.Save($sent)
    $q = Open-Xml $sent
    $z = Find-Task $q 'Z'
    Show-Live $z 'Z after Project opened the edited XML'
    $resaved = Join-Path $dir 'added-interim-resaved.xml'
    Save-Xml $resaved
    Show-Xml $resaved 'Z'
    $app.BaselineSave($true, 2, 0) | Out-Null
    Show-Live $z 'Z after the person copies Start1 / Finish1 into the baseline'
    Say "OK: run folder $(Split-Path $dir -Leaf)"
} catch {
    $exitCode = 1
    Say "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().Message)"
} finally {
    if ($null -ne $app -and -not $running) { try { $app.Quit(0) | Out-Null } catch { Say 'NG: Project did not quit' } }
}
exit $exitCode
