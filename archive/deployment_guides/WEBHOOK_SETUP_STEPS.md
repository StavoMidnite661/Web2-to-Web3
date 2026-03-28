# How to Set Up Stripe Webhook Secret

## Step 1: Get Your Webhook Secret from Stripe Dashboard

### Go to Stripe Dashboard
1. Open your browser and go to: https://dashboard.stripe.com
2. Log in to your Stripe account

### Create a Webhook Endpoint
1. In the left sidebar, click **"Webhooks"**
2. Click **"Add endpoint"** button (top right)
3. In the "Endpoint URL" field, enter any temporary URL for now (we'll update it later):
   ```
   https://webhook.site/temp (or any placeholder)
   ```
4. Click **"Select events"**
5. Check these events:
   - ✅ `payment_intent.succeeded`
   - ✅ `charge.succeeded`
6. Click **"Add endpoint"**

### Get the Webhook Secret
1. Once created, click on your new webhook endpoint
2. Look for **"Signing secret"** section
3. Click **"Reveal"** next to the signing secret
4. Copy the secret - it looks like: `whsec_1234567890abcdef...`

## Step 2: Set Up Webhook Server

### Deploy Webhook Server
1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create your .env file:**
   ```bash
   cp .env.example .env
   ```

3. **Edit .env file with your credentials:**
   ```bash
   STRIPE_SECRET_KEY=sk_test_... (your actual secret key)
   STRIPE_WEBHOOK_SECRET=whsec_... (the secret you just copied)
   PORT=3000
   ```

4. **Deploy to a platform:**
   
   **Option A: Vercel**
   ```bash
   npm install -g vercel
   vercel --prod
   ```
   - Follow the prompts to deploy
   - Copy the deployment URL (e.g., https://your-app.vercel.app)

   **Option B: Railway**
   ```bash
   npm install -g @railway/cli
   railway login
   railway deploy
   ```
   - Copy the deployment URL from Railway dashboard

   **Option C: Render**
   - Go to https://render.com
   - Connect your GitHub repo
   - Set environment variables in Render dashboard

### Update Stripe Webhook URL
1. Go back to your Stripe Dashboard → Webhooks
2. Click on your webhook endpoint
3. Update the "Endpoint URL" to your deployed server URL:
   ```
   https://your-app.vercel.app/webhook
   ```
4. Click **"Save"**

## Step 3: Test the Integration

### Make a Test Transaction
1. Go to your Web3 Bridge DApp: https://5pc0dcoo9jys.space.minimax.io
2. Connect your MetaMask wallet
3. Make a small test purchase ($1-5 usdSOVR)
4. Watch for webhook logs in your deployed server

### Monitor Webhook Events
1. **Check your deployed server logs** - you should see:
   - "Webhook signature verification passed"
   - "Payment succeeded: pi_..."
   - "Virtual card created: ic_..."

2. **Check Stripe Dashboard**:
   - Go to Webhooks → Click your endpoint
   - See delivery status (should show ✅ green checkmarks)

3. **Check Stripe Issuing**:
   - Go to Issuing → Cards
   - New virtual cards should appear after each payment

## Alternative: Use Stripe CLI for Local Testing

If you want to test locally before deploying:

1. **Install Stripe CLI:**
   ```bash
   # Download from: https://stripe.com/docs/stripe-cli
   ```

2. **Run webhook server locally:**
   ```bash
   node stripe-webhook-server.js
   ```

3. **Forward webhook events:**
   ```bash
   stripe listen --forward-to localhost:3000/webhook
   ```

4. **Copy the webhook secret** from the CLI output and add to .env file

## Troubleshooting

### Common Issues:
1. **Webhook signature verification failed** → Wrong webhook secret
2. **404 Not Found** → Wrong endpoint URL
3. **Connection timeout** → Server is not running
4. **Virtual cards not created** → Check Stripe Issuing API permissions

### Debug Steps:
1. Check server logs for error messages
2. Verify webhook secret matches exactly
3. Test with Stripe CLI before deploying
4. Ensure webhook URL is publicly accessible

## Next Steps After Setup
Once you have the webhook working:
1. ✅ Blockchain transaction works
2. ✅ Stripe webhook receives events
3. ✅ Virtual cards are generated
4. ❓ Need to store card records in database

Would you like me to complete the database storage integration once the webhook is working?