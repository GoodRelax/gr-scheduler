#Requires -Version 5.1
# MSP trial 21: suspended tasks written as ordinary in-progress tasks.
# Run with Windows PowerShell 5.1 and the desktop version of Microsoft Project.
# The normal file uses the trial 17 calendar. The holiday file uses trial 13.
# Each case has a one-resource and a two-resource version.
# Each assignment has one full unit and the full task duration as Work.
# The sent XML contains neither Resume nor ResumeValid.
# Dates, real assignees and PercentComplete determine the case verdict.
# Duration, work, units and ResumeValid are also compared for diagnosis.
# A Resume date introduced by Project is reported as a date change.
# No execution or live COM verification was performed when writing this script.

param([Parameter(Mandatory = $true)][string]$OutputDir)

$ErrorActionPreference = 'Stop'
$results = Join-Path (Split-Path $PSScriptRoot -Parent) 'results'
$normalSource = Join-Path (Join-Path $results 'trial-17') 'S1-sent.xml'
$holidaySource = Join-Path (Join-Path $results 'trial-13') 'calendar-sent.xml'

New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
$OutputDir = (Get-Item -LiteralPath $OutputDir).FullName
if (@(Get-ChildItem -LiteralPath $OutputDir -Force).Count -gt 0) {
    throw 'OutputDir must be empty.'
}

$log = Join-Path $OutputDir 'run.txt'
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
# A person may be using Project. Then this script does nothing at all.
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
$app = $null
$alerts = $null
$haveAlerts = $false
$started = $false
$exitCode = 0
$invariant = [Globalization.CultureInfo]::InvariantCulture

$dateFields = @('Start','Finish','ActualStart','ActualFinish','Stop','Resume')
$taskFields = @(
    'Start','Finish','Duration','ActualStart','ActualFinish',
    'Stop','Resume','ResumeValid','PercentComplete',
    'ActualDuration','RemainingDuration'
)
$assignmentFields = @(
    'Start','Finish','ActualStart','ActualFinish','Stop',
    'Resume','ResumeValid','Units','Work','ActualWork','RemainingWork'
)

function Say($text) {
    Write-Host $text
    Add-Content -LiteralPath $log -Value $text -Encoding UTF8
}

function Report-Failure($label, $record) {
    $script:exitCode = 1
    $line = $record.InvocationInfo.ScriptLineNumber
    $type = $record.Exception.GetBaseException().GetType().Name
    Say "$label NG (line $line): $type"
}

function Invoke-Named($name, $values, $argNames) {
    $app.GetType().InvokeMember(
        $name, [Reflection.BindingFlags]::InvokeMethod, $null, $app,
        [object[]]$values, $null, $null, [string[]]$argNames
    )
}

function Read-Xml($path) {
    $x = New-Object System.Xml.XmlDocument
    $x.XmlResolver = $null
    $x.PreserveWhitespace = $true
    $x.Load($path)
    return ,$x
}

function Clear-Identity($x) {
    foreach ($n in 'Author','LastAuthor','Manager','Company') {
        foreach ($e in @($x.SelectNodes("//*[local-name()='$n']"))) {
            $e.InnerText = ''
        }
    }
}

function Save-CleanXml($x, $path) {
    Clear-Identity $x
    $x.Save($path)
}

function Protect-SavedXml($path) {
    if (-not [IO.File]::Exists($path)) { return }

    for ($i = 0; $i -lt 3; $i++) {
        try {
            $x = Read-Xml $path
            Save-CleanXml $x $path
            return
        } catch {
            if ($i -eq 2) { throw }
            Start-Sleep -Milliseconds 250
        }
    }
}

function Get-Leaf($e, $name) {
    if ($null -eq $e) { return '(none)' }
    $c = $e[$name]
    if ($null -eq $c) { return '(none)' }
    return $c.InnerText
}

function Get-Rows($x, $list, $row) {
    $container = $x.DocumentElement[$list]
    if ($null -eq $container) { return }

    foreach ($e in @($container.ChildNodes)) {
        if ($e.NodeType -eq [Xml.XmlNodeType]::Element -and $e.LocalName -eq $row) {
            $e
        }
    }
}

function Get-Children($e, $name) {
    if ($null -eq $e) { return }

    foreach ($c in @($e.ChildNodes)) {
        if ($c.NodeType -eq [Xml.XmlNodeType]::Element -and $c.LocalName -eq $name) {
            $c
        }
    }
}

function Add-Row($parent, $name, $values) {
    $x = $parent.OwnerDocument
    $e = $x.CreateElement($name, $parent.NamespaceURI)

    foreach ($key in $values.Keys) {
        $child = $x.CreateElement($key, $parent.NamespaceURI)
        $child.InnerText = [string]$values[$key]
        [void]$e.AppendChild($child)
    }

    [void]$parent.AppendChild($e)
    return ,$e
}

function Get-ProjectCalendar($x) {
    $uid = Get-Leaf $x.DocumentElement 'CalendarUID'

    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        if ((Get-Leaf $c 'UID') -eq $uid) { return ,$c }
    }

    throw 'Project calendar missing.'
}

function Format-Date([datetime]$date) {
    return $date.ToString('yyyy-MM-ddTHH:mm:ss', $invariant)
}

function Read-Date($value) {
    return [Xml.XmlConvert]::ToDateTime(
        $value, [Xml.XmlDateTimeSerializationMode]::RoundtripKind
    )
}

function Format-Minutes([int]$minutes) {
    if ($minutes -lt 0) { throw 'Negative duration.' }
    $hours = [int][math]::Floor($minutes / 60.0)
    $part = $minutes % 60
    return "PT${hours}H${part}M0S"
}

function Get-Minutes($value) {
    return [int][math]::Round([Xml.XmlConvert]::ToTimeSpan($value).TotalMinutes)
}

function Get-DayRule($calendar, [datetime]$date) {
    $day = $date.Date

    # Trial 13 uses daily exceptions, including a two-day exception.
    foreach ($e in @(Get-Children $calendar['Exceptions'] 'Exception')) {
        $period = $e['TimePeriod']
        if ($null -eq $period) { continue }

        $from = (Read-Date (Get-Leaf $period 'FromDate')).Date
        $to = (Read-Date (Get-Leaf $period 'ToDate')).Date

        if ($day -ge $from -and $day -le $to) {
            if ((Get-Leaf $e 'Type') -ne '1') {
                throw 'Unexpected calendar exception type.'
            }
            return ,$e
        }
    }

    # MSPDI DayType 1 is Sunday and DayType 7 is Saturday.
    $dayType = [int]$day.DayOfWeek + 1
    foreach ($w in @(Get-Children $calendar['WeekDays'] 'WeekDay')) {
        if ([int](Get-Leaf $w 'DayType') -eq $dayType) { return ,$w }
    }

    throw 'Weekday definition missing.'
}

function Get-Shifts($calendar, [datetime]$date) {
    $rule = Get-DayRule $calendar $date
    if ((Get-Leaf $rule 'DayWorking') -ne '1') { return }

    $times = @(Get-Children $rule['WorkingTimes'] 'WorkingTime')
    if ($times.Count -eq 0) { throw 'Working day has no shifts.' }

    foreach ($w in $times) {
        $from = [timespan]::Parse((Get-Leaf $w 'FromTime'), $invariant)
        $to = [timespan]::Parse((Get-Leaf $w 'ToTime'), $invariant)

        if ($to -le $from) { throw 'Invalid working shift.' }

        [pscustomobject]@{
            Start = $date.Date.Add($from)
            Finish = $date.Date.Add($to)
        }
    }
}

function Get-WorkingMinutes($calendar, [datetime]$from, [datetime]$to) {
    if ($to -lt $from) { throw 'Finish precedes start.' }
    if ($to -eq $from) { return 0 }

    $minutes = 0
    $day = $from.Date

    while ($day -le $to.Date) {
        foreach ($shift in @(Get-Shifts $calendar $day)) {
            $a = $shift.Start
            $b = $shift.Finish

            if ($a -lt $from) { $a = $from }
            if ($b -gt $to) { $b = $to }

            if ($b -gt $a) {
                $minutes += [int]($b - $a).TotalMinutes
            }
        }

        $day = $day.AddDays(1)
    }

    return [int]$minutes
}

function Get-NextWorkingFinish($calendar, [datetime]$stop) {
    $day = $stop.Date

    for ($i = 0; $i -lt 366; $i++) {
        $day = $day.AddDays(1)
        $shifts = @(Get-Shifts $calendar $day | Sort-Object Finish)

        if ($shifts.Count -gt 0) {
            return [datetime]$shifts[$shifts.Count - 1].Finish
        }
    }

    throw 'No next working day found.'
}

function New-Case($name, $start, $planned, $stop, $duration, $actual, $percent, $finish) {
    return [pscustomobject]@{
        Name = $name
        Start = Read-Date $start
        Planned = Read-Date $planned
        Stop = Read-Date $stop
        ExpectedDuration = [int]$duration
        ExpectedActual = [int]$actual
        ExpectedPercent = [int]$percent
        ExpectedFinish = Read-Date $finish
    }
}

function Get-Cases([bool]$holiday) {
    if (-not $holiday) {
        New-Case 'S-mid' `
            '2026-04-06T08:00:00' '2026-04-17T17:00:00' '2026-04-10T17:00:00' `
            4800 2400 50 '2026-04-17T17:00:00'

        New-Case 'S-start' `
            '2026-04-06T08:00:00' '2026-04-07T17:00:00' '2026-04-06T08:00:00' `
            960 0 0 '2026-04-07T17:00:00'

        New-Case 'S-early' `
            '2026-04-06T08:00:00' '2026-04-17T17:00:00' '2026-04-06T12:00:00' `
            4800 240 5 '2026-04-17T17:00:00'

        New-Case 'S-over' `
            '2026-04-06T08:00:00' '2026-04-17T17:00:00' '2026-04-21T17:00:00' `
            6240 5760 92 '2026-04-22T17:00:00'

        New-Case 'S-at' `
            '2026-04-06T08:00:00' '2026-04-17T17:00:00' '2026-04-17T17:00:00' `
            5280 4800 91 '2026-04-20T17:00:00'
    } else {
        # The holiday and half day are wholly in the remaining portion.
        New-Case 'S-hol-before' `
            '2026-04-09T08:00:00' '2026-04-15T17:00:00' '2026-04-10T17:00:00' `
            1680 960 57 '2026-04-15T17:00:00'

        # The actual portion crosses the holiday and ends at the half-day close.
        New-Case 'S-hol-actual' `
            '2026-04-09T08:00:00' '2026-04-15T17:00:00' '2026-04-14T12:00:00' `
            1680 1200 71 '2026-04-15T17:00:00'

        # The actual portion passes the half-day planned finish.
        # The next working day skips April 16-17 and the weekend.
        New-Case 'S-hol-over' `
            '2026-04-09T08:00:00' '2026-04-14T12:00:00' '2026-04-15T17:00:00' `
            2160 1680 78 '2026-04-20T17:00:00'
    }
}

function New-TrialXml($tag, [bool]$holiday, $cases) {
    $x = Read-Xml $normalSource
    $root = $x.DocumentElement

    if ($holiday) {
        $h = Read-Xml $holidaySource
        $copy = $x.ImportNode($h.DocumentElement['Calendars'], $true)
        [void]$root.ReplaceChild($copy, $root['Calendars'])
        $root['CalendarUID'].InnerText = Get-Leaf $h.DocumentElement 'CalendarUID'
    }

    $root['Name'].InnerText = $tag

    foreach ($list in 'Tasks','Resources','Assignments') {
        if ($null -eq $root[$list]) {
            $container = $x.CreateElement($list, $root.NamespaceURI)
            [void]$root.AppendChild($container)
        } else {
            $root[$list].RemoveAll()
        }
    }

    $calendar = Get-ProjectCalendar $x
    $first = [datetime]::MaxValue
    $last = [datetime]::MinValue
    $taskUid = 0
    $resourceUid = 0
    $assignmentUid = 0

    foreach ($case in $cases) {
        $start = [datetime]$case.Start
        $stop = [datetime]$case.Stop
        $planned = [datetime]$case.Planned
        $finish = $planned

        if ($stop -ge $planned) {
            $finish = Get-NextWorkingFinish $calendar $stop
        }

        $duration = Get-WorkingMinutes $calendar $start $finish
        $actual = Get-WorkingMinutes $calendar $start $stop
        $remaining = $duration - $actual

        if ($duration -le 0 -or $remaining -le 0 -or $actual -lt 0) {
            throw 'Invalid suspended-task duration.'
        }

        $percent = [int][math]::Round(
            100.0 * $actual / $duration, 0, [MidpointRounding]::AwayFromZero
        )

        # Independent expected values catch fixture or calendar mistakes.
        if ($duration -ne $case.ExpectedDuration -or
            $actual -ne $case.ExpectedActual -or
            $percent -ne $case.ExpectedPercent -or
            $finish -ne $case.ExpectedFinish) {
            Say "FIXTURE $($case.Name) duration=$duration actual=$actual percent=$percent finish=$(Format-Date $finish)"
            throw 'Fixture calculation failed.'
        }

        if ($start -lt $first) { $first = $start }
        if ($finish -gt $last) { $last = $finish }

        $startText = Format-Date $start
        $finishText = Format-Date $finish
        $stopText = Format-Date $stop
        $durationText = Format-Minutes $duration
        $actualText = Format-Minutes $actual
        $remainingText = Format-Minutes $remaining

        Say "BUILD $($case.Name) planned=$(Format-Date $planned) stop=$stopText finish=$finishText"
        Say "  minutes=$duration actual=$actual remaining=$remaining percent=$percent"

        foreach ($count in 1,2) {
            $taskUid++
            $name = "$($case.Name)-$count"

            $values = [ordered]@{
                UID = $taskUid
                ID = $taskUid
                Name = $name
                Type = 0
                WBS = $taskUid
                OutlineNumber = $taskUid
                OutlineLevel = 1
                Start = $startText
                Finish = $finishText
                Duration = $durationText
                DurationFormat = 7
                Stop = $stopText
                Milestone = 0
                Summary = 0
                PercentComplete = $percent
                ActualStart = $startText
                ActualDuration = $actualText
                RemainingDuration = $remainingText
                ConstraintType = 2
                ConstraintDate = $startText
            }
            [void](Add-Row $root['Tasks'] 'Task' $values)

            for ($i = 1; $i -le $count; $i++) {
                $resourceUid++
                $assignmentUid++

                $resourceValues = [ordered]@{
                    UID = $resourceUid
                    ID = $resourceUid
                    Name = "Worker-$taskUid-$i"
                    Type = 1
                }
                [void](Add-Row $root['Resources'] 'Resource' $resourceValues)

                $assignmentValues = [ordered]@{
                    UID = $assignmentUid
                    TaskUID = $taskUid
                    ResourceUID = $resourceUid
                    ActualStart = $startText
                    ActualWork = $actualText
                    Finish = $finishText
                    RemainingWork = $remainingText
                    Start = $startText
                    Stop = $stopText
                    Units = '1'
                    Work = $durationText
                }
                [void](Add-Row $root['Assignments'] 'Assignment' $assignmentValues)
            }
        }
    }

    $root['StartDate'].InnerText = Format-Date $first
    $root['FinishDate'].InnerText = Format-Date $last

    foreach ($n in 'Resume','ResumeValid') {
        foreach ($e in @($x.SelectNodes("//*[local-name()='$n']"))) {
            [void]$e.ParentNode.RemoveChild($e)
        }
    }

    Clear-Identity $x
    return ,$x
}

function Get-TaskMap($x) {
    $map = @{}

    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        $name = Get-Leaf $t 'Name'
        if ($name -eq '(none)') { continue }
        if ($map.ContainsKey($name)) { throw 'Duplicate task name.' }
        $map[$name] = $t
    }

    return $map
}

function Get-ResourceMap($x) {
    $map = @{}

    foreach ($r in @(Get-Rows $x 'Resources' 'Resource')) {
        $uid = Get-Leaf $r 'UID'
        if ($uid -notmatch '^\d+$' -or [int]$uid -le 0) { continue }
        $map[$uid] = $r
    }

    return $map
}

function Get-RealAssignments($x, $t) {
    if ($null -eq $t) { return }
    $uid = Get-Leaf $t 'UID'

    foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        $resource = Get-Leaf $a 'ResourceUID'
        if ($resource -match '^\d+$' -and [int]$resource -gt 0) { $a }
    }
}

function Get-AssignmentMap($x, $t) {
    $map = @{}

    foreach ($a in @(Get-RealAssignments $x $t)) {
        $key = Get-Leaf $a 'ResourceUID'
        if ($map.ContainsKey($key)) { throw 'Duplicate resource assignment.' }
        $map[$key] = $a
    }

    return $map
}

function Test-SentXml($x, $cases) {
    foreach ($n in 'Resume','ResumeValid') {
        if ($x.SelectNodes("//*[local-name()='$n']").Count -ne 0) {
            throw 'Forbidden resume element in sent XML.'
        }
    }

    $tasks = Get-TaskMap $x
    $resources = Get-ResourceMap $x
    $expectedTasks = $cases.Count * 2
    $expectedAssignments = $cases.Count * 3

    if ($tasks.Count -ne $expectedTasks -or
        $resources.Count -ne $expectedAssignments -or
        @(Get-Rows $x 'Assignments' 'Assignment').Count -ne $expectedAssignments) {
        throw 'Unexpected fixture row counts.'
    }

    foreach ($case in $cases) {
        foreach ($count in 1,2) {
            $name = "$($case.Name)-$count"
            $t = $tasks[$name]
            if ($null -eq $t) { throw 'Fixture task missing.' }

            $duration = Get-Minutes (Get-Leaf $t 'Duration')
            $actual = Get-Minutes (Get-Leaf $t 'ActualDuration')
            $left = Get-Minutes (Get-Leaf $t 'RemainingDuration')

            if ($duration -ne $actual + $left -or
                $duration -ne $case.ExpectedDuration -or
                $actual -ne $case.ExpectedActual -or
                [int](Get-Leaf $t 'PercentComplete') -ne $case.ExpectedPercent) {
                throw 'Inconsistent task progress.'
            }

            $assignments = @(Get-RealAssignments $x $t)
            if ($assignments.Count -ne $count) { throw 'Wrong fixture assignee count.' }

            foreach ($a in $assignments) {
                $rid = Get-Leaf $a 'ResourceUID'
                if (-not $resources.ContainsKey($rid)) { throw 'Resource missing.' }

                foreach ($f in 'Start','Finish','ActualStart','Stop') {
                    if ((Get-Leaf $a $f) -ne (Get-Leaf $t $f)) {
                        throw 'Assignment date mismatch.'
                    }
                }

                if ((Get-Leaf $a 'Units') -ne '1' -or
                    (Get-Minutes (Get-Leaf $a 'Work')) -ne $duration -or
                    (Get-Minutes (Get-Leaf $a 'ActualWork')) -ne $actual -or
                    (Get-Minutes (Get-Leaf $a 'RemainingWork')) -ne $left) {
                    throw 'Assignment work mismatch.'
                }
            }
        }
    }
}

function Test-SameComObject($a, $b) {
    if ($null -eq $a -or $null -eq $b) { return $false }
    $aa = $a.PSObject.BaseObject
    $bb = $b.PSObject.BaseObject
    if ([object]::ReferenceEquals($aa, $bb)) { return $true }

    $pa = [IntPtr]::Zero
    $pb = [IntPtr]::Zero

    try {
        $pa = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($aa)
        $pb = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($bb)
        return $pa -eq $pb
    } finally {
        if ($pa -ne [IntPtr]::Zero) {
            [void][Runtime.InteropServices.Marshal]::Release($pa)
        }
        if ($pb -ne [IntPtr]::Zero) {
            [void][Runtime.InteropServices.Marshal]::Release($pb)
        }
    }
}

function Test-Owned($state) {
    if (-not $state.Owned -or $null -eq $state.Project) { return $false }
    if ($app.Projects.Count -le $state.Before) { return $false }

    $active = $app.ActiveProject
    if (-not (Test-SameComObject $active $state.Project)) { return $false }

    $full = [string]$active.FullName
    if ($full -eq $state.OldName) { return $true }
    if ($state.Saving -and $full -eq $state.NewName) { return $true }
    return $false
}

function Assert-Owned($state) {
    if (-not (Test-Owned $state)) { throw 'Active project ownership check failed.' }
}

function Close-Owned($state) {
    if (-not $state.Owned) { return }

    Assert-Owned $state
    $ok = $app.FileCloseEx(0)
    if ($ok -is [bool] -and -not $ok) { throw 'Project close failed.' }
    $state.Owned = $false
}

function Invoke-ProjectFile($sent, $saved) {
    $state = @{
        Before = [int]$app.Projects.Count
        Project = $null
        Owned = $false
        Saving = $false
        OldName = [IO.Path]::GetFileNameWithoutExtension($sent)
        NewName = [IO.Path]::GetFileNameWithoutExtension($saved)
    }

    if ([IO.File]::Exists($saved)) { throw 'Output file already exists.' }

    try {
        try {
            if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
            $ok = Invoke-Named 'FileOpenEx' @(
                [IO.Path]::GetFullPath($sent), '0', 'MSProject.XML'
            ) @('Name','Merge','FormatID')
        } finally {
            # An import can create a project before reporting a COM error.
            if ($app.Projects.Count -gt $state.Before) {
                $p = $app.ActiveProject
                if ([string]$p.FullName -eq $state.OldName) {
                    $state.Project = $p
                    $state.Owned = $true
                }
            }
        }

        if ($ok -is [bool] -and -not $ok) { throw 'FileOpenEx failed.' }
        Assert-Owned $state

        $state.Saving = $true
        $ok = Invoke-Named 'FileSaveAs' @(
            [IO.Path]::GetFullPath($saved), 'MSProject.XML'
        ) @('Name','FormatID')

        if ($ok -is [bool] -and -not $ok) { throw 'FileSaveAs failed.' }
        Assert-Owned $state
        if (-not [IO.File]::Exists($saved)) { throw 'XML output missing.' }
    } finally {
        try {
            Close-Owned $state
        } finally {
            if ($state.Saving) { Protect-SavedXml $saved }
        }
    }

    return ,(Read-Xml $saved)
}

function Get-Comparable($field, $value) {
    if ($value -eq '(none)' -or $value -eq '') { return $value }

    try {
        if ($field -match 'Duration$|Work$') {
            return [Xml.XmlConvert]::ToTimeSpan($value).Ticks.ToString($invariant)
        }

        if ($dateFields -contains $field) {
            return Format-Date (Read-Date $value)
        }

        if ($field -in @('Units','PercentComplete','ResumeValid')) {
            return ([decimal]::Parse($value, $invariant)).ToString('G29', $invariant)
        }
    } catch {}

    return $value
}

function Show-Fields($left, $right, $fields, $prefix) {
    foreach ($f in $fields) {
        $p = Get-Leaf $left $f
        $q = Get-Leaf $right $f
        $same = (Get-Comparable $f $p) -ceq (Get-Comparable $f $q)
        $mark = if ($same) { 'SAME' } else { 'DIFF' }

        Say "  $mark $prefix$f : $p -> $q"
        if (-not $same) { $f }
    }
}

function Compare-Case($name, $x, $y, $before, $after, $oldResources, $newResources) {
    $t = $before[$name]
    $u = $after[$name]
    $changed = @()

    Say "[$name] SENT -> SAVED"

    if ($null -eq $t) { throw 'Sent task missing.' }
    if ($null -eq $u) { $changed += 'TaskMissing' }

    $differences = @(Show-Fields $t $u $taskFields '')
    foreach ($f in $differences) {
        if ($dateFields -contains $f -or $f -eq 'PercentComplete') {
            $changed += $f
        }
    }

    $old = Get-AssignmentMap $x $t
    $new = Get-AssignmentMap $y $u
    $oldCount = $old.Count
    $newCount = $new.Count
    $sameCount = $oldCount -eq $newCount
    $mark = if ($sameCount) { 'SAME' } else { 'DIFF' }
    Say "  $mark AssigneeCount : $oldCount -> $newCount"

    if (-not $sameCount) { $changed += 'AssigneeCount' }

    $keys = @(@($old.Keys) + @($new.Keys) | Sort-Object { [int]$_ } -Unique)
    $i = 0

    foreach ($key in $keys) {
        $i++
        $prefix = "Assignment$i/"
        $a = $old[$key]
        $b = $new[$key]
        $oldUid = Get-Leaf $a 'ResourceUID'
        $newUid = Get-Leaf $b 'ResourceUID'

        $sameResource = $old.ContainsKey($key) -and $new.ContainsKey($key) -and
                        $oldResources.ContainsKey($key) -and $newResources.ContainsKey($key)

        if ($sameResource) {
            # Compare identity without writing resource names to the log.
            $sameResource = (Get-Leaf $oldResources[$key] 'Name') -ceq
                            (Get-Leaf $newResources[$key] 'Name')
        }

        $mark = if ($sameResource) { 'SAME' } else { 'DIFF' }
        Say "  $mark ${prefix}ResourceUID : $oldUid -> $newUid"

        if (-not $sameResource) { $changed += "${prefix}Assignee" }

        $differences = @(Show-Fields $a $b $assignmentFields $prefix)
        foreach ($f in $differences) {
            if ($dateFields -contains $f) { $changed += "$prefix$f" }
        }
    }

    if ($changed.Count -eq 0) {
        Say "CASE $name HOLD"
        return $true
    }

    Say "CASE $name CHANGED: $($changed -join ', ')"
    return $false
}

function Compare-Trial($tag, $x, $y, $cases) {
    $before = Get-TaskMap $x
    $after = Get-TaskMap $y
    $oldResources = Get-ResourceMap $x
    $newResources = Get-ResourceMap $y
    $held = 0
    $total = 0

    foreach ($case in $cases) {
        foreach ($count in 1,2) {
            $total++
            $name = "$($case.Name)-$count"

            try {
                $same = Compare-Case $name $x $y $before $after $oldResources $newResources
                if ($same) { $held++ }
            } catch {
                Report-Failure "CASE $name" $_
            }
        }
    }

    Say "SUMMARY $tag HOLD $held/$total"
}

try {
    $app = New-Object -ComObject MSProject.Application
    $started = -not $running
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false

    Say "Project version: $($app.Version) build $($app.Build); was running: $running"
    Say 'Case verdict uses task and assignment dates, assignees and task PercentComplete.'
    Say 'A new Resume date counts as a date change.'
    Say 'Work, duration, units and ResumeValid are diagnostic fields.'

    foreach ($tag in 'normal','holiday') {
        try {
            $holiday = $tag -eq 'holiday'
            $cases = @(Get-Cases $holiday)
            Say "FILE $tag cases=$($cases.Count) variants=1,2"

            $x = New-TrialXml $tag $holiday $cases
            Test-SentXml $x $cases

            $sent = Join-Path $OutputDir "$tag-sent.xml"
            $saved = Join-Path $OutputDir "$tag-saved.xml"
            Save-CleanXml $x $sent

            # Check the actual serialized XML before Project reads it.
            $x = Read-Xml $sent
            Test-SentXml $x $cases

            $y = Invoke-ProjectFile $sent $saved
            Compare-Trial $tag $x $y $cases
        } catch {
            Report-Failure "FILE $tag" $_
        }
    }
} catch {
    Report-Failure 'RUN' $_
} finally {
    if ($null -ne $app) {
        if ($haveAlerts) {
            try {
                $app.DisplayAlerts = $alerts
            } catch {
                Report-Failure 'Restore DisplayAlerts' $_
            }
        }

        if ($started) {
            try {
                if ($app.Projects.Count -eq 0) {
                    $app.Quit(0) | Out-Null
                } else {
                    $exitCode = 1
                    Say 'NG: Project left running because a project remains open'
                }
            } catch {
                Report-Failure 'Quit' $_
            }
        }
    }

    foreach ($file in @(Get-ChildItem -LiteralPath $OutputDir -Filter '*.xml' -File)) {
        try {
            Protect-SavedXml $file.FullName
        } catch {
            Report-Failure 'XML metadata cleanup' $_
        }
    }
}

if ($exitCode -eq 0) { Say 'OK' } else { Say 'NG: see individual tests' }
exit $exitCode
