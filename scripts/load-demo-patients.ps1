<#
.SYNOPSIS
    Loads demo patients into CareBridge through the API gateway.

.DESCRIPTION
    Logs in, fetches the existing patient list, then POSTs only the patients
    whose patientId is not already present.  Running this script twice always
    leaves the same set of patients with no duplicates.

.PARAMETER Email
    Login email.  Defaults to test@example.com

.PARAMETER Password
    Login password.  Defaults to Test@1234

.EXAMPLE
    .\load-demo-patients.ps1
    .\load-demo-patients.ps1 -Email admin@example.com -Password MyPass1!
#>

param(
    [string]$Email    = 'test@example.com',
    [string]$Password = 'Test@1234'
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

# Build a set of patientIds already in the database
$existingIds = @{}
foreach ($p in $existing) {
    $existingIds[$p.patientId] = $true
}

Write-Host "Found $($existing.Count) existing patient(s)."

# ── 3. Demo patient definitions ───────────────────────────────────────────────
#
# Mix:  hasActiveConcern true / false
#       facilityRegistered true (doctorName set) / false (doctorName empty)
#       Different conditions: dementia, Alzheimer's, depression,
#                             general elderly care, Parkinson's
#
# IDs start at SC1026 so they do not clash with the 3 test patients
# already seeded at SC1024 / SC1025 (or similar).

$demoPatients = @(
    @{
        patientId          = 'SC1026'
        name               = 'Margaret Patel'
        room               = '12A'
        condition          = "Alzheimer's disease"
        mood               = 'Calm'
        facilityRegistered = $true
        doctorName         = 'Dr. Anjali Mehta'
        hasActiveConcern   = $false
    },
    @{
        patientId          = 'SC1027'
        name               = 'Robert Okonkwo'
        room               = '7B'
        condition          = 'Dementia'
        mood               = 'Confused'
        facilityRegistered = $true
        doctorName         = 'Dr. Samuel Osei'
        hasActiveConcern   = $true
    },
    @{
        patientId          = 'SC1028'
        name               = 'Dorothy Walsh'
        room               = '3C'
        condition          = 'Depression'
        mood               = 'Low'
        facilityRegistered = $false
        doctorName         = ''
        hasActiveConcern   = $false
    },
    @{
        patientId          = 'SC1029'
        name               = 'George Fernandez'
        room               = '15D'
        condition          = 'General elderly care'
        mood               = 'Happy'
        facilityRegistered = $true
        doctorName         = 'Dr. Priya Nair'
        hasActiveConcern   = $false
    },
    @{
        patientId          = 'SC1030'
        name               = 'Edna Kowalski'
        room               = '9A'
        condition          = "Parkinson's disease"
        mood               = 'Anxious'
        facilityRegistered = $true
        doctorName         = 'Dr. James Obi'
        hasActiveConcern   = $true
    },
    @{
        patientId          = 'SC1031'
        name               = 'Arthur Nkemdirim'
        room               = '6B'
        condition          = "Alzheimer's disease"
        mood               = 'Agitated'
        facilityRegistered = $false
        doctorName         = ''
        hasActiveConcern   = $true
    }
)

# ── 4. POST only the patients that do not already exist ───────────────────────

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

# ── 5. Summary ────────────────────────────────────────────────────────────────

Write-Host ''
Write-Host "Done.  Added: $added   Skipped (already existed): $skipped"

# Fetch final count so we can confirm the total
try {
    $final = Invoke-RestMethod `
        -Uri     "$BaseUrl/patients" `
        -Method  Get `
        -Headers $headers

    Write-Host "Total patients in database: $($final.Count)"
} catch {
    Write-Warning 'Could not fetch final patient count.'
}
