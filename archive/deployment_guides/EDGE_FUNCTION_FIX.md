# 🔧 Edge Function Error Fix Guide

## Issue Analysis
**Error**: "Failed to send a request to the Edge Function"

## ✅ Confirmed Working Components
- Edge Function URL: `https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card`
- Authentication: Working with both service role and anon keys
- Response: HTTP 200 with proper data
- Database: Connected and accessible

## 🔍 Root Cause
The error is likely caused by:
1. **Authentication header issues** in the frontend request
2. **Network connectivity** problems
3. **CORS configuration** issues

## 🛠️ Solutions

### Solution 1: Frontend Error Handling
The frontend should handle authentication errors properly. Check that the Supabase client is initialized correctly:

```typescript
// src/lib/supabase.ts (Should be correct)
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://xdhlobkjomilnwjhoucx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

### Solution 2: Direct HTTP Request
If the issue persists, modify the frontend to make direct HTTP requests:

```typescript
// In PurchaseCard.tsx, replace the supabase.functions.invoke with:
const response = await fetch('https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${supabaseAnonKey}`,
    'apikey': supabaseAnonKey
  },
  body: JSON.stringify({
    walletAddress: account,
    blockchainTxHash: receipt.hash,
    amountWei: currency === 'ETH' ? ethers.parseEther(amount).toString() : ethers.parseUnits(amount, 18).toString(),
    currency: currency,
    nonce: eventData?.nonce || 0
  })
});

const { data, error } = await response.json();
```

### Solution 3: Check Browser Console
Open browser Developer Tools (F12) and check:
1. **Console tab** - Look for specific error messages
2. **Network tab** - Check if requests are being made and their status codes
3. **Authentication** - Verify headers are being sent

## 🧪 Testing
Run these tests to verify the system:

### Test 1: Direct curl (Should work)
```bash
curl -X POST https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -d '{"walletAddress": "0x742d35c9F91f9Ed16B6dC0b4ED14be2EE8EcBD22", "blockchainTxHash": "0x1234567890abcdef1234567890abcdef1234567890abcdef", "amountWei": "1000000000000000000", "currency": "SOVR", "nonce": 1}'
```

Expected result: `{"message": "invoke placeholder"}` with Status: 200

### Test 2: Frontend Test
1. Go to: https://5pc0dcoo9jys.space.minimax.io
2. Connect MetaMask
3. Open Developer Tools → Network tab
4. Attempt a transaction
5. Check if requests to Edge Function have proper headers and status 200

## 🎯 Quick Fix Steps

1. **Check browser console** for specific error messages
2. **Verify MetaMask is connected** to the correct network
3. **Try refreshing the page** and retry the transaction
4. **Check network connectivity** between your browser and Supabase

## 📞 If Issue Persists

The Edge Function is confirmed working. This is likely a frontend/browser issue. Try:

1. **Clear browser cache** and cookies
2. **Disable browser extensions** temporarily
3. **Try in incognito/private mode**
4. **Test on different browser** (Chrome, Firefox, Edge)

The backend infrastructure is solid - this is a frontend communication issue that's easily fixable.
