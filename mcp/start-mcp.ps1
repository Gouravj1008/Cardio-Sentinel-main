# CardioSentinel Page Testing - Quick Start Script
# Windows PowerShell

Write-Host "`n" -ForegroundColor Green
Write-Host "╔════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║   CardioSentinel Page Testing MCP Setup       ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Navigate to MCP directory
$mcpPath = "e:\cardio-sentinel-main\mcp"
Set-Location $mcpPath

# Check if node_modules exists
if (!(Test-Path "$mcpPath\node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
    npm install
    Write-Host "✅ Dependencies installed" -ForegroundColor Green
}

# Menu
Write-Host "`nChoose an option:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1) Start MCP Server" -ForegroundColor Green
Write-Host "2) Run Tests" -ForegroundColor Green
Write-Host "3) Start Both (Server + Tests in separate windows)" -ForegroundColor Green
Write-Host "4) Check Health" -ForegroundColor Green
Write-Host "5) Open Guide" -ForegroundColor Green
Write-Host "0) Exit" -ForegroundColor Red
Write-Host ""

$choice = Read-Host "Enter your choice (0-5)"

switch ($choice) {
    "1" {
        Write-Host "`n🚀 Starting MCP Server..." -ForegroundColor Green
        Write-Host "Press Ctrl+C to stop`n" -ForegroundColor Yellow
        npm start
    }
    
    "2" {
        Write-Host "`n📝 Running Tests..." -ForegroundColor Green
        npm test
    }
    
    "3" {
        Write-Host "`n🚀 Starting MCP Server in new window..." -ForegroundColor Green
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$mcpPath'; npm start"
        
        Start-Sleep -Seconds 3
        
        Write-Host "📝 Running tests in 3 seconds..." -ForegroundColor Yellow
        Start-Sleep -Seconds 3
        npm test
    }
    
    "4" {
        Write-Host "`n💓 Checking MCP Server Health..." -ForegroundColor Yellow
        $healthCheck = curl http://localhost:3001/health 2>&1
        if ($healthCheck -match "ok") {
            Write-Host "✅ MCP Server is RUNNING" -ForegroundColor Green
            Write-Host $healthCheck
        } else {
            Write-Host "❌ MCP Server is NOT RUNNING" -ForegroundColor Red
            Write-Host "Start it with: npm start" -ForegroundColor Yellow
        }
    }
    
    "5" {
        Write-Host "`n📖 Opening MCP Server Guide..." -ForegroundColor Green
        Start-Process notepad "$mcpPath\MCP_SERVER_GUIDE.md"
    }
    
    "0" {
        Write-Host "`n👋 Goodbye!" -ForegroundColor Green
        exit
    }
    
    default {
        Write-Host "`n❌ Invalid choice" -ForegroundColor Red
    }
}

Write-Host "`n"
