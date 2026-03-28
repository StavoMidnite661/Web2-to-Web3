Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const url = new URL(req.url);
        const walletAddress = url.searchParams.get('wallet');

        if (!walletAddress) {
            return new Response(JSON.stringify({
                error: {
                    code: 'MISSING_WALLET',
                    message: 'Wallet address parameter is required'
                }
            }), {
                status: 400,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        // Get user
        const userResponse = await fetch(
            `${supabaseUrl}/rest/v1/users?wallet_address=eq.${walletAddress}`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const users = await userResponse.json();

        if (!users || users.length === 0) {
            return new Response(JSON.stringify({
                data: {
                    user: null,
                    transactions: [],
                    cards: [],
                    events: []
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const userId = users[0].id;

        // Get all transactions
        const txResponse = await fetch(
            `${supabaseUrl}/rest/v1/transactions?user_id=eq.${userId}&order=created_at.desc`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const transactions = await txResponse.json();

        // Get all virtual cards
        const cardsResponse = await fetch(
            `${supabaseUrl}/rest/v1/virtual_cards?wallet_address=eq.${walletAddress}&order=created_at.desc`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const cards = await cardsResponse.json();

        // Get recent events
        const eventsResponse = await fetch(
            `${supabaseUrl}/rest/v1/bridge_events?user_id=eq.${userId}&order=created_at.desc&limit=50`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const events = await eventsResponse.json();

        // Calculate statistics
        const stats = {
            totalTransactions: transactions.length,
            totalCardsGenerated: cards.length,
            totalAmountUsd: transactions.reduce((sum, tx) => sum + parseFloat(tx.amount_usd || 0), 0),
            successRate: transactions.length > 0
                ? (transactions.filter(tx => tx.status === 'completed').length / transactions.length * 100).toFixed(1)
                : 0
        };

        return new Response(JSON.stringify({
            data: {
                user: users[0],
                transactions: transactions,
                cards: cards,
                events: events,
                stats: stats
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Dashboard data error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'DASHBOARD_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
