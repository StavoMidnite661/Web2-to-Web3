#!/bin/bash

# Web3 Bridge - Stripe Webhook Setup Script
echo "🚀 Setting up Stripe Virtual Card Webhook..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first:"
    echo "   https://nodejs.org/"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js and npm are installed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed successfully"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env file created. Please edit it with your actual Stripe credentials."
else
    echo "✅ .env file already exists"
fi

# Check if credentials are set
if grep -q "sk_test_" .env 2>/dev/null; then
    echo "✅ Stripe secret key found in .env"
else
    echo "⚠️  Please add your STRIPE_SECRET_KEY to .env file"
fi

if grep -q "whsec_" .env 2>/dev/null; then
    echo "✅ Stripe webhook secret found in .env"
else
    echo "⚠️  Please add your STRIPE_WEBHOOK_SECRET to .env file"
fi

echo ""
echo "🎯 Next Steps:"
echo "1. Edit .env file with your actual Stripe credentials"
echo "2. Deploy to Vercel: vercel --prod"
echo "3. Or deploy to Railway: railway deploy"
echo "4. Update Stripe webhook URL to your deployed endpoint"
echo ""
echo "For detailed instructions, see WEBHOOK_SETUP_STEPS.md"