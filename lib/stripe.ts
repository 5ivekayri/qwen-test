import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
  typescript: true,
});

export const TIER_PRICES = {
  listener: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_LISTENER!,
  producer: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_PRODUCER!,
  studio: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_STUDIO!,
};

export type Tier = 'listener' | 'producer' | 'studio';

export interface CheckoutSessionParams {
  userId: string;
  email: string;
  tier: Tier;
  successUrl: string;
  cancelUrl: string;
}

export async function createCheckoutSession({
  userId,
  email,
  tier,
  successUrl,
  cancelUrl,
}: CheckoutSessionParams): Promise<string> {
  const priceId = TIER_PRICES[tier];
  
  if (!priceId) {
    throw new Error(`Invalid tier: ${tier}`);
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    mode: 'subscription',
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: userId,
    customer_email: email,
    metadata: {
      tier,
      userId,
    },
  });

  return session.url!;
}

export async function getSubscriptionStatus(subscriptionId: string) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  
  return {
    status: subscription.status,
    currentPeriodEnd: subscription.current_period_end,
    tier: subscription.metadata.tier as Tier,
  };
}

export async function cancelSubscription(subscriptionId: string) {
  await stripe.subscriptions.cancel(subscriptionId);
}
