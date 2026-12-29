#Requires -Version 5.1
# MSP trial 29: assignment costs, premium hours and zero work.
# Run with Windows PowerShell 5.1 and desktop Microsoft Project.
# 18 cases x W/X = 36 files, one task per file.
# W writes assignment costs in hundredths of a yen.
# X omits ordinary costs. ~ marks rate-based expectations.
# Case 9 includes the custom Cost1 field in both forms.
# Work and duration are hours. Costs are yen.

param([Parameter(Mandatory = $true)][string]$OutputDir)

$ErrorActionPreference = 'Stop'
$running = @(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count -gt 0
if ($running) { throw 'Project is already running. Close Project, then run this script again.' }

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
$tablePath = Join-Path $OutputDir 'cost29.tsv'
$app = $null
$alerts = $null
$haveAlerts = $false
$started = $false
$exitCode = 0
$partial = 0
$invariant = [Globalization.CultureInfo]::InvariantCulture
$ns = 'http://schemas.microsoft.com/project'
$results = @()
$columns = 'Case','CostForm','Class','Changes'
$workFields = 'Work','ActualWork','RemainingWork'
$costFields = 'Cost','ActualCost','RemainingCost'
$dateFields = 'Start','Finish','ActualStart','ActualFinish','Stop'
$cost1ID = '188743786'
$rates = [ordered]@{
    Tan=3000
    'Tan-holiday'=4050
    'Tan-night'=3750
    Second=3000
    Frac=3333
}
$names = @($rates.Keys)

# Each row starts with task actual and remaining duration in hours.
# Each assignment is (name, actual hours, remaining hours,
# optional Units override, optional finish at task Stop).
# Keep the same resource pool even when an assignment is omitted.
$cases = [ordered]@{
    '1w' = @(0,80,@('Tan',0,80),@('Tan-holiday',0,0))
    '1o' = @(0,80,@('Tan',0,80))
    '2'  = @(80,0,@('Tan',80,0),@('Tan-holiday',10,0))
    '3'  = @(80,0,@('Tan',80,0),@('Tan-holiday',10,0),@('Tan-night',6,0))
    '4a' = @(40,40,@('Tan',40,40),@('Tan-holiday',10,0))
    '4b' = @(40,40,@('Tan',40,40),@('Tan-holiday',10,0,0.25d,$true))
    '4c' = @(40,40,@('Tan',40,40),@('Tan-holiday',10,0,0.125d,$true))
    '4d' = @(40,40,@('Tan',40,40))
    '5a' = @(80,8,@('Tan',80,8),@('Tan-holiday',10,0))
    '5b' = @(80,8,@('Tan',80,8),@('Tan-holiday',10,0,0.125d,$true))
    '6w' = @(80,0,@('Tan',80,0),@('Second',0,0))
    '6v' = @(80,0,@('Tan',80,0),@('Second',0,0,1))
    '6o' = @(80,0,@('Tan',80,0))
    '7w' = @(80,0,@('Tan',0,0))
    '7v' = @(80,0,@('Tan',0,0,1))
    '7o' = @(80,0)
    '8'  = @(40,40,@('Frac',13.2d,13.2d,0.33d))
    '9'  = @(80,0,@('Tan',80,0),@('Tan-holiday',10,0))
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

function New-TrialXml($case,$form,$tag) {
    $spec = $cases[$case]
    $done = $spec[0]
    $left = $spec[1]
    $total = $done + $left
    $pct = Get-Percent $done $total
    $start = '2026-04-06T08:00:00'
    $planFinish = '2026-04-17T17:00:00'
    $finish = $planFinish
    if ($total -eq 88) { $finish = '2026-04-20T17:00:00' }
    $stop = $actualStart = $actualFinish = $null
    if ($done) {
        $actualStart = $start
        $stop = $planFinish
        if ($done -eq 40) { $stop = '2026-04-10T17:00:00' }
        if (-not $left) { $actualFinish = $finish }
    }
    Say "BUILD start=$start finish=$finish stop=$stop hours=$total done=$done left=$left percent=$pct"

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
    if ($case -eq '9') {
        $defs = Add-Row $root 'ExtendedAttributes'
        [void](Add-Row $defs 'ExtendedAttribute' ([ordered]@{
            FieldID=$cost1ID; FieldName='Cost1'
        }))
    }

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
    $tasks = Add-Row $root 'Tasks'
    $resources = Add-Row $root 'Resources'
    $assignments = Add-Row $root 'Assignments'
    $task = Add-Row $tasks 'Task' ([ordered]@{
        UID=1; ID=1; Name='Split'; Type=0
        WBS='1'; OutlineNumber='1'; OutlineLevel=1
        Start=$start; Finish=$finish
        Duration=(Format-Seconds ($total * 3600)); DurationFormat=7
        Stop=$stop; Milestone=0; Summary=0; PercentComplete=$pct
        ActualStart=$actualStart; ActualFinish=$actualFinish
        ActualDuration=(Format-Seconds ($done * 3600))
        RemainingDuration=(Format-Seconds ($left * 3600))
        ConstraintType=2; CalendarUID=1; ConstraintDate=$start
        IgnoreResourceCalendar=1
    })
    if ($case -eq '9') {
        [void](Add-Row $task 'ExtendedAttribute' ([ordered]@{
            FieldID=$cost1ID; Value=123450000
        }))
    }
    Add-Fields $task @{ Manual=0 }

    $ids = @{}
    foreach ($name in $names) {
        $id = $ids.Count + 1
        $ids[$name] = $id
        [void](Add-Row $resources 'Resource' ([ordered]@{
            UID=$id; ID=$id; Name=$name; Type=1; MaxUnits=1
            StandardRate=$rates[$name]; StandardRateFormat=2
        }))
    }

    for ($j = 2; $j -lt $spec.Count; $j++) {
        $name,$aw,$rw,$units,$short = $spec[$j]
        $id = $ids[$name]
        $w = [decimal]$aw + $rw
        if ($null -eq $units) { $units = $w / $total }
        $af = $actualFinish
        $end = $finish
        if ($short) { $af = $end = $stop }
        $ac = $rc = $cost = $null
        if ($form -eq 'W') {
            $ac = [long]([decimal]$aw * $rates[$name] * 100)
            $rc = [long]([decimal]$rw * $rates[$name] * 100)
            $cost = $ac + $rc
        }
        Say "  ${name}: units=$(Format-Number $units) work=$w actual=$aw remaining=$rw finish=$end actualFinish=$af cost100=$cost"
        [void](Add-Row $assignments 'Assignment' ([ordered]@{
            UID=$id; TaskUID=1; ResourceUID=$id
            ActualCost=$ac; ActualFinish=$af; ActualStart=$actualStart
            ActualWork=(Format-Seconds ($aw * 3600))
            Cost=$cost; Finish=$end; RemainingCost=$rc
            RemainingWork=(Format-Seconds ($rw * 3600))
            Start=$start; Stop=$stop; Units=(Format-Number $units)
            Work=(Format-Seconds ($w * 3600))
        }))
    }
    return ,$x
}

function Get-Value($e,$field) {
    if ($null -eq $e) { return }
    if ($field -eq 'Cost1') {
        $path = "./*[local-name()='ExtendedAttribute'][*[local-name()='FieldID']='$cost1ID']"
        $v = Get-Leaf ($e.SelectSingleNode($path)) 'Value'
    } else {
        $v = Get-Leaf $e $field
    }
    if ([string]::IsNullOrEmpty($v)) { return }
    if ($field -match 'Work$|Duration$') {
        return [decimal]([Xml.XmlConvert]::ToTimeSpan($v).Ticks) / 36000000000
    }
    if ($field -in $dateFields) { return Format-Date (Read-Date $v) }
    $n = [decimal]::Parse($v,[Globalization.NumberStyles]::Float,$invariant)
    if ($field -in $costFields -or $field -eq 'Cost1') { return $n / 100 }
    return $n
}

function Test-SentXml($x,$case,$form) {
    $spec = $cases[$case]
    $tasks = @(Get-Rows $x 'Task')
    $aa = @(Get-Rows $x 'Assignment')
    $rr = @(Get-Rows $x 'Resource')
    if ($x.DocumentElement.NamespaceURI -ne $ns -or
        $tasks.Count -ne 1 -or $aa.Count -ne ($spec.Count - 2) -or
        $rr.Count -ne $names.Count -or @(Get-Rows $x 'WeekDay').Count -ne 7) {
        throw 'Incorrect fixture structure.'
    }
    foreach ($f in 'Resume','ResumeValid') {
        if (@(Get-Rows $x $f).Count) { throw 'Forbidden resume element.' }
    }
    $t = $tasks[0]
    $total = $spec[0] + $spec[1]
    if ((Get-Leaf $t 'CalendarUID') -ne '1' -or
        (Get-Leaf $t 'IgnoreResourceCalendar') -ne '1' -or
        (Get-Leaf $t 'ConstraintType') -ne '2' -or
        (Get-Leaf $t 'ConstraintDate') -ne (Get-Leaf $t 'Start') -or
        (Get-Value $t 'Duration') -ne $total -or
        (Get-Value $t 'RemainingDuration') -ne $spec[1] -or
        (Get-Value $t 'PercentComplete') -ne (Get-Percent $spec[0] $total)) {
        throw 'Incorrect fixture task.'
    }
    foreach ($f in $costFields) {
        if ($null -ne $t[$f]) { throw 'Unexpected task cost.' }
        if ($form -eq 'X' -and @(Get-Rows $x $f).Count) {
            throw 'Unexpected cost in X.'
        }
    }
    if ($case -eq '9' -and (Get-Value $t 'Cost1') -ne 1234500) {
        throw 'Incorrect Cost1.'
    }
    for ($j = 0; $j -lt $aa.Count; $j++) {
        $name,$aw,$rw,$units,$short = $spec[$j + 2]
        $a = $aa[$j]
        $r = $rr[([int](Get-Leaf $a 'ResourceUID') - 1)]
        if ($null -eq $units) { $units = ([decimal]$aw + $rw) / $total }
        $end = Get-Leaf $t 'Finish'
        $af = Get-Leaf $t 'ActualFinish'
        if ($short) { $af = $end = Get-Leaf $t 'Stop' }
        if ((Get-Leaf $r 'Name') -cne $name -or
            (Get-Value $r 'StandardRate') -ne $rates[$name] -or
            (Get-Leaf $a 'Units') -ne (Format-Number $units) -or
            (Get-Leaf $a 'Start') -ne (Get-Leaf $t 'Start') -or
            (Get-Leaf $a 'Finish') -ne $end -or
            (Get-Leaf $a 'ActualStart') -ne (Get-Leaf $t 'ActualStart') -or
            (Get-Leaf $a 'ActualFinish') -ne $af -or
            (Get-Leaf $a 'Stop') -ne (Get-Leaf $t 'Stop') -or
            (Get-Value $a 'Work') -ne ([decimal]$aw + $rw) -or
            (Get-Value $a 'ActualWork') -ne $aw -or
            (Get-Value $a 'RemainingWork') -ne $rw) {
            throw 'Incorrect fixture assignment.'
        }
        if ($form -eq 'W') {
            for ($k = 0; $k -lt 3; $k++) {
                $expected = (Get-Value $a $workFields[$k]) * $rates[$name]
                if ((Get-Value $a $costFields[$k]) -ne $expected) {
                    throw 'Incorrect assignment cost.'
                }
            }
            if ($case -eq '8' -and (Get-Leaf $a 'Cost') -ne '8799120') {
                throw 'Incorrect fractional cost.'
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
        $app.Projects.Count -ne 1) { throw 'Project ownership lost.' }
    $active = $app.ActiveProject
    if (-not (Test-SameComObject $active $s.Project)) {
        throw 'Active project changed.'
    }
    $full = [string]$active.FullName
    if ($full -notin $s.OldNames -and
        (-not $s.Saving -or $full -notin $s.NewNames)) {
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

function Measure-Project($s,$case,$probe) {
    Assert-Owned $s
    foreach ($field in 'Work','ActualWork','Cost','ActualCost') {
        try {
            $v = $s.Project.ProjectSummaryTask.$field
            if ($null -eq $v -or $v -is [DBNull]) { throw 'Missing COM value.' }
            Say "  COM ProjectSummaryTask.$field=$(Format-Number $v)"
        } catch {
            Report-Failure "COM ProjectSummaryTask.$field" $_ $probe
        }
    }
    if ($case -eq '9') {
        Assert-Owned $s
        try {
            $v = $s.Project.Tasks.Item(1).Cost1
            if ($null -eq $v -or $v -is [DBNull]) { throw 'Missing COM value.' }
            Say "  COM Task.Cost1=$(Format-Number $v) expected=1234500"
        } catch {
            Report-Failure 'COM Task.Cost1' $_ $probe
        }
    }
    Assert-Owned $s
}

function Invoke-ProjectFile($tag,$x,$case,$form,$probe) {
    $sent = Join-Path $OutputDir "$tag-sent.xml"
    $saved = Join-Path $OutputDir "$tag-saved.xml"
    if ([IO.File]::Exists($sent) -or [IO.File]::Exists($saved)) {
        throw 'Trial XML file already exists.'
    }
    Test-SentXml $x $case $form
    Save-CleanXml $x $sent
    $probe.Sent = Read-Xml $sent
    Test-SentXml $probe.Sent $case $form
    Say 'FIXTURE OK'
    $s = @{
        Project=$null; Owned=$false; Saving=$false
        OldNames=@("$tag-sent",$sent)
        NewNames=@("$tag-saved",$saved)
    }
    $probe.Phase = 'OPEN'
    if ($app.Projects.Count -ne 0) {
        $probe.Abort = $true
        throw 'Another project is open in Project. The trial stops.'
    }
    try {
        try {
            $ok = Invoke-Named 'FileOpenEx' @(
                [IO.Path]::GetFullPath($sent),'0','MSProject.XML'
            ) @('Name','Merge','FormatID')
        } finally {
            if ($app.Projects.Count -eq 1) {
                $p = $app.ActiveProject
                if ([string]$p.FullName -in $s.OldNames) {
                    $s.Project = $p
                    $s.Owned = $true
                }
            }
        }
        if (($ok -is [bool] -and -not $ok) -or
            $app.Projects.Count -eq 0) { throw 'Import failed.' }
        $probe.Phase = 'OWNERSHIP'
        Assert-Owned $s
        Say 'OPEN OK'
        $probe.Phase = 'COM'
        Measure-Project $s $case $probe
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

function Get-AssignmentMap($x,$task) {
    $map = @{}
    $resources = @{}
    if ($null -eq $task) { return $map }
    foreach ($r in @(Get-Rows $x 'Resource')) {
        $id = Get-Leaf $r 'UID'
        if ($id -match '^[1-9]\d*$') { $resources[$id] = $r }
    }
    $uid = Get-Leaf $task 'UID'
    foreach ($a in @(Get-Rows $x 'Assignment')) {
        if ((Get-Leaf $a 'TaskUID') -ne $uid) { continue }
        $id = Get-Leaf $a 'ResourceUID'
        if ($id -notmatch '^[1-9]\d*$') {
            Say '  Placeholder assignment ignored'
            continue
        }
        $name = Get-Leaf $resources[$id] 'Name'
        if ($name -cnotin $names -or $map.ContainsKey([string]$name)) {
            Say "  Unexpected or duplicate resource UID=$id"
            $name = "extra$id-$($map.Count)"
        }
        $map[$name] = $a
    }
    return $map
}

function Get-Amount($a,$name,$field,$implied) {
    if ($null -eq $a) { return }
    if ($implied -and $field -in $costFields) {
        $k = [array]::IndexOf($costFields,$field)
        $hours = Get-Value $a $workFields[$k]
        if ($null -ne $hours) { return $hours * $rates[$name] }
        return
    }
    return Get-Value $a $field
}

function Get-Total($map,$field,$implied) {
    $sum = [decimal]0
    foreach ($name in $map.Keys) {
        $v = Get-Amount $map[$name] $name $field $implied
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
    if ($field -match 'Work$|Duration$') {
        return Format-Number ([decimal]::Round([decimal]$v,4))
    }
    if ($field -in $costFields -or $field -eq 'Cost1') {
        return Format-Number ([decimal]::Round([decimal]$v,2))
    }
    return Format-Number $v
}

function Compare-Value($row,$label,$field,$a,$b,$implied = $false) {
    $left = Format-Value $field $a
    $right = Format-Value $field $b
    $same = $a -ceq $b
    $round = $false
    if ($null -ne $a -and $null -ne $b) {
        if ($field -match 'Work$|Duration$') {
            $same = $left -ceq $right
            $round = [math]::Abs([decimal]$a - $b) * 60 -lt 1
        } elseif ($field -in $costFields -or $field -eq 'Cost1') {
            $same = $left -ceq $right
            $round = [math]::Abs([decimal]$a - $b) -lt 1
        }
    }
    if ($implied -and $null -ne $a) { $left = "~$left" }
    $mark = 'SAME'
    if (-not $same) {
        $mark = 'CHANGED'
        if ($round) { $mark = 'ROUND' }
        if ($mark -eq 'CHANGED' -or $row.Class -eq 'HOLD') {
            $row.Class = $mark
        }
        $row.Changes += "$label.$field $left>$right"
    }
    Say "  $mark $label.$field $left -> $right"
}

function Compare-Trial($x,$y,$row) {
    $row.Class = 'HOLD'
    $t = @(Get-Rows $x 'Task')[0]
    $savedTasks = @(Get-Rows $y 'Task' | Where-Object {
        (Get-Leaf $_ 'UID') -ne '0' -and (Get-Leaf $_ 'Name') -ceq 'Split'
    })
    $u = $savedTasks[0]
    $complete = (Get-Value $t 'PercentComplete') -eq 100
    $implied = $row.CostForm -eq 'X'
    $old = Get-AssignmentMap $x $t
    $new = Get-AssignmentMap $y $u
    Say 'SENT -> SAVED'
    Compare-Value $row 'Task' 'Count' 1 $savedTasks.Count
    foreach ($f in 'Start','Finish','Duration','Stop','ActualFinish','PercentComplete','RemainingDuration') {
        if ($complete -and $f -eq 'Stop') { continue }
        Compare-Value $row 'Task' $f (Get-Value $t $f) (Get-Value $u $f)
    }
    Compare-Value $row 'Task' 'AssignmentCount' $old.Count $new.Count
    if ($row.Case -eq '9') {
        Compare-Value $row 'Task' 'Cost1' (Get-Value $t 'Cost1') (Get-Value $u 'Cost1')
    }
    $keys = @(@($old.Keys) + @($new.Keys) | Sort-Object -Unique)
    foreach ($name in $keys) {
        $a = $old[$name]
        $b = $new[$name]
        foreach ($f in (@('Units','Start','Finish') + $workFields + $costFields)) {
            $v = Get-Amount $a $name $f $implied
            $w = Get-Value $b $f
            Compare-Value $row $name $f $v $w ($implied -and $f -in $costFields)
        }
    }
    # Both saved totals use the sent assignment sum as the reference.
    # An empty set of assignments has a zero total.
    foreach ($f in 'Work','ActualWork','Cost','ActualCost') {
        $a = Get-Total $old $f $implied
        $b = Get-Total $new $f $false
        $tilde = $implied -and $f -in $costFields
        Compare-Value $row 'Total' $f $a $b $tilde
        Compare-Value $row 'Task' $f $a (Get-Value $u $f) $tilde
    }
    Say "CLASS=$($row.Class)"
}

function Save-ResultTable {
    $lines = @($columns -join "`t")
    foreach ($r in $results) { $lines += ($r.Values -join "`t") }
    Set-Content -LiteralPath $tablePath -Value $lines -Encoding UTF8
}

$caseNames = @($cases.Keys)
$expected = $caseNames.Count * 2
if ($expected -ne 36) { throw 'Expected exactly 36 files.' }

try {
    Say 'MSP trial 29: assignment costs and premium hours'
    Say 'W writes assignment costs. X uses rate-based expectations marked ~.'
    Say 'Case 9 includes the custom Cost1 field in W and X.'
    Say 'Work and duration are hours. Costs are yen. COM work is minutes.'
    Say 'HOLD precision is 0.0001 hours and 0.01 yen.'
    Say 'ROUND requires differences below one minute and one yen.'
    Say 'Resume fields and complete-task Stop changes are ignored.'
    Say 'Differences are observations. COM measurement errors give PARTIAL status.'

    if (@(Get-Process -Name WINPROJ -ErrorAction SilentlyContinue).Count) {
        throw 'Project is already running.'
    }
    $app = New-Object -ComObject MSProject.Application
    $started = $true
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false
    Say "Project version: $($app.Version) build $($app.Build); was running: $running"

    for ($i = 0; $i -lt $expected; $i++) {
        if ($app.Projects.Count -ne 0) {
            $exitCode = 1
            Say 'NG: Another project is open. The trial stops before opening a file.'
            break
        }
        $case = $caseNames[($i -shr 1)]
        $form = @('W','X')[$i % 2]
        $tag = "$case-$form"
        $probe = @{ Phase='BUILD'; Partial=$false; Abort=$false; Sent=$null }
        $row = [ordered]@{ Case=$case; CostForm=$form; Class='-'; Changes=@() }
        $status = 'OK'
        Say ''
        Say "================ FILE $tag ================"
        try {
            $x = New-TrialXml $case $form $tag
            $y = Invoke-ProjectFile $tag $x $case $form $probe
            $probe.Phase = 'COMPARE'
            Compare-Trial $probe.Sent $y $row
            if ($probe.Partial) {
                $status = 'PARTIAL'
                $partial++
            }
        } catch {
            $status = "NG_$($probe.Phase)"
            if ($probe.Phase -eq 'OPEN') { $status = 'REFUSED' }
            if ($probe.Phase -eq 'SAVE') { $status = 'SAVE_FAILED' }
            $row.Class = '-'
            $row.Changes = @()
            Report-Failure "FILE $tag phase=$($probe.Phase)" $_
        } finally {
            $row.Changes = $row.Changes -join '; '
            $results += ,$row
            Say "FILE $tag STATUS=$status"
            try { Save-ResultTable } catch { Report-Failure 'Intermediate table' $_ }
        }
        if ($probe.Abort -or $app.Projects.Count -ne 0) {
            $exitCode = 1
            Say 'NG: Project ownership or open-project check failed. The trial stops.'
            break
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
    if ($results.Count -ne $expected) { $exitCode = 1 }
    $failed = @($results | Where-Object { $_.Class -eq '-' }).Count
    Say ''
    Say "SUMMARY attempted=$($results.Count)/$expected PARTIAL=$partial FAILED=$failed"
    foreach ($class in 'HOLD','ROUND','CHANGED') {
        $count = @($results | Where-Object { $_.Class -eq $class }).Count
        Say "$class=$count"
    }
    if ($exitCode) { Say 'NG: see individual files' }
    elseif ($partial) { Say 'PARTIAL: see COM measurement errors' }
    else { Say 'OK' }
    Say ''
    Say 'RESULTS'
    Say ($columns -join "`t")
    foreach ($r in $results) { Say ($r.Values -join "`t") }
} catch { Report-Failure 'Final result table' $_ }

exit $exitCode
