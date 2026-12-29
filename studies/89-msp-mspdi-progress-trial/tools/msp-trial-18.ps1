#Requires -Version 5.1
# Trial 18. Isolate task costs, assignment costs and rate-derived costs.
# Design simulator. No MSP results are assumed.
# Requires the accompanying edits to msp-trial-13-common.ps1.
# No commands or MSP tests were run while preparing this script.
param([Parameter(Mandatory = $true)][string]$OutputDir)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'msp-trial-13-common.ps1')

# Extend the ordered writer and comparison fields only for Trial 18.
# AccrueAt precedes StandardRate in the MSPDI Resource sequence.
$script:sequence.Resource = @(
    'UID','ID','Name','Type','IsNull','MaxUnits','AccrueAt'
    'StandardRate','StandardRateFormat','OvertimeRate'
    'OvertimeRateFormat','CostPerUse','CalendarUID'
)

$script:taskFields += @('FixedCost','FixedCostAccrual')

$script:costFields18 = @(
    'Cost','ActualCost','RemainingCost'
    'OvertimeCost','ActualOvertimeCost','RemainingOvertimeCost'
    'FixedCost','FixedCostAccrual'
)

# C1 and C2 isolate assignment cost input.
# C2 and C4 isolate task cost input.
# C3 retains both cost inputs and explicitly sets FixedCost to zero.
# C5 tests explicit assignment overtime cost zeros against C1.
# C6 tests explicit resource rate format and accrual against C2.
#
# Common already writes StandardRateFormat 2 for post-beta resources.
# Common does not currently write AccrueAt or assignment overtime costs.
# Check the generated model before including the optional sets.

function New-Trial18Case($SetName, $SourceCode, $ActualStart,
    $ActualStop, $ActualFinish, $Units, $Hours, $Row, $Example) {

    $opt = @{
        Post = $true
        Kind = 'variant'
        CostSet = $SetName
        SourceCode = $SourceCode
        Row = "$SetName/$Row"
        Example = $Example
    }

    $person = New-TrialPerson $Units $Hours 5000
    $code = "$SetName-$SourceCode"

    return (New-TrialCase $code 6 7 $ActualStart $ActualStop `
        0 0 $ActualFinish @($person) $opt)
}

function New-Trial18Cases($SetName) {
    # Preserve the Trial 17 Part B facts, including the empty actual
    # entry in P05, zero Units in P07 and completed zero work in P08.
    #
    # Example literals independently specify Work, ActualWork,
    # RemainingWork, Cost and ActualCost before wire omissions.
    # Monetary literals are in hundredths of a currency unit.

    New-Trial18Case $SetName 'P01' 0 0 0 0.5 0 `
        '7/example/notStarted' @(8,0,8,4000000,0)

    New-Trial18Case $SetName 'P02' 6 6 0 0.5 3 `
        '7/example/inProgress' @(7,3,4,3500000,1500000)

    New-Trial18Case $SetName 'P03' 6 7 0 0.5 8 `
        '7/example/exhausted' @(12,8,4,6000000,4000000)

    New-Trial18Case $SetName 'P04' 6 0 7 0.5 10 `
        '7/example/complete' @(10,10,0,5000000,5000000)

    New-Trial18Case $SetName 'P05' 6 6 0 0.5 $null `
        '6/emptyActual' @(4,0,4,2000000,0)

    New-Trial18Case $SetName 'P07' 6 6 0 0 3 `
        '7/zeroUnitsActual' @(3,3,0,1500000,1500000)

    New-Trial18Case $SetName 'P08' 6 0 7 0.5 0 `
        '7/completeZeroWork' @(0,0,0,0,0)

    New-Trial18Case $SetName 'P09' 6 8 0 0.5 12 `
        '7/lateExhausted' @(16,12,4,8000000,6000000)
}

function Remove-Trial18Costs($Map) {
    foreach ($field in $script:costFields18) {
        [void]$Map.Remove($field)
    }
}

function Assert-Trial18CostShape($Map, $KeepCosts, $FixedZero, $OvertimeZero) {
    foreach ($field in @('Cost','ActualCost','RemainingCost')) {
        if ($Map.ContainsKey($field) -ne $KeepCosts) {
            throw 'Unexpected cost field presence.'
        }
    }

    if ($Map.ContainsKey('FixedCost') -ne $FixedZero) {
        throw 'Unexpected FixedCost presence.'
    }
    if ($FixedZero -and (Get-Comparable $Map.FixedCost) -cne '0') {
        throw 'FixedCost must be zero.'
    }

    foreach ($field in @('OvertimeCost','RemainingOvertimeCost')) {
        if ($OvertimeZero) {
            if (-not $Map.ContainsKey($field) -or
                (Get-Comparable $Map[$field]) -cne '0') {
                throw 'Missing assignment overtime cost zero.'
            }
        } elseif (-not $KeepCosts -and $Map.ContainsKey($field)) {
            throw 'Unexpected overtime cost field.'
        }
    }

    if (-not $KeepCosts) {
        foreach ($field in @('ActualOvertimeCost','FixedCostAccrual')) {
            if ($Map.ContainsKey($field)) {
                throw 'Unexpected additional monetary field.'
            }
        }
    }
}

function Set-Trial18Project($Group, $ProjectMap) {
    # Called after New-TrialModel and before ordered serialization.
    # Keep the calculated model as the comparison target even where
    # a cost is deliberately omitted from the XML.
    # Wire18 supplies the actual sent values to the live COM checks.

    $setName = $Group.Label
    if ($setName -notin @('C1','C2','C3','C4','C5','C6')) {
        throw 'Unknown Trial 18 cost set.'
    }

    if ($Group.Cases.Count -ne 8 -or
        $ProjectMap.Tasks.Task.Count -ne 8 -or
        $ProjectMap.Assignments.Assignment.Count -ne 8 -or
        $ProjectMap.Resources.Resource.Count -ne 8) {
        throw 'Unexpected Trial 18 project size.'
    }

    $keepTaskCosts = $setName -in @('C3','C4')
    $keepAssignmentCosts = $setName -in @('C1','C3','C5')
    $fixedZero = $setName -eq 'C3'
    $overtimeZero = $setName -eq 'C5'

    Write-TrialLog "$setName taskCosts=$keepTaskCosts assignmentCosts=$keepAssignmentCosts fixedZero=$fixedZero overtimeZero=$overtimeZero"

    for ($i = 0; $i -lt $Group.Cases.Count; $i++) {
        $c = $Group.Cases[$i]

        if ($c.Options.CostSet -ne $setName -or
            $c.Kind -ne 'variant' -or -not $c.Post -or
            $c.Assign.Count -ne 1 -or $c.Resources.Count -ne 1) {
            throw 'Mixed or invalid Trial 18 cases.'
        }

        $t = $c.Task
        $a = $c.Assign[0]
        $r = $c.Resources[0]

        if ($t.UID -ne ($i + 1) -or
            $a.TaskUID -ne $t.UID -or
            $a.ResourceUID -ne $r.UID -or
            $ProjectMap.Tasks.Task[$i].UID -ne $t.UID -or
            $ProjectMap.Assignments.Assignment[$i].UID -ne $a.UID -or
            $ProjectMap.Resources.Resource[$i].UID -ne $r.UID) {
            throw 'Unexpected task, assignment or resource order.'
        }

        # The common model has already scaled monetary amounts by 100.
        # Each selected task has exactly one assignment.
        foreach ($field in $script:moneyFields) {
            if (-not $t.ContainsKey($field) -or
                -not $a.ContainsKey($field) -or
                (Get-Comparable $t[$field]) -cne
                (Get-Comparable $a[$field])) {
                throw 'Unmodified task and assignment amounts differ.'
            }
        }

        if ((Get-Comparable $r.StandardRate) -cne '5000') {
            throw 'Unexpected resource StandardRate.'
        }

        # Trial 17 S1 form. Preserve Stop, ResumeValid, original state
        # expectations and the common zero-actual assignment rule.
        $t.RemainingDuration = Format-Minutes $c.Left

        if ($c.Expected.readState -eq 'inProgress') {
            [void]$t.Remove('Resume')
            [void]$a.Remove('Resume')
        }

        if ($fixedZero) {
            $t.FixedCost = 0
        }

        if ($overtimeZero) {
            $a.RemainingOvertimeCost = 0
            $a.OvertimeCost = 0
        }

        if ($setName -eq 'C6') {
            $r.StandardRateFormat = 2
            $r.AccrueAt = 3
        }

        # Separate wire maps prevent deliberate omissions from erasing
        # the expected cost values used by Compare-TrialCase.
        $wireTask = $t.Clone()
        $wireAssignment = $a.Clone()

        if (-not $keepTaskCosts) {
            Remove-Trial18Costs $wireTask
        }

        if (-not $keepAssignmentCosts) {
            Remove-Trial18Costs $wireAssignment
        }

        Assert-Trial18CostShape $wireTask $keepTaskCosts $fixedZero $false
        Assert-Trial18CostShape $wireAssignment $keepAssignmentCosts `
            $false $overtimeZero

        foreach ($field in @('Work','ActualWork','RemainingWork')) {
            if (-not $wireTask.ContainsKey($field) -or
                -not $wireAssignment.ContainsKey($field) -or
                $wireTask[$field] -cne $t[$field] -or
                $wireAssignment[$field] -cne $a[$field]) {
                throw 'Work changed during cost selection.'
            }
        }

        if (-not $wireAssignment.ContainsKey('Units') -or
            $wireAssignment.Units -cne $a.Units) {
            throw 'Assignment Units changed during cost selection.'
        }

        if ($c.Expected.readState -eq 'inProgress') {
            if ($wireTask.ContainsKey('Resume') -or
                $wireAssignment.ContainsKey('Resume') -or
                -not $wireTask.ContainsKey('Stop')) {
                throw 'Unexpected S1 progress shape.'
            }
        }

        if ($setName -eq 'C6') {
            if ((Get-Comparable $r.StandardRateFormat) -cne '2' -or
                (Get-Comparable $r.AccrueAt) -cne '3') {
                throw 'Unexpected C6 resource settings.'
            }
        }

        $c.Wire18 = @{
            Task = $wireTask
        }
        $c.Wire18["Assignment[$($a.ResourceUID)]"] = $wireAssignment
        $c.Wire18["Resource[$($r.UID)]"] = $r

        $ProjectMap.Tasks.Task[$i] = $wireTask
        $ProjectMap.Assignments.Assignment[$i] = $wireAssignment
    }
}

function Assert-Trial18Inventory($SetNames) {
    $sourceCodes = @('P01','P02','P03','P04','P05','P07','P08','P09')
    $seenGroups = @{}
    $seenCases = @{}

    foreach ($group in @($script:groups)) {
        $label = $group.Label

        if ($label -notin $SetNames -or $seenGroups.ContainsKey($label)) {
            throw 'Unexpected or duplicate cost set.'
        }
        $seenGroups[$label] = $true

        if ($group.Native -or $group.Cases.Count -ne 8 -or
            $group.Calendar.Exceptions.Count -ne 0) {
            throw 'Unexpected Trial 18 group shape.'
        }

        for ($i = 0; $i -lt $sourceCodes.Count; $i++) {
            $c = $group.Cases[$i]
            $sourceCode = $sourceCodes[$i]
            $expectedCode = "$label-$sourceCode"

            if ($c.Code -cne $expectedCode -or
                $seenCases.ContainsKey($c.Code) -or
                $c.Options.SourceCode -cne $sourceCode -or
                $c.Options.CostSet -cne $label -or
                $c.Kind -ne 'variant' -or -not $c.Post -or
                $c.Variant -ne 0 -or $c.People.Count -ne 1 -or
                $c.People[0].Rate -ne 5000 -or
                $c.Suspended -or $null -ne $c.PlannedResume -or
                $c.Options.ContainsKey('Contract')) {
                throw 'Unexpected Trial 18 case facts.'
            }

            $seenCases[$c.Code] = $true
        }
    }

    if ($seenGroups.Count -ne $SetNames.Count -or
        $seenCases.Count -ne (8 * $SetNames.Count)) {
        throw 'Incomplete Trial 18 inventory.'
    }
}

try {
    # Probe the common model without creating a file or starting MSP.
    # The P01 example also verifies that the x100 edit is active.
    $script:trialNumber = 18
    $firstCases = @(New-Trial18Cases 'C1')
    $calendar = New-TrialCalendar
    $counter = @{ Resource = 0; Assignment = 0 }

    New-TrialModel $firstCases[0] $calendar 1 $counter

    $probeAssignment = $firstCases[0].Assign[0]
    $probeResource = $firstCases[0].Resources[0]

    $needC5 = -not (
        $probeAssignment.ContainsKey('RemainingOvertimeCost') -and
        $probeAssignment.ContainsKey('OvertimeCost')
    )

    $needC6 = -not (
        $probeResource.ContainsKey('StandardRateFormat') -and
        (Get-Comparable $probeResource.StandardRateFormat) -ceq '2' -and
        $probeResource.ContainsKey('AccrueAt') -and
        (Get-Comparable $probeResource.AccrueAt) -ceq '3'
    )

    $sets = @('C1','C2','C3','C4')
    if ($needC5) { $sets += 'C5' }
    if ($needC6) { $sets += 'C6' }

    foreach ($setName in $sets) {
        # Rebuild independent cases for every project, including C1.
        $cases = @(New-Trial18Cases $setName)
        Add-TrialGroup $setName $cases
    }

    Assert-Trial18Inventory $sets

    $exitCode = Invoke-TrialRun $OutputDir 18
    exit $exitCode
} catch {
    Write-Error 'Trial 18 could not initialize or finish. Check the common edits, case inventory and empty output directory.' -ErrorAction Continue
    exit 1
}
