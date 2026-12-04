import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { processPayment, cancelDemoSubscription, Plan, Subscription } from '../lib/payments';

export type PaymentOutcome = 'success' | 'failure';

const SESSION_EXPIRED = 'Your session has expired. Please log in again.';

export function useSubscription() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setSubscription(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end, is_demo')
      .maybeSingle();
    setSubscription((data as Subscription | null) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      (async () => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          await refresh();
        } else if (event === 'SIGNED_OUT') {
          setSubscription(null);
          setLoading(false);
        }
      })();
    });
    return () => authListener.subscription.unsubscribe();
  }, [refresh]);

  // Read the token from the live session at call time — never a cached copy —
  // so a login that happens after mount is always picked up.
  const getAccessToken = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const subscribe = useCallback(
    async (plan: Plan, outcome: PaymentOutcome) => {
      const token = await getAccessToken();
      if (!token) {
        return { success: false, error: SESSION_EXPIRED };
      }
      const result = await processPayment(plan, token, outcome);
      if (result.success) {
        setSubscription(result.subscription);
      }
      return result;
    },
    []
  );

  const cancel = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      return { success: false, error: SESSION_EXPIRED };
    }
    const result = await cancelDemoSubscription(token);
    if (result.success) {
      setSubscription(null);
    }
    return result;
  }, []);

  const isPremium =
    !!subscription &&
    subscription.status === 'active' &&
    new Date(subscription.current_period_end).getTime() > Date.now();

  return { subscription, isPremium, loading, subscribe, cancel, refresh };
}
