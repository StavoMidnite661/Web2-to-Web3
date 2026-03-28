# Quick Deployment Checklist

## ✅ Pre-Deployment Ready
- [ ] Stripe Secret Key obtained
- [ ] Stripe Webhook Secret: `whsec_4m2PLnshHd5KvqfBjM76XcNCj7Hg63ne`
- [ ] Supabase Project: https://xdhlobkjomilnwjhoucx.supabase.co
- [ ] Edge Function code ready: 332 lines
- [ ] Database migration ready: virtual_cards table

## ✅ Step 1: Database Setup
- [ ] Access Supabase Dashboard
- [ ] Navigate to SQL Editor
- [ ] Run virtual_cards table migration
- [ ] Verify table appears in Table Editor

## ✅ Step 2: Edge Function Deployment
- [ ] Navigate to Edge Functions
- [ ] Create new function named "generate-card"
- [ ] Copy-paste Edge Function code (332 lines)
- [ ] Deploy function successfully

## ✅ Step 3: Environment Variables
- [ ] `STRIPE_SECRET_KEY` → [your Stripe secret]
- [ ] `STRIPE_WEBHOOK_SECRET` → `whsec_4m2PLnshHd5KvqfBjM76XcNCj7Hg63ne`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` → (auto-set)
- [ ] `SUPABASE_URL` → (auto-set)

## ✅ Step 4: Testing
- [ ] Test Edge Function with sample data
- [ ] Verify successful response
- [ ] Test frontend usdSOVR payment
- [ ] Confirm virtual card generation

## 🎯 Success: Virtual Card System Active!

After completion, users can:
- Send usdSOVR tokens on Base Network
- Receive Stripe virtual cards automatically
- Use cards at Instacart, Walmart, Amazon