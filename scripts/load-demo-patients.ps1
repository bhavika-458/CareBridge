<#
.SYNOPSIS
    Loads demo patients into CareBridge through the API gateway.

.DESCRIPTION
    Logs in, fetches the existing patient list, then:
      Pass 1 — POSTs patients whose patientId is not already present.
      Pass 2 — PUTs the caregiver assignment on every demo patient
               (covers patients that already existed before this script ran).

    Running this script any number of times always leaves exactly the same
    set of patients with no duplicates, all assigned to the demo caregiver.

.PARAMETER Email
    Guardian login email.  Defaults to test@example.com

.PARAMETER Password
    Guardian login password.  Defaults to Test@1234

.PARAMETER CaregiverEmail
    Email to assign as caregiver for every demo patient.
    Defaults to caregiver@example.com

.EXAMPLE
    .\load-demo-patients.ps1
    .\load-demo-patients.ps1 -Email guardian@example.com -Password Pass1! -CaregiverEmail alice@example.com
#>

param(
    [string]$Email          = 'test@example.com',
    [string]$Password       = 'Test@1234',
    [string]$CaregiverEmail = 'caregiver@example.com'
)

$ErrorActionPreference = 'Stop'
$BaseUrl               = 'http://localhost:8080'

# ── 1. Login ──────────────────────────────────────────────────────────────────

Write-Host "Logging in as $Email ..."

$loginBody = @{ email = $Email; password = $Password } | ConvertTo-Json

try {
    $loginResponse = Invoke-RestMethod `
        -Uri         "$BaseUrl/auth/login" `
        -Method      Post `
        -ContentType 'application/json' `
        -Body        $loginBody
} catch {
    Write-Error "Login failed: $_"
    exit 1
}

$token = $loginResponse.token
if (-not $token) {
    Write-Error 'Login succeeded but no token was returned.'
    exit 1
}

Write-Host 'Login OK.'

$headers = @{ Authorization = "Bearer $token" }

# ── 2. Fetch existing patients ────────────────────────────────────────────────

Write-Host 'Fetching existing patients ...'

try {
    $existing = Invoke-RestMethod `
        -Uri     "$BaseUrl/patients" `
        -Method  Get `
        -Headers $headers
} catch {
    Write-Error "Could not fetch patients: $_"
    exit 1
}

$existingIds = @{}
foreach ($p in $existing) {
    $existingIds[$p.patientId] = $true
}

Write-Host "Found $($existing.Count) existing patient(s)."

# ── 3. Demo patient definitions ───────────────────────────────────────────────
#
# Mix:  hasActiveConcern true / false
#       facilityRegistered true (doctorName set) / false (no doctor)
#       Different conditions
#       All assigned to $CaregiverEmail

$demoPatients = @(
    @{
        patientId              = 'SC1026'
        name                   = 'Margaret Patel'
        room                   = '12A'
        condition              = "Alzheimer's disease"
        mood                   = 'Calm'
        facilityRegistered     = $true
        doctorName             = 'Dr. Anjali Mehta'
        hasActiveConcern       = $false
        assignedCaregiverEmail = $CaregiverEmail
    },
    @{
        patientId              = 'SC1027'
        name                   = 'Robert Okonkwo'
        room                   = '7B'
        condition              = 'Dementia'
        mood                   = 'Confused'
        facilityRegistered     = $true
        doctorName             = 'Dr. Samuel Osei'
        hasActiveConcern       = $true
        assignedCaregiverEmail = $CaregiverEmail
    },
    @{
        patientId              = 'SC1028'
        name                   = 'Dorothy Walsh'
        room                   = '3C'
        condition              = 'Depression'
        mood                   = 'Low'
        facilityRegistered     = $false
        doctorName             = ''
        hasActiveConcern       = $false
        assignedCaregiverEmail = $CaregiverEmail
    },
    @{
        patientId              = 'SC1029'
        name                   = 'George Fernandez'
        room                   = '15D'
        condition              = 'General elderly care'
        mood                   = 'Happy'
        facilityRegistered     = $true
        doctorName             = 'Dr. Priya Nair'
        hasActiveConcern       = $false
        assignedCaregiverEmail = $CaregiverEmail
    },
    @{
        patientId              = 'SC1030'
        name                   = 'Edna Kowalski'
        room                   = '9A'
        condition              = "Parkinson's disease"
        mood                   = 'Anxious'
        facilityRegistered     = $true
        doctorName             = 'Dr. James Obi'
        hasActiveConcern       = $true
        assignedCaregiverEmail = $CaregiverEmail
    },
    @{
        patientId              = 'SC1031'
        name                   = 'Arthur Nkemdirim'
        room                   = '6B'
        condition              = "Alzheimer's disease"
        mood                   = 'Agitated'
        facilityRegistered     = $false
        doctorName             = ''
        hasActiveConcern       = $true
        assignedCaregiverEmail = $CaregiverEmail
    }
)

# ── 4. Pass 1: POST new patients ──────────────────────────────────────────────

$added   = 0
$skipped = 0

foreach ($patient in $demoPatients) {

    if ($existingIds.ContainsKey($patient.patientId)) {
        Write-Host "  SKIP  $($patient.patientId) — $($patient.name) (already exists)"
        $skipped++
        continue
    }

    $body = $patient | ConvertTo-Json

    try {
        $null = Invoke-RestMethod `
            -Uri         "$BaseUrl/patients" `
            -Method      Post `
            -ContentType 'application/json' `
            -Headers     $headers `
            -Body        $body

        Write-Host "  ADDED $($patient.patientId) — $($patient.name)"
        $added++

    } catch {
        Write-Warning "  FAIL  $($patient.patientId) — $($patient.name): $_"
    }
}

# ── 5. Pass 2: PUT caregiver assignment on every demo patient ─────────────────
#
# This fixes patients that existed before the assignedCaregiverEmail column
# was added, and is harmless if the assignment is already correct.

Write-Host ''
Write-Host "Assigning caregiver ($CaregiverEmail) to all demo patients ..."

$assignBody = @{ email = $CaregiverEmail } | ConvertTo-Json

foreach ($patient in $demoPatients) {

    try {
        $null = Invoke-RestMethod `
            -Uri         "$BaseUrl/patients/$($patient.patientId)/caregiver" `
            -Method      Put `
            -ContentType 'application/json' `
            -Headers     $headers `
            -Body        $assignBody

        Write-Host "  ASSIGNED $($patient.patientId) → $CaregiverEmail"

    } catch {
        Write-Warning "  ASSIGN FAIL $($patient.patientId): $_"
    }
}

# ── 6. Summary ────────────────────────────────────────────────────────────────

Write-Host ''
Write-Host "Done.  Added: $added   Skipped (already existed): $skipped"

try {
    $final = Invoke-RestMethod `
        -Uri     "$BaseUrl/patients" `
        -Method  Get `
        -Headers $headers

    Write-Host "Total patients visible to guardian: $($final.Count)"
} catch {
    Write-Warning 'Could not fetch final patient count.'
}
