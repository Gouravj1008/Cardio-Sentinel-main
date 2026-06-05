# Samsung Watch API Key Registration & Testing Script (Windows PowerShell)
# For use when MongoDB Atlas is accessible
# Usage: .\setupWatchPowershell.ps1 -Serial "RFAT411KY9X" -Model "Galaxy Watch 6" -Email "patient@demo.com"

param(
    [string]$Serial = "RFAT411KY9X",
    [string]$Model = "Galaxy Watch 6",
    [string]$Email = "patient@demo.com",
    [string]$BackendURL = "http://localhost:5000",
    [int]$SyncInterval = 60
)

$ErrorActionPreference = "Stop"

Write-Host "=============================================================="
Write-Host "  Samsung Watch ($Serial) - Direct Backend Setup"
Write-Host "=============================================================="
Write-Host ""

# Step 1: Get JWT Token
Write-Host "[1/3] Authenticating patient account..."
try {
    $loginPayload = @{
        email = $Email
        password = "password123"
    } | ConvertTo-Json

    $loginResponse = Invoke-RestMethod -Uri "$BackendURL/api/auth/login" `
        -Method POST `
        -Headers @{"Content-Type" = "application/json"} `
        -Body $loginPayload

    $jwtToken = $loginResponse.token

    if (-not $jwtToken) {
        Write-Host "✗ Authentication failed"
        exit 1
    }

    Write-Host "✓ Authenticated as $Email"
    Write-Host "  JWT Token: $($jwtToken.Substring(0, 20))..."
    Write-Host ""
}
catch {
    Write-Host "✗ Login error: $_"
    exit 1
}

# Step 2: Register Device
Write-Host "[2/3] Registering Samsung Watch..."
try {
    $devicePayload = @{
        name = "Samsung Watch - $Model"
        deviceId = $Serial
        platform = "samsung_health"
        deviceType = "smartwatch"
        manufacturer = "Samsung"
        model = $Model
        supportedMetrics = @(
            "heart_rate",
            "blood_pressure",
            "spo2",
            "steps",
            "calories",
            "sleep",
            "stress",
            "temperature",
            "hrv"
        )
        syncInterval = $SyncInterval
        realtimeEnabled = $true
    } | ConvertTo-Json

    $deviceResponse = Invoke-RestMethod -Uri "$BackendURL/api/devices/register" `
        -Method POST `
        -Headers @{
            "Content-Type" = "application/json"
            "Authorization" = "Bearer $jwtToken"
        } `
        -Body $devicePayload

    $deviceId = $deviceResponse._id
    $apiKey = $deviceResponse.apiKey

    if (-not $deviceId -or -not $apiKey) {
        Write-Host "✗ Device registration failed"
        exit 1
    }

    Write-Host "✓ Device registered successfully"
    Write-Host "  Device ID: $deviceId"
    Write-Host "  API Key: $apiKey"
    Write-Host ""
}
catch {
    Write-Host "✗ Registration error: $_"
    exit 1
}

# Step 3: Test Data Ingestion
Write-Host "[3/3] Testing data ingestion..."
try {
    $testPayload = @{
        heart_rate = 72
        spo2 = 97
        blood_pressure = @{
            systolic = 120
            diastolic = 80
        }
        steps = 2500
        stress = 35
        temperature = 36.8
    } | ConvertTo-Json

    $testResponse = Invoke-RestMethod -Uri "$BackendURL/api/devices/ingest" `
        -Method POST `
        -Headers @{
            "Content-Type" = "application/json"
            "X-Device-Key" = $apiKey
        } `
        -Body $testPayload

    if ($testResponse.success) {
        Write-Host "✓ Data ingestion test passed"
    }
    else {
        Write-Host "⚠ Data ingestion warning: $($testResponse.message)"
    }
}
catch {
    Write-Host "⚠ Data ingestion test error (may indicate backend issue): $_"
}

Write-Host ""
Write-Host "=============================================================="
Write-Host "✓ SETUP COMPLETE - Watch Ready for Configuration"
Write-Host "=============================================================="
Write-Host ""
Write-Host "WATCH CONFIGURATION:"
Write-Host "  1. Open Cardio Sentinel on your Galaxy Watch 6"
Write-Host "  2. Go to Settings → Backend Configuration"
Write-Host "  3. Server URL: $BackendURL"
Write-Host "  4. API Key: $apiKey"
Write-Host "  5. Sync Interval: ${SyncInterval}s"
Write-Host "  6. Enable Real-time Sync"
Write-Host ""
Write-Host "DEVICE DETAILS:"
Write-Host "  Serial Number: $Serial"
Write-Host "  Device ID: $deviceId"
Write-Host "  API Key Prefix: $($apiKey.Substring(0, 8))..."
Write-Host "  Platform: samsung_health"
Write-Host "  Sync Interval: $SyncInterval seconds"
Write-Host ""
Write-Host "POWERSHELL TEST COMMAND:"
Write-Host "  `$headers = @{'X-Device-Key' = '$apiKey'; 'Content-Type' = 'application/json'}"
Write-Host "  `$body = @{heart_rate = 72; spo2 = 97} | ConvertTo-Json"
Write-Host "  Invoke-RestMethod -Uri '$BackendURL/api/devices/ingest' -Headers `$headers -Body `$body -Method POST"
Write-Host ""
Write-Host "CURL TEST COMMAND (if curl available):"
Write-Host "  curl -X POST $BackendURL/api/devices/ingest \"
Write-Host "    -H 'Content-Type: application/json' \"
Write-Host "    -H 'X-Device-Key: $apiKey' \"
Write-Host "    -d '{""heart_rate"": 72, ""spo2"": 97}'"
Write-Host ""
Write-Host "=============================================================="
