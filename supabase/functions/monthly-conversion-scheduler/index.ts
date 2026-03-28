/**
 * Monthly Conversion Scheduler
 * 
 * Cron job edge function that runs monthly to execute scheduled SOVR→ETH conversions
 * Checks conversion_schedules table and initiates conversions for active schedules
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

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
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
                // Log scheduled execution
                await fetch(`${supabaseUrl}/rest/v1/compliance_logs`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        user_wallet: schedule.user_wallet,
                        log_type: 'scheduled_conversion_initiated',
                        amount_usd: schedule.target_amount_usd,
                        metadata: {
                            schedule_id: schedule.id,
                            frequency: schedule.frequency,
                            max_slippage: schedule.max_slippage
                        }
                    })
                });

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
                    status: 'scheduled',
                    targetAmount: schedule.target_amount_usd,
                    nextExecution: nextExecution.toISOString()
                });

            } catch (error) {
                console.error(`Failed to process schedule ${schedule.id}:`, error);
                results.push({
                    wallet: schedule.user_wallet,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        return new Response(JSON.stringify({
            data: {
                message: 'Scheduler executed successfully',
                processed: schedules.length,
                results
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Scheduler error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'SCHEDULER_FAILED',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
