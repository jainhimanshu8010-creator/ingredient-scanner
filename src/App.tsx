import { useState, useEffect } from 'react';
import { BarcodeScanner } from './components/BarcodeScanner';
import { ProductDetails } from './components/ProductDetails';
import { LoginPage } from './components/LoginPage';
import { LanguageSelector } from './components/LanguageSelector';
import { DietPlansPage } from './components/DietPlansPage';
import { PricingPage } from './components/PricingPage';
import { PaymentResultModal } from './components/PaymentResultModal';
import { AgentChat } from './components/AgentChat';
import { ProfilePage } from './components/ProfilePage';
import { AdminPanel } from './components/AdminPanel';
import { ScanLogAdmin } from './components/ScanLogAdmin';
import { useSubscription } from './hooks/useSubscription';
import { supabase, Product, Ingredient, User } from './lib/supabase';
import { useLanguage } from './contexts/LanguageContext';
import { Loader2, LogOut, Leaf, Apple, Crown, Lock, Sparkles, MessageCircle, UserCircle, Settings } from 'lucide-react';
import type { Plan } from './lib/payments';

function App() {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminTab, setAdminTab] = useState<'exercises' | 'scans'>('exercises');
  const [currentView, setCurrentView] = useState<'scanner' | 'diet' | 'chat' | 'profile' | 'admin'>('scanner');
  const [showPricing, setShowPricing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [subscribedPlanName, setSubscribedPlanName] = useState<string | null>(null);
  const { subscription, isPremium, subscribe, cancel, refresh: refreshSubscription } = useSubscription();
  const isVip = isPremium || isAdmin;

  useEffect(() => {
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session?.user) {
          const { data: userData } = await supabase
            .from('users')
            .select('*')
            .eq('id', sessionData.session.user.id)
            .single();
          if (userData) {
            setUser(userData);
            const { data: roleData } = await supabase
              .from('user_roles')
              .select('role')
              .eq('user_id', userData.id)
              .eq('role', 'admin')
              .maybeSingle();
            setIsAdmin(!!roleData);
          }
        }
      } catch (err) {
        console.error('Error checking session:', err);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  const handleScanSuccess = async (barcode: string) => {
    setLoading(true);
    setError(null);

    try {
      const { data: productData, error: productError } = await supabase
        .from('products')
        .select('*')
        .eq('barcode', barcode)
        .maybeSingle();

      if (productError) throw productError;

      // record the scan (found or not); failure to log must not block the scan
      supabase
        .from('scan_log')
        .insert({ barcode, product_name: productData?.name ?? null, found: !!productData })
        .then(({ error: logError }) => {
          if (logError) console.error('Scan log error:', logError);
        });

      if (!productData) {
        setError(t('common.notFound') + ' ' + t('common.tryManual'));
        setProduct(null);
        setIngredients([]);
        setLoading(false);
        return;
      }

      const { data: ingredientsData, error: ingredientsError } = await supabase
        .from('ingredients')
        .select('*')
        .eq('product_id', productData.id);

      if (ingredientsError) throw ingredientsError;

      setProduct(productData);
      setIngredients(ingredientsData || []);
    } catch (err) {
      console.error('Error fetching product:', err);
      setError(t('common.error'));
      setProduct(null);
      setIngredients([]);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setProduct(null);
    setIngredients([]);
    setError(null);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAdmin(false);
  };

  const openPricing = () => setShowPricing(true);

  const handleSelectPlan = async (plan: Plan, outcome: 'success' | 'failure') => {
    setPaymentBusy(true);
    setPaymentError(null);
    const result = await subscribe(plan, outcome);
    setPaymentBusy(false);
    if (result.success) {
      setSubscribedPlanName(plan.name);
      return { success: true };
    }
    setPaymentError(result.error ?? 'Payment failed');
    return { success: false, error: result.error };
  };

  const handleCancelSubscription = async () => {
    setPaymentBusy(true);
    await cancel();
    setPaymentBusy(false);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-500" size={48} />
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 py-8 px-4 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-emerald-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-pulse delay-2000"></div>
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Top Navigation Bar */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-3 shadow-2xl">
              <Leaf className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">
                {t('app.title')}
              </h1>
              <p className="text-emerald-400 text-xs font-light">
                {t('app.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <div className="flex gap-2 bg-slate-700/30 p-1 rounded-lg border border-slate-600">
              <button
                onClick={() => { setCurrentView('scanner'); setProduct(null); }}
                className={`px-3 py-2 rounded font-semibold transition text-xs md:text-sm ${
                  currentView === 'scanner'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Leaf size={14} className="inline mr-1" />
                Scanner
              </button>
              <button
                onClick={() => { setCurrentView('diet'); setProduct(null); }}
                className={`px-3 py-2 rounded font-semibold transition text-xs md:text-sm ${
                  currentView === 'diet'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isVip ? (
                  <Apple size={14} className="inline mr-1" />
                ) : (
                  <Lock size={14} className="inline mr-1" />
                )}
                Diet Plans
              </button>
              <button
                onClick={() => { setCurrentView('chat'); setProduct(null); }}
                className={`px-3 py-2 rounded font-semibold transition text-xs md:text-sm ${
                  currentView === 'chat'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isVip ? (
                  <MessageCircle size={14} className="inline mr-1" />
                ) : (
                  <Lock size={14} className="inline mr-1" />
                )}
                Agent Chat
              </button>
              {isAdmin && (
                <button
                  onClick={() => { setCurrentView('admin'); setProduct(null); }}
                  className={`px-3 py-2 rounded font-semibold transition text-xs md:text-sm ${
                    currentView === 'admin'
                      ? 'bg-emerald-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Settings size={14} className="inline mr-1" />
                  Admin
                </button>
              )}
              <button
                onClick={() => { setCurrentView('profile'); setProduct(null); }}
                className={`px-3 py-2 rounded font-semibold transition text-xs md:text-sm ${
                  currentView === 'profile'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserCircle size={14} className="inline mr-1" />
                Profile
              </button>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-xs md:text-sm bg-gradient-to-r from-red-500/80 to-red-600/80 hover:from-red-600 hover:to-red-700 text-white rounded-lg transition duration-300 transform hover:scale-105 active:scale-95 shadow-lg border border-red-400/30"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>

        {/* Membership box: VIP for premium subscribers, free member card otherwise */}
        {isVip ? (
          <div className="mb-10 bg-gradient-to-r from-amber-600/30 via-amber-500/25 to-orange-600/30 backdrop-blur-xl rounded-2xl overflow-hidden border border-amber-500/40 shadow-2xl hover:shadow-amber-500/30 transition duration-300">
            <div className="relative overflow-hidden p-6 md:p-8">
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-20 -right-20 w-40 h-40 bg-amber-400 rounded-full mix-blend-multiply filter blur-3xl opacity-15 animate-pulse"></div>
                <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-orange-400 rounded-full mix-blend-multiply filter blur-3xl opacity-15 animate-pulse delay-2000"></div>
              </div>

              <div className="relative z-10 flex items-center gap-4 md:gap-6">
                <div className="flex-shrink-0">
                  <div className="flex items-center justify-center w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full shadow-lg">
                    <Crown className="w-8 h-8 md:w-10 md:h-10 text-white drop-shadow-lg" />
                  </div>
                </div>

                <div className="flex-grow min-w-0">
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="text-xs md:text-sm font-semibold text-amber-300 uppercase tracking-widest">VIP Member</span>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-bold text-white mb-1 truncate">{user.name}</h2>
                  <p className="text-amber-100/70 text-xs md:text-sm">Premium member • Personalized wellness journey</p>
                </div>

                <div className="hidden lg:flex items-center gap-3">
                  <div className="bg-white/5 backdrop-blur rounded-lg px-3 py-2 border border-white/10">
                    <p className="text-xs text-slate-400">Status</p>
                    <p className="text-sm font-bold text-amber-300">Premium</p>
                  </div>
                  <div className="bg-white/5 backdrop-blur rounded-lg px-3 py-2 border border-white/10">
                    <p className="text-xs text-slate-400">Access</p>
                    <p className="text-sm font-bold text-emerald-400">Full</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-10 bg-gradient-to-r from-slate-800/60 to-slate-900/60 backdrop-blur-xl rounded-2xl overflow-hidden border border-slate-700/50 shadow-xl transition duration-300">
            <div className="p-6 md:p-8 flex items-center gap-4 md:gap-6">
              <div className="flex-shrink-0">
                <div className="flex items-center justify-center w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-slate-600 to-slate-700 rounded-full shadow-lg">
                  <UserCircle className="w-8 h-8 md:w-10 md:h-10 text-slate-300" />
                </div>
              </div>

              <div className="flex-grow min-w-0">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-xs md:text-sm font-semibold text-slate-400 uppercase tracking-widest">Free Member</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-white mb-1 truncate">{user.name}</h2>
                <p className="text-slate-400 text-xs md:text-sm">Upgrade to unlock diet plans and agent chat</p>
              </div>

              <button
                onClick={openPricing}
                className="flex-shrink-0 flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2.5 px-4 md:px-6 rounded-lg transition duration-300 transform hover:scale-105 active:scale-95 shadow-lg text-xs md:text-sm"
              >
                <Sparkles size={16} />
                Upgrade to VIP
              </button>
            </div>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="relative w-16 h-16 mb-4">
              <Loader2 className="animate-spin text-emerald-500 absolute inset-0" size={64} />
            </div>
            <p className="text-slate-300">{t('common.loading')}</p>
          </div>
        )}

        {error && !loading && (
          <div className="bg-gradient-to-r from-red-500/10 to-red-600/10 border border-red-500/30 rounded-xl p-6 mb-6 max-w-md mx-auto backdrop-blur-sm animate-in fade-in">
            <p className="text-red-300 text-center mb-4">{error}</p>
            <button
              onClick={handleBack}
              className="w-full bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-semibold py-2 px-4 rounded-lg transition duration-300 transform hover:scale-105 active:scale-95"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Scanner View */}
        {currentView === 'scanner' && (
          <>
            {!loading && !product && !error && (
              <BarcodeScanner onScanSuccess={handleScanSuccess} />
            )}

            {!loading && product && (
              <ProductDetails
                product={product}
                ingredients={ingredients}
                onBack={handleBack}
                user={user}
              />
            )}
          </>
        )}

        {/* Diet Plans View */}
        {currentView === 'diet' && (
          <DietPlansPage userId={user.id} hasAccess={isVip} onLockedClick={openPricing} />
        )}

        {/* Agent Chat View (guided wellness chat, VIP-only) */}
        {currentView === 'chat' && (
          <AgentChat userId={user.id} hasAccess={isVip} isAdmin={isAdmin} onLockedClick={openPricing} />
        )}

        {/* Admin Panel View */}
        {currentView === 'admin' && isAdmin && (
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="flex gap-2 bg-slate-700/30 p-1 rounded-lg border border-slate-600">
                <button
                  onClick={() => setAdminTab('exercises')}
                  className={`px-4 py-2 rounded font-semibold transition text-xs md:text-sm ${
                    adminTab === 'exercises'
                      ? 'bg-emerald-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Exercise Library
                </button>
                <button
                  onClick={() => setAdminTab('scans')}
                  className={`px-4 py-2 rounded font-semibold transition text-xs md:text-sm ${
                    adminTab === 'scans'
                      ? 'bg-emerald-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Scanned Barcodes
                </button>
              </div>
            </div>
            {adminTab === 'exercises' ? <AdminPanel /> : <ScanLogAdmin />}
          </div>
        )}

        {/* Profile View */}
        {currentView === 'profile' && (
          <ProfilePage
            user={user}
            isPremium={isPremium}
            isAdmin={isAdmin}
            subscription={subscription}
            onCancelSubscription={handleCancelSubscription}
            onUpgrade={openPricing}
            cancelling={paymentBusy}
          />
        )}

      {showPricing && (
        <PricingPage onSelectPlan={handleSelectPlan} onClose={() => setShowPricing(false)} />
      )}

      {subscribedPlanName && (
        <PaymentResultModal
          planName={subscribedPlanName}
          error={null}
          busy={false}
          onDone={() => { setSubscribedPlanName(null); refreshSubscription(); }}
        />
      )}

      {paymentError && (
        <PaymentResultModal
          planName=""
          error={paymentError}
          busy={false}
          onDone={() => setPaymentError(null)}
        />
      )}
      </div>
    </div>
  );
}

export default App;
