import { Crown, Sparkles, Loader2, UserCircle, BadgeCheck, Ban, ShieldCheck } from 'lucide-react';
import { User } from '../lib/supabase';
import { Subscription } from '../lib/payments';

type ProfilePageProps = {
  user: User;
  isPremium: boolean;
  isAdmin: boolean;
  subscription: Subscription | null;
  onCancelSubscription: () => void;
  onUpgrade: () => void;
  cancelling: boolean;
};

export function ProfilePage({ user, isPremium, isAdmin, subscription, onCancelSubscription, onUpgrade, cancelling }: ProfilePageProps) {
  const hasAccess = isPremium || isAdmin;

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="bg-gradient-to-b from-slate-800/60 to-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-700/50 shadow-xl overflow-hidden">
        <div className={`p-8 ${hasAccess ? 'bg-gradient-to-br from-amber-500/15 to-orange-500/10' : 'bg-gradient-to-br from-slate-700/20 to-slate-800/10'}`}>
          <div className="flex items-center gap-5">
            <div className={`flex items-center justify-center w-20 h-20 rounded-full shadow-lg ${hasAccess ? 'bg-gradient-to-br from-amber-400 to-orange-500' : 'bg-gradient-to-br from-slate-600 to-slate-700'}`}>
              {hasAccess ? (
                <Crown className="w-10 h-10 text-white" />
              ) : (
                <UserCircle className="w-10 h-10 text-slate-300" />
              )}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">{user.name}</h2>
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 mt-1 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold px-2 py-0.5 rounded-full">
                  <ShieldCheck size={12} />
                  Developer
                </span>
              ) : (
                <p className={`text-sm font-semibold mt-1 ${isPremium ? 'text-amber-300' : 'text-slate-400'}`}>
                  {isPremium ? 'VIP Member' : 'Free Member'}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-8 space-y-6">
          {isAdmin ? (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400 flex-shrink-0" />
              <p className="text-xs text-emerald-200/80">
                Developer access — all premium features are unlocked without a subscription.
              </p>
            </div>
          ) : isPremium && subscription ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
                  <p className="text-xs text-slate-400 uppercase tracking-wider">Plan</p>
                  <p className="text-lg font-bold text-white capitalize">{subscription.plan}</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
                  <p className="text-xs text-slate-400 uppercase tracking-wider">Renews</p>
                  <p className="text-lg font-bold text-white">
                    {new Date(subscription.current_period_end).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 flex items-center gap-2">
                <BadgeCheck size={16} className="text-amber-400 flex-shrink-0" />
                <p className="text-xs text-amber-200/80">
                  Test subscription — activated in TEST MODE, no real payment was processed.
                </p>
              </div>

              <button
                onClick={onCancelSubscription}
                disabled={cancelling}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-red-500/80 to-red-600/80 hover:from-red-600 hover:to-red-700 text-white font-semibold py-3 px-4 rounded-lg transition duration-300 disabled:opacity-50"
              >
                {cancelling ? <Loader2 size={18} className="animate-spin" /> : <Ban size={18} />}
                Cancel Test Subscription
              </button>
            </>
          ) : (
            <>
              <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700/50">
                <p className="text-sm text-slate-300 mb-4">
                  You are on the free plan. Upgrade to VIP to unlock diet plans and chat with verified agents.
                </p>
                <ul className="space-y-2">
                  {['Personalized Ayurveda diet plans', 'Chat with verified health agents', 'Full premium access'].map((b) => (
                    <li key={b} className="flex items-center gap-2 text-sm text-slate-400">
                      <Sparkles size={14} className="text-amber-400" /> {b}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={onUpgrade}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-3 px-4 rounded-lg transition duration-300 transform hover:scale-[1.02] active:scale-95 shadow-lg"
              >
                <Crown size={18} />
                Upgrade to VIP
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
