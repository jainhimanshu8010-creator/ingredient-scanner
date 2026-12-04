import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { processPayment, cancelDemoSubscription, Plan, Subscription } from '../lib/payments';

export type PaymentOutcome = 'success' | 'failure';

export function useSubscription(sessionAccessToken: string | null) {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!sessionAccessToken) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end, is_demo')
      .maybeSingle();
    setSubscription(data as Subscription | null);
    setLoading(false);
  }, [sessionAccessToken]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const subscribe = useCallback(
    async (plan: Plan, outcome: PaymentOutcome) => {
      if (!sessionAccessToken) return { success: false, error: 'Not signed in' };
      const result = await processPayment(plan, sessionAccessToken, outcome);
      if (result.success) {
        setSubscription(result.subscription);
      }
      return result;
    },
    [sessionAccessToken]
  );

  const cancel = useCallback(async () => {
    if (!sessionAccessToken) return { success: false, error: 'Not signed in' };
    const result = await cancelDemoSubscription(sessionAccessToken);
    if (result.success) {
      setSubscription(null);
    }
    return result;
  }, [sessionAccessToken]);

  const isPremium =
    !!subscription &&
    subscription.status === 'active' &&
    new Date(subscription.current_period_end).getTime() > Date.now();

  return { subscription, isPremium, loading, subscribe, cancel, refresh };
}
