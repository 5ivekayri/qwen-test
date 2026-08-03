import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase';

/**
 * Stripe webhook handler for subscription events
 * Updates user subscriptions in database based on Stripe events
 */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = (await headers()).get('stripe-signature')!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        
        if (session.mode === 'subscription') {
          const userId = session.client_reference_id;
          const tier = session.metadata?.tier || 'listener';
          const stripeSubId = session.subscription as string;

          if (userId) {
            // Create or update subscription
            await supabaseAdmin.from('subscriptions').upsert({
              user_id: userId,
              stripe_sub_id: stripeSubId,
              tier,
              expires_at: null,
            });
          }
        }
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const tier = subscription.metadata?.tier || 'listener';
        
        // Find user by stripe subscription ID
        const { data: existingSub } = await supabaseAdmin
          .from('subscriptions')
          .select('user_id')
          .eq('stripe_sub_id', subscription.id)
          .single();

        if (existingSub) {
          const expiresAt = new Date(subscription.current_period_end * 1000).toISOString();
          
          await supabaseAdmin
            .from('subscriptions')
            .update({
              tier,
              expires_at: subscription.status === 'active' ? expiresAt : null,
            })
            .eq('stripe_sub_id', subscription.id);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        
        await supabaseAdmin
          .from('subscriptions')
          .update({
            expires_at: new Date().toISOString(),
          })
          .eq('stripe_sub_id', subscription.id);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}
