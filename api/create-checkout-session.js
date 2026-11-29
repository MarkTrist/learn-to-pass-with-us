// Vercel Serverless Function: creates a Stripe Checkout Session for GBP driving lesson payments
// Supports Card, Apple Pay, and Google Pay without requiring the stripe npm package.

export default async function handler(req, res) {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }
  
    const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
    if (!STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: 'STRIPE_SECRET_KEY is not configured in Vercel.' });
    }
  
    try {
      const {
        lessonIds = '',
        pupilName = 'Driving Pupil',
        pupilEmail = '',
        description = 'Driving Lesson — Learn To Pass With Us',
        amountPence = 3800,
        originUrl = 'https://learn-to-pass-with-us.vercel.app',
      } = req.body || {};
  
      const cleanAmount = Math.max(50, Math.round(Number(amountPence) || 3800));
      const successUrl = `${originUrl}/?payment=success&lessonIds=${encodeURIComponent(lessonIds)}`;
      const cancelUrl = `${originUrl}/?payment=cancelled&lessonIds=${encodeURIComponent(lessonIds)}`;
  
      const params = new URLSearchParams();
      params.append('mode', 'payment');
      params.append('success_url', successUrl);
      params.append('cancel_url', cancelUrl);
      params.append('currency', 'gbp');
      params.append('line_items[0][price_data][currency]', 'gbp');
      params.append('line_items[0][price_data][product_data][name]', description);
      params.append('line_items[0][price_data][unit_amount]', String(cleanAmount));
      params.append('line_items[0][quantity]', '1');
      params.append('metadata[lessonIds]', String(lessonIds));
      params.append('metadata[pupilName]', String(pupilName));
      if (pupilEmail) {
        params.append('customer_email', String(pupilEmail));
      }
  
      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
  
      const sessionData = await stripeRes.json();
      if (!stripeRes.ok) {
        return res.status(stripeRes.status).json({ error: sessionData?.error?.message || 'Stripe error' });
      }
  
      return res.status(200).json({ url: sessionData.url });
    } catch (err) {
      console.error('Stripe Checkout Error:', err);
      return res.status(500).json({ error: 'Failed to create Stripe Checkout session' });
    }
  }