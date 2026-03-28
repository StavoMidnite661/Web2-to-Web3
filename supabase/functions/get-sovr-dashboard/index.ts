/**
 * Get Dashboard Data
 * 
 * Fetches comprehensive dashboard data for SOVR bridge including:
 * - Conversion history
 * - Current schedule
 * - Balance information
 * - Compliance logs
 */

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
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        // Get wallet address from URL parameter
        const url = new URL(req.url);
        const wallet = url.searchParams.get('wallet');

        if (!wallet) {
            throw new Error('Wallet address required');
        }

        // Fetch conversion history (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const conversionsResponse = await fetch(
            `${supabaseUrl}/rest/v1/sovr_conversions?user_wallet=eq.${wallet}&created_at=gte.${thirtyDaysAgo.toISOString()}&order=created_at.desc`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const conversions = conversionsResponse.ok ? await conversionsResponse.json() : [];

        // Fetch active schedule
        const scheduleResponse = await fetch(
            `${supabaseUrl}/rest/v1/conversion_schedules?user_wallet=eq.${wallet}&is_active=eq.true&limit=1`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const schedules = scheduleResponse.ok ? await scheduleResponse.json() : [];
        const schedule = schedules.length > 0 ? schedules[0] : null;

        // Fetch recent balance snapshot
        const balanceResponse = await fetch(
            `${supabaseUrl}/rest/v1/balance_snapshots?user_wallet=eq.${wallet}&order=snapshot_at.desc&limit=1`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const balances = balanceResponse.ok ? await balanceResponse.json() : [];
        const balance = balances.length > 0 ? balances[0] : null;

        // Calculate statistics
        const totalConverted = conversions.reduce((sum, conv) => sum + parseFloat(conv.sovr_amount || 0), 0);
        const totalEthReceived = conversions.reduce((sum, conv) => sum + parseFloat(conv.eth_amount || 0), 0);
        const monthlyCount = conversions.filter(conv => {
            const convDate = new Date(conv.created_at);
            return convDate.getMonth() === new Date().getMonth();
        }).length;

        // Fetch compliance events (for reporting)
        const complianceResponse = await fetch(
            `${supabaseUrl}/rest/v1/compliance_logs?user_wallet=eq.${wallet}&order=created_at.desc&limit=10`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        const complianceLogs = complianceResponse.ok ? await complianceResponse.json() : [];

        return new Response(JSON.stringify({
            data: {
                conversions,
                schedule,
                balance,
                stats: {
                    totalConverted: totalConverted.toFixed(2),
                    totalEthReceived: totalEthReceived.toFixed(8),
                    monthlyConversions: monthlyCount,
                    averageConversion: conversions.length > 0 
                        ? (totalConverted / conversions.length).toFixed(2) 
                        : 0
                },
                complianceLogs
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Dashboard data fetch error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'DASHBOARD_FETCH_FAILED',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
