#Requires -Version 5.1
# MSP trial 19: do the four untested proposals hold?
#   q6  = trial 17 set S1, but tasks that are in progress carry neither Resume nor ResumeValid.
#   q11 = trial 18 set C1, but a complete assignee gets Units = Work / Duration (10 h / 16 h = 0.625).
#   q7  = trial 17 set S1, but a suspended task with a planned resume date ends when the remaining work ends (04-21, not 04-17).
#   cal = trial 13 calendar file (holidays, a half day, no assignees) with RemainingDuration on every task.
#   cal2 = cal plus the older WeekDay form (DayType 0) of each exception day, as Project itself writes it.
#   In cal and cal2, K07 is turned into a task that has not started (K07N).
# The sent files of trials 13, 17 and 18 are edited and opened. Existing projects are not touched.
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
function Edit-Q6($x) {
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'Name') -match '-(G|O|Z)-' -and $null -ne $t['ResumeValid']) { [void]$t.RemoveChild($t['ResumeValid']) }
    }
}
function Edit-Q11($x) {
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'ActualFinish') -eq '(none)') { continue }
        $hours = [Xml.XmlConvert]::ToTimeSpan((Get-Leaf $t 'Duration')).TotalHours
        foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
            if ((Get-Leaf $a 'TaskUID') -eq (Get-Leaf $t 'UID')) {
                $work = [Xml.XmlConvert]::ToTimeSpan((Get-Leaf $a 'Work')).TotalHours
                $a['Units'].InnerText = ($work / $hours).ToString([Globalization.CultureInfo]::InvariantCulture)
            }
        }
    }
}
function Edit-Q7($x) {
    # Remaining 40 h from 2026-04-15 08:00 = five working days, so the finish is 2026-04-21 17:00.
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'Name') -notmatch '-K-') { continue }
        $t['Finish'].InnerText = '2026-04-21T17:00:00'
        foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
            if ((Get-Leaf $a 'TaskUID') -eq (Get-Leaf $t 'UID')) { $a['Finish'].InnerText = '2026-04-21T17:00:00' }
        }
    }
}
function Edit-Cal($x) {
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'Name') -eq 'K07') {
            $t['Name'].InnerText = 'K07N'; $t['PercentComplete'].InnerText = '0'
            foreach ($n in 'Stop', 'Resume', 'ResumeValid', 'ActualStart', 'ActualDuration', 'RemainingDuration') { if ($null -ne $t[$n]) { [void]$t.RemoveChild($t[$n]) } }
        }
        if ($null -ne $t['RemainingDuration']) { continue }
        $left = [Xml.XmlConvert]::ToTimeSpan((Get-Leaf $t 'Duration'))
        if ($null -ne $t['ActualDuration']) { $left = $left - [Xml.XmlConvert]::ToTimeSpan((Get-Leaf $t 'ActualDuration')) }
        $e = $x.CreateElement('RemainingDuration', $t.NamespaceURI)
        $e.InnerText = "PT$([math]::Floor($left.TotalHours))H$($left.Minutes)M0S"
        $after = $null
        foreach ($n in 'PercentComplete', 'ActualStart', 'ActualFinish', 'ActualDuration') { if ($null -ne $t[$n]) { $after = $t[$n] } }
        [void]$t.InsertAfter($e, $after)
    }
}
function Edit-Cal2($x) {
    Edit-Cal $x
    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        if ($null -eq $c['Exceptions']) { continue }
        foreach ($e in @($c['Exceptions'].ChildNodes)) {
            if ($e.LocalName -ne 'Exception') { continue }
            $w = $x.CreateElement('WeekDay', $c.NamespaceURI)
            foreach ($pair in @(@('DayType', '0'), @('DayWorking', (Get-Leaf $e 'DayWorking')))) { $n = $x.CreateElement($pair[0], $c.NamespaceURI); $n.InnerText = $pair[1]; [void]$w.AppendChild($n) }
            foreach ($n in 'TimePeriod', 'WorkingTimes') { if ($null -ne $e[$n]) { [void]$w.AppendChild($e[$n].CloneNode($true)) } }
            [void]$c['WeekDays'].AppendChild($w)
        }
    }
}
$taskFields = 'Start','Finish','Duration','Stop','Resume','ResumeValid','PercentComplete','RemainingDuration','ActualFinish'
$assignFields = 'Units','Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost'
try {
    $app = New-Object -ComObject MSProject.Application
    $alerts = $app.DisplayAlerts; $app.DisplayAlerts = $false
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"
    foreach ($job in @(@('q6', 'trial-17', 'S1-sent.xml'), @('q7', 'trial-17', 'S1-sent.xml'), @('q11', 'trial-18', 'C1-sent.xml'), @('cal', 'trial-13', 'calendar-sent.xml'), @('cal2', 'trial-13', 'calendar-sent.xml'))) {
        $x = Read-Xml (Join-Path (Join-Path $results $job[1]) $job[2])
        switch ($job[0]) { 'q6' { Edit-Q6 $x } 'q7' { Edit-Q7 $x } 'q11' { Edit-Q11 $x } 'cal' { Edit-Cal $x } 'cal2' { Edit-Cal2 $x } }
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
