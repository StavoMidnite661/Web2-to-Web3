#!/bin/bash

# Quick deploy script for common platforms

echo "🚀 Deploying Webhook Server..."

# Check if vercel CLI is installed
if command -v vercel &> /dev/null; then
    echo "✅ Vercel CLI found"
    echo "📤 Deploying to Vercel..."
    vercel --prod
    
    if [ $? -eq 0 ]; then
        echo "🎉 Deployed to Vercel!"
        echo "📋 Next steps:"
        echo "1. Copy the deployment URL"
        echo "2. Go to Stripe Dashboard → Webhooks"
        echo "3. Update your webhook endpoint URL"
        echo "4. Test with a small payment"
    else
        echo "❌ Vercel deployment failed"
    fi
# Check if railway CLI is installed
elif command -v railway &> /dev/null; then
    echo "✅ Railway CLI found"
    echo "📤 Deploying to Railway..."
    railway deploy
    
    if [ $? -eq 0 ]; then
        echo "🎉 Deployed to Railway!"
        echo "📋 Next steps:"
        echo "1. Copy the deployment URL from Railway dashboard"
        echo "2. Go to Stripe Dashboard → Webhooks"
        echo "3. Update your webhook endpoint URL"
        echo "4. Test with a small payment"
    else
        echo "❌ Railway deployment failed"
    fi
else
    echo "⚠️  No deployment CLI found"
    echo ""
    echo "Please install one of these:"
    echo "- Vercel: npm install -g vercel"
    echo "- Railway: npm install -g @railway/cli"
    echo ""
    echo "Or manually upload the files to:"
    echo "- Vercel: https://vercel.com"
    echo "- Railway: https://railway.app"
    echo "- Render: https://render.com"
fi