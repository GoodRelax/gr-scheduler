#Requires -Version 5.1
# MSP trial 22: which value makes Project lengthen a started task that crosses a holiday?
#   Trial 20 showed that a file made by Project keeps its dates. The holiday file of trial 19 (cal) and the
#   file made by Project differ in the values below. Each job changes one of them in the trial 19 file.
# If Project was not running, this script starts it and quits it without saving. Nobody has to press a button (Merge = 0).
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
$results = Join-Path (Split-Path $PSScriptRoot -Parent) 'results'
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
if (@(Get-ChildItem -LiteralPath $OutputDir).Count -gt 0) { throw 'OutputDir must be empty.' }
$log = Join-Path $OutputDir 'run.txt'
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
# A person may be using Project. Then this script does nothing at all.
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
$app = $null; $exitCode = 0
function Say($text) { Write-Host $text; Add-Content -LiteralPath $log -Value $text -Encoding UTF8 }
function Invoke-Named($name, $values, $argNames) {
    $app.GetType().InvokeMember($name, [Reflection.BindingFlags]::InvokeMethod, $null, $app, [object[]]$values, $null, $null, [string[]]$argNames)
}
function Read-Xml($path) { $x = New-Object System.Xml.XmlDocument; $x.PreserveWhitespace = $true; $x.Load($path); return ,$x }
function Get-Leaf($e, $name) { $c = $e[$name]; if ($null -eq $c) { '(none)' } else { $c.InnerText } }
function Get-Rows($x, $list, $row) { foreach ($e in @($x.DocumentElement[$list].ChildNodes)) { if ($e.LocalName -eq $row) { $e } } }
function Set-Project($x, $name, $value) { $x.DocumentElement[$name].InnerText = $value }
function Set-Tasks($x, $name, $value) { foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) { if ($null -ne $t[$name]) { $t[$name].InnerText = $value } } }
function Remove-Constraint($x) {
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) { foreach ($n in 'ConstraintType', 'ConstraintDate') { if ($null -ne $t[$n]) { [void]$t.RemoveChild($t[$n]) } } }
}
function Copy-Calendars($x) {
    $native = Read-Xml (Join-Path (Join-Path $results 'trial-20') 'native.xml')
    $new = $x.ImportNode($native.DocumentElement['Calendars'], $true)
    [void]$x.DocumentElement.ReplaceChild($new, $x.DocumentElement['Calendars'])
}
$taskFields = 'Start','Finish','Duration','Stop','Resume','ResumeValid','PercentComplete','RemainingDuration','ActualFinish'
$assignFields = 'Units','Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost'
try {
    $app = New-Object -ComObject MSProject.Application
    $alerts = $app.DisplayAlerts; $app.DisplayAlerts = $false
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"
    $jobs = @('control', 'saveversion', 'constraint4', 'noconstraint', 'startdate', 'format53', 'calendars', 'all', 'cal-name-ja', 'cal-name-en', 'cal-base0', 'cal-exceptions', 'native-renamed', 'task-calendar')
    foreach ($name in $jobs) {
        $job = @($name); $x = Read-Xml (Join-Path (Join-Path $results 'trial-19') 'cal-sent.xml')
        if ($name -in 'saveversion', 'all') { Set-Project $x 'SaveVersion' '14' }
        if ($name -in 'constraint4', 'all') { Set-Tasks $x 'ConstraintType' '4' }
        if ($name -eq 'noconstraint') { Remove-Constraint $x }
        if ($name -in 'startdate', 'all') { Set-Project $x 'StartDate' '2026-04-06T08:00:00' }
        if ($name -in 'format53', 'all') { Set-Tasks $x 'DurationFormat' '53' }
        if ($name -in 'calendars', 'all') { Copy-Calendars $x }
        $cal = $x.DocumentElement['Calendars']['Calendar']
        # The Japanese Project calls its standard calendar by a two-letter name; it is spelled here with code points.
        if ($name -eq 'cal-name-ja') { $cal['Name'].InnerText = [string][char]0x6A19 + [char]0x6E96 }
        if ($name -eq 'cal-name-en') { $cal['Name'].InnerText = 'Standard' }
        if ($name -eq 'cal-base0') { $cal['BaseCalendarUID'].InnerText = '0' }
        if ($name -eq 'cal-exceptions') {
            $native = Read-Xml (Join-Path (Join-Path $results 'trial-20') 'native.xml')
            [void]$cal.ReplaceChild($x.ImportNode($native.DocumentElement['Calendars']['Calendar']['Exceptions'], $true), $cal['Exceptions'])
        }
        if ($name -eq 'native-renamed') { Copy-Calendars $x; $x.DocumentElement['Calendars']['Calendar']['Name'].InnerText = 'GRS' }
        if ($name -eq 'task-calendar') {
            # The calendar keeps the name GRS, and every task names the calendar itself.
            foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
                $e = $x.CreateElement('CalendarUID', $t.NamespaceURI); $e.InnerText = '1'
                [void]$t.InsertAfter($e, $t['ConstraintType'])
            }
        }
        Say "JOB $name"
        $sent = Join-Path $OutputDir "$($job[0])-sent.xml"; $saved = Join-Path $OutputDir "$($job[0])-saved.xml"
        $x.Save($sent)
        $before = $app.Projects.Count
        if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
        Invoke-Named 'FileOpenEx' @([IO.Path]::GetFullPath($sent), '0', 'MSProject.XML') @('Name', 'Merge', 'FormatID') | Out-Null
        # Project names an opened XML after the file, without folder and extension.
        if ($app.Projects.Count -le $before -or $app.ActiveProject.FullName -ne "$($job[0])-sent") { throw 'The opened project is not ours.' }
        Invoke-Named 'FileSaveAs' @([IO.Path]::GetFullPath($saved), 'MSProject.XML') @('Name', 'FormatID') | Out-Null
        if ($app.ActiveProject.FullName -notmatch "^$($job[0])-(sent|saved)$") { throw 'The active project is not ours.' }
        $app.FileCloseEx(0) | Out-Null
        $y = Read-Xml $saved
        foreach ($n in 'Author', 'LastAuthor', 'Manager', 'Company') { if ($null -ne $y.DocumentElement[$n]) { $y.DocumentElement[$n].InnerText = '' } }
        $y.Save($saved)
        $after = @{}; foreach ($t in @(Get-Rows $y 'Tasks' 'Task')) { $after[(Get-Leaf $t 'UID')] = $t }
        foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
            $u = Get-Leaf $t 'UID'; Say "[$(Get-Leaf $t 'Name')]"
            foreach ($f in $taskFields) { $p = Get-Leaf $t $f; $q = Get-Leaf $after[$u] $f; Say "  $(if ($p -eq $q) { ' ' } else { '*' }) $f : $p -> $q" }
            $old = @(Get-Rows $x 'Assignments' 'Assignment' | Where-Object { (Get-Leaf $_ 'TaskUID') -eq $u })
            $new = @(Get-Rows $y 'Assignments' 'Assignment' | Where-Object { (Get-Leaf $_ 'TaskUID') -eq $u })
            for ($i = 0; $i -lt $old.Count; $i++) { foreach ($f in $assignFields) { $p = Get-Leaf $old[$i] $f; $q = Get-Leaf $new[$i] $f; Say "  $(if ($p -eq $q) { ' ' } else { '*' }) Assignment$($i + 1)/$f : $p -> $q" } }
        }
    }
    Say 'OK'
} catch { $exitCode = 1; Say "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.GetBaseException().GetType().Name)" }
finally {
    if ($null -ne $app) { try { $app.DisplayAlerts = $alerts } catch {}; if (-not $running) { try { if ($app.Projects.Count -eq 0) { $app.Quit(0) | Out-Null } } catch { Say 'NG: Project did not quit' } } }
}
exit $exitCode
