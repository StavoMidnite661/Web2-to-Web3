// Test Script for Virtual Card System
// Run this in your browser console after deploying the backend

const TEST_CONFIG = {
    supabaseUrl: 'https://xdhlobkjomilnwjhoucx.supabase.co',
    functionUrl: 'https://xdhlobkjomilnwjhoucx.supabase.co/functions/v1/generate-card',
    testData: {
        walletAddress: '0x1234567890123456789012345678901234567890',
        blockchainTxHash: '0xabcdef1234567890abcdef1234567890abcdef12',
        amountWei: '1000000000000000000', // 1 SOVR
        currency: 'SOVR',
        nonce: 1
    }
};

async function testVirtualCardSystem() {
    console.log('🧪 Testing Virtual Card System...');
    console.log('📡 Function URL:', TEST_CONFIG.functionUrl);
    
    try {
        // Test Edge Function directly
        console.log('\n1️⃣ Testing Edge Function...');
        const response = await fetch(TEST_CONFIG.functionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(TEST_CONFIG.testData)
        });
        
        const result = await response.json();
        console.log('✅ Edge Function Response:', result);
        
        if (response.ok && result.data?.success) {
            console.log('🎉 SUCCESS: Edge function works!');
            console.log('📋 Transaction ID:', result.data.transactionId);
            console.log('👤 User ID:', result.data.userId);
            if (result.data.stripeCard) {
                console.log('💳 Stripe Card ID:', result.data.stripeCard.id);
                console.log('💳 Card Status:', result.data.stripeCard.status);
                console.log('💳 Card Last 4:', result.data.stripeCard.last4);
            }
        } else {
            console.log('❌ FAILED: Edge function error');
            console.log('Error:', result.error);
        }
        
    } catch (error) {
        console.log('❌ FAILED: Network error');
        console.log('Error:', error.message);
    }
}

// Instructions for user
console.log(`
🚀 Virtual Card System Test Instructions:

1. ✅ Complete manual deployment first (see MANUAL_DEPLOYMENT_INSTRUCTIONS.md)
2. ✅ Set STRIPE_SECRET_KEY environment variable
3. ✅ Set STRIPE_WEBHOOK_SECRET environment variable  
4. ✅ Test Edge Function in Supabase dashboard
5. ✅ Then run this test script in your browser console

📝 To test:
1. Open https://5pc0dcoo9jys.space.minimax.io
2. Open browser developer tools (F12)
3. Go to Console tab
4. Copy-paste this entire file content
5. Call: testVirtualCardSystem()

🎯 Expected: Success message with transaction ID and Stripe card details
❌ If error: Check Edge Function logs in Supabase dashboard
`);

// Export for manual testing
window.testVirtualCardSystem = testVirtualCardSystem;