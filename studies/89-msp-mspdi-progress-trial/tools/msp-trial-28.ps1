#Requires -Version 5.1
# MSP trial 28: unfinished tasks past planned finish.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# Every case starts February 3, 2026. Case a stops February 10 at 17:00.
# The planned working duration is the completed portion. The tested
# finish extends that plan by the specified remaining working minutes.
# One assignee has 100 percent units. Two have 50 percent each.
# Z0: 8 hours remaining.
# Z1: exact integer progress, preferring 4..8 hours, then up to 16.
# Z2: fixed duration and no assignment Stop.
# Z3: explicit daily actual and remaining timephased assignment work.
# Z4: task PercentWorkComplete, no assignment PercentWorkComplete.
# HOLD tests the task Stop exactly. Other changes are reported separately.

param([Parameter(Mandatory = $true)][string]$OutputDir)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}
$folder = Get-Item -LiteralPath $OutputDir -Force
if (-not $folder.PSIsContainer) { throw 'OutputDir must be a directory.' }
$OutputDir = $folder.FullName
if (@(Get-ChildItem -LiteralPath $OutputDir -Force).Count) {
    throw 'OutputDir must be empty.'
}

$log = Join-Path $OutputDir 'run.txt'
$tablePath = Join-Path $OutputDir 'over28.tsv'
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
# A person may be using Project. Then this script does nothing at all.
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }
$app = $null
$alerts = $null
$haveAlerts = $false
$started = $false
$exitCode = 0
$invariant = [Globalization.CultureInfo]::InvariantCulture
$ns = 'http://schemas.microsoft.com/project'
$results = @()
$columns = 'Case Assignees Form RemainingH Percent Stop Finish Class StopDayMoved Status' -split ' '
$cases = [ordered]@{ a=48; b=80; c=96; d=24; e=40 }
$resourceNames = 'Lead','Member'
$base = [Xml.XmlConvert]::ToDateTime(
    '2026-02-03T08:00:00',[Xml.XmlDateTimeSerializationMode]::RoundtripKind
)

function Say($text) {
    Write-Host $text
    Add-Content -LiteralPath $log -Value $text -Encoding UTF8
}

function Report-Failure($label,$record,$probe = $null) {
    $line = $record.InvocationInfo.ScriptLineNumber
    $type = $record.Exception.GetBaseException().GetType().Name
    if ($null -eq $probe) {
        $script:exitCode = 1
        Say "$label NG (line $line): $type"
    } else {
        $probe.Partial = $true
        Say "  $label ERROR (line $line): $type"
    }
}

function Invoke-Named($name,$values,$argNames) {
    $app.GetType().InvokeMember(
        $name,[Reflection.BindingFlags]::InvokeMethod,$null,$app,
        [object[]]$values,$null,$null,[string[]]$argNames
    )
}

function Read-Xml($path) {
    $x = New-Object System.Xml.XmlDocument
    $x.XmlResolver = $null
    $x.PreserveWhitespace = $true
    $x.Load($path)
    return ,$x
}

function Save-CleanXml($x,$path) {
    foreach ($n in 'Author','LastAuthor','Manager','Company') {
        foreach ($e in @($x.SelectNodes("//*[local-name()='$n']"))) {
            $e.InnerText = ''
        }
    }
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

function Get-Leaf($e,$name) {
    if ($null -ne $e -and $null -ne $e[$name]) {
        return $e[$name].InnerText
    }
}

function Get-Rows($x,$name) {
    foreach ($e in $x.GetElementsByTagName($name,$ns)) { $e }
}

function Add-Fields($parent,$values) {
    foreach ($key in $values.Keys) {
        if ($null -eq $values[$key]) { continue }
        $e = $parent.OwnerDocument.CreateElement($key,$ns)
        $e.InnerText = [string]$values[$key]
        [void]$parent.AppendChild($e)
    }
}

function Add-Row($parent,$name,$values = @{}) {
    $e = $parent.OwnerDocument.CreateElement($name,$ns)
    Add-Fields $e $values
    [void]$parent.AppendChild($e)
    return ,$e
}

function Format-Date([datetime]$date) {
    return $date.ToString('yyyy-MM-ddTHH:mm:ss',$invariant)
}

function Read-Date($value) {
    return [Xml.XmlConvert]::ToDateTime(
        $value,[Xml.XmlDateTimeSerializationMode]::RoundtripKind
    )
}

function Format-Number($value) {
    if ($null -eq $value) { return '-' }
    return ([decimal]$value).ToString('0.##########',$invariant)
}

function Format-Seconds([long]$seconds) {
    if ($seconds -lt 0) { throw 'Negative duration.' }
    $h = [long][math]::Floor($seconds / 3600.0)
    $m = [int][math]::Floor(($seconds % 3600) / 60.0)
    $s = $seconds % 60
    return "PT${h}H${m}M${s}S"
}

function Format-Minutes([decimal]$minutes) {
    return Format-Seconds ([long]($minutes * 60))
}

function Get-Minutes($value) {
    return [decimal]([Xml.XmlConvert]::ToTimeSpan($value).Ticks) / 600000000
}

function Get-Percent($done,$total) {
    if ($done -eq 0) { return 0 }
    if ($done -eq $total) { return 100 }
    $p = [int][math]::Round(100.0 * $done / $total,0,
        [MidpointRounding]::AwayFromZero)
    return [math]::Max(1,[math]::Min(99,$p))
}

function Get-Shifts([datetime]$day) {
    if ([int]$day.DayOfWeek -notin 1..5) { return }
    foreach ($h in 8,13) { $day.Date.AddHours($h) }
}

function Add-WorkingMinutes([datetime]$start,[int]$minutes) {
    if ($minutes -lt 0) { throw 'Negative working time.' }
    if ($minutes -eq 0) { return $start }
    $day = $start.Date
    while ($minutes -gt 0) {
        foreach ($shift in @(Get-Shifts $day)) {
            $end = $shift.AddHours(4)
            $a = $shift
            if ($a -lt $start) { $a = $start }
            if ($end -le $a) { continue }
            $n = [int]($end - $a).TotalMinutes
            if ($minutes -le $n) { return $a.AddMinutes($minutes) }
            $minutes -= $n
        }
        $day = $day.AddDays(1)
    }
}

function Get-WorkingMinutes([datetime]$from,[datetime]$to) {
    if ($to -lt $from) { throw 'Invalid working dates.' }
    $minutes = [decimal]0
    for ($day = $from.Date; $day -le $to.Date; $day = $day.AddDays(1)) {
        foreach ($shift in @(Get-Shifts $day)) {
            $a = $shift
            $b = $shift.AddHours(4)
            if ($a -lt $from) { $a = $from }
            if ($b -gt $to) { $b = $to }
            if ($b -gt $a) {
                $minutes += [decimal]($b - $a).Ticks / 600000000
            }
        }
    }
    return $minutes
}

function New-ProjectXml($tag,$start,$finish) {
    $x = New-Object System.Xml.XmlDocument
    $x.XmlResolver = $null
    $x.PreserveWhitespace = $true
    [void]$x.AppendChild($x.CreateXmlDeclaration('1.0','utf-8',$null))
    $root = $x.CreateElement('Project',$ns)
    [void]$x.AppendChild($root)
    Add-Fields $root ([ordered]@{
        SaveVersion=14; Name="$tag-sent"; ScheduleFromStart=1
        StartDate=$start; FinishDate=$finish; CalendarUID=1
        DefaultStartTime='08:00:00'; DefaultFinishTime='17:00:00'
        MinutesPerDay=480; MinutesPerWeek=2400; DaysPerMonth=20
        DefaultTaskType=0; DurationFormat=7; WorkFormat=2
    })
    $cals = Add-Row $root 'Calendars'
    $cal = Add-Row $cals 'Calendar' ([ordered]@{
        UID=1; Name='GRS'; IsBaseCalendar=1; BaseCalendarUID=-1
    })
    $days = Add-Row $cal 'WeekDays'
    foreach ($d in 1..7) {
        $working = [int]($d -in 2..6)
        $day = Add-Row $days 'WeekDay' ([ordered]@{
            DayType=$d; DayWorking=$working
        })
        if ($working) {
            $times = Add-Row $day 'WorkingTimes'
            foreach ($h in 8,13) {
                [void](Add-Row $times 'WorkingTime' ([ordered]@{
                    FromTime=('{0:00}:00:00' -f $h)
                    ToTime=('{0:00}:00:00' -f ($h + 4))
                }))
            }
        }
    }
    [void](Add-Row $cal 'Exceptions')
    foreach ($name in 'Tasks','Resources','Assignments') {
        [void](Add-Row $root $name)
    }
    return ,$x
}

function Find-Remaining([int]$done) {
    # Descending in the preferred range gives the exact value nearest 8 h.
    # If no exact value exists, minimize the distance to integer percent.
    $best = 480
    $bestError = [double]::PositiveInfinity
    foreach ($m in (@(480..240) + @(481..960))) {
        $total = $done + $m
        $numerator = 100 * $done
        if (($numerator % $total) -eq 0) {
            return @{ Minutes=$m; Exact=$true; Error=0 }
        }
        $p = Get-Percent $done $total
        $err = [math]::Abs($numerator / [double]$total - $p)
        if ($err -lt $bestError -or
            ($err -eq $bestError -and
             [math]::Abs($m - 480) -lt [math]::Abs($best - 480))) {
            $best = $m
            $bestError = $err
        }
    }
    return @{ Minutes=$best; Exact=$false; Error=$bestError }
}

function Get-Jobs {
    foreach ($key in $cases.Keys) {
        $done = $cases[$key] * 60
        $choice = Find-Remaining $done
        foreach ($count in 1,2) {
            foreach ($form in 'Z0','Z1','Z2','Z3','Z4') {
                $left = 480
                if ($form -eq 'Z1') { $left = $choice.Minutes }
                [pscustomobject]@{
                    Case=$key; Count=$count; Form=$form
                    Done=$done; Left=$left; Choice=$choice
                    Tag="Over-$key-$count-$form"
                }
            }
        }
    }
}

function Add-TimephasedWork($a,$id,$job,$stop,$finish) {
    # Daily records use the assignment UID and the working-day boundaries.
    # Type 2 is actual work. Type 1 is remaining work.
    for ($day = $base.Date; $day -le $finish.Date; $day = $day.AddDays(1)) {
        $shifts = @(Get-Shifts $day)
        if (-not $shifts.Count) { continue }
        $from = $shifts[0]
        $to = $shifts[-1].AddHours(4)
        if ($to -gt $finish) { $to = $finish }
        if ($to -le $from) { continue }
        $type = if ($to -le $stop) { 2 } else { 1 }
        $minutes = Get-WorkingMinutes $from $to
        $value = Format-Minutes ($minutes / $job.Count)
        [void](Add-Row $a 'TimephasedData' ([ordered]@{
            Type=$type; UID=$id; Start=(Format-Date $from)
            Finish=(Format-Date $to); Unit=2; Value=$value
        }))
        Say "  TIMEPHASED assignment=$id type=$type day=$(Format-Date $from) work=$value"
    }
}

function New-TrialXml($job) {
    $done = $job.Done
    $left = $job.Left
    $total = $done + $left
    $pct = Get-Percent $done $total
    $stopDate = Add-WorkingMinutes $base $done
    $finishDate = Add-WorkingMinutes $stopDate $left
    $start = Format-Date $base
    $stop = Format-Date $stopDate
    $finish = Format-Date $finishDate
    $type = [int]($job.Form -eq 'Z2')
    $assignmentStop = $stop
    $workPercent = $null
    if ($job.Form -eq 'Z2') { $assignmentStop = $null }
    if ($job.Form -eq 'Z4') { $workPercent = $pct }
    if ($job.Form -eq 'Z1') {
        $choice = $job.Choice
        Say "Z1 remainingMinutes=$left exact=$($choice.Exact) percentageError=$(Format-Number $choice.Error)"
        if (-not $choice.Exact) {
            Say 'Z1 NO EXACT INTEGER PERCENT in 240..960 minutes. Using nearest.'
        } elseif ($left -gt 480) {
            Say 'Z1 no exact value in 240..480 minutes. Extended search to 960.'
        }
    }
    $ratio = [decimal]100 * $done / $total
    $drift = [decimal]$pct * $total / 100 - $done
    Say "BUILD start=$start plannedFinish=$stop finish=$finish stop=$stop"
    Say "  minutes=$total done=$done left=$left percent=$pct exactPercent=$(Format-Number $ratio)"
    Say "  predicted integer-percent drift minutes=$(Format-Number $drift)"
    $x = New-ProjectXml $job.Tag $start $finish
    $root = $x.DocumentElement
    [void](Add-Row $root['Tasks'] 'Task' ([ordered]@{
        UID=1; ID=1; Name='Overrun'; Type=$type
        WBS='1'; OutlineNumber='1'; OutlineLevel=1
        Start=$start; Finish=$finish
        Duration=(Format-Minutes $total); DurationFormat=7
        Stop=$stop; Milestone=0; Summary=0
        PercentComplete=$pct; PercentWorkComplete=$workPercent
        ActualStart=$start; ActualDuration=(Format-Minutes $done)
        RemainingDuration=(Format-Minutes $left)
        ConstraintType=2; CalendarUID=1; ConstraintDate=$start
        IgnoreResourceCalendar=1; Manual=0
    }))
    $units = Format-Number ([decimal]1 / $job.Count)
    for ($id = 1; $id -le $job.Count; $id++) {
        [void](Add-Row $root['Resources'] 'Resource' ([ordered]@{
            UID=$id; ID=$id; Name=$resourceNames[$id - 1]
            Type=1; MaxUnits='1'
        }))
        $a = Add-Row $root['Assignments'] 'Assignment' ([ordered]@{
            UID=$id; TaskUID=1; ResourceUID=$id; ActualStart=$start
            ActualWork=(Format-Minutes ([decimal]$done / $job.Count))
            Finish=$finish
            RemainingWork=(Format-Minutes ([decimal]$left / $job.Count))
            Start=$start; Stop=$assignmentStop; Units=$units
            Work=(Format-Minutes ([decimal]$total / $job.Count))
        })
        Say "  Assignment=$id units=$units stop=$assignmentStop work=$(Get-Leaf $a 'Work') actual=$(Get-Leaf $a 'ActualWork') remaining=$(Get-Leaf $a 'RemainingWork')"
        if ($job.Form -eq 'Z3') {
            Add-TimephasedWork $a $id $job $stopDate $finishDate
        }
    }
    return ,$x
}

function Test-SentXml($x,$job) {
    $tasks = @(Get-Rows $x 'Task')
    $aa = @(Get-Rows $x 'Assignment')
    if ($x.DocumentElement.NamespaceURI -ne $ns -or $tasks.Count -ne 1 -or
        $aa.Count -ne $job.Count -or
        @(Get-Rows $x 'Resource').Count -ne $job.Count -or
        @(Get-Rows $x 'WeekDay').Count -ne 7) {
        throw 'Incorrect fixture structure.'
    }
    foreach ($n in 'Resume','ResumeValid','ActualFinish') {
        if (@(Get-Rows $x $n).Count) { throw 'Forbidden fixture field.' }
    }
    $t = $tasks[0]
    $done = $job.Done
    $left = $job.Left
    $total = $done + $left
    $pct = Get-Percent $done $total
    $start = Read-Date (Get-Leaf $t 'Start')
    $stop = Read-Date (Get-Leaf $t 'Stop')
    $finish = Read-Date (Get-Leaf $t 'Finish')
    if ($start -ne $base -or $stop.TimeOfDay -ne [timespan]'17:00:00' -or
        (Get-WorkingMinutes $start $stop) -ne $done -or
        (Get-WorkingMinutes $stop $finish) -ne $left -or
        (Get-Minutes (Get-Leaf $t 'Duration')) -ne $total -or
        (Get-Minutes (Get-Leaf $t 'ActualDuration')) -ne $done -or
        (Get-Minutes (Get-Leaf $t 'RemainingDuration')) -ne $left -or
        [int](Get-Leaf $t 'PercentComplete') -ne $pct -or
        [int](Get-Leaf $t 'Type') -ne [int]($job.Form -eq 'Z2') -or
        (Get-Leaf $t 'ActualStart') -ne (Get-Leaf $t 'Start') -or
        (Get-Leaf $t 'ConstraintType') -ne '2' -or
        (Get-Leaf $t 'CalendarUID') -ne '1' -or
        $t['ConstraintType'].NextSibling.LocalName -ne 'CalendarUID' -or
        $t['CalendarUID'].NextSibling.LocalName -ne 'ConstraintDate' -or
        (Get-Leaf $t 'ConstraintDate') -ne (Get-Leaf $t 'Start') -or
        (Get-Leaf $t 'IgnoreResourceCalendar') -ne '1' -or
        $null -ne $t['Cost']) { throw 'Incorrect fixture task.' }
    if ($job.Case -eq 'a' -and (Format-Date $stop) -ne '2026-02-10T17:00:00') {
        throw 'Incorrect six-day control.'
    }
    if ($job.Form -eq 'Z1' -and $job.Choice.Exact -and
        ((100 * $done) % $total) -ne 0) { throw 'Incorrect Z1 percentage.' }
    if ($job.Form -eq 'Z4') {
        if ((Get-Leaf $t 'PercentWorkComplete') -ne [string]$pct) {
            throw 'Missing Z4 work percent.'
        }
    } elseif ($null -ne $t['PercentWorkComplete']) {
        throw 'Unexpected work percent.'
    }
    foreach ($a in $aa) {
        if ((Get-Leaf $a 'TaskUID') -ne '1' -or
            (Get-Leaf $a 'Units') -ne (Format-Number ([decimal]1 / $job.Count)) -or
            (Get-Minutes (Get-Leaf $a 'Work')) * $job.Count -ne $total -or
            (Get-Minutes (Get-Leaf $a 'ActualWork')) * $job.Count -ne $done -or
            (Get-Minutes (Get-Leaf $a 'RemainingWork')) * $job.Count -ne $left -or
            $null -ne $a['PercentWorkComplete']) {
            throw 'Incorrect fixture assignment.'
        }
        foreach ($f in 'Start','Finish','ActualStart','Stop') {
            if ($f -eq 'Stop' -and $job.Form -eq 'Z2') {
                if ($null -ne $a['Stop']) { throw 'Z2 assignment Stop present.' }
            } elseif ((Get-Leaf $a $f) -ne (Get-Leaf $t $f)) {
                throw 'Assignment date mismatch.'
            }
        }
        $phases = @($a.GetElementsByTagName('TimephasedData',$ns))
        if ($job.Form -ne 'Z3') {
            if ($phases.Count) { throw 'Unexpected timephased data.' }
            continue
        }
        $actualSum = $remainingSum = [decimal]0
        if ($phases.Count -ne ($done / 480 + 1)) {
            throw 'Incorrect daily record count.'
        }
        foreach ($ph in $phases) {
            $v = Get-Minutes (Get-Leaf $ph 'Value')
            $from = Read-Date (Get-Leaf $ph 'Start')
            $to = Read-Date (Get-Leaf $ph 'Finish')
            if ((Get-Leaf $ph 'UID') -ne (Get-Leaf $a 'UID') -or
                (Get-Leaf $ph 'Unit') -ne '2' -or
                $from.Date -ne $to.Date -or
                $v * $job.Count -ne (Get-WorkingMinutes $from $to)) {
                throw 'Incorrect timephased record.'
            }
            switch (Get-Leaf $ph 'Type') {
                '2' {
                    if ($to -gt $stop) { throw 'Actual work after Stop.' }
                    $actualSum += $v
                }
                '1' {
                    if ($from -lt $stop) { throw 'Remaining work before Stop.' }
                    $remainingSum += $v
                }
                default { throw 'Incorrect timephased type.' }
            }
        }
        if ($actualSum * $job.Count -ne $done -or
            $remainingSum * $job.Count -ne $left) {
            throw 'Incorrect timephased totals.'
        }
    }
}

function Test-SameComObject($a,$b) {
    if ($null -eq $a -or $null -eq $b) { return $false }
    $aa = $a.PSObject.BaseObject
    $bb = $b.PSObject.BaseObject
    if ([object]::ReferenceEquals($aa,$bb)) { return $true }
    $pa = $pb = [IntPtr]::Zero
    try {
        $pa = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($aa)
        $pb = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($bb)
        return $pa -eq $pb
    } finally {
        foreach ($ptr in $pa,$pb) {
            if ($ptr -ne [IntPtr]::Zero) {
                [void][Runtime.InteropServices.Marshal]::Release($ptr)
            }
        }
    }
}

function Assert-Owned($s) {
    if (-not $s.Owned -or $null -eq $s.Project -or
        $app.Projects.Count -le $s.Before) { throw 'Project ownership lost.' }
    $active = $app.ActiveProject
    if (-not (Test-SameComObject $active $s.Project)) {
        throw 'Active project changed.'
    }
    $full = [string]$active.FullName
    if ($full -ne $s.OldName -and
        (-not $s.Saving -or $full -ne $s.NewName)) {
        throw 'Unexpected project name.'
    }
}

function Close-Owned($s) {
    if (-not $s.Owned) { return }
    Assert-Owned $s
    $ok = $app.FileCloseEx(0)
    if ($ok -is [bool] -and -not $ok) { throw 'Project close failed.' }
    $s.Owned = $false
}

function Measure-Project($s,$probe) {
    Assert-Owned $s
    try {
        $work = $s.Project.ProjectSummaryTask.Work
        if ($null -eq $work) { throw 'Missing project work.' }
        Say "  COM ProjectSummaryTask.Work minutes=$(Format-Number $work)"
    } catch {
        Report-Failure 'COM ProjectSummaryTask.Work' $_ $probe
    }
    try {
        $task = $s.Project.Tasks.Item(1)
        if ($null -eq $task -or [string]$task.Name -cne 'Overrun') {
            throw 'Imported task missing.'
        }
        foreach ($f in 'Stop','Finish','PercentComplete','ActualDuration','RemainingDuration') {
            try {
                $v = $task.$f
                if ($null -eq $v -or $v -is [DBNull]) { throw 'Missing COM value.' }
                if ($f -in @('Stop','Finish')) {
                    $v = Format-Date ([Convert]::ToDateTime(
                        $v,[Globalization.CultureInfo]::CurrentCulture
                    ))
                } else {
                    $v = Format-Number $v
                }
                Say "  COM Task.$f=$v"
            } catch { Report-Failure "COM Task.$f" $_ $probe }
        }
    } catch { Report-Failure 'COM Task' $_ $probe }
    Assert-Owned $s
}

function Invoke-ProjectFile($tag,$x,$job,$probe) {
    $sent = Join-Path $OutputDir "$tag-sent.xml"
    $saved = Join-Path $OutputDir "$tag-saved.xml"
    if ([IO.File]::Exists($sent) -or [IO.File]::Exists($saved)) {
        throw 'Trial XML file already exists.'
    }
    Test-SentXml $x $job
    Save-CleanXml $x $sent
    $probe.Sent = Read-Xml $sent
    Test-SentXml $probe.Sent $job
    Say 'FIXTURE OK'
    $s = @{
        Before=[int]$app.Projects.Count; Project=$null
        Owned=$false; Saving=$false
        OldName="$tag-sent"; NewName="$tag-saved"
    }
    try {
        $probe.Phase = 'OPEN'
        try {
            if ($app.Projects.Count -ne 0) { throw 'Another project is open in Project. The trial stops.' }
            $ok = Invoke-Named 'FileOpenEx' @(
                [IO.Path]::GetFullPath($sent),'0','MSProject.XML'
            ) @('Name','Merge','FormatID')
        } finally {
            if ($app.Projects.Count -gt $s.Before) {
                $p = $app.ActiveProject
                if ([string]$p.FullName -eq $s.OldName) {
                    $s.Project = $p
                    $s.Owned = $true
                }
            }
        }
        if (($ok -is [bool] -and -not $ok) -or
            $app.Projects.Count -le $s.Before) { throw 'Import failed.' }
        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $s
        Say 'OPEN OK'
        $probe.Phase = 'COM'
        Measure-Project $s $probe
        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $s
        $probe.Phase = 'SAVE'
        if ([IO.File]::Exists($saved)) { throw 'Output already exists.' }
        $s.Saving = $true
        $ok = Invoke-Named 'FileSaveAs' @(
            [IO.Path]::GetFullPath($saved),'MSProject.XML'
        ) @('Name','FormatID')
        if ($ok -is [bool] -and -not $ok) { throw 'Save failed.' }
        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $s
        $probe.Phase = 'SAVE'
        if (-not [IO.File]::Exists($saved)) { throw 'XML output missing.' }
        Say 'SAVE OK'
        $probe.Phase = 'CLOSE'
    } finally {
        try { Close-Owned $s } finally {
            if ($s.Saving) { Protect-SavedXml $saved }
        }
    }
    $probe.Phase = 'READ'
    return ,(Read-Xml $saved)
}

function Get-Comparable($e,$field) {
    $v = Get-Leaf $e $field
    if ([string]::IsNullOrEmpty($v)) { return '-' }
    if ($field -match 'Duration$|Work$') {
        return Format-Number (Get-Minutes $v)
    }
    if ($field -in @('Start','Finish','Stop','ActualStart','ActualFinish','Resume')) {
        return (Read-Date $v).ToString('yyyy-MM-ddTHH:mm:ss.FFFFFFF',$invariant)
    }
    if ($field -in @('Units','PercentComplete','PercentWorkComplete')) {
        return Format-Number ([decimal]::Parse($v,$invariant))
    }
    return $v
}

function Get-Compact($v) {
    if ($v -like '2026-*') { return $v.Substring(5) }
    return $v
}

function Show-Fields($a,$b,$fields,$label) {
    foreach ($f in $fields) {
        $v = Get-Comparable $a $f
        $w = Get-Comparable $b $f
        $mark = if ($v -ceq $w) { 'SAME' } else { 'DIFF' }
        Say "  $mark ${label}/${f}: $v -> $w"
    }
}

function Get-AssignmentMap($x,$task) {
    $map = @{}
    if ($null -eq $task) { return $map }
    $uid = Get-Leaf $task 'UID'
    foreach ($a in @(Get-Rows $x 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        $rid = Get-Leaf $a 'ResourceUID'
        if ($rid -notmatch '^[1-9]\d*$') {
            Say '  Placeholder assignment ignored'
            continue
        }
        $key = $rid
        $n = 1
        while ($map.ContainsKey($key)) {
            $n++
            $key = "$rid/$n"
        }
        $map[$key] = $a
    }
    return $map
}

function Compare-Trial($x,$y,$row) {
    $t = @(Get-Rows $x 'Task')[0]
    $savedTasks = @(Get-Rows $y 'Task' | Where-Object {
        (Get-Leaf $_ 'UID') -ne '0' -and (Get-Leaf $_ 'Name') -ceq 'Overrun'
    })
    if ($savedTasks.Count -gt 1) { throw 'Ambiguous saved task.' }
    $u = $savedTasks[0]
    if ($null -eq $u) { Say '  DIFF saved task missing' }
    Say 'SENT -> SAVED'
    Say '  Duration and work values below are minutes.'
    $dates = 'Start','Finish','ActualStart','ActualFinish','Stop','Resume','ResumeValid'
    $progress = 'PercentComplete','PercentWorkComplete','Duration','ActualDuration','RemainingDuration'
    $work = 'Work','ActualWork','RemainingWork'
    Show-Fields $t $u ($dates + $progress + $work + @('Type')) 'Task'
    foreach ($f in 'PercentComplete','Stop','Finish') {
        $a = Get-Comparable $t $f
        $b = Get-Comparable $u $f
        $column = if ($f -eq 'PercentComplete') { 'Percent' } else { $f }
        $row[$column] = "$(Get-Compact $a)>$(Get-Compact $b)"
    }
    $before = Get-Comparable $t 'Stop'
    $after = Get-Comparable $u 'Stop'
    $row.Class = if ($before -ceq $after) { 'HOLD' } else { 'CHANGED' }
    if ($after -ne '-') {
        $a = Read-Date $before
        $b = Read-Date $after
        $row.StopDayMoved = if ($a.Date -ne $b.Date) { 'YES' } else { 'NO' }
        $drift = if ($b -ge $a) {
            Get-WorkingMinutes $a $b
        } else {
            -(Get-WorkingMinutes $b $a)
        }
        Say "  Stop drift workingMinutes=$(Format-Number $drift) calendarMinutes=$(Format-Number (($b - $a).TotalMinutes))"
    } else {
        $row.StopDayMoved = '-'
        Say '  SAVED Stop missing'
    }
    $old = Get-AssignmentMap $x $t
    $new = Get-AssignmentMap $y $u
    Say "  Real assignments $($old.Count) -> $($new.Count)"
    $keys = @(@($old.Keys) + @($new.Keys) | Sort-Object -Unique)
    foreach ($key in $keys) {
        $a = $old[$key]
        $b = $new[$key]
        Show-Fields $a $b ($dates + $work + @('Units','PercentWorkComplete')) "Assignment$key"
        $n1 = $n2 = 0
        if ($null -ne $a) { $n1 = $a.GetElementsByTagName('TimephasedData',$ns).Count }
        if ($null -ne $b) { $n2 = $b.GetElementsByTagName('TimephasedData',$ns).Count }
        Say "  Assignment$key TimephasedData rows $n1 -> $n2"
    }
    foreach ($f in $work) {
        $totals = @()
        foreach ($map in $old,$new) {
            $sum = [decimal]0
            $valid = $map.Count -gt 0
            foreach ($a in $map.Values) {
                $v = Get-Leaf $a $f
                if ([string]::IsNullOrEmpty($v)) { $valid = $false; break }
                $sum += Get-Minutes $v
            }
            if ($valid) { $totals += Format-Number $sum }
            else { $totals += '-' }
        }
        Say "  TotalAssignment/${f}: $($totals[0]) -> $($totals[1]) savedTask=$(Get-Comparable $u $f)"
    }
    Say "CLASS=$($row.Class) StopDayMoved=$($row.StopDayMoved)"
}

function Save-ResultTable {
    $lines = @($columns -join "`t")
    foreach ($r in $results) { $lines += ($r.Values -join "`t") }
    Set-Content -LiteralPath $tablePath -Value $lines -Encoding UTF8
}

function Get-FailureStatus($phase) {
    switch ($phase) {
        'OPEN' { return 'REFUSED' }
        'SAVE' { return 'SAVE_FAILED' }
        'OWNERSHIP' { return 'OWNERSHIP' }
        default { return "NG_$phase" }
    }
}

$jobs = @(Get-Jobs)
if ($jobs.Count -ne 50) { throw 'Expected exactly 50 jobs.' }

try {
    Say 'MSP trial 28: keeping Stop on unfinished tasks past planned finish'
    Say 'a=48h b=80h c=96h d=24h e=40h done'
    Say 'One resource at 100 percent or two at 50 percent each.'
    Say 'Z0=8h control. Z1=integer percent. Z2=fixed duration, no assignment Stop.'
    Say 'Z3=daily timephased actual and remaining work. Z4=task work percent.'
    Say 'Z1 prefers an exact value nearest 8h within 4..8h, extending to 16h if needed.'
    Say 'HOLD means exact task Stop retention. StopDayMoved tests the calendar date.'
    Say 'A missing saved Stop is CHANGED with unknown day movement.'
    Say 'Differences are observations. COM errors give PARTIAL status.'
    $app = New-Object -ComObject MSProject.Application
    $started = -not $running
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    foreach ($job in $jobs) {
        $tag = $job.Tag
        $probe = @{ Phase='BUILD'; Partial=$false; Sent=$null }
        $row = [ordered]@{}
        foreach ($c in $columns) { $row[$c] = '-' }
        $row.Case = $job.Case
        $row.Assignees = $job.Count
        $row.Form = $job.Form
        $row.RemainingH = Format-Number ([decimal]$job.Left / 60)
        Say ''
        Say "================ FILE $tag ================"
        try {
            $x = New-TrialXml $job
            $y = Invoke-ProjectFile $tag $x $job $probe
            $probe.Phase = 'COMPARE'
            Compare-Trial $probe.Sent $y $row
            $row.Status = if ($probe.Partial) { 'PARTIAL' } else { 'OK' }
        } catch {
            $failure = $_
            $row.Status = Get-FailureStatus $probe.Phase
            $row.Class = '-'
            Report-Failure "FILE $tag phase=$($probe.Phase)" $failure
        } finally {
            $results += ,$row
            Say "FILE $tag STATUS=$($row.Status)"
            try { Save-ResultTable } catch { Report-Failure 'Intermediate table' $_ }
        }
    }
} catch {
    Report-Failure 'RUN' $_
} finally {
    if ($null -ne $app) {
        if ($haveAlerts) {
            try { $app.DisplayAlerts = $alerts } catch {
                Report-Failure 'Restore DisplayAlerts' $_
            }
        }
        if ($started) {
            try {
                if ($app.Projects.Count -eq 0) { $app.Quit(0) | Out-Null }
                else {
                    $exitCode = 1
                    Say 'NG: Project left running because a project remains open'
                }
            } catch { Report-Failure 'Quit' $_ }
        }
    }
    foreach ($file in @(Get-ChildItem -LiteralPath $OutputDir -Filter '*.xml' -File)) {
        try { Protect-SavedXml $file.FullName } catch {
            Report-Failure 'XML metadata cleanup' $_
        }
    }
}

try {
    Save-ResultTable
    Say ''
    Say 'RESULTS'
    Say ($columns -join "`t")
    foreach ($r in $results) { Say ($r.Values -join "`t") }
    $partial = @($results | Where-Object { $_.Status -eq 'PARTIAL' }).Count
    $ok = @($results | Where-Object { $_.Status -eq 'OK' }).Count
    $refused = @($results | Where-Object { $_.Status -eq 'REFUSED' }).Count
    Say "SUMMARY attempted=$($results.Count)/50 OK=$ok PARTIAL=$partial REFUSED=$refused"
    foreach ($form in 'Z0','Z1','Z2','Z3','Z4') {
        $group = @($results | Where-Object { $_.Form -eq $form })
        $hold = @($group | Where-Object { $_.Class -eq 'HOLD' }).Count
        $changed = @($group | Where-Object { $_.Class -eq 'CHANGED' }).Count
        $moved = @($group | Where-Object { $_.StopDayMoved -eq 'YES' }).Count
        $observed = $hold + $changed
        Say "$form HOLD=$hold CHANGED=$changed StopDayMoved=$moved observed=$observed/10"
        if ($hold -eq 10) { Say "$form retained Stop in every case." }
    }
    if ($results.Count -ne 50) { $exitCode = 1 }
} catch { Report-Failure 'Final result table' $_ }

if ($exitCode) { Say 'NG: see individual files' }
elseif ($partial) { Say 'PARTIAL: see COM measurement errors' }
else { Say 'OK' }
exit $exitCode
