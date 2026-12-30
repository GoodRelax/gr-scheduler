#Requires -Version 5.1
# Trial 13. Beta XML from scratch, variants, calendars and safe odd files.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

# Date facts use April 2026 day numbers, or explicit local timestamps.
# Start-side default 08:00, finish-side default 17:00, zero means absent.
# New-TrialCase arguments following the code:
# planned start, planned finish, actual start, actual stop,
# planned resume, suspended, actual finish, people, options.

$one = @((New-TrialPerson))
$two = @((New-TrialPerson), (New-TrialPerson 1 $null 5000 'Machine'))
$half = @((New-TrialPerson 0.5))
$profiles = @(
    @{ People = @() }
    @{ People = $one }
    @{ People = $two }
    @{ People = $half }
)
$states = @(
    @{ Letter = 'N'; A = 0; S = 0; R = 0; U = 0; F = 0; Row = '5/10/notStarted/EX-14' }
    @{ Letter = 'G'; A = 6; S = 10; R = 0; U = 0; F = 0; Row = '5/10/11/inProgress' }
    @{ Letter = 'K'; A = 6; S = 10; R = 15; U = 1; F = 0; Row = '10/11/suspendedKnown' }
    @{ Letter = 'U'; A = 6; S = 10; R = 0; U = 1; F = 0; Row = '10/11/suspendedUnknown' }
    @{ Letter = 'F'; A = 6; S = 0; R = 0; U = 0; F = 17; Row = '5/10/12/complete' }
)
$beta = @()
$serial = 0
foreach ($state in $states) {
    foreach ($profileData in $profiles) {
        $serial++
        $code = 'B' + $serial.ToString('00', $script:inv)
        $beta += New-TrialCase $code 6 17 $state.A $state.S $state.R $state.U $state.F $profileData.People @{ Row = $state.Row }
    }
}
Add-TrialGroup 'beta' $beta

# Exactly three alternatives. These are never called the beta wire format.
$variants = @()
foreach ($number in 1..3) {
    foreach ($state in $states) {
        $code = "V$number$($state.Letter)"
        $opt = @{ Row = "V$number/$($state.Row)"; Kind = 'variant'; Variant = $number }
        $variants += New-TrialCase $code 6 17 $state.A $state.S $state.R $state.U $state.F $one $opt
    }
}
Add-TrialGroup 'variants' $variants

$dates = @(
    (New-TrialCase 'D01' 8 17 0 0 0 0 0 @() @{ Row = '10/date1/EX-11' })
    (New-TrialCase 'D02' 6 17 8 10 0 0 0 @() @{ Row = '10/date2/lateStart' })
    (New-TrialCase 'D03' 8 17 6 10 0 0 0 @() @{ Row = '10/date2/earlyStart' })
    (New-TrialCase 'D04' 6 17 6 17 0 0 0 @() @{ Row = '10/date3/equal' })
    (New-TrialCase 'D05' 6 17 6 21 0 0 0 @() @{ Row = '10/date3/12/example' })
    (New-TrialCase 'D06' 6 17 6 0 0 0 13 @() @{ Row = '10/date4/early' })
    (New-TrialCase 'D07' 6 17 8 0 0 0 17 @() @{ Row = '10/date4/onTime' })
    (New-TrialCase 'D08' 6 17 6 0 0 0 27 @() @{ Row = '10/date4/late' })
    (New-TrialCase 'D09' 6 7 6 '6T08:00' 0 0 0 @() @{ Row = '11/12/zeroActual' })
    (New-TrialCase 'D10' 6 7 6 '6T08:01' 0 0 0 @() @{ Row = '12/firstMinute' })
    (New-TrialCase 'D11' 6 7 6 '7T16:56' 0 0 0 @() @{ Row = '12/cap99' })
    (New-TrialCase 'D12' 6 7 6 '6T12:00' 0 0 0 @() @{ Row = '11/EX-12/lunch' })
    (New-TrialCase 'D13' 6 17 6 21 22 1 0 @() @{ Row = '10/date3/11/known' })
    (New-TrialCase 'D14' 6 17 6 21 0 1 0 @() @{ Row = '10/date3/11/unknown' })
    (New-TrialCase 'D15' 6 '6T08:30' 6 '6T08:30' 0 0 0 @() @{ Row = '10/date3/shortPlan' })
)
Add-TrialGroup 'dates' $dates

$special = New-TrialCalendar $true
$calendarCases = @(
    (New-TrialCase 'K01' 9 17 9 '14T12:00' 0 0 0 @() @{ Row = '10/EX-12/actual' })
    (New-TrialCase 'K02' 9 17 9 10 0 0 0 @() @{ Row = '10/EX-12/remaining' })
    (New-TrialCase 'K03' 9 10 9 10 0 0 0 @() @{ Row = '10/date3/EX-13/halfNext' })
    (New-TrialCase 'K04' 9 '14T12:00' 9 '14T12:00' 0 0 0 @() @{ Row = '10/date3/EX-13/afterHalf' })
    (New-TrialCase 'K05' 9 15 9 '14T10:00' 0 0 0 @() @{ Row = '11/EX-13/insideHalf' })
    (New-TrialCase 'K06' 9 20 9 10 15 1 0 @() @{ Row = '11/EX-13/known' })
    (New-TrialCase 'K07' 9 20 9 10 0 1 0 @() @{ Row = '11/EX-13/unknown' })
    (New-TrialCase 'K08' 9 20 9 0 0 0 15 @() @{ Row = '10/date4/EX-12' })
    (New-TrialCase 'K09' 9 15 9 15 0 0 0 @() @{ Row = '10/date3/EX-13/multipleDays' })
    (New-TrialCase 'K10' 14 '14T12:00' 0 0 0 0 0 @() @{ Row = '10/date1/EX-13/half' })
)
Add-TrialGroup 'calendar' $calendarCases $special

# LinkLag is in tenths of a minute. No manually computed task durations.
$structure = @(
    (New-TrialCase 'L01' 6 '10T08:00' 0 0 0 0 0 @() @{ Row = '10/EX-2/summary'; Summary = 1; Outline = '1'; Base = @(6,10) })
    (New-TrialCase 'L02' 6 '6T08:00' 0 0 0 0 0 @() @{ Row = '5/10/milestone'; Milestone = 1; Level = 2; Outline = '1.1'; Base = @(6,'6T08:00') })
    (New-TrialCase 'L03' 10 '10T08:00' 10 0 0 0 '10T08:00' @() @{ Row = '10/12/milestone'; Milestone = 1; Level = 2; Outline = '1.2'; Base = @(9,'9T08:00') })
    (New-TrialCase 'L04' 6 10 6 0 0 0 14 @() @{ Row = '10/date4/predecessor'; Outline = '2'; Base = @(6,10) })
    (New-TrialCase 'L05' 13 17 0 0 0 0 0 @() @{ Row = '10/date1/EX-11/FS'; Outline = '3'; Link = @(4,1,0); Base = @(13,17) })
    (New-TrialCase 'L06' 7 15 0 0 0 0 0 @() @{ Row = 'EX-11/SS/lag'; Outline = '4'; Link = @(4,3,4800) })
    (New-TrialCase 'L07' 8 14 0 0 0 0 0 @() @{ Row = 'EX-11/FF'; Outline = '5'; Link = @(4,0,0) })
    (New-TrialCase 'L08' 6 7 0 0 0 0 0 @() @{ Row = 'EX-11/SF'; Outline = '6'; Link = @(4,2,0) })
    (New-TrialCase 'L09' '14T13:00' 17 0 0 0 0 0 @() @{ Row = 'EX-11/FS/lead'; Outline = '7'; Link = @(4,1,-2400) })
    (New-TrialCase 'L10' 15 20 0 0 0 0 0 @() @{ Row = '10/EX-11/deadline'; Outline = '8'; Deadline = 17 })
    (New-TrialCase 'L11' 8 20 9 14 0 0 0 @() @{ Row = '10/Baseline0/11'; Outline = '9'; Base = @(6,17) })
    (New-TrialCase 'L12' 6 20 8 10 15 1 0 $two @{ Row = '10/Baseline0/11/known'; Outline = '10'; Base = @(6,15) })
)
Add-TrialGroup 'structure' $structure

function New-OddCase($Code, $Row) {
    return (New-TrialCase $Code 6 17 0 0 0 0 0 @() @{ Kind = 'info'; Odd = $true; Row = $Row })
}

function Set-OddInput($Case) {
    # Intentional odd values are isolated from the spec case generator.
    # All files are well-formed XML. No cycles or stress inputs are made.
    $t = $Case.Task
    $a = Format-DateValue (Convert-TrialDate 6)
    $b = Format-DateValue (Convert-TrialDate 10 $true)
    $f = Format-DateValue (Convert-TrialDate 17 $true)
    $next = Format-DateValue (Get-WorkingTime (New-TrialCalendar) (Convert-TrialDate 10 $true) $null 'next')
    switch ($Case.Code) {
        'O01' { $t.ActualStart = $a; $t.Remove('PercentComplete') }
        'O02' { $t.ActualFinish = $f }
        'O03' { $t.PercentComplete = 37 }
        'O04' { $t.ActualStart = $a; $t.PercentComplete = 100 }
        'O05' { $t.PercentComplete = 100 }
        'O06' { $t.ActualStart = $a; $t.ActualFinish = $f; $t.PercentComplete = 0 }
        'O07' { $t.ActualStart = $a; $t.Stop = $b; $t.ActualFinish = $f; $t.PercentComplete = 100 }
        'O08' {
            $t.Start = '2035-04-02T08:00:00'
            $t.Finish = '2035-04-13T17:00:00'
            $t.ConstraintDate = $t.Start
            $t.ActualStart = $t.Start
            $t.Stop = '2035-04-06T17:00:00'
            $t.Resume = '2035-04-09T08:00:00'
            $t.ResumeValid = 0
            $t.PercentComplete = 50
            $Case.StartValue = Convert-TrialDate $t.Start
            $Case.FinishValue = Convert-TrialDate $t.Finish
        }
        'O09' { $t.PredecessorLink = @{ PredecessorUID = 987654; Type = 1; LinkLag = 0; LagFormat = 7 } }
        'O10' { $t.ActualStart = $a; $t.Stop = $b; $t.Resume = $next; $t.ResumeValid = 1; $t.PercentComplete = 50 }
        'O11' { $t.ActualStart = $a; $t.Stop = $b; $t.Resume = $a; $t.ResumeValid = 1; $t.PercentComplete = 50 }
        'O12' { $t.ActualStart = $a; $t.Stop = $b; $t.Resume = Format-DateValue (Convert-TrialDate 15); $t.ResumeValid = 0; $t.PercentComplete = 50 }
        'O13' { $t.ActualStart = $a; $t.Stop = $b; $t.ResumeValid = 1; $t.PercentComplete = 50 }
        'O14' { $t.ActualStart = $a; $t.ResumeValid = 0; $t.PercentComplete = 25 }
        'O15' { $t.ActualStart = $a; $t.PercentComplete = -1 }
        'O16' { $t.ActualStart = $a; $t.PercentComplete = 101 }
        'O17' { $t.ActualStart = $a; $t.PercentComplete = 'unknown' }
        'O18' { $t.Remove('Start'); $t.Remove('ConstraintDate'); $t.Remove('ConstraintType') }
        'O19' { $t.Remove('Finish') }
        'O20' { $t.Start = 'not-a-date'; $t.Remove('ConstraintType'); $t.Remove('ConstraintDate') }
        'O21' { $t.Start = '0000-01-01T08:00:00'; $t.Remove('ConstraintType'); $t.Remove('ConstraintDate') }
        'O22' { $t.Start = $f; $t.Finish = $a; $t.ConstraintDate = $f }
        'O23' { $t.ActualStart = $f; $t.ActualFinish = $b; $t.PercentComplete = 100 }
        'O24' { $t.ActualFinish = '2026-04-03T17:00:00' }
        'O25' { $t.Finish = $a; $t.Duration = Format-Minutes 0; $t.Milestone = 1; $t.ActualStart = $a }
        'O26' {
            $other = $t.Clone()
            $other.ID = 2; $other.Name = 'O26-child'; $other.OutlineNumber = '2'; $other.WBS = '2'
            $Case.Options.ExtraTask = $other
        }
        'O27' { $t.OutlineLevel = 2; $t.OutlineNumber = '1.1'; $t.WBS = '1.1' }
        'O28' {
            $other = $t.Clone()
            $other.ID = 2; $other.UID = 2; $other.Name = 'O28-child'
            $other.OutlineLevel = 2; $other.OutlineNumber = '1.1'; $other.WBS = '1.1'
            $t.Summary = 1
            $t.Remove('Start'); $t.Remove('ConstraintType'); $t.Remove('ConstraintDate')
            $Case.Options.ExtraTask = $other
        }
        'O29' { $t.ActualStart = 'bad-actual-date' }
        'O30' { $t.ActualStart = $b; $t.Stop = $a; $t.ResumeValid = 0 }
        'O31' {
            $zero = @{ Number = 0; Start = $a; Finish = $b }
            $other = @{ Number = 1; Start = $next; Finish = $f }
            $t.Baseline = @($zero,$other)
        }
        'O32' { $t.Baseline = @{ Number = 1; Start = $next; Finish = $f } }
        default { throw 'Unknown odd case.' }
    }
}

$oddNormal = @(
    (New-OddCase 'O01' '5/actualStartOnly')
    (New-OddCase 'O02' '5/actualFinishOnly')
    (New-OddCase 'O03' '5/percentOnly')
    (New-OddCase 'O04' '5/100WithoutFinish')
    (New-OddCase 'O05' '5/100WithoutDates')
    (New-OddCase 'O06' '5/conflictingPercent')
    (New-OddCase 'O07' '5/stopAndFinish')
    (New-OddCase 'O08' '5/future')
    (New-OddCase 'O10' '5/README6/immediateValid')
    (New-OddCase 'O11' '5/README6/earlyResume')
    (New-OddCase 'O12' '5/README6/lateInvalid')
    (New-OddCase 'O13' '5/README6/noResumeValid')
    (New-OddCase 'O14' '5/README6/noStopOrResume')
    (New-OddCase 'O31' '10/Baseline0And1')
    (New-OddCase 'O32' '10/Baseline1Only')
)
Add-TrialGroup 'odd-readable' $oddNormal

# Invalid lexical values and potentially refused structures have one file each.
$oddIsolated = @{
    O09 = '5/missingPredecessor'
    O15 = '5/negativePercent'
    O16 = '5/percentOver100'
    O17 = '5/unreadablePercent'
    O18 = '5/missingStart'
    O19 = '5/missingFinish'
    O20 = '5/unreadableDate'
    O21 = '5/dateOutOfRange'
    O22 = '5/reversedPlan'
    O23 = '5/reversedActual'
    O24 = '5/reversedAfterFallback'
    O25 = '5/inProgressMilestone'
    O26 = '5/duplicateUID'
    O27 = '5/missingParent'
    O28 = '5/removedParent'
    O29 = '5/unreadableActual'
    O30 = '5/reversedStop'
}
foreach ($code in @($oddIsolated.Keys | Sort-Object)) {
    $case = New-OddCase $code $oddIsolated[$code]
    Add-TrialGroup ('odd-' + $code.ToLowerInvariant()) @($case)
}

try {
    $exitCode = Invoke-TrialRun $OutputDir 13
    exit $exitCode
} catch {
    Write-Error 'Trial 13 could not initialize or finish. Use an empty output directory.' -ErrorAction Continue
    exit 1
}
