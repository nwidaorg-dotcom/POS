const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Create a connection token for Stripe Terminal
app.post('/connection_token', async (req, res) => {
  try {
    const token = await stripe.terminal.connectionTokens.create();
    res.json({ secret: token.secret });
  } catch (err) {
    console.error('Connection token error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Create a PaymentIntent
app.post('/create-payment-intent', async (req, res) => {
  try {
    const { name, email, address } = req.body;

    // Create or find customer
    const customers = await stripe.customers.list({ email, limit: 1 });
    let customer;
    if (customers.data.length > 0) {
      customer = customers.data[0];
    } else {
      customer = await stripe.customers.create({
        name,
        email,
        address: {
          line1: address.line1,
          line2: address.line2 || '',
          city: address.city,
          state: address.state,
          postal_code: address.postal_code,
          country: 'US',
        },
      });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: 100, // $1.00
      currency: 'usd',
      description: '2 Month NWIDA Trial',
      customer: customer.id,
      payment_method_types: ['card_present'],
      capture_method: 'automatic',
      receipt_email: email,
      metadata: {
        customer_name: name,
        customer_email: email,
        product: '2 Month NWIDA Trial',
      },
    });

    res.json({ client_secret: paymentIntent.client_secret, id: paymentIntent.id });
  } catch (err) {
    console.error('PaymentIntent error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Capture a PaymentIntent (if needed)
app.post('/capture-payment-intent', async (req, res) => {
  try {
    const { payment_intent_id } = req.body;
    const intent = await stripe.paymentIntents.capture(payment_intent_id);
    res.json({ intent });
  } catch (err) {
    console.error('Capture error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`NWIDA Payment Server running on port ${PORT}`);
});
