#!/usr/bin/env pwsh
# CardioSentinel Wearable Mobile App - APK Build Automation Script
# Platform: Windows PowerShell 5.1+
# Purpose: Automate APK building with error handling and progress reporting

param(
    [ValidateSet('eas', 'local', 'help')]
    [string]$Method = 'eas',
    
    [switch]$SkipInstall,
    
    [switch]$NoClean
)

# Color coded output
function Write-Title {
    param([string]$Message)
    Write-Host ""
    Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Cyan
    Write-Host "║ $Message" -ForegroundColor Cyan
    Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Cyan
    Write-Host ""
}

function Write-Success {
    param([string]$Message)
    Write-Host "✓ $Message" -ForegroundColor Green
}

function Write-Error-Custom {
    param([string]$Message)
    Write-Host "✗ $Message" -ForegroundColor Red
}

function Write-Info {
    param([string]$Message)
    Write-Host "ℹ $Message" -ForegroundColor Yellow
}

function Write-Step {
    param([string]$Step, [string]$Message)
    Write-Host "[$Step] $Message" -ForegroundColor Cyan
}

# Main script start
Write-Title "CardioSentinel Mobile App - APK Builder"

# Show help
if ($Method -eq 'help') {
    Write-Host @"
USAGE: .\build-apk.ps1 [Options]

OPTIONS:
  -Method <eas|local>
      eas     - Use Expo cloud build (default, recommended)
      local   - Local build with Android Studio requirements
  
  -SkipInstall
      Skip npm install step if dependencies already installed
  
  -NoClean
      Skip cleaning gradle/build caches

EXAMPLES:
  # Build with EAS (default)
  .\build-apk.ps1

  # Local build without npm install
  .\build-apk.ps1 -Method local -SkipInstall

REQUIRES:
  - Node.js 14+ and npm
  - Expo CLI: npm install -g expo-cli
  - For EAS: npm install -g eas-cli (and eas login)
  - For local: Android Studio or Android SDK

EXIT CODES:
  0 = Success
  1 = Missing prerequisites
  2 = Build failed
  3 = User cancelled

"@
    exit 0
}

# Verify prerequisites
Write-Step "1/6" "Verifying prerequisites..."

$Prerequisites = @{
    'node' = 'Node.js'
    'npm' = 'npm'
    'expo' = 'Expo CLI'
}

if ($Method -eq 'eas') {
    $Prerequisites['eas'] = 'EAS CLI'
}

$MissingPrereqs = @()
foreach ($cmd in $Prerequisites.Keys) {
    if (!(Get-Command $cmd -ErrorAction SilentlyContinue)) {
        $MissingPrereqs += $Prerequisites[$cmd]
    }
}

if ($MissingPrereqs.Count -gt 0) {
    Write-Error-Custom "Missing prerequisites:"
    foreach ($prereq in $MissingPrereqs) {
        Write-Host "  - $prereq" -ForegroundColor Red
    }
    Write-Info "Install instructions: See APK_BUILD_GUIDE.md"
    exit 1
}

Write-Success "All prerequisites found"

# Verify project structure
Write-Step "2/6" "Verifying project structure..."

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RequiredFiles = @(
    'app.json',
    'package.json',
    'App.js',
    'src\context\WearableContext.js'
)

foreach ($file in $RequiredFiles) {
    $filePath = Join-Path $ProjectRoot $file
    if (!(Test-Path $filePath)) {
        Write-Error-Custom "Missing file: $file"
        Write-Host "Expected location: $filePath" -ForegroundColor Red
        exit 1
    }
}

Write-Success "Project structure valid"

# Install dependencies
Write-Step "3/6" "Installing dependencies..."

if ($SkipInstall) {
    Write-Info "Skipping npm install (use -SkipInstall flag)"
} else {
    Push-Location $ProjectRoot
    
    Write-Info "Running: npm install"
    $NpmInstallStart = Get-Date
    
    npm install 2>&1 | ForEach-Object {
        if ($_ -match 'added|found|up to date') {
            Write-Host $_ -ForegroundColor Green
        } elseif ($_ -match 'warn|warning') {
            Write-Host $_ -ForegroundColor Yellow
        } elseif ($_ -match 'ERR!|error') {
            Write-Host $_ -ForegroundColor Red
        }
    }
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error-Custom "npm install failed"
        Pop-Location
        exit 2
    }
    
    $NpmInstallDuration = (Get-Date) - $NpmInstallStart
    Write-Success "npm install completed in $($NpmInstallDuration.TotalSeconds)s"
    
    Pop-Location
}

# EAS Build Method
if ($Method -eq 'eas') {
    Write-Step "4/6" "Verifying EAS login..."
    
    # Check EAS login
    $EasWhoami = eas whoami 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Error-Custom "Not logged into EAS"
        Write-Info "Run: eas login"
        Write-Info "Then restart this script"
        exit 1
    }
    
    $EasUser = $EasWhoami | Select-String -Pattern '@' | ForEach-Object { $_.Matches[0].Value }
    Write-Success "Logged into EAS: $EasUser"
    
    Write-Step "5/6" "Building APK with EAS..."
    Write-Info "This may take several minutes..."
    
    Push-Location $ProjectRoot
    
    $BuildStart = Get-Date
    
    # Run EAS build
    eas build --platform android --local
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error-Custom "EAS build failed"
        Pop-Location
        exit 2
    }
    
    $BuildDuration = (Get-Date) - $BuildStart
    
    Pop-Location
    
    Write-Success "APK build completed in $($BuildDuration.TotalSeconds)s"
    Write-Step "6/6" "Retrieving APK..."
    
    Write-Info "Your APK has been built!"
    Write-Info "Download location: Expo Dashboard > Builds"
    Write-Info "Visit: https://expo.dev/builds"
    
    Write-Host ""
    Write-Success "Build process completed successfully!"
    Write-Info "Next steps:"
    Write-Host "  1. Download APK from Expo Dashboard"
    Write-Host "  2. Transfer to Android device"
    Write-Host "  3. Install: adb install <apk-file>"
    exit 0
}

# Local Build Method
if ($Method -eq 'local') {
    Write-Step "4/6" "Generating native Android project..."
    
    Push-Location $ProjectRoot
    
    # Clean if not -NoClean
    if (!$NoClean) {
        Write-Info "Cleaning previous builds..."
        if (Test-Path 'android') {
            Remove-Item -Path 'android' -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
    
    # Run prebuild
    Write-Info "Running: npm run prebuild"
    npm run prebuild 2>&1 | Tee-Object -Variable BuildOutput | ForEach-Object {
        if ($_ -match 'Prebuild|generated|created') {
            Write-Host $_ -ForegroundColor Green
        } elseif ($_ -match 'warn|warning') {
            Write-Host $_ -ForegroundColor Yellow
        }
    }
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error-Custom "Prebuild failed"
        Pop-Location
        exit 2
    }
    
    Write-Success "Native Android project generated"
    
    Write-Step "5/6" "Building APK..."
    Write-Info "This may take 5-10 minutes..."
    
    Push-Location (Join-Path $ProjectRoot 'android')
    
    $BuildStart = Get-Date
    
    # Run gradle build
    .\gradlew.bat assembleRelease 2>&1 | Tee-Object -Variable GradleOutput | ForEach-Object {
        if ($_ -match 'BUILD SUCCESSFUL|UP-TO-DATE') {
            Write-Host $_ -ForegroundColor Green
        } elseif ($_ -match 'BUILD FAILED|error') {
            Write-Host $_ -ForegroundColor Red
        } elseif ($_ -match ':app:') {
            Write-Host $_ -ForegroundColor Cyan
        }
    }
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error-Custom "Gradle build failed"
        Write-Info "Check errors above"
        Pop-Location
        Pop-Location
        exit 2
    }
    
    $BuildDuration = (Get-Date) - $BuildStart
    
    Pop-Location
    Pop-Location
    
    Write-Success "APK build completed in $($BuildDuration.TotalSeconds)s"
    
    Write-Step "6/6" "Locating APK file..."
    
    $ApkPath = Join-Path $ProjectRoot "android\app\build\outputs\apk\release\app-release-unsigned.apk"
    
    if (Test-Path $ApkPath) {
        Write-Success "APK found: $ApkPath"
        
        Write-Host ""
        Write-Success "Build process completed successfully!"
        Write-Host ""
        Write-Host "APK Details:" -ForegroundColor Cyan
        Write-Host "  Size: $([Math]::Round((Get-Item $ApkPath).Length / 1MB, 2)) MB"
        Write-Host "  Location: $ApkPath"
        Write-Host ""
        Write-Info "Next steps:"
        Write-Host "  1. Transfer APK to Android device"
        Write-Host "  2. Install command:"
        Write-Host "     adb install $ApkPath"
        Write-Host ""
        
        # Offer to copy to desktop
        $Response = Read-Host "Copy APK to Desktop? (Y/n)"
        if ($Response -ne 'n' -and $Response -ne 'N') {
            $DesktopPath = Join-Path ([Environment]::GetFolderPath('Desktop')) 'app-release-unsigned.apk'
            Copy-Item $ApkPath $DesktopPath -Force
            Write-Success "APK copied to Desktop"
        }
    } else {
        Write-Error-Custom "APK file not found at expected location"
        Write-Info "Expected: $ApkPath"
        exit 2
    }
    
    exit 0
}

# Shouldn't reach here
Write-Error-Custom "Invalid method: $Method"
exit 1
