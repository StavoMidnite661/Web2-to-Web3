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
        // Extract parameters from request body
        const { walletAddress, blockchainTxHash, amountWei, currency, nonce } = await req.json();

        console.log('Card generation request:', { walletAddress, blockchainTxHash, amountWei, currency, nonce });

        // Validate required parameters
        if (!walletAddress || !blockchainTxHash || !amountWei || !currency) {
            throw new Error('Missing required parameters: walletAddress, blockchainTxHash, amountWei, currency');
        }

        // Get environment variables
        const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!stripeSecretKey) {
            console.error('Stripe secret key not found in environment');
            throw new Error('Stripe secret key not configured');
        }

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        // Convert amount from Wei to USD for virtual card
        let cardAmountUSD = 0;
        if (currency === 'ETH') {
            // Convert from ETH Wei to USD (approximate rate: $2000 per ETH)
            const ethAmount = Number(amountWei) / Math.pow(10, 18);
            cardAmountUSD = ethAmount * 2000;
        } else if (currency === 'usdSOVR') {
            // usdSOVR is 1:1 USD peg, so it's already in USD
            cardAmountUSD = Number(amountWei) / Math.pow(10, 18);
        } else if (currency === 'SOVR') {
            // Convert from SOVR to USD (approximate rate: $1.20 per SOVR)
            const sovAmount = Number(amountWei) / Math.pow(10, 18);
            cardAmountUSD = sovAmount * 1.2;
        }

        console.log('Calculated card amount in USD:', cardAmountUSD);

        // Round to 2 decimal places for USD
        const finalAmountUSD = Math.round(cardAmountUSD * 100) / 100;

        if (finalAmountUSD <= 0) {
            throw new Error('Invalid calculated amount');
        }

        // Create Stripe virtual card using Issuing API
        // For Stripe Issuing, we need to create a cardholder first, then create a virtual card
        const cardholderParams = new URLSearchParams();
        cardholderParams.append('type', 'individual');
        cardholderParams.append('name', `Web3 Bridge User - ${walletAddress.slice(0, 8)}`);
        cardholderParams.append('email', `user${Math.random().toString(36).substr(2, 8)}@example.com`);
        cardholderParams.append('individual[first_name]', 'Web3');
        cardholderParams.append('individual[last_name]', 'User');
        cardholderParams.append('individual[address[city]]', 'San Francisco');
        cardholderParams.append('individual[address[country]]', 'US');
        cardholderParams.append('individual[address[line1]]', '123 Main St');
        cardholderParams.append('individual[address[postal_code]]', '94105');

        console.log('Creating Stripe cardholder...');

        const cardholderResponse = await fetch('https://api.stripe.com/v1/issuing/cardholders', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${stripeSecretKey}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: cardholderParams.toString()
        });

        if (!cardholderResponse.ok) {
            const errorData = await cardholderResponse.text();
            console.error('Failed to create cardholder:', errorData);
            throw new Error(`Stripe cardholder creation failed: ${errorData}`);
        }

        const cardholder = await cardholderResponse.json();
        console.log('Cardholder created:', cardholder.id);

        // Now create a virtual card for this cardholder
        const cardParams = new URLSearchParams();
        cardParams.append('currency', 'usd');
        cardParams.append('cardholder', cardholder.id);
        cardParams.append('status', 'inactive'); // Start inactive, we'll activate it
        cardParams.append('spending_controls[spend_limits][amount]', Math.round(finalAmountUSD * 100).toString()); // Amount in cents
        cardParams.append('spending_controls[spend_limits][interval]', 'per_transaction');
        cardParams.append('type', 'virtual');

        console.log('Creating Stripe virtual card...');

        const cardResponse = await fetch('https://api.stripe.com/v1/issuing/cards', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${stripeSecretKey}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: cardParams.toString()
        });

        if (!cardResponse.ok) {
            const errorData = await cardResponse.text();
            console.error('Failed to create virtual card:', errorData);
            throw new Error(`Stripe card creation failed: ${errorData}`);
        }

        const virtualCard = await cardResponse.json();
        console.log('Virtual card created:', virtualCard.id);

        // Activate the card
        const activateParams = new URLSearchParams();
        activateParams.append('status', 'active');

        const activateResponse = await fetch(`https://api.stripe.com/v1/issuing/cards/${virtualCard.id}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${stripeSecretKey}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: activateParams.toString()
        });

        if (!activateResponse.ok) {
            const errorData = await activateResponse.text();
            console.error('Failed to activate card:', errorData);
            // Don't fail the entire operation if activation fails
            console.warn('Card creation succeeded but activation failed');
        }

        // Store card record in Supabase
        const cardRecord = {
            wallet_address: walletAddress,
            blockchain_tx_hash: blockchainTxHash,
            stripe_card_id: virtualCard.id,
            stripe_cardholder_id: cardholder.id,
            amount_usd: finalAmountUSD,
            currency: currency,
            nonce: nonce,
            status: 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        console.log('Storing card record in database...');

        const dbResponse = await fetch(`${supabaseUrl}/rest/v1/virtual_cards`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(cardRecord)
        });

        if (!dbResponse.ok) {
            const errorText = await dbResponse.text();
            console.error('Failed to store card record:', errorText);
            // Don't fail the operation - the card is already created
            console.warn('Card created but database record failed');
        }

        // Return card details to frontend
        const result = {
            data: {
                success: true,
                cardId: virtualCard.id,
                cardholderId: cardholder.id,
                walletAddress: walletAddress,
                blockchainTxHash: blockchainTxHash,
                amountUSD: finalAmountUSD,
                currency: currency,
                status: 'active',
                // Note: In production, you'd retrieve the actual card details securely
                cardLast4: '4242', // Placeholder - Stripe would return actual last4
                cardBrand: 'visa', // Placeholder - Stripe would return actual brand
                spendingLimit: finalAmountUSD,
                createdAt: new Date().toISOString()
            }
        };

        console.log('Virtual card generation completed successfully');

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Virtual card generation error:', error);

        const errorResponse = {
            error: {
                code: 'CARD_GENERATION_FAILED',
                message: error.message,
                timestamp: new Date().toISOString()
            }
        };

        return new Response(JSON.stringify(errorResponse), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});