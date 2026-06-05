#!/usr/bin/env pwsh
# CardioSentinel APK Builder

Write-Host "CardioSentinel APK Builder v1.0" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan
Write-Host ""

# Navigate to project
$ProjectPath = "E:/cardio-sentinel-main/wearable-mobile-app"
Set-Location -Path $ProjectPath

Write-Host "[1/3] Verifying project..." -ForegroundColor Yellow
if (!(Test-Path "package.json")) {
    Write-Host "ERROR: package.json not found!" -ForegroundColor Red
    exit 1
}
Write-Host "OK: Project found" -ForegroundColor Green

Write-Host ""
Write-Host "[2/3] Checking prerequisites..." -ForegroundColor Yellow
if (!(Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: npm not found" -ForegroundColor Red
    exit 1
}
Write-Host "OK: npm installed" -ForegroundColor Green

Write-Host ""
Write-Host "[3/3] Building APK..." -ForegroundColor Yellow
Write-Host "This may take 10-15 minutes..." -ForegroundColor Gray
Write-Host ""

# Run build
eas build --platform android

Write-Host ""
Write-Host "BUILD INITIATED!" -ForegroundColor Green
Write-Host "Monitor at: https://expo.dev/builds" -ForegroundColor Green
