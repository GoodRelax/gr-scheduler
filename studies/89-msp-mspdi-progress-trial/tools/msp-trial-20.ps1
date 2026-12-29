#Requires -Version 5.1
# MSP trial 20: native calendar round trip, removal tests and reverse proof.
# Run with Windows PowerShell 5.1 and the desktop version of Microsoft Project.
# The script uses only its own new project and its own XML imports.
# The limit of 60 FileOpenEx calls includes the native round trip and reverse tests.
# A removal breaks the test if a task gets longer or finishes later.
# Bisection also tests complements when neither half alone reproduces the problem.
# A minimal result means that no single remaining member can be omitted.
# An exhausted budget or an unsuccessful import is reported separately.
# The reverse control keeps K07 in progress and adds missing RemainingDuration.
# No execution or live COM verification was performed when writing this script.

param([Parameter(Mandatory = $true)][string]$OutputDir)

$ErrorActionPreference = 'Stop'
$results = Join-Path (Split-Path $PSScriptRoot -Parent) 'results'
$calendarSource = Join-Path (Join-Path $results 'trial-13') 'calendar-sent.xml'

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
$opens = 0
$serial = 0
$maxOpens = 60
$probeLimit = 58
$memo = @{}
$native = $null
$reference = $null
$invariant = [Globalization.CultureInfo]::InvariantCulture

$taskFields = @(
    'Start','Finish','Duration','ActualStart','ActualFinish',
    'Stop','Resume','PercentComplete','ActualDuration','RemainingDuration'
)
$assignmentFields = @(
    'Start','Finish','ActualStart','ActualFinish','Stop','Resume',
    'Units','Work','ActualWork','RemainingWork'
)
$dateFields = @('Start','Finish','ActualStart','ActualFinish','Stop','Resume')
$nativeNames = @()
foreach ($kind in 'complete','progress16','progress20','planned') {
    foreach ($n in 0,1) { $nativeNames += "N-$kind-$n" }
}
$reverseNames = @(1..9 | ForEach-Object { 'K{0:D2}' -f $_ })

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

function Get-Children($e) {
    if ($null -eq $e) { return }
    foreach ($c in @($e.ChildNodes)) {
        if ($c.NodeType -eq [Xml.XmlNodeType]::Element) { $c }
    }
}

function Get-ChildNames($elements) {
    $seen = @{}
    foreach ($e in @($elements)) {
        foreach ($c in @(Get-Children $e)) {
            if (-not $seen.ContainsKey($c.LocalName)) {
                $seen[$c.LocalName] = $true
                $c.LocalName
            }
        }
    }
}

function Get-ExtraNames($left, $right) {
    $present = @(Get-ChildNames $right)
    foreach ($name in @(Get-ChildNames $left)) {
        if ($present -notcontains $name) { $name }
    }
}

function Remove-Fields($e, $names) {
    if ($null -eq $e) { return }
    foreach ($c in @(Get-Children $e)) {
        if ($names -contains $c.LocalName) { [void]$e.RemoveChild($c) }
    }
}

function Get-ProjectCalendar($x) {
    $uid = Get-Leaf $x.DocumentElement 'CalendarUID'
    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        if ((Get-Leaf $c 'UID') -eq $uid) { return ,$c }
    }
    throw 'Project calendar missing.'
}

function Get-TaskMap($x) {
    $map = @{}
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        $name = Get-Leaf $t 'Name'
        if ($name -ne '(none)') { $map[$name] = $t }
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

function Get-AssignmentMap($x, $t) {
    $map = @{}
    foreach ($a in @(Get-TaskAssignments $x $t)) {
        $key = Get-Leaf $a 'ResourceUID'
        if ($map.ContainsKey($key)) { throw 'Duplicate resource assignment.' }
        $map[$key] = $a
    }
    return $map
}

function Get-Minutes($value) {
    return [int][math]::Round([Xml.XmlConvert]::ToTimeSpan($value).TotalMinutes)
}

function Format-Minutes([int]$minutes) {
    if ($minutes -lt 0) { throw 'Negative duration.' }
    $hours = [int][math]::Floor($minutes / 60.0)
    $part = $minutes % 60
    return "PT${hours}H${part}M0S"
}

function Get-Comparable($field, $value) {
    if ($value -eq '(none)' -or $value -eq '') { return $value }
    try {
        if ($field -match 'Duration$|Work$') {
            return [Xml.XmlConvert]::ToTimeSpan($value).Ticks.ToString($invariant)
        }
        if ($dateFields -contains $field) {
            $d = [Xml.XmlConvert]::ToDateTime(
                $value, [Xml.XmlDateTimeSerializationMode]::RoundtripKind
            )
            return $d.ToString('yyyy-MM-ddTHH:mm:ss', $invariant)
        }
        if ($field -in @('Units','PercentComplete')) {
            return ([decimal]::Parse($value, $invariant)).ToString('G29', $invariant)
        }
    } catch {}
    return $value
}

function Test-EqualField($field, $p, $q) {
    return (Get-Comparable $field $p) -ceq (Get-Comparable $field $q)
}

function Show-Fields($left, $right, $fields, $prefix) {
    foreach ($f in $fields) {
        $p = Get-Leaf $left $f
        $q = Get-Leaf $right $f
        $same = Test-EqualField $f $p $q
        $mark = if ($same) { 'SAME' } else { 'DIFF' }
        Say "  $mark $prefix$f : $p -> $q"
        if (-not $same) { $f }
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

function Format-LiveDate($value) {
    if ($null -eq $value) { return '(none)' }
    if ($value -is [datetime]) {
        return $value.ToString('yyyy-MM-ddTHH:mm:ss', $invariant)
    }
    $parsed = [datetime]::MinValue
    if ([datetime]::TryParse([string]$value, [ref]$parsed)) {
        return $parsed.ToString('yyyy-MM-ddTHH:mm:ss', $invariant)
    }
    return '(none)'
}

function Show-LiveTask($t, $name) {
    Say "LIVE [$name]"
    foreach ($f in $dateFields) {
        $value = Format-LiveDate $t.$f
        Say "  $f : $value"
    }
    foreach ($f in 'Duration','ActualDuration','RemainingDuration','PercentComplete') {
        $value = [int]$t.$f
        Say "  $f : $value"
    }
    Say "  Assignees : $($t.Assignments.Count)"
    $i = 0
    foreach ($a in $t.Assignments) {
        $i++
        foreach ($f in $dateFields) {
            $value = Format-LiveDate $a.$f
            Say "  Assignment$i/$f : $value"
        }
        foreach ($f in 'Work','ActualWork','RemainingWork') {
            Say "  Assignment$i/$f : $([int]$a.$f)"
        }
    }
}

function Add-CalendarException($calendar, [int]$first, [int]$last, $name, [bool]$morning) {
    $from = [datetime]::new(2026, 4, $first)
    $to = [datetime]::new(2026, 4, $last)
    $missing = [Type]::Missing

    # Type, Start, Finish, Occurrences, Name.
    # Finish and Occurrences are alternatives.
    $e = $calendar.Exceptions.Add(1, $from, $to, $missing, $name)
    if ($null -eq $e) { throw 'Calendar exception was not created.' }

    $working = $e.PSObject.Properties['Working']
    if ($null -ne $working -and $working.IsSettable) {
        $e.Working = $morning
    }

    if ($morning) {
        $e.Shift1.Start = [datetime]::new(2026, 4, 14, 8, 0, 0)
        $e.Shift1.Finish = [datetime]::new(2026, 4, 14, 12, 0, 0)
        foreach ($i in 2,3,4,5) {
            $property = "Shift$i"
            try {
                $shift = $e.$property
                if ($null -ne $shift) { $shift.Clear() | Out-Null }
            } catch {
                # Some versions reject Clear on an already empty shift.
                # The working-minute checks below verify the resulting day.
            }
        }
    }
}

function Test-CalendarMinutes($calendar, $from, $to, [int]$expected, $label) {
    $actual = [int]$app.DateDifference([datetime]$from, [datetime]$to, $calendar)
    Say "CALENDAR $label minutes=$actual expected=$expected"
    if ($actual -ne $expected) { throw 'Unexpected project calendar hours.' }
}

function Initialize-Native($state) {
    Assert-Owned $state
    $p = $state.Project
    $p.ProjectStart = [datetime]::new(2026, 4, 6, 8, 0, 0)

    # Calendar comes from the retained new project. No global object is edited.
    $calendar = $p.Calendar
    Assert-Owned $state
    Add-CalendarException $calendar 13 13 'Holiday' $false
    Assert-Owned $state
    Add-CalendarException $calendar 14 14 'Morning' $true
    Assert-Owned $state
    Add-CalendarException $calendar 16 17 'TwoDays' $false

    $app.CalculateProject() | Out-Null

    foreach ($day in 13,16,17) {
        $d = [datetime]::new(2026, 4, $day)
        Test-CalendarMinutes $calendar $d ($d.AddDays(1)) 0 "04-$day"
    }

    $d = [datetime]::new(2026, 4, 14)
    Test-CalendarMinutes $calendar $d ($d.AddHours(12)) 240 '04-14 morning'
    Test-CalendarMinutes $calendar ($d.AddHours(12)) ($d.AddDays(1)) 0 '04-14 afternoon'

    $start = [datetime]::new(2026, 4, 9, 8, 0, 0)
    $finish = [datetime]::new(2026, 4, 15, 17, 0, 0)
    Test-CalendarMinutes $calendar $start $finish 1680 '04-09 through 04-15'

    $tasks = @{}
    foreach ($kind in 'complete','progress16','progress20','planned') {
        foreach ($n in 0,1) {
            Assert-Owned $state
            $name = "N-$kind-$n"
            $t = $p.Tasks.Add($name)
            $t.Manual = $false
            $t.Start = $start
            $t.Duration = [int]1680

            if ($n -eq 1) {
                $r = $p.Resources.Add("Worker-$kind")
                $a = $t.Assignments.Add([int]$t.ID, [int]$r.ID, [double]1.0)
                if ($null -eq $a) { throw 'Assignment was not created.' }
                $a.Units = [double]1.0
            }

            $t.Duration = [int]1680
            $t.Start = $start
            $app.CalculateProject() | Out-Null

            switch ($kind) {
                'complete' {
                    $t.ActualStart = $start
                    $t.ActualFinish = $finish
                }
                'progress16' {
                    $t.ActualStart = $start
                    $t.ActualDuration = [int]960
                }
                'progress20' {
                    $t.ActualStart = $start
                    $t.ActualDuration = [int]1200
                }
                'planned' {
                    $t.PercentComplete = [int]0
                }
            }
            $tasks[$name] = $t
        }
    }

    $app.CalculateProject() | Out-Null
    Assert-Owned $state
    Say 'LIVE durations and work are integer minutes.'

    foreach ($name in $nativeNames) {
        Show-LiveTask $tasks[$name] $name
    }
}

function Invoke-ProjectFile($sent, $saved, [bool]$makeNew) {
    $state = @{
        Before = [int]$app.Projects.Count
        Project = $null
        Owned = $false
        Saving = $false
        OldName = ''
        NewName = [IO.Path]::GetFileNameWithoutExtension($saved)
    }

    if ([IO.File]::Exists($saved)) { throw 'Output file already exists.' }

    try {
        if ($makeNew) {
            $ok = $app.FileNew()
            if ($ok -is [bool] -and -not $ok) { throw 'FileNew failed.' }
            if ($app.Projects.Count -le $state.Before) {
                throw 'FileNew did not increase the project count.'
            }
            $p = $app.ActiveProject
            if ($p.Tasks.Count -ne 0) { throw 'New project is not empty.' }

            $state.Project = $p
            $state.OldName = [string]$p.FullName
            $state.Owned = $true
            Initialize-Native $state
        } else {
            if ($script:opens -ge $maxOpens) { throw 'Open limit reached.' }
            $state.OldName = [IO.Path]::GetFileNameWithoutExtension($sent)
            $script:opens++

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
        }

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
            # This also protects native.xml before its first import.
            if ($state.Saving) { Protect-SavedXml $saved }
        }
    }

    return ,(Read-Xml $saved)
}

function Test-NativeInput($x) {
    $map = Get-TaskMap $x
    $good = $true

    foreach ($name in $nativeNames) {
        $t = $map[$name]
        if ($null -eq $t) {
            Say "NATIVE [$name] MISSING"
            $good = $false
            continue
        }

        $expected = @{
            Start = '2026-04-09T08:00:00'
            Finish = '2026-04-15T17:00:00'
            Duration = 'PT28H0M0S'
        }

        if ($name -match '^N-complete-') {
            $expected.ActualStart = $expected.Start
            $expected.ActualFinish = $expected.Finish
            $expected.ActualDuration = 'PT28H0M0S'
            $expected.PercentComplete = '100'
        } elseif ($name -match '^N-progress16-') {
            $expected.ActualStart = $expected.Start
            $expected.ActualDuration = 'PT16H0M0S'
        } elseif ($name -match '^N-progress20-') {
            $expected.ActualStart = $expected.Start
            $expected.ActualDuration = 'PT20H0M0S'
        } else {
            $expected.ActualStart = '(none)'
            $expected.PercentComplete = '0'
        }

        foreach ($f in @($expected.Keys | Sort-Object)) {
            $actual = Get-Leaf $t $f
            if (-not (Test-EqualField $f $expected[$f] $actual)) {
                Say "NATIVE [$name] DIFF $f expected=$($expected[$f]) actual=$actual"
                $good = $false
            }
        }

        $real = @(Get-TaskAssignments $x $t | Where-Object {
            [int](Get-Leaf $_ 'ResourceUID') -gt 0
        })
        $want = [int]$name.Substring($name.Length - 1)
        if ($real.Count -ne $want) {
            Say "NATIVE [$name] DIFF assignees expected=$want actual=$($real.Count)"
            $good = $false
        }
    }

    return $good
}

function Compare-Native($left, $right) {
    $before = Get-TaskMap $left
    $after = Get-TaskMap $right
    $gate = $true

    foreach ($name in $nativeNames) {
        $t = $before[$name]
        $u = $after[$name]
        Say "NATIVE -> NATIVE-AGAIN [$name]"

        if ($null -eq $t -or $null -eq $u) {
            Say '  DIFF Task missing'
            $gate = $false
            continue
        }

        $changes = @(Show-Fields $t $u $taskFields '')
        foreach ($f in $changes) {
            if ($dateFields -contains $f -or $f -eq 'Duration') { $gate = $false }
        }

        $a = Get-AssignmentMap $left $t
        $b = Get-AssignmentMap $right $u
        $keys = @(@($a.Keys) + @($b.Keys) | Sort-Object -Unique)
        $oldCount = @($a.Keys | Where-Object { [int]$_ -gt 0 }).Count
        $newCount = @($b.Keys | Where-Object { [int]$_ -gt 0 }).Count
        $mark = if ($oldCount -eq $newCount) { 'SAME' } else { 'DIFF' }
        Say "  $mark Assignees : $oldCount -> $newCount"

        if ($oldCount -ne $newCount) { $gate = $false }

        foreach ($key in $keys) {
            $prefix = if ($key -eq '-65535') { 'Placeholder/' } else { "Resource$key/" }
            $changes = @(Show-Fields $a[$key] $b[$key] $assignmentFields $prefix)
            if ([int]$key -gt 0) {
                if (-not $a.ContainsKey($key) -or -not $b.ContainsKey($key)) {
                    $gate = $false
                }
                foreach ($f in $changes) {
                    if ($dateFields -contains $f) { $gate = $false }
                }
            }
        }
    }
    return $gate
}

function Compare-Probe($left, $right, $names, [bool]$proof) {
    $before = Get-TaskMap $left
    $after = Get-TaskMap $right
    $longer = $false
    $valid = $true
    $held = 0

    foreach ($name in $names) {
        $t = $before[$name]
        $u = $after[$name]

        if ($null -eq $t -or $null -eq $u) {
            Say "  [$name] MISSING"
            $valid = $false
            continue
        }

        try {
            $oldDuration = Get-Minutes (Get-Leaf $t 'Duration')
            $newDuration = Get-Minutes (Get-Leaf $u 'Duration')
            $oldFinish = Get-Comparable 'Finish' (Get-Leaf $t 'Finish')
            $newFinish = Get-Comparable 'Finish' (Get-Leaf $u 'Finish')

            if ($oldFinish -eq '(none)' -or $newFinish -eq '(none)') {
                throw 'Finish missing.'
            }

            $diff = @()
            foreach ($f in $taskFields) {
                $p = Get-Leaf $t $f
                $q = Get-Leaf $u $f
                if (-not (Test-EqualField $f $p $q)) { $diff += $f }
            }

            $grew = $newDuration -gt $oldDuration -or
                    [string]::CompareOrdinal($newFinish, $oldFinish) -gt 0

            if ($grew) {
                $mark = 'LONGER'
                $longer = $true
            } elseif ($diff.Count -eq 0) {
                $mark = 'HOLD'
                $held++
            } else {
                $mark = 'CHANGED'
            }

            $detail = if ($diff.Count -gt 0) { ' fields=' + ($diff -join ',') } else { '' }
            Say "  [$name] $mark minutes=$oldDuration->$newDuration finish=$oldFinish->$newFinish$detail"

            if ($proof) {
                [void]@(Show-Fields $t $u $taskFields '')
            }
        } catch {
            Report-Failure "  [$name]" $_
            $valid = $false
        }
    }

    return @{ Valid = $valid; Longer = $longer; Held = $held }
}

function Add-RemainingDuration($x) {
    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        if ($null -ne $t['RemainingDuration']) { continue }
        if ($null -eq $t['Duration']) { continue }

        $left = Get-Minutes (Get-Leaf $t 'Duration')
        if ($null -ne $t['ActualDuration']) {
            $left -= Get-Minutes (Get-Leaf $t 'ActualDuration')
        }

        $e = $x.CreateElement('RemainingDuration', $t.NamespaceURI)
        $e.InnerText = Format-Minutes $left
        $after = $null
        foreach ($n in 'PercentComplete','ActualStart','ActualFinish','ActualDuration') {
            if ($null -ne $t[$n]) { $after = $t[$n] }
        }

        if ($null -ne $after) {
            [void]$t.InsertAfter($e, $after)
        } else {
            [void]$t.AppendChild($e)
        }
    }
}

function Get-ResourceCalendarIds($x) {
    $main = Get-Leaf $x.DocumentElement 'CalendarUID'
    $ids = @{}

    foreach ($r in @(Get-Rows $x 'Resources' 'Resource')) {
        $id = Get-Leaf $r 'CalendarUID'
        if ($id -match '^\d+$' -and [int]$id -gt 0 -and $id -ne $main) {
            $ids[$id] = $true
        }
    }

    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        $id = Get-Leaf $c 'UID'
        if ($id -eq $main) { continue }
        if ((Get-Leaf $c 'IsBaseCalendar') -eq '0') { $ids[$id] = $true }
    }

    foreach ($id in @($ids.Keys | Sort-Object)) { $id }
}

function Get-PhaseKey($e) {
    $parent = $e.ParentNode
    $kind = $parent.LocalName
    if ($kind -eq 'Assignment' -and (Get-Leaf $parent 'ResourceUID') -eq '-65535') {
        $kind = 'Placeholder'
    }
    $type = Get-Leaf $e 'Type'
    if ($type -notmatch '^\d+$') { $type = 'unknown' }
    return "$kind.$type"
}

function Get-Groups($x, $base) {
    $groups = [ordered]@{}
    $groups.Project = @(Get-ExtraNames @($x.DocumentElement) @($base.DocumentElement))

    $nt = @(Get-Rows $x 'Tasks' 'Task')
    $bt = @(Get-Rows $base 'Tasks' 'Task')
    $groups.Task = @(Get-ExtraNames $nt $bt)

    $nc = Get-ProjectCalendar $x
    $bc = Get-ProjectCalendar $base
    $calendarItems = @(Get-ExtraNames @($nc) @($bc))
    $legacy = @()

    if ($null -ne $nc['WeekDays']) {
        $legacy = @(Get-Children $nc['WeekDays'] | Where-Object {
            $_.LocalName -eq 'WeekDay' -and (Get-Leaf $_ 'DayType') -eq '0'
        })
    }

    $baseLegacy = @()
    if ($null -ne $bc['WeekDays']) {
        $baseLegacy = @(Get-Children $bc['WeekDays'] | Where-Object {
            $_.LocalName -eq 'WeekDay' -and (Get-Leaf $_ 'DayType') -eq '0'
        })
    }

    if ($legacy.Count -gt 0 -and $baseLegacy.Count -eq 0) {
        $calendarItems += '@legacy'
    }

    $resourceIds = @(Get-ResourceCalendarIds $x)
    $main = Get-Leaf $nc 'UID'
    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        $id = Get-Leaf $c 'UID'
        if ($id -ne $main -and $resourceIds -notcontains $id) {
            $calendarItems += "@calendar-$id"
        }
    }
    $groups.Calendar = $calendarItems

    $placeholders = @()
    foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
        if ((Get-Leaf $a 'ResourceUID') -eq '-65535') {
            $placeholders += (Get-Leaf $a 'TaskUID')
        }
    }
    $groups.Placeholder = @($placeholders | Sort-Object -Unique)
    $groups.ResourceCalendar = @($resourceIds)

    $phases = @()
    foreach ($e in @($x.SelectNodes("//*[local-name()='TimephasedData']"))) {
        $phases += (Get-PhaseKey $e)
    }
    $groups.TimephasedData = @($phases | Sort-Object -Unique)

    return $groups
}

function Remove-CalendarIds($x, $ids, [bool]$clearResourceLinks) {
    $main = Get-Leaf $x.DocumentElement 'CalendarUID'

    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        $id = Get-Leaf $c 'UID'
        if ($id -ne $main -and $ids -contains $id) {
            [void]$c.ParentNode.RemoveChild($c)
        }
    }

    if ($clearResourceLinks) {
        foreach ($r in @(Get-Rows $x 'Resources' 'Resource')) {
            if ($ids -contains (Get-Leaf $r 'CalendarUID')) {
                Remove-Fields $r @('CalendarUID')
            }
        }
    }
}

function Edit-Removal($x, $level, $items) {
    switch ($level) {
        'Project' {
            Remove-Fields $x.DocumentElement $items
        }
        'Task' {
            foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
                Remove-Fields $t $items
            }
        }
        'Calendar' {
            $c = Get-ProjectCalendar $x
            Remove-Fields $c $items

            if ($items -contains '@legacy' -and $null -ne $c['WeekDays']) {
                foreach ($w in @(Get-Children $c['WeekDays'])) {
                    if ($w.LocalName -eq 'WeekDay' -and (Get-Leaf $w 'DayType') -eq '0') {
                        [void]$w.ParentNode.RemoveChild($w)
                    }
                }
            }

            $ids = @()
            foreach ($item in $items) {
                if ($item -match '^@calendar-(\d+)$') { $ids += $Matches[1] }
            }
            Remove-CalendarIds $x $ids $false
        }
        'Placeholder' {
            foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
                if ((Get-Leaf $a 'ResourceUID') -eq '-65535' -and
                    $items -contains (Get-Leaf $a 'TaskUID')) {
                    [void]$a.ParentNode.RemoveChild($a)
                }
            }
        }
        'ResourceCalendar' {
            Remove-CalendarIds $x $items $true
        }
        'TimephasedData' {
            foreach ($e in @($x.SelectNodes("//*[local-name()='TimephasedData']"))) {
                if ($items -contains (Get-PhaseKey $e)) {
                    [void]$e.ParentNode.RemoveChild($e)
                }
            }
        }
        default { throw 'Unknown removal group.' }
    }
}

function Test-Removal($level, [string[]]$items, [int]$limit) {
    if ($items.Count -eq 0) { return 'HOLD' }

    $key = $level + '|' + (@($items | Sort-Object) -join '|')
    if ($memo.ContainsKey($key)) { return $memo[$key] }
    if ($script:opens -ge $limit) { return 'LIMIT' }

    $script:serial++
    $tag = 'probe-{0:D3}-{1}' -f $script:serial, $level
    Say "TEST $tag remove=$($items -join ',')"

    $result = 'ERROR'
    try {
        $x = $native.CloneNode($true)
        Edit-Removal $x $level $items
        $sent = Join-Path $OutputDir "$tag-sent.xml"
        $saved = Join-Path $OutputDir "$tag-saved.xml"
        Save-CleanXml $x $sent
        $y = Invoke-ProjectFile $sent $saved $false

        # Compare with the unchanged native schedule, even when the tested
        # removal itself removes task fields or assignment containers.
        $comparison = Compare-Probe $native $y $nativeNames $false
        if ($comparison.Valid) {
            if ($comparison.Longer) { $result = 'BREAK' } else { $result = 'HOLD' }
        } else {
            $script:exitCode = 1
        }
    } catch {
        Report-Failure $tag $_
    }

    $memo[$key] = $result
    Say "RESULT $tag $result opens=$script:opens"
    return $result
}

function Step-Reduction($state) {
    # One new import per turn gives every breaking level a share of the budget.
    $limit = [math]::Min($probeLimit, $script:opens + 1)

    while (-not $state.Done) {
        $items = [string[]]$state.Items
        $count = $items.Count

        if ($count -le 1) {
            $state.Done = $true
            $state.Status = 'MINIMAL'
            return
        }

        $parts = [math]::Min([int]$state.Parts, $count)
        $reduced = $false
        $hadError = $false

        # Test partitions first. At finer granularity also test complements.
        foreach ($mode in 'part','complement') {
            if ($mode -eq 'complement' -and $parts -eq 2) { continue }

            for ($i = 0; $i -lt $parts; $i++) {
                $lo = [int][math]::Floor($i * $count / [double]$parts)
                $hi = [int][math]::Floor(($i + 1) * $count / [double]$parts)
                $candidate = @()

                for ($j = 0; $j -lt $count; $j++) {
                    $inside = $j -ge $lo -and $j -lt $hi
                    if (($mode -eq 'part' -and $inside) -or
                        ($mode -eq 'complement' -and -not $inside)) {
                        $candidate += $items[$j]
                    }
                }

                if ($candidate.Count -eq 0 -or $candidate.Count -eq $count) { continue }
                $answer = Test-Removal $state.Level $candidate $limit
                if ($answer -eq 'LIMIT') { return }
                if ($answer -eq 'ERROR') { $hadError = $true }

                if ($answer -eq 'BREAK') {
                    $state.Items = [string[]]$candidate
                    if ($mode -eq 'part') {
                        $state.Parts = 2
                    } else {
                        $state.Parts = [math]::Max(2, $parts - 1)
                    }
                    $reduced = $true
                    break
                }
            }
            if ($reduced) { break }
        }

        if ($reduced) { continue }

        if ($parts -ge $count) {
            $state.Done = $true
            if ($hadError) {
                $state.Status = 'UNRESOLVED-ERROR'
            } else {
                $state.Status = 'MINIMAL'
            }
            return
        }

        $state.Parts = [math]::Min($count, $parts * 2)
    }
}

function Add-OrderedNode($target, $source, $copy) {
    # Keep MSPDI element order using the native node's following siblings.
    $next = $source.NextSibling
    while ($null -ne $next) {
        if ($next.NodeType -eq [Xml.XmlNodeType]::Element) {
            $anchor = $target[$next.LocalName]
            if ($null -ne $anchor) {
                [void]$target.InsertBefore($copy, $anchor)
                return
            }
        }
        $next = $next.NextSibling
    }
    [void]$target.AppendChild($copy)
}

function Copy-SelectedFields($target, $source, $names) {
    if ($null -eq $target -or $null -eq $source) { return }
    $existing = @(Get-ChildNames @($target))

    foreach ($e in @(Get-Children $source)) {
        $name = $e.LocalName
        if ($names -notcontains $name -or $existing -contains $name) { continue }
        $copy = $target.OwnerDocument.ImportNode($e, $true)
        if ($name -eq 'GUID') { $copy.InnerText = [guid]::NewGuid().ToString() }
        Add-OrderedNode $target $e $copy
    }
}

function Get-Container($x, $name) {
    $root = $x.DocumentElement
    if ($null -ne $root[$name]) { return ,$root[$name] }

    $e = $x.CreateElement($name, $root.NamespaceURI)
    $source = $native.DocumentElement[$name]
    if ($null -ne $source) {
        Add-OrderedNode $root $source $e
    } elseif ($name -eq 'Resources' -and $null -ne $root['Assignments']) {
        [void]$root.InsertBefore($e, $root['Assignments'])
    } else {
        [void]$root.AppendChild($e)
    }
    return ,$e
}

function Get-DonorTask($map, $t) {
    $kind = 'planned'
    if ($null -ne $t['ActualFinish']) {
        $kind = 'complete'
    } elseif ($null -ne $t['ActualStart']) {
        $done = 0
        if ($null -ne $t['ActualDuration']) {
            $done = Get-Minutes (Get-Leaf $t 'ActualDuration')
        }
        if ($done -le 960) { $kind = 'progress16' } else { $kind = 'progress20' }
    }
    return ,$map["N-$kind-0"]
}

function Set-ExistingLeaf($e, $field, $value) {
    if ($null -eq $e[$field]) { return }
    if ($value -eq '(none)') {
        [void]$e.RemoveChild($e[$field])
    } else {
        $e[$field].InnerText = [string]$value
    }
}

function Add-ResourceCalendars($x, $ids) {
    $main = Get-Leaf $x.DocumentElement 'CalendarUID'
    $nativeMain = Get-Leaf $native.DocumentElement 'CalendarUID'
    $existing = @{}

    foreach ($c in @(Get-Rows $x 'Calendars' 'Calendar')) {
        $existing[(Get-Leaf $c 'UID')] = $true
    }

    foreach ($c in @(Get-Rows $native 'Calendars' 'Calendar')) {
        $id = Get-Leaf $c 'UID'
        if ($ids -notcontains $id -or $existing.ContainsKey($id)) { continue }
        $copy = $x.ImportNode($c, $true)
        if ((Get-Leaf $copy 'BaseCalendarUID') -eq $nativeMain) {
            Set-ExistingLeaf $copy 'BaseCalendarUID' $main
        }
        [void]$x.DocumentElement['Calendars'].AppendChild($copy)
        $existing[$id] = $true
    }
}

function Add-ReverseResources($x, $ids, [bool]$allResources, $phaseKeys) {
    $container = Get-Container $x 'Resources'
    $seen = @{}

    foreach ($r in @(Get-Rows $x 'Resources' 'Resource')) {
        $seen[(Get-Leaf $r 'UID')] = $true
    }

    foreach ($r in @(Get-Rows $native 'Resources' 'Resource')) {
        $uid = Get-Leaf $r 'UID'
        $cal = Get-Leaf $r 'CalendarUID'
        if (-not $allResources -and $ids -notcontains $cal) { continue }
        if ($seen.ContainsKey($uid)) { continue }

        $copy = $x.ImportNode($r, $true)
        if ($cal -eq (Get-Leaf $native.DocumentElement 'CalendarUID')) {
            Set-ExistingLeaf $copy 'CalendarUID' (Get-Leaf $x.DocumentElement 'CalendarUID')
        } elseif ($ids -notcontains $cal) {
            Remove-Fields $copy @('CalendarUID')
        }

        foreach ($e in @(Get-Children $copy)) {
            if ($e.LocalName -eq 'TimephasedData' -and
                -not $allResources -and $phaseKeys -notcontains (Get-PhaseKey $e)) {
                [void]$copy.RemoveChild($e)
            }
        }
        [void]$container.AppendChild($copy)
        $seen[$uid] = $true
    }
}

function Add-ReversePhases($target, $donor, $task, $keys, $ownerUid) {
    # Preserve native phase types and units. Map phase boundaries that coincide
    # with task boundaries to the corresponding dates of the receiving task.
    foreach ($e in @(Get-Children $donor)) {
        if ($e.LocalName -ne 'TimephasedData') { continue }
        if ($keys -notcontains (Get-PhaseKey $e)) { continue }

        $copy = $target.OwnerDocument.ImportNode($e, $true)
        Set-ExistingLeaf $copy 'UID' $ownerUid

        foreach ($boundary in 'Start','Finish') {
            $v = Get-Leaf $e $boundary
            foreach ($f in 'Start','Stop','Resume','Finish','ActualStart','ActualFinish') {
                $old = Get-Leaf $donor $f
                $new = Get-Leaf $task $f
                if ($old -ne '(none)' -and $new -ne '(none)' -and $v -eq $old) {
                    Set-ExistingLeaf $copy $boundary $new
                    break
                }
            }
        }
        Add-OrderedNode $target $e $copy
    }
}

function Add-ReversePlaceholders($x, $donors, $phaseKeys, [bool]$whole) {
    $container = Get-Container $x 'Assignments'
    $nextUid = 0

    foreach ($a in @(Get-Rows $x 'Assignments' 'Assignment')) {
        $nextUid = [math]::Max($nextUid, [int](Get-Leaf $a 'UID'))
    }

    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        $donor = Get-DonorTask $donors $t
        $old = @(Get-TaskAssignments $native $donor | Where-Object {
            (Get-Leaf $_ 'ResourceUID') -eq '-65535'
        })
        if ($old.Count -eq 0) {
            Say 'REVERSE missing native placeholder donor'
            continue
        }

        $nextUid++
        $a = $x.ImportNode($old[0], $true)
        Set-ExistingLeaf $a 'UID' $nextUid
        Set-ExistingLeaf $a 'TaskUID' (Get-Leaf $t 'UID')
        Set-ExistingLeaf $a 'ResourceUID' '-65535'
        Set-ExistingLeaf $a 'GUID' ([guid]::NewGuid().ToString())

        foreach ($f in 'Start','Finish','ActualStart','ActualFinish','Stop','Resume','ResumeValid') {
            Set-ExistingLeaf $a $f (Get-Leaf $t $f)
        }

        Remove-Fields $a @('TimephasedData')
        $keys = @($phaseKeys)
        if ($whole) {
            $keys = @(Get-Children $old[0] | Where-Object {
                $_.LocalName -eq 'TimephasedData'
            } | ForEach-Object { Get-PhaseKey $_ } | Sort-Object -Unique)
        }
        Add-ReversePhases $a $old[0] $t $keys $nextUid
        [void]$container.AppendChild($a)
    }
}

function Edit-Reverse($x, $found) {
    $root = $x.DocumentElement
    $donors = Get-TaskMap $native
    $projectFields = @($found.Project)
    $taskExtras = @($found.Task)
    $calendarExtras = @($found.Calendar)
    $resourceIds = @($found.ResourceCalendar)
    $phaseKeys = @($found.TimephasedData)

    # Resources and Assignments require UID mapping and are handled below.
    $simpleProject = @($projectFields | Where-Object {
        $_ -notin @('Resources','Assignments','TimephasedData')
    })
    Copy-SelectedFields $root $native.DocumentElement $simpleProject

    $baseCalendar = Get-ProjectCalendar $x
    $nativeCalendar = Get-ProjectCalendar $native
    $simpleCalendar = @($calendarExtras | Where-Object { $_ -notmatch '^@' })
    Copy-SelectedFields $baseCalendar $nativeCalendar $simpleCalendar

    if ($calendarExtras -contains '@legacy') {
        foreach ($w in @(Get-Children $nativeCalendar['WeekDays'])) {
            if ($w.LocalName -eq 'WeekDay' -and (Get-Leaf $w 'DayType') -eq '0') {
                [void]$baseCalendar['WeekDays'].AppendChild($x.ImportNode($w, $true))
            }
        }
    }

    $extraIds = @()
    foreach ($item in $calendarExtras) {
        if ($item -match '^@calendar-(\d+)$') { $extraIds += $Matches[1] }
    }
    Add-ResourceCalendars $x @($extraIds + $resourceIds)

    $allResources = $projectFields -contains 'Resources'
    $resourcePhases = @($phaseKeys | Where-Object { $_ -like 'Resource.*' })

    if ($allResources -or $resourceIds.Count -gt 0 -or $resourcePhases.Count -gt 0) {
        Add-ReverseResources $x $resourceIds ($allResources -or $resourcePhases.Count -gt 0) $phaseKeys
    }

    foreach ($t in @(Get-Rows $x 'Tasks' 'Task')) {
        $donor = Get-DonorTask $donors $t
        $simpleTask = @($taskExtras | Where-Object { $_ -ne 'TimephasedData' })
        Copy-SelectedFields $t $donor $simpleTask

        # Keep schedule-dependent native counterparts consistent with K01-K10.
        foreach ($pair in @(
            @('ManualStart','Start'),
            @('ManualFinish','Finish'),
            @('ManualDuration','Duration')
        )) {
            if ($taskExtras -contains $pair[0]) {
                Set-ExistingLeaf $t $pair[0] (Get-Leaf $t $pair[1])
            }
        }

        if ($taskExtras -contains 'CalendarUID' -and
            (Get-Leaf $t 'CalendarUID') -eq (Get-Leaf $native.DocumentElement 'CalendarUID')) {
            Set-ExistingLeaf $t 'CalendarUID' (Get-Leaf $root 'CalendarUID')
        }

        $keys = @($phaseKeys)
        if ($taskExtras -contains 'TimephasedData') {
            $keys = @(Get-Children $donor | Where-Object {
                $_.LocalName -eq 'TimephasedData'
            } | ForEach-Object { Get-PhaseKey $_ } | Sort-Object -Unique)
        }
        Add-ReversePhases $t $donor $t $keys (Get-Leaf $t 'UID')
    }

    $whole = $projectFields -contains 'Assignments' -or @($found.Placeholder).Count -gt 0
    $placeholderPhases = @($phaseKeys | Where-Object { $_ -like 'Placeholder.*' })
    if ($whole -or $placeholderPhases.Count -gt 0) {
        Add-ReversePlaceholders $x $donors $phaseKeys $whole
    }

    if (@($phaseKeys | Where-Object { $_ -like 'Assignment.*' }).Count -gt 0) {
        Say 'REVERSE real-assignment phases have no equivalent on unassigned K tasks'
        Say 'REVERSE real-assignment phase proof is inconclusive'
    }

    if ($phaseKeys.Count -gt 0 -or $whole) {
        Say 'REVERSE phase copies use native templates and mapped task boundaries'
    }
}

function Invoke-ReverseTest($tag, $found, [bool]$repair) {
    try {
        $x = $reference.CloneNode($true)
        Add-RemainingDuration $x
        if ($repair) { Edit-Reverse $x $found }

        $sent = Join-Path $OutputDir "$tag-sent.xml"
        $saved = Join-Path $OutputDir "$tag-saved.xml"
        Save-CleanXml $x $sent

        Say "REVERSE $tag K07 unchanged except missing RemainingDuration"
        $y = Invoke-ProjectFile $sent $saved $false
        $comparison = Compare-Probe $x $y $reverseNames $true

        if (-not $comparison.Valid) {
            $script:exitCode = 1
            Say "REVERSE $tag INCONCLUSIVE"
        } elseif ($comparison.Held -eq 9) {
            Say "REVERSE $tag HOLD 9/9"
        } else {
            Say "REVERSE $tag HOLD $($comparison.Held)/9"
        }
        return $comparison
    } catch {
        Report-Failure $tag $_
        return $null
    }
}

function Invoke-PartTwo {
    $script:reference = Read-Xml $calendarSource
    $groups = Get-Groups $native $reference
    $states = @()
    $found = @{}

    Say 'PART 2: all removals per level first'
    Say 'Calendar @legacy means DayType 0 WeekDay entries.'
    Say 'Resource calendar removal includes its Resource CalendarUID reference.'
    Say 'TimephasedData groups use parent kind and Type.'
    Say 'HOLD requires all task fields to agree. CHANGED without growth is not a break.'

    foreach ($level in $groups.Keys) {
        $items = [string[]]@($groups[$level])
        $found[$level] = @()

        if ($items.Count -eq 0) {
            Say "LEVEL $level EMPTY"
            continue
        }

        Say "LEVEL $level count=$($items.Count) items=$($items -join ',')"
        $answer = Test-Removal $level $items $probeLimit

        if ($answer -eq 'BREAK') {
            $states += [pscustomobject]@{
                Level = $level
                Items = $items
                Parts = 2
                Done = $false
                Status = 'BUDGET'
            }
        } elseif ($answer -eq 'ERROR') {
            Say "LEVEL $level INCONCLUSIVE"
        }
    }

    Say 'PART 2: bisect breaking levels'
    while ($script:opens -lt $probeLimit) {
        $pending = @($states | Where-Object { -not $_.Done })
        if ($pending.Count -eq 0) { break }

        foreach ($state in $pending) {
            if ($script:opens -ge $probeLimit) { break }
            try {
                Step-Reduction $state
            } catch {
                Report-Failure "REDUCE $($state.Level)" $_
                $state.Done = $true
                $state.Status = 'UNRESOLVED-ERROR'
            }
        }
    }

    foreach ($state in $states) {
        if ($state.Items.Count -eq 1) {
            $state.Done = $true
            $state.Status = 'MINIMAL'
        }
        $found[$state.Level] = @($state.Items)
        Say "FOUND $($state.Level) $($state.Status) items=$($state.Items -join ',')"
    }

    Say 'PART 2: reverse control'
    $control = Invoke-ReverseTest 'reverse-control' $found $false

    if ($states.Count -eq 0) {
        Say 'REVERSE no breaking removal found. No repair fields to add.'
        return
    }

    Say 'PART 2: reverse proof with the smallest reproducing sets found'
    $proof = Invoke-ReverseTest 'reverse-repair' $found $true

    if ($null -eq $control -or $null -eq $proof -or
        -not $control.Valid -or -not $proof.Valid) {
        Say 'REVERSE comparison INCONCLUSIVE'
    } elseif ($proof.Held -eq 9 -and $control.Held -lt 9) {
        Say 'REVERSE repair holds for K01-K09 and improves the control'
    } elseif ($proof.Held -eq 9) {
        Say 'REVERSE both files hold for K01-K09. Repair necessity is unproven.'
    } else {
        Say "REVERSE control=$($control.Held)/9 repair=$($proof.Held)/9"
    }
}

try {
    $app = New-Object -ComObject MSProject.Application
    $started = -not $running
    $alerts = $app.DisplayAlerts
    $haveAlerts = $true
    $app.DisplayAlerts = $false

    Say "Project version: $($app.Version) build $($app.Build); was running: $running"
    Say 'PART 1: create native calendar and eight auto-scheduled tasks'

    $nativePath = Join-Path $OutputDir 'native.xml'
    $againPath = Join-Path $OutputDir 'native-again.xml'
    $gate = $false

    try {
        $native = Invoke-ProjectFile $null $nativePath $true
        $validNative = Test-NativeInput $native

        Say 'PART 1: reopen sanitized native.xml'
        $again = Invoke-ProjectFile $nativePath $againPath $false
        $sameDates = Compare-Native $native $again

        # Gate on the intended native schedule and on task dates, Duration,
        # real assignment membership and real assignment dates after import.
        $gate = $validNative -and $sameDates
        Say "NATIVE expected schedule: $validNative"
        Say "NATIVE reopened dates and duration hold: $sameDates"
    } catch {
        Report-Failure 'PART 1' $_
    }

    if ($gate) {
        Say 'PART 2 RUN: native schedule holds on reopening'
        try {
            Invoke-PartTwo
        } catch {
            Report-Failure 'PART 2' $_
        }
    } else {
        Say 'PART 2 SKIP: native schedule or reopening check failed'
    }

    Say "TOTAL FileOpenEx calls: $opens of $maxOpens"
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

    # Retry sanitization even after a failed save, close or import.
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
