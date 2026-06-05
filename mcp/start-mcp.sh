#!/bin/bash

# CardioSentinel Page Testing MCP - Quick Start for macOS/Linux

echo ""
echo "╔════════════════════════════════════════════════╗"
echo "║   CardioSentinel Page Testing MCP Setup       ║"
echo "╚════════════════════════════════════════════════╝"
echo ""

# Navigate to MCP directory
cd "$(dirname "$0")"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    echo "✅ Dependencies installed"
    echo ""
fi

# Menu
echo "Choose an option:"
echo ""
echo "1) Start MCP Server"
echo "2) Run Tests"
echo "3) Start Both (Server + Tests)"
echo "4) Check Health"
echo "0) Exit"
echo ""

read -p "Enter your choice (0-4): " choice

case $choice in
    1)
        echo ""
        echo "🚀 Starting MCP Server..."
        echo "Press Ctrl+C to stop"
        echo ""
        npm start
        ;;
    
    2)
        echo ""
        echo "📝 Running Tests..."
        echo ""
        npm test
        ;;
    
    3)
        echo ""
        echo "🚀 Starting MCP Server in background..."
        npm start &
        SERVER_PID=$!
        sleep 3
        
        echo "📝 Running tests..."
        npm test
        
        echo ""
        echo "Stopping MCP Server..."
        kill $SERVER_PID
        ;;
    
    4)
        echo ""
        echo "💓 Checking MCP Server Health..."
        curl http://localhost:3001/health
        echo ""
        ;;
    
    0)
        echo ""
        echo "👋 Goodbye!"
        exit 0
        ;;
    
    *)
        echo ""
        echo "❌ Invalid choice"
        ;;
esac

echo ""
