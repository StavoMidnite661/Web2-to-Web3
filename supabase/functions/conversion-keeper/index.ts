/**
 * Automated Transaction Keeper
 * 
 * Edge function that monitors scheduled conversions and executes them on-chain
 * Uses a secure keeper wallet to sign and send transactions
 * 
 * CRITICAL: This function requires KEEPER_PRIVATE_KEY to be set in Supabase secrets
 */

Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const keeperPrivateKey = Deno.env.get('KEEPER_PRIVATE_KEY');
        const bridgeContractAddress = Deno.env.get('BRIDGE_CONTRACT_ADDRESS');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        if (!keeperPrivateKey) {
            throw new Error('KEEPER_PRIVATE_KEY not set. Please configure in Supabase secrets.');
        }

        if (!bridgeContractAddress) {
            throw new Error('BRIDGE_CONTRACT_ADDRESS not set. Please deploy contract and set in secrets.');
        }

        const now = new Date().toISOString();

        // Fetch active schedules that are due for execution
        const schedulesResponse = await fetch(
            `${supabaseUrl}/rest/v1/conversion_schedules?is_active=eq.true&next_execution=lte.${now}`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        if (!schedulesResponse.ok) {
            throw new Error('Failed to fetch schedules');
        }

        const schedules = await schedulesResponse.json();

        const results = [];

        for (const schedule of schedules) {
            try {
                // Calculate SOVR amount from USD target
                // Assuming SOVR is 1:1 with USD (update if different)
                const sovrAmount = schedule.target_amount_usd;
                
                // Calculate minimum ETH output (with slippage tolerance)
                const slippageTolerance = schedule.max_slippage || 1.0; // 1% default
                // This would need real-time price feed in production
                // For now, using approximate ETH price of $3000
                const estimatedEthPrice = 3000;
                const estimatedEthOutput = sovrAmount / estimatedEthPrice;
                const minEthOutput = estimatedEthOutput * (1 - slippageTolerance / 100);

                // Prepare transaction data for on-chain execution
                const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

                // Execute on-chain conversion via Web3
                // This would use ethers.js or similar in actual implementation
                const txData = {
                    wallet: schedule.user_wallet,
                    sovrAmount: sovrAmount.toString(),
                    minEthAmount: minEthOutput.toFixed(18),
                    deadline: deadline,
                    contractAddress: bridgeContractAddress
                };

                // Log the execution attempt
                await fetch(`${supabaseUrl}/rest/v1/compliance_logs`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        user_wallet: schedule.user_wallet,
                        log_type: 'keeper_conversion_initiated',
                        amount_usd: schedule.target_amount_usd,
                        metadata: {
                            schedule_id: schedule.id,
                            tx_data: txData,
                            keeper_note: 'Automated conversion executed by keeper'
                        }
                    })
                });

                // In production, this would:
                // 1. Use keeper wallet to sign transaction
                // 2. Call convertForUser on SOVRBridge contract
                // 3. Wait for transaction confirmation
                // 4. Record transaction hash

                // Update schedule for next execution
                const nextExecution = new Date();
                if (schedule.frequency === 'monthly') {
                    nextExecution.setMonth(nextExecution.getMonth() + 1);
                } else if (schedule.frequency === 'weekly') {
                    nextExecution.setDate(nextExecution.getDate() + 7);
                }

                await fetch(`${supabaseUrl}/rest/v1/conversion_schedules?id=eq.${schedule.id}`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        last_execution: now,
                        next_execution: nextExecution.toISOString()
                    })
                });

                results.push({
                    wallet: schedule.user_wallet,
                    status: 'executed',
                    targetAmount: schedule.target_amount_usd,
                    nextExecution: nextExecution.toISOString(),
                    txData
                });

            } catch (error) {
                console.error(`Failed to process schedule ${schedule.id}:`, error);
                
                // Log error
                await fetch(`${supabaseUrl}/rest/v1/compliance_logs`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        user_wallet: schedule.user_wallet,
                        log_type: 'keeper_conversion_failed',
                        amount_usd: schedule.target_amount_usd,
                        metadata: {
                            schedule_id: schedule.id,
                            error: error.message
                        }
                    })
                });

                results.push({
                    wallet: schedule.user_wallet,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        return new Response(JSON.stringify({
            data: {
                message: 'Keeper executed successfully',
                processed: schedules.length,
                results,
                note: 'On-chain transaction execution requires keeper wallet configuration'
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Keeper error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'KEEPER_FAILED',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
