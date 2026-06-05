#!/bin/bash
# Quick test script to verify live data endpoints are working

DEVICE_ID="RFAT411KY9X"
BACKEND_URL="http://localhost:5000"

echo "════════════════════════════════════════════════════════════"
echo "  Live Data API Endpoint Tests"
echo "════════════════════════════════════════════════════════════"
echo ""

# You'll need a valid JWT token first
echo "ℹ️  Note: These endpoints require JWT authentication"
echo "Modify AUTHORIZATION header with your JWT token"
echo ""
echo "JWT Token: Bearer <your-jwt-token>"
echo ""

JWT_TOKEN="${JWT_TOKEN:-your-jwt-token-here}"

echo "Test 1: Get Latest Readings"
echo "───────────────────────────"
curl -X GET "${BACKEND_URL}/api/live/latest/${DEVICE_ID}" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -H "Content-Type: application/json" | jq .
echo ""
echo ""

echo "Test 2: Get Statistics (60-minute window)"
echo "─────────────────────────────────────────"
curl -X GET "${BACKEND_URL}/api/live/stats/${DEVICE_ID}" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -H "Content-Type: application/json" | jq .
echo ""
echo ""

echo "Test 3: Get Time-Series (Heart Rate, Last 60 minutes)"
echo "──────────────────────────────────────────────────────"
curl -X GET "${BACKEND_URL}/api/live/timeseries/${DEVICE_ID}?metric=heart_rate&minutes=60" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -H "Content-Type: application/json" | jq .
echo ""
echo ""

echo "Test 4: Get Alerts (Critical Readings)"
echo "──────────────────────────────────────"
curl -X GET "${BACKEND_URL}/api/live/alerts/${DEVICE_ID}" \
  -H "Authorization: Bearer ${JWT_TOKEN}" \
  -H "Content-Type: application/json" | jq .
echo ""

echo "════════════════════════════════════════════════════════════"
