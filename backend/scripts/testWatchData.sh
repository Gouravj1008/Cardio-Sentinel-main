#!/bin/bash
# Samsung Watch Data Ingestion Test Script
# Usage: ./testWatchData.sh [data-points] [loop-interval]

API_KEY="${DEVICE_API_KEY:-}"
if [ -z "$API_KEY" ]; then
  echo "DEVICE_API_KEY environment variable is required"
  exit 1
fi
BACKEND_URL="${BACKEND_URL:-http://localhost:5000}"
DATA_POINTS="${1:-1}"
LOOP_INTERVAL="${2:-5}"
LOOP_MODE="${3:-false}"

echo "════════════════════════════════════════════════════════════"
echo "  Samsung Watch Data Ingestion Test"
echo "════════════════════════════════════════════════════════════"
echo ""
echo "Backend URL: $BACKEND_URL"
echo "API Key: ${API_KEY:0:8}..."
echo "Data Points: $DATA_POINTS"
echo ""

# Function to generate random watch data
generate_watch_data() {
    local seed=$1
    local hr=$((60 + RANDOM % 40))
    local systolic=$((110 + RANDOM % 25))
    local diastolic=$((70 + RANDOM % 15))
    local spo2=$((95 + RANDOM % 5))
    local steps=$((1000 + RANDOM % 4000))
    local stress=$((20 + RANDOM % 50))
    local temp=$(printf "%.1f" "$(echo "36.5 + $RANDOM / 32767.0" | bc)")

    cat <<EOF
{
  "heart_rate": $hr,
  "blood_pressure": {
    "systolic": $systolic,
    "diastolic": $diastolic
  },
  "spo2": $spo2,
  "steps": $steps,
  "stress": $stress,
  "temperature": $temp,
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF
}

# Function to send data
send_watch_data() {
    local data=$1
    local index=$2
    
    echo "[$index] Sending data..."
    
    response=$(curl -s -X POST "$BACKEND_URL/api/devices/ingest" \
        -H "Content-Type: application/json" \
        -H "X-Device-Key: $API_KEY" \
        -d "$data")
    
    if echo "$response" | grep -q '"success":true'; then
        echo "✓ Success"
        echo "  Heart Rate: $(echo $data | grep -o '"heart_rate":[0-9]*' | cut -d: -f2) bpm"
        echo "  O2 Level: $(echo $data | grep -o '"spo2":[0-9]*' | cut -d: -f2)%"
        echo "  Steps: $(echo $data | grep -o '"steps":[0-9]*' | cut -d: -f2)"
    else
        echo "✗ Error: $response"
    fi
    echo ""
}

# Main execution
if [ "$LOOP_MODE" = "true" ] || [ "$LOOP_MODE" = "1" ]; then
    echo "Entering loop mode - sending data every $LOOP_INTERVAL seconds"
    echo "Press Ctrl+C to stop"
    echo "────────────────────────────────────────────────────────────"
    echo ""
    
    iteration=1
    while true; do
        data=$(generate_watch_data $iteration)
        send_watch_data "$data" $iteration
        sleep $LOOP_INTERVAL
        ((iteration++))
    done
else
    for ((i=1; i<=DATA_POINTS; i++)); do
        echo "────────────────────────────────────────────────────────────"
        data=$(generate_watch_data $i)
        send_watch_data "$data" $i
        
        if [ $i -lt $DATA_POINTS ]; then
            sleep 0.5
        fi
    done
fi

echo "════════════════════════════════════════════════════════════"
