#Requires -Version 5.1
# Trial 16. Isolate task collapse and compare six XML repair sets.
# Design simulator. No MSP results are assumed.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

# Common Variant numbers describe assignment layouts.
# Variant 0 writes UID, TaskUID, ResourceUID and Units.
# Variant 1 also writes the applicable assignment dates.
# Variant 2 also writes assignment work derived from working minutes.
#
# The common writer calls Set-OddInput after building the complete model
# and before serializing it. Use that existing hook for R1 through R5.
# The hook name has no effect on Kind, XML ordering or comparison.
# R0 goes through the original beta path without the hook.

function New-RepairOptions($Repair, $Row) {
    $opt = @{
        Kind = 'variant'
        Row = "$Repair/$Row"
        Variant = 0
    }
    switch ($Repair) {
        'R0' { return $opt }
        'R1' { $opt.Variant = 0 }
        'R2' { $opt.Variant = 1 }
        'R3' { $opt.Variant = 2 }
        'R4' { $opt.Variant = 2 }
        'R5' { $opt.Variant = 2 }
        default { throw 'Unknown repair set.' }
    }
    $opt.Odd = $true
    $opt.RepairSet = $Repair
    return $opt
}

function Set-OddInput($Case) {
    # Done and Left come from the common calendar calculation.
    # Left is zero for a completed task, including a late completion.
    $t = $Case.Task
    $t.RemainingDuration = Format-Minutes $Case.Left

    switch ($Case.Options.RepairSet) {
        'R1' { }
        'R2' { }
        'R3' { }
        'R4' {
            # Task work is the sum across all assignments.
            # Each full-time person contributes one duration of work.
            $totalUnits = [decimal]0
            foreach ($person in @($Case.People)) {
                $totalUnits += [decimal]$person.Units
            }
            $actualMinutes = [decimal]$Case.Done * $totalUnits
            $remainingMinutes = [decimal]$Case.Left * $totalUnits
            $t.Work = Format-Minutes ($actualMinutes + $remainingMinutes)
            $t.ActualWork = Format-Minutes $actualMinutes
            $t.RemainingWork = Format-Minutes $remainingMinutes
        }
        'R5' {
            # Retain the three work fields from common Variant 2.
            # Remove every assignment date before XML generation.
            foreach ($a in @($Case.Assign)) {
                foreach ($field in @('Start','Finish','ActualStart','ActualFinish','Stop','Resume')) {
                    [void]$a.Remove($field)
                }
            }
        }
        default { throw 'Unexpected repair hook.' }
    }
}

$one = @((New-TrialPerson))
$two = @((New-TrialPerson), (New-TrialPerson 1 $null 5000 'Machine'))
$half = @((New-TrialPerson 0.5))

$peopleByShape = @{
    '0' = @()
    '1' = $one
    '2' = $two
    'H' = $half
}

# Cause experiment.
# Both files start on April 6 and end on April 21.
# Both starting dates have ten working days and the progress cases
# have five working days done. This holds duration and percent constant.
# The four probes have matching task positions and facts in both files.
# Only cause-b adds an unrelated assigned task within the same date range.
# CA06 and CB06 start at project start. CA08 and CB08 start two days later.

$causeDates = @(
    @{ Tag = '06'; Start = 6; Finish = 17; Stop = 10 }
    @{ Tag = '08'; Start = 8; Finish = 21; Stop = 14 }
)

foreach ($arm in @('A','B')) {
    $probes = @()
    foreach ($dates in $causeDates) {
        $prefix = "C$arm$($dates.Tag)"
        $startDay = $dates.Start
        $finishDay = $dates.Finish
        $stopDay = $dates.Stop

        $opt = New-RepairOptions 'R0' "cause-$arm/start$($dates.Tag)/notStarted"
        $probes += New-TrialCase "$prefix-N-0" $startDay $finishDay 0 0 0 0 0 @() $opt

        $opt = New-RepairOptions 'R0' "cause-$arm/start$($dates.Tag)/inProgress"
        $probes += New-TrialCase "$prefix-G-0" $startDay $finishDay $startDay $stopDay 0 0 0 @() $opt
    }

    if ($arm -eq 'B') {
        $opt = New-RepairOptions 'R0' 'cause-B/unrelatedAssignment'
        $probes += New-TrialCase 'CB-X-1' 9 10 0 0 0 0 0 $one $opt
    }

    $label = 'cause-' + $arm.ToLowerInvariant()
    Add-TrialGroup $label $probes
}

# Repair matrix.
# N = not started
# G = in progress, 50 percent
# Z = just started, zero percent with Stop equal to Start
# K = suspended with a known planned resume
# U = suspended with an unknown planned resume
# O = over plan, one working day left
# F = complete on time
# L = complete late
#
# The Z case repeats D09. O repeats D05. L repeats D08.
# H means one assignment with Units 0.5.
# Dates are April 2026 local wall times.
# Start-side default 08:00, finish-side default 17:00, zero means absent.

$states = @(
    @{ Letter = 'N'; EndDay = 17; A = 0; S = 0; R = 0; U = 0; F = 0; Row = '5/10/notStarted/EX-14' }
    @{ Letter = 'G'; EndDay = 17; A = 6; S = 10; R = 0; U = 0; F = 0; Row = '5/10/11/inProgress' }
    @{ Letter = 'Z'; EndDay = 7; A = 6; S = '6T08:00'; R = 0; U = 0; F = 0; Row = '11/12/zeroActual' }
    @{ Letter = 'K'; EndDay = 17; A = 6; S = 10; R = 15; U = 1; F = 0; Row = '10/11/suspendedKnown' }
    @{ Letter = 'U'; EndDay = 17; A = 6; S = 10; R = 0; U = 1; F = 0; Row = '10/11/suspendedUnknown' }
    @{ Letter = 'O'; EndDay = 17; A = 6; S = 21; R = 0; U = 0; F = 0; Row = '10/date3/12/overPlan' }
    @{ Letter = 'F'; EndDay = 17; A = 6; S = 0; R = 0; U = 0; F = 17; Row = '5/10/12/completeOnTime' }
    @{ Letter = 'L'; EndDay = 17; A = 6; S = 0; R = 0; U = 0; F = 27; Row = '10/date4/late' }
)

$matrix = [ordered]@{
    R0 = @('0','1')
    R1 = @('0','1','2','H')
    R2 = @('1','2','H')
    R3 = @('1','2','H')
    R4 = @('1','2','H')
    R5 = @('1','2','H')
}

foreach ($repair in $matrix.Keys) {
    $cases = @()
    foreach ($state in $states) {
        foreach ($shape in $matrix[$repair]) {
            $code = "$repair-$($state.Letter)-$shape"
            $people = $peopleByShape[$shape]
            $opt = New-RepairOptions $repair $state.Row
            $cases += New-TrialCase $code 6 $state.EndDay $state.A $state.S $state.R $state.U $state.F $people $opt
        }
    }
    Add-TrialGroup $repair $cases
}

# R3 with the Trial 13 holiday calendar.
# April 13 is a holiday, April 14 is morning only,
# and April 16 through 17 are holidays.
# N repeats K10, K repeats K06 and F repeats K08.
# G stops inside the short working day at 18 of 36 working hours.
# R3H distinguishes these case IDs from the ordinary R3 group.

$special = New-TrialCalendar $true
$holiday = @()

$opt = New-RepairOptions 'R3' 'calendar/10/date1/EX-13/half'
$holiday += New-TrialCase 'R3H-N-1' 14 '14T12:00' 0 0 0 0 0 $one $opt

$opt = New-RepairOptions 'R3' 'calendar/11/EX-13/insideHalf'
$holiday += New-TrialCase 'R3H-G-1' 9 20 9 '14T10:00' 0 0 0 $one $opt

$opt = New-RepairOptions 'R3' 'calendar/11/EX-13/known'
$holiday += New-TrialCase 'R3H-K-1' 9 20 9 10 15 1 0 $one $opt

$opt = New-RepairOptions 'R3' 'calendar/10/date4/EX-12/complete'
$holiday += New-TrialCase 'R3H-F-1' 9 20 9 0 0 0 15 $one $opt

Add-TrialGroup 'R3-holiday' $holiday $special

# Check the inventory before starting Project.
# Nine files, nine cause cases, 144 matrix cases and four holiday cases.
# No COM or filesystem operations are needed for this check.

function Assert-Trial16Inventory {
    $expectedCounts = @{
        'cause-a' = 4
        'cause-b' = 5
        'R0' = 16
        'R1' = 32
        'R2' = 24
        'R3' = 24
        'R4' = 24
        'R5' = 24
        'R3-holiday' = 4
    }
    $seenGroups = @{}
    $seenCases = @{}
    foreach ($group in @($script:groups)) {
        $label = $group.Label
        if (-not $expectedCounts.ContainsKey($label)) { throw 'Unexpected group.' }
        if ($seenGroups.ContainsKey($label)) { throw 'Duplicate group.' }
        $seenGroups[$label] = $true
        if (@($group.Cases).Count -ne $expectedCounts[$label]) { throw 'Unexpected group size.' }
        foreach ($c in @($group.Cases)) {
            if ($seenCases.ContainsKey($c.Code)) { throw 'Duplicate case ID.' }
            $seenCases[$c.Code] = $true
            if ($c.Kind -ne 'variant' -or $c.Post) { throw 'Unexpected case mode.' }
        }
    }
    if ($seenGroups.Count -ne 9 -or $seenCases.Count -ne 157) {
        throw 'Incomplete trial inventory.'
    }
}

try {
    Assert-Trial16Inventory
    $exitCode = Invoke-TrialRun $OutputDir 16
    exit $exitCode
} catch {
    Write-Error 'Trial 16 could not initialize or finish. Check the case inventory and use an empty output directory.' -ErrorAction Continue
    exit 1
}
