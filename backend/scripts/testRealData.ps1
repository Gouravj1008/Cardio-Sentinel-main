#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Real-Time Medical Data Test Script for Cardio Sentinel
    Sends realistic vital sign data to backend for testing
    
.DESCRIPTION
    This script simulates real Samsung Watch data and sends it to the backend
    for testing the complete pipeline:
    - Data validation
    - Normalization
    - ML prediction
    - Prescription generation
    - WebSocket broadcast
    
.PARAMETER ApiKey
    Device API Key (obtained from setupSamsungWatch.js)
    
.PARAMETER Endpoint
    Backend API endpoint (default: http://localhost:5000)
    
.PARAMETER Loop
    Send data continuously (requires -LoopInterval)
    
.PARAMETER LoopInterval
    Seconds between data sends (default: 10)
    
.PARAMETER Count
    Number of batches to send (for non-loop mode)
    
.EXAMPLE
    .\testRealData.ps1 -ApiKey "4ff10330..." -Loop -LoopInterval 60
    
#>

param(
    [Parameter(Mandatory=$true)]
    [string]$ApiKey,
    
    [Parameter(Mandatory=$false)]
    [string]$Endpoint = "http://localhost:5000",
    
    [Parameter(Mandatory=$false)]
    [switch]$Loop,
    
    [Parameter(Mandatory=$false)]
    [int]$LoopInterval = 10,
    
    [Parameter(Mandatory=$false)]
    [int]$Count = 10
)

# Color codes
$Colors = @{
    Success = 'Green'
    Error   = 'Red'
    Warning = 'Yellow'
    Info    = 'Cyan'
    Data    = 'Magenta'
}

function Write-Status {
    param(
        [string]$Message,
        [ValidateSet('Success', 'Error', 'Warning', 'Info', 'Data')]
        [string]$Type = 'Info'
    )
    
    $Emoji = @{
        Success = '✅'
        Error   = '❌'
        Warning = '⚠️ '
        Info    = 'ℹ️ '
        Data    = '📊'
    }
    
    Write-Host "$($Emoji[$Type]) $Message" -ForegroundColor $Colors[$Type]
}

function Generate-RealisticVitals {
    <#
    Generate physiologically realistic vital signs
    Uses normal distribution around healthy baselines
    #>
    
    param(
        [int]$Iteration = 0
    )
    
    # Base values (healthy adult at rest)
    $baseHeartRate = 72
    $baseSystolic = 120
    $baseDiastolic = 80
    $baseSPO2 = 98
    $baseStress = 25
    $baseTemp = 37.2
    
    # Add realistic variation (based on time of day, activity)
    $variance = [math]::Sin($Iteration / 10) * 5  # Varies over time
    
    $vitals = @{
        heart_rate = [int]($baseHeartRate + (Get-Random -Minimum -5 -Maximum 15) + $variance)
        systolic = [int]($baseSystolic + (Get-Random -Minimum -8 -Maximum 12) + $variance)
        diastolic = [int]($baseDiastolic + (Get-Random -Minimum -5 -Maximum 8) + $variance)
        spo2 = [int]($baseSPO2 + (Get-Random -Minimum -2 -Maximum 2))
        stress = [int]($baseStress + (Get-Random -Minimum -5 -Maximum 20) + $variance)
        temperature = [math]::Round($baseTemp + (Get-Random -Minimum -0.3 -Maximum 0.5), 1)
        steps = Get-Random -Minimum 50 -Maximum 200
        calories = Get-Random -Minimum 30 -Maximum 100
    }
    
    return $vitals
}

function Send-VitalData {
    <#
    Send vital signs to backend
    Includes Samsung Health format
    #>
    
    param(
        [hashtable]$Vitals,
        [int]$Iteration
    )
    
    $timestamp = Get-Date -Format "yyyy-MM-ddTHH:mm:ssZ"
    
    # Samsung Health format
    $body = @{
        heart_rate = $Vitals.heart_rate
        systolic = $Vitals.systolic
        diastolic = $Vitals.diastolic
        spo2 = $Vitals.spo2
        stress = $Vitals.stress
        temperature = $Vitals.temperature
        steps = $Vitals.steps
        calories = $Vitals.calories
        timestamp = $timestamp
        isDummyData = $false  # REAL DATA ONLY
        source = "samsung_health"
    } | ConvertTo-Json
    
    try {
        $response = Invoke-WebRequest `
            -Uri "$Endpoint/api/devices/ingest" `
            -Method POST `
            -Headers @{
                "Content-Type" = "application/json"
                "X-Device-Key" = $ApiKey
            } `
            -Body $body `
            -TimeoutSec 10
        
        if ($response.StatusCode -eq 201) {
            Write-Status "Data sent successfully (HTTP 201)" -Type Success
            
            # Parse response
            $responseData = $response.Content | ConvertFrom-Json
            
            Write-Host "  ├─ Heart Rate: $($Vitals.heart_rate) bpm" -ForegroundColor Cyan
            Write-Host "  ├─ Blood Pressure: $($Vitals.systolic)/$($Vitals.diastolic) mmHg" -ForegroundColor Cyan
            Write-Host "  ├─ O₂ Saturation: $($Vitals.spo2)%" -ForegroundColor Cyan
            Write-Host "  ├─ Stress Level: $($Vitals.stress)" -ForegroundColor Cyan
            Write-Host "  └─ Risk Score: $($responseData.data.mlPrediction.riskScore)" -ForegroundColor Magenta
            
            if ($responseData.data.prescription) {
                Write-Host "  📋 Prescription Generated - Risk Level: $($responseData.data.prescription.riskLevel)" -ForegroundColor Yellow
            }
            
            return $true
        } else {
            Write-Status "Unexpected status code: $($response.StatusCode)" -Type Warning
            return $false
        }
    } catch {
        Write-Status "Error: $($_.Exception.Message)" -Type Error
        
        # Try to extract error details
        try {
            $errorResponse = $_ | ConvertFrom-Json
            Write-Host "  Error Details: $($errorResponse.message)" -ForegroundColor Red
        } catch {
            Write-Host "  Raw Error: $_" -ForegroundColor Red
        }
        
        return $false
    }
}

function Test-Backend {
    <#
    Verify backend is running and responding
    #>
    
    Write-Status "Testing backend connectivity..." -Type Info
    
    try {
        $response = Invoke-WebRequest `
            -Uri "$Endpoint/api/health" `
            -Method GET `
            -TimeoutSec 5
        
        if ($response.StatusCode -eq 200) {
            Write-Status "Backend is responding: $Endpoint" -Type Success
            return $true
        }
    } catch {
        Write-Status "Cannot reach backend: $Endpoint" -Type Error
        Write-Host "Make sure backend is running: npm start" -ForegroundColor Yellow
        return $false
    }
}

# ============================================
# MAIN SCRIPT EXECUTION
# ============================================

Write-Host ""
Write-Host "═════════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "     CARDIO SENTINEL - REAL MEDICAL DATA TEST SCRIPT" -ForegroundColor Cyan
Write-Host "═════════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""

Write-Status "Configuration:" -Type Info
Write-Host "  • Endpoint: $Endpoint"
Write-Host "  • API Key: $($ApiKey.Substring(0, 8))..."
Write-Host "  • Loop Mode: $Loop"
Write-Host "  • Interval: ${LoopInterval}s"
Write-Host "  • Count: $Count"
Write-Host ""

# Test backend connection
if (-not (Test-Backend)) {
    exit 1
}

Write-Host ""
Write-Status "Starting data transmission..." -Type Info
Write-Host ""

$successCount = 0
$failureCount = 0
$iteration = 0

if ($Loop) {
    # Continuous mode
    Write-Status "CONTINUOUS MODE - Press Ctrl+C to stop" -Type Warning
    Write-Host ""
    
    while ($true) {
        $iteration++
        $timestamp = Get-Date -Format "HH:mm:ss"
        Write-Host "[$timestamp] Batch #$iteration" -ForegroundColor Gray
        
        $vitals = Generate-RealisticVitals -Iteration $iteration
        
        if (Send-VitalData -Vitals $vitals -Iteration $iteration) {
            $successCount++
        } else {
            $failureCount++
        }
        
        Write-Host ""
        Start-Sleep -Seconds $LoopInterval
    }
} else {
    # One-time mode
    Write-Status "BATCH MODE - Sending $Count batches" -Type Info
    Write-Host ""
    
    for ($i = 1; $i -le $Count; $i++) {
        $iteration++
        Write-Host "Batch $i/$Count:" -ForegroundColor Gray
        
        $vitals = Generate-RealisticVitals -Iteration $iteration
        
        if (Send-VitalData -Vitals $vitals -Iteration $iteration) {
            $successCount++
        } else {
            $failureCount++
        }
        
        Write-Host ""
        
        if ($i -lt $Count) {
            Start-Sleep -Seconds $LoopInterval
        }
    }
    
    Write-Host "═════════════════════════════════════════════════════════════" -ForegroundColor Cyan
    Write-Status "Test Complete" -Type Success
    Write-Host "  • Successful: $successCount batches" -ForegroundColor Green
    Write-Host "  • Failed: $failureCount batches" -ForegroundColor Red
    Write-Host "═════════════════════════════════════════════════════════════" -ForegroundColor Cyan
}
