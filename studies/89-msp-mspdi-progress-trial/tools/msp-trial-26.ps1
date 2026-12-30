#Requires -Version 5.1
# MSP trial 26: split assignments, human actuals and assignment costs.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# 36 A files and 16 B files. Each file contains one task.
# B20 and B40 identify A's human-entered actual hours.
# X omits all cost fields. Its comparison uses the implied rate-based
# amounts, marked with ~, so a calculated cost alone is not a change.
# Work and duration columns are hours. Cost columns are yen.
# HOL has 40 hours done and 32 left, excluding April 14.
# ROUND allows one minute of work or 0.01 yen per comparison.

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
$tablePath = Join-Path $OutputDir 'split26.tsv'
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
$columns = 'Part Set State Form Class Finish Stop Percent DurationH WorkH ActualWorkH CostYen Units A B C D E F G Status' -split ' '
$letters = 'A','B','C','D','E','F','G'
$sets = [ordered]@{
    S3 = @(34,33,33)
    S7 = @(16,14,14,14,14,14,14)
    SP = @(50,33,33)
    SF = @(100,100,100)
}
$states = @{
    NS = @(0,80)
    IP = @(40,40)
    O = @(80,8)
    C = @(80,0)
    HOL = @(40,32)
}
$workFields = 'Work','ActualWork','RemainingWork'
$costFields = 'Cost','ActualCost','RemainingCost'
$dateFields = 'Start','Finish','ActualStart','ActualFinish','Stop'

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

function Get-Percent($done,$total) {
    if ($done -eq 0) { return 0 }
    if ($done -eq $total) { return 100 }
    $p = [int][math]::Round(100.0 * $done / $total,0,
        [MidpointRounding]::AwayFromZero)
    return [math]::Max(1,[math]::Min(99,$p))
}

function Get-Shifts([datetime]$day,$holiday) {
    if ([int]$day.DayOfWeek -notin 1..5) { return }
    if ($holiday -and $day.Date -eq [datetime]'2026-04-14') { return }
    foreach ($h in 8,13) {
        $day.Date.AddHours($h)
    }
}

function Add-WorkingMinutes([datetime]$start,[int]$minutes,$holiday) {
    if ($minutes -lt 0) { throw 'Negative working time.' }
    if ($minutes -eq 0) { return $start }
    $day = $start.Date
    while ($minutes -gt 0) {
        foreach ($shift in @(Get-Shifts $day $holiday)) {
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

function New-ProjectXml($tag,$start,$finish,$holiday) {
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
    $exceptions = Add-Row $cal 'Exceptions'
    if ($holiday) {
        $ex = Add-Row $exceptions 'Exception' ([ordered]@{
            EnteredByOccurrences=0
        })
        [void](Add-Row $ex 'TimePeriod' ([ordered]@{
            FromDate='2026-04-14T00:00:00'
            ToDate='2026-04-14T23:59:00'
        }))
        Add-Fields $ex ([ordered]@{
            Occurrences=1; Name='Public holiday'; Type=1; DayWorking=0
        })
    }
    foreach ($name in 'Tasks','Resources','Assignments') {
        [void](Add-Row $root $name)
    }
    return ,$x
}

function Get-Jobs {
    foreach ($set in $sets.Keys) {
        foreach ($state in 'NS','IP','O','C','HOL') {
            if ($state -eq 'HOL' -and $set -notin @('S3','S7')) { continue }
            foreach ($cost in 'W','X') {
                [pscustomobject]@{
                    Part='A'; Set=$set; State=$state; Form=$cost
                    Cost=$cost; Human=0; Adjust=$false
                    Tag="A-$set-$state-$cost"
                }
            }
        }
    }
    foreach ($human in 20,40) {
        foreach ($state in 'IP','C') {
            foreach ($mode in 'H1','H2') {
                foreach ($cost in 'W','X') {
                    [pscustomobject]@{
                        Part='B'; Set='S3'; State=$state
                        Form="$mode-$human-$cost"; Cost=$cost
                        Human=$human; Adjust=($mode -eq 'H2')
                        Tag="B$human-S3-$state-$mode-$cost"
                    }
                }
            }
        }
    }
}

function New-TrialXml($job) {
    $shares = $sets[$job.Set]
    $done,$left = $states[$job.State]
    $total = $done + $left
    $holiday = $job.State -eq 'HOL'
    $base = Read-Date '2026-04-06T08:00:00'
    $start = Format-Date $base
    $finish = Format-Date (Add-WorkingMinutes $base ($total * 60) $holiday)
    $stop = $actualStart = $actualFinish = $null
    if ($done) {
        $actualStart = $start
        $stop = Format-Date (Add-WorkingMinutes $base ($done * 60) $holiday)
        if (-not $left) { $actualFinish = $finish }
    }
    $pct = Get-Percent $done $total
    $x = New-ProjectXml $job.Tag $start $finish $holiday
    $root = $x.DocumentElement
    Say "BUILD start=$start finish=$finish stop=$stop hours=$total done=$done left=$left percent=$pct"
    [void](Add-Row $root['Tasks'] 'Task' ([ordered]@{
        UID=1; ID=1; Name='Split'; Type=0
        WBS='1'; OutlineNumber='1'; OutlineLevel=1
        Start=$start; Finish=$finish
        Duration=(Format-Seconds ($total * 3600)); DurationFormat=7
        Stop=$stop; Milestone=0; Summary=0; PercentComplete=$pct
        ActualStart=$actualStart; ActualFinish=$actualFinish
        ActualDuration=(Format-Seconds ($done * 3600))
        RemainingDuration=(Format-Seconds ($left * 3600))
        ConstraintType=2; CalendarUID=1; ConstraintDate=$start
        IgnoreResourceCalendar=1; Manual=0
    }))
    for ($i = 0; $i -lt $shares.Count; $i++) {
        $id = $i + 1
        $share = $shares[$i]
        $name = $letters[$i]
        [void](Add-Row $root['Resources'] 'Resource' ([ordered]@{
            UID=$id; ID=$id; Name=$name; Type=1; MaxUnits='1'
            StandardRate='3000'; StandardRateFormat=2
        }))
        # One percent of one hour is exactly 36 seconds.
        $aw = $done * $share * 36
        $rw = $left * $share * 36
        $units = [decimal]$share / 100
        if ($i -eq 0 -and $job.Human) {
            $aw = $job.Human * 3600
            if ($job.Adjust) {
                $units = [decimal]($aw + $rw) / ($total * 3600)
            }
        }
        $w = $aw + $rw
        $ac = $rc = $cost = $null
        if ($job.Cost -eq 'W') {
            $ac = [long]($aw / 36 * 3000)
            $rc = [long]($rw / 36 * 3000)
            $cost = $ac + $rc
        }
        Say "  ${name}: units=$(Format-Number $units) workSec=$w actualSec=$aw remainingSec=$rw cost100=$cost"
        [void](Add-Row $root['Assignments'] 'Assignment' ([ordered]@{
            UID=$id; TaskUID=1; ResourceUID=$id
            ActualCost=$ac; ActualFinish=$actualFinish; ActualStart=$actualStart
            ActualWork=(Format-Seconds $aw); Cost=$cost; Finish=$finish
            RemainingCost=$rc; RemainingWork=(Format-Seconds $rw)
            Start=$start; Stop=$stop; Units=(Format-Number $units)
            Work=(Format-Seconds $w)
        }))
    }
    return ,$x
}

function Get-Value($e,$field) {
    $v = Get-Leaf $e $field
    if ([string]::IsNullOrEmpty($v)) { return }
    if ($field -match 'Work$|Duration$') {
        return [decimal]([Xml.XmlConvert]::ToTimeSpan($v).Ticks) / 10000000
    }
    if ($field -in $dateFields) { return Format-Date (Read-Date $v) }
    $n = [decimal]::Parse($v,[Globalization.NumberStyles]::Float,$invariant)
    if ($field -in $costFields) { return $n / 100 }
    return $n
}

function Test-SentXml($x,$job) {
    $shares = $sets[$job.Set]
    $tasks = @(Get-Rows $x 'Task')
    $aa = @(Get-Rows $x 'Assignment')
    $rr = @(Get-Rows $x 'Resource')
    if ($x.DocumentElement.NamespaceURI -ne $ns -or $tasks.Count -ne 1 -or
        $aa.Count -ne $shares.Count -or $rr.Count -ne $shares.Count -or
        @(Get-Rows $x 'WeekDay').Count -ne 7 -or
        @(Get-Rows $x 'Exception').Count -ne [int]($job.State -eq 'HOL')) {
        throw 'Incorrect fixture structure.'
    }
    foreach ($n in 'Resume','ResumeValid') {
        if (@(Get-Rows $x $n).Count) { throw 'Forbidden resume element.' }
    }
    $t = $tasks[0]
    $done,$left = $states[$job.State]
    $total = $done + $left
    $expectedFinish = '2026-04-17T17:00:00'
    if ($job.State -eq 'O') { $expectedFinish = '2026-04-20T17:00:00' }
    if ($null -ne $t['Cost'] -or (Get-Leaf $t 'Finish') -ne $expectedFinish -or
        (Get-Value $t 'Duration') -ne $total * 3600 -or
        (Get-Value $t 'ActualDuration') -ne $done * 3600 -or
        (Get-Value $t 'RemainingDuration') -ne $left * 3600 -or
        (Get-Value $t 'PercentComplete') -ne (Get-Percent $done $total) -or
        (Get-Leaf $t 'ConstraintType') -ne '2' -or
        (Get-Leaf $t 'CalendarUID') -ne '1' -or
        $t['ConstraintType'].NextSibling.LocalName -ne 'CalendarUID' -or
        $t['CalendarUID'].NextSibling.LocalName -ne 'ConstraintDate' -or
        (Get-Leaf $t 'ConstraintDate') -ne (Get-Leaf $t 'Start') -or
        (Get-Leaf $t 'IgnoreResourceCalendar') -ne '1') {
        throw 'Incorrect fixture task.'
    }
    for ($i = 0; $i -lt $aa.Count; $i++) {
        $a = $aa[$i]
        $aw = $done * $shares[$i] * 36
        $rw = $left * $shares[$i] * 36
        $units = [decimal]$shares[$i] / 100
        if ($i -eq 0 -and $job.Human) {
            $aw = $job.Human * 3600
            if ($job.Adjust) { $units = [decimal]($aw + $rw) / ($total * 3600) }
        }
        if ((Get-Leaf $a 'ResourceUID') -ne [string]($i + 1) -or
            (Get-Leaf $a 'TaskUID') -ne '1' -or
            (Get-Leaf $rr[$i] 'Name') -cne $letters[$i] -or
            (Get-Leaf $rr[$i] 'StandardRate') -ne '3000' -or
            (Get-Value $a 'Units') -ne $units -or
            (Get-Value $a 'ActualWork') -ne $aw -or
            (Get-Value $a 'RemainingWork') -ne $rw -or
            (Get-Value $a 'Work') -ne ($aw + $rw)) {
            throw 'Incorrect fixture assignment.'
        }
        foreach ($f in $dateFields) {
            if ((Get-Leaf $a $f) -ne (Get-Leaf $t $f)) {
                throw 'Assignment date mismatch.'
            }
        }
        for ($k = 0; $k -lt 3; $k++) {
            $cost = Get-Value $a $costFields[$k]
            if ($job.Cost -eq 'X') {
                if ($null -ne $cost) { throw 'Unexpected cost.' }
            } elseif ($cost -ne (Get-Value $a $workFields[$k]) * 3000 / 3600) {
                throw 'Incorrect assignment cost.'
            }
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
    foreach ($field in 'Work','ActualWork','Cost') {
        try {
            $v = $s.Project.ProjectSummaryTask.$field
            if ($null -eq $v -or $v -is [DBNull]) { throw 'Missing COM value.' }
            Say "  COM ProjectSummaryTask.$field=$(Format-Number $v)"
        } catch {
            Report-Failure "COM ProjectSummaryTask.$field" $_ $probe
        }
    }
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

function Get-AssignmentMap($x,$task,$row) {
    $map = @{}
    $resources = @{}
    foreach ($r in @(Get-Rows $x 'Resource')) {
        $id = Get-Leaf $r 'UID'
        if ($id -match '^[1-9]\d*$') { $resources[$id] = $r }
    }
    if ($null -eq $task) { return $map }
    $uid = Get-Leaf $task 'UID'
    foreach ($a in @(Get-Rows $x 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        $id = Get-Leaf $a 'ResourceUID'
        if ($id -notmatch '^[1-9]\d*$') {
            Say '  Placeholder assignment ignored'
            continue
        }
        $name = Get-Leaf $resources[$id] 'Name'
        if ($name -cnotin $letters -or $map.ContainsKey([string]$name)) {
            $row.Class = 'CHANGED'
            Say "  DIFF unexpected or duplicate resource UID=$id"
            $name = "extra$id-$($map.Count)"
        }
        $map[$name] = $a
    }
    return $map
}

function Get-Amount($a,$field,$implied) {
    if ($implied -and $field -in $costFields) {
        $index = [array]::IndexOf($costFields,$field)
        $seconds = Get-Value $a $workFields[$index]
        if ($null -ne $seconds) { return $seconds * 3000 / 3600 }
        return
    }
    return Get-Value $a $field
}

function Get-Total($map,$field,$implied) {
    if (-not $map.Count) { return }
    $sum = [decimal]0
    foreach ($a in $map.Values) {
        $v = Get-Amount $a $field $implied
        if ($null -eq $v) { return }
        $sum += $v
    }
    return $sum
}

function Format-Value($field,$v) {
    if ($null -eq $v) { return '-' }
    if ($field -in $dateFields) {
        if ($v -like '2026-*') { return $v.Substring(5) }
        return $v
    }
    if ($field -match 'Work$|Duration$') { return Format-Number ($v / 3600) }
    return Format-Number $v
}

function Compare-Value($row,$label,$field,$a,$b,$ignore = $false,$implied = $false) {
    $left = Format-Value $field $a
    $right = Format-Value $field $b
    if ($implied -and $null -ne $a) { $left = "~$left" }
    $mark = 'SAME'
    if ($a -cne $b) {
        $mark = 'CHANGED'
        if ($ignore) {
            $mark = 'IGNORED'
        } elseif ($null -ne $a -and $null -ne $b) {
            if (($field -in $workFields -and [math]::Abs($a - $b) -le 60) -or
                ($field -in $costFields -and [math]::Abs($a - $b) -le 0.01)) {
                $mark = 'ROUND'
            }
        }
        if ($mark -eq 'CHANGED' -or
            ($mark -eq 'ROUND' -and $row.Class -eq 'HOLD')) {
            $row.Class = $mark
        }
    }
    Say "  $mark ${label}/${field}: $left -> $right"
    return "$left>$right"
}

function Compare-Trial($x,$y,$job,$row) {
    $row.Class = 'HOLD'
    $t = @(Get-Rows $x 'Task')[0]
    $savedTasks = @(Get-Rows $y 'Task' | Where-Object {
        (Get-Leaf $_ 'UID') -ne '0' -and (Get-Leaf $_ 'Name') -ceq 'Split'
    })
    if ($savedTasks.Count -ne 1) {
        $row.Class = 'CHANGED'
        Say "  DIFF matching tasks=$($savedTasks.Count)"
    }
    $u = $savedTasks[0]
    $complete = $job.State -eq 'C'
    $implied = $job.Cost -eq 'X'
    $old = Get-AssignmentMap $x $t $row
    $new = Get-AssignmentMap $y $u $row
    Say 'SENT -> SAVED'
    Say "  Real assignments $($old.Count) -> $($new.Count)"
    if ($old.Count -ne $new.Count) { $row.Class = 'CHANGED' }
    $taskColumns = @{
        Finish='Finish'; Stop='Stop'; PercentComplete='Percent'; Duration='DurationH'
    }
    foreach ($f in ($dateFields + @('PercentComplete','Duration','ActualDuration','RemainingDuration'))) {
        $pair = Compare-Value $row 'Task' $f (Get-Value $t $f) (Get-Value $u $f) ($complete -and $f -eq 'Stop')
        if ($taskColumns.ContainsKey($f)) { $row[$taskColumns[$f]] = $pair }
    }
    $totalColumns = @{ Work='WorkH'; ActualWork='ActualWorkH'; Cost='CostYen' }
    foreach ($f in ($workFields + $costFields)) {
        $a = Get-Total $old $f $implied
        $b = Get-Total $new $f $false
        $pair = Compare-Value $row 'Total' $f $a $b $false ($implied -and $f -in $costFields)
        if ($totalColumns.ContainsKey($f)) { $row[$totalColumns[$f]] = $pair }
        [void](Compare-Value $row 'SavedAssignmentsToTask' $f $b (Get-Value $u $f))
    }
    $oldUnits = @()
    $newUnits = @()
    $keys = @(@($old.Keys) + @($new.Keys) | Sort-Object -Unique)
    foreach ($name in $keys) {
        $a = $old[$name]
        $b = $new[$name]
        $ua = Get-Value $a 'Units'
        $ub = Get-Value $b 'Units'
        $oldUnits += Format-Number $ua
        $newUnits += Format-Number $ub
        [void](Compare-Value $row $name 'Units' $ua $ub)
        foreach ($f in $dateFields) {
            [void](Compare-Value $row $name $f (Get-Value $a $f) (Get-Value $b $f) ($complete -and $f -eq 'Stop'))
        }
        $changes = @()
        foreach ($f in ($workFields + $costFields)) {
            $v = Get-Amount $a $f $implied
            $w = Get-Amount $b $f $false
            $pair = Compare-Value $row $name $f $v $w $false ($implied -and $f -in $costFields)
            if ($v -ne $w) { $changes += "$f=$pair" }
        }
        if ($name -cin $letters -and $changes.Count) {
            $row[$name] = $changes -join ','
        }
    }
    $row.Units = ($oldUnits -join ',') + '>' + ($newUnits -join ',')
    Say "CLASS=$($row.Class)"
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
if ($jobs.Count -ne 52) { throw 'Expected exactly 52 jobs.' }

try {
    Say 'MSP trial 26: split assignments and human actuals'
    Say 'S3=34/33/33 S7=16/14x6 SP=50/33/33 SF=100/100/100'
    Say 'B forms identify H1/H2, human hours and W/X.'
    Say 'X has no sent cost. ~ marks the rate-based expectation in yen.'
    Say 'Work and duration are hours. COM work is minutes.'
    Say 'ROUND tolerance is 60 seconds of work or 0.01 yen.'
    Say 'Resume fields and complete-task Stop changes are ignored.'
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
        foreach ($c in 'Part','Set','State','Form') { $row[$c] = $job.$c }
        Say ''
        Say "================ FILE $tag ================"
        try {
            $x = New-TrialXml $job
            $y = Invoke-ProjectFile $tag $x $job $probe
            $probe.Phase = 'COMPARE'
            Compare-Trial $probe.Sent $y $job $row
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
    Say "SUMMARY attempted=$($results.Count)/52 OK=$ok PARTIAL=$partial REFUSED=$refused"
    foreach ($class in 'HOLD','ROUND','CHANGED') {
        $count = @($results | Where-Object { $_.Class -eq $class }).Count
        Say "$class=$count"
    }
    if ($results.Count -ne 52) { $exitCode = 1 }
} catch { Report-Failure 'Final result table' $_ }

if ($exitCode) { Say 'NG: see individual files' }
elseif ($partial) { Say 'PARTIAL: see COM measurement errors' }
else { Say 'OK' }
exit $exitCode
