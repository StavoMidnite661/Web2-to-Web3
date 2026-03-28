const express = require('express');
const cors = require('cors');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const app = express();

// Enable CORS for all origins
app.use(cors());

// Stripe requires the raw body to verify the webhook signature
app.use('/webhook', express.raw({ type: 'application/json' }));

// Use JSON parser for all other routes
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ message: 'Stripe Virtual Card Webhook Server is running!' });
});

app.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.log(`Webhook signature verification failed.`, err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      console.log('Payment succeeded:', paymentIntent.id);
      
      // Generate virtual card here
      await generateVirtualCard({
        paymentIntentId: paymentIntent.id,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        metadata: paymentIntent.metadata
      });
      break;

    case 'charge.succeeded':
      const charge = event.data.object;
      console.log('Charge succeeded:', charge.id);
      
      // Alternative method for handling successful charges
      await generateVirtualCard({
        chargeId: charge.id,
        amount: charge.amount,
        currency: charge.currency,
        metadata: charge.metadata
      });
      break;

    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  res.json({ received: true });
});

async function generateVirtualCard(data) {
  try {
    console.log('Generating virtual card for:', data);
    
    // Create cardholder first
    const cardholder = await stripe.issuing.cardholders.create({
      type: 'individual',
      name: 'Web3 Bridge User',
      email: 'user@example.com',
      individual: {
        first_name: 'Web3',
        last_name: 'User',
        address: {
          city: 'San Francisco',
          country: 'US',
          line1: '123 Main St',
          postal_code: '94105'
        }
      }
    });
    
    console.log('Cardholder created:', cardholder.id);
    
    // Create virtual card
    const virtualCard = await stripe.issuing.cards.create({
      currency: 'usd',
      cardholder: cardholder.id,
      type: 'virtual',
      spending_controls: {
        spend_limits: [{
          amount: data.amount, // Amount in cents
          interval: 'per_transaction'
        }]
      }
    });
    
    console.log('Virtual card created:', virtualCard.id);
    
    // Store card details (you can save to your database here)
    console.log('Virtual card details:', {
      cardId: virtualCard.id,
      cardholderId: cardholder.id,
      amount: data.amount / 100, // Convert from cents to dollars
      currency: data.currency
    });
    
    return {
      cardId: virtualCard.id,
      cardholderId: cardholder.id,
      amount: data.amount / 100,
      currency: data.currency
    };
    
  } catch (error) {
    console.error('Error generating virtual card:', error);
    throw error;
  }
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Webhook server running on port ${PORT}`);
});