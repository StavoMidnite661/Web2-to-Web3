#!/bin/bash

# Simple Edge Function Test
PROJECT_URL="https://xdhlobkjomilnwjhoucx.supabase.co"
ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMxNzU3MDYsImV4cCI6MjA3ODc1MTcwNn0.TvoSAP0KPdSkR0AtYImJ_SWpX94BjWrzLRnns8ItyUc"
SERVICE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzE3NTcwNiwiZXhwIjoyMDc4NzUxNzA2fQ.OIJEkdKivDCEjgvmqimSRRFLGyHrPQq2sc24JEwndxE"

echo "Testing Edge Function: generate-card"
echo "Project URL: $PROJECT_URL"
echo

# Create test payload
PAYLOAD='{"walletAddress":"0xTEST123","blockchainTxHash":"0x123abcdef1234567890abcdef1234567890abcdef","amountWei":"1000000000000000000","currency":"SOVR","nonce":1}'

echo "Test 1: Anonymous access (should be rejected or fail)"
echo "=================================================="
curl -s -w "HTTP Status: %{http_code}\n" \
  -X POST "$PROJECT_URL/functions/v1/generate-card" \
  -H "Authorization: Bearer $ANON_KEY" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
echo

echo "Test 2: Service role access (should work if function is properly implemented)"
echo "==========================================================================="
curl -s -w "HTTP Status: %{http_code}\n" \
  -X POST "$PROJECT_URL/functions/v1/generate-card" \
  -H "Authorization: Bearer $SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
echo

echo "Test completed."