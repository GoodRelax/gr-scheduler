#Requires -Version 5.1
# Trial 14. Chapter 6-8 work, cost, rates and premium assignees.
# No XML template, overtime field, timephased data or interim plan is used.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

function New-PostCase($Code, $PlanStart, $PlanFinish, $ActualStart, $ActualStop, $PlannedResume, $Suspended, $ActualFinish, $People, $Options = @{}) {
    $Options.Post = $true
    if (-not $Options.ContainsKey('Row')) { $Options.Row = '6/7' }
    return (New-TrialCase $Code $PlanStart $PlanFinish $ActualStart $ActualStop $PlannedResume $Suspended $ActualFinish $People $Options)
}

# People carry Units, actual hours, hourly rate and a synthetic label.
# Null actual hours represent an empty entry. Explicit zero stays distinct
# in the case facts, although both have ActualWork of zero in the XML.
# Example literals are Work, ActualWork, RemainingWork, Cost, ActualCost.
$p0 = New-TrialPerson 0.5 0
$p3 = New-TrialPerson 0.5 3
$p8 = New-TrialPerson 0.5 8
$p10 = New-TrialPerson 0.5 10
$empty = New-TrialPerson 0.5 $null
$second = New-TrialPerson 1 6 3000 'Machine'
$zeroSecond = New-TrialPerson 0.5 0 3000 'Machine'
$added = New-TrialPerson 0.25 $null 4200 'Added'

$work = @(
    (New-PostCase 'P01' 6 7 0 0 0 0 0 @($p0) @{ Row = '7/example/notStarted'; Example = @(8,0,8,40000,0) })
    (New-PostCase 'P02' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/example/inProgress'; Example = @(7,3,4,35000,15000) })
    (New-PostCase 'P03' 6 7 6 7 0 0 0 @($p8) @{ Row = '7/example/exhausted'; Example = @(12,8,4,60000,40000) })
    (New-PostCase 'P04' 6 7 6 0 0 0 7 @($p10) @{ Row = '7/example/complete'; Example = @(10,10,0,50000,50000) })
    (New-PostCase 'P05' 6 7 6 6 0 0 0 @($empty) @{ Row = '6/emptyActual' })
    (New-PostCase 'P06' 6 7 0 0 0 0 0 @((New-TrialPerson 0 0)) @{ Row = '7/zeroUnits' })
    (New-PostCase 'P07' 6 7 6 6 0 0 0 @((New-TrialPerson 0 3)) @{ Row = '7/zeroUnitsActual' })
    (New-PostCase 'P08' 6 7 6 0 0 0 7 @($p0) @{ Row = '7/completeZeroWork' })
    (New-PostCase 'P09' 6 7 6 8 0 0 0 @((New-TrialPerson 0.5 12)) @{ Row = '7/lateExhausted' })
    (New-PostCase 'P10' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/differentActuals' })
    (New-PostCase 'P11' 6 7 6 6 0 0 0 @($p3,$zeroSecond) @{ Row = '7/zeroSecond/README5b' })
    (New-PostCase 'P12' 6 7 6 6 0 0 0 @($p3,$second,$added) @{ Row = '7/addedAfterStart' })
    (New-PostCase 'P13' 6 7 6 0 0 0 7 @($p10,$zeroSecond) @{ Row = '7/completeMixed' })
    (New-PostCase 'P14' 6 7 6 6 0 0 0 @((New-TrialPerson 1.25 9)) @{ Row = '7/unitsOverOne' })
    (New-PostCase 'P15' 6 7 6 6 0 0 0 @((New-TrialPerson 0.5 3 0)) @{ Row = '7/zeroRate' })
    (New-PostCase 'P16' 6 9 6 6 8 1 0 @($p3) @{ Row = '7/11/suspendedKnown' })
    (New-PostCase 'P17' 6 7 6 6 0 1 0 @($p3) @{ Row = '7/11/suspendedUnknown' })
    (New-PostCase 'P18' 6 7 6 6 0 0 0 @((New-TrialPerson 0.375 2.25)) @{ Row = '7/fractional' })
)
Add-TrialGroup 'work' $work

$types = @(
    (New-PostCase 'T01' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type0'; Type = 0 })
    (New-PostCase 'T02' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type1'; Type = 1 })
    (New-PostCase 'T03' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/type2'; Type = 2 })
    (New-PostCase 'T04' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type0/multiple'; Type = 0 })
    (New-PostCase 'T05' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type1/multiple'; Type = 1 })
    (New-PostCase 'T06' 6 7 6 6 0 0 0 @($p3,$second) @{ Row = '7/type2/multiple'; Type = 2 })
    (New-PostCase 'T07' 6 7 6 6 0 0 0 @($p3) @{ Row = '7/contract/EX-8'; Contract = 1234500 })
    (New-PostCase 'T08' 6 7 0 0 0 0 0 @($p0) @{ Row = '7/contractAbsent' })
    (New-PostCase 'T09' 6 7 6 0 0 0 7 @($p10) @{ Row = '7/contractZero'; Contract = 0 })
    (New-PostCase 'T10' 6 7 6 7 0 0 0 @($p8) @{ Row = '7/type2/exhausted'; Type = 2 })
)
Add-TrialGroup 'types-cost1' $types

$premium = New-TrialPerson 0.5 10 6750 'Tanaka (holiday)'
$premiumOnly = New-TrialPerson 0 10 6750 'Tanaka (holiday)'
$regular = New-TrialPerson 1 8 5000 'Tanaka'
$night = New-TrialPerson 0.25 4 6250 'Tanaka (night)'
$premiumEmpty = New-TrialPerson 0.5 $null 6750 'Tanaka (holiday)'
$special = New-TrialCalendar $true

$holiday = @(
    (New-PostCase 'H01' 9 10 9 0 0 0 10 @($premium) @{ Row = '8/holidayRate' })
    (New-PostCase 'H02' 9 15 13 0 0 0 13 @($premium) @{ Row = '8/actualOnHoliday' })
    (New-PostCase 'H03' 9 15 9 0 0 0 15 @($regular,$premium) @{ Row = '8/separatePremium' })
    (New-PostCase 'H04' 9 15 9 10 0 0 0 @($premiumOnly) @{ Row = '8/premiumZeroUnits' })
    (New-PostCase 'H05' 9 15 9 13 0 0 0 @($premium) @{ Row = '8/stopOnHoliday' })
    (New-PostCase 'H06' 9 '14T12:00' 9 10 0 0 0 @($premium) @{ Row = '7/8/halfRemaining' })
    (New-PostCase 'H07' 9 10 9 10 0 0 0 @($premium) @{ Row = '7/8/exhaustedHalfNext' })
    (New-PostCase 'H08' 9 15 9 0 0 0 15 @($regular,$night) @{ Row = '8/nightRate' })
    (New-PostCase 'H09' 9 15 9 10 0 0 0 @($premiumEmpty) @{ Row = '6/8/emptyActual' })
    (New-PostCase 'H10' 8 9 0 0 0 0 0 @((New-TrialPerson 0.5 0 6750 'Tanaka (holiday)')) @{ Row = '7/8/premiumControl' })
)
Add-TrialGroup 'premium' $holiday $special

try {
    $exitCode = Invoke-TrialRun $OutputDir 14
    exit $exitCode
} catch {
    Write-Error 'Trial 14 could not initialize or finish. Use an empty output directory.' -ErrorAction Continue
    exit 1
}
