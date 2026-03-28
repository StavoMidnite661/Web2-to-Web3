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
        // Get request data
        const { walletAddress, blockchainTxHash, amountWei, currency, nonce } = await req.json();

        if (!walletAddress || !blockchainTxHash || !amountWei) {
            throw new Error('Missing required parameters');
        }

        // Get environment variables
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        // Convert wei to USD based on currency type
        let amountUsd;
        if (currency === 'SOVR') {
            // SOVR is a stablecoin, 1:1 with USD
            amountUsd = parseFloat(amountWei) / 1e18; // Convert from wei to units, assuming 18 decimals
        } else {
            // For ETH and other tokens, use current market price
            const ethPrice = 4200; // Current ETH price (Nov 2025)
            amountUsd = (parseFloat(amountWei) / 1e18) * ethPrice;
        }

        // Check or create user
        let userId;
        const checkUserResponse = await fetch(
            `${supabaseUrl}/rest/v1/users?wallet_address=eq.${walletAddress}`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json'
                }
            }
        );

        const existingUsers = await checkUserResponse.json();

        if (existingUsers && existingUsers.length > 0) {
            userId = existingUsers[0].id;
        } else {
            // Create new user
            const createUserResponse = await fetch(
                `${supabaseUrl}/rest/v1/users`,
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=representation'
                    },
                    body: JSON.stringify({
                        wallet_address: walletAddress
                    })
                }
            );

            const newUsers = await createUserResponse.json();
            userId = newUsers[0].id;
        }

        // Create transaction record
        const txResponse = await fetch(
            `${supabaseUrl}/rest/v1/transactions`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({
                    user_id: userId,
                    blockchain_tx_hash: blockchainTxHash,
                    amount_wei: amountWei,
                    amount_usd: amountUsd.toFixed(2),
                    currency: currency || 'ETH',
                    nonce: nonce || 0,
                    status: 'processing'
                })
            }
        );

        if (!txResponse.ok) {
            const errorText = await txResponse.text();
            throw new Error(`Transaction creation failed: ${errorText}`);
        }

        const transactionData = await txResponse.json();
        const transactionId = transactionData[0].id;

        // Log bridge event
        await fetch(
            `${supabaseUrl}/rest/v1/bridge_events`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    event_type: 'CARD_GENERATION_REQUEST',
                    user_id: userId,
                    transaction_id: transactionId,
                    blockchain_data: {
                        tx_hash: blockchainTxHash,
                        amount_wei: amountWei,
                        wallet_address: walletAddress
                    },
                    status: 'processing'
                })
            }
        );

        // Generate Stripe virtual card
        let stripeCardData = null;
        if (stripeSecretKey) {
            try {
                // Create cardholder first - using minimal required fields for test mode
                const cardholderResponse = await fetch(
                    'https://api.stripe.com/v1/issuing/cardholders',
                    {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${stripeSecretKey}`,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        },
                        body: new URLSearchParams({
                            'type': 'individual',
                            'name': `Web3 User ${walletAddress.slice(0, 6)}`,
                            // Use wallet address as email for uniqueness in test mode
                            'email': `${walletAddress.toLowerCase()}@wallet.test`
                        })
                    }
                );

                const cardholder = await cardholderResponse.json();

                // Log detailed Stripe response for debugging
                console.log('Stripe cardholder response:', cardholder);

                if (!cardholder.id) {
                    const errorMsg = cardholder.error?.message || cardholder.message || 'Unknown Stripe error';
                    throw new Error(`Failed to create cardholder: ${errorMsg}`);
                }

                // Create virtual card
                const spendingLimit = Math.floor(amountUsd * 100); // Convert to cents

                const cardResponse = await fetch(
                    'https://api.stripe.com/v1/issuing/cards',
                    {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${stripeSecretKey}`,
                            'Content-Type': 'application/x-www-form-urlencoded'
                        },
                        body: new URLSearchParams({
                            'cardholder': cardholder.id,
                            'currency': 'usd',
                            'type': 'virtual',
                            'status': 'active',
                            'spending_controls[spending_limits][0][amount]': spendingLimit.toString(),
                            'spending_controls[spending_limits][0][interval]': 'all_time'
                        })
                    }
                );

                const card = await cardResponse.json();

                if (card.id) {
                    stripeCardData = card;

                    // Save virtual card to database
                    await fetch(
                        `${supabaseUrl}/rest/v1/virtual_cards`,
                        {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${serviceRoleKey}`,
                                'apikey': serviceRoleKey,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                wallet_address: walletAddress,
                                blockchain_tx_hash: blockchainTxHash,
                                stripe_card_id: card.id,
                                stripe_cardholder_id: cardholder.id,
                                amount_usd: amountUsd.toFixed(2),
                                currency: 'usd',
                                nonce: nonce || 0,
                                status: card.status || 'active'
                            })
                        }
                    );

                    // Update transaction status
                    await fetch(
                        `${supabaseUrl}/rest/v1/transactions?id=eq.${transactionId}`,
                        {
                            method: 'PATCH',
                            headers: {
                                'Authorization': `Bearer ${serviceRoleKey}`,
                                'apikey': serviceRoleKey,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                status: 'completed',
                                stripe_card_id: card.id,
                                confirmed_at: new Date().toISOString()
                            })
                        }
                    );

                    // Log success event
                    await fetch(
                        `${supabaseUrl}/rest/v1/bridge_events`,
                        {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${serviceRoleKey}`,
                                'apikey': serviceRoleKey,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                event_type: 'CARD_GENERATED',
                                user_id: userId,
                                transaction_id: transactionId,
                                stripe_data: {
                                    card_id: card.id,
                                    cardholder_id: cardholder.id,
                                    spending_limit: spendingLimit
                                },
                                status: 'success'
                            })
                        }
                    );
                }
            } catch (stripeError) {
                console.error('Stripe error:', stripeError);
                // Update transaction with error
                await fetch(
                    `${supabaseUrl}/rest/v1/transactions?id=eq.${transactionId}`,
                    {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            status: 'failed',
                            metadata: { error: stripeError.message }
                        })
                    }
                );

                // Log error event
                await fetch(
                    `${supabaseUrl}/rest/v1/bridge_events`,
                    {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            event_type: 'CARD_GENERATION_FAILED',
                            user_id: userId,
                            transaction_id: transactionId,
                            status: 'error',
                            error_message: stripeError.message
                        })
                    }
                );
            }
        }

        return new Response(JSON.stringify({
            data: {
                success: true,
                transactionId: transactionId,
                userId: userId,
                stripeCard: stripeCardData ? {
                    id: stripeCardData.id,
                    status: stripeCardData.status,
                    last4: stripeCardData.last4
                } : null,
                message: stripeCardData
                    ? 'Virtual card generated successfully'
                    : 'Transaction recorded (Stripe key not configured)'
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Generate card error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'CARD_GENERATION_FAILED',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
