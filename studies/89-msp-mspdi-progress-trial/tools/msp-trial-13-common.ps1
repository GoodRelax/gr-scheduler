#Requires -Version 5.1
# Shared by trials 13, 14 and 15. Dot-source this file.
# This is a design simulator, not an implementation or a report of a run.
# All dates are local wall times. No installed modules are required.
#
# Decisions where the supplied text does not give a complete wire format:
# - Use the requested MSP namespace. EX-15 for a new GRS document differs.
# - Use pj12 fields, SaveVersion 12, and no project summary on generated input.
# - Use EX-12 working time between the exported endpoints for Duration.
# - Count remaining working minutes after Stop, as stated in chapter 7.
#   A known planned resume does not delete calendar minutes from EX-12.
# - Write ActualDuration with an actual start, and RemainingDuration for
#   exhausted plans. The latter follows the trial README export proposal.
# - Round percent to the nearest integer, ties away from zero, then cap at 99.
# - An exhausted plan ends at the end of the next working date, including
#   a short working date. The decided chapter 10 takes precedence over the
#   earlier short-plan proposal in the trial README.
# - The old missing-Stop algorithm is absent from the supplied material.
#   An estimate based on duration or percent is separately marked INFO.
# - Cost input is the chapter 7 amount as written in currency units.
#   Raw XML and live COM values are kept separately. No adaptive rescaling.
# - All ordinary beta assignments have exactly four children. Units 0.5
#   represents an existing Units value, not a new beta default.
# - A comparison difference is a finding, not a failed file operation.

$ErrorActionPreference = 'Stop'
$script:inv = [Globalization.CultureInfo]::InvariantCulture
$script:ns = 'http://schemas.microsoft.com/project'
$script:none = '(none)'
$script:groups = New-Object System.Collections.ArrayList
$script:app = $null
$script:started = $false
$script:bad = $false
$script:logFile = $null
$script:tableFile = $null
$script:oldAlerts = $null
$script:haveAlerts = $false
$script:trialNumber = 0
$script:privateNames = @()
$script:session = $null
$script:costID = '188743786'

$taskOrder = 'UID','GUID','ID','Name','Active','Manual','Type','IsNull','CreateDate','Contact','WBS','WBSLevel','OutlineNumber','OutlineLevel','Priority','Start','Finish','Duration','ManualStart','ManualFinish','ManualDuration','DurationFormat','Work','Stop','Resume','ResumeValid','EffortDriven','Recurring','OverAllocated','Estimated','Milestone','Summary','DisplayAsSummary','Critical','IsSubproject','IsSubprojectReadOnly','SubprojectName','ExternalTask','ExternalTaskProject','EarlyStart','EarlyFinish','LateStart','LateFinish','StartVariance','FinishVariance','WorkVariance','FreeSlack','TotalSlack','StartSlack','FinishSlack','FixedCost','FixedCostAccrual','PercentComplete','PercentWorkComplete','Cost','OvertimeCost','OvertimeWork','ActualStart','ActualFinish','ActualDuration','ActualCost','ActualOvertimeCost','ActualWork','ActualOvertimeWork','RegularWork','RemainingDuration','RemainingCost','RemainingWork'
$taskOrder += 'RemainingOvertimeCost','RemainingOvertimeWork','ACWP','CV','ConstraintType','CalendarUID','ConstraintDate','Deadline','LevelAssignments','LevelingCanSplit','LevelingDelay','LevelingDelayFormat','PredecessorLink','ExtendedAttribute','Baseline','OutlineCode','IsPublished','StatusManager','CommitmentStart','CommitmentFinish','CommitmentType','TimephasedData'
$assignOrder = 'UID','GUID','TaskUID','ResourceUID','PercentWorkComplete','ActualCost','ActualFinish','ActualOvertimeCost','ActualOvertimeWork','ActualStart','ActualWork','ACWP','Confirmed','Cost','CostRateTable','RateScale','CostVariance','CV','Delay','Finish','FinishVariance','WorkVariance','HasFixedRateUnits','FixedMaterial','LevelingDelay','LevelingDelayFormat','LinkedFields','Milestone','Notes','Overallocated','OvertimeCost','OvertimeWork','PeakUnits','RegularWork','RemainingCost','RemainingOvertimeCost','RemainingOvertimeWork','RemainingWork','ResponsePending','Start','Stop','Resume','StartVariance','Units','UpdateNeeded','VAC','Work'
$assignOrder += 'WorkContour','WorkVariance','ExtendedAttribute','Baseline','TimephasedData'
$script:sequence = @{
    Project = @('SaveVersion','Name','Title','ScheduleFromStart','StartDate','FinishDate','CalendarUID','DefaultStartTime','DefaultFinishTime','MinutesPerDay','MinutesPerWeek','DaysPerMonth','ExtendedAttributes','Calendars','Tasks','Resources','Assignments')
    Calendars = @('Calendar')
    Calendar = @('UID','Name','IsBaseCalendar','BaseCalendarUID','WeekDays','Exceptions')
    WeekDays = @('WeekDay')
    WeekDay = @('DayType','DayWorking','TimePeriod','WorkingTimes')
    WorkingTimes = @('WorkingTime')
    WorkingTime = @('FromTime','ToTime')
    Exceptions = @('Exception')
    Exception = @('EnteredByOccurrences','TimePeriod','Occurrences','Name','Type','DayWorking','WorkingTimes')
    TimePeriod = @('FromDate','ToDate')
    Tasks = @('Task')
    Task = $taskOrder
    PredecessorLink = @('PredecessorUID','Type','CrossProject','CrossProjectName','LinkLag','LagFormat')
    Baseline = @('Number','Interim','Start','Finish','Duration','DurationFormat','EstimatedDuration','Work','Cost')
    Resources = @('Resource')
    Resource = @('UID','ID','Name','Type','IsNull','MaxUnits','StandardRate','StandardRateFormat','OvertimeRate','OvertimeRateFormat','CostPerUse','CalendarUID')
    Assignments = @('Assignment')
    Assignment = $assignOrder
    ExtendedAttributes = @('ExtendedAttribute')
    ExtendedAttribute = @('FieldID','FieldName','Alias','Value')
}
$script:taskFields = @('UID','ID','Name','Active','Manual','Type','IsNull','WBS','OutlineNumber','OutlineLevel','Start','Finish','Duration','DurationFormat','ManualStart','ManualFinish','ManualDuration','Stop','Resume','ResumeValid','ActualStart','ActualFinish','PercentComplete','ActualDuration','RemainingDuration','ConstraintType','ConstraintDate','Deadline','Milestone','Summary','Recurring','Estimated','ExternalTask','EffortDriven','Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost','OvertimeWork','ActualOvertimeWork','RemainingOvertimeWork','OvertimeCost','ActualOvertimeCost','RemainingOvertimeCost','PercentWorkComplete')
$script:assignmentFields = @('UID','TaskUID','ResourceUID','Units','Start','Finish','ActualStart','ActualFinish','Stop','Resume','Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost','PercentWorkComplete','OvertimeWork','ActualOvertimeWork','RemainingOvertimeWork','OvertimeCost','ActualOvertimeCost','RemainingOvertimeCost')
$script:moneyFields = @('Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost')
$script:readFields = @('readState','readActualStart','readActualStop','readPlannedResume','readActualFinish','readStart','readFinish')

function Format-Number($Value) {
    if ($null -eq $Value) { return $null }
    if ($Value -is [string]) { return $Value }
    return [Convert]::ToString($Value, $script:inv)
}

function Format-DateValue($Value) {
    if ($null -eq $Value) { return $null }
    return ([datetime]$Value).ToString('yyyy-MM-ddTHH:mm:ss', $script:inv)
}

function Convert-TrialDate($Value, $End = $false) {
    if ($null -eq $Value -or "$Value" -eq '0' -or "$Value" -eq '') { return $null }
    if ($Value -is [datetime]) { return $Value }
    $v = [string]$Value
    if ($v -match '^\d{1,2}(T\d{2}:\d{2})?$') {
        $parts = $v.Split('T')
        $clock = if ($End) { '17:00' } else { '08:00' }
        if ($parts.Count -gt 1) { $clock = $parts[1] }
        $v = '2026-04-' + ([int]$parts[0]).ToString('00', $script:inv) + 'T' + $clock + ':00'
    }
    return [datetime]::ParseExact($v, 'yyyy-MM-ddTHH:mm:ss', $script:inv)
}

function Convert-XmlDate($Value) {
    if ([string]::IsNullOrWhiteSpace([string]$Value)) { return $null }
    $d = [datetime]::MinValue
    $formats = [string[]]@('yyyy-MM-ddTHH:mm:ss','yyyy-MM-ddTHH:mm:ss.FFFFFFF','yyyy-MM-ddTHH:mm')
    if ([datetime]::TryParseExact([string]$Value, $formats, $script:inv, [Globalization.DateTimeStyles]::None, [ref]$d)) { return $d }
    return $null
}

function Format-Minutes($Value) {
    $seconds = [long][math]::Round(([double]$Value * 60), 0, [MidpointRounding]::AwayFromZero)
    if ($seconds -lt 0) { throw 'Negative duration.' }
    $h = [long][math]::Floor($seconds / 3600)
    $m = [long][math]::Floor(($seconds % 3600) / 60)
    $s = $seconds % 60
    return "PT${h}H${m}M${s}S"
}

function Convert-DurationMinutes($Value) {
    if ([string]::IsNullOrWhiteSpace([string]$Value)) { return $null }
    try { return [Xml.XmlConvert]::ToTimeSpan([string]$Value).TotalMinutes }
    catch { return $null }
}

function Get-Comparable($Value) {
    if ($null -eq $Value) { return $script:none }
    if ($Value -is [datetime]) { return (Format-DateValue $Value) }
    $s = Format-Number $Value
    if ($s -match '^(-?)P(?:\d+D)?T') {
        try { return 'duration=' + [Xml.XmlConvert]::ToTimeSpan($s).Ticks }
        catch { return $s }
    }
    if ($s -match '^[+-]?\d+(?:\.\d+)?$') {
        $num = [decimal]0
        if ([decimal]::TryParse($s, [Globalization.NumberStyles]::Number, $script:inv, [ref]$num)) {
            return $num.ToString('G29', $script:inv)
        }
    }
    if ($s -match '^\d{4}-\d\d-\d\dT') {
        $d = Convert-XmlDate $s
        if ($null -ne $d) { return $d.ToString('yyyy-MM-ddTHH:mm:ss.FFFFFFF', $script:inv) }
    }
    return $s
}

function Get-RecordText($Value) {
    if ($null -eq $Value) { return $script:none }
    if ($Value -is [datetime]) { return (Format-DateValue $Value) }
    $s = Format-Number $Value
    if ($s -match '(?i)(?:[a-z]:[\\/]|\\\\|file:/|https?://)') { return '(redacted)' }
    return ($s -replace '[\t\r\n]', ' ')
}

function Write-TrialLog($Text) {
    if ($null -eq $script:logFile) { return }
    for ($attempt = 0; $attempt -lt 25; $attempt++) {
        try {
            [IO.File]::AppendAllText($script:logFile, "$Text`r`n", $script:utf8)
            return
        } catch {
            if ($attempt -eq 24) { throw }
            Start-Sleep -Milliseconds 200
        }
    }
}

function Write-TrialFailure($Label, $Record) {
    $line = $Record.InvocationInfo.ScriptLineNumber
    $ex = $Record.Exception.GetBaseException()
    $hr = $ex.HResult.ToString('X8', $script:inv)
    Write-TrialLog "FAIL $Label line=$line type=$($ex.GetType().Name) hresult=$hr"
}

function Write-Check($Case, $Field, $Expected, $Sent, $Saved, $Promised = $false, $Row = $null) {
    $kind = $Case.Kind
    if (-not $Promised) { $kind = 'info' }
    if ($kind -eq 'info') {
        $result = 'INFO'
    } elseif ((Get-Comparable $Expected) -ceq (Get-Comparable $Saved)) {
        $result = 'SAME'
    } else {
        $result = 'DIFF'
        $script:differences++
    }
    if (-not $Row) { $Row = $Case.Row }
    $items = @($Case.Code, $Row, $kind, $Field, $Expected, $Sent, $Saved, $result)
    $cells = foreach ($item in $items) { Get-RecordText $item }
    [IO.File]::AppendAllText($script:tableFile, (($cells -join "`t") + "`r`n"), $script:utf8)
}

function New-TrialCalendar($Special = $false) {
    $week = @{}
    foreach ($dayNumber in 0..6) {
        if ($dayNumber -in @(0,6)) { $week[$dayNumber] = @() }
        else { $week[$dayNumber] = @(480,720,780,1020) }
    }
    $cal = @{ Week = $week; Changes = @{}; Exceptions = @() }
    if ($Special) {
        $cal.Exceptions = @(
            @{ First = 13; Last = 13; Times = @(); Name = 'Holiday' }
            @{ First = 14; Last = 14; Times = @(480,720); Name = 'Morning' }
            @{ First = 16; Last = 17; Times = @(); Name = 'TwoDays' }
        )
        foreach ($exception in $cal.Exceptions) {
            foreach ($dayNumber in $exception.First..$exception.Last) {
                $date = Convert-TrialDate $dayNumber
                $cal.Changes[$date.ToString('yyyy-MM-dd', $script:inv)] = $exception.Times
            }
        }
    }
    return $cal
}

function Get-WorkingTime($Calendar, [datetime]$From, $To, $Mode = 'minutes', $Amount = 0) {
    # Intervals are half-open. Next includes the current instant if working.
    # EndNextDate starts searching on the following calendar date.
    $day = $From.Date
    if ($Mode -eq 'EndNextDate') { $day = $day.AddDays(1) }
    if ($Mode -eq 'minutes' -and ($null -eq $To -or $To -lt $From)) { throw 'Bad time range.' }
    if ($Mode -eq 'add' -and $Amount -le 0) { return $From }
    $total = 0.0
    for ($guard = 0; $guard -lt 37000; $guard++) {
        if ($Mode -eq 'minutes' -and $day -gt $To) { return $total }
        $key = $day.ToString('yyyy-MM-dd', $script:inv)
        $spans = $Calendar.Week[[int]$day.DayOfWeek]
        if ($Calendar.Changes.ContainsKey($key)) { $spans = $Calendar.Changes[$key] }
        if ($Mode -eq 'EndNextDate' -and $spans.Count -gt 0) {
            return $day.AddMinutes($spans[$spans.Count - 1])
        }
        for ($i = 0; $i -lt $spans.Count; $i += 2) {
            $a = $day.AddMinutes($spans[$i])
            $b = $day.AddMinutes($spans[$i + 1])
            if ($a -lt $From) { $a = $From }
            if ($Mode -eq 'minutes' -and $b -gt $To) { $b = $To }
            if ($b -le $a) { continue }
            if ($Mode -eq 'next') { return $a }
            $length = ($b - $a).TotalMinutes
            if ($Mode -eq 'add') {
                if ($Amount -le $length) { return $a.AddMinutes($Amount) }
                $Amount -= $length
            } elseif ($Mode -eq 'minutes') { $total += $length }
        }
        $day = $day.AddDays(1)
    }
    throw 'No working time in search range.'
}

function New-TrialPerson($Units = $null, $Hours = $null, $Rate = 5000, $Label = 'Worker') {
    if ($null -eq $Units) { $Units = 1 }
    return @{ Units = [decimal]$Units; Hours = $Hours; Rate = [decimal]$Rate; Label = $Label }
}

function New-TrialCase($Code, $PlanStart, $PlanFinish, $ActualStart = 0, $ActualStop = 0, $PlannedResume = 0, $Suspended = 0, $ActualFinish = 0, $People = @(), $Options = @{}) {
    $c = @{
        Code = $Code
        Row = '5/10/11/12'
        Kind = 'spec'
        PlanStart = Convert-TrialDate $PlanStart
        PlanFinish = Convert-TrialDate $PlanFinish $true
        ActualStart = Convert-TrialDate $ActualStart
        ActualStop = Convert-TrialDate $ActualStop $true
        PlannedResume = Convert-TrialDate $PlannedResume
        Suspended = [bool]$Suspended
        ActualFinish = Convert-TrialDate $ActualFinish $true
        People = @($People)
        Options = $Options
        Variant = 0
        Post = $false
        Expected = @{}
        Assign = @()
        Resources = @()
    }
    foreach ($key in @('Row','Kind','Variant','Post')) {
        if ($Options.ContainsKey($key)) { $c[$key] = $Options[$key] }
    }
    return $c
}

function Add-TrialGroup($Label, $Cases, $Calendar = $null, $Native = $false) {
    if ($null -eq $Calendar) { $Calendar = New-TrialCalendar }
    $g = @{ Label = $Label; Cases = @($Cases); Calendar = $Calendar; Native = $Native }
    [void]$script:groups.Add($g)
}

function Set-TrialAmounts($Map, $Done, $Left, $ActualCost, $RemainingCost) {
    $Map.Work = Format-Minutes ($Done + $Left)
    $Map.ActualWork = Format-Minutes $Done
    $Map.RemainingWork = Format-Minutes $Left
    $Map.Cost = Format-Number ($ActualCost + $RemainingCost)
    $Map.ActualCost = Format-Number $ActualCost
    $Map.RemainingCost = Format-Number $RemainingCost
}

function New-TrialModel($Case, $Calendar, $Index, $Counters) {
    # The sole conversion from date facts and assignee facts to wire values.
    $c = $Case
    $opt = $c.Options
    $start = $c.PlanStart
    $finish = $c.PlanFinish
    $asDate = $c.ActualStart
    $afDate = $c.ActualFinish
    $stopDate = $c.ActualStop
    $resumeDate = $null
    $state = 'notStarted'
    $done = 0.0
    $left = 0.0
    $exhausted = $false
    if ($null -ne $asDate) { $start = $asDate }
    if ($null -ne $afDate) {
        $finish = $afDate
        $state = 'complete'
        $done = Get-WorkingTime $Calendar $start $finish
    } elseif ($null -ne $asDate) {
        if ($null -eq $stopDate) { throw 'Missing actual stop in case facts.' }
        $state = 'inProgress'
        if ($stopDate -ge $finish) {
            $finish = Get-WorkingTime $Calendar $stopDate $null 'EndNextDate'
            $exhausted = $true
        }
        $done = Get-WorkingTime $Calendar $asDate $stopDate
        $left = Get-WorkingTime $Calendar $stopDate $finish
        if ($c.Suspended) {
            if ($null -eq $c.PlannedResume) { $state = 'suspendedUnknown' }
            else { $state = 'suspendedKnown'; $resumeDate = $c.PlannedResume }
        } else {
            $resumeDate = Get-WorkingTime $Calendar $stopDate $null 'next'
        }
    } else {
        $left = Get-WorkingTime $Calendar $start $finish
    }
    $duration = Get-WorkingTime $Calendar $start $finish
    $pct = 0
    if ($null -ne $afDate) { $pct = 100 }
    elseif (($done + $left) -gt 0) {
        $pct = [int][math]::Min(99.0, [math]::Round((100.0 * $done / ($done + $left)), 0, [MidpointRounding]::AwayFromZero))
    }
    $type = 0
    if ($opt.ContainsKey('Type')) { $type = $opt.Type }
    $level = 1
    $outline = [string]$Index
    if ($opt.ContainsKey('Level')) { $level = $opt.Level }
    if ($opt.ContainsKey('Outline')) { $outline = $opt.Outline }
    $t = @{
        UID = $Index; ID = $Index; Name = $c.Code; Type = $type
        WBS = $outline; OutlineNumber = $outline; OutlineLevel = $level
        Start = Format-DateValue $start
        Finish = Format-DateValue $finish
        Duration = Format-Minutes $duration
        DurationFormat = 7
        Milestone = [int][bool]$opt.Milestone
        Summary = [int][bool]$opt.Summary
        PercentComplete = $pct
        ConstraintType = 2
        ConstraintDate = Format-DateValue $start
    }
    if ($null -ne $asDate) {
        $t.ActualStart = Format-DateValue $asDate
        $t.ActualDuration = Format-Minutes $done
    }
    if ($null -ne $afDate) { $t.ActualFinish = Format-DateValue $afDate }
    if ($null -ne $stopDate -and $null -eq $afDate) {
        $t.Stop = Format-DateValue $stopDate
        $t.ResumeValid = [int]($c.Suspended -and $null -ne $c.PlannedResume)
        if ($null -ne $resumeDate) { $t.Resume = Format-DateValue $resumeDate }
    }
    if ($exhausted) { $t.RemainingDuration = Format-Minutes $left }
    if ($opt.ContainsKey('Deadline')) { $t.Deadline = Format-DateValue (Convert-TrialDate $opt.Deadline $true) }
    if ($opt.ContainsKey('Link')) {
        $link = $opt.Link
        $t.PredecessorLink = @{ PredecessorUID = $link[0]; Type = $link[1]; LinkLag = $link[2]; LagFormat = 7 }
    }
    if ($opt.ContainsKey('Base')) {
        $bs = Convert-TrialDate $opt.Base[0]
        $bf = Convert-TrialDate $opt.Base[1] $true
        $t.Baseline = @{
            Number = 0; Start = Format-DateValue $bs; Finish = Format-DateValue $bf
            Duration = Format-Minutes (Get-WorkingTime $Calendar $bs $bf)
            DurationFormat = 7
        }
    }
    if ($opt.ContainsKey('Contract')) {
        $t.ExtendedAttribute = @{ FieldID = $script:costID; Value = Format-Number $opt.Contract }
    }
    $sumDone = [decimal]0
    $sumLeft = [decimal]0
    $sumActualCost = [decimal]0
    $sumRemainingCost = [decimal]0
    $c.Assign = @()
    $c.Resources = @()
    foreach ($person in @($c.People)) {
        $Counters.Resource++
        $rid = $Counters.Resource
        $r = @{ UID = $rid; ID = $rid; Name = "$($person.Label) $($c.Code)"; Type = 1 }
        if ($c.Post) {
            $r.StandardRate = Format-Number $person.Rate
            $r.StandardRateFormat = 2
        }
        $c.Resources += $r
        if ($c.Variant -eq 3) { continue }
        $Counters.Assignment++
        $a = @{ UID = $Counters.Assignment; TaskUID = $Index; ResourceUID = $rid; Units = Format-Number $person.Units }
        if ($c.Post -or $c.Variant -in @(1,2)) {
            $a.Start = $t.Start
            $a.Finish = $t.Finish
            foreach ($name in @('ActualStart','ActualFinish','Stop','Resume')) {
                if ($t.ContainsKey($name)) { $a[$name] = $t[$name] }
            }
        }
        if ($c.Post) {
            $hours = [decimal]0
            if ($null -ne $person.Hours) { $hours = [decimal]$person.Hours }
            $actualMinutes = $hours * 60
            $remainingMinutes = [decimal]$left * $person.Units
            $ac = $hours * $person.Rate
            $rc = $remainingMinutes * $person.Rate / 60
            if ($actualMinutes -eq 0 -and $null -ne $stopDate -and $null -eq $afDate) {
                $remainingStart = Get-WorkingTime $Calendar $stopDate $null 'next'
                if ($null -ne $c.PlannedResume) { $remainingStart = $c.PlannedResume }
                $a.Start = Format-DateValue $remainingStart
                foreach ($name in @('ActualStart','ActualFinish','Stop','Resume')) { $a.Remove($name) }
            }
            if ($script:trialNumber -in @(17,18)) {
                # MSPDI monetary amounts use hundredths of a currency unit.
                # Scale before aggregation. StandardRate stays unchanged.
                $ac *= [decimal]100
                $rc *= [decimal]100
            }
            Set-TrialAmounts $a $actualMinutes $remainingMinutes $ac $rc
            $sumDone += $actualMinutes
            $sumLeft += $remainingMinutes
            $sumActualCost += $ac
            $sumRemainingCost += $rc
        } elseif ($c.Variant -eq 2) {
            $a.ActualWork = Format-Minutes ($done * $person.Units)
            $a.RemainingWork = Format-Minutes ($left * $person.Units)
            $a.Work = Format-Minutes (($done + $left) * $person.Units)
        }
        $c.Assign += $a
    }
    if ($c.Post) { Set-TrialAmounts $t $sumDone $sumLeft $sumActualCost $sumRemainingCost }
    $c.Expected = @{
        readState = $state
        readActualStart = Format-DateValue $asDate
        readActualStop = Format-DateValue $stopDate
        readPlannedResume = Format-DateValue $c.PlannedResume
        readActualFinish = Format-DateValue $afDate
        readStart = Format-DateValue $start
        readFinish = Format-DateValue $finish
    }
    $c.UID = $Index
    $c.Task = $t
    $c.FinishValue = $finish
    $c.StartValue = $start
    $c.Done = $done
    $c.Left = $left
    if ($opt.ContainsKey('Example')) {
        # Independent literals from chapter 7, including the control case.
        $example = $opt.Example
        $literal = @{}
        Set-TrialAmounts $literal ($example[1] * 60) ($example[2] * 60) $example[4] ($example[3] - $example[4])
        $literal.Work = Format-Minutes ($example[0] * 60)
        foreach ($name in $script:moneyFields) {
            if ((Get-Comparable $literal[$name]) -cne (Get-Comparable $t[$name])) { throw 'Chapter 7 example mismatch.' }
        }
    }
    if ($opt.ContainsKey('Odd')) { Set-OddInput $c }
}

function Convert-ClockText($Minute) {
    $h = [int][math]::Floor($Minute / 60)
    $m = [int]($Minute % 60)
    return $h.ToString('00', $script:inv) + ':' + $m.ToString('00', $script:inv) + ':00'
}

function New-WorkingTimes($Spans) {
    $rows = @()
    for ($j = 0; $j -lt $Spans.Count; $j += 2) {
        $rows += @{ FromTime = Convert-ClockText $Spans[$j]; ToTime = Convert-ClockText $Spans[$j + 1] }
    }
    return @{ WorkingTime = $rows }
}

function New-CalendarMap($Calendar) {
    $days = @()
    foreach ($i in 0..6) {
        $spans = $Calendar.Week[$i]
        $d = @{ DayType = ($i + 1); DayWorking = [int]($spans.Count -gt 0) }
        if ($spans.Count -gt 0) { $d.WorkingTimes = New-WorkingTimes $spans }
        $days += $d
    }
    $map = @{ UID = 1; Name = 'GRS'; IsBaseCalendar = 1; BaseCalendarUID = -1; WeekDays = @{ WeekDay = $days } }
    $exceptions = @()
    foreach ($x in @($Calendar.Exceptions)) {
        $a = (Convert-TrialDate $x.First).Date
        $b = (Convert-TrialDate $x.Last).Date.AddHours(23).AddMinutes(59)
        $e = @{
            EnteredByOccurrences = 0
            TimePeriod = @{ FromDate = Format-DateValue $a; ToDate = Format-DateValue $b }
            Occurrences = 1; Name = $x.Name; Type = 1
            DayWorking = [int]($x.Times.Count -gt 0)
        }
        if ($x.Times.Count -gt 0) { $e.WorkingTimes = New-WorkingTimes $x.Times }
        $exceptions += $e
    }
    if ($exceptions.Count -gt 0) { $map.Exceptions = @{ Exception = $exceptions } }
    return $map
}

function Add-OrderedElement($Document, $Parent, $Tag, $Data) {
    # Every generated element comes through this function.
    $node = $Document.CreateElement($Tag, $script:ns)
    [void]$Parent.AppendChild($node)
    if ($Data -is [Collections.IDictionary]) {
        if (-not $script:sequence.ContainsKey($Tag)) { throw 'Unknown container.' }
        $order = $script:sequence[$Tag]
        foreach ($key in $Data.Keys) {
            if ($order -cnotcontains $key) { throw 'Unknown XML child.' }
        }
        $seen = @{}
        foreach ($key in $order) {
            if ($seen.ContainsKey($key)) { continue }
            $seen[$key] = $true
            if (-not $Data.Contains($key) -or $null -eq $Data[$key]) { continue }
            foreach ($value in @($Data[$key])) {
                if ($null -ne $value) { Add-OrderedElement $Document $node $key $value }
            }
        }
    } else {
        $node.InnerText = Format-Number $Data
    }
}

function New-SentProject($Group, $Path) {
    $counter = @{ Resource = 0; Assignment = 0 }
    $tasks = @()
    $resources = @()
    $assignments = @()
    $index = 0
    $firstDate = $null
    $lastDate = $null
    $contract = $false
    foreach ($c in @($Group.Cases)) {
        $index++
        New-TrialModel $c $Group.Calendar $index $counter
        $tasks += $c.Task
        if ($c.Options.ContainsKey('ExtraTask')) { $tasks += $c.Options.ExtraTask }
        $resources += @($c.Resources)
        $assignments += @($c.Assign)
        if ($c.Options.ContainsKey('Contract')) { $contract = $true }
        if ($null -eq $firstDate -or $c.StartValue -lt $firstDate) { $firstDate = $c.StartValue }
        if ($null -eq $lastDate -or $c.FinishValue -gt $lastDate) { $lastDate = $c.FinishValue }
    }
    $project = @{
        SaveVersion = 12; Name = $Group.Label; ScheduleFromStart = 1
        StartDate = Format-DateValue $firstDate
        FinishDate = Format-DateValue $lastDate
        CalendarUID = 1; DefaultStartTime = '08:00:00'; DefaultFinishTime = '17:00:00'
        MinutesPerDay = 480; MinutesPerWeek = 2400; DaysPerMonth = 20
        Calendars = @{ Calendar = New-CalendarMap $Group.Calendar }
        Tasks = @{ Task = $tasks }
    }
    if ($resources.Count -gt 0) { $project.Resources = @{ Resource = $resources } }
    if ($assignments.Count -gt 0) { $project.Assignments = @{ Assignment = $assignments } }
    if ($contract) {
        $project.ExtendedAttributes = @{ ExtendedAttribute = @{ FieldID = $script:costID; FieldName = 'Cost1' } }
    }
    $doc = New-Object Xml.XmlDocument
    $doc.XmlResolver = $null
    [void]$doc.AppendChild($doc.CreateXmlDeclaration('1.0','utf-8',$null))
    if ($script:trialNumber -eq 17) { Set-Trial17Project $Group $project }
    if ($script:trialNumber -eq 18) { Set-Trial18Project $Group $project }
    Add-OrderedElement $doc $doc 'Project' $project
    $doc.Save($Path)
}

function Read-TrialXml($Path) {
    $doc = New-Object Xml.XmlDocument
    $doc.XmlResolver = $null
    $doc.PreserveWhitespace = $true
    $doc.Load($Path)
    return ,$doc
}

function Get-ChildRows($Node, $Name) {
    if ($null -eq $Node) { return }
    foreach ($child in @($Node.ChildNodes)) {
        if ($child.NodeType -eq [Xml.XmlNodeType]::Element -and $child.LocalName -ceq $Name) {
            Write-Output -NoEnumerate $child
        }
    }
}

function Get-ChildNode($Node, $Name) {
    if ($null -eq $Node) { return $null }
    return $Node.SelectSingleNode("./*[local-name()='$Name']")
}

function Get-TrialLeaf($Node, $Name) {
    $child = Get-ChildNode $Node $Name
    if ($null -eq $child) { return $null }
    return $child.InnerText
}

function Find-ChildByValue($Parent, $Tag, $Field, $Value) {
    foreach ($n in @(Get-ChildRows $Parent $Tag)) {
        if ((Get-TrialLeaf $n $Field) -ceq [string]$Value) { return $n }
    }
    return $null
}

function Get-ProjectRows($Doc, $Section, $Tag) {
    $container = Get-ChildNode $Doc.DocumentElement $Section
    Get-ChildRows $container $Tag
}

function Find-TaskNode($Doc, $Case) {
    $container = Get-ChildNode $Doc.DocumentElement 'Tasks'
    if ($Case.Code -eq 'M21') { return (Find-ChildByValue $container 'Task' 'UID' '0') }
    if ($Case.Code -eq 'M08') {
        foreach ($n in @(Get-ChildRows $container 'Task')) {
            if ((Get-TrialLeaf $n 'IsNull') -in @('1','true')) { return $n }
        }
        return $null
    }
    $node = Find-ChildByValue $container 'Task' 'Name' $Case.Code
    if ($null -ne $node) { return $node }
    if ($Case.Kind -ne 'info' -and $null -ne $Case.UID) {
        return (Find-ChildByValue $container 'Task' 'UID' $Case.UID)
    }
    return $null
}

function Get-AssignmentMap($Doc, $TaskNode) {
    $map = @{}
    if ($null -eq $TaskNode) { return $map }
    $uid = Get-TrialLeaf $TaskNode 'UID'
    foreach ($a in @(Get-ProjectRows $Doc 'Assignments' 'Assignment')) {
        if ((Get-TrialLeaf $a 'TaskUID') -cne $uid) { continue }
        $key = [string](Get-TrialLeaf $a 'ResourceUID')
        if ($map.ContainsKey($key)) { $key += '#' + (Get-TrialLeaf $a 'UID') }
        $map[$key] = $a
    }
    return $map
}

function Get-XmlClockMinutes($Text) {
    $span = [timespan]::Zero
    if ([timespan]::TryParse([string]$Text, $script:inv, [ref]$span)) { return $span.TotalMinutes }
    return $null
}

function Get-XmlSpans($Day) {
    $spans = @()
    if ((Get-TrialLeaf $Day 'DayWorking') -in @('0','false')) { return ,$spans }
    $times = Get-ChildNode $Day 'WorkingTimes'
    foreach ($w in @(Get-ChildRows $times 'WorkingTime')) {
        $a = Get-XmlClockMinutes (Get-TrialLeaf $w 'FromTime')
        $b = Get-XmlClockMinutes (Get-TrialLeaf $w 'ToTime')
        if ($null -ne $a -and $null -ne $b -and $b -gt $a) { $spans += @($a,$b) }
    }
    return ,$spans
}

function Get-XmlCalendar($Doc, $Fallback) {
    $cal = New-TrialCalendar
    $uid = Get-TrialLeaf $Doc.DocumentElement 'CalendarUID'
    $container = Get-ChildNode $Doc.DocumentElement 'Calendars'
    $node = Find-ChildByValue $container 'Calendar' 'UID' $uid
    if ($null -eq $node) { return $Fallback }
    $week = Get-ChildNode $node 'WeekDays'
    foreach ($d in @(Get-ChildRows $week 'WeekDay')) {
        $number = [int](Get-TrialLeaf $d 'DayType')
        if ($number -ge 1 -and $number -le 7) {
            $cal.Week[($number - 1)] = Get-XmlSpans $d
        }
    }
    $exceptions = Get-ChildNode $node 'Exceptions'
    $all = @(Get-ChildRows $exceptions 'Exception')
    foreach ($d in @(Get-ChildRows $week 'WeekDay')) {
        if ((Get-TrialLeaf $d 'DayType') -eq '0') { $all += $d }
    }
    foreach ($e in $all) {
        $period = Get-ChildNode $e 'TimePeriod'
        $a = Convert-XmlDate (Get-TrialLeaf $period 'FromDate')
        $b = Convert-XmlDate (Get-TrialLeaf $period 'ToDate')
        if ($null -eq $a -or $null -eq $b -or ($b - $a).TotalDays -gt 3660) { continue }
        $spans = Get-XmlSpans $e
        for ($d = $a.Date; $d -le $b.Date; $d = $d.AddDays(1)) {
            $cal.Changes[$d.ToString('yyyy-MM-dd', $script:inv)] = $spans
        }
    }
    return $cal
}

function Get-DocumentDecision($Doc, $Calendar) {
    # Only safe, finite inputs from these trials reach this reader.
    $seen = @{}
    $levels = @{}
    foreach ($t in @(Get-ProjectRows $Doc 'Tasks' 'Task')) {
        $uid = Get-TrialLeaf $t 'UID'
        if ($uid -eq '0' -or (Get-TrialLeaf $t 'IsNull') -in @('1','true')) { continue }
        if ($null -ne $uid -and $seen.ContainsKey($uid)) { return 'rejectDuplicateUID' }
        if ($null -ne $uid) { $seen[$uid] = $true }
        $level = 1
        $raw = Get-TrialLeaf $t 'OutlineLevel'
        if ($null -ne $raw -and $raw -match '^\d+$') { $level = [int]$raw }
        if ($level -gt 1 -and -not $levels.ContainsKey(($level - 1))) { return 'rejectMissingParent' }
        foreach ($key in @($levels.Keys)) { if ($key -ge $level) { $levels.Remove($key) } }
        $r = Read-TrialMeaning $t $Calendar
        if ($r.readState -ne 'skip') { $levels[$level] = $true }
    }
    return 'accept'
}

function Read-TrialMeaning($Task, $Calendar) {
    $r = @{
        readState = 'missing'; readActualStart = $null; readActualStop = $null
        readPlannedResume = $null; readActualFinish = $null
        readStart = $null; readFinish = $null; Estimate = $false
    }
    if ($null -eq $Task) { return $r }
    if ((Get-TrialLeaf $Task 'UID') -eq '0' -or (Get-TrialLeaf $Task 'IsNull') -in @('1','true')) {
        $r.readState = 'passthrough'
        return $r
    }
    $r.readState = 'skip'
    $dates = @{}
    foreach ($key in @('Start','Finish','ActualStart','ActualFinish','Stop','Resume')) {
        $wire = Get-TrialLeaf $Task $key
        $dates[$key] = Convert-XmlDate $wire
        if ($null -ne $wire -and $null -eq $dates[$key]) { return $r }
    }
    $s = $dates.Start
    $f = $dates.Finish
    $a = $dates.ActualStart
    $b = $dates.ActualFinish
    $stopDate = $dates.Stop
    $resumeDate = $dates.Resume
    if ($null -eq $s -or $null -eq $f -or $f -lt $s) { return $r }
    $pct = 0
    $ptext = Get-TrialLeaf $Task 'PercentComplete'
    $validPct = [int]::TryParse([string]$ptext, [Globalization.NumberStyles]::Integer, $script:inv, [ref]$pct)
    if (-not $validPct -or $pct -lt 0 -or $pct -gt 100) { $pct = 0 }
    if ($null -eq $a -and ($null -ne $b -or $null -ne $stopDate -or $pct -ge 1)) { $a = $s }
    if ($null -ne $b -and $b -lt $a) { return $r }
    if ($null -eq $b -and $null -ne $stopDate -and $stopDate -lt $a) { return $r }
    $duration = Convert-DurationMinutes (Get-TrialLeaf $Task 'Duration')
    if ($null -ne $a -and $null -eq $b -and (Get-TrialLeaf $Task 'Milestone') -in @('1','true') -and ($duration -eq 0 -or $s -eq $f)) { return $r }
    $r.readStart = Format-DateValue $s
    $r.readFinish = Format-DateValue $f
    $r.readActualStart = Format-DateValue $a
    if ($null -ne $b) {
        $r.readState = 'complete'
        $r.readActualFinish = Format-DateValue $b
        return $r
    }
    if ($null -eq $a) { $r.readState = 'notStarted'; return $r }
    $r.readState = 'inProgress'
    $hasStop = $null -ne $stopDate
    if (-not $hasStop) {
        $r.Estimate = $true
        $minutes = Convert-DurationMinutes (Get-TrialLeaf $Task 'ActualDuration')
        if ($null -eq $minutes -and $null -ne $duration -and $pct -gt 0) {
            $minutes = [math]::Round(($duration * $pct / 100.0), 0, [MidpointRounding]::AwayFromZero)
        }
        if ($null -ne $minutes -and $minutes -ge 0 -and $minutes -le 5256000) {
            $stopDate = Get-WorkingTime $Calendar $a $null 'add' $minutes
        }
    }
    $r.readActualStop = Format-DateValue $stopDate
    # README section 6. Test presence before using a fallback Stop.
    if ($hasStop -and $null -ne $resumeDate) {
        $next = Get-WorkingTime $Calendar $stopDate $null 'next'
        if ($resumeDate -gt $next) {
            $r.readState = 'suspendedKnown'
            $r.readPlannedResume = Format-DateValue $resumeDate
        }
    } elseif ($hasStop -and $null -eq $resumeDate) {
        if ((Get-TrialLeaf $Task 'ResumeValid') -in @('0','false')) { $r.readState = 'suspendedUnknown' }
    } elseif (-not $hasStop -and $null -ne $resumeDate) {
        # No rule is supplied for Resume alone. Do not assert a state.
        $r.readState = 'unspecifiedResumeOnly'
    }
    return $r
}

function Get-RealAssignmentCount($Map) {
    $count = 0
    foreach ($key in @($Map.Keys)) {
        if ($key -notmatch '^-65535(?:#|$)') { $count++ }
    }
    return $count
}

function Get-MissingLinkCount($Doc, $Task) {
    $count = 0
    $tasks = Get-ChildNode $Doc.DocumentElement 'Tasks'
    foreach ($link in @(Get-ChildRows $Task 'PredecessorLink')) {
        $uid = Get-TrialLeaf $link 'PredecessorUID'
        if ($null -eq (Find-ChildByValue $tasks 'Task' 'UID' $uid)) { $count++ }
    }
    return $count
}

function Compare-TrialCase($Case, $SentDoc, $SavedDoc, $SentCalendar, $SavedCalendar, $SentDecision, $SavedDecision) {
    $c = $Case
    $s = Find-TaskNode $SentDoc $c
    $r = Find-TaskNode $SavedDoc $c
    $model = $c.Task
    if ($null -eq $model) { $model = @{} }
    $presentS = [int]($null -ne $s)
    $presentR = [int]($null -ne $r)
    Write-Check $c 'taskPresent' 1 $presentS $presentR $true
    foreach ($field in $script:taskFields) {
        $expected = $model[$field]
        $promised = $model.ContainsKey($field)
        if ($field -eq 'ActualDuration' -and $null -ne $c.Done) {
            $expected = Format-Minutes $c.Done
            $promised = $true
        }
        if ($field -eq 'RemainingDuration' -and $null -ne $c.Left) {
            $expected = Format-Minutes $c.Left
            $promised = $true
        }
        Write-Check $c $field $expected (Get-TrialLeaf $s $field) (Get-TrialLeaf $r $field) $promised
    }
    $sm = Get-AssignmentMap $SentDoc $s
    $rm = Get-AssignmentMap $SavedDoc $r
    $expectedAssignments = @{}
    foreach ($a in @($c.Assign)) {
        if ($null -ne $a) { $expectedAssignments[[string]$a.ResourceUID] = $a }
    }
    $peopleCount = @($c.People).Count
    Write-Check $c 'assigneeCount' $peopleCount (Get-RealAssignmentCount $sm) (Get-RealAssignmentCount $rm) $true '5/10/EX-14'
    $keys = @(@($sm.Keys) + @($rm.Keys) + @($expectedAssignments.Keys) | Sort-Object -Unique)
    foreach ($key in $keys) {
        $a = $expectedAssignments[$key]
        if ($null -eq $a) { $a = @{} }
        foreach ($field in $script:assignmentFields) {
            $x = Get-TrialLeaf $sm[$key] $field
            $y = Get-TrialLeaf $rm[$key] $field
            Write-Check $c "Assignment[$key]/$field" $a[$field] $x $y ($a.ContainsKey($field))
        }
    }
    foreach ($resource in @($c.Resources)) {
        if ($null -eq $resource) { continue }
        $key = [string]$resource.UID
        $sr = Find-ChildByValue (Get-ChildNode $SentDoc.DocumentElement 'Resources') 'Resource' 'UID' $key
        $rr = Find-ChildByValue (Get-ChildNode $SavedDoc.DocumentElement 'Resources') 'Resource' 'UID' $key
        $resourceFields = @('UID','Name','Type','StandardRate','StandardRateFormat','OvertimeRate')
        if ($script:trialNumber -eq 18) { $resourceFields += 'AccrueAt' }
        foreach ($field in $resourceFields) {
            Write-Check $c "Resource[$key]/$field" $resource[$field] (Get-TrialLeaf $sr $field) (Get-TrialLeaf $rr $field) ($resource.ContainsKey($field))
        }
    }
    $sb = Find-ChildByValue $s 'Baseline' 'Number' '0'
    $rb = Find-ChildByValue $r 'Baseline' 'Number' '0'
    $base = $model.Baseline
    if ($base -isnot [Collections.IDictionary]) { $base = @{} }
    foreach ($field in @('Number','Start','Finish','Duration','Work','Cost')) {
        Write-Check $c "Baseline0/$field" $base[$field] (Get-TrialLeaf $sb $field) (Get-TrialLeaf $rb $field) ($base.ContainsKey($field)) '10/Baseline0'
    }
    $bn1 = @((Get-ChildRows $s 'Baseline') | ForEach-Object { Get-TrialLeaf $_ 'Number' })
    $bn2 = @((Get-ChildRows $r 'Baseline') | ForEach-Object { Get-TrialLeaf $_ 'Number' })
    if ($bn1.Count -gt 0 -or $bn2.Count -gt 0) {
        Write-Check $c 'baselineNumbers' '0' ($bn1 -join ',') ($bn2 -join ',') ($base.Count -gt 0) '10/Baseline0'
    }
    foreach ($field in @('Start','Finish')) {
        Write-Check $c "readBaseline$field" $base[$field] (Get-TrialLeaf $sb $field) (Get-TrialLeaf $rb $field) ($base.Count -gt 0) '10/Baseline0'
    }
    $sl = Get-ChildNode $s 'PredecessorLink'
    $rl = Get-ChildNode $r 'PredecessorLink'
    $link = $model.PredecessorLink
    if ($null -eq $link) { $link = @{} }
    if ($null -ne $sl -or $null -ne $rl -or $link.Count -gt 0) {
        foreach ($field in @('PredecessorUID','Type','LinkLag','LagFormat')) {
            Write-Check $c "PredecessorLink/$field" $link[$field] (Get-TrialLeaf $sl $field) (Get-TrialLeaf $rl $field) ($link.ContainsKey($field))
        }
        Write-Check $c 'readRemovedLinks' $null (Get-MissingLinkCount $SentDoc $s) (Get-MissingLinkCount $SavedDoc $r) $false '5/missingPredecessor'
    }
    if ($c.Post) {
        $se = Find-ChildByValue $s 'ExtendedAttribute' 'FieldID' $script:costID
        $re = Find-ChildByValue $r 'ExtendedAttribute' 'FieldID' $script:costID
        $sd = Find-ChildByValue (Get-ChildNode $SentDoc.DocumentElement 'ExtendedAttributes') 'ExtendedAttribute' 'FieldID' $script:costID
        $rd = Find-ChildByValue (Get-ChildNode $SavedDoc.DocumentElement 'ExtendedAttributes') 'ExtendedAttribute' 'FieldID' $script:costID
        $hasContract = $c.Options.ContainsKey('Contract')
        Write-Check $c 'Cost1/definitionFieldID' $script:costID (Get-TrialLeaf $sd 'FieldID') (Get-TrialLeaf $rd 'FieldID') $hasContract '7/EX-8'
        Write-Check $c 'Cost1/definitionName' $null (Get-TrialLeaf $sd 'FieldName') (Get-TrialLeaf $rd 'FieldName') $false '7/EX-8'
        Write-Check $c 'Cost1/FieldID' $script:costID (Get-TrialLeaf $se 'FieldID') (Get-TrialLeaf $re 'FieldID') $hasContract '7/EX-8'
        Write-Check $c 'Cost1/Value' $c.Options.Contract (Get-TrialLeaf $se 'Value') (Get-TrialLeaf $re 'Value') $hasContract '7/EX-8'
    }
    $before = Read-TrialMeaning $s $SentCalendar
    $after = Read-TrialMeaning $r $SavedCalendar
    if ($SentDecision -ne 'accept') { $before.readState = $SentDecision }
    if ($SavedDecision -ne 'accept') { $after.readState = $SavedDecision }
    foreach ($field in $script:readFields) {
        $expected = $c.Expected[$field]
        if ($c.Kind -eq 'info') { $expected = $before[$field] }
        $promised = $true
        if ($field -eq 'readActualStop' -and $after.Estimate) { $promised = $false }
        if ($field -eq 'readState' -and $after.readState -eq 'unspecifiedResumeOnly') { $promised = $false }
        Write-Check $c $field $expected $before[$field] $after[$field] $promised '5/10/11/README6'
    }
    if ($before.Estimate -or $after.Estimate) {
        Write-Check $c 'readStopEstimated' $null $before.Estimate $after.Estimate $false '5/missingStop'
    }
    if ($null -ne $c.PlanStart) {
        Write-Check $c 'originalPlanStart' (Format-DateValue $c.PlanStart) $before.readStart $after.readStart $false '10/planReplacement'
        Write-Check $c 'originalPlanFinish' (Format-DateValue $c.PlanFinish) $before.readFinish $after.readFinish $false '10/planReplacement'
    }
    if ($c.Kind -eq 'info') {
        Write-Check $c 'readDocument' $SentDecision $SentDecision $SavedDecision $false '5/document'
    }
    if ($script:trialNumber -eq 17) {
        Compare-Trial17Details $c $SentDoc $SavedDoc $sm $rm
    }
    if ($script:trialNumber -eq 15) {
        $shape = $c.Shape
        Write-Check $c 'nativeSetup' $null $shape $shape $false '5/native'
        if ($c.Code -eq 'M07') {
            $v = Get-TrialLeaf $s 'Recurring'
            if ($v -notin @('1','true')) { Write-TrialLog 'UNAVAILABLE M07 native recurring flag absent' }
        }
        if ($c.Code -eq 'M17') {
            $v = Get-TrialLeaf $s 'ExternalTask'
            if ($v -notin @('1','true')) { Write-TrialLog 'UNAVAILABLE M17 native external flag absent' }
        }
        if ($c.Code -eq 'M08' -and $null -eq $s) { Write-TrialLog 'UNAVAILABLE M08 native null row absent' }
    }
}

function Compare-TrialDocuments($Group, $SentPath, $SavedPath) {
    $sent = Read-TrialXml $SentPath
    $saved = Read-TrialXml $SavedPath
    $sc = Get-XmlCalendar $sent $Group.Calendar
    $rc = Get-XmlCalendar $saved $Group.Calendar
    $sd = Get-DocumentDecision $sent $sc
    $rd = Get-DocumentDecision $saved $rc
    foreach ($c in @($Group.Cases)) {
        try { Compare-TrialCase $c $sent $saved $sc $rc $sd $rd }
        catch {
            $script:bad = $true
            Write-TrialFailure "compare $($Group.Label) $($c.Code)" $_
        }
    }
    if ($Group.Calendar.Exceptions.Count -gt 0) {
        $c = $Group.Cases[0]
        $sCal = Find-ChildByValue (Get-ChildNode $sent.DocumentElement 'Calendars') 'Calendar' 'UID' (Get-TrialLeaf $sent.DocumentElement 'CalendarUID')
        $rCal = Find-ChildByValue (Get-ChildNode $saved.DocumentElement 'Calendars') 'Calendar' 'UID' (Get-TrialLeaf $saved.DocumentElement 'CalendarUID')
        $sentEx = Get-ChildNode $sCal 'Exceptions'
        $savedEx = Get-ChildNode $rCal 'Exceptions'
        foreach ($x in @($Group.Calendar.Exceptions)) {
            $a = Find-ChildByValue $sentEx 'Exception' 'Name' $x.Name
            $b = Find-ChildByValue $savedEx 'Exception' 'Name' $x.Name
            foreach ($field in @('Type','Occurrences','EnteredByOccurrences','DayWorking')) {
                $expect = Get-TrialLeaf $a $field
                Write-Check $c "Calendar/$($x.Name)/$field" $expect $expect (Get-TrialLeaf $b $field) $true 'EX-13'
            }
            foreach ($field in @('FromDate','ToDate')) {
                $expect = Get-TrialLeaf (Get-ChildNode $a 'TimePeriod') $field
                $actual = Get-TrialLeaf (Get-ChildNode $b 'TimePeriod') $field
                Write-Check $c "Calendar/$($x.Name)/$field" $expect $expect $actual $true 'EX-7/13'
            }
            foreach ($n in $x.First..$x.Last) {
                $d = (Convert-TrialDate $n).Date
                $expectedMinutes = Get-WorkingTime $Group.Calendar $d $d.AddDays(1)
                $sentMinutes = Get-WorkingTime $sc $d $d.AddDays(1)
                $savedMinutes = Get-WorkingTime $rc $d $d.AddDays(1)
                Write-Check $c "Calendar/day$n/minutes" $expectedMinutes $sentMinutes $savedMinutes $true 'EX-12/13'
            }
        }
    }
}

function Protect-TrialXml($Path) {
    if (-not [IO.File]::Exists($Path)) { return }
    $doc = Read-TrialXml $Path
    $privateTags = @('Author','LastAuthor','LastSavedBy','Manager','Company','StatusManager','UserName','User','CreatedBy','ModifiedBy','NTAccount','WindowsAccount','EmailAddress','Email','Hyperlink','HyperlinkAddress','HyperlinkSubAddress','Address','Path','FullName','ServerURL','ProjectServerURL','ExternalTaskProject','SubprojectName','CrossProjectName','Contact','Owner','OwnerName','ResourceOwner','Account')
    $nodes = @($doc.SelectNodes('//*'))
    foreach ($n in $nodes) {
        if ($n.LocalName -in $privateTags) {
            $n.InnerText = ''
            continue
        }
        foreach ($attr in @($n.Attributes)) {
            if ($attr.Name -eq 'xmlns' -or $attr.Prefix -eq 'xmlns') { continue }
            if ($attr.LocalName -in $privateTags -or $attr.Value -match '(?i)([a-z]:[\\/]|\\\\|file:/|https?://)') { $attr.Value = '' }
            foreach ($identity in $script:privateNames) {
                if ($identity.Length -gt 0 -and $attr.Value.IndexOf($identity, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $attr.Value = '' }
            }
        }
        if ($null -ne $n.SelectSingleNode('./*')) { continue }
        $value = $n.InnerText
        if ($value -match '(?i)([a-z]:[\\/]|\\\\|file:/|https?://|[^\s@]+@[^\s@]+\.[^\s@]+)') {
            $n.InnerText = ''
            continue
        }
        foreach ($identity in $script:privateNames) {
            if ($identity.Length -eq 0) { continue }
            if ($value -ieq $identity -or ($identity.Length -ge 3 -and $value -match ('(?i)(?<![a-z0-9])' + [regex]::Escape($identity) + '(?![a-z0-9])'))) {
                $n.InnerText = ''
                break
            }
        }
    }
    foreach ($n in @($doc.SelectNodes('//comment()|//processing-instruction()'))) { [void]$n.ParentNode.RemoveChild($n) }
    $doc.Save($Path)
}

function Invoke-ProjectNamed($Name, $Values, $Names) {
    $plain = New-Object 'object[]' $Values.Count
    for ($i = 0; $i -lt $Values.Count; $i++) { $plain[$i] = [string]$Values[$i] }
    return $script:app.GetType().InvokeMember($Name, [Reflection.BindingFlags]::InvokeMethod, $null, $script:app, $plain, $null, $null, [string[]]$Names)
}

function Get-ProjectIdentity($Project) {
    if ($null -eq $Project) { return $null }
    $ptr = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($Project)
    try { return $ptr.ToInt64().ToString($script:inv) }
    finally { [void][Runtime.InteropServices.Marshal]::Release($ptr) }
}

function Get-AbsoluteProjectName($Project) {
    if ($null -eq $Project) { return $null }
    try {
        $name = [string]$Project.FullName
        # Project gives an XML project a FullName without folder and extension.
        if (-not [IO.Path]::IsPathRooted($name)) { return $name }
        return [IO.Path]::GetFullPath($name)
    } catch { return $null }
}

function Test-TrialPath($Left, $Right) {
    if (-not $Left -or -not $Right) { return $false }
    if (-not [IO.Path]::IsPathRooted($Left)) { $Right = [IO.Path]::GetFileNameWithoutExtension($Right) }
    return [string]::Equals($Left, $Right, [StringComparison]::OrdinalIgnoreCase)
}

function Start-ProjectSession($Sent, $Saved) {
    $protected = @{}
    foreach ($p in @($script:app.Projects)) {
        if ($null -eq $p) { continue }
        $id = Get-ProjectIdentity $p
        $protected[$id] = $p
        $full = Get-AbsoluteProjectName $p
        if ((Test-TrialPath $full $Sent) -or (Test-TrialPath $full $Saved)) { throw 'Target already open.' }
    }
    $script:session = @{
        Protected = $protected; Sent = $Sent; Saved = $Saved
        Owned = @{}; Before = $script:app.Projects.Count
    }
}

function Test-OwnedProject($Project) {
    if ($null -eq $script:session -or $null -eq $Project) { return $false }
    $id = Get-ProjectIdentity $Project
    if ($script:session.Protected.ContainsKey($id)) { return $false }
    if ($script:session.Owned.ContainsKey($id)) { return $true }
    $path = Get-AbsoluteProjectName $Project
    return ((Test-TrialPath $path $script:session.Sent) -or (Test-TrialPath $path $script:session.Saved))
}

function Assert-ActiveProject($Project, $RequiredPath = $null) {
    if (-not (Test-OwnedProject $Project)) { throw 'Project ownership check failed.' }
    $active = $script:app.ActiveProject
    if ((Get-ProjectIdentity $active) -cne (Get-ProjectIdentity $Project)) { throw 'Active project changed.' }
    $full = Get-AbsoluteProjectName $active
    $isKnown = $script:session.Owned.ContainsKey((Get-ProjectIdentity $active))
    if ($RequiredPath -and -not $isKnown -and $full -ne $RequiredPath -and -not (Test-TrialPath $full $RequiredPath)) { throw 'Active project path mismatch.' }
    if (-not (Test-OwnedProject $active)) { throw 'Active project is not owned.' }
}

function Register-ActiveProject($RequiredPath) {
    $p = $script:app.ActiveProject
    Assert-ActiveProject $p $RequiredPath
    $script:session.Owned[(Get-ProjectIdentity $p)] = $p
    return $p
}

function Open-TrialProject($Path) {
    $count = $script:app.Projects.Count
    if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
    $result = Invoke-ProjectNamed 'FileOpenEx' @($Path, '0', 'MSProject.XML') @('Name','Merge','FormatID')
    if ($result -is [bool] -and -not $result) { throw 'FileOpenEx returned false.' }
    if ($script:app.Projects.Count -le $count) { throw 'No new project.' }
    return (Register-ActiveProject $Path)
}

function Save-TrialProject($Project, $Path) {
    Assert-ActiveProject $Project
    if ([IO.File]::Exists($Path)) { throw 'Target already exists.' }
    $result = Invoke-ProjectNamed 'FileSaveAs' @($Path, 'MSProject.XML') @('Name','FormatID')
    if ($result -is [bool] -and -not $result) { throw 'FileSaveAs returned false.' }
    if (-not [IO.File]::Exists($Path)) { throw 'Save did not create XML.' }
    Assert-ActiveProject $Project
}

function New-OwnedProject($Path) {
    $before = $script:app.Projects.Count
    $result = $script:app.FileNew()
    $p = $script:app.ActiveProject
    if ($result -is [bool] -and -not $result) { throw 'FileNew returned false.' }
    if ($null -eq $p -or $script:app.Projects.Count -le $before) { throw 'New project not identified.' }
    $id = Get-ProjectIdentity $p
    if ($script:session.Protected.ContainsKey($id)) { throw 'FileNew selected an existing project.' }
    if ($p.Tasks.Count -ne 0) { throw 'New project is not empty.' }
    if ((Get-ProjectIdentity $script:app.ActiveProject) -cne $id) { throw 'New project changed.' }
    if ([IO.File]::Exists($Path)) { throw 'New project target exists.' }
    $result = Invoke-ProjectNamed 'FileSaveAs' @($Path, 'MSProject.XML') @('Name','FormatID')
    if ($result -is [bool] -and -not $result) { throw 'Initial save failed.' }
    if (-not [IO.File]::Exists($Path)) { throw 'Initial XML missing.' }
    if ((Get-ProjectIdentity $script:app.ActiveProject) -cne $id) { throw 'New project identity changed.' }
    # FileNew gave this project and it was not open before, so it is ours even if its name did not change.
    $script:session.Owned[$id] = $p
    return $p
}

function Close-OwnedProject($Project) {
    if (-not (Test-OwnedProject $Project)) { throw 'Refusing to close unrelated project.' }
    $id = Get-ProjectIdentity $Project
    $name = Get-AbsoluteProjectName $Project
    $active = $script:app.ActiveProject
    if ((Get-ProjectIdentity $active) -cne $id) { $Project.Activate() | Out-Null }
    Assert-ActiveProject $Project $name
    $count = $script:app.Projects.Count
    $result = $script:app.FileCloseEx(0)
    if ($result -is [bool] -and -not $result) { throw 'FileCloseEx returned false.' }
    if ($script:app.Projects.Count -ge $count) { throw 'Project was not closed.' }
    $script:session.Owned.Remove($id)
}

function Close-TrialSession {
    if ($null -eq $script:session) { return }
    # Recover an owned project even after a partially successful COM call.
    foreach ($p in @($script:app.Projects)) {
        if ($null -eq $p) { continue }
        try {
            if (Test-OwnedProject $p) { Close-OwnedProject $p }
        } catch {
            $script:bad = $true
            Write-TrialFailure 'close' $_
        }
    }
    $script:session = $null
}

function Get-LiveNumber($Object, $Property) {
    try {
        $value = $Object.$Property
        if ($null -eq $value) { return $null }
        if ($value -is [string]) {
            $number = [decimal]0
            if ([decimal]::TryParse($value, [Globalization.NumberStyles]::Number, $script:inv, [ref]$number)) { return $number }
            return '(NA)'
        }
        if ($value -is [datetime]) { return (Format-DateValue $value) }
        return [decimal]$value
    } catch { return '(unreadable)' }
}

function Write-LiveValues($Case, $Object, $Prefix, $Model, $Fields) {
    if ($script:trialNumber -eq 18) {
        if ($Prefix -eq 'Task') { $Fields += @('FixedCost','FixedCostAccrual','RemainingOvertimeCost') }
        if ($Prefix.StartsWith('Assignment[')) { $Fields += 'RemainingOvertimeCost' }
        if ($Prefix.StartsWith('Resource[')) { $Fields += 'AccrueAt' }
    }
    $pieces = @()
    foreach ($field in $Fields) {
        $value = Get-LiveNumber $Object $field
        $pieces += "$field=$(Get-RecordText $value)"
        $expected = $Model[$field]
        $promised = $Model.ContainsKey($field)
        $wire = $expected
        if ($field -match 'Work$' -and $null -ne $expected) { $expected = Convert-DurationMinutes $expected }
        if ($field -eq 'Cost1') {
            $expected = $Case.Options.Contract
            $wire = $expected
            $promised = $Case.Options.ContainsKey('Contract')
        }
        if ($script:trialNumber -in @(17,18) -and $promised -and $null -ne $expected) {
            # Retain the XML wire amount in the sent column. Live COM costs
            # are compared in currency units and durations in minutes.
            if ($field -in @('Cost','ActualCost','RemainingCost','Cost1') -or
                ($script:trialNumber -eq 18 -and $field -in @('FixedCost','OvertimeCost','ActualOvertimeCost','RemainingOvertimeCost'))) {
                $expected = [decimal]::Parse([string]$wire, $script:inv) / [decimal]100
            } elseif ($field -eq 'Duration') {
                $expected = Convert-DurationMinutes $wire
            }
        }
        if ($script:trialNumber -eq 18 -and $Case.Wire18.ContainsKey($Prefix)) {
            # Retain calculated expectations for deliberately omitted costs.
            # The sent column and wire/live ratios use actual wire presence.
            $wire = $Case.Wire18[$Prefix][$field]
        }
        if ($value -is [string] -and $value -like '(*') { $promised = $false }
        Write-Check $Case "$Prefix/live/$field" $expected $wire $value $promised '7/COM'
        if ($field -match 'Cost$|^Cost1$|^StandardRate$' -and $value -is [decimal] -and $value -ne 0 -and $null -ne $wire) {
            $scale = [decimal]$wire / $value
            $pieces += "$field-wire/live=$(Format-Number $scale)"
            Write-Check $Case "$Prefix/wireToLive/$field" $null $wire $scale $false '7/scale'
        }
    }
    Write-TrialLog "$($Case.Code) $Prefix $($pieces -join ' ')"
}

function Write-PostLive($Project, $Group) {
    Assert-ActiveProject $Project
    Write-TrialLog 'COM work is in minutes. Costs and rates are raw live values.'
    foreach ($c in @($Group.Cases)) {
        $task = $null
        foreach ($item in @($Project.Tasks)) {
            if ($null -ne $item -and $item.Name -ceq $c.Code) { $task = $item; break }
        }
        if ($null -eq $task) { Write-TrialLog "$($c.Code) live task missing"; continue }
        Write-LiveValues $c $task 'Task' $c.Task @('Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost','Cost1','OvertimeWork','ActualOvertimeWork','OvertimeCost','ActualOvertimeCost','PercentComplete','Duration')
        foreach ($a in @($task.Assignments)) {
            if ($null -eq $a) { continue }
            $rid = Get-LiveNumber $a 'ResourceUniqueID'
            $am = @{}
            foreach ($item in @($c.Assign)) {
                if ([string]$item.ResourceUID -eq [string]$rid) { $am = $item; break }
            }
            Write-LiveValues $c $a "Assignment[$rid]" $am @('Units','Work','ActualWork','RemainingWork','Cost','ActualCost','RemainingCost','OvertimeWork','ActualOvertimeWork','OvertimeCost','ActualOvertimeCost')
        }
        foreach ($r in @($Project.Resources)) {
            if ($null -eq $r) { continue }
            foreach ($expectedResource in @($c.Resources)) {
                if ([string]$r.UniqueID -eq [string]$expectedResource.UID) {
                    Write-LiveValues $c $r "Resource[$($r.UniqueID)]" $expectedResource @('StandardRate','OvertimeRate')
                }
            }
        }
    }
}

function Invoke-TrialGroup($Group, $Directory) {
    $label = $Group.Label
    $sentPath = [IO.Path]::Combine($Directory, "$label-sent.xml")
    $savedPath = [IO.Path]::Combine($Directory, "$label-saved.xml")
    $stage = 'prepare'
    Write-TrialLog "BEGIN $label-sent.xml $label-saved.xml"
    try {
        Start-ProjectSession $sentPath $savedPath
        if ($Group.Native) {
            $stage = 'native-create'
            $p = New-OwnedProject (Join-Path $Directory "$label-seed.xml")
            $stage = 'native-edit'
            Set-NativeShapes $p $Group
            Assert-ActiveProject $p $sentPath
            $stage = 'native-save'
            # FileSave refuses an XML project, so the filled project is saved under its own name.
            Save-TrialProject $p $sentPath
            Close-OwnedProject $p
            Protect-TrialXml $sentPath
            $testDoc = Read-TrialXml $sentPath
            if (@(Get-ProjectRows $testDoc 'Tasks' 'Task').Count -lt 2) { throw 'Native source contains no tasks.' }
        } else {
            $stage = 'generate'
            New-SentProject $Group $sentPath
        }
        $stage = 'open'
        $p = Open-TrialProject $sentPath
        if ($script:trialNumber -eq 14 -or ($script:trialNumber -in @(17,18) -and $Group.Cases[0].Post)) {
            $stage = 'live'
            try { Write-PostLive $p $Group }
            catch { $script:bad = $true; Write-TrialFailure "$label live" $_ }
        }
        $stage = 'save'
        Save-TrialProject $p $savedPath
        $stage = 'close'
        Close-OwnedProject $p
        $stage = 'privacy'
        Protect-TrialXml $savedPath
        $stage = 'compare'
        Compare-TrialDocuments $Group $sentPath $savedPath
        Write-TrialLog "END $label"
    } catch {
        $script:bad = $true
        Write-TrialFailure "$label $stage" $_
        foreach ($c in @($Group.Cases)) {
            Write-Check $c 'fileOperation' $null $stage 'failed' $false
        }
        if ([IO.File]::Exists($sentPath)) {
            try {
                $doc = Read-TrialXml $sentPath
                $calendar = Get-XmlCalendar $doc $Group.Calendar
                $decision = Get-DocumentDecision $doc $calendar
                foreach ($c in @($Group.Cases)) {
                    $node = Find-TaskNode $doc $c
                    $meaning = Read-TrialMeaning $node $calendar
                    if ($decision -ne 'accept') { $meaning.readState = $decision }
                    foreach ($field in $script:readFields) {
                        $expect = $c.Expected[$field]
                        if ($c.Kind -eq 'info') { $expect = $meaning[$field] }
                        Write-Check $c $field $expect $meaning[$field] $null $false '5/noResave'
                    }
                }
            } catch { Write-TrialFailure "$label source-read" $_ }
        }
    } finally {
        try { Close-TrialSession }
        catch { $script:bad = $true; Write-TrialFailure "$label cleanup" $_ }
        foreach ($path in @($savedPath, $sentPath)) {
            if ($path -eq $sentPath -and -not $Group.Native) { continue }
            if ([IO.File]::Exists($path)) {
                try { Protect-TrialXml $path }
                catch { $script:bad = $true; Write-TrialFailure "$label privacy" $_ }
            }
        }
    }
}

function Invoke-TrialRun($OutputDir, $Number) {
    $script:trialNumber = $Number
    $script:differences = 0
    $script:utf8 = New-Object Text.UTF8Encoding($false)
    $directory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDir)
    $directory = [IO.Path]::GetFullPath($directory)
    if ([IO.File]::Exists($directory)) { throw 'OutputDir is a file.' }
    if (-not [IO.Directory]::Exists($directory)) { [void][IO.Directory]::CreateDirectory($directory) }
    if (@([IO.Directory]::EnumerateFileSystemEntries($directory)).Count -gt 0) { throw 'OutputDir must be empty.' }
    $script:logFile = [IO.Path]::Combine($directory, 'run.txt')
    $script:tableFile = [IO.Path]::Combine($directory, 'summary.tsv')
    $header = "case id`tspec row`tkind`tfield`texpected by spec`tsent`tsaved by MSP`tresult`r`n"
    [IO.File]::WriteAllText($script:tableFile, $header, $script:utf8)
    [IO.File]::WriteAllText($script:logFile, '', $script:utf8)
    Write-TrialLog "Trial $Number. Design simulator. XML namespace $($script:ns)"
    Write-TrialLog 'SAME and DIFF compare spec expectations with saved values. INFO is observational.'
    Write-TrialLog 'Missing Stop estimates are INFO. Original plan dates are separate from exported dates.'
    Write-TrialLog 'EX-12 counts working time between endpoints. Chapter 7 remaining time starts after Stop.'
    Write-TrialLog 'Percent uses nearest integer with ties away from zero. Unfinished percent is capped at 99.'
    $running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
    # A person may be using Project. Then this script does nothing at all.
    if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
    try {
        if ($running) {
            try { $script:app = [Runtime.InteropServices.Marshal]::GetActiveObject('MSProject.Application') }
            catch { $script:app = New-Object -ComObject MSProject.Application }
        } else {
            $script:app = New-Object -ComObject MSProject.Application
            $script:started = $true
        }
        $script:oldAlerts = $script:app.DisplayAlerts
        $script:haveAlerts = $true
        $script:app.DisplayAlerts = $false
        $script:privateNames = @([Environment]::UserName)
        try {
            $user = [string]$script:app.UserName
            if (-not [string]::IsNullOrWhiteSpace($user)) { $script:privateNames += $user }
        } catch {}
        Write-TrialLog "Project version=$($script:app.Version) build=$($script:app.Build) started=$($script:started)"
        foreach ($group in @($script:groups)) {
            try { Invoke-TrialGroup $group $directory }
            catch { $script:bad = $true; Write-TrialFailure $group.Label $_ }
        }
    } catch {
        $script:bad = $true
        Write-TrialFailure 'application' $_
    } finally {
        if ($null -ne $script:app) {
            try { Close-TrialSession }
            catch { $script:bad = $true; Write-TrialFailure 'final-close' $_ }
            if ($script:haveAlerts) {
                try { $script:app.DisplayAlerts = $script:oldAlerts }
                catch { $script:bad = $true; Write-TrialFailure 'restore-alerts' $_ }
            }
            if ($script:started) {
                try { if ($script:app.Projects.Count -eq 0) { $script:app.Quit(0) | Out-Null } }
                catch { $script:bad = $true; Write-TrialFailure 'quit' $_ }
            }
        }
    }
    Write-TrialLog "Finished differences=$($script:differences) operationFailure=$($script:bad)"
    if ($script:bad) { return 1 }
    return 0
}
