#Requires -Version 5.1
# MSP trial 23.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# The output directory must be empty.
#
# All calendars, tasks, resources and assignments are built from scratch.
# Each calendar and form has its own XML import and export.
# N2x has a separate import because Project may reject 24:00:00.
#
# States:
# NS = not started
# IP = in progress
# S  = suspended, encoded exactly like IP
# O  = past planned finish, with one working day remaining
# C  = complete
#
# Suffix w makes the boundary holiday or Saturday a working exception.
# Suffix b writes the midnight finish as 23:59 on the preceding date.
# Suffix x writes the midnight finish as 24:00 on the preceding date.
#
# Y1 includes intervening working days so that it has positive duration.
# For O, a nominal nonworking finish is retained when it represents the
# same working-time boundary as the next working day's closing time.
#
# A mixed comparison takes the most severe class:
# HOLD, ROUND, EQUIV, CHANGED.
# OPENFAIL means that a usable round trip was not obtained.
# Individual differences retain their ROUND or EQUIV annotations.
#
# The runtime target is nine minutes. COM response times depend on Project.
# No commands or live COM tests were run when writing this script.

param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$OutputDir,
    # Trial 24 runs this script with -Forms F2 -FloorPercent.
    [string[]]$Forms = @('F0','F1','F2','F3','F4','F5'),
    [switch]$FloorPercent
)

$ErrorActionPreference = 'Stop'
$timer = [Diagnostics.Stopwatch]::StartNew()
$invariant = [Globalization.CultureInfo]::InvariantCulture
$utf8 = New-Object System.Text.UTF8Encoding($true)
$namespace = 'http://schemas.microsoft.com/project'

New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
$directory = Get-Item -LiteralPath $OutputDir -Force
if (-not $directory.PSIsContainer) {
    throw 'OutputDir must be a directory.'
}

$OutputDir = $directory.FullName
if (@(Get-ChildItem -LiteralPath $OutputDir -Force).Count -gt 0) {
    throw 'OutputDir must be empty.'
}

$log = Join-Path $OutputDir 'run.txt'
$cellsPath = Join-Path $OutputDir 'cells.tsv'
$matrixPath = Join-Path $OutputDir 'matrix.tsv'
$formsPath = Join-Path $OutputDir 'forms.tsv'

$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
# A person may be using Project. Then this script does nothing at all.
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
$app = $null
$alerts = $null
$haveAlerts = $false
$started = $false
$exitCode = 0

$states = @('NS','IP','S','O','C')
$batches = @('day','holiday-work','saturday-work','night','full','night-x')
$classes = @('HOLD','ROUND','EQUIV','CHANGED','OPENFAIL')

$taskFields = @(
    'Start','Finish','Duration','ActualStart','ActualFinish',
    'Stop','PercentComplete','ActualDuration','RemainingDuration','Work'
)

$assignmentFields = @(
    'ResourceUID','Start','Finish','Work','ActualWork','RemainingWork','Units'
)

$dateFields = @('Start','Finish','ActualStart','ActualFinish','Stop')
$roundFields = @(
    'Stop','ActualDuration','RemainingDuration','ActualWork','RemainingWork'
)

$rank = @{
    HOLD = 0
    ROUND = 1
    EQUIV = 2
    CHANGED = 3
    OPENFAIL = 4
}

$situations = New-Object 'System.Collections.Generic.List[object]'
$allCells = New-Object 'System.Collections.Generic.List[object]'
$jobs = @{}
$cellMap = @{}
$calendars = @{}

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
    $query = "//*[local-name()='Author' or local-name()='LastAuthor' or " +
             "local-name()='Manager' or local-name()='Company']"

    foreach ($e in @($x.SelectNodes($query))) {
        $e.InnerText = ''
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

function Add-Row($parent, $name, $values) {
    $x = $parent.OwnerDocument
    $e = $x.CreateElement($name, $namespace)

    foreach ($key in $values.Keys) {
        if ($null -eq $values[$key]) { continue }

        $child = $x.CreateElement([string]$key, $namespace)
        $child.InnerText = [string]$values[$key]
        [void]$e.AppendChild($child)
    }

    [void]$parent.AppendChild($e)
    return ,$e
}

function Get-Leaf($e, $name) {
    if ($null -eq $e) { return '(none)' }
    $c = $e[$name]
    if ($null -eq $c) { return '(none)' }
    return $c.InnerText
}

function Format-Date([datetime]$date) {
    return $date.ToString('yyyy-MM-ddTHH:mm:ss', $invariant)
}

function Read-Date($value) {
    if ($value -match '^(\d{4}-\d{2}-\d{2})T24:00:00(?:\.0+)?(Z|[+-]\d{2}:\d{2})?$') {
        $dayText = $Matches[1]
        $zone = $Matches[2]
        $ordinary = $dayText + 'T00:00:00' + $zone
        $date = [Xml.XmlConvert]::ToDateTime(
            $ordinary, [Xml.XmlDateTimeSerializationMode]::RoundtripKind
        )
        return $date.AddDays(1)
    }

    return [Xml.XmlConvert]::ToDateTime(
        $value, [Xml.XmlDateTimeSerializationMode]::RoundtripKind
    )
}

function New-Date($text) {
    return [datetime]::ParseExact(
        ('2026-' + $text),
        'yyyy-MM-dd HH:mm',
        $invariant
    )
}

function Format-Finish([datetime]$date, $spelling) {
    if ($spelling -eq 'x') {
        if ($date.TimeOfDay.Ticks -ne 0) {
            throw 'The 24:00 spelling requires a midnight finish.'
        }

        return $date.AddDays(-1).ToString('yyyy-MM-dd', $invariant) + 'T24:00:00'
    }

    return Format-Date $date
}

function Format-Minutes([int]$minutes) {
    if ($minutes -lt 0) { throw 'Negative duration.' }

    $hours = [int][math]::Floor($minutes / 60.0)
    $part = $minutes % 60
    return "PT${hours}H${part}M0S"
}

function Get-Minutes($value) {
    return [Xml.XmlConvert]::ToTimeSpan($value).TotalMinutes
}

function Format-Clock([int]$minute) {
    if ($minute -lt 0 -or $minute -gt 1440) {
        throw 'Invalid clock minute.'
    }

    if ($minute -eq 1440) { return '00:00:00' }

    $hour = [int][math]::Floor($minute / 60.0)
    $part = $minute % 60
    return ('{0:D2}:{1:D2}:00' -f $hour, $part)
}

function New-Interval([int]$from, [int]$to) {
    if ($from -lt 0 -or $to -gt 1440 -or $from -ge $to) {
        throw 'Invalid working interval.'
    }

    return [pscustomobject]@{
        From = $from
        To = $to
    }
}

function New-Rule($intervals) {
    $previous = 0

    foreach ($period in $intervals) {
        if ($period.From -lt $previous) {
            throw 'Overlapping working intervals.'
        }
        $previous = $period.To
    }

    return [pscustomobject]@{
        Intervals = @($intervals)
    }
}

function New-TrialCalendar($kind, $workingException) {
    $off = New-Rule @()
    $normal = New-Rule @(
        (New-Interval 480 720)
        (New-Interval 780 1020)
    )
    $half = New-Rule @(
        (New-Interval 480 720)
    )
    $night = New-Rule @(
        (New-Interval 0 360)
        (New-Interval 1320 1440)
    )
    $full = New-Rule @(
        (New-Interval 0 1440)
    )

    $week = @{}
    $exceptions = @{}
    $minutesPerDay = 480
    $minutesPerWeek = 2400
    $defaultStart = '08:00:00'
    $defaultFinish = '17:00:00'

    for ($i = 0; $i -lt 7; $i++) {
        if ($kind -eq 'night') {
            $week[$i] = $night
        } elseif ($kind -eq 'full') {
            $week[$i] = $full
        } elseif ($i -eq 0 -or $i -eq 6) {
            $week[$i] = $off
        } else {
            $week[$i] = $normal
        }
    }

    if ($kind -eq 'day') {
        # February 11 is a public holiday in Japan.
        $exceptions['2026-02-11'] = $off
        $exceptions['2026-02-25'] = $half

        if ($workingException -eq 'holiday') {
            $exceptions['2026-02-11'] = $normal
        }

        if ($workingException -eq 'saturday') {
            $exceptions['2026-02-07'] = $normal
        }
    } elseif ($kind -eq 'night') {
        $minutesPerWeek = 3360
        $defaultStart = '22:00:00'
        $defaultFinish = '06:00:00'
    } elseif ($kind -eq 'full') {
        $minutesPerDay = 1440
        $minutesPerWeek = 10080
        $defaultStart = '00:00:00'
        $defaultFinish = '00:00:00'
    } else {
        throw 'Unknown calendar kind.'
    }

    return [pscustomobject]@{
        Kind = $kind
        Week = $week
        Exceptions = $exceptions
        MinutesPerDay = $minutesPerDay
        MinutesPerWeek = $minutesPerWeek
        DefaultStart = $defaultStart
        DefaultFinish = $defaultFinish
        Cache = @{}
    }
}

function Get-DayIntervals($calendar, [datetime]$date) {
    $day = $date.Date
    $key = $day.Ticks

    if ($calendar.Cache.ContainsKey($key)) {
        return ,$calendar.Cache[$key]
    }

    $dateKey = $day.ToString('yyyy-MM-dd', $invariant)

    if ($calendar.Exceptions.ContainsKey($dateKey)) {
        $rule = $calendar.Exceptions[$dateKey]
    } else {
        $rule = $calendar.Week[[int]$day.DayOfWeek]
    }

    $intervals = @(
        foreach ($period in $rule.Intervals) {
            [pscustomobject]@{
                Start = $day.AddMinutes($period.From)
                Finish = $day.AddMinutes($period.To)
            }
        }
    )

    $calendar.Cache[$key] = $intervals
    return ,$intervals
}

function Get-WorkingMinutes(
    $calendar,
    [datetime]$from,
    [datetime]$to,
    [double]$offset = -1,
    [switch]$RightBoundary
) {
    # The only working-time calculation.
    # Intervals are half-open. Minute 1440 belongs to the following midnight.
    # A nonnegative offset locates a point on the working-time axis.
    # RightBoundary selects the following interval at an exact boundary.

    if ($to -lt $from) { throw 'Finish precedes start.' }
    if (($to - $from).TotalDays -gt 3660) {
        throw 'Working-time range is unexpectedly large.'
    }

    $minutes = 0.0
    $day = $from.Date

    while ($day -le $to.Date) {
        $intervals = Get-DayIntervals $calendar $day

        foreach ($period in $intervals) {
            $a = $period.Start
            $b = $period.Finish

            if ($a -lt $from) { $a = $from }
            if ($b -gt $to) { $b = $to }
            if ($b -le $a) { continue }

            $length = ($b - $a).TotalMinutes

            if ($offset -ge 0) {
                $limit = $minutes + $length

                if ($offset -lt $limit -or
                    ($offset -eq $limit -and -not $RightBoundary)) {
                    return $a.AddMinutes($offset - $minutes)
                }
            }

            $minutes += $length
        }

        $day = $day.AddDays(1)
    }

    if ($offset -ge 0) {
        throw 'Working-time offset lies outside the available intervals.'
    }

    return $minutes
}

function Get-NextWorkingFinish($calendar, [datetime]$stop) {
    $day = $stop.Date

    # Midnight at the end of a shift closes the preceding working date.
    if ($stop.TimeOfDay.Ticks -eq 0) {
        $day = $day.AddDays(-1)
    }

    for ($i = 0; $i -lt 366; $i++) {
        $day = $day.AddDays(1)
        $intervals = Get-DayIntervals $calendar $day

        if ($intervals.Count -gt 0) {
            return $intervals[$intervals.Count - 1].Finish
        }
    }

    throw 'No next working day found.'
}

function Get-Percent([int]$actual, [int]$remaining) {
    if ($actual -lt 0 -or $remaining -lt 0) {
        throw 'Negative progress.'
    }

    if ($actual + $remaining -le 0) {
        throw 'Zero task duration.'
    }

    if ($remaining -eq 0) { return 100 }
    if ($actual -eq 0) { return 0 }

    $percent = [int][math]::Round(
        (100.0 * $actual / ($actual + $remaining)),
        0,
        [MidpointRounding]::AwayFromZero
    )

    if ($FloorPercent) { $percent = [int][math]::Floor(100.0 * $actual / ($actual + $remaining)) }
    return [math]::Max(1, [math]::Min(99, $percent))
}

function Add-Situation(
    $id,
    $batch,
    $start,
    $finish,
    $overStop,
    [int]$people = 1,
    $spelling = '',
    $overPlan = '',
    $overBoundary = ''
) {
    $startDate = New-Date $start
    $finishDate = New-Date $finish
    $stopDate = New-Date $overStop
    $planDate = $finishDate

    if ($overPlan -ne '') {
        $planDate = New-Date $overPlan
    }

    $boundaryDate = $null
    if ($overBoundary -ne '') {
        $boundaryDate = New-Date $overBoundary
    }

    if ($spelling -eq 'b') {
        if ($finishDate.TimeOfDay.Ticks -ne 0) {
            throw 'The 23:59 variant requires an ordinary midnight endpoint.'
        }

        $finishDate = $finishDate.AddMinutes(-1)

        if ($overPlan -eq '') {
            $planDate = $finishDate
        }
    }

    if ($startDate -ge $finishDate -or
        $startDate -ge $planDate -or
        $stopDate -le $planDate) {
        throw 'Invalid situation date order.'
    }

    $situations.Add([pscustomobject]@{
        Id = $id
        Batch = $batch
        Start = $startDate
        Finish = $finishDate
        OverStop = $stopDate
        OverPlan = $planDate
        OverBoundary = $boundaryDate
        People = $people
        Spelling = $spelling
    })
}

function Initialize-Fixtures {
    $calendars['day'] = New-TrialCalendar 'day' ''
    $calendars['holiday-work'] = New-TrialCalendar 'day' 'holiday'
    $calendars['saturday-work'] = New-TrialCalendar 'day' 'saturday'
    $calendars['night'] = New-TrialCalendar 'night' ''
    $calendars['full'] = New-TrialCalendar 'full' ''
    $calendars['night-x'] = New-TrialCalendar 'night' ''

    # Ordinary day calendar. February 12 is Thursday.
    Add-Situation 'A1' 'day' '02-12 08:00' '02-17 17:00' '02-19 17:00'
    Add-Situation 'A2' 'day' '02-12 08:00' '02-17 17:00' '02-19 17:00' 2
    Add-Situation 'A3' 'day' '02-12 08:00' '02-17 17:00' '02-19 17:00' 3
    Add-Situation 'AJ' 'day' '02-12 08:00' '02-17 17:00' '02-19 17:00' 2

    # The holiday, weekend and half-day boundaries.
    Add-Situation 'H1' 'day' '02-09 08:00' '02-13 17:00' '02-17 17:00'
    Add-Situation 'H2' 'day' '02-05 08:00' '02-10 17:00' '02-13 17:00'
    Add-Situation 'H3' 'day' '02-24 08:00' '02-26 17:00' '02-27 17:00'

    # Preserve the original boundary dates, even on a nonworking day.
    Add-Situation 'HS' 'day' '02-11 08:00' '02-13 17:00' '02-18 17:00'
    Add-Situation 'HSw' 'holiday-work' '02-11 08:00' '02-13 17:00' '02-18 17:00'

    Add-Situation 'WS' 'day' '02-07 08:00' '02-10 17:00' '02-17 17:00'
    Add-Situation 'WSw' 'saturday-work' '02-07 08:00' '02-10 17:00' '02-17 17:00'

    # The O plans below are deliberately earlier than their actual stops.
    # The nonworking boundary adds zero minutes after the next workday.
    Add-Situation 'HE' 'day' '02-05 08:00' '02-11 17:00' '02-09 17:00' `
        1 '' '02-06 17:00' '02-11 17:00'
    Add-Situation 'HEw' 'holiday-work' '02-05 08:00' '02-11 17:00' '02-10 17:00' `
        1 '' '02-06 17:00' '02-11 17:00'

    Add-Situation 'WE' 'day' '02-02 08:00' '02-07 17:00' '02-05 17:00' `
        1 '' '02-03 17:00' '02-07 17:00'
    Add-Situation 'WEw' 'saturday-work' '02-02 08:00' '02-07 17:00' '02-06 17:00' `
        1 '' '02-03 17:00' '02-07 17:00'

    # Night calendar. Every date has 00:00-06:00 and 22:00-24:00.
    Add-Situation 'N1' 'night' '02-02 22:00' '02-03 06:00' '02-05 00:00'
    Add-Situation 'N2' 'night' '02-02 22:00' '02-04 00:00' '02-06 00:00'
    Add-Situation 'N2b' 'night' '02-02 22:00' '02-04 00:00' '02-05 23:59' 1 'b'
    Add-Situation 'N2x' 'night-x' '02-02 22:00' '02-04 00:00' '02-06 00:00' 1 'x'
    Add-Situation 'N3' 'night' '02-03 00:00' '02-03 06:00' '02-05 00:00'

    # Continuous 24-hour calendar.
    Add-Situation 'D1' 'full' '02-02 18:00' '02-03 06:00' '02-05 00:00'
    Add-Situation 'D2' 'full' '02-02 12:00' '02-04 00:00' '02-07 00:00'
    Add-Situation 'D2b' 'full' '02-02 12:00' '02-04 00:00' '02-06 23:59' 1 'b'
    Add-Situation 'D3' 'full' '02-03 00:00' '02-03 12:00' '02-06 00:00'

    # The normal calendar has no working time at either Y1 endpoint.
    Add-Situation 'Y1' 'day' '02-02 20:00' '02-05 02:00' '02-10 17:00'
    Add-Situation 'Y2' 'day' '02-02 08:00' '02-05 00:00' '02-09 17:00'
    Add-Situation 'Y2b' 'day' '02-02 08:00' '02-05 00:00' '02-09 17:00' 1 'b'
    Add-Situation 'Y3' 'day' '02-02 00:00' '02-05 17:00' '02-09 17:00'

    if ($situations.Count -ne 28) {
        throw 'Unexpected situation count.'
    }
}

function Test-Calendars {
    $checks = @(
        @('day','02-09 08:00','02-13 17:00',1920),
        @('day','02-05 08:00','02-10 17:00',1920),
        @('day','02-24 08:00','02-26 17:00',1200),
        @('day','02-11 08:00','02-11 17:00',0),
        @('holiday-work','02-11 08:00','02-11 17:00',480),
        @('day','02-07 08:00','02-07 17:00',0),
        @('saturday-work','02-07 08:00','02-07 17:00',480),
        @('night','02-02 22:00','02-03 06:00',480),
        @('night','02-02 22:00','02-04 00:00',600),
        @('night','02-02 22:00','02-03 23:59',599),
        @('night','02-03 00:00','02-03 06:00',360),
        @('full','02-02 00:00','02-03 00:00',1440),
        @('full','02-02 12:00','02-04 00:00',2160),
        @('day','02-02 20:00','02-05 02:00',960),
        @('day','02-06 17:00','02-09 08:00',0)
    )

    foreach ($check in $checks) {
        $calendar = $calendars[$check[0]]
        $a = New-Date $check[1]
        $b = New-Date $check[2]
        $value = Get-WorkingMinutes $calendar $a $b

        if ($value -ne $check[3]) {
            throw 'Calendar fixture check failed.'
        }
    }

    $midnight = Read-Date '2026-02-03T24:00:00'
    if ($midnight -ne (New-Date '02-04 00:00')) {
        throw 'Midnight normalization failed.'
    }

    $calendar = $calendars['day']
    $a = New-Date '02-06 08:00'
    $b = New-Date '02-10 17:00'
    $left = Get-WorkingMinutes $calendar $a $b 480
    $right = Get-WorkingMinutes $calendar $a $b 480 -RightBoundary

    if ($left -ne (New-Date '02-06 17:00') -or
        $right -ne (New-Date '02-09 08:00')) {
        throw 'Working-time boundary selection failed.'
    }

    if ((Get-Percent 0 480) -ne 0 -or
        (Get-Percent 480 0) -ne 100 -or
        (Get-Percent 1 999) -ne 1 -or
        (Get-Percent 999 1) -ne 99 -or
        (Get-Percent 480 480) -ne 50) {
        throw 'Percent calculation failed.'
    }
}

function New-CellData($situation, $state) {
    $calendar = $calendars[$situation.Batch]
    $start = $situation.Start
    $finish = $situation.Finish
    $planned = $finish
    $stop = $null
    $actualStart = $null
    $actualFinish = $null

    if ($state -eq 'O') {
        $planned = $situation.OverPlan
        $stop = $situation.OverStop
        $actualStart = $start

        if ($stop -le $planned) {
            throw 'Past-planned-finish stop is not after the plan.'
        }

        $nextFinish = Get-NextWorkingFinish $calendar $stop
        $finish = $nextFinish

        if ($null -ne $situation.OverBoundary) {
            $boundary = $situation.OverBoundary

            if ($boundary -lt $nextFinish -or
                (Get-WorkingMinutes $calendar $nextFinish $boundary) -ne 0) {
                throw 'Nonworking boundary changes the remaining duration.'
            }

            $finish = $boundary
        } elseif ($situation.Id -eq 'Y1') {
            $finish = $nextFinish.Date.AddDays(1).AddHours(2)
        } elseif ($situation.Id -in @('Y2','Y2b')) {
            $finish = $nextFinish.Date.AddDays(1)
        }

        if ($situation.Spelling -eq 'b') {
            if ($finish.TimeOfDay.Ticks -ne 0) {
                throw 'Expected midnight before applying 23:59 spelling.'
            }

            $finish = $finish.AddMinutes(-1)
        }
    }

    $duration = [int](Get-WorkingMinutes $calendar $start $finish)
    if ($duration -le 0) { throw 'Fixture has no working duration.' }

    $actual = 0

    if ($state -in @('IP','S')) {
        $actual = [int][math]::Floor($duration / 2.0)
        $stop = Get-WorkingMinutes $calendar $start $finish $actual
        $actualStart = $start
    } elseif ($state -eq 'O') {
        $actual = [int](Get-WorkingMinutes $calendar $start $stop)
    } elseif ($state -eq 'C') {
        $actual = $duration
        $actualStart = $start
        $actualFinish = $finish
    } elseif ($state -ne 'NS') {
        throw 'Unknown state.'
    }

    $remaining = $duration - $actual
    $percent = Get-Percent $actual $remaining

    if ($state -in @('IP','S','O')) {
        if ($actual -le 0 -or $remaining -le 0 -or
            $stop -le $start -or $stop -ge $finish) {
            throw 'Invalid unfinished task progress.'
        }

        if ((Get-WorkingMinutes $calendar $start $stop) -ne $actual -or
            (Get-WorkingMinutes $calendar $stop $finish) -ne $remaining) {
            throw 'Task progress does not partition the working intervals.'
        }
    }

    if ($state -eq 'O' -and $remaining -ne $calendar.MinutesPerDay) {
        throw 'Past-planned-finish task must have one working day left.'
    }

    $assignments = New-Object 'System.Collections.Generic.List[object]'
    $taskWork = 0

    for ($i = 1; $i -le $situation.People; $i++) {
        $assignmentStart = $start

        if ($situation.Id -eq 'AJ' -and $i -eq 2) {
            if ($state -in @('IP','S','O')) {
                $assignmentStart = Get-WorkingMinutes $calendar $stop $finish 0 -RightBoundary
            } else {
                $middle = [int][math]::Floor($duration / 2.0)
                $assignmentStart = Get-WorkingMinutes $calendar $start $finish $middle -RightBoundary
            }
        }

        $work = [int](Get-WorkingMinutes $calendar $assignmentStart $finish)
        $actualWork = 0
        $assignmentActualStart = $null
        $assignmentActualFinish = $null
        $assignmentStop = $null

        if ($work -le 0) { throw 'Assignment has no working duration.' }

        if ($state -eq 'C') {
            $actualWork = $work
            $assignmentActualStart = $assignmentStart
            $assignmentActualFinish = $finish
            $assignmentStop = $finish
        } elseif ($state -in @('IP','S','O')) {
            if ($assignmentStart -lt $stop) {
                $actualWork = [int](Get-WorkingMinutes $calendar $assignmentStart $stop)

                if ($actualWork -gt 0) {
                    $assignmentActualStart = $assignmentStart
                    $assignmentStop = $stop
                }
            }
        }

        $remainingWork = $work - $actualWork

        if ($actualWork -lt 0 -or $remainingWork -lt 0) {
            throw 'Invalid assignment progress.'
        }

        if ($situation.Id -eq 'AJ' -and $i -eq 2) {
            if ($assignmentStart -le $start -or $assignmentStart -ge $finish) {
                throw 'Invalid joining date.'
            }

            if ($state -in @('IP','S','O')) {
                if ($assignmentStart -lt $stop -or $actualWork -ne 0 -or
                    (Get-WorkingMinutes $calendar $stop $assignmentStart) -ne 0) {
                    throw 'Joining assignment must begin at the next working time.'
                }
            }
        } elseif ($work -ne $duration -or $actualWork -ne $actual) {
            throw 'Full-duration assignment work mismatch.'
        }

        $taskWork += $work

        $assignments.Add([pscustomobject]@{
            Start = $assignmentStart
            Finish = $finish
            ActualStart = $assignmentActualStart
            ActualFinish = $assignmentActualFinish
            Stop = $assignmentStop
            Work = $work
            ActualWork = $actualWork
            RemainingWork = $remainingWork
        })
    }

    return [pscustomobject]@{
        Name = $situation.Id + '-' + $state
        Start = $start
        Finish = $finish
        Planned = $planned
        ActualStart = $actualStart
        ActualFinish = $actualFinish
        Stop = $stop
        Duration = $duration
        ActualDuration = $actual
        RemainingDuration = $remaining
        PercentComplete = $percent
        Work = $taskWork
        Spelling = $situation.Spelling
        Assignments = $assignments.ToArray()
    }
}

function Initialize-Jobs {
    foreach ($batch in $batches) {
        foreach ($form in $forms) {
            $key = "$batch-$form"
            $jobs[$key] = New-Object 'System.Collections.Generic.List[object]'
        }
    }

    # One Cartesian product. Every result exists before any COM import.
    # The six forms share the same immutable dates and work calculation.
    foreach ($situation in $situations) {
        foreach ($state in $states) {
            $data = New-CellData $situation $state

            foreach ($form in $forms) {
                $key = "$($situation.Batch)-$form"
                $cellKey = "$($situation.Id)|$state|$form"

                if ($cellMap.ContainsKey($cellKey)) {
                    throw 'Duplicate result cell.'
                }

                $cell = [pscustomobject]@{
                    Situation = $situation.Id
                    State = $state
                    Form = $form
                    Batch = $situation.Batch
                    Data = $data
                    Class = 'OPENFAIL'
                    Changes = 'RoundTrip (pending) -> (unavailable)'
                }

                $allCells.Add($cell)
                $jobs[$key].Add($cell)
                $cellMap[$cellKey] = $cell
            }
        }
    }

    if ($allCells.Count -ne $situations.Count * $states.Count * $forms.Count) {
        throw 'Incomplete result grid.'
    }

    foreach ($situation in $situations) {
        $ip = $cellMap["$($situation.Id)|IP|F0"].Data
        $suspended = $cellMap["$($situation.Id)|S|F0"].Data

        foreach ($field in 'Start','Finish','Stop','Duration','ActualDuration',
            'RemainingDuration','PercentComplete','Work') {
            if ($ip.$field -ne $suspended.$field) {
                throw 'IP and suspended fixture values differ.'
            }
        }
    }
}

function Add-WorkingTimes($parent, $rule) {
    if ($rule.Intervals.Count -eq 0) { return }

    $times = Add-Row $parent 'WorkingTimes' ([ordered]@{})

    foreach ($period in $rule.Intervals) {
        $values = [ordered]@{
            FromTime = Format-Clock $period.From
            ToTime = Format-Clock $period.To
        }

        [void](Add-Row $times 'WorkingTime' $values)
    }
}

function Add-ProjectCalendar($container, $calendar) {
    $values = [ordered]@{
        UID = 1
        Name = 'GRS'
        IsBaseCalendar = 1
        BaseCalendarUID = -1
    }

    $base = Add-Row $container 'Calendar' $values
    $weekDays = Add-Row $base 'WeekDays' ([ordered]@{})

    for ($i = 0; $i -lt 7; $i++) {
        $rule = $calendar.Week[$i]
        $working = [int]($rule.Intervals.Count -gt 0)

        $values = [ordered]@{
            DayType = $i + 1
            DayWorking = $working
        }

        $weekday = Add-Row $weekDays 'WeekDay' $values
        Add-WorkingTimes $weekday $rule
    }

    if ($calendar.Exceptions.Count -gt 0) {
        $exceptions = Add-Row $base 'Exceptions' ([ordered]@{})

        foreach ($dateKey in @($calendar.Exceptions.Keys | Sort-Object)) {
            $rule = $calendar.Exceptions[$dateKey]
            $working = [int]($rule.Intervals.Count -gt 0)

            $exception = Add-Row $exceptions 'Exception' ([ordered]@{
                EnteredByOccurrences = 0
            })

            [void](Add-Row $exception 'TimePeriod' ([ordered]@{
                FromDate = $dateKey + 'T00:00:00'
                ToDate = $dateKey + 'T23:59:00'
            }))

            $details = [ordered]@{
                Occurrences = 1
                Name = 'Exception-' + $dateKey
                Type = 1
                Period = 1
                DayWorking = $working
            }

            foreach ($key in $details.Keys) {
                $child = $exception.OwnerDocument.CreateElement($key, $namespace)
                $child.InnerText = [string]$details[$key]
                [void]$exception.AppendChild($child)
            }

            Add-WorkingTimes $exception $rule
        }
    }
}

function New-TrialXml($tag, $calendar, $form, $cells) {
    $x = New-Object System.Xml.XmlDocument
    $x.XmlResolver = $null

    $declaration = $x.CreateXmlDeclaration('1.0', 'utf-8', $null)
    [void]$x.AppendChild($declaration)

    $root = $x.CreateElement('Project', $namespace)
    [void]$x.AppendChild($root)

    $first = [datetime]::MaxValue
    $last = [datetime]::MinValue

    foreach ($cell in $cells) {
        if ($cell.Data.Start -lt $first) { $first = $cell.Data.Start }
        if ($cell.Data.Finish -gt $last) { $last = $cell.Data.Finish }
    }

    $header = [ordered]@{
        SaveVersion = 14
        Name = $tag + '-sent'
        ScheduleFromStart = 1
        StartDate = Format-Date $first
        FinishDate = Format-Date $last
        CalendarUID = 1
        DefaultStartTime = $calendar.DefaultStart
        DefaultFinishTime = $calendar.DefaultFinish
        MinutesPerDay = $calendar.MinutesPerDay
        MinutesPerWeek = $calendar.MinutesPerWeek
        DaysPerMonth = 20
        DefaultTaskType = 0
        DurationFormat = 7
        WorkFormat = 2
    }

    foreach ($key in $header.Keys) {
        $child = $x.CreateElement($key, $namespace)
        $child.InnerText = [string]$header[$key]
        [void]$root.AppendChild($child)
    }

    $calendarContainer = Add-Row $root 'Calendars' ([ordered]@{})
    Add-ProjectCalendar $calendarContainer $calendar

    $tasks = Add-Row $root 'Tasks' ([ordered]@{})
    $resources = Add-Row $root 'Resources' ([ordered]@{})
    $assignments = Add-Row $root 'Assignments' ([ordered]@{})

    $taskUid = 0
    $resourceUid = 0
    $assignmentUid = 0

    $taskType = 0
    if ($form -eq 'F4') { $taskType = 1 }

    foreach ($cell in $cells) {
        $taskUid++
        $data = $cell.Data

        $startText = Format-Date $data.Start
        $finishText = Format-Finish $data.Finish $data.Spelling

        $values = [ordered]@{
            UID = $taskUid
            ID = $taskUid
            Name = $data.Name
            Type = $taskType
            WBS = $taskUid
            OutlineNumber = $taskUid
            OutlineLevel = 1
            Start = $startText
            Finish = $finishText
            Duration = Format-Minutes $data.Duration
            DurationFormat = 7
            Work = Format-Minutes $data.Work
        }

        if ($null -ne $data.Stop) {
            $values['Stop'] = Format-Date $data.Stop
        }

        $values['Milestone'] = 0
        $values['Summary'] = 0
        $values['PercentComplete'] = $data.PercentComplete

        if ($null -ne $data.ActualStart) {
            $values['ActualStart'] = Format-Date $data.ActualStart
        }

        if ($null -ne $data.ActualFinish) {
            $values['ActualFinish'] = $finishText
        }

        $values['ActualDuration'] = Format-Minutes $data.ActualDuration
        $values['RemainingDuration'] = Format-Minutes $data.RemainingDuration

        if ($form -ne 'F5') {
            $values['ConstraintType'] = 2
        }

        # CalendarUID belongs after ConstraintType and before ConstraintDate.
        if ($form -ne 'F0') {
            $values['CalendarUID'] = 1
        }

        if ($form -ne 'F5') {
            $values['ConstraintDate'] = $startText
        }

        if ($form -ne 'F0') {
            $ignore = 1
            if ($form -eq 'F1') { $ignore = 0 }
            $values['IgnoreResourceCalendar'] = $ignore
        }

        [void](Add-Row $tasks 'Task' $values)

        $person = 0

        foreach ($a in $data.Assignments) {
            $person++
            $resourceUid++
            $assignmentUid++

            $resourceName = "Worker-$taskUid-$person"

            $resourceValues = [ordered]@{
                UID = $resourceUid
                ID = $resourceUid
                Name = $resourceName
                Type = 1
            }

            if ($form -eq 'F3') {
                $resourceCalendarUid = $resourceUid + 1

                [void](Add-Row $calendarContainer 'Calendar' ([ordered]@{
                    UID = $resourceCalendarUid
                    Name = $resourceName
                    IsBaseCalendar = 0
                    BaseCalendarUID = 1
                }))

                $resourceValues['CalendarUID'] = $resourceCalendarUid
            }

            [void](Add-Row $resources 'Resource' $resourceValues)

            $assignmentValues = [ordered]@{
                UID = $assignmentUid
                TaskUID = $taskUid
                ResourceUID = $resourceUid
            }

            if ($null -ne $a.ActualFinish) {
                $assignmentValues['ActualFinish'] = $finishText
            }

            if ($null -ne $a.ActualStart) {
                $assignmentValues['ActualStart'] = Format-Date $a.ActualStart
            }

            $assignmentValues['ActualWork'] = Format-Minutes $a.ActualWork
            $assignmentValues['Finish'] = $finishText
            $assignmentValues['RemainingWork'] = Format-Minutes $a.RemainingWork
            $assignmentValues['Start'] = Format-Date $a.Start

            if ($null -ne $a.Stop) {
                if ($cell.State -eq 'C') {
                    $assignmentValues['Stop'] = $finishText
                } else {
                    $assignmentValues['Stop'] = Format-Date $a.Stop
                }
            }

            $assignmentValues['Units'] = '1'
            $assignmentValues['Work'] = Format-Minutes $a.Work

            [void](Add-Row $assignments 'Assignment' $assignmentValues)
        }
    }

    Clear-Identity $x
    return ,$x
}

function Get-XmlIndex($x) {
    $taskMap = @{}
    $resourceMap = @{}
    $assignmentMap = @{}
    $assignmentCount = 0

    foreach ($kind in 'Task','Resource','Assignment') {
        $list = $kind + 's'
        $container = $x.DocumentElement[$list]
        if ($null -eq $container) { continue }

        foreach ($e in $container.ChildNodes) {
            if ($e.NodeType -ne [Xml.XmlNodeType]::Element -or
                $e.LocalName -ne $kind) {
                continue
            }

            $row = @{}

            foreach ($child in $e.ChildNodes) {
                if ($child.NodeType -ne [Xml.XmlNodeType]::Element) {
                    continue
                }

                $field = $child.LocalName

                if ($field -in @(
                    'UID','ID','Name','TaskUID','ResourceUID','Type',
                    'Start','Finish','Duration','ActualStart','ActualFinish',
                    'Stop','PercentComplete','ActualDuration','RemainingDuration',
                    'Work','ActualWork','RemainingWork','Units','PeakUnits',
                    'CalendarUID','ConstraintType','ConstraintDate',
                    'IgnoreResourceCalendar','Resume','ResumeValid'
                )) {
                    $row[$field] = $child.InnerText
                }
            }

            if ($kind -eq 'Task') {
                $name = $row['Name']
                if ([string]::IsNullOrEmpty($name)) { continue }

                if ($taskMap.ContainsKey($name)) {
                    throw 'Duplicate task name.'
                }

                $taskMap[$name] = $row
            } elseif ($kind -eq 'Resource') {
                $uid = $row['UID']

                if ($uid -notmatch '^\d+$' -or [int]$uid -le 0) {
                    continue
                }

                if ($resourceMap.ContainsKey($uid)) {
                    throw 'Duplicate resource UID.'
                }

                $resourceMap[$uid] = $row
            } else {
                $uid = $row['TaskUID']
                $rid = $row['ResourceUID']

                # Ignore Project's synthetic unassigned resource.
                if ($rid -notmatch '^\d+$' -or [int]$rid -le 0) {
                    continue
                }

                if ([string]::IsNullOrEmpty($uid)) {
                    throw 'Assignment without task UID.'
                }

                if (-not $assignmentMap.ContainsKey($uid)) {
                    $assignmentMap[$uid] = New-Object 'System.Collections.Generic.List[object]'
                }

                $assignmentMap[$uid].Add($row)
                $assignmentCount++
            }
        }
    }

    return [pscustomobject]@{
        Tasks = $taskMap
        Resources = $resourceMap
        Assignments = $assignmentMap
        AssignmentCount = $assignmentCount
    }
}

function Get-Assignments($index, $task) {
    if ($null -eq $task) { return }

    $uid = $task['UID']

    if ($null -ne $uid -and $index.Assignments.ContainsKey($uid)) {
        foreach ($a in $index.Assignments[$uid]) {
            $a
        }
    }
}

function Get-Value($row, $field) {
    if ($null -eq $row) { return '(none)' }

    if ($row.ContainsKey($field)) {
        return [string]$row[$field]
    }

    if ($field -eq 'Units' -and $row.ContainsKey('PeakUnits')) {
        return [string]$row['PeakUnits']
    }

    return '(none)'
}

function Test-SentXml($x, $index, $form, $cells) {
    if ($x.DocumentElement.NamespaceURI -ne $namespace) {
        throw 'Incorrect MSPDI namespace.'
    }

    if ((Get-Leaf $x.DocumentElement 'CalendarUID') -ne '1') {
        throw 'Project calendar UID is missing.'
    }

    foreach ($field in 'Resume','ResumeValid') {
        if ($x.SelectNodes("//*[local-name()='$field']").Count -ne 0) {
            throw 'Forbidden resume element.'
        }
    }

    $calendarRows = @{}

    foreach ($e in $x.DocumentElement['Calendars'].ChildNodes) {
        if ($e.LocalName -ne 'Calendar') { continue }

        $uid = Get-Leaf $e 'UID'
        if ($calendarRows.ContainsKey($uid)) {
            throw 'Duplicate calendar UID.'
        }

        $calendarRows[$uid] = $e
    }

    if (-not $calendarRows.ContainsKey('1') -or
        (Get-Leaf $calendarRows['1'] 'Name') -ne 'GRS' -or
        (Get-Leaf $calendarRows['1'] 'IsBaseCalendar') -ne '1') {
        throw 'GRS project calendar missing.'
    }

    $expectedAssignments = 0

    foreach ($cell in $cells) {
        $data = $cell.Data
        $task = $index.Tasks[$data.Name]

        if ($null -eq $task) { throw 'Sent task missing.' }

        $expectedAssignments += $data.Assignments.Count
        $expectedType = '0'
        if ($form -eq 'F4') { $expectedType = '1' }

        if ($task['Type'] -ne $expectedType) {
            throw 'Incorrect task type.'
        }

        if ($form -eq 'F0') {
            if ($task.ContainsKey('CalendarUID') -or
                $task.ContainsKey('IgnoreResourceCalendar')) {
                throw 'Unexpected task calendar settings in F0.'
            }
        } else {
            $expectedIgnore = '1'
            if ($form -eq 'F1') { $expectedIgnore = '0' }

            if ($task['CalendarUID'] -ne '1' -or
                $task['IgnoreResourceCalendar'] -ne $expectedIgnore) {
                throw 'Incorrect task calendar settings.'
            }
        }

        if ($form -eq 'F5') {
            if ($task.ContainsKey('ConstraintType') -or
                $task.ContainsKey('ConstraintDate')) {
                throw 'Unexpected F5 constraint.'
            }
        } elseif ($task['ConstraintType'] -ne '2' -or
            $task['ConstraintDate'] -ne $task['Start']) {
            throw 'Incorrect task constraint.'
        }

        $expectedFinish = Format-Finish $data.Finish $data.Spelling

        if ($task['Start'] -cne (Format-Date $data.Start) -or
            $task['Finish'] -cne $expectedFinish -or
            (Get-Minutes $task['Duration']) -ne $data.Duration -or
            (Get-Minutes $task['ActualDuration']) -ne $data.ActualDuration -or
            (Get-Minutes $task['RemainingDuration']) -ne $data.RemainingDuration -or
            (Get-Minutes $task['Work']) -ne $data.Work -or
            [int]$task['PercentComplete'] -ne $data.PercentComplete) {
            throw 'Sent progress or date mismatch.'
        }

        if ($data.Duration -ne $data.ActualDuration + $data.RemainingDuration) {
            throw 'Duration partition mismatch.'
        }

        if ($cell.State -eq 'NS') {
            if ($task.ContainsKey('ActualStart') -or
                $task.ContainsKey('ActualFinish') -or
                $task.ContainsKey('Stop')) {
                throw 'Not-started task contains actual dates.'
            }
        } elseif ($cell.State -eq 'C') {
            if ($task['ActualStart'] -ne $task['Start'] -or
                $task['ActualFinish'] -ne $task['Finish'] -or
                $task.ContainsKey('Stop')) {
                throw 'Completed task date mismatch.'
            }
        } else {
            if ($task['ActualStart'] -ne $task['Start'] -or
                $task.ContainsKey('ActualFinish') -or
                $task['Stop'] -ne (Format-Date $data.Stop)) {
                throw 'Started task date mismatch.'
            }
        }

        $actualAssignments = @(Get-Assignments $index $task)

        if ($actualAssignments.Count -ne $data.Assignments.Count) {
            throw 'Sent assignment count mismatch.'
        }

        $sum = 0
        $seen = @{}

        for ($i = 0; $i -lt $actualAssignments.Count; $i++) {
            $a = $actualAssignments[$i]
            $expected = $data.Assignments[$i]
            $rid = $a['ResourceUID']

            if ($seen.ContainsKey($rid) -or
                -not $index.Resources.ContainsKey($rid)) {
                throw 'Missing or duplicate assignment resource.'
            }

            $seen[$rid] = $true
            $resource = $index.Resources[$rid]

            if ($form -eq 'F3') {
                $calendarUid = $resource['CalendarUID']

                if ([string]::IsNullOrEmpty($calendarUid) -or
                    -not $calendarRows.ContainsKey($calendarUid)) {
                    throw 'Missing F3 resource calendar.'
                }

                $resourceCalendar = $calendarRows[$calendarUid]

                if ((Get-Leaf $resourceCalendar 'IsBaseCalendar') -ne '0' -or
                    (Get-Leaf $resourceCalendar 'BaseCalendarUID') -ne '1') {
                    throw 'Incorrect F3 resource calendar inheritance.'
                }
            } elseif ($resource.ContainsKey('CalendarUID')) {
                throw 'Unexpected resource calendar.'
            }

            if ($a['Units'] -ne '1' -or
                $a['Start'] -ne (Format-Date $expected.Start) -or
                $a['Finish'] -ne $expectedFinish -or
                (Get-Minutes $a['Work']) -ne $expected.Work -or
                (Get-Minutes $a['ActualWork']) -ne $expected.ActualWork -or
                (Get-Minutes $a['RemainingWork']) -ne $expected.RemainingWork) {
                throw 'Sent assignment work mismatch.'
            }

            foreach ($field in 'ActualStart','ActualFinish','Stop') {
                $expectedDate = $expected.$field

                if ($null -eq $expectedDate) {
                    if ($a.ContainsKey($field)) {
                        throw 'Unexpected assignment actual date.'
                    }
                } else {
                    $expectedText = Format-Date $expectedDate

                    if ($expectedDate -eq $data.Finish) {
                        $expectedText = $expectedFinish
                    }

                    if ($a[$field] -cne $expectedText) {
                        throw 'Assignment actual date mismatch.'
                    }
                }
            }

            if ($expected.Work -ne $expected.ActualWork + $expected.RemainingWork) {
                throw 'Assignment work partition mismatch.'
            }

            $sum += $expected.Work
        }

        if ($sum -ne $data.Work) {
            throw 'Task work is not the sum of its assignments.'
        }
    }

    if ($index.Tasks.Count -ne $cells.Count -or
        $index.Resources.Count -ne $expectedAssignments -or
        $index.AssignmentCount -ne $expectedAssignments) {
        throw 'Unexpected sent row counts.'
    }

    $expectedCalendars = 1
    if ($form -eq 'F3') {
        $expectedCalendars += $expectedAssignments
    }

    if ($calendarRows.Count -ne $expectedCalendars) {
        throw 'Unexpected calendar count.'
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
    if (-not $state.Owned -or $null -eq $state.Project) {
        return $false
    }

    if ($app.Projects.Count -le $state.Before) { return $false }

    $active = $app.ActiveProject

    if (-not (Test-SameComObject $active $state.Project)) {
        return $false
    }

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

    if ($ok -is [bool] -and -not $ok) {
        throw 'Project close failed.'
    }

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

    if ([IO.File]::Exists($saved)) {
        throw 'Output file already exists.'
    }

    $existing = New-Object 'System.Collections.Generic.List[object]'

    for ($i = 1; $i -le $state.Before; $i++) {
        $existing.Add($app.Projects.Item($i))
    }

    try {
        try {
            if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
            $ok = Invoke-Named 'FileOpenEx' @(
                [IO.Path]::GetFullPath($sent), '0', 'MSProject.XML'
            ) @('Name','Merge','FormatID')
        } finally {
            # An unsuccessful import can still create an active project.
            if ($app.Projects.Count -gt $state.Before) {
                $p = $app.ActiveProject

                if ([string]$p.FullName -eq $state.OldName) {
                    $alreadyOpen = $false

                    foreach ($oldProject in $existing) {
                        if (Test-SameComObject $p $oldProject) {
                            $alreadyOpen = $true
                            break
                        }
                    }

                    if (-not $alreadyOpen) {
                        $state.Project = $p
                        $state.Owned = $true
                    }
                }
            }
        }

        if ($ok -is [bool] -and -not $ok) {
            throw 'FileOpenEx failed.'
        }

        Assert-Owned $state

        if ([IO.File]::Exists($saved)) {
            throw 'Output file appeared before save.'
        }

        $state.Saving = $true

        $ok = Invoke-Named 'FileSaveAs' @(
            [IO.Path]::GetFullPath($saved), 'MSProject.XML'
        ) @('Name','FormatID')

        if ($ok -is [bool] -and -not $ok) {
            throw 'FileSaveAs failed.'
        }

        Assert-Owned $state

        if (-not [IO.File]::Exists($saved)) {
            throw 'XML output missing.'
        }
    } finally {
        try {
            Close-Owned $state
        } finally {
            if ($state.Saving) {
                Protect-SavedXml $saved
            }

            $existing.Clear()
        }
    }

    return ,(Read-Xml $saved)
}

function Get-FieldClass($cell, $calendar, $field, $left, $right) {
    if ($left -ceq $right) { return 'HOLD' }

    if ($field -eq 'Stop' -and $cell.State -eq 'C' -and
        $left -eq '(none)') {
        return 'HOLD'
    }

    if ($left -eq '(none)' -or $right -eq '(none)' -or
        $left -eq '' -or $right -eq '') {
        return 'CHANGED'
    }

    $delta = $null

    try {
        if ($dateFields -contains $field) {
            $a = Read-Date $left
            $b = Read-Date $right

            if ($a -eq $b) {
                $old24 = $left -match 'T24:00:00'
                $new24 = $right -match 'T24:00:00'

                if ($old24 -ne $new24) { return 'EQUIV' }
                return 'HOLD'
            }

            if ($a -lt $b) {
                $delta = Get-WorkingMinutes $calendar $a $b
            } else {
                $delta = Get-WorkingMinutes $calendar $b $a
            }

            if ($delta -eq 0) { return 'EQUIV' }
        } elseif ($field -match 'Duration$|Work$') {
            $a = [Xml.XmlConvert]::ToTimeSpan($left)
            $b = [Xml.XmlConvert]::ToTimeSpan($right)

            if ($a.Ticks -eq $b.Ticks) { return 'HOLD' }

            $delta = [math]::Abs(($b - $a).TotalMinutes)
        } elseif ($field -in @('Units','PercentComplete','ResourceUID','AssignmentCount')) {
            $a = [decimal]::Parse(
                $left, [Globalization.NumberStyles]::Float, $invariant
            )
            $b = [decimal]::Parse(
                $right, [Globalization.NumberStyles]::Float, $invariant
            )

            if ($a -eq $b) { return 'HOLD' }
        }
    } catch {
        return 'CHANGED'
    }

    if ($cell.State -eq 'O' -and
        $roundFields -contains $field -and
        $null -ne $delta) {

        $duration = [double]$cell.Data.Duration
        $actual = [double]$cell.Data.ActualDuration
        $percent = [double]$cell.Data.PercentComplete

        $rounded = (100.0 * $actual) -ne ($percent * $duration)
        $tolerance = $duration * 0.005

        if ($rounded -and $delta -gt 0 -and
            $delta -le ($tolerance + 0.0000001)) {
            return 'ROUND'
        }
    }

    return 'CHANGED'
}

function Add-Comparison(
    $result,
    $cell,
    $calendar,
    $field,
    $prefix,
    $left,
    $right
) {
    $class = Get-FieldClass $cell $calendar $field $left $right
    $label = $prefix + $field
    $mark = $class

    if ($class -eq 'HOLD') {
        $mark = 'SAME'
    } else {
        $change = "$label $left -> $right"

        if ($class -in @('ROUND','EQUIV')) {
            $change += " [$class]"
        }

        $result.Changes.Add($change)

        if ($rank[$class] -gt $rank[$result.Class]) {
            $result.Class = $class
        }
    }

    [void]$result.Log.AppendLine("  $mark $label : $left -> $right")
}

function Compare-Cell($cell, $calendar, $before, $after, $logBuffer) {
    $name = $cell.Data.Name
    $task = $before.Tasks[$name]
    $savedTask = $after.Tasks[$name]

    if ($null -eq $task) { throw 'Sent task missing from comparison.' }

    $result = @{
        Class = 'HOLD'
        Changes = New-Object 'System.Collections.Generic.List[string]'
        Log = $logBuffer
    }

    [void]$logBuffer.AppendLine("[$name $($cell.Form)] SENT -> SAVED")

    if ($null -eq $savedTask) {
        $result.Class = 'CHANGED'
        $result.Changes.Add('Task present -> (none)')
        [void]$logBuffer.AppendLine('  CHANGED Task present -> (none)')
    }

    foreach ($field in $taskFields) {
        $left = Get-Value $task $field
        $right = Get-Value $savedTask $field

        Add-Comparison $result $cell $calendar $field '' $left $right
    }

    $old = @(Get-Assignments $before $task)
    $new = @(Get-Assignments $after $savedTask)

    Add-Comparison $result $cell $calendar 'AssignmentCount' '' `
        ([string]$old.Count) ([string]$new.Count)

    # Match unchanged resource UIDs first. Pair the remaining assignments
    # in UID order to report changed UIDs directly.
    $old = @($old | Sort-Object { [int]$_['ResourceUID'] })
    $new = @($new | Sort-Object { [int]$_['ResourceUID'] })

    $used = @{}
    $pairs = New-Object 'System.Collections.Generic.List[object]'
    $unmatched = New-Object 'System.Collections.Generic.List[object]'

    foreach ($a in $old) {
        $found = -1

        for ($j = 0; $j -lt $new.Count; $j++) {
            if ($used.ContainsKey($j)) { continue }

            if ($a['ResourceUID'] -eq $new[$j]['ResourceUID']) {
                $found = $j
                break
            }
        }

        if ($found -ge 0) {
            $used[$found] = $true

            $pairs.Add([pscustomobject]@{
                Old = $a
                New = $new[$found]
            })
        } else {
            $unmatched.Add($a)
        }
    }

    foreach ($a in $unmatched) {
        $b = $null

        for ($j = 0; $j -lt $new.Count; $j++) {
            if (-not $used.ContainsKey($j)) {
                $used[$j] = $true
                $b = $new[$j]
                break
            }
        }

        $pairs.Add([pscustomobject]@{
            Old = $a
            New = $b
        })
    }

    for ($j = 0; $j -lt $new.Count; $j++) {
        if (-not $used.ContainsKey($j)) {
            $pairs.Add([pscustomobject]@{
                Old = $null
                New = $new[$j]
            })
        }
    }

    $i = 0

    foreach ($pair in $pairs) {
        $i++
        $prefix = "Assignment$i/"
        $a = $pair.Old
        $b = $pair.New

        foreach ($field in $assignmentFields) {
            $left = Get-Value $a $field
            $right = Get-Value $b $field

            Add-Comparison $result $cell $calendar $field $prefix $left $right
        }

        if ($null -ne $a -and $null -ne $b) {
            $oldUid = $a['ResourceUID']
            $newUid = $b['ResourceUID']

            if ($oldUid -eq $newUid) {
                $sameResource = $before.Resources.ContainsKey($oldUid) -and
                                $after.Resources.ContainsKey($newUid)

                if ($sameResource) {
                    $sameResource = $before.Resources[$oldUid]['Name'] -ceq
                                    $after.Resources[$newUid]['Name']
                }

                if (-not $sameResource) {
                    $result.Class = 'CHANGED'
                    $result.Changes.Add("${prefix}ResourceIdentity same -> different")
                    [void]$logBuffer.AppendLine(
                        "  CHANGED ${prefix}ResourceIdentity same -> different"
                    )
                }
            }
        }
    }

    $cell.Class = $result.Class
    $cell.Changes = $result.Changes.ToArray() -join '; '

    [void]$logBuffer.AppendLine("CASE $name $($cell.Form) $($cell.Class)")
}

function Write-LogBuffer($buffer) {
    if ($buffer.Length -gt 0) {
        [IO.File]::AppendAllText($log, $buffer.ToString(), $utf8)
        [void]$buffer.Clear()
    }
}

function Invoke-TrialJob($batch, $form) {
    $tag = "$batch-$form"
    $cells = $jobs[$tag].ToArray()

    if ($cells.Count -eq 0) { return }

    $calendar = $calendars[$batch]
    $sent = Join-Path $OutputDir "$tag-sent.xml"
    $saved = Join-Path $OutputDir "$tag-saved.xml"
    $buffer = New-Object System.Text.StringBuilder
    $stage = 'Build'
    $jobTimer = [Diagnostics.Stopwatch]::StartNew()

    Say "FILE $tag tasks=$($cells.Count)"

    try {
        if ([IO.File]::Exists($sent) -or [IO.File]::Exists($saved)) {
            throw 'Trial output file already exists.'
        }

        foreach ($cell in $cells) {
            $data = $cell.Data
            $stopText = '(none)'

            if ($null -ne $data.Stop) {
                $stopText = Format-Date $data.Stop
            }

            $startText = Format-Date $data.Start
            $plannedText = Format-Date $data.Planned
            $finishText = Format-Finish $data.Finish $data.Spelling

            [void]$buffer.AppendLine(
                "BUILD $($data.Name) start=$startText planned=$plannedText stop=$stopText finish=$finishText"
            )
            [void]$buffer.AppendLine(
                "  minutes=$($data.Duration) actual=$($data.ActualDuration) remaining=$($data.RemainingDuration) percent=$($data.PercentComplete) work=$($data.Work) people=$($data.Assignments.Count)"
            )
        }

        Write-LogBuffer $buffer

        $x = New-TrialXml $tag $calendar $form $cells
        Save-CleanXml $x $sent

        # Verify the actual serialized input before opening it in Project.
        $stage = 'Validate'
        $x = Read-Xml $sent
        $before = Get-XmlIndex $x
        Test-SentXml $x $before $form $cells

        $stage = 'OpenSave'
        $y = Invoke-ProjectFile $sent $saved

        $stage = 'ReadSaved'
        $after = Get-XmlIndex $y

        $stage = 'Compare'

        foreach ($cell in $cells) {
            try {
                Compare-Cell $cell $calendar $before $after $buffer
            } catch {
                $cell.Class = 'OPENFAIL'
                $cell.Changes = 'Comparison expected -> unavailable'
                Report-Failure "CASE $($cell.Data.Name) $form" $_
            }
        }

        Write-LogBuffer $buffer
    } catch {
        Write-LogBuffer $buffer

        foreach ($cell in $cells) {
            if ($cell.Class -eq 'OPENFAIL') {
                $cell.Changes = "$stage expected -> unavailable"
            }
        }

        Report-Failure "FILE $tag $stage" $_
    } finally {
        Write-LogBuffer $buffer
        $jobTimer.Stop()
    }

    $counts = @{}

    foreach ($class in $classes) {
        $counts[$class] = 0
    }

    foreach ($cell in $cells) {
        $counts[$cell.Class]++
    }

    $seconds = $jobTimer.Elapsed.TotalSeconds.ToString('0.0', $invariant)

    Say "SUMMARY $tag HOLD=$($counts.HOLD) ROUND=$($counts.ROUND) EQUIV=$($counts.EQUIV) CHANGED=$($counts.CHANGED) OPENFAIL=$($counts.OPENFAIL) seconds=$seconds"
}

function Get-MatrixValue($situation, $state) {
    foreach ($class in 'HOLD','ROUND','EQUIV') {
        foreach ($form in $forms) {
            $key = "$situation|$state|$form"
            $cell = $cellMap[$key]

            if ($null -eq $cell -or $cell.Class -ne $class) {
                continue
            }

            if ($class -eq 'HOLD') {
                if ($form -eq 'F0') { return 'HOLD F0' }
                return "FORM $form"
            }

            return "$class $form"
        }
    }

    return 'CHANGED'
}

function Write-Results {
    $cellLines = New-Object 'System.Collections.Generic.List[string]'
    $matrixLines = New-Object 'System.Collections.Generic.List[string]'
    $formLines = New-Object 'System.Collections.Generic.List[string]'

    $cellLines.Add("situation`tstate`tform`tclass`tchanged fields")

    foreach ($cell in $allCells) {
        $changes = [string]$cell.Changes
        $changes = $changes -replace '[\r\n\t]', ' '

        $cellLines.Add((@(
            $cell.Situation
            $cell.State
            $cell.Form
            $cell.Class
            $changes
        ) -join "`t"))
    }

    $matrixLines.Add("situation`tNS`tIP`tS`tO`tC")

    foreach ($situation in $situations) {
        $values = New-Object 'System.Collections.Generic.List[string]'
        $values.Add($situation.Id)

        foreach ($state in $states) {
            $values.Add((Get-MatrixValue $situation.Id $state))
        }

        $matrixLines.Add(($values.ToArray() -join "`t"))
    }

    $formLines.Add("form`tHOLD`tROUND`tEQUIV`tCHANGED`tOPENFAIL`tTOTAL")

    foreach ($form in $forms) {
        $counts = @{}
        $total = 0

        foreach ($class in $classes) {
            $counts[$class] = 0
        }

        foreach ($cell in $allCells) {
            if ($cell.Form -ne $form) { continue }

            $counts[$cell.Class]++
            $total++
        }

        $formLines.Add((@(
            $form
            $counts.HOLD
            $counts.ROUND
            $counts.EQUIV
            $counts.CHANGED
            $counts.OPENFAIL
            $total
        ) -join "`t"))
    }

    [IO.File]::WriteAllLines($cellsPath, $cellLines.ToArray(), $utf8)
    [IO.File]::WriteAllLines($matrixPath, $matrixLines.ToArray(), $utf8)
    [IO.File]::WriteAllLines($formsPath, $formLines.ToArray(), $utf8)

    Say ''
    Say 'matrix.tsv'

    foreach ($line in $matrixLines) {
        Say $line
    }

    Say ''
    Say 'forms.tsv'

    foreach ($line in $formLines) {
        Say $line
    }
}

try {
    Say 'MSP trial 23'
    Say 'NS=not started IP=in progress S=suspended O=past planned finish C=complete'
    Say 'w=working boundary exception b=23:59 finish x=24:00 finish'
    Say 'F0=GRS project calendar only'
    Say 'F1=task calendar, IgnoreResourceCalendar 0'
    Say 'F2=task calendar, IgnoreResourceCalendar 1'
    Say 'F3=F2 plus inherited resource calendars'
    Say 'F4=F2 with fixed duration'
    Say 'F5=F2 without ConstraintType and ConstraintDate'
    Say 'Resume and ResumeValid are ignored. Added Stop on complete tasks is ignored.'
    Say 'PeakUnits is accepted when Units is absent.'
    Say 'EQUIV retains a changed date with no working-time difference.'
    Say 'ROUND is limited to O progress fields and 0.5 percent of task duration.'
    Say 'Matrix preference is HOLD, ROUND, EQUIV, then CHANGED.'
    Say 'OPENFAIL counts are retained separately in forms.tsv.'
    Say 'Matrix CHANGED means that no form qualified as HOLD, ROUND or EQUIV.'

    Initialize-Fixtures
    Test-Calendars
    Initialize-Jobs

    Say "FIXTURES situations=$($situations.Count) states=$($states.Count) forms=$($forms.Count) cells=$($allCells.Count) files=$($jobs.Count)"
    Say 'Calendar and progress fixture checks passed.'

    $app = New-Object -ComObject MSProject.Application
    $started = -not $running
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false

    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    # Reuse one application and import whole calendar batches.
    # Do not stop after a successful form or a failed import.
    foreach ($form in $forms) {
        foreach ($batch in $batches) {
            try {
                Invoke-TrialJob $batch $form
            } catch {
                Report-Failure "JOB $batch-$form" $_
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

    # Repeat privacy blanking even after an import, save or close failure.
    foreach ($file in @(Get-ChildItem -LiteralPath $OutputDir -Filter '*.xml' -File)) {
        try {
            Protect-SavedXml $file.FullName
        } catch {
            Report-Failure 'XML metadata cleanup' $_
        }
    }
}

foreach ($cell in $allCells) {
    if ($cell.Changes -eq 'RoundTrip (pending) -> (unavailable)') {
        $cell.Changes = 'RoundTrip expected -> unavailable'
        $exitCode = 1
    }
}

$timer.Stop()
$elapsed = $timer.Elapsed.TotalSeconds.ToString('0.0', $invariant)
Say "Elapsed seconds before final tables: $elapsed"

if ($timer.Elapsed.TotalMinutes -ge 9) {
    $exitCode = 1
    Say 'NG: Runtime reached the nine-minute target limit.'
}

if ($exitCode -eq 0) {
    Say 'OK'
} else {
    Say 'NG: see individual tests'
}

try {
    Write-Results
} catch {
    Report-Failure 'Write results' $_
}

exit $exitCode
