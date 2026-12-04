import { useState } from 'react';
import { PLANS, PREMIUM_BENEFITS, Plan } from '../lib/payments';
import { Crown, Check, X, Loader2, ShieldAlert } from 'lucide-react';

type PricingPageProps = {
  onSelectPlan: (plan: Plan, outcome: 'success' | 'failure') => Promise<{ success: boolean; error?: string }>;
  onClose: () => void;
};

export function PricingPage({ onSelectPlan, onClose }: PricingPageProps) {
  const [selected, setSelected] = useState<Plan | null>(null);
  const [outcome, setOutcome] = useState<'success' | 'failure'>('success');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSimulate = async () => {
    if (!selected) return;
    setProcessing(true);
    setError(null);
    const result = await onSelectPlan(selected, outcome);
    setProcessing(false);
    if (!result.success) {
      setError(result.error ?? 'Payment failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-gradient-to-b from-slate-800 to-slate-900 rounded-2xl border border-slate-700 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-amber-400 to-orange-500 rounded-full p-2">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-bold text-white">Upgrade to VIP</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition">
            <X size={24} />
          </button>
        </div>

        <div className="p-6">
          <div className="grid md:grid-cols-2 gap-4 mb-6">
            {PLANS.map((plan) => (
              <button
                key={plan.id}
                onClick={() => setSelected(plan)}
                className={`text-left p-5 rounded-xl border-2 transition duration-200 ${
                  selected?.id === plan.id
                    ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/20'
                    : 'border-slate-700 bg-slate-800/50 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-white">{plan.name}</span>
                  {plan.savings && (
                    <span className="text-xs font-semibold bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full">
                      {plan.savings}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-white">Rs {plan.price}</span>
                  <span className="text-sm text-slate-400">{plan.period}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="bg-slate-800/50 rounded-xl p-5 mb-6 border border-slate-700/50">
            <p className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">VIP Benefits</p>
            <ul className="space-y-2">
              {PREMIUM_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-center gap-2 text-sm text-slate-300">
                  <Check size={16} className="text-emerald-400 flex-shrink-0" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4 flex items-center gap-2">
              <ShieldAlert size={16} className="text-red-400" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}

          <button
            onClick={handleSimulate}
            disabled={!selected || processing}
            className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:from-slate-600 disabled:to-slate-700 text-white font-semibold py-3 px-4 rounded-lg transition duration-300 transform hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2 shadow-lg"
          >
            {processing && <Loader2 size={18} className="animate-spin" />}
            {processing ? 'Processing…' : 'Subscribe'}
          </button>
        </div>
      </div>

      {selected && (
        <DemoPaymentModal
          plan={selected}
          outcome={outcome}
          setOutcome={setOutcome}
          onSimulate={handleSimulate}
          processing={processing}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

type DemoPaymentModalProps = {
  plan: Plan;
  outcome: 'success' | 'failure';
  setOutcome: (o: 'success' | 'failure') => void;
  onSimulate: () => void;
  processing: boolean;
  onClose: () => void;
};

function DemoPaymentModal({ plan, outcome, setOutcome, onSimulate, processing, onClose }: DemoPaymentModalProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-slate-900 rounded-2xl border-2 border-dashed border-amber-500/60 shadow-2xl overflow-hidden">
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-5 py-3 text-center">
          <p className="text-amber-300 font-bold text-sm uppercase tracking-widest">Test Mode</p>
          <p className="text-amber-200/70 text-xs mt-0.5">No real money will be charged</p>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-center">
            <p className="text-slate-400 text-sm">{plan.name} plan</p>
            <p className="text-4xl font-bold text-white mt-1">Rs {plan.price}</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Simulate result</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setOutcome('success')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold border transition ${
                  outcome === 'success'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                Success
              </button>
              <button
                onClick={() => setOutcome('failure')}
                className={`py-2 px-3 rounded-lg text-sm font-semibold border transition ${
                  outcome === 'failure'
                    ? 'bg-red-500/20 border-red-500 text-red-300'
                    : 'border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                Failure
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={processing}
              className="flex-1 py-2.5 px-4 rounded-lg font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 transition disabled:opacity-50"
            >
              Close
            </button>
            <button
              onClick={onSimulate}
              disabled={processing}
              className="flex-1 py-2.5 px-4 rounded-lg font-semibold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {processing && <Loader2 size={16} className="animate-spin" />}
              Pay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
