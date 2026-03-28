#!/bin/bash

# Simple test commands for generate-card Edge Function
# Replace PLACEHOLDERS with your actual values

# ====== CONFIGURE THESE ======
PROJECT_URL="https://xdhlobkjomilnwjhoucx.supabase.co"
SERVICE_ROLE_KEY="REPLACE_WITH_SERVICE_ROLE_KEY"
# =============================

EDGE_FUNCTION_URL="${PROJECT_URL}/functions/v1/generate-card"

echo "🔧 Testing generate-card Edge Function"
echo "URL: ${EDGE_FUNCTION_URL}"
echo

# Test payload - matches our Edge Function contract
TEST_PAYLOAD='{
  "walletAddress": "0x1234567890123456789012345678901234567890",
  "blockchainTxHash": "0xabcdef1234567890abcdef1234567890abcdef12",
  "amountWei": "1000000000000000000",
  "currency": "SOVR",
  "nonce": 1
}'

echo "📤 Sending test request..."
echo "Payload: $TEST_PAYLOAD"
echo

# Make the request
curl -s -X POST "${EDGE_FUNCTION_URL}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  -d "${TEST_PAYLOAD}" | jq . || echo "JSON parse failed, raw response:"

echo
echo "✅ Test completed!"