#Requires -Version 5.1
# MSP trial 25: assignments on a summary task and its children.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# Every form and state has its own XML import and export.
#
# P1: normal parent with Lead assigned.
# P2: normal parent without an assignment.
# P3: wide parent with Lead assigned.
# P4: wide parent without an assignment.
#
# N: not started.
# C1: Survey complete.
# C2: Survey complete and Drawing stopped on April 15 at 17:00.
# ALL: both children complete.
#
# Parent progress uses the parent's own working dates.
# A wide parent has 88 hours of duration and 73 percent progress in C2.
# Work is supplied on assignments as in trial 21. Task work fields are
# left for Project to calculate so the experiment does not prescribe a rollup.
# Direct assignment totals are also compared with saved task work.
#
# run.txt contains detailed comparisons and COM measurements.
# parents.tsv contains one compact result row per attempted file.

param([Parameter(Mandatory = $true)][string]$OutputDir)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

$folder = Get-Item -LiteralPath $OutputDir -Force
if (-not $folder.PSIsContainer) { throw 'OutputDir must be a directory.' }

$OutputDir = $folder.FullName
if (@(Get-ChildItem -LiteralPath $OutputDir -Force).Count -gt 0) {
    throw 'OutputDir must be empty.'
}

$log = Join-Path $OutputDir 'run.txt'
$tablePath = Join-Path $OutputDir 'parents.tsv'
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
# A person may be using Project. Then this script does nothing at all.
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
$app = $null
$alerts = $null
$haveAlerts = $false
$started = $false
$exitCode = 0
$invariant = [Globalization.CultureInfo]::InvariantCulture
$results = @()

$pjResourceTimescaledWork = 0
$pjTimescaleDays = 4

$dateFields = @('Start','Finish','ActualStart','ActualFinish','Stop')
$taskFields = @(
    'Start','Finish','Duration','ActualStart','ActualFinish','Stop',
    'PercentComplete','ActualDuration','RemainingDuration',
    'Work','ActualWork','RemainingWork'
)
$assignmentFields = @(
    'Work','ActualWork','RemainingWork','Start','Finish',
    'ActualStart','ActualFinish','Stop','Units'
)
$workFields = @('Work','ActualWork','RemainingWork')
$taskNames = @('Design','Survey','Drawing')
$resourceNames = @('Lead','Member')

$columns = @(
    'Form','State','ParentDates','ParentPct','ParentWorkH',
    'SurveyDates','SurveyPct','DrawingDates','DrawingPct',
    'LeadPeak','04-06','04-07','04-08','04-09','04-10','Status'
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

function Report-ProbeError($label, $record, $probe) {
    $probe.Partial = $true
    $line = $record.InvocationInfo.ScriptLineNumber
    $type = $record.Exception.GetBaseException().GetType().Name
    Say "  $label ERROR (line $line): $type"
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

function Add-Fields($parent, $values) {
    $x = $parent.OwnerDocument

    foreach ($key in $values.Keys) {
        if ($null -eq $values[$key]) { continue }

        $child = $x.CreateElement($key, $parent.NamespaceURI)
        $child.InnerText = [string]$values[$key]
        [void]$parent.AppendChild($child)
    }
}

function Add-Row($parent, $name, $values) {
    $x = $parent.OwnerDocument
    $e = $x.CreateElement($name, $parent.NamespaceURI)
    Add-Fields $e $values
    [void]$parent.AppendChild($e)
    return ,$e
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

function Format-Number($value) {
    if ($null -eq $value) { return '(none)' }

    if ($value -is [bool]) {
        if ($value) { return 'True' }
        return 'False'
    }

    if ($value -is [IFormattable]) {
        return $value.ToString($null, $invariant)
    }

    return [string]$value
}

function Get-ProjectCalendar($x) {
    $uid = Get-Leaf $x.DocumentElement 'CalendarUID'

    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        if ((Get-Leaf $c 'UID') -eq $uid) { return ,$c }
    }

    throw 'Project calendar missing.'
}

function Add-NormalCalendar($root) {
    $calendars = Add-Row $root 'Calendars' ([ordered]@{})
    $calendar = Add-Row $calendars 'Calendar' ([ordered]@{
        UID = 1
        Name = 'GRS'
        IsBaseCalendar = 1
        BaseCalendarUID = -1
    })

    $weekDays = Add-Row $calendar 'WeekDays' ([ordered]@{})

    # MSPDI DayType 1 is Sunday and DayType 7 is Saturday.
    foreach ($dayType in 1..7) {
        $working = if ($dayType -ge 2 -and $dayType -le 6) { 1 } else { 0 }

        $day = Add-Row $weekDays 'WeekDay' ([ordered]@{
            DayType = $dayType
            DayWorking = $working
        })

        if ($working -eq 1) {
            $times = Add-Row $day 'WorkingTimes' ([ordered]@{})

            [void](Add-Row $times 'WorkingTime' ([ordered]@{
                FromTime = '08:00:00'
                ToTime = '12:00:00'
            }))

            [void](Add-Row $times 'WorkingTime' ([ordered]@{
                FromTime = '13:00:00'
                ToTime = '17:00:00'
            }))
        }
    }

    [void](Add-Row $calendar 'Exceptions' ([ordered]@{}))
}

function Get-DayRule($calendar, [datetime]$date) {
    $dayType = [int]$date.DayOfWeek + 1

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

function Get-Jobs {
    foreach ($form in 'P1','P2','P3','P4') {
        $wide = $form -in @('P3','P4')
        $assigned = $form -in @('P1','P3')

        foreach ($stateName in 'N','C1','C2','ALL') {
            if ($wide -and $stateName -in @('C1','ALL')) { continue }

            [pscustomobject]@{
                Form = $form
                State = $stateName
                Tag = "$form-$stateName"
                Wide = $wide
                Assigned = $assigned
            }
        }
    }
}

function New-TaskSpec(
    $uid, $name, $outline, $level, $start, $finish, $stop,
    $resourceUid, $expectedDuration, $expectedActual, $expectedPercent
) {
    $stopDate = $null
    if ($null -ne $stop) { $stopDate = Read-Date $stop }

    return [pscustomobject]@{
        UID = [int]$uid
        Name = $name
        Outline = $outline
        Level = [int]$level
        Start = Read-Date $start
        Finish = Read-Date $finish
        Stop = $stopDate
        ResourceUID = [int]$resourceUid
        ExpectedDuration = [int]$expectedDuration
        ExpectedActual = [int]$expectedActual
        ExpectedPercent = [int]$expectedPercent
    }
}

function Get-TaskSpecs($job) {
    $start = '2026-04-06T08:00:00'
    $surveyFinish = '2026-04-10T17:00:00'
    $drawingStart = '2026-04-13T08:00:00'
    $drawingStop = '2026-04-15T17:00:00'
    $drawingFinish = '2026-04-17T17:00:00'

    $parentFinish = $drawingFinish
    $parentDuration = 4800

    if ($job.Wide) {
        $parentFinish = '2026-04-20T17:00:00'
        $parentDuration = 5280
    }

    $parentResource = if ($job.Assigned) { 1 } else { 0 }

    $parentStop = $null
    $surveyStop = $null
    $drawingActualStop = $null

    $parentActual = 0
    $surveyActual = 0
    $drawingActual = 0

    $parentPercent = 0
    $surveyPercent = 0
    $drawingPercent = 0

    switch ($job.State) {
        'N' {
        }

        'C1' {
            $parentStop = $surveyFinish
            $surveyStop = $surveyFinish

            $parentActual = 2400
            $surveyActual = 2400

            $parentPercent = 50
            $surveyPercent = 100
        }

        'C2' {
            $parentStop = $drawingStop
            $surveyStop = $surveyFinish
            $drawingActualStop = $drawingStop

            $parentActual = 3840
            $surveyActual = 2400
            $drawingActual = 1440

            $parentPercent = if ($job.Wide) { 73 } else { 80 }
            $surveyPercent = 100
            $drawingPercent = 60
        }

        'ALL' {
            $parentStop = $parentFinish
            $surveyStop = $surveyFinish
            $drawingActualStop = $drawingFinish

            $parentActual = $parentDuration
            $surveyActual = 2400
            $drawingActual = 2400

            $parentPercent = 100
            $surveyPercent = 100
            $drawingPercent = 100
        }

        default { throw 'Unknown state.' }
    }

    New-TaskSpec 1 'Design' '1' 1 $start $parentFinish $parentStop `
        $parentResource $parentDuration $parentActual $parentPercent

    New-TaskSpec 2 'Survey' '1.1' 2 $start $surveyFinish $surveyStop `
        1 2400 $surveyActual $surveyPercent

    New-TaskSpec 3 'Drawing' '1.2' 2 $drawingStart $drawingFinish $drawingActualStop `
        2 2400 $drawingActual $drawingPercent
}

function New-TrialXml($job, $specs) {
    $x = New-Object System.Xml.XmlDocument
    $x.XmlResolver = $null

    [void]$x.AppendChild($x.CreateXmlDeclaration('1.0','utf-8',$null))
    $root = $x.CreateElement('Project','http://schemas.microsoft.com/project')
    [void]$x.AppendChild($root)

    Add-Fields $root ([ordered]@{
        SaveVersion = 14
        Name = "$($job.Tag)-sent"
        ScheduleFromStart = 1
        StartDate = Format-Date $specs[0].Start
        FinishDate = Format-Date $specs[0].Finish
        CalendarUID = 1
        DefaultStartTime = '08:00:00'
        DefaultFinishTime = '17:00:00'
        MinutesPerDay = 480
        MinutesPerWeek = 2400
        DaysPerMonth = 20
        DefaultTaskType = 0
        DurationFormat = 7
        WorkFormat = 2
    })

    Add-NormalCalendar $root
    $calendar = Get-ProjectCalendar $x

    $tasks = Add-Row $root 'Tasks' ([ordered]@{})
    $resources = Add-Row $root 'Resources' ([ordered]@{})
    $assignments = Add-Row $root 'Assignments' ([ordered]@{})

    foreach ($rid in 1,2) {
        [void](Add-Row $resources 'Resource' ([ordered]@{
            UID = $rid
            ID = $rid
            Name = $resourceNames[$rid - 1]
            Type = 1
            MaxUnits = '1'
        }))
    }

    $assignmentUid = 0

    foreach ($spec in $specs) {
        $duration = Get-WorkingMinutes $calendar $spec.Start $spec.Finish
        $actual = 0

        if ($null -ne $spec.Stop) {
            if ($spec.Stop -lt $spec.Start -or $spec.Stop -gt $spec.Finish) {
                throw 'Stop outside task dates.'
            }

            $actual = Get-WorkingMinutes $calendar $spec.Start $spec.Stop
        }

        $remaining = $duration - $actual

        if ($duration -le 0 -or $actual -lt 0 -or $remaining -lt 0) {
            throw 'Invalid task progress.'
        }

        $percent = [int][math]::Round(
            100.0 * $actual / $duration, 0, [MidpointRounding]::AwayFromZero
        )

        if ($duration -ne $spec.ExpectedDuration -or
            $actual -ne $spec.ExpectedActual -or
            $percent -ne $spec.ExpectedPercent) {
            Say "FIXTURE $($spec.Name) duration=$duration actual=$actual percent=$percent"
            throw 'Fixture calculation failed.'
        }

        $summary = if ($spec.Level -eq 1) { 1 } else { 0 }
        $constraintType = if ($summary -eq 1) { 0 } else { 2 }

        $startText = Format-Date $spec.Start
        $finishText = Format-Date $spec.Finish
        $durationText = Format-Minutes $duration
        $actualText = Format-Minutes $actual
        $remainingText = Format-Minutes $remaining

        $actualStartText = $null
        $actualFinishText = $null
        $stopText = $null
        $constraintDate = $null

        if ($null -ne $spec.Stop) {
            $actualStartText = $startText
            $stopText = Format-Date $spec.Stop

            if ($remaining -eq 0) {
                $actualFinishText = $finishText
            }
        }

        if ($constraintType -eq 2) { $constraintDate = $startText }

        $stopLog = if ($null -eq $stopText) { '(none)' } else { $stopText }
        Say "BUILD $($spec.Name) start=$startText finish=$finishText stop=$stopLog"
        Say "  minutes=$duration actual=$actual remaining=$remaining percent=$percent resourceUID=$($spec.ResourceUID)"

        # Null values are omitted. Neither Resume nor ResumeValid is written.
        $values = [ordered]@{
            UID = $spec.UID
            ID = $spec.UID
            Name = $spec.Name
            Type = 0
            WBS = $spec.Outline
            OutlineNumber = $spec.Outline
            OutlineLevel = $spec.Level
            Start = $startText
            Finish = $finishText
            Duration = $durationText
            DurationFormat = 7
            Stop = $stopText
            Milestone = 0
            Summary = $summary
            PercentComplete = $percent
            ActualStart = $actualStartText
            ActualFinish = $actualFinishText
            ActualDuration = $actualText
            RemainingDuration = $remainingText
            ConstraintType = $constraintType
            CalendarUID = 1
            ConstraintDate = $constraintDate
            IgnoreResourceCalendar = 1
            Manual = 0
        }

        [void](Add-Row $tasks 'Task' $values)

        if ($spec.ResourceUID -gt 0) {
            $assignmentUid++

            $assignmentValues = [ordered]@{
                UID = $assignmentUid
                TaskUID = $spec.UID
                ResourceUID = $spec.ResourceUID
                ActualFinish = $actualFinishText
                ActualStart = $actualStartText
                ActualWork = $actualText
                Finish = $finishText
                RemainingWork = $remainingText
                Start = $startText
                Stop = $stopText
                Units = '1'
                Work = $durationText
            }

            [void](Add-Row $assignments 'Assignment' $assignmentValues)
        }
    }

    Clear-Identity $x
    return ,$x
}

function Get-TaskMap($x) {
    $map = @{}

    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'UID') -eq '0') { continue }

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
        if ($map.ContainsKey($uid)) { throw 'Duplicate resource UID.' }

        $map[$uid] = $r
    }

    return $map
}

function Get-TaskAssignments($x, $t) {
    if ($null -eq $t) { return }
    $uid = Get-Leaf $t 'UID'

    foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -eq $uid) { $a }
    }
}

function Get-RealAssignments($x, $t) {
    foreach ($a in @(Get-TaskAssignments $x $t)) {
        $rid = Get-Leaf $a 'ResourceUID'
        if ($rid -match '^\d+$' -and [int]$rid -gt 0) { $a }
    }
}

function Get-AssignmentMap($x, $t) {
    $map = @{}

    foreach ($a in @(Get-RealAssignments $x $t)) {
        $rid = Get-Leaf $a 'ResourceUID'
        $index = 1
        $key = "$rid/$index"

        while ($map.ContainsKey($key)) {
            $index++
            $key = "$rid/$index"
        }

        $map[$key] = $a
    }

    return $map
}

function Test-SentXml($x, $job, $specs) {
    if ($x.DocumentElement.NamespaceURI -ne 'http://schemas.microsoft.com/project') {
        throw 'Invalid MSPDI namespace.'
    }

    foreach ($n in 'Resume','ResumeValid') {
        if ($x.SelectNodes("//*[local-name()='$n']").Count -ne 0) {
            throw 'Forbidden resume element in sent XML.'
        }
    }

    $calendar = Get-ProjectCalendar $x
    $tasks = Get-TaskMap $x
    $resources = Get-ResourceMap $x
    $expectedAssignments = if ($job.Assigned) { 3 } else { 2 }

    if ($tasks.Count -ne 3 -or
        @(Get-Rows $x 'Tasks' 'Task').Count -ne 3 -or
        $resources.Count -ne 2 -or
        @(Get-Rows $x 'Assignments' 'Assignment').Count -ne $expectedAssignments) {
        throw 'Unexpected fixture row counts.'
    }

    if (@(Get-Children $calendar['WeekDays'] 'WeekDay').Count -ne 7) {
        throw 'Incomplete normal calendar.'
    }

    if ((Get-Leaf $x.DocumentElement 'StartDate') -ne (Format-Date $specs[0].Start) -or
        (Get-Leaf $x.DocumentElement 'FinishDate') -ne (Format-Date $specs[0].Finish)) {
        throw 'Incorrect project dates.'
    }

    foreach ($rid in 1,2) {
        $r = $resources[[string]$rid]

        if ($null -eq $r -or
            (Get-Leaf $r 'Name') -cne $resourceNames[$rid - 1] -or
            (Get-Leaf $r 'Type') -ne '1' -or
            (Get-Leaf $r 'MaxUnits') -ne '1') {
            throw 'Incorrect resource definition.'
        }
    }

    $totalWork = 0

    foreach ($spec in $specs) {
        $t = $tasks[$spec.Name]
        if ($null -eq $t) { throw 'Fixture task missing.' }

        $summary = if ($spec.Level -eq 1) { '1' } else { '0' }
        $constraint = if ($spec.Level -eq 1) { '0' } else { '2' }

        if ((Get-Leaf $t 'UID') -ne [string]$spec.UID -or
            (Get-Leaf $t 'Type') -ne '0' -or
            (Get-Leaf $t 'Summary') -ne $summary -or
            (Get-Leaf $t 'OutlineNumber') -ne $spec.Outline -or
            (Get-Leaf $t 'OutlineLevel') -ne [string]$spec.Level -or
            (Get-Leaf $t 'CalendarUID') -ne '1' -or
            (Get-Leaf $t 'IgnoreResourceCalendar') -ne '1' -or
            (Get-Leaf $t 'ConstraintType') -ne $constraint) {
            throw 'Incorrect task structure.'
        }

        $names = @(
            foreach ($node in @($t.ChildNodes)) {
                if ($node.NodeType -eq [Xml.XmlNodeType]::Element) {
                    $node.LocalName
                }
            }
        )

        $constraintIndex = [array]::IndexOf($names, 'ConstraintType')
        $calendarIndex = [array]::IndexOf($names, 'CalendarUID')
        $dateIndex = [array]::IndexOf($names, 'ConstraintDate')

        if ($calendarIndex -ne $constraintIndex + 1) {
            throw 'Incorrect task CalendarUID position.'
        }

        if ($spec.Level -eq 1) {
            if ($dateIndex -ge 0) { throw 'Summary has a constraint date.' }
        } else {
            if ($dateIndex -ne $calendarIndex + 1 -or
                (Get-Leaf $t 'ConstraintDate') -ne (Format-Date $spec.Start)) {
                throw 'Incorrect child constraint date.'
            }
        }

        $duration = Get-Minutes (Get-Leaf $t 'Duration')
        $actual = Get-Minutes (Get-Leaf $t 'ActualDuration')
        $left = Get-Minutes (Get-Leaf $t 'RemainingDuration')

        if ($duration -ne $actual + $left -or
            $duration -ne $spec.ExpectedDuration -or
            $actual -ne $spec.ExpectedActual -or
            [int](Get-Leaf $t 'PercentComplete') -ne $spec.ExpectedPercent) {
            throw 'Inconsistent task progress.'
        }

        if ((Get-Leaf $t 'Start') -ne (Format-Date $spec.Start) -or
            (Get-Leaf $t 'Finish') -ne (Format-Date $spec.Finish)) {
            throw 'Incorrect fixture task dates.'
        }

        $expectedStart = '(none)'
        $expectedFinish = '(none)'
        $expectedStop = '(none)'

        if ($null -ne $spec.Stop) {
            $expectedStart = Format-Date $spec.Start
            $expectedStop = Format-Date $spec.Stop

            if ($spec.ExpectedPercent -eq 100) {
                $expectedFinish = Format-Date $spec.Finish
            }
        }

        if ((Get-Leaf $t 'ActualStart') -ne $expectedStart -or
            (Get-Leaf $t 'ActualFinish') -ne $expectedFinish -or
            (Get-Leaf $t 'Stop') -ne $expectedStop) {
            throw 'Incorrect actual task dates.'
        }

        $assignments = @(Get-RealAssignments $x $t)
        $expectedCount = if ($spec.ResourceUID -gt 0) { 1 } else { 0 }

        if ($assignments.Count -ne $expectedCount) {
            throw 'Wrong fixture assignee count.'
        }

        foreach ($a in $assignments) {
            $rid = Get-Leaf $a 'ResourceUID'

            if ($rid -ne [string]$spec.ResourceUID -or
                -not $resources.ContainsKey($rid)) {
                throw 'Incorrect assignment resource.'
            }

            foreach ($f in $dateFields) {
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

            $totalWork += Get-Minutes (Get-Leaf $a 'Work')
        }
    }

    $expectedTotal = 4800
    if ($job.Assigned) { $expectedTotal += $specs[0].ExpectedDuration }

    if ($totalWork -ne $expectedTotal) {
        throw 'Incorrect total assignment work.'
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
    if (-not (Test-Owned $state)) {
        throw 'Active project ownership check failed.'
    }
}

function Close-Owned($state) {
    if (-not $state.Owned) { return }

    Assert-Owned $state

    $ok = $app.FileCloseEx(0)
    if ($ok -is [bool] -and -not $ok) { throw 'Project close failed.' }

    $state.Owned = $false
}

function New-Probe {
    return @{
        Phase = 'BUILD'
        Partial = $false
        LeadPeak = $null
        XmlLeadPeak = $null
        Days = @{}
        ProjectWork = $null
    }
}

function Get-TimeScaleMinutes($value) {
    # Project returns timephased work in minutes.
    # An empty work cell represents zero work.
    if ($null -eq $value -or $value -is [DBNull]) { return 0.0 }

    if ($value -is [string]) {
        $text = $value.Trim()
        if ($text.Length -eq 0) { return 0.0 }

        $number = 0.0
        $style = [Globalization.NumberStyles]::Float
        $culture = [Globalization.CultureInfo]::CurrentCulture

        if ([double]::TryParse($text, $style, $culture, [ref]$number)) {
            return $number
        }

        if ([double]::TryParse($text, $style, $invariant, [ref]$number)) {
            return $number
        }

        throw 'Unexpected timephased work value.'
    }

    return [Convert]::ToDouble($value, $invariant)
}

function Measure-LeadDays($resource, $probe) {
    $from = Read-Date '2026-04-06T00:00:00'
    $to = Read-Date '2026-04-18T00:00:00'

    Say '  COM Lead TimeScaleData Start=2026-04-06 End=2026-04-18 Type=0 TimeScaleUnit=4 Count=1'

    try {
        $series = $resource.TimeScaleData(
            $from, $to, $pjResourceTimescaledWork, $pjTimescaleDays, 1
        )

        if ($null -eq $series) {
            throw 'TimeScaleData returned no collection.'
        }

        $count = [int]$series.Count
        Say "  COM Lead TimeScaleData cells=$count"

        for ($i = 1; $i -le $count; $i++) {
            try {
                $cell = $series.Item($i)

                $date = [Convert]::ToDateTime(
                    $cell.StartDate, [Globalization.CultureInfo]::CurrentCulture
                )

                $key = $date.ToString('yyyy-MM-dd', $invariant)
                $minutes = Get-TimeScaleMinutes $cell.Value

                if ($probe.Days.ContainsKey($key)) {
                    throw 'Duplicate daily timephased cell.'
                }

                $probe.Days[$key] = $minutes

                if ($date.Date -lt $from.Date -or $date.Date -gt $to.Date) {
                    Say "  COM Lead extra day=$key minutes=$(Format-Number $minutes)"
                }
            } catch {
                Report-ProbeError "COM Lead TimeScaleData cell=$i" $_ $probe
            }
        }
    } catch {
        Report-ProbeError 'COM Lead TimeScaleData' $_ $probe
    }

    # Use actual cell dates. Do not infer a missing cell from its position.
    # Project can treat the end boundary as exclusive.
    $day = $from.Date

    while ($day -le $to.Date) {
        $key = $day.ToString('yyyy-MM-dd', $invariant)

        if ($probe.Days.ContainsKey($key)) {
            $minutesText = Format-Number $probe.Days[$key]
            Say "  COM Lead day=$key minutes=$minutesText"
        } else {
            Say "  COM Lead day=$key minutes=(no cell)"
            if ($day -lt $to.Date) { $probe.Partial = $true }
        }

        $day = $day.AddDays(1)
    }
}

function Measure-Project($state, $probe) {
    Assert-Owned $state
    $project = $state.Project

    Say 'COM measurements while the imported project is open'

    try {
        $work = $project.ProjectSummaryTask.Work
        if ($null -eq $work) { throw 'Project summary work unavailable.' }

        $probe.ProjectWork = $work
        Say "  COM ProjectSummaryTask.Work minutes=$(Format-Number $work)"
    } catch {
        Report-ProbeError 'COM ProjectSummaryTask.Work' $_ $probe
    }

    $found = @{}

    try {
        $resources = $project.Resources
        $count = [int]$resources.Count

        for ($i = 1; $i -le $count; $i++) {
            try {
                $resource = $resources.Item($i)
                if ($null -eq $resource) { continue }

                $name = [string]$resource.Name
                $label = "Resource#$i"

                # Only the two synthetic resource names may appear in the log.
                if ($name -ceq 'Lead') {
                    $label = 'Lead'
                    $found['Lead'] = $true
                } elseif ($name -ceq 'Member') {
                    $label = 'Member'
                    $found['Member'] = $true
                }

                foreach ($field in 'PeakUnits','Overallocated','Work') {
                    try {
                        $value = $resource.$field

                        if ($null -eq $value -or $value -is [DBNull]) {
                            throw 'COM resource property unavailable.'
                        }

                        $valueText = Format-Number $value
                        $suffix = if ($field -eq 'Work') { ' minutes' } else { '' }

                        Say "  COM $label $field$suffix=$valueText"

                        if ($label -eq 'Lead' -and $field -eq 'PeakUnits') {
                            $probe.LeadPeak = $valueText
                        }
                    } catch {
                        Report-ProbeError "COM $label $field" $_ $probe
                    }
                }

                if ($label -eq 'Lead') {
                    Measure-LeadDays $resource $probe
                }
            } catch {
                Report-ProbeError "COM Resource#$i" $_ $probe
            }
        }
    } catch {
        Report-ProbeError 'COM Resources' $_ $probe
    }

    foreach ($name in $resourceNames) {
        if (-not $found.ContainsKey($name)) {
            Say "  COM $name MISSING"
            $probe.Partial = $true
        }
    }

    Assert-Owned $state
}

function Invoke-ProjectFile($sent, $saved, $probe) {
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
        $probe.Phase = 'OPEN'

        try {
            if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
            $ok = Invoke-Named 'FileOpenEx' @(
                [IO.Path]::GetFullPath($sent), '0', 'MSProject.XML'
            ) @('Name','Merge','FormatID')
        } finally {
            # A failed import can still leave a newly created project open.
            if ($app.Projects.Count -gt $state.Before) {
                $p = $app.ActiveProject

                if ([string]$p.FullName -eq $state.OldName) {
                    $state.Project = $p
                    $state.Owned = $true
                }
            }
        }

        if ($ok -is [bool] -and -not $ok) {
            throw 'FileOpenEx failed.'
        }

        if ($app.Projects.Count -le $state.Before) {
            throw 'Project did not open the XML.'
        }

        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $state
        Say 'OPEN OK'

        $probe.Phase = 'COM'
        Measure-Project $state $probe

        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $state

        $probe.Phase = 'SAVE'
        $state.Saving = $true

        $ok = Invoke-Named 'FileSaveAs' @(
            [IO.Path]::GetFullPath($saved), 'MSProject.XML'
        ) @('Name','FormatID')

        if ($ok -is [bool] -and -not $ok) {
            throw 'FileSaveAs failed.'
        }

        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $state

        $probe.Phase = 'SAVE'
        if (-not [IO.File]::Exists($saved)) {
            throw 'XML output missing.'
        }

        Say 'SAVE OK'
        $probe.Phase = 'CLOSE'
    } finally {
        try {
            Close-Owned $state
        } finally {
            if ($state.Saving) {
                Protect-SavedXml $saved
            }
        }
    }

    $probe.Phase = 'READ'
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

        if ($field -in @('Units','PercentComplete','PeakUnits')) {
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
    }
}

function Get-AssignmentTotal($assignments, $field) {
    $ticks = [long]0

    foreach ($a in $assignments) {
        $value = Get-Leaf $a $field

        if ($value -eq '(none)' -or $value -eq '') {
            return '(none)'
        }

        try {
            $ticks += [Xml.XmlConvert]::ToTimeSpan($value).Ticks
        } catch {
            return '(invalid)'
        }
    }

    return [Xml.XmlConvert]::ToString([timespan]::FromTicks($ticks))
}

function Get-WorkHours($value) {
    if ($value -in @('(none)','(invalid)','')) { return '-' }

    try {
        $hours = [Xml.XmlConvert]::ToTimeSpan($value).TotalHours
        return $hours.ToString('0.###', $invariant)
    } catch {
        return '-'
    }
}

function Get-ResourceLabel($resource, $uid) {
    $name = Get-Leaf $resource 'Name'

    if ($name -ceq 'Lead') { return 'Lead' }
    if ($name -ceq 'Member') { return 'Member' }

    return "ResourceUID=$uid"
}

function Compare-Task($name, $x, $y, $before, $after, $oldResources, $newResources) {
    $t = $before[$name]
    $u = $after[$name]

    Say "[$name] SENT -> SAVED"

    if ($null -eq $t) { throw 'Sent task missing.' }
    if ($null -eq $u) { Say '  DIFF Task missing from saved XML' }

    Show-Fields $t $u $taskFields ''
    Show-Fields $t $u @('Summary','OutlineLevel','OutlineNumber') ''

    $old = Get-AssignmentMap $x $t
    $new = Get-AssignmentMap $y $u

    $oldCount = $old.Count
    $newCount = $new.Count
    $mark = if ($oldCount -eq $newCount) { 'SAME' } else { 'DIFF' }

    Say "  $mark AssigneeCount : $oldCount -> $newCount"

    $oldRows = @(Get-TaskAssignments $x $t)
    $newRows = @(Get-TaskAssignments $y $u)

    $mark = if ($oldRows.Count -eq $newRows.Count) { 'SAME' } else { 'DIFF' }
    Say "  $mark AssignmentRowCount : $($oldRows.Count) -> $($newRows.Count)"

    $keys = @(@($old.Keys) + @($new.Keys) | Sort-Object -Unique)
    $i = 0

    foreach ($key in $keys) {
        $i++
        $prefix = "Assignment$i/"

        $a = $old[$key]
        $b = $new[$key]

        $oldUid = Get-Leaf $a 'ResourceUID'
        $newUid = Get-Leaf $b 'ResourceUID'

        $sameResource = $old.ContainsKey($key) -and $new.ContainsKey($key) -and
                        $oldResources.ContainsKey($oldUid) -and
                        $newResources.ContainsKey($newUid)

        if ($sameResource) {
            $sameResource = (Get-Leaf $oldResources[$oldUid] 'Name') -ceq
                            (Get-Leaf $newResources[$newUid] 'Name')
        }

        $mark = if ($sameResource) { 'SAME' } else { 'DIFF' }

        $label = '(unknown)'

        if ($oldResources.ContainsKey($oldUid)) {
            $label = Get-ResourceLabel $oldResources[$oldUid] $oldUid
        } elseif ($newResources.ContainsKey($newUid)) {
            $label = Get-ResourceLabel $newResources[$newUid] $newUid
        }

        Say "  $mark ${prefix}ResourceUID : $oldUid -> $newUid ($label)"
        Show-Fields $a $b $assignmentFields $prefix
    }

    # Project can save placeholder rows with a nonpositive ResourceUID.
    # Log those rows separately from actual resource assignments.
    $placeholder = 0

    foreach ($a in $newRows) {
        $rid = Get-Leaf $a 'ResourceUID'

        if ($rid -match '^\d+$' -and [int]$rid -gt 0) { continue }

        $placeholder++
        Say "  SAVED Placeholder$placeholder/ResourceUID=$rid"
        Show-Fields $null $a $assignmentFields "Placeholder$placeholder/"
    }

    # This comparison exposes any child work added to the parent by Project.
    $oldReal = @(Get-RealAssignments $x $t)
    $newReal = @(Get-RealAssignments $y $u)

    foreach ($f in $workFields) {
        $sentTotal = Get-AssignmentTotal $oldReal $f
        $savedTotal = Get-AssignmentTotal $newReal $f
        $savedTask = Get-Leaf $u $f

        $same = (Get-Comparable $f $sentTotal) -ceq (Get-Comparable $f $savedTotal)
        $mark = if ($same) { 'SAME' } else { 'DIFF' }

        Say "  $mark DirectAssignments/$f : $sentTotal -> $savedTotal"

        $same = (Get-Comparable $f $savedTotal) -ceq (Get-Comparable $f $savedTask)
        $mark = if ($same) { 'SAME' } else { 'DIFF' }

        Say "  $mark SavedDirectAssignmentsToTask/$f : $savedTotal -> $savedTask"
    }
}

function Show-ProjectWork($x, $y, $probe) {
    Say '[PROJECT WORK]'

    $sentAssignments = @(
        foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
            $rid = Get-Leaf $a 'ResourceUID'
            if ($rid -match '^\d+$' -and [int]$rid -gt 0) { $a }
        }
    )

    $savedAssignments = @(
        foreach ($a in @(Get-Rows $y 'Assignments' 'Assignment')) {
            $rid = Get-Leaf $a 'ResourceUID'
            if ($rid -match '^\d+$' -and [int]$rid -gt 0) { $a }
        }
    )

    $projectTask = $null

    foreach ($t in @(Get-Rows $y 'Tasks' 'Task')) {
        if ((Get-Leaf $t 'UID') -eq '0') {
            $projectTask = $t
            break
        }
    }

    foreach ($f in $workFields) {
        $oldTotal = Get-AssignmentTotal $sentAssignments $f
        $newTotal = Get-AssignmentTotal $savedAssignments $f
        $summaryTotal = Get-Leaf $projectTask $f

        $same = (Get-Comparable $f $oldTotal) -ceq (Get-Comparable $f $newTotal)
        $mark = if ($same) { 'SAME' } else { 'DIFF' }

        Say "  $mark TotalAssignment/$f : $oldTotal -> $newTotal"
        Say "  XML ProjectSummaryTask UID=0 $f=$summaryTotal"
    }

    $oldWork = Get-AssignmentTotal $sentAssignments 'Work'
    $newWork = Get-AssignmentTotal $savedAssignments 'Work'
    $projectWork = Get-Leaf $projectTask 'Work'

    Say "  SENT total assignment work hours=$(Get-WorkHours $oldWork)"
    Say "  SAVED total assignment work hours=$(Get-WorkHours $newWork)"
    Say "  SAVED project summary work hours=$(Get-WorkHours $projectWork)"

    if ($null -ne $probe.ProjectWork) {
        $comMinutes = [Convert]::ToDouble($probe.ProjectWork, $invariant)
        $comHours = ($comMinutes / 60.0).ToString('0.###', $invariant)

        Say "  COM project total work minutes=$(Format-Number $comMinutes) hours=$comHours"
    } else {
        Say '  COM project total work=(unavailable)'
    }
}

function Show-Resources($y, $probe) {
    Say '[SAVED XML RESOURCES]'

    $resources = Get-ResourceMap $y
    $found = @{}

    foreach ($uid in @($resources.Keys | Sort-Object { [int]$_ })) {
        $r = $resources[$uid]
        $label = Get-ResourceLabel $r $uid

        $work = Get-Leaf $r 'Work'
        $peak = Get-Leaf $r 'PeakUnits'
        $over = Get-Leaf $r 'OverAllocated'

        if ($over -eq '(none)') {
            $over = Get-Leaf $r 'Overallocated'
        }

        Say "  XML $label UID=$uid Work=$work WorkHours=$(Get-WorkHours $work) PeakUnits=$peak OverAllocated=$over"

        if ($label -in $resourceNames) {
            $found[$label] = $true
        }

        if ($label -eq 'Lead' -and $peak -ne '(none)' -and $peak -ne '') {
            $probe.XmlLeadPeak = Get-Comparable 'PeakUnits' $peak
        }
    }

    foreach ($name in $resourceNames) {
        if (-not $found.ContainsKey($name)) {
            Say "  XML $name MISSING"
        }
    }
}

function Get-CompactDate($value, $normalTime) {
    if ($value -eq '(none)' -or $value -eq '') { return '-' }

    try {
        $date = Read-Date $value
        $text = $date.ToString('MM-dd', $invariant)

        if ($date.Year -ne 2026) {
            $text = $date.ToString('yyyy-MM-dd', $invariant)
        }

        if ($date.ToString('HH:mm:ss', $invariant) -ne $normalTime) {
            $text += $date.ToString('THH:mm:ss', $invariant)
        }

        return $text
    } catch {
        return '?'
    }
}

function Get-CompactRange($task) {
    if ($null -eq $task) { return '-' }

    $start = Get-CompactDate (Get-Leaf $task 'Start') '08:00:00'
    $finish = Get-CompactDate (Get-Leaf $task 'Finish') '17:00:00'

    return "$start..$finish"
}

function Get-CompactPercent($task) {
    $value = Get-Leaf $task 'PercentComplete'

    if ($value -eq '(none)' -or $value -eq '') { return '-' }

    return Get-Comparable 'PercentComplete' $value
}

function New-Result($job) {
    $row = [ordered]@{}

    foreach ($column in $columns) {
        $row[$column] = '-'
    }

    $row['Form'] = $job.Form
    $row['State'] = $job.State
    $row['Status'] = 'PENDING'

    return $row
}

function Set-TaskResult($row, $after) {
    $parent = $after['Design']
    $survey = $after['Survey']
    $drawing = $after['Drawing']

    $row['ParentDates'] = Get-CompactRange $parent
    $row['ParentPct'] = Get-CompactPercent $parent
    $row['ParentWorkH'] = Get-WorkHours (Get-Leaf $parent 'Work')

    $row['SurveyDates'] = Get-CompactRange $survey
    $row['SurveyPct'] = Get-CompactPercent $survey

    $row['DrawingDates'] = Get-CompactRange $drawing
    $row['DrawingPct'] = Get-CompactPercent $drawing
}

function Set-ProbeResult($row, $probe) {
    if ($null -ne $probe.LeadPeak) {
        $row['LeadPeak'] = $probe.LeadPeak
        Say "TABLE LeadPeak source=COM value=$($probe.LeadPeak)"
    } elseif ($null -ne $probe.XmlLeadPeak) {
        $row['LeadPeak'] = $probe.XmlLeadPeak
        Say "TABLE LeadPeak source=XML value=$($probe.XmlLeadPeak)"
    }

    foreach ($day in 6..10) {
        $short = '04-' + $day.ToString('00', $invariant)
        $key = "2026-$short"

        if ($probe.Days.ContainsKey($key)) {
            $row[$short] = Format-Number $probe.Days[$key]
        }
    }
}

function Compare-Trial($x, $y, $row, $probe) {
    $before = Get-TaskMap $x
    $after = Get-TaskMap $y
    $oldResources = Get-ResourceMap $x
    $newResources = Get-ResourceMap $y

    Set-TaskResult $row $after

    foreach ($name in $taskNames) {
        Compare-Task $name $x $y $before $after $oldResources $newResources
    }

    Show-ProjectWork $x $y $probe
    Show-Resources $y $probe
}

function Save-ResultTable($rows) {
    $lines = @($columns -join "`t")

    foreach ($row in $rows) {
        $values = @(
            foreach ($column in $columns) {
                [string]$row[$column]
            }
        )

        $lines += ($values -join "`t")
    }

    Set-Content -LiteralPath $tablePath -Value $lines -Encoding UTF8
}

function Show-ResultTable($rows) {
    Say ''
    Say 'RESULTS: saved task dates, percent complete and work'
    Say 'ParentWorkH is in hours. LeadPeak uses COM with saved XML as fallback.'
    Say 'The five daily columns contain Lead work in minutes. A dash means unavailable.'
    Say 'N=not started, C1=Survey complete, C2=Drawing in progress, ALL=complete.'

    $display = @(
        foreach ($row in $rows) {
            [pscustomobject]$row
        }
    )

    if ($display.Count -gt 0) {
        $text = $display |
            Format-Table -Property $columns -AutoSize |
            Out-String -Width 300

        foreach ($line in @($text.TrimEnd() -split '\r?\n')) {
            Say $line
        }
    }
}

$jobs = @(Get-Jobs)
if ($jobs.Count -ne 12) { throw 'Expected exactly 12 jobs.' }

try {
    Say 'MSP trial 25: summary and child assignments'
    Say 'P1=normal assigned, P2=normal unassigned, P3=wide assigned, P4=wide unassigned'
    Say 'Task work fields are omitted from sent XML. Assignment work is explicit.'
    Say 'The wide parent has 88 hours of duration. Its C2 progress is 64/88 hours.'
    Say 'SAME and DIFF describe observations. A difference is an experiment result.'
    Say 'COM measurement errors are logged separately and produce PARTIAL status.'

    $app = New-Object -ComObject MSProject.Application
    $started = -not $running

    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false

    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    foreach ($job in $jobs) {
        $tag = $job.Tag
        $row = New-Result $job
        $probe = New-Probe

        Say ''
        Say "================ FILE $tag ================"
        Say "FORM=$($job.Form) STATE=$($job.State) wide=$($job.Wide) parentAssigned=$($job.Assigned)"

        try {
            $specs = @(Get-TaskSpecs $job)

            if ($specs.Count -ne 3) {
                throw 'Expected exactly three task specifications.'
            }

            $x = New-TrialXml $job $specs
            Test-SentXml $x $job $specs

            $sent = Join-Path $OutputDir "$tag-sent.xml"
            $saved = Join-Path $OutputDir "$tag-saved.xml"

            if ([IO.File]::Exists($sent) -or [IO.File]::Exists($saved)) {
                throw 'Trial XML file already exists.'
            }

            Save-CleanXml $x $sent

            # Validate the actual serialized XML before Project reads it.
            $x = Read-Xml $sent
            Test-SentXml $x $job $specs

            Say 'FIXTURE OK'

            $y = Invoke-ProjectFile $sent $saved $probe

            $probe.Phase = 'COMPARE'
            Compare-Trial $x $y $row $probe

            if ($probe.Partial) {
                $row['Status'] = 'PARTIAL'
            } else {
                $row['Status'] = 'OK'
            }
        } catch {
            $failure = $_

            switch ($probe.Phase) {
                'OPEN' {
                    $row['Status'] = 'REFUSED'
                    Say "REFUSED ${tag}: Project did not accept the XML import."
                }

                'SAVE' {
                    $row['Status'] = 'SAVE_FAILED'
                    Say "SAVE REFUSED OR FAILED $tag"
                }

                'OWNERSHIP' {
                    $row['Status'] = 'OWNERSHIP'
                    Say "OWNERSHIP CHECK FAILED $tag"
                }

                default {
                    $row['Status'] = "NG_$($probe.Phase)"
                }
            }

            Report-Failure "FILE $tag phase=$($probe.Phase)" $failure
        } finally {
            Set-ProbeResult $row $probe
            $results += ,$row

            Say "FILE $tag STATUS=$($row['Status'])"

            # Preserve completed observations even if a later import fails.
            try {
                Save-ResultTable $results
            } catch {
                Report-Failure 'Save intermediate table' $_
            }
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

try {
    Save-ResultTable $results
    Show-ResultTable $results

    $okCount = @($results | Where-Object { $_['Status'] -eq 'OK' }).Count
    $partialCount = @($results | Where-Object { $_['Status'] -eq 'PARTIAL' }).Count
    $refusedCount = @($results | Where-Object { $_['Status'] -eq 'REFUSED' }).Count

    Say "SUMMARY attempted=$($results.Count)/12 OK=$okCount PARTIAL=$partialCount REFUSED=$refusedCount"

    if ($results.Count -ne 12) {
        $exitCode = 1
        Say 'NG: Some files were not attempted.'
    }
} catch {
    Report-Failure 'Final result table' $_
}

if ($exitCode -ne 0) {
    Say 'NG: see individual files'
} elseif ($partialCount -gt 0) {
    Say 'PARTIAL: see COM measurement errors'
} else {
    Say 'OK'
}

exit $exitCode
