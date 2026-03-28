#!/bin/bash

# Database status check script
# Replace PLACEHOLDERS with your actual values

# ====== CONFIGURE THESE ======
PROJECT_URL="https://xdhlobkjomilnwjhoucx.supabase.co"
SERVICE_ROLE_KEY="REPLACE_WITH_SERVICE_ROLE_KEY"
# =============================

echo "🔍 Checking database status..."
echo

# 1. Check if tables exist
echo "📋 Checking table existence..."
echo

echo "🔹 Checking users table:"
curl -s -X GET "${PROJECT_URL}/rest/v1/users?select=table_name" \
  -H "apikey: ${SERVICE_ROLE_KEY}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  || echo "❌ Users table query failed"

echo
echo "🔹 Checking transactions table:"
curl -s -X GET "${PROJECT_URL}/rest/v1/transactions?select=table_name" \
  -H "apikey: ${SERVICE_ROLE_KEY}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  || echo "❌ Transactions table query failed"

echo
echo "🔹 Checking bridge_events table:"
curl -s -X GET "${PROJECT_URL}/rest/v1/bridge_events?select=table_name" \
  -H "apikey: ${SERVICE_ROLE_KEY}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  || echo "❌ Bridge events table query failed"

echo
echo "🔹 Checking virtual_cards table:"
curl -s -X GET "${PROJECT_URL}/rest/v1/virtual_cards?select=table_name" \
  -H "apikey: ${SERVICE_ROLE_KEY}" \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  || echo "❌ Virtual cards table query failed"

echo
echo "📊 Database status check completed!"
echo

echo "💡 If any table queries failed, run the database setup SQL from the deployment guide."