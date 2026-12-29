#Requires -Version 5.1
# MSP trial 1: create a NEW project, enter progress, export MSPDI, print the progress elements.
# Existing projects are not edited. A previous export is renamed, not deleted.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
$target = [string](Join-Path $OutputDir 'msp-trial-1.xml')
$log = [string](Join-Path $OutputDir 'msp-trial-1.log')
$app = $null
$project = $null
$tasks = $null
$exitCode = 0
Start-Transcript -Path $log -Force | Out-Null
try {
    if (Test-Path -LiteralPath $target) {
        $old = 'msp-trial-1.{0}.xml' -f (Get-Date -Format 'yyyyMMdd-HHmmss')
        Rename-Item -LiteralPath $target -NewName $old
        Write-Host "Previous export renamed to $old"
    }
    $app = New-Object -ComObject MSProject.Application
    $app.Visible = $true
    try { Write-Host "Project version: $($app.Version) build $($app.Build)" } catch { Write-Host 'Project version: unreadable' }
    $app.FileNew() | Out-Null
    $project = $app.ActiveProject
    if ($project.Tasks.Count -ne 0) { throw "The active project '$($project.Name)' is not empty. Nothing was changed." }
    try { Write-Host "New project: $($project.Name); calendar: $($project.Calendar.Name); hours per day: $($project.HoursPerDay)" } catch { Write-Host 'New project: details unreadable' }
    $project.ScheduleFromStart = $true
    $project.ProjectStart = [datetime]'2026-04-06T08:00:00'
    $names = @('A 進行中','B 着手だけ','C 分割','D 完了','E 未着手')
    $tasks = @()
    foreach ($name in $names) {
        $t = $project.Tasks.Add($name)
        $t.Manual = $false
        $t.Duration = 4800 # 10 days of 8 hours, in minutes
        $tasks += $t
    }
    $app.CalculateAll() | Out-Null
    foreach ($t in $tasks) {
        if ([datetime]$t.Start -ne [datetime]'2026-04-06T08:00:00') {
            throw "Unexpected start for $($t.Name): $($t.Start)"
        }
    }
    $tasks[0].PercentComplete = 50
    $tasks[1].ActualStart = [datetime]'2026-04-06T08:00:00'
    $tasks[2].PercentComplete = 50
    # Split right after the 50% point; the rest starts on Apr 20.
    $tasks[2].Split([datetime]'2026-04-13T08:00:00', [datetime]'2026-04-20T08:00:00') | Out-Null
    $tasks[3].PercentComplete = 100
    $app.CalculateAll() | Out-Null

    # The accepted call form depends on how Project is registered, so try each form until the file exists.
    $m = [Type]::Missing
    $invoke = [Reflection.BindingFlags]::InvokeMethod
    $ten = [object[]]@($target, $m, $m, $m, $m, $m, $m, $m, $m, 'MSProject.XML')
    $all = [object[]]($ten + @($m, $m, $m, $m, $m, $m, $m))
    $forms = [ordered]@{
        'named arguments' = { $app.GetType().InvokeMember('FileSaveAs', $invoke, $null, $app, [object[]]@($target, 'MSProject.XML'), $null, $null, [string[]]@('Name', 'FormatID')) }
        '10 arguments' = { $app.GetType().InvokeMember('FileSaveAs', $invoke, $null, $app, $ten) }
        '17 arguments' = { $app.GetType().InvokeMember('FileSaveAs', $invoke, $null, $app, $all) }
    }
    foreach ($form in $forms.Keys) {
        try {
            & $forms[$form] | Out-Null
            Write-Host "FileSaveAs with ${form}: returned"
        } catch {
            $e = $_.Exception
            while ($e.InnerException) { $e = $e.InnerException }
            Write-Host "FileSaveAs with ${form}: $($e.Message)"
        }
        if (Test-Path -LiteralPath $target) { break }
    }
    if (-not (Test-Path -LiteralPath $target)) { throw 'Project did not create the XML file.' }

    $xml = New-Object System.Xml.XmlDocument
    $xml.Load($target)
    $nodes = @($xml.Project.Tasks.Task | Where-Object { $names -contains $_['Name'].InnerText })
    if ($nodes.Count -ne 5) { throw "The export has $($nodes.Count) of the 5 tasks." }
    $fields = 'Start','Finish','Duration','ActualStart','ActualFinish','Stop','Resume','ResumeValid','PercentComplete','PercentWorkComplete','ActualDuration','RemainingDuration'
    foreach ($node in $nodes) {
        Write-Host "[$($node['Name'].InnerText)]"
        foreach ($f in $fields) {
            $e = $node[$f]
            $v = if ($null -eq $e) { '(none)' } else { $e.InnerText }
            Write-Host ("  {0} = {1}" -f $f, $v)
        }
    }
    Write-Host "OK: $(Split-Path $target -Leaf)"
} catch {
    $exitCode = 1
    Write-Host "NG (line $($_.InvocationInfo.ScriptLineNumber)): $($_.Exception.Message)"
    if ($_.Exception.InnerException) { Write-Host "  Cause: $($_.Exception.InnerException.Message)" }
} finally {
    $t = $null
    $tasks = $null
    $project = $null
    $app = $null
    Stop-Transcript | Out-Null
}
exit $exitCode
