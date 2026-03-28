#!/usr/bin/env bash
set -euo pipefail

# ====== Edit these values before running ======
PROJECT_URL="https://xdhlobkjomilnwjhoucx.supabase.co"
SERVICE_ROLE_KEY="REPLACE_WITH_SERVICE_ROLE_KEY"
USER_JWT="REPLACE_WITH_USER_JWT"

# Optional: user identifier to help locate DB rows
IDENTIFIER="test-run-$(date +%s)"

# =============================================

FUNC_PATH="/functions/v1/generate-card"

# Example payload — adjust fields to match your function contract
PAYLOAD=$(cat <<JSON
{
  "user_id": "${IDENTIFIER}",
  "wallet_address": "0xTEST${IDENTIFIER}",
  "card_type": "virtual",
  "metadata": { "note": "automated test ${IDENTIFIER}" }
}
JSON
)

echo "Starting automated tests for generate-card"
echo

# Helper to print divider
div() { 
echo; 
echo "--------------------------------------------------"; 
echo; 
}

# 1) Call as service_role
div
echo "1) Calling Edge Function as service_role (admin)"
echo "URL: ${PROJECT_URL}${FUNC_PATH}"
echo "Payload:"
echo "${PAYLOAD}"
echo

SERVICE_RESP=$(mktemp)
SERVICE_HEADERS=$(mktemp)
curl -sS -D "${SERVICE_HEADERS}" -o "${SERVICE_RESP}" -w "\n%{http_code}" \
  -X POST "${PROJECT_URL}${FUNC_PATH}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  --data-raw "${PAYLOAD}" \
  || true

HTTP_CODE=$(tail -n1 "${SERVICE_RESP}" | tr -d '\r\n' || true)
BODY=$(cat "${SERVICE_RESP}" | sed '$d' || true)

echo "HTTP status: ${HTTP_CODE}"
echo "Response headers:"
sed -n '1,200p' "${SERVICE_HEADERS}" || true
echo
echo "Response body:"
echo "${BODY}"

rm -f "${SERVICE_RESP}" "${SERVICE_HEADERS}"

# 2) Call as authenticated user
div
echo "2) Calling Edge Function as authenticated user (USER_JWT)"
echo "URL: ${PROJECT_URL}${FUNC_PATH}"
echo "Payload:"
echo "${PAYLOAD}"
echo

AUTH_RESP=$(mktemp)
AUTH_HEADERS=$(mktemp)
curl -sS -D "${AUTH_HEADERS}" -o "${AUTH_RESP}" -w "\n%{http_code}" \
  -X POST "${PROJECT_URL}${FUNC_PATH}" \
  -H "Authorization: Bearer ${USER_JWT}" \
  -H "Content-Type: application/json" \
  --data-raw "${PAYLOAD}" \
  || true

HTTP_CODE_AUTH=$(tail -n1 "${AUTH_RESP}" | tr -d '\r\n' || true)
BODY_AUTH=$(cat "${AUTH_RESP}" | sed '$d' || true)

echo "HTTP status: ${HTTP_CODE_AUTH}"
echo "Response headers:"
sed -n '1,200p' "${AUTH_HEADERS}" || true
echo
echo "Response body:"
echo "${BODY_AUTH}"

rm -f "${AUTH_RESP}" "${AUTH_HEADERS}"

# 3) Optional DB verification via REST admin (requires SERVICE_ROLE_KEY)
div
echo "3) Optional DB verification via REST admin (public.virtual_cards & public.transactions)"
echo "This step uses the service_role key to query the REST API for rows created in the last 5 minutes"

read -p "Run DB verification now? (y/N) " run_verify
if [[ "${run_verify:-N}" =~ ^([yY][eE][sS]|[yY])$ ]]; then
  NOW_ISO=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  SINCE_ISO=$(date -u -d '5 minutes ago' +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date -u -v -5M +"%Y-%m-%dT%H:%M:%SZ")
  
  echo "Checking rows created since ${SINCE_ISO} (UTC)"

  # Query virtual_cards
  echo
  echo "Querying public.virtual_cards for identifier '${IDENTIFIER}'"
  VC_URL="${PROJECT_URL}/rest/v1/virtual_cards?select=*&created_at=gt.${SINCE_ISO}&user_id=eq.${IDENTIFIER}"

  echo "GET ${VC_URL}"
  curl -sS -X GET "${VC_URL}" \
    -H "apikey: ${SERVICE_ROLE_KEY}" \
    -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
    -H "Accept: application/json" \
    || echo "Failed to query virtual_cards"

  echo

  # Query transactions (if table exists)
  echo "Querying public.transactions for identifier '${IDENTIFIER}'"
  TX_URL="${PROJECT_URL}/rest/v1/transactions?select=*&created_at=gt.${SINCE_ISO}&metadata->>note=eq.automated test ${IDENTIFIER}"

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
echo "Test completed. Review the HTTP statuses and response bodies above."