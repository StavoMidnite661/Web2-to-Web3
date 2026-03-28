/**
 * Coinbase Card Funding Integration
 * 
 * Edge function to transfer ETH to Coinbase account for card funding
 * Uses Coinbase Advanced Trade API or direct deposit
 * 
 * CRITICAL: Requires COINBASE_API_KEY and COINBASE_API_SECRET in Supabase secrets
 */

Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const coinbaseApiKey = Deno.env.get('COINBASE_API_KEY');
        const coinbaseApiSecret = Deno.env.get('COINBASE_API_SECRET');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        if (!coinbaseApiKey || !coinbaseApiSecret) {
            throw new Error('Coinbase API credentials not configured. Please set COINBASE_API_KEY and COINBASE_API_SECRET.');
        }

        const {
            conversionId,
            wallet,
            ethAmount,
            coinbaseDepositAddress
        } = await req.json();

        if (!conversionId || !wallet || !ethAmount) {
            throw new Error('Missing required fields: conversionId, wallet, ethAmount');
        }

        // Step 1: Get Coinbase deposit address
        // In production, this would call Coinbase API to get user's ETH deposit address
        let depositAddress = coinbaseDepositAddress;
        
        if (!depositAddress) {
            // Call Coinbase API to get deposit address
            // GET /v2/accounts/:account_id/addresses
            // This is a placeholder - actual implementation requires Coinbase SDK
            
            throw new Error('Coinbase deposit address required. Please provide coinbaseDepositAddress or configure Coinbase API integration.');
        }

        // Step 2: Calculate USD value (for card funding)
        // In production, get real-time ETH price
        const ethPriceUSD = 3000; // Placeholder - use real price feed
        const usdAmount = parseFloat(ethAmount) * ethPriceUSD;

        // Step 3: Record funding event
        const fundingResponse = await fetch(`${supabaseUrl}/rest/v1/card_funding_events`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                conversion_id: conversionId,
                eth_amount: ethAmount,
                usd_amount: usdAmount,
                funding_status: 'pending',
                created_at: new Date().toISOString()
            })
        });

        if (!fundingResponse.ok) {
            const errorText = await fundingResponse.text();
            throw new Error(`Failed to record funding event: ${errorText}`);
        }

        const fundingData = await fundingResponse.json();
        const fundingEventId = fundingData[0].id;

        // Step 4: Execute transfer to Coinbase
        // This would involve:
        // A) Direct on-chain transfer to Coinbase deposit address, OR
        // B) Using Coinbase API to credit account

        // Option A: Direct transfer (user must execute from their wallet)
        const transferInstructions = {
            method: 'direct_transfer',
            from: wallet,
            to: depositAddress,
            amount: ethAmount,
            network: 'base',
            note: 'Transfer ETH to your Coinbase deposit address to fund card'
        };

        // Option B: Coinbase API (if user has authorized OAuth)
        // This would require Coinbase OAuth integration
        // POST /v2/accounts/:account_id/transactions with type: 'send'

        // Log compliance
        await fetch(`${supabaseUrl}/rest/v1/compliance_logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                user_wallet: wallet,
                conversion_id: conversionId,
                log_type: 'card_funding_initiated',
                amount_usd: usdAmount,
                metadata: {
                    eth_amount: ethAmount,
                    deposit_address: depositAddress,
                    funding_event_id: fundingEventId,
                    method: 'pending_user_transfer'
                }
            })
        });

        // Update funding event status
        await fetch(`${supabaseUrl}/rest/v1/card_funding_events?id=eq.${fundingEventId}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                funding_status: 'awaiting_transfer'
            })
        });

        return new Response(JSON.stringify({
            data: {
                fundingEventId,
                status: 'instructions_generated',
                transferInstructions,
                message: 'Transfer ETH to Coinbase deposit address to fund your card',
                instructions: [
                    '1. Copy your Coinbase ETH deposit address (Base network)',
                    `2. Send ${ethAmount} ETH from your wallet to that address`,
                    '3. ETH will appear in your Coinbase account',
                    '4. Use Coinbase Card to spend from your ETH balance',
                    '5. Coinbase automatically converts ETH to USD when spending'
                ],
                note: 'Full automatic funding requires Coinbase OAuth integration'
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Card funding error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'CARD_FUNDING_FAILED',
                message: error.message,
                instructions: 'Manual transfer required: Send ETH to your Coinbase deposit address'
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
