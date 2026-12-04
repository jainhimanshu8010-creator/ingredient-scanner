import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  DISCLAIMER,
  CONDITION_OPTIONS,
  PROBLEM_OPTIONS,
  evaluateWellness,
  WellnessAnswers,
  WellnessResult,
  Exercise,
} from '../lib/wellnessEngine';
import {
  HeartPulse, ShieldAlert, Phone, Video, Lock, Trash2, AlertTriangle, Play, Send,
} from 'lucide-react';

type Step =
  | 'consent_adult' | 'consent_agree' | 'problem' | 'duration' | 'severity' | 'trigger'
  | 'age' | 'conditions' | 'special' | 'lifestyle' | 'result';

type ChatMessage = {
  from: 'bot' | 'user';
  text: string;
  buttons?: { label: string; action: string }[];
};

const DURATIONS = ['Less than 1 week', '1-4 weeks', '1-6 months', 'More than 6 months'];
const WORSE_OPTIONS = ['Sitting long', 'Movement', 'No clear pattern'];
const EMERGENCY_OPTIONS = [
  { key: 'none', label: 'None of these' },
  { key: 'chest_pain', label: 'Chest pain' },
  { key: 'breathlessness', label: 'Breathlessness' },
  { key: 'fainting', label: 'Fainting' },
  { key: 'sudden_weakness_numbness', label: 'Sudden weakness / numbness' },
  { key: 'severe_pain', label: 'Severe or sudden pain' },
  { key: 'bladder_bowel_loss', label: 'Loss of bladder/bowel control' },
  { key: 'high_fever', label: 'High fever' },
  { key: 'major_injury', label: 'Recent major injury' },
];

export function WellnessAssistant({ userId }: { userId: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [step, setStep] = useState<Step>('consent_adult');
  const [answers, setAnswers] = useState<WellnessAnswers>({ conditions: [] });
  const [result, setResult] = useState<WellnessResult | null>(null);
  const [assessments, setAssessments] = useState<{ id: string; shared_with_agent: boolean }[]>([]);
  const [input, setInput] = useState('');
  const [otherMode, setOtherMode] = useState(false);
  const [consented, setConsented] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const say = (msg: ChatMessage) => setMessages((prev) => [...prev, msg]);
  const reply = (text: string) => setMessages((prev) => [...prev, { from: 'user', text }]);

  const loadAssessments = async () => {
    const { data } = await supabase
      .from('wellness_assessments')
      .select('id, shared_with_agent')
      .order('created_at', { ascending: false })
      .limit(10);
    setAssessments((data as { id: string; shared_with_agent: boolean }[]) ?? []);
  };

  // Returning user with saved consent skips the consent questions.
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('wellness_consents')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (data?.agreed && data?.is_adult) {
        setConsented(true);
        say({ from: 'bot', text: 'Welcome back! Let us continue with your wellness check.' });
        askProblem();
      } else {
        say({
          from: 'bot',
          text: `Namaste! ${DISCLAIMER}`,
        });
        say({
          from: 'bot',
          text: 'Are you 18 years or older?',
          buttons: [
            { label: 'Yes, I am 18+', action: 'adult_yes' },
            { label: 'No', action: 'adult_no' },
          ],
        });
        setStep('consent_adult');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const askProblem = () => {
    say({
      from: 'bot',
      text: 'What is your main problem?',
      buttons: PROBLEM_OPTIONS.map((p) => ({ label: p.label, action: `problem:${p.key}` })),
    });
    setStep('problem');
  };

  const handleButton = async (action: string) => {
    const [type, ...rest] = action.split(':');
    const value = rest.join(':');

    if (type === 'adult_yes') {
      reply('Yes, I am 18+');
      set({ isAdult: true });
      say({
        from: 'bot',
        text: 'I will ask about your health to suggest exercises. Do you agree to continue?',
        buttons: [
          { label: 'I Agree', action: 'agree_yes' },
          { label: 'No', action: 'agree_no' },
        ],
      });
      setStep('consent_agree');
      return;
    }

    if (type === 'agree_yes') {
      reply('I Agree');
      set({ consent: true });
      setConsented(true);
      await supabase
        .from('wellness_consents')
        .upsert({ user_id: userId, is_adult: true, agreed: true, consent_at: new Date().toISOString() });
      askProblem();
      return;
    }

    if (type === 'adult_no' || type === 'agree_no') {
      reply(type === 'adult_no' ? 'No' : 'No');
      say({
        from: 'bot',
        text:
          type === 'adult_no'
            ? 'This assistant is only for users aged 18 and above. Thank you for your honesty.'
            : 'No problem. We will not ask any health questions.',
      });
      say({
        from: 'bot',
        text: 'You can come back anytime. Take care!',
        buttons: [{ label: 'Start again', action: 'restart' }],
      });
      setStep('consent_adult');
      return;
    }

    if (type === 'restart') {
      reply('Start again');
      setAnswers({ conditions: [] });
      setResult(null);
      setMessages([]);
      say({ from: 'bot', text: `Namaste! ${DISCLAIMER}` });
      say({
        from: 'bot',
        text: 'Are you 18 years or older?',
        buttons: [
          { label: 'Yes, I am 18+', action: 'adult_yes' },
          { label: 'No', action: 'adult_no' },
        ],
      });
      setStep('consent_adult');
      return;
    }

    if (type === 'problem') {
      if (value === 'other') {
        reply('Other');
        say({ from: 'bot', text: 'Please describe your problem in a few words:' });
        setOtherMode(true);
        setStep('problem');
        return;
      }
      const label = PROBLEM_OPTIONS.find((p) => p.key === value)?.label ?? value;
      reply(label);
      set({ main_problem: value, main_problem_other: undefined });
      say({
        from: 'bot',
        text: 'How long have you had this?',
        buttons: DURATIONS.map((d) => ({ label: d, action: `duration:${d}` })),
      });
      setStep('duration');
      return;
    }

    if (type === 'duration') {
      reply(value);
      set({ duration: value });
      say({
        from: 'bot',
        text: 'How severe is it, on a scale of 1 to 10?',
        buttons: Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), action: `severity:${i + 1}` })),
      });
      setStep('severity');
      return;
    }

    if (type === 'severity') {
      reply(`Severity: ${value}/10`);
      set({ severity: parseInt(value) });
      say({
        from: 'bot',
        text: 'What makes it worse? (optional)',
        buttons: [
          ...WORSE_OPTIONS.map((d) => ({ label: d, action: `trigger:${d}` })),
          { label: 'Skip', action: 'trigger:skip' },
        ],
      });
      setStep('trigger');
      return;
    }

    if (type === 'trigger') {
      if (value !== 'skip') reply(value);
      set({ worse_trigger: value === 'skip' ? undefined : value });
      say({ from: 'bot', text: 'How old are you? (You can also share gender, height and weight - all optional)' });
      setStep('age');
      return;
    }

    if (type === 'condition') {
      const label = CONDITION_OPTIONS.find((c) => c.key === value)?.label ?? value;
      const current = answers.conditions ?? [];
      set({
        conditions: current.includes(value)
          ? current.filter((c) => c !== value)
          : [...current, value],
      });
      reply(label);
      return;
    }

    if (type === 'conditions_done') {
      reply('Continue');
      say({
        from: 'bot',
        text: 'Are you pregnant?',
        buttons: [
          { label: 'Yes', action: 'pregnant:yes' },
          { label: 'No', action: 'pregnant:no' },
        ],
      });
      setStep('special');
      return;
    }

    if (type === 'pregnant') {
      reply(value === 'yes' ? 'Yes' : 'No');
      set({ pregnant: value });
      say({
        from: 'bot',
        text: 'Have you had surgery or a serious injury recently?',
        buttons: [
          { label: 'Yes', action: 'surgery:yes' },
          { label: 'No', action: 'surgery:no' },
        ],
      });
      return;
    }

    if (type === 'surgery') {
      reply(value === 'yes' ? 'Yes' : 'No');
      set({ recent_surgery: value });
      say({ from: 'bot', text: 'Current medicines? (optional - type "none" to skip)' });
      setStep('special');
      return;
    }

    if (type === 'emergency') {
      reply(EMERGENCY_OPTIONS.find((o) => o.key === value)?.label ?? value);
      set({ emergency_flag: value });
      say({
        from: 'bot',
        text: 'What is your yoga experience?',
        buttons: ['Beginner', 'Some experience', 'Experienced'].map((o) => ({ label: o, action: `yoga:${o}` })),
      });
      setStep('lifestyle');
      return;
    }

    if (type === 'yoga') {
      reply(value);
      set({ yoga_experience: value });
      say({
        from: 'bot',
        text: 'How much time can you give daily?',
        buttons: ['10 minutes', '20 minutes', '30+ minutes'].map((o) => ({ label: o, action: `time:${o}` })),
      });
      return;
    }

    if (type === 'time') {
      reply(value);
      set({ time_available: value });
      say({
        from: 'bot',
        text: 'How active is your daily life?',
        buttons: ['Mostly sitting', 'Lightly active', 'Very active'].map((o) => ({ label: o, action: `activity:${o}` })),
      });
      return;
    }

    if (type === 'activity') {
      reply(value);
      set({ activity_level: value });
      const final = { ...answers, activity_level: value };
      await finish(final);
      return;
    }
  };

  const finish = async (final: WellnessAnswers) => {
    const libraryRes = await supabase.from('exercise_library').select('*').eq('approved', true);
    const library = (libraryRes.data as Exercise[]) ?? [];
    const evaluation = evaluateWellness(final, library);
    setResult(evaluation);
    say({ from: 'bot', text: evaluation.message });
    if (evaluation.outcome === 'routine' && evaluation.exercises.length > 0) {
      say({
        from: 'bot',
        text: `Here are your suggestions: ${evaluation.exercises.map((e) => e.name).join(', ')}. Details are below the chat.`,
      });
    }
    setStep('result');
    await supabase.from('wellness_assessments').insert({
      answers: final,
      flags: evaluation.flags,
      outcome: evaluation.outcome,
    });
    loadAssessments();
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;
    setInput('');

    if (step === 'problem' && otherMode) {
      setOtherMode(false);
      reply(text);
      set({ main_problem: 'other', main_problem_other: text });
      const quickCheck = evaluateWellness({ ...answers, main_problem: 'other', main_problem_other: text }, []);
      if (quickCheck.outcome !== 'routine') {
        await finish({ ...answers, main_problem: 'other', main_problem_other: text });
        return;
      }
      say({
        from: 'bot',
        text: 'Thank you. How long have you had this?',
        buttons: DURATIONS.map((d) => ({ label: d, action: `duration:${d}` })),
      });
      setStep('duration');
      return;
    }

    if (step === 'trigger') {
      reply(text);
      set({ worse_trigger: text });
      say({ from: 'bot', text: 'How old are you? (You can also share gender, height and weight - all optional)' });
      setStep('age');
      return;
    }

    if (step === 'age') {
      reply(text);
      const age = parseInt(text);
      set(Number.isFinite(age) ? { age } : {});
      say({
        from: 'bot',
        text: 'Any existing conditions? Tap all that apply, then Continue.',
        buttons: [
          ...CONDITION_OPTIONS.map((c) => ({ label: c.label, action: `condition:${c.key}` })),
          { label: 'Continue', action: 'conditions_done' },
        ],
      });
      setStep('conditions');
      return;
    }

    if (step === 'special') {
      const lower = text.toLowerCase();
      if (answers.pregnant && !answers.recent_surgery) {
        reply(text);
        set({ recent_surgery: 'no' });
        say({ from: 'bot', text: 'Current medicines? (optional - type "none" to skip)' });
        return;
      }
      reply(text);
      set({ medicines: text });
      say({
        from: 'bot',
        text: 'Do you have any of these right now?',
        buttons: EMERGENCY_OPTIONS.map((o) => ({ label: o.label, action: `emergency:${o.key}` })),
      });
      return;
    }

    if (step === 'lifestyle') {
      reply(text);
      set({ yoga_experience: text });
      say({
        from: 'bot',
        text: 'How much time can you give daily?',
        buttons: ['10 minutes', '20 minutes', '30+ minutes'].map((o) => ({ label: o, action: `time:${o}` })),
      });
      return;
    }

    // Generic: acknowledge and move to problem if nothing else matches.
    reply(text);
  };

  const deleteMyData = async () => {
    await supabase.from('wellness_assessments').delete().eq('user_id', userId);
    await supabase.from('wellness_consents').delete().eq('user_id', userId);
    setAssessments([]);
    setAnswers({ conditions: [] });
    setResult(null);
    setConsented(false);
    setMessages([]);
    say({ from: 'bot', text: `Your health data has been deleted. Namaste! ${DISCLAIMER}` });
    say({
      from: 'bot',
      text: 'Are you 18 years or older?',
      buttons: [
        { label: 'Yes, I am 18+', action: 'adult_yes' },
        { label: 'No', action: 'adult_no' },
      ],
    });
    setStep('consent_adult');
  };

  const toggleShare = async (id: string, current: boolean) => {
    await supabase
      .from('wellness_assessments')
      .update({ shared_with_agent: !current })
      .eq('id', id);
    loadAssessments();
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-6 flex flex-col h-[70vh]">
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
            <HeartPulse className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Wellness Assistant</h2>
            <p className="text-slate-400 text-xs">{DISCLAIMER}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                  msg.from === 'user'
                    ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-50'
                    : 'bg-slate-700/50 border border-slate-600 text-slate-200'
                }`}
              >
                <p>{msg.text}</p>
                {msg.buttons && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {msg.buttons.map((b) => (
                      <button
                        key={b.action + b.label}
                        onClick={() => handleButton(b.action)}
                        className="bg-emerald-500/20 hover:bg-emerald-500/40 border border-emerald-500/40 text-emerald-100 text-xs font-semibold py-2 px-3 rounded-lg transition"
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={consented ? 'Type your answer…' : 'Please agree above to continue…'}
            disabled={!consented}
            className="flex-1 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSend}
            disabled={!consented || !input.trim()}
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-600 disabled:to-slate-700 disabled:opacity-50 text-white rounded-lg px-4 transition"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      {result && (
        <div className="space-y-4">
          {(result.outcome === 'crisis' || result.outcome === 'emergency') && (
            <div className="bg-red-500/15 border-2 border-red-500/50 rounded-xl p-5 text-center space-y-3">
              <ShieldAlert size={36} className="mx-auto text-red-400" />
              <p className="text-red-100 text-sm">{result.message}</p>
              <a
                href={`tel:${result.outcome === 'crisis' ? '14416' : '112'}`}
                className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-bold py-2.5 px-5 rounded-lg transition"
              >
                <Phone size={16} /> Call {result.outcome === 'crisis' ? 'Tele-MANAS 14416' : '112'}
              </a>
            </div>
          )}

          {result.outcome === 'refer_doctor' && (
            <div className="bg-amber-500/15 border-2 border-amber-500/50 rounded-xl p-5 text-center space-y-2">
              <AlertTriangle size={32} className="mx-auto text-amber-400" />
              <p className="text-amber-100 text-sm">{result.message}</p>
            </div>
          )}

          {result.outcome === 'routine' && result.exercises.map((ex) => (
            <ExerciseCard key={ex.id} exercise={ex} />
          ))}

          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50 space-y-3 max-w-2xl mx-auto">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Privacy</p>
            {assessments.map((a) => (
              <label key={a.id} className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={a.shared_with_agent}
                  onChange={() => toggleShare(a.id, a.shared_with_agent)}
                  className="w-3.5 h-3.5 accent-emerald-500"
                />
                Share this assessment with my agent
              </label>
            ))}
            <button
              onClick={deleteMyData}
              className="flex items-center gap-2 text-xs text-red-400 hover:text-red-300 transition"
            >
              <Trash2 size={14} /> Delete my health data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ExerciseCard({ exercise }: { exercise: Exercise }) {
  return (
    <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 overflow-hidden max-w-2xl mx-auto w-full">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h4 className="font-bold text-white">{exercise.name}</h4>
          <span className="flex-shrink-0 text-xs bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full">
            {exercise.level}
          </span>
        </div>
        <p className="text-xs text-slate-400 mb-3">{exercise.duration_minutes} minutes</p>

        {exercise.video_url ? (
          <div className="aspect-video mb-4 rounded-lg overflow-hidden bg-slate-900">
            <iframe
              src={exercise.video_url.replace('watch?v=', 'embed/')}
              title={exercise.name}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="aspect-video mb-4 rounded-lg bg-slate-900/70 flex flex-col items-center justify-center gap-2 border border-slate-700/50">
            <Video size={28} className="text-slate-500" />
            <p className="text-xs text-slate-500">Video coming soon</p>
          </div>
        )}

        <ol className="space-y-1.5 mb-3">
          {exercise.instructions.map((s, i) => (
            <li key={i} className="text-sm text-slate-300 flex gap-2">
              <span className="text-emerald-400 font-semibold">{i + 1}.</span> {s}
            </li>
          ))}
        </ol>

        {exercise.precautions && (
          <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
            {exercise.precautions}
          </p>
        )}
        <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
          <Play size={10} /> Stop if you feel pain or dizziness.
        </p>
      </div>
    </div>
  );
}

export function WellnessLocked({ onLockedClick }: { onLockedClick: () => void }) {
  return (
    <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8 text-center max-w-2xl mx-auto">
      <Lock size={40} className="mx-auto text-amber-400 mb-4" />
      <p className="text-slate-300 mb-1 font-semibold">Wellness Assistant is a VIP feature</p>
      <p className="text-slate-400 text-sm mb-4">Upgrade to VIP for guided wellness suggestions</p>
      <button
        onClick={onLockedClick}
        className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2 px-6 rounded-lg transition transform hover:scale-105 active:scale-95"
      >
        Upgrade to VIP
      </button>
    </div>
  );
}
