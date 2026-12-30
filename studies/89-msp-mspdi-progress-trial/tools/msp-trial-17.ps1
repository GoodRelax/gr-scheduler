#Requires -Version 5.1
# Trial 17. Assignment progress, Resume and MSPDI cost scaling.
# Design simulator. No MSP results are assumed.
# Requires the accompanying edits to msp-trial-13-common.ps1.
# No commands or MSP tests were run while preparing this script.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

# Extend the ordered writer only in this trial.
# The project settings follow the MSPDI Project element sequence.
$script:sequence.Project = @(
    'SaveVersion','Name','Title','ScheduleFromStart','StartDate','FinishDate'
    'CalendarUID','DefaultStartTime','DefaultFinishTime'
    'MinutesPerDay','MinutesPerWeek','DaysPerMonth'
    'HonorConstraints','MultipleCriticalPaths','SplitsInProgressTasks'
    'SpreadActualCost','SpreadPercentComplete','TaskUpdatesResource'
    'MoveCompletedEndsBack','MoveRemainingStartsBack'
    'MoveRemainingStartsForward','MoveCompletedEndsForward'
    'ExtendedAttributes','Calendars','Tasks','Resources','Assignments'
)

$script:sequence.TimephasedData = @(
    'Type','UID','Start','Finish','Unit','Value'
)

$script:assignmentFields += @('RegularWork','WorkContour')

$script:projectSettings17 = [ordered]@{
    HonorConstraints = 1
    MultipleCriticalPaths = 0
    SplitsInProgressTasks = 1
    SpreadActualCost = 0
    SpreadPercentComplete = 0
    TaskUpdatesResource = 1
    MoveCompletedEndsBack = 0
    MoveRemainingStartsBack = 0
    MoveRemainingStartsForward = 0
    MoveCompletedEndsForward = 0
}

function Get-Trial17WorkPercent($ActualMinutes, $TotalMinutes) {
    if ($TotalMinutes -le 0) { return 0 }
    if ($ActualMinutes -ge $TotalMinutes) { return 100 }
    $pct = [math]::Round(
        (100.0 * [double]$ActualMinutes / [double]$TotalMinutes),
        0,
        [MidpointRounding]::AwayFromZero
    )
    return [int][math]::Min(99.0, $pct)
}

function Set-Trial17WorkFields($Case) {
    $actualTotal = 0.0
    $workTotal = 0.0
    $zero = Format-Minutes 0

    foreach ($a in @($Case.Assign)) {
        $actual = Convert-DurationMinutes $a.ActualWork
        $work = Convert-DurationMinutes $a.Work
        if ($null -eq $actual -or $null -eq $work) {
            throw 'Missing assignment work for S3.'
        }
        if ($actual -lt 0 -or $actual -gt $work) {
            throw 'Invalid assignment work for S3.'
        }

        $a.RegularWork = $a.Work
        $a.PercentWorkComplete = Get-Trial17WorkPercent $actual $work
        $a.ActualOvertimeWork = $zero
        $a.RemainingOvertimeWork = $zero
        $a.OvertimeWork = $zero
        $a.WorkContour = 0

        $actualTotal += $actual
        $workTotal += $work
    }

    # Work percent uses aggregate assignment work, including people
    # with zero actual work and positive remaining work.
    $Case.Task.PercentWorkComplete = Get-Trial17WorkPercent $actualTotal $workTotal
}

function New-Trial17DailyWork($Calendar, $AssignmentUID, $Type, $From, $To, $Work) {
    # Emit one record per working date with positive work.
    # Type 2 is actual work. Type 1 is remaining work.
    # Unit 2 is the MSP daily timephased unit.
    # UID identifies the parent assignment.
    #
    # Clip each date to the applicable working intervals. Lunch is
    # excluded from the weight even when the record spans lunch.
    # Distribute the supplied work by working minutes. Cumulative
    # rounding preserves the exact total in whole seconds.
    $minutes = Convert-DurationMinutes $Work
    if ($null -eq $minutes -or $minutes -lt 0) {
        throw 'Invalid timephased work.'
    }

    $seconds = [long][math]::Round(
        ($minutes * 60.0), 0, [MidpointRounding]::AwayFromZero
    )
    if ($seconds -eq 0) { return }

    if ($null -eq $From -or $null -eq $To -or $To -le $From) {
        throw 'Positive work has no timephased range.'
    }
    if (($To - $From).TotalDays -gt 3660) {
        throw 'Timephased range exceeds the trial limit.'
    }

    $slots = @()
    $weight = 0.0
    for ($day = $From.Date; $day -le $To.Date; $day = $day.AddDays(1)) {
        $lo = $day
        $hi = $day.AddDays(1)
        if ($lo -lt $From) { $lo = $From }
        if ($hi -gt $To) { $hi = $To }
        if ($hi -le $lo) { continue }

        $length = Get-WorkingTime $Calendar $lo $hi
        if ($length -le 0) { continue }

        $first = Get-WorkingTime $Calendar $lo $null 'next'
        $last = Get-WorkingTime $Calendar $first $null 'add' $length
        if ($first -lt $lo -or $last -gt $hi -or $last -le $first) {
            throw 'Timephased interval outside its working date.'
        }

        $slots += @{
            Start = $first
            Finish = $last
            Minutes = $length
        }
        $weight += $length
    }

    if ($weight -le 0 -or $slots.Count -eq 0) {
        throw 'Positive work has no working dates.'
    }

    $usedWeight = 0.0
    $usedSeconds = [long]0
    for ($i = 0; $i -lt $slots.Count; $i++) {
        $slot = $slots[$i]
        $usedWeight += $slot.Minutes
        if ($i -eq ($slots.Count - 1)) {
            $target = $seconds
        } else {
            $target = [long][math]::Round(
                ($seconds * $usedWeight / $weight),
                0,
                [MidpointRounding]::AwayFromZero
            )
        }

        $part = $target - $usedSeconds
        $usedSeconds = $target
        if ($part -lt 0) { throw 'Negative timephased work.' }
        if ($part -eq 0) { continue }

        @{
            Type = $Type
            UID = $AssignmentUID
            Start = Format-DateValue $slot.Start
            Finish = Format-DateValue $slot.Finish
            Unit = 2
            Value = Format-Minutes ($part / 60.0)
        }
    }

    if ($usedSeconds -ne $seconds) {
        throw 'Timephased work total mismatch.'
    }
}

function Set-Trial17Timephased($Case, $Calendar) {
    foreach ($a in @($Case.Assign)) {
        $records = @()
        $actualStart = Convert-XmlDate $a.ActualStart
        $assignmentStart = Convert-XmlDate $a.Start
        $assignmentFinish = Convert-XmlDate $a.Finish
        $actualEnd = $Case.ActualStop
        if ($null -ne $Case.ActualFinish) {
            $actualEnd = $Case.ActualFinish
        }

        $records += @(New-Trial17DailyWork $Calendar $a.UID 2 `
            $actualStart $actualEnd $a.ActualWork)

        $remainingStart = $assignmentStart
        if ($null -ne $Case.ActualStop) {
            $next = Get-WorkingTime $Calendar $Case.ActualStop $null 'next'
            if ($null -eq $remainingStart -or $next -gt $remainingStart) {
                $remainingStart = $next
            }
        }

        # For K, preserve the R3 Finish and aggregate RemainingWork.
        # Spread that work over the working dates from the known Resume
        # through Finish, leaving the suspension gap empty.
        # This can imply a higher daily load during the remaining dates.
        $resume = Convert-XmlDate $a.Resume
        if ($null -ne $resume -and $resume -gt $remainingStart) {
            $remainingStart = $resume
        }

        $records += @(New-Trial17DailyWork $Calendar $a.UID 1 `
            $remainingStart $assignmentFinish $a.RemainingWork)

        if ($records.Count -gt 0) {
            $a.TimephasedData = $records
        }

        # Verify the serialized duration values independently of the
        # allocation loop, including zero-actual assignments.
        foreach ($typeNumber in @(2,1)) {
            $field = if ($typeNumber -eq 2) { 'ActualWork' } else { 'RemainingWork' }
            $expected = [Xml.XmlConvert]::ToTimeSpan([string]$a[$field]).Ticks
            $sum = [long]0
            foreach ($record in $records) {
                if ($record.Type -eq $typeNumber) {
                    $sum += [Xml.XmlConvert]::ToTimeSpan([string]$record.Value).Ticks
                }
            }
            if ($sum -ne $expected) {
                throw 'Serialized timephased work total mismatch.'
            }
        }
    }
}

function Set-Trial17Project($Group, $ProjectMap) {
    # Called by the common writer after building the task and assignment
    # maps and before Add-OrderedElement serializes those same maps.
    $repair = $Group.Cases[0].Options.RepairSet

    if ($repair -in @('S2','S5')) {
        foreach ($key in $script:projectSettings17.Keys) {
            $ProjectMap[$key] = $script:projectSettings17[$key]
        }
    }

    foreach ($c in @($Group.Cases)) {
        if ($c.Options.RepairSet -ne $repair) {
            throw 'Mixed repair sets in one project.'
        }

        # B retains the Trial 14 form, including the original rule for
        # RemainingDuration. Its monetary values were scaled in common.
        if ($repair -eq 'B') { continue }

        if ($repair -notin @('S1','S2','S3','S4','S5','S6','S7')) {
            throw 'Unknown Trial 17 repair set.'
        }

        # A uses R3. C uses the post-beta work and cost calculation
        # with the same always-present RemainingDuration repair.
        $t = $c.Task
        $t.RemainingDuration = Format-Minutes $c.Left
        $state = $c.Expected.readState

        if ($repair -in @('S1','S5','S6')) {
            $omitResume = ($state -eq 'inProgress')
            if ($repair -eq 'S6' -and $state -eq 'suspendedKnown') {
                $omitResume = $true
                $t.ResumeValid = 1
            }

            if ($omitResume) {
                [void]$t.Remove('Resume')
                foreach ($a in @($c.Assign)) {
                    [void]$a.Remove('Resume')
                }
            }

            # Preserve the common ResumeValid value for G, O, Z and U.
            # Expected read states remain the original GRS facts.
        }

        if ($repair -in @('S3','S5')) {
            Set-Trial17WorkFields $c
        }

        if ($repair -eq 'S4') {
            Set-Trial17Timephased $c $Group.Calendar
        }

        if ($repair -eq 'S7') {
            foreach ($a in @($c.Assign)) {
                [void]$a.Remove('Stop')
                [void]$a.Remove('Resume')
            }
        }
    }
}

function Get-Trial17PhaseSummary($Assignment, $TypeNumber) {
    if ($null -eq $Assignment) { return $null }
    $count = 0
    $ticks = [long]0
    $valid = $true

    foreach ($node in @(Get-ChildRows $Assignment 'TimephasedData')) {
        if ((Get-TrialLeaf $node 'Type') -cne [string]$TypeNumber) { continue }
        $count++
        $value = Get-TrialLeaf $node 'Value'
        if ([string]::IsNullOrWhiteSpace([string]$value)) {
            $valid = $false
            continue
        }
        try {
            $ticks += [Xml.XmlConvert]::ToTimeSpan([string]$value).Ticks
        } catch {
            $valid = $false
        }
    }

    $total = $null
    if ($valid) {
        $total = Format-Minutes ($ticks / [double][timespan]::TicksPerMinute)
    }
    return @{ Count = $count; Total = $total }
}

function Compare-Trial17Details($Case, $SentDoc, $SavedDoc, $SentMap, $SavedMap) {
    $repair = $Case.Options.RepairSet

    # Project settings are recorded once per project.
    if ($Case.UID -eq 1 -and $repair -in @('S2','S5')) {
        foreach ($key in $script:projectSettings17.Keys) {
            $sentValue = Get-TrialLeaf $SentDoc.DocumentElement $key
            $savedValue = Get-TrialLeaf $SavedDoc.DocumentElement $key
            Write-Check $Case "Project/$key" $script:projectSettings17[$key] `
                $sentValue $savedValue $true "$repair/project"
        }
    }

    if ($repair -ne 'S4') { return }

    foreach ($a in @($Case.Assign)) {
        $key = [string]$a.ResourceUID
        foreach ($typeNumber in @(2,1)) {
            $field = if ($typeNumber -eq 2) { 'ActualWork' } else { 'RemainingWork' }
            $left = Get-Trial17PhaseSummary $SentMap[$key] $typeNumber
            $right = Get-Trial17PhaseSummary $SavedMap[$key] $typeNumber
            $prefix = "Assignment[$key]/TimephasedData[$typeNumber]"

            # MSP may repartition records. Compare aggregate work and
            # retain the record counts as observations.
            Write-Check $Case "$prefix/$field" $a[$field] `
                $left.Total $right.Total $true 'S4/timephased'
            Write-Check $Case "$prefix/count" $null `
                $left.Count $right.Count $false 'S4/timephased'
        }
    }
}

# Part A. The five state definitions repeat Trial 16.
# Shape 1 has one full-time assignment. H has one at Units 0.5.
# Variant 2 supplies the R3 assignment dates and work fields.
$peopleByShape = @{
    '1' = @((New-TrialPerson))
    'H' = @((New-TrialPerson 0.5))
}

$states = @(
    @{ Letter = 'G'; EndDay = 17; S = 10; R = 0; U = 0; Row = '5/10/11/inProgress' }
    @{ Letter = 'K'; EndDay = 17; S = 10; R = 15; U = 1; Row = '10/11/suspendedKnown' }
    @{ Letter = 'U'; EndDay = 17; S = 10; R = 0; U = 1; Row = '10/11/suspendedUnknown' }
    @{ Letter = 'O'; EndDay = 17; S = 21; R = 0; U = 0; Row = '10/date3/12/overPlan' }
    @{ Letter = 'Z'; EndDay = 7; S = '6T08:00'; R = 0; U = 0; Row = '11/12/zeroActual' }
)

$repairsA = @('S1','S2','S3','S4','S5','S6','S7')
foreach ($repair in $repairsA) {
    $cases = @()
    foreach ($state in $states) {
        foreach ($shape in @('1','H')) {
            $code = "$repair-$($state.Letter)-$shape"
            $opt = @{
                Kind = 'variant'
                Variant = 2
                RepairSet = $repair
                Row = "$repair/$($state.Row)"
            }
            $people = $peopleByShape[$shape]
            $cases += New-TrialCase $code 6 $state.EndDay 6 `
                $state.S $state.R $state.U 0 $people $opt
        }
    }
    Add-TrialGroup $repair $cases
}

# Part B. Repeat every Trial 14 post-beta case.
# Actual hours and StandardRate retain their original units.
# The common Trial 17 switch multiplies calculated assignment costs
# by 100 before summing them into task costs.
# Example literals below independently expect the scaled wire amounts.
# Cost1 is also tested at x100 as a monetary extended attribute.
# Its live COM value and wire/live ratio are recorded separately.

function New-PostCase17($Code, $PlanStart, $PlanFinish, $ActualStart, $ActualStop, $PlannedResume, $Suspended, $ActualFinish, $People, $Options = @{}) {
    $Options.Post = $true
    $Options.Kind = 'spec'
    $Options.RepairSet = 'B'
    if (-not $Options.ContainsKey('Row')) { $Options.Row = '6/7' }
    return (New-TrialCase $Code $PlanStart $PlanFinish $ActualStart `
        $ActualStop $PlannedResume $Suspended $ActualFinish $People $Options)
}

$p0 = New-TrialPerson 0.5 0
$p3 = New-TrialPerson 0.5 3
$p8 = New-TrialPerson 0.5 8
$p10 = New-TrialPerson 0.5 10
$empty = New-TrialPerson 0.5 $null
$second = New-TrialPerson 1 6 3000 'Machine'
$zeroSecond = New-TrialPerson 0.5 0 3000 'Machine'
$added = New-TrialPerson 0.25 $null 4200 'Added'

$work = @(
    (New-PostCase17 'P01' 6 7 0 0 0 0 0 @($p0) @{ Row = '7/example/notStarted'; Example = @(8,0,8,4000000,0) })
    (New-PostCase17 'P02' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/example/inProgress'; Example = @(7,3,4,3500000,1500000) })
    (New-PostCase17 'P03' 6 7 6 7 0 0 0 @($p8) @{ Row = '7/example/exhausted'; Example = @(12,8,4,6000000,4000000) })
    (New-PostCase17 'P04' 6 7 6 0 0 0 7 @($p10) @{ Row = '7/example/complete'; Example = @(10,10,0,5000000,5000000) })
    (New-PostCase17 'P05' 6 7 6 6 0 0 0 @($empty) @{ Row = '6/emptyActual' })
    (New-PostCase17 'P06' 6 7 0 0 0 0 0 @((New-TrialPerson 0 0)) @{ Row = '7/zeroUnits' })
    (New-PostCase17 'P07' 6 7 6 6 0 0 0 @((New-TrialPerson 0 3)) @{ Row = '7/zeroUnitsActual' })
    (New-PostCase17 'P08' 6 7 6 0 0 0 7 @($p0) @{ Row = '7/completeZeroWork' })
    (New-PostCase17 'P09' 6 7 6 8 0 0 0 @((New-TrialPerson 0.5 12)) @{ Row = '7/lateExhausted' })
    (New-PostCase17 'P10' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/differentActuals' })
    (New-PostCase17 'P11' 6 7 6 6 0 0 0 @($p3,$zeroSecond) @{ Row = '7/zeroSecond/README5b' })
    (New-PostCase17 'P12' 6 7 6 6 0 0 0 @($p3,$second,$added) @{ Row = '7/addedAfterStart' })
    (New-PostCase17 'P13' 6 7 6 0 0 0 7 @($p10,$zeroSecond) @{ Row = '7/completeMixed' })
    (New-PostCase17 'P14' 6 7 6 6 0 0 0 @((New-TrialPerson 1.25 9)) @{ Row = '7/unitsOverOne' })
    (New-PostCase17 'P15' 6 7 6 6 0 0 0 @((New-TrialPerson 0.5 3 0)) @{ Row = '7/zeroRate' })
    (New-PostCase17 'P16' 6 9 6 6 8 1 0 @($p3) @{ Row = '7/11/suspendedKnown' })
    (New-PostCase17 'P17' 6 7 6 6 0 1 0 @($p3) @{ Row = '7/11/suspendedUnknown' })
    (New-PostCase17 'P18' 6 7 6 6 0 0 0 @((New-TrialPerson 0.375 2.25)) @{ Row = '7/fractional' })
)
Add-TrialGroup 'work' $work

$types = @(
    (New-PostCase17 'T01' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type0'; Type = 0 })
    (New-PostCase17 'T02' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type1'; Type = 1 })
    (New-PostCase17 'T03' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type2'; Type = 2 })
    (New-PostCase17 'T04' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type0/multiple'; Type = 0 })
    (New-PostCase17 'T05' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type1/multiple'; Type = 1 })
    (New-PostCase17 'T06' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type2/multiple'; Type = 2 })
    (New-PostCase17 'T07' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/contract/EX-8'; Contract = 123450000 })
    (New-PostCase17 'T08' 6 7 0 0 0 0 0 @($p0) @{ Row = '7/contractAbsent' })
    (New-PostCase17 'T09' 6 7 6 0 0 0 7 @($p10) @{ Row = '7/contractZero'; Contract = 0 })
    (New-PostCase17 'T10' 6 7 6 7 0 0 0 @($p8) @{ Row = '7/type2/exhausted'; Type = 2 })
)
Add-TrialGroup 'types-cost1' $types

$premium = New-TrialPerson 0.5 10 6750 'Tanaka (holiday)'
$premiumOnly = New-TrialPerson 0 10 6750 'Tanaka (holiday)'
$regular = New-TrialPerson 1 8 5000 'Tanaka'
$night = New-TrialPerson 0.25 4 6250 'Tanaka (night)'
$premiumEmpty = New-TrialPerson 0.5 $null 6750 'Tanaka (holiday)'
$special = New-TrialCalendar $true

$holiday = @(
    (New-PostCase17 'H01' 9 10 9 0 0 0 10 @($premium) @{ Row = '8/holidayRate' })
    (New-PostCase17 'H02' 9 15 13 0 0 0 13 @($premium) @{ Row = '8/actualOnHoliday' })
    (New-PostCase17 'H03' 9 15 9 0 0 0 15 @($regular,$premium) @{ Row = '8/separatePremium' })
    (New-PostCase17 'H04' 9 15 9 10 0 0 0 @($premiumOnly) @{ Row = '8/premiumZeroUnits' })
    (New-PostCase17 'H05' 9 15 9 13 0 0 0 @($premium) @{ Row = '8/stopOnHoliday' })
    (New-PostCase17 'H06' 9 '14T12:00' 9 10 0 0 0 @($premium) @{ Row = '7/8/halfRemaining' })
    (New-PostCase17 'H07' 9 10 9 10 0 0 0 @($premium) @{ Row = '7/8/exhaustedHalfNext' })
    (New-PostCase17 'H08' 9 15 9 0 0 0 15 @($regular,$night) @{ Row = '8/nightRate' })
    (New-PostCase17 'H09' 9 15 9 10 0 0 0 @($premiumEmpty) @{ Row = '6/8/emptyActual' })
    (New-PostCase17 'H10' 8 9 0 0 0 0 0 @((New-TrialPerson 0.5 0 6750 'Tanaka (holiday)')) @{ Row = '7/8/premiumControl' })
)
Add-TrialGroup 'premium' $holiday $special

# Part C. Recreate independent case maps from the Part B facts.
# The special calendar is shared by all eight cases in each repair file.
# Its first exception is April 13. All selected P and T cases finish
# by April 8, so their working intervals are unchanged.
$sourceCases = @{}
foreach ($sourceCase in @($work + $types + $holiday)) {
    $sourceCases[$sourceCase.Code] = $sourceCase
}

$selectedC = @('P02','P03','P11','P12','T01','T02','T03','H05')
$repairsC = @('S1','S2','S4','S5')

foreach ($repair in $repairsC) {
    $cases = @()
    foreach ($sourceCode in $selectedC) {
        $sourceCase = $sourceCases[$sourceCode]
        if ($null -eq $sourceCase) { throw 'Missing Part C source case.' }

        $opt = $sourceCase.Options.Clone()
        $opt.Kind = 'variant'
        $opt.Post = $true
        $opt.RepairSet = $repair
        $opt.Row = "$repair/$($sourceCase.Row)"

        $people = @()
        foreach ($person in @($sourceCase.People)) {
            $people += $person.Clone()
        }

        $code = "$repair-$sourceCode"
        $cases += New-TrialCase $code `
            $sourceCase.PlanStart $sourceCase.PlanFinish `
            $sourceCase.ActualStart $sourceCase.ActualStop `
            $sourceCase.PlannedResume $sourceCase.Suspended `
            $sourceCase.ActualFinish $people $opt
    }
    Add-TrialGroup "C-$repair" $cases (New-TrialCalendar $true)
}

# Check the inventory before starting Project.
# A has seven files with ten cases each.
# B has the three original Trial 14 groups and 38 cases.
# C has four files with eight cases each.
# Total: 14 files and 140 distinct case IDs.

function Assert-Trial17Inventory {
    $expectedCounts = @{
        'S1' = 10
        'S2' = 10
        'S3' = 10
        'S4' = 10
        'S5' = 10
        'S6' = 10
        'S7' = 10
        'work' = 18
        'types-cost1' = 10
        'premium' = 10
        'C-S1' = 8
        'C-S2' = 8
        'C-S4' = 8
        'C-S5' = 8
    }

    $seenGroups = @{}
    $seenCases = @{}
    $countA = 0
    $countB = 0
    $countC = 0

    foreach ($group in @($script:groups)) {
        $label = $group.Label
        if (-not $expectedCounts.ContainsKey($label)) {
            throw 'Unexpected group.'
        }
        if ($seenGroups.ContainsKey($label)) {
            throw 'Duplicate group.'
        }
        $seenGroups[$label] = $true
        if ($group.Native -or @($group.Cases).Count -ne $expectedCounts[$label]) {
            throw 'Unexpected project shape.'
        }

        foreach ($c in @($group.Cases)) {
            if ($seenCases.ContainsKey($c.Code)) {
                throw 'Duplicate case ID.'
            }
            $seenCases[$c.Code] = $true

            if ($label -in @('work','types-cost1','premium')) {
                $countB++
                if ($c.Kind -ne 'spec' -or -not $c.Post -or
                    $c.Options.RepairSet -ne 'B' -or $c.Variant -ne 0) {
                    throw 'Unexpected Part B case mode.'
                }
            } elseif ($label -like 'C-*') {
                $countC++
                $repair = $label.Substring(2)
                if ($c.Kind -ne 'variant' -or -not $c.Post -or
                    $c.Options.RepairSet -ne $repair -or
                    $c.Code -notlike "$repair-*" -or
                    $null -eq $c.ActualStart -or
                    $null -eq $c.ActualStop -or
                    $null -ne $c.ActualFinish -or $c.Suspended) {
                    throw 'Unexpected Part C case mode.'
                }
                if ($group.Calendar.Exceptions.Count -ne 3) {
                    throw 'Missing Part C holiday calendar.'
                }
            } else {
                $countA++
                if ($c.Kind -ne 'variant' -or $c.Post -or
                    $c.Variant -ne 2 -or
                    $c.Options.RepairSet -ne $label -or
                    $c.People.Count -ne 1) {
                    throw 'Unexpected Part A case mode.'
                }
                if ($c.Code -notmatch '^S[1-7]-[GKUOZ]-[1H]$') {
                    throw 'Unexpected Part A case ID.'
                }
                $expectedUnits = if ($c.Code.EndsWith('-H')) { 0.5 } else { 1 }
                if ($c.People[0].Units -ne $expectedUnits) {
                    throw 'Incorrect Part A assignment units.'
                }
            }
        }
    }

    foreach ($repair in $repairsA) {
        foreach ($letter in @('G','K','U','O','Z')) {
            foreach ($shape in @('1','H')) {
                if (-not $seenCases.ContainsKey("$repair-$letter-$shape")) {
                    throw 'Missing Part A matrix case.'
                }
            }
        }
    }

    foreach ($repair in $repairsC) {
        foreach ($sourceCode in $selectedC) {
            if (-not $seenCases.ContainsKey("$repair-$sourceCode")) {
                throw 'Missing Part C matrix case.'
            }
        }
    }

    if ($seenGroups.Count -ne 14 -or $seenCases.Count -ne 140 -or
        $countA -ne 70 -or $countB -ne 38 -or $countC -ne 32) {
        throw 'Incomplete Trial 17 inventory.'
    }
}

try {
    Assert-Trial17Inventory
    $exitCode = Invoke-TrialRun $OutputDir 17
    exit $exitCode
} catch {
    Write-Error 'Trial 17 could not initialize or finish. Check the common edits, case inventory and empty output directory.' -ErrorAction Continue
    exit 1
}
