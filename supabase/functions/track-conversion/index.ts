/**
 * SOVR Bridge Conversion Tracker
 * 
 * Edge function to track and log SOVR to ETH conversions
 * Handles conversion recording, compliance logging, and status updates
 */

Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        const {
            wallet,
            sovrAmount,
            ethAmount,
            txHash,
            conversionType = 'manual',
            gasFee = 0,
            slippage = 0
        } = await req.json();

        if (!wallet || !sovrAmount || !ethAmount || !txHash) {
            throw new Error('Missing required fields: wallet, sovrAmount, ethAmount, txHash');
        }

        // Calculate USD value (assuming SOVR is 1:1 with USD)
        const usdAmount = parseFloat(sovrAmount);

        // Insert conversion record
        const conversionResponse = await fetch(`${supabaseUrl}/rest/v1/sovr_conversions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                user_wallet: wallet,
                sovr_amount: sovrAmount,
                eth_amount: ethAmount,
                tx_hash: txHash,
                status: 'completed',
                conversion_type: conversionType,
                gas_fee: gasFee,
                slippage_percent: slippage,
                completed_at: new Date().toISOString()
            })
        });

        if (!conversionResponse.ok) {
            const errorText = await conversionResponse.text();
            throw new Error(`Failed to record conversion: ${errorText}`);
        }

        const conversionData = await conversionResponse.json();
        const conversionId = conversionData[0].id;

        // Log for compliance (Travel Rule threshold: $3,000)
        if (usdAmount >= 3000) {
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
                    log_type: 'travel_rule_threshold',
                    amount_usd: usdAmount,
                    metadata: {
                        tx_hash: txHash,
                        sovr_amount: sovrAmount,
                        eth_amount: ethAmount,
                        note: 'Conversion exceeds $3,000 USD Travel Rule threshold'
                    }
                })
            });
        }

        // Create balance snapshot
        await fetch(`${supabaseUrl}/rest/v1/balance_snapshots`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                user_wallet: wallet,
                sovr_balance: 0, // Would fetch actual balance from contract
                eth_balance: ethAmount,
                usd_value: usdAmount,
                snapshot_at: new Date().toISOString()
            })
        });

        return new Response(JSON.stringify({
            data: {
                conversionId,
                status: 'success',
                message: 'Conversion tracked successfully',
                complianceLogged: usdAmount >= 3000
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Conversion tracking error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'CONVERSION_TRACKING_FAILED',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
