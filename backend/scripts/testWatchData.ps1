# Test Samsung Watch Data Ingestion
# Uses the registered API key to send realistic watch data to the backend

param(
    [string]$BackendURL = "http://localhost:5000",
    [Parameter(Mandatory = $true)]
    [string]$ApiKey,
    [int]$DataPoints = 1,
    [switch]$Loop,
    [int]$LoopInterval = 5  # seconds between data sends
)

Write-Host "════════════════════════════════════════════════════════════"
Write-Host "  Samsung Watch Data Ingestion Test"
Write-Host "════════════════════════════════════════════════════════════"
Write-Host ""
Write-Host "Backend URL: $BackendURL"
Write-Host "API Key Prefix: $($ApiKey.Substring(0, 8))..."
Write-Host "Data Points to Send: $DataPoints"
Write-Host ""

# Function to generate realistic watch data
function Get-WatchData {
    param([int]$Seed = 0)
    
    $random = New-Object System.Random($seed + [int][double]::Parse((Get-Date).ToString("HHmmss")))
    
    $heartRate = $random.Next(60, 100)
    $systolic = $random.Next(110, 135)
    $diastolic = $random.Next(70, 85)
    $spo2 = $random.Next(95, 100)
    $steps = $random.Next(1000, 5000)
    $stress = $random.Next(20, 70)
    $temperature = 36.5 + ($random.NextDouble() * 1.0)

    return @{
        heart_rate = $heartRate
        blood_pressure = @{
            systolic = $systolic
            diastolic = $diastolic
        }
        spo2 = $spo2
        steps = $steps
        stress = $stress
        temperature = [math]::Round($temperature, 1)
        timestamp = (Get-Date).ToUniversalTime().ToString("o")
    } | ConvertTo-Json
}

# Function to send data
function Send-WatchData {
    param(
        [string]$Data,
        [int]$Index = 1
    )
    
    try {
        Write-Host "[$Index] Sending data..."
        
        $response = Invoke-RestMethod -Uri "$BackendURL/api/devices/ingest" `
            -Method POST `
            -Headers @{
                "Content-Type" = "application/json"
                "X-Device-Key" = $ApiKey
            } `
            -Body $Data `
            -ErrorAction Stop

        if ($response.success) {
            Write-Host "✓ Success - Record ID: $($response.recordId)" -ForegroundColor Green
            Write-Host "  Message: $($response.message)"
            return $true
        }
        else {
            Write-Host "⚠ Response: $($response.message)" -ForegroundColor Yellow
            return $false
        }
    }
    catch {
        Write-Host "✗ Error: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

# Main execution
$successCount = 0
$failCount = 0

if ($Loop) {
    Write-Host "Entering loop mode - sending data every $LoopInterval seconds (Ctrl+C to stop)"
    Write-Host "────────────────────────────────────────────────────────────"
    Write-Host ""
    
    $iteration = 1
    while ($true) {
        $data = Get-WatchData -Seed $iteration
        if (Send-WatchData -Data $data -Index $iteration) {
            $successCount++
        }
        else {
            $failCount++
        }
        
        Write-Host "  Heart Rate: $(($data | ConvertFrom-Json).heart_rate) bpm"
        Write-Host "  Blood Pressure: $(($data | ConvertFrom-Json).blood_pressure.systolic)/$(($data | ConvertFrom-Json).blood_pressure.diastolic) mmHg"
        Write-Host "  O2 Level: $(($data | ConvertFrom-Json).spo2)%"
        Write-Host "  Steps: $(($data | ConvertFrom-Json).steps)"
        Write-Host ""
        
        Start-Sleep -Seconds $LoopInterval
        $iteration++
    }
}
else {
    for ($i = 1; $i -le $DataPoints; $i++) {
        Write-Host "────────────────────────────────────────────────────────────"
        $data = Get-WatchData -Seed $i
        
        if (Send-WatchData -Data $data -Index $i) {
            $successCount++
        }
        else {
            $failCount++
        }
        
        $dataObj = $data | ConvertFrom-Json
        Write-Host "  Heart Rate: $($dataObj.heart_rate) bpm"
        Write-Host "  Blood Pressure: $($dataObj.blood_pressure.systolic)/$($dataObj.blood_pressure.diastolic) mmHg"
        Write-Host "  O2 Level: $($dataObj.spo2)%"
        Write-Host "  Stress: $($dataObj.stress)/100"
        Write-Host "  Temperature: $($dataObj.temperature)°C"
        Write-Host "  Steps: $($dataObj.steps)"
        Write-Host ""
        
        if ($i -lt $DataPoints) {
            Start-Sleep -Milliseconds 500
        }
    }
}

Write-Host "════════════════════════════════════════════════════════════"
Write-Host "Results:"
Write-Host "  ✓ Successful: $successCount"
Write-Host "  ✗ Failed: $failCount"
Write-Host "════════════════════════════════════════════════════════════"
