import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function getUserFromRequest(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return null;
  }

  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) {
    return null;
  }

  return user;
}

export async function requireAuth(request: NextRequest): Promise<{
  user: ReturnType<typeof getUserFromRequest>;
  response?: NextResponse;
}> {
  const user = await getUserFromRequest(request);
  
  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  return { user };
}

export async function requireSubscription(
  request: NextRequest,
  requiredTier?: 'listener' | 'producer' | 'studio'
): Promise<{
  user: any;
  tier: string;
  response?: NextResponse;
}> {
  const authResult = await requireAuth(request);
  
  if (authResult.response) {
    return { user: null, tier: 'free', response: authResult.response };
  }

  const user = authResult.user!;
  
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('tier, expires_at')
    .eq('user_id', user.id)
    .single();

  if (!subscription) {
    return {
      user,
      tier: 'free',
      response: NextResponse.json(
        { error: 'No active subscription' },
        { status: 403 }
      ),
    };
  }

  const isExpired = subscription.expires_at && new Date(subscription.expires_at) < new Date();
  
  if (isExpired) {
    return {
      user,
      tier: 'free',
      response: NextResponse.json(
        { error: 'Subscription expired' },
        { status: 403 }
      ),
    };
  }

  if (requiredTier) {
    const tierOrder = { free: 0, listener: 1, producer: 2, studio: 3 };
    if (tierOrder[subscription.tier as keyof typeof tierOrder] < tierOrder[requiredTier]) {
      return {
        user,
        tier: subscription.tier,
        response: NextResponse.json(
          { error: `Upgrade to ${requiredTier} tier for access` },
          { status: 403 }
        ),
      };
    }
  }

  return { user, tier: subscription.tier };
}
