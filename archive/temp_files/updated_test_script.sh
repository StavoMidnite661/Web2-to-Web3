#!/usr/bin/env bash

set -euo pipefail
# ====== Edit these values before running ======

PROJECT_URL="https://xdhlobkjomilnwjhoucx.supabase.co"

SERVICE_ROLE_KEY="REPLACE_WITH_SERVICE_ROLE_KEY"

USER_JWT="REPLACE_WITH_USER_JWT"

# Optional: user-run identifier to help locate DB rows

IDENTIFIER="testrun$(date +%s)"

# =============================================

FUNC_PATH="/functions/v1/generate-card"

# Build payload matching your Edge Function contract

PAYLOAD=$(cat <<JSON
{
  "walletAddress": "0xTEST${IDENTIFIER}",
  "blockchainTxHash": "0x${IDENTIFIER}abcdef1234567890abcdef1234567890abcdef",
  "amountWei": "1000000000000000000",
  "currency": "SOVR",
  "nonce": 1
}
JSON
)

echo "Starting automated tests for generate-card (payload matches Edge Function)"
echo

div() { 
echo; 
echo "--------------------------------------------------"; 
echo; }

# 1) Call as service_role
div
echo "1) Calling Edge Function as service_role (admin)"
echo "URL: ${PROJECT_URL}${FUNC_PATH}"
echo "Payload:"
echo "${PAYLOAD}"
echo

SERVICE_OUT=$(mktemp)
SERVICE_HDR=$(mktemp)
curl -sS -D "${SERVICE_HDR}" -o "${SERVICE_OUT}" -w "\n%{http_code}" \
  -X POST "${PROJECT_URL}${FUNC_PATH}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  --data-raw "${PAYLOAD}" \
  || true

# Extract body and status robustly
HTTP_CODE_SERVICE=$(tail -n1 "${SERVICE_OUT}" || true)
BODY_SERVICE=$(cat "${SERVICE_OUT}" | sed '$d' || true)

echo "HTTP status: ${HTTP_CODE_SERVICE}"
echo "Response headers:"
sed -n '1,200p' "${SERVICE_HDR}" || true
echo
echo "Response body:"
echo "${BODY_SERVICE}"

rm -f "${SERVICE_OUT}" "${SERVICE_HDR}"

# 2) Call as authenticated user
div
echo "2) Calling Edge Function as authenticated user (USER_JWT)"
echo "URL: ${PROJECT_URL}${FUNC_PATH}"
echo "Payload:"
echo "${PAYLOAD}"
echo

AUTH_OUT=$(mktemp)
AUTH_HDR=$(mktemp)
curl -sS -D "${AUTH_HDR}" -o "${AUTH_OUT}" -w "\n%{http_code}" \
  -X POST "${PROJECT_URL}${FUNC_PATH}" \
  -H "Authorization: Bearer ${USER_JWT}" \
  -H "Content-Type: application/json" \
  --data-raw "${PAYLOAD}" \
  || true

HTTP_CODE_AUTH=$(tail -n1 "${AUTH_OUT}" || true)
BODY_AUTH=$(cat "${AUTH_OUT}" | sed '$d' || true)

echo "HTTP status: ${HTTP_CODE_AUTH}"
echo "Response headers:"
sed -n '1,200p' "${AUTH_HDR}" || true
echo
echo "Response body:"
echo "${BODY_AUTH}"

rm -f "${AUTH_OUT}" "${AUTH_HDR}"

# 3) Optional DB verification via REST admin (requires SERVICE_ROLE_KEY)
div
echo "3) Optional DB verification via REST admin (public.virtual_cards & public.transactions)"
echo "This step uses the service_role key to query the REST API for rows created in the last 5 minutes"

read -p "Run DB verification now? (y/N) " run_verify
if [[ "${run_verify:-N}" =~ ^([yY][eE][sS]|[yY])$ ]]; then
  NOW_ISO=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  
  # BSD/macOS compatibility: try GNU date first, fallback to relative
  if SINCE_ISO=$(date -u -d '5 minutes ago' +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null); then
    : # success
  else
    SINCE_ISO=$(date -u -v -5M +"%Y-%m-%dT%H:%M:%SZ")
  fi

  echo "Checking rows created since ${SINCE_ISO} (UTC)"

  # Query virtual_cards table for a row with matching walletAddress or blockchainTxHash
  echo
  echo "Querying public.virtual_cards for wallet_address or tx_hash matching the payload"

  VC_URL="${PROJECT_URL}/rest/v1/virtual_cards?select=*&created_at=gt.${SINCE_ISO}&wallet_address=eq.0xTEST${IDENTIFIER}"

  echo "GET ${VC_URL}"
  curl -sS -X GET "${VC_URL}" \
    -H "apikey: ${SERVICE_ROLE_KEY}" \
    -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
    -H "Accept: application/json" \
    || echo "Failed to query virtual_cards"

  echo

  # Query transactions by blockchain_tx_hash if table exists
  echo "Querying public.transactions for blockchain_tx_hash matching the payload"
  TX_URL="${PROJECT_URL}/rest/v1/transactions?select=*&created_at=gt.${SINCE_ISO}&blockchain_tx_hash=eq.0x${IDENTIFIER}abcdef1234567890abcdef1234567890abcdef"

  echo "GET ${TX_URL}"
  curl -sS -X GET "${TX_URL}" \
    -H "apikey: ${SERVICE_ROLE_KEY}" \
    -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
    -H "Accept: application/json" \
    || echo "Failed to query transactions"

  echo
else
  echo "DB verification skipped."
fi

div
echo "Test script finished. Review outputs above."