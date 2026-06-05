#!/bin/bash
# Samsung Watch API Key Registration & Testing Script
# For use when MongoDB Atlas is accessible

set -e

BACKEND_URL="${BACKEND_URL:-http://localhost:5000}"
DEVICE_SERIAL="${1:-RFAT411KY9X}"
WATCH_MODEL="${2:-Galaxy Watch 6}"
PATIENT_EMAIL="${3:-patient@demo.com}"
SYNC_INTERVAL="${4:-60}"

echo "=============================================================="
echo "  Samsung Watch (${DEVICE_SERIAL}) - Direct Backend Setup"
echo "=============================================================="
echo ""

# Step 1: Get JWT Token
echo "[1/3] Authenticating patient account..."
LOGIN_RESPONSE=$(curl -s -X POST "${BACKEND_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"${PATIENT_EMAIL}\",
    \"password\": \"password123\"
  }")

JWT_TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -z "$JWT_TOKEN" ]; then
  echo "✗ Authentication failed. Response: $LOGIN_RESPONSE"
  exit 1
fi

echo "✓ Authenticated as ${PATIENT_EMAIL}"
echo "  JWT Token: ${JWT_TOKEN:0:20}..."
echo ""

# Step 2: Register Device
echo "[2/3] Registering Samsung Watch..."
DEVICE_RESPONSE=$(curl -s -X POST "${BACKEND_URL}/api/devices/register" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -d "{
    \"name\": \"Samsung Watch - ${WATCH_MODEL}\",
    \"deviceId\": \"${DEVICE_SERIAL}\",
    \"platform\": \"samsung_health\",
    \"deviceType\": \"smartwatch\",
    \"manufacturer\": \"Samsung\",
    \"model\": \"${WATCH_MODEL}\",
    \"supportedMetrics\": [
      \"heart_rate\",
      \"blood_pressure\",
      \"spo2\",
      \"steps\",
      \"calories\",
      \"sleep\",
      \"stress\",
      \"temperature\",
      \"hrv\"
    ],
    \"syncInterval\": ${SYNC_INTERVAL},
    \"realtimeEnabled\": true
  }")

DEVICE_ID=$(echo $DEVICE_RESPONSE | grep -o '"_id":"[^"]*' | head -1 | cut -d'"' -f4)
API_KEY=$(echo $DEVICE_RESPONSE | grep -o '"apiKey":"[^"]*' | cut -d'"' -f4)

if [ -z "$DEVICE_ID" ] || [ -z "$API_KEY" ]; then
  echo "✗ Device registration failed. Response: $DEVICE_RESPONSE"
  exit 1
fi

echo "✓ Device registered successfully"
echo "  Device ID: ${DEVICE_ID}"
echo "  API Key: ${API_KEY}"
echo ""

# Step 3: Test Data Ingestion
echo "[3/3] Testing data ingestion..."
TEST_RESPONSE=$(curl -s -X POST "${BACKEND_URL}/api/devices/ingest" \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: ${API_KEY}" \
  -d '{
    "heart_rate": 72,
    "spo2": 97,
    "blood_pressure": { "systolic": 120, "diastolic": 80 },
    "steps": 2500,
    "stress": 35,
    "temperature": 36.8
  }')

if echo "$TEST_RESPONSE" | grep -q '"success":true'; then
  echo "✓ Data ingestion test passed"
else
  echo "⚠ Data ingestion response: $TEST_RESPONSE"
fi

echo ""
echo "=============================================================="
echo "✓ SETUP COMPLETE - Watch Ready for Configuration"
echo "=============================================================="
echo ""
echo "WATCH CONFIGURATION:"
echo "  1. Open Cardio Sentinel on your Galaxy Watch 6"
echo "  2. Go to Settings → Backend Configuration"
echo "  3. Server URL: ${BACKEND_URL}"
echo "  4. API Key: ${API_KEY}"
echo "  5. Sync Interval: ${SYNC_INTERVAL}s"
echo "  6. Enable Real-time Sync"
echo ""
echo "DEVICE DETAILS:"
echo "  Serial Number: ${DEVICE_SERIAL}"
echo "  Device ID: ${DEVICE_ID}"
echo "  API Key Prefix: ${API_KEY:0:8}..."
echo "  Platform: samsung_health"
echo "  Sync Interval: ${SYNC_INTERVAL} seconds"
echo ""
echo "CURL TEST COMMAND:"
echo "  curl -X POST ${BACKEND_URL}/api/devices/ingest \\"
echo "    -H \"Content-Type: application/json\" \\"
echo "    -H \"X-Device-Key: ${API_KEY}\" \\"
echo "    -d '{\"heart_rate\": 72, \"spo2\": 97}'"
echo ""
echo "=============================================================="
