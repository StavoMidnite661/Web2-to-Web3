Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const payload = await req.json();
        console.log('Stripe webhook received:', payload.type);

        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        // Handle different Stripe event types
        if (payload.type === 'issuing_authorization.request') {
            // Real-time authorization request (must respond within 2 seconds)
            const authorization = payload.data.object;
            
            // Check card exists and has sufficient limits
            const cardResponse = await fetch(
                `${supabaseUrl}/rest/v1/virtual_cards?stripe_card_id=eq.${authorization.card}`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey
                    }
                }
            );

            const cards = await cardResponse.json();

            if (cards && cards.length > 0) {
                const card = cards[0];
                const requestedAmount = authorization.pending_request.amount;

                // Simple approval logic (can be enhanced with custom rules)
                const approved = requestedAmount <= card.spending_limit;

                // Log authorization attempt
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
                            event_type: 'AUTHORIZATION_REQUEST',
                            user_id: card.user_id,
                            stripe_data: {
                                authorization_id: authorization.id,
                                amount: requestedAmount,
                                merchant: authorization.merchant_data,
                                approved: approved
                            },
                            status: approved ? 'approved' : 'declined'
                        })
                    }
                );

                // Return authorization decision
                return new Response(JSON.stringify({
                    approved: approved,
                    metadata: {
                        wallet_address: 'Web3 Bridge User',
                        transaction_time: new Date().toISOString()
                    }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            } else {
                // Card not found, decline
                return new Response(JSON.stringify({
                    approved: false,
                    metadata: {
                        reason: 'Card not found'
                    }
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }
        } else if (payload.type === 'issuing_authorization.created') {
            // Authorization created (after approval/decline)
            const authorization = payload.data.object;

            // Log the authorization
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
                        event_type: 'AUTHORIZATION_CREATED',
                        stripe_data: {
                            authorization_id: authorization.id,
                            card_id: authorization.card,
                            amount: authorization.amount,
                            approved: authorization.approved,
                            merchant: authorization.merchant_data
                        },
                        status: authorization.approved ? 'success' : 'declined'
                    })
                }
            );

            return new Response(JSON.stringify({ received: true }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        } else if (payload.type === 'issuing_card.created') {
            // New card created
            console.log('Card created:', payload.data.object.id);

            return new Response(JSON.stringify({ received: true }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // Default response for unhandled events
        return new Response(JSON.stringify({ received: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Stripe webhook error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'WEBHOOK_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
