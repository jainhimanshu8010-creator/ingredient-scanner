import { Sparkles, Check, Loader2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { PREMIUM_BENEFITS } from '../lib/payments';

type SuccessModalProps = {
  planName: string;
  error: string | null;
  busy: boolean;
  onDone: () => void;
};

export function PaymentResultModal({ planName, error, busy, onDone }: SuccessModalProps) {
  const success = !error;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden">
        <div className={`px-6 py-8 text-center ${success ? '' : 'bg-red-500/5'}`}>
          {busy ? (
            <Loader2 size={48} className="mx-auto text-emerald-400 animate-spin" />
          ) : success ? (
            <>
              <CheckCircle2 size={48} className="mx-auto text-emerald-400 mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2">Welcome to VIP</h3>
              <p className="text-slate-400 text-sm">
                Your {planName} plan is active. Enjoy full access.
              </p>
              <div className="mt-5 bg-slate-800/60 rounded-xl p-4 border border-slate-700/50 text-left">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Sparkles size={12} className="text-amber-400" /> Now unlocked
                </p>
                <ul className="space-y-1.5">
                  {PREMIUM_BENEFITS.slice(0, 3).map((b) => (
                    <li key={b} className="flex items-center gap-2 text-xs text-slate-300">
                      <Check size={12} className="text-emerald-400" /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
              <ShieldAlert size={48} className="mx-auto text-red-400 mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2">Payment failed</h3>
              <p className="text-slate-400 text-sm">{error}</p>
            </>
          )}
        </div>
        <div className="px-6 pb-6">
          <button
            onClick={onDone}
            disabled={busy}
            className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95 disabled:opacity-50"
          >
            {busy ? 'Processing…' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
