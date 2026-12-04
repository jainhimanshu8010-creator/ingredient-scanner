export type PlanId = 'monthly' | 'yearly';

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  period: string;
  savings?: string;
};

export const PLANS: Plan[] = [
  { id: 'monthly', name: 'Monthly', price: 199, period: 'per month' },
  { id: 'yearly', name: 'Yearly', price: 1999, period: 'per year', savings: 'Save 16%' },
];

export const PREMIUM_BENEFITS = [
  'Personalized Ayurveda diet plans',
  'Chat with verified health agents',
  'Full access to all premium features',
  'Priority support',
];

export type Subscription = {
  plan: PlanId;
  status: 'active' | 'canceled';
  current_period_end: string;
  is_demo: boolean;
};

/**
 * Payment gateway boundary. A real gateway (Razorpay/Stripe) replaces only this
 * module's internals — the popup and premium logic stay unchanged.
 *
 * DEMO MODE: no real money moves. "Success" activates the subscription through the
 * demo-subscribe edge function; "Failure" returns an error and the user stays free.
 */
export async function processPayment(
  plan: Plan,
  userAccessToken: string,
  outcome: 'success' | 'failure'
): Promise<{ success: true; subscription: Subscription } | { success: false; error: string }> {
  if (outcome === 'failure') {
    return { success: false, error: 'Payment failed' };
  }

  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/demo-subscribe`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ plan: plan.id }),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok || !body?.success) {
    if (response.status === 401) {
      return { success: false, error: 'Your session has expired. Please log in again.' };
    }
    return { success: false, error: body?.error ?? 'Payment failed' };
  }

  return {
    success: true,
    subscription: {
      plan: plan.id,
      status: 'active',
      current_period_end: body.current_period_end,
      is_demo: true,
    },
  };
}

export async function cancelDemoSubscription(userAccessToken: string): Promise<{ success: boolean; error?: string }> {
  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/demo-cancel`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userAccessToken}`,
      'Content-Type': 'application/json',
    },
  });

  const body = await response.json().catch(() => null);

  if (!response.ok || !body?.success) {
    if (response.status === 401) {
      return { success: false, error: 'Your session has expired. Please log in again.' };
    }
    return { success: false, error: body?.error ?? 'Failed to cancel subscription' };
  }

  return { success: true };
}
