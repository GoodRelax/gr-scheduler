#Requires -Version 5.1
# MSP trial 27: summary Task/Contact round trip.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# One file per state. Each file contains all 13 contact values.
# N is not started. C2 has Survey complete and Drawing in progress.
# OutlineNumber identifies each parent and its two children.
# Lengths are UTF-16 code units. A missing element is distinct from empty.
# SAME requires ordinal equality in saved XML and COM.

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
$tablePath = Join-Path $OutputDir 'contact27.tsv'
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
$columns = 'Case LenSent LenSaved LenCOM Result Sent40 Saved40 COM40 Status' -split ' '
$resourceNames = 'Lead','Member'
$family = -join ([char]0x9752,[char]0x6728)
$given = -join ([char]0x6625,[char]0x9999)
$other = -join ([char]0x68EE,[char]0x7530,[char]0x967D,[char]0x4ECB)
$jp = $family + $given
$cases = [ordered]@{
    ASCII='Mira Vale'
    SEMI='Mira Vale; Owen Reed'
    COMMA='Mira Vale, Owen Reed'
    JP=$jp
    JP_SPACE=($family + ' ' + $given)
    JP_WIDE=($family + [char]0x3000 + $given)
    JP_COMMA=($jp + [char]0x3001 + $other)
    LONG255=('A' * 254 + 'Z')
    LONG256=('B' * 255 + 'Z')
    LONG600=('C' * 599 + 'Z')
    EMPTY=''
    PADDED='  Mira Vale  '
    XML='Mira & Owen <Team> "Design"'
}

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

function Format-Minutes([int]$minutes) {
    if ($minutes -lt 0) { throw 'Negative duration.' }
    $h = [int][math]::Floor($minutes / 60.0)
    $m = $minutes % 60
    return "PT${h}H${m}M0S"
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

function Get-Length($v) {
    if ($null -eq $v) { return '-' }
    return ([string]$v).Length
}

function Get-Escaped($v) {
    if ($null -eq $v) { return '-' }
    if ($v.Length -eq 0) { return '(empty)' }
    $s = ''
    for ($i = 0; $i -lt [math]::Min(40,$v.Length); $i++) {
        $s += '\u{0:X4}' -f [int][char]$v[$i]
    }
    return $s
}

function Test-EqualText($a,$b) {
    if ($null -eq $a -or $null -eq $b) {
        return ($null -eq $a -and $null -eq $b)
    }
    return [string]::Equals([string]$a,[string]$b,[StringComparison]::Ordinal)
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

function Get-WorkingMinutes($start,$finish) {
    $from = Read-Date $start
    $to = Read-Date $finish
    if ($to -lt $from) { throw 'Invalid date range.' }
    $minutes = 0
    for ($day = $from.Date; $day -le $to.Date; $day = $day.AddDays(1)) {
        if ([int]$day.DayOfWeek -notin 1..5) { continue }
        foreach ($h in 8,13) {
            $a = $day.AddHours($h)
            $b = $a.AddHours(4)
            if ($a -lt $from) { $a = $from }
            if ($b -gt $to) { $b = $to }
            if ($b -gt $a) { $minutes += [int]($b - $a).TotalMinutes }
        }
    }
    return $minutes
}

function New-TrialXml($job) {
    $start = '2026-04-06T08:00:00'
    $mid = '2026-04-10T17:00:00'
    $next = '2026-04-13T08:00:00'
    $cut = '2026-04-15T17:00:00'
    $finish = '2026-04-17T17:00:00'
    $specs = @(
        @{ Name='Design'; Start=$start; Finish=$finish; Stop=$cut; Rid=0 }
        @{ Name='Survey'; Start=$start; Finish=$mid; Stop=$mid; Rid=1 }
        @{ Name='Drawing'; Start=$next; Finish=$finish; Stop=$cut; Rid=2 }
    )
    $x = New-ProjectXml $job.Tag $start $finish
    $root = $x.DocumentElement
    foreach ($rid in 1,2) {
        [void](Add-Row $root['Resources'] 'Resource' ([ordered]@{
            UID=$rid; ID=$rid; Name=$resourceNames[$rid - 1]
            Type=1; MaxUnits='1'
        }))
    }
    $group = $uid = $aid = 0
    foreach ($key in $cases.Keys) {
        $group++
        $contact = $cases[$key]
        Say "BUILD case=$key outline=$group length=$($contact.Length) first40=$(Get-Escaped $contact)"
        foreach ($spec in $specs) {
            $uid++
            $rid = $spec.Rid
            $summary = [int]($rid -eq 0)
            $level = 2 - $summary
            $outline = [string]$group
            $value = $constraintDate = $null
            $constraintType = 0
            if ($summary) {
                $value = $contact
            } else {
                $outline = "$group.$rid"
                $constraintType = 2
                $constraintDate = $spec.Start
            }
            $duration = Get-WorkingMinutes $spec.Start $spec.Finish
            $actual = 0
            $actualStart = $actualFinish = $stop = $null
            if ($job.State -eq 'C2') {
                $stop = $spec.Stop
                $actualStart = $spec.Start
                $actual = Get-WorkingMinutes $spec.Start $stop
                if ($actual -eq $duration) { $actualFinish = $spec.Finish }
            }
            $left = $duration - $actual
            $pct = Get-Percent $actual $duration
            $dt = Format-Minutes $duration
            $at = Format-Minutes $actual
            $rt = Format-Minutes $left
            Say "  outline=$outline start=$($spec.Start) finish=$($spec.Finish) stop=$stop minutes=$duration actual=$actual percent=$pct"
            # Contact is written even when the parent value is empty.
            [void](Add-Row $root['Tasks'] 'Task' ([ordered]@{
                UID=$uid; ID=$uid; Name=$spec.Name; Type=0; IsNull=0
                CreateDate='2026-04-01T08:00:00'; Contact=$value
                WBS=$outline; OutlineNumber=$outline; OutlineLevel=$level
                Start=$spec.Start; Finish=$spec.Finish
                Duration=$dt; DurationFormat=7; Stop=$stop
                Milestone=0; Summary=$summary; PercentComplete=$pct
                ActualStart=$actualStart; ActualFinish=$actualFinish
                ActualDuration=$at; RemainingDuration=$rt
                ConstraintType=$constraintType; CalendarUID=1
                ConstraintDate=$constraintDate
                IgnoreResourceCalendar=1; Manual=0
            }))
            if ($rid) {
                $aid++
                [void](Add-Row $root['Assignments'] 'Assignment' ([ordered]@{
                    UID=$aid; TaskUID=$uid; ResourceUID=$rid
                    ActualFinish=$actualFinish; ActualStart=$actualStart
                    ActualWork=$at; Finish=$spec.Finish; RemainingWork=$rt
                    Start=$spec.Start; Stop=$stop; Units='1'; Work=$dt
                }))
            }
        }
    }
    return ,$x
}

function Get-TaskMap($x) {
    $map = @{}
    foreach ($t in @(Get-Rows $x 'Task')) {
        if ((Get-Leaf $t 'UID') -eq '0') { continue }
        $key = Get-Leaf $t 'OutlineNumber'
        if ([string]::IsNullOrEmpty($key)) { continue }
        if ($map.ContainsKey($key)) { throw 'Duplicate outline number.' }
        $map[$key] = $t
    }
    return $map
}

function Get-Assignments($x,$task) {
    if ($null -eq $task) { return }
    $uid = Get-Leaf $task 'UID'
    foreach ($a in @(Get-Rows $x 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -eq $uid) { $a }
    }
}

function Get-RealAssignments($x,$task) {
    foreach ($a in @(Get-Assignments $x $task)) {
        if ((Get-Leaf $a 'ResourceUID') -match '^[1-9]\d*$') { $a }
    }
}

function Get-TotalWork($x) {
    $sum = [decimal]0
    foreach ($a in @(Get-Rows $x 'Assignment')) {
        if ((Get-Leaf $a 'ResourceUID') -notmatch '^[1-9]\d*$') { continue }
        $v = Get-Leaf $a 'Work'
        if ([string]::IsNullOrEmpty($v)) { return }
        $sum += Get-Minutes $v
    }
    return $sum
}

function Test-SentXml($x,$job) {
    $map = Get-TaskMap $x
    if ($x.DocumentElement.NamespaceURI -ne $ns -or
        $map.Count -ne 3 * $cases.Count -or
        @(Get-Rows $x 'Task').Count -ne 3 * $cases.Count -or
        @(Get-Rows $x 'Assignment').Count -ne 2 * $cases.Count -or
        @(Get-Rows $x 'Resource').Count -ne 2 -or
        @(Get-Rows $x 'Contact').Count -ne $cases.Count -or
        @(Get-Rows $x 'WeekDay').Count -ne 7 -or
        (Get-TotalWork $x) -ne 4800 * $cases.Count) {
        throw 'Incorrect fixture structure.'
    }
    foreach ($n in 'Resume','ResumeValid') {
        if (@(Get-Rows $x $n).Count) { throw 'Forbidden resume element.' }
    }
    $group = 0
    foreach ($key in $cases.Keys) {
        $group++
        foreach ($rid in 0,1,2) {
            $outline = [string]$group
            if ($rid) { $outline = "$group.$rid" }
            $t = $map[$outline]
            $aa = @(Get-Assignments $x $t)
            $expected = @(4800,2400,2400)[$rid]
            $done = 0
            if ($job.State -eq 'C2') { $done = @(3840,2400,1440)[$rid] }
            if ($null -eq $t -or
                (Get-Leaf $t 'Name') -cne @('Design','Survey','Drawing')[$rid] -or
                (Get-Leaf $t 'CalendarUID') -ne '1' -or
                $t['ConstraintType'].NextSibling.LocalName -ne 'CalendarUID' -or
                (Get-Leaf $t 'IgnoreResourceCalendar') -ne '1' -or
                (Get-Minutes (Get-Leaf $t 'Duration')) -ne $expected -or
                (Get-Minutes (Get-Leaf $t 'ActualDuration')) -ne $done -or
                (Get-Minutes (Get-Leaf $t 'RemainingDuration')) -ne ($expected - $done) -or
                [int](Get-Leaf $t 'PercentComplete') -ne (Get-Percent $done $expected)) {
                throw 'Incorrect fixture task.'
            }
            if (-not $rid) {
                if ($aa.Count -or (Get-Leaf $t 'Summary') -ne '1' -or
                    (Get-Leaf $t 'ConstraintType') -ne '0' -or
                    $null -ne $t['ConstraintDate'] -or $null -eq $t['Contact'] -or
                    $t['CreateDate'].NextSibling.LocalName -ne 'Contact' -or
                    $t['Contact'].NextSibling.LocalName -ne 'WBS' -or
                    -not (Test-EqualText (Get-Leaf $t 'Contact') $cases[$key])) {
                    throw 'Incorrect parent contact or structure.'
                }
            } else {
                if ($aa.Count -ne 1 -or $null -ne $t['Contact'] -or
                    (Get-Leaf $t 'Summary') -ne '0' -or
                    (Get-Leaf $t 'ConstraintType') -ne '2' -or
                    $t['CalendarUID'].NextSibling.LocalName -ne 'ConstraintDate' -or
                    (Get-Leaf $t 'ConstraintDate') -ne (Get-Leaf $t 'Start') -or
                    (Get-Leaf $aa[0] 'ResourceUID') -ne [string]$rid -or
                    (Get-Leaf $aa[0] 'Units') -ne '1' -or
                    (Get-Minutes (Get-Leaf $aa[0] 'Work')) -ne $expected -or
                    (Get-Minutes (Get-Leaf $aa[0] 'ActualWork')) -ne $done -or
                    (Get-Minutes (Get-Leaf $aa[0] 'RemainingWork')) -ne ($expected - $done)) {
                    throw 'Incorrect child assignment.'
                }
                foreach ($f in 'Start','Finish','ActualStart','ActualFinish','Stop') {
                    if ((Get-Leaf $aa[0] $f) -ne (Get-Leaf $t $f)) {
                        throw 'Assignment date mismatch.'
                    }
                }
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
    Say 'COM measurements while the imported project is open'
    try {
        $field = $app.FieldConstantToFieldName($app.FieldNameToFieldConstant('Contact'))
        if ([string]::IsNullOrEmpty([string]$field)) {
            Say '  COM Contact column lookup returned empty'
        } else {
            Say "  COM Contact column exists name=$field"
        }
    } catch {
        Report-Failure 'COM Contact column lookup' $_ $probe
    }
    try {
        $field = $app.FieldConstantToFieldName(188743792)
        Say "  COM FieldConstantToFieldName(188743792)=$field"
    } catch {
        Report-Failure 'COM FieldConstantToFieldName(188743792)' $_ $probe
    }
    try {
        $minutes = $s.Project.ProjectSummaryTask.Work
        if ($null -eq $minutes) { throw 'Missing project work.' }
        $probe.Work = [decimal]$minutes
        Say "  COM ProjectSummaryTask.Work minutes=$(Format-Number $minutes)"
    } catch {
        Report-Failure 'COM ProjectSummaryTask.Work' $_ $probe
    }
    try {
        $tasks = $s.Project.Tasks
        $count = [int]$tasks.Count
        for ($i = 1; $i -le $count; $i++) {
            try {
                $task = $tasks.Item($i)
                if ($null -eq $task) { continue }
                $outline = [string]$task.OutlineNumber
                if ($outline -notmatch '^[1-9]\d*(\.[12])?$') { continue }
                if (-not $probe.Expected.ContainsKey($outline)) { continue }
                if ($probe.Contacts.ContainsKey($outline)) {
                    throw 'Duplicate COM outline.'
                }
                $v = $task.Contact
                if ($v -is [DBNull]) { throw 'Unavailable COM contact.' }
                $probe.Contacts[$outline] = $v
                $hasContact = -not [string]::IsNullOrEmpty([string]$v)
                Say "  COM outline=$outline Contact length=$(Get-Length $v) nonempty=$hasContact"
            } catch {
                Report-Failure "COM Task#$i.Contact" $_ $probe
            }
        }
    } catch {
        Report-Failure 'COM Tasks' $_ $probe
    }
    foreach ($outline in $probe.Expected.Keys) {
        if (-not $probe.Contacts.ContainsKey($outline)) {
            $probe.Partial = $true
            Say "  COM outline=$outline Contact MISSING"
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
    $probe.Expected = Get-TaskMap $probe.Sent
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

function Show-Fields($a,$b,$label) {
    foreach ($f in 'Start','Finish','Stop','PercentComplete','Duration',
        'ActualDuration','RemainingDuration','Work','ActualWork','RemainingWork') {
        $v = Get-Leaf $a $f
        $w = Get-Leaf $b $f
        $same = $v -ceq $w
        if ($null -ne $v -and $null -ne $w) {
            if ($f -match 'Duration$|Work$') {
                $same = (Get-Minutes $v) -eq (Get-Minutes $w)
            } elseif ($f -in @('Start','Finish','Stop')) {
                $same = (Read-Date $v) -eq (Read-Date $w)
            }
        }
        $mark = if ($same) { 'SAME' } else { 'DIFF' }
        if ($null -eq $v) { $v = '(none)' }
        if ($null -eq $w) { $w = '(none)' }
        Say "  $mark ${label}/${f}: $v -> $w"
    }
}

function Compare-Trial($x,$y,$rows,$probe) {
    $before = Get-TaskMap $x
    $after = Get-TaskMap $y
    $group = 0
    $childXml = $childCom = $assigned = 0
    foreach ($key in $cases.Keys) {
        $group++
        $outline = [string]$group
        $row = $rows[$group - 1]
        $t = $before[$outline]
        $u = $after[$outline]
        $v = Get-Leaf $t 'Contact'
        $w = Get-Leaf $u 'Contact'
        $com = $probe.Contacts[$outline]
        $row.LenSaved = Get-Length $w
        $row.LenCOM = Get-Length $com
        $row.Saved40 = Get-Escaped $w
        $row.COM40 = Get-Escaped $com
        $xmlSame = Test-EqualText $v $w
        $comSame = $probe.Contacts.ContainsKey($outline) -and (Test-EqualText $v $com)
        $row.Result = if ($xmlSame -and $comSame) { 'SAME' } else { 'DIFF' }
        Say "[$key] SENT -> SAVED outline=$outline XMLsame=$xmlSame COMsame=$comSame"
        Say "  Contact lengths sent=$($row.LenSent) saved=$($row.LenSaved) COM=$($row.LenCOM)"
        Say "  SENT first40=$($row.Sent40)"
        Say "  SAVED first40=$($row.Saved40)"
        Say "  COM first40=$($row.COM40)"
        if ($null -eq $u) { Say '  DIFF parent missing' }
        Show-Fields $t $u 'Design'
        $all = @(Get-Assignments $y $u)
        $real = @(Get-RealAssignments $y $u)
        if ($real.Count) { $assigned++ }
        Say "  Design assignments sent=0 savedRows=$($all.Count) savedReal=$($real.Count) placeholders=$($all.Count - $real.Count)"
        foreach ($rid in 1,2) {
            $child = "$group.$rid"
            $a = $before[$child]
            $b = $after[$child]
            $xmlValue = Get-Leaf $b 'Contact'
            $comValue = $probe.Contacts[$child]
            $hasXml = -not [string]::IsNullOrEmpty([string]$xmlValue)
            $hasCom = -not [string]::IsNullOrEmpty([string]$comValue)
            if ($hasXml) { $childXml++ }
            if ($hasCom) { $childCom++ }
            $sameXml = $hasXml -and (Test-EqualText $v $xmlValue)
            $sameCom = $hasCom -and (Test-EqualText $v $comValue)
            Say "  Child=$child XMLcontact=$hasXml COMcontact=$hasCom matchesParentXML=$sameXml matchesParentCOM=$sameCom"
            Say "  Child=$child XMLlength=$(Get-Length $xmlValue) COMlength=$(Get-Length $comValue)"
            if ($null -eq $b) { Say "  DIFF child=$child missing" }
            Show-Fields $a $b "Child$rid"
            $old = @(Get-RealAssignments $x $a)
            $new = @(Get-RealAssignments $y $b)
            Say "  Child=$child real assignments $($old.Count) -> $($new.Count)"
            Show-Fields $old[0] $new[0] "Assignment$rid"
        }
    }
    Say "PARENTS with real assignments=$assigned"
    Say "CHILDREN with nonempty Contact XML=$childXml COM=$childCom"
    $sentWork = Get-TotalWork $x
    $savedWork = Get-TotalWork $y
    Say "TOTAL real assignment work minutes $(Format-Number $sentWork) -> $(Format-Number $savedWork)"
    Say "TOTAL COM project work minutes=$(Format-Number $probe.Work)"
    foreach ($t in @(Get-Rows $y 'Task')) {
        if ((Get-Leaf $t 'UID') -eq '0') {
            Say "TOTAL saved project summary Work=$(Get-Leaf $t 'Work')"
        }
    }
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

$jobs = @(
    [pscustomobject]@{ Tag='Contact-N'; State='N' }
    [pscustomobject]@{ Tag='Contact-C2'; State='C2' }
)
if ($cases.Count -ne 13) { throw 'Expected exactly 13 contact values.' }
$fileStatus = @()

try {
    Say 'MSP trial 27: summary Task/Contact'
    Say 'Two files, one per state, each containing all 13 parent groups.'
    Say 'N=not started. C2=Survey complete and Drawing in progress.'
    Say 'SAME requires exact sent, saved and COM text including whitespace.'
    Say 'A dash means absent or unavailable. An empty string has length zero.'
    Say 'Only the requested Contact field lookups are performed.'
    Say 'Differences are observations. COM errors give PARTIAL status.'
    $app = New-Object -ComObject MSProject.Application
    $started = -not $running
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    foreach ($job in $jobs) {
        $tag = $job.Tag
        $probe = @{
            Phase='BUILD'; Partial=$false; Sent=$null
            Contacts=@{}; Expected=@{}; Work=$null
        }
        $rows = @()
        foreach ($key in $cases.Keys) {
            $row = [ordered]@{}
            foreach ($c in $columns) { $row[$c] = '-' }
            $row.Case = "$($job.State)-$key"
            $row.LenSent = Get-Length $cases[$key]
            $row.Sent40 = Get-Escaped $cases[$key]
            $rows += ,$row
        }
        $status = 'PENDING'
        Say ''
        Say "================ FILE $tag ================"
        try {
            $x = New-TrialXml $job
            $y = Invoke-ProjectFile $tag $x $job $probe
            $probe.Phase = 'COMPARE'
            Compare-Trial $probe.Sent $y $rows $probe
            $status = if ($probe.Partial) { 'PARTIAL' } else { 'OK' }
        } catch {
            $failure = $_
            $status = Get-FailureStatus $probe.Phase
            Report-Failure "FILE $tag phase=$($probe.Phase)" $failure
        } finally {
            for ($i = 0; $i -lt $rows.Count; $i++) {
                $row = $rows[$i]
                $outline = [string]($i + 1)
                if ($probe.Contacts.ContainsKey($outline)) {
                    $row.LenCOM = Get-Length $probe.Contacts[$outline]
                    $row.COM40 = Get-Escaped $probe.Contacts[$outline]
                }
                $row.Status = $status
                $results += ,$row
            }
            $fileStatus += $status
            Say "FILE $tag STATUS=$status"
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
    Say 'Case LenSent LenSaved LenCOM Result Status'
    foreach ($r in $results) {
        Say "$($r.Case) $($r.LenSent) $($r.LenSaved) $($r.LenCOM) $($r.Result) $($r.Status)"
    }
    $partial = @($fileStatus | Where-Object { $_ -eq 'PARTIAL' }).Count
    $ok = @($fileStatus | Where-Object { $_ -eq 'OK' }).Count
    $refused = @($fileStatus | Where-Object { $_ -eq 'REFUSED' }).Count
    $same = @($results | Where-Object { $_.Result -eq 'SAME' }).Count
    $diff = @($results | Where-Object { $_.Result -eq 'DIFF' }).Count
    Say "SUMMARY files=$($fileStatus.Count)/2 OK=$ok PARTIAL=$partial REFUSED=$refused"
    Say "CONTACTS rows=$($results.Count)/26 SAME=$same DIFF=$diff"
    if ($fileStatus.Count -ne 2 -or $results.Count -ne 26) { $exitCode = 1 }
} catch { Report-Failure 'Final result table' $_ }

if ($exitCode) { Say 'NG: see individual files' }
elseif ($partial) { Say 'PARTIAL: see COM measurement errors' }
else { Say 'OK' }
exit $exitCode
