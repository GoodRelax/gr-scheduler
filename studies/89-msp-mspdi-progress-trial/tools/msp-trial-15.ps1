#Requires -Version 5.1
# Trial 15. Native MSP shapes and the chapter 5 reader.
# No generated task XML is imported to manufacture a native shape.
# An unsupported setter is reported as unavailable, never as a success.
# In particular, do not invoke the interactive recurring-task dialog.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

function New-ShapeCase($Code, $Row) {
    return @{
        Code = $Code; Row = "5/native/$Row"; Kind = 'info'
        Shape = 'pending'; Expected = @{}; Task = @{}
        People = @(); Assign = @(); Resources = @(); Options = @{}
        Post = $false
    }
}

$shapes = @(
    (New-ShapeCase 'M01' 'manualDates')
    (New-ShapeCase 'M02' 'manualNoDates')
    (New-ShapeCase 'M03' 'manualText')
    (New-ShapeCase 'M04' 'oneActualAssignee')
    (New-ShapeCase 'M05' 'inactive')
    (New-ShapeCase 'M06' 'split')
    (New-ShapeCase 'M07' 'recurring')
    (New-ShapeCase 'M08' 'nullRow')
    (New-ShapeCase 'M09' 'estimated')
    (New-ShapeCase 'M10' 'elapsed')
    (New-ShapeCase 'M11' 'nonzeroMilestone')
    (New-ShapeCase 'M12' 'percentOnly')
    (New-ShapeCase 'M13' 'percent100')
    (New-ShapeCase 'M14' 'summaryProgress')
    (New-ShapeCase 'M15' 'summaryChildComplete')
    (New-ShapeCase 'M16' 'summaryChildProgress')
    (New-ShapeCase 'M17' 'external')
    (New-ShapeCase 'M18' 'manualStartOnly')
    (New-ShapeCase 'M19' 'manualFinishOnly')
    (New-ShapeCase 'M20' 'afterNullRow')
    (New-ShapeCase 'M21' 'projectSummary')
)
Add-TrialGroup 'native' $shapes (New-TrialCalendar) $true

function Add-NativeTask($Project, $Code, $Manual = $false) {
    Assert-ActiveProject $Project
    $task = $Project.Tasks.Add($Code)
    $task.Manual = $Manual
    if (-not $Manual) { $task.Duration = 2400 }
    return $task
}

function Set-NativeShapes($Project, $Group) {
    Assert-ActiveProject $Project
    $Project.ProjectStart = Convert-TrialDate 6
    $byCode = @{}
    foreach ($c in @($Group.Cases)) { $byCode[$c.Code] = $c }
    $created = @{}
    foreach ($c in @($Group.Cases)) {
        $code = $c.Code
        if ($code -in @('M08','M21')) { continue }
        Assert-ActiveProject $Project
        try {
            $manual = $code -in @('M01','M02','M03','M18','M19')
            $t = Add-NativeTask $Project $code $manual
            $created[$code] = $t
            $c.UID = $t.UniqueID
            switch ($code) {
                'M01' {
                    $t.Start = Convert-TrialDate 8
                    $t.Finish = Convert-TrialDate 15 $true
                }
                'M02' {
                    # Leave the freshly created manual date fields untouched.
                }
                'M03' {
                    # Manual task text is intentionally not a date or duration.
                    $t.StartText = 'After approval'
                    $t.FinishText = 'To be agreed'
                    $t.DurationText = 'Unknown'
                }
                'M04' {
                    $t.Type = 1
                    $t.EffortDriven = $false
                    $first = $Project.Resources.Add('Worker A')
                    $second = $Project.Resources.Add('Worker B')
                    $a = $t.Assignments.Add($t.ID, $first.ID, 1)
                    $b = $t.Assignments.Add($t.ID, $second.ID, 1)
                    $a.ActualWork = 480
                    $x = Get-LiveNumber $a 'ActualWork'
                    $y = Get-LiveNumber $b 'ActualWork'
                    Write-TrialLog "M04 live firstActual=$(Get-RecordText $x) secondActual=$(Get-RecordText $y)"
                }
                'M05' {
                    $t.Active = $false
                    if ([bool]$t.Active) { throw 'Active flag did not change.' }
                }
                'M06' {
                    $t.Duration = 4800
                    $t.PercentComplete = 20
                    $t.Split((Convert-TrialDate 9), (Convert-TrialDate 13)) | Out-Null
                    $t.Split((Convert-TrialDate 16), (Convert-TrialDate 20)) | Out-Null
                    try { Write-TrialLog "M06 live splitParts=$($t.SplitParts.Count)" } catch {}
                }
                'M07' {
                    # Some object models expose this as read-only. Calling
                    # RecurringTaskInsert would open an interactive dialog.
                    $t.Recurring = $true
                    if (-not [bool]$t.Recurring) { throw 'Recurring flag did not change.' }
                }
                'M09' {
                    $t.Estimated = $true
                    if (-not [bool]$t.Estimated) { throw 'Estimated flag did not change.' }
                }
                'M10' {
                    # pjElapsedDays is 8. Duration is expressed in minutes.
                    $t.DurationFormat = 8
                    $t.Duration = 2880
                    $t.DurationFormat = 8
                    if ([int]$t.DurationFormat -ne 8) { throw 'Elapsed format unavailable.' }
                }
                'M11' {
                    $t.Duration = 960
                    $t.Milestone = $true
                    if (-not [bool]$t.Milestone -or [double]$t.Duration -le 0) { throw 'Nonzero milestone unavailable.' }
                }
                'M12' {
                    # No actual date property is set by this script.
                    $t.PercentComplete = 37
                }
                'M13' {
                    $t.PercentComplete = 100
                }
                'M14' {
                    # The two immediately following tasks become children.
                }
                'M15' {
                    $t.OutlineLevel = 2
                    $t.PercentComplete = 100
                }
                'M16' {
                    $t.OutlineLevel = 2
                    $t.PercentComplete = 40
                }
                'M17' {
                    # No linked file, subproject or pre-existing project is
                    # opened by this probe. A read-only flag is unavailable.
                    $t.ExternalTask = $true
                    if (-not [bool]$t.ExternalTask) { throw 'External flag did not change.' }
                }
                'M18' { $t.Start = Convert-TrialDate 8 }
                'M19' { $t.Finish = Convert-TrialDate 15 $true }
                'M20' { $t.Duration = 480 }
            }
            $c.Shape = 'requested'
            Write-TrialLog "SET $code"
        } catch {
            $c.Shape = 'unavailable'
            $line = $_.InvocationInfo.ScriptLineNumber
            $hr = $_.Exception.GetBaseException().HResult.ToString('X8', $script:inv)
            Write-TrialLog "UNAVAILABLE $code line=$line hresult=$hr"
        }
    }
    # Insert an actual blank row through the native task sheet. No clipboard,
    # keyboard automation or dialog is used. The row may be null in COM.
    $c = $byCode['M08']
    try {
        Assert-ActiveProject $Project
        if (-not $created.ContainsKey('M20')) { throw 'Missing anchor.' }
        $anchor = $created['M20']
        $before = $Project.Tasks.Count
        $row = $anchor.ID
        $selected = $script:app.SelectRow($row, $false)
        if ($selected -is [bool] -and -not $selected) { throw 'Row selection failed.' }
        Assert-ActiveProject $Project
        $inserted = $script:app.EditInsert()
        if ($inserted -is [bool] -and -not $inserted) { throw 'Row insert failed.' }
        if ($Project.Tasks.Count -le $before) { throw 'No blank row inserted.' }
        $c.Shape = 'requested'
        Write-TrialLog "SET M08 row=$row"
    } catch {
        $c.Shape = 'unavailable'
        $line = $_.InvocationInfo.ScriptLineNumber
        $hr = $_.Exception.GetBaseException().HResult.ToString('X8', $script:inv)
        Write-TrialLog "UNAVAILABLE M08 line=$line hresult=$hr"
    }
    $byCode['M21'].Shape = 'observeGeneratedRow'
    if ($created.ContainsKey('M14')) {
        try {
            $parent = $created['M14']
            if (-not [bool]$parent.Summary) {
                $byCode['M14'].Shape = 'unavailable'
                Write-TrialLog 'UNAVAILABLE M14 summary flag absent'
            } else {
                $pct = Get-LiveNumber $parent 'PercentComplete'
                Write-TrialLog "M14 live percent=$(Get-RecordText $pct)"
            }
        } catch { Write-TrialLog 'UNAVAILABLE M14 summary verification' }
    }
    Assert-ActiveProject $Project
}

try {
    $exitCode = Invoke-TrialRun $OutputDir 15
    exit $exitCode
} catch {
    Write-Error 'Trial 15 could not initialize or finish. Use an empty output directory.' -ErrorAction Continue
    exit 1
}
