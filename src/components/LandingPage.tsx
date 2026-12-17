import { ScanLine, Apple, MessageCircle, HeartPulse, ShieldCheck, ChevronRight, Leaf } from 'lucide-react';

type LandingPageProps = { standalone?: string };

const FEATURES = [
  {
    icon: ScanLine,
    title: 'Barcode Scanner',
    text: 'Scan any packaged product to instantly see its ingredients, sugar content and health score.',
  },
  {
    icon: Apple,
    title: 'Diet Plans',
    text: 'Personalized Ayurveda diet plans built around your body type and health goals. (VIP)',
  },
  {
    icon: HeartPulse,
    title: 'Guided Wellness Chat',
    text: 'A guided chat that suggests gentle exercises and meditation, with videos, matched to your needs. (VIP)',
  },
  {
    icon: MessageCircle,
    title: 'Verified Agent Support',
    text: 'Chat with verified health agents who can read your shared assessments and guide you personally. (VIP)',
  },
];

const STEPS = [
  { title: 'Sign up free', text: 'Create your account in under a minute — name, age and city is all we ask.' },
  { title: 'Scan or ask', text: 'Scan a product barcode before you buy, or start a guided wellness chat.' },
  { title: 'Get insights', text: 'See what is really inside your food and get gentle, sensible wellness suggestions.' },
];

const FAQS = [
  {
    q: 'Is this app medical advice?',
    a: 'This app gives general wellness information and does not replace a doctor. For any medical concern, please consult a qualified doctor.',
  },
  {
    q: 'Is the barcode scanner free?',
    a: 'Yes. Scanning products and seeing ingredients and health insights is free for every registered user.',
  },
  {
    q: 'What do I get with VIP?',
    a: 'VIP unlocks personalized diet plans, the guided wellness chat with exercise and meditation videos, and chat with verified agents.',
  },
  {
    q: 'Do real payments happen in the app?',
    a: 'Subscriptions are currently in test mode — clearly labelled, and no real money is ever charged.',
  },
  {
    q: 'Who can see my health answers?',
    a: 'Only you. Your wellness chat answers stay private unless you choose to share an assessment with your verified agent.',
  },
];

const LEGAL_PAGES: Record<string, { title: string; body: string[] }> = {
  '/privacy': {
    title: 'Privacy Policy',
    body: [
      'We collect only the information needed to run the app: your name, age, city, the products you scan, and the wellness answers you choose to give.',
      'Your health answers and chat messages are visible only to you. A verified agent can read a wellness assessment only after you choose to share it. Admins can manage the exercise library but do not browse your personal data.',
      'We never sell your data. You can delete your health data at any time from the guided wellness chat inside Agent Chat, using the "Delete my health data" button, which erases your saved assessments and consent.',
      'We save the barcodes you scan, with the date and time, linked to your account. You can delete this history at any time.',
      'Account data is stored securely with our database provider. For questions about your data, use the Contact page.',
    ],
  },
  '/terms': {
    title: 'Terms of Use',
    body: [
      'By using Scan To Decode you agree to these terms. The app is provided for general information and personal wellness use.',
      'You must be 18 or older to use the guided wellness chat. You agree not to misuse the app, attempt to access other users\' data, or disrupt the service.',
      'Subscriptions may be offered in test mode for evaluation purposes; test subscriptions carry no charge and grant the same access during testing.',
      'We may update these terms as the app evolves. Continued use after changes means you accept the updated terms.',
    ],
  },
  '/disclaimer': {
    title: 'Disclaimer',
    body: [
      'This app gives general wellness information and does not replace a doctor.',
      'The barcode scanner provides ingredient and nutrition insights for general awareness only. The wellness chat and diet plans offer general suggestions, not diagnosis or treatment.',
      'Never start exercise if you have been told not to. Stop immediately if you feel pain or dizziness. If a problem does not improve in 1 to 2 weeks, see a doctor.',
      'In an emergency — chest pain, breathlessness, fainting, sudden weakness, thoughts of self-harm — call 112 (India emergency) immediately. For mental health support, Tele-MANAS is available free at 14416.',
    ],
  },
  '/contact': {
    title: 'Contact Us',
    body: [
      'Questions, feedback or a privacy request? We would love to hear from you.',
      'Email: support@scantodecode.app',
      'We usually reply within 2 working days. For account deletion requests, include the email you signed up with.',
    ],
  },
};

export default function LandingPage({ standalone }: LandingPageProps) {
  const legal = standalone ? LEGAL_PAGES[standalone] : null;

  if (legal) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200">
        <header className="max-w-3xl mx-auto px-6 py-8 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2 text-white font-bold">
            <Leaf className="text-emerald-400" size={22} /> Scan To Decode
          </a>
          <a href="/" className="text-sm text-emerald-400 hover:text-emerald-300">Back to home</a>
        </header>
        <main className="max-w-3xl mx-auto px-6 pb-20">
          <h1 className="text-3xl font-bold text-white mb-6">{legal.title}</h1>
          <div className="space-y-4 text-sm leading-relaxed text-slate-300">
            {legal.body.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-slate-200">
      {/* Nav */}
      <nav className="max-w-6xl mx-auto flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 text-white font-bold text-lg">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-1.5">
            <Leaf className="w-4 h-4 text-white" />
          </div>
          Scan To Decode
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#how" className="hover:text-white transition">How it works</a>
            <a href="#faq" className="hover:text-white transition">FAQ</a>
          </div>
          <a
            href="/login"
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold text-sm py-2.5 px-5 rounded-lg transition transform hover:scale-105 active:scale-95 shadow-lg"
          >
            Login / Sign up
          </a>
        </div>
      </nav>

      {/* Hero */}
      <header className="max-w-4xl mx-auto text-center px-6 pt-16 pb-20">
        <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold px-4 py-1.5 rounded-full mb-6">
          <ScanLine size={14} /> Know what is really in your food
        </div>
        <h1 className="text-4xl md:text-6xl font-bold text-white leading-tight mb-6">
          Scan a barcode.<br />
          <span className="bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text text-transparent">
            Understand your health.
          </span>
        </h1>
        <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-4">
          Scan any product's barcode to instantly see its full ingredients, sugar content and health score — before you buy or eat it.
        </p>
        <p className="text-slate-400 max-w-2xl mx-auto mb-8">
          Then go further: get personalized Ayurveda diet plans and a guided wellness chat with exercises and meditation, all in one app.
        </p>
        <a
          href="/login"
          className="inline-block bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold py-3.5 px-8 rounded-lg transition transform hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/25"
        >
          Login / Sign up — it's free
        </a>
      </header>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-white text-center mb-12">Everything in one app</h2>
        <div className="grid md:grid-cols-2 gap-5">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-7 hover:border-emerald-500/40 transition">
              <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-3 w-fit mb-4">
                <f.icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="max-w-5xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-white text-center mb-12">How it works</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => (
            <div key={s.title} className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300 font-bold text-lg">
                {i + 1}
              </div>
              <h3 className="font-bold text-white mb-2">{s.title}</h3>
              <p className="text-sm text-slate-400">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-white text-center mb-10">Frequently asked questions</h2>
        <div className="space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="group bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
              <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer text-sm font-semibold text-white list-none">
                {f.q}
                <ChevronRight size={16} className="text-slate-400 group-open:rotate-90 transition" />
              </summary>
              <p className="px-5 pb-4 text-sm text-slate-400 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-4xl mx-auto px-6 py-16 text-center">
        <div className="bg-gradient-to-r from-emerald-500/15 to-blue-500/15 border border-emerald-500/30 rounded-2xl p-10">
          <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-3">Start making informed choices today</h2>
          <p className="text-slate-400 text-sm mb-6">Free to join. No card needed. Your data stays yours.</p>
          <a
            href="/login"
            className="inline-block bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold py-3 px-8 rounded-lg transition transform hover:scale-105 active:scale-95 shadow-lg"
          >
            Login / Sign up
          </a>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-800 mt-8">
      <div className="max-w-6xl mx-auto px-6 py-10 text-center">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm mb-4">
          <a href="/privacy/" className="text-slate-400 hover:text-emerald-400 transition">Privacy Policy</a>
          <a href="/terms/" className="text-slate-400 hover:text-emerald-400 transition">Terms</a>
          <a href="/disclaimer/" className="text-slate-400 hover:text-emerald-400 transition">Disclaimer</a>
          <a href="/contact/" className="text-slate-400 hover:text-emerald-400 transition">Contact Us</a>
        </div>
        <p className="text-xs text-slate-500">© {new Date().getFullYear()} Scan To Decode. This app gives general wellness information and does not replace a doctor.</p>
      </div>
    </footer>
  );
}
