import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  DISCLAIMER,
  CONDITION_OPTIONS,
  PROBLEM_LABELS,
  PROBLEM_OPTIONS,
  whyItSuits,
  pickRoutine,
  evaluateWellness,
  WellnessAnswers,
  Exercise,
} from '../lib/wellnessEngine';
import {
  Loader2, Lock, Send, Video, Play, ShieldAlert, Phone, Trash2, RefreshCw, MessageCircle,
} from 'lucide-react';

type ChatMessage = {
  id: string;
  sender_id: string | null;
  content: string;
  created_at: string;
  failed?: boolean;
};

type Bubble =
  | { kind: 'db'; id: string }
  | {
      kind: 'local';
      id: string;
      from: 'bot' | 'user';
      text: string;
      buttons?: { label: string; action: string }[];
    }
  | { kind: 'cards'; id: string; exercises: Exercise[]; problemKey: string }
  | { kind: 'typing'; id: string };

type Step =
  | 'consent_adult' | 'consent_agree' | 'declined'
  | 'problem' | 'duration' | 'severity' | 'trigger'
  | 'age' | 'conditions' | 'special' | 'lifestyle' | 'result';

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

let localId = 0;
const nextId = () => `local-${++localId}`;

export function AgentChat({
  userId,
  hasAccess,
  isAdmin,
  onLockedClick,
}: {
  userId: string;
  hasAccess: boolean;
  isAdmin: boolean;
  onLockedClick: () => void;
}) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [dbMessages, setDbMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [consented, setConsented] = useState(false);
  const [step, setStep] = useState<Step>('consent_adult');
  const [answers, setAnswers] = useState<WellnessAnswers>({ conditions: [] });
  const [typing, setTyping] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [assessments, setAssessments] = useState<{ id: string; shared_with_agent: boolean }[]>([]);
  const [showHumanAgent, setShowHumanAgent] = useState(false);
  const [savedPlan, setSavedPlan] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const bot = (text: string, buttons?: { label: string; action: string }[], delay = 500) => {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setBubbles((prev) => [...prev, { kind: 'local', id: nextId(), from: 'bot', text, buttons }]);
    }, delay);
  };

  const loadDb = useCallback(async () => {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id, sender_id, content, created_at')
      .order('created_at', { ascending: true });
    if (!error) setDbMessages((data as ChatMessage[]) ?? []);
  }, []);

  const loadAssessments = useCallback(async () => {
    const { data } = await supabase
      .from('wellness_assessments')
      .select('id, shared_with_agent')
      .order('created_at', { ascending: false })
      .limit(10);
    setAssessments((data as { id: string; shared_with_agent: boolean }[]) ?? []);
  }, []);

  useEffect(() => {
    if (!hasAccess) return;
    (async () => {
      await loadDb();
      const { data: consent } = await supabase
        .from('wellness_consents')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (consent?.agreed && consent?.is_adult) {
        setConsented(true);
        bot('Welcome back! What problem are you facing?', problemButtons(), 600);
        setStep('problem');
      } else {
        bot('Namaste! I give general wellness suggestions. This is not a diagnosis or treatment and does not replace a doctor.');
        bot('Are you 18 or older?', [
          { label: 'Yes, I am 18+', action: 'adult_yes' },
          { label: 'No', action: 'adult_no' },
        ], 900);
        setStep('consent_adult');
      }
    })();
  }, [hasAccess, userId, loadDb]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bubbles.length, dbMessages.length, typing]);

  const problemButtons = () => PROBLEM_OPTIONS.map((p) => ({ label: p.label, action: `problem:${p.key}` }));

  const sendToDb = async (content: string, localIdForRetry: string) => {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({ sender_id: userId, content })
      .select()
      .single();
    if (error) {
      console.error('Message failed', error);
      setBubbles((prev) =>
        prev.map((b) =>
          b.kind === 'local' && b.id === localIdForRetry ? { ...b, text: 'Could not send, tap to retry', buttons: [{ label: 'Retry', action: `retry:${content}` }] } : b
        )
      );
    } else {
      loadDb();
    }
  };

  const handleButton = async (action: string) => {
    const [type, ...rest] = action.split(':');
    const value = rest.join(':');

    if (type === 'retry') {
      setBubbles((prev) => [...prev, { kind: 'local', id: nextId(), from: 'user', text: value }]);
      const lid = nextId();
      setBubbles((prev) => [...prev, { kind: 'local', id: lid, from: 'user', text: value }]);
      await sendToDb(value, lid);
      return;
    }

    if (type === 'adult_yes') {
      pushUser('Yes, I am 18+');
      setAnswers((a) => ({ ...a, isAdult: true }));
      bot('I will ask about your health to suggest exercises. Do you agree to continue?', [
        { label: 'I Agree', action: 'agree_yes' },
        { label: 'No', action: 'agree_no' },
      ]);
      setStep('consent_agree');
      return;
    }

    if (type === 'agree_yes') {
      pushUser('I Agree');
      setConsented(true);
      await supabase
        .from('wellness_consents')
        .upsert({ user_id: userId, is_adult: true, agreed: true, consent_at: new Date().toISOString() });
      bot('What problem are you facing?', problemButtons());
      setStep('problem');
      return;
    }

    if (type === 'adult_no' || type === 'agree_no') {
      pushUser('No');
      bot(
        type === 'adult_no'
          ? 'This chat is only for users aged 18 and above. Thank you for your honesty. Take care!'
          : 'No problem. I will not ask about your health. Take care!'
      );
      bot('You can come back anytime.', [{ label: 'Start again', action: 'restart' }]);
      setStep('declined');
      return;
    }

    if (type === 'restart') {
      pushUser('Start again');
      setAnswers({ conditions: [] });
      setBubbles((prev) => prev.filter((b) => b.kind === 'db'));
      bot('Namaste! I give general wellness suggestions. This is not a diagnosis or treatment and does not replace a doctor.');
      bot('Are you 18 or older?', [
        { label: 'Yes, I am 18+', action: 'adult_yes' },
        { label: 'No', action: 'adult_no' },
      ], 900);
      setStep('consent_adult');
      return;
    }

    if (type === 'problem') {
      if (value === 'other') {
        pushUser('Other');
        bot('Please describe your problem in a few words (typing below):');
        setStep('problem');
        return;
      }
      pushUser(PROBLEM_LABELS[value] ?? value);
      setAnswers((a) => ({ ...a, main_problem: value, main_problem_other: undefined }));
      askDuration(value);
      return;
    }

    if (type === 'duration') {
      pushUser(value);
      setAnswers((a) => ({ ...a, duration: value }));
      bot('How severe is it, on a scale of 1 to 10?', [
        ...Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), action: `severity:${i + 1}` })),
      ]);
      setStep('severity');
      return;
    }

    if (type === 'severity') {
      pushUser(`Severity: ${value}/10`);
      setAnswers((a) => ({ ...a, severity: parseInt(value) }));
      bot('What makes it worse or better? (optional)', [
        ...WORSE_OPTIONS.map((d) => ({ label: d, action: `trigger:${d}` })),
        { label: 'Skip', action: 'trigger:skip' },
      ]);
      setStep('trigger');
      return;
    }

    if (type === 'trigger') {
      if (value !== 'skip') pushUser(value);
      setAnswers((a) => ({ ...a, worse_trigger: value === 'skip' ? undefined : value }));
      bot('How old are you? Height and weight are optional too (type them together, e.g. "30, 170cm, 70kg" or just "30").');
      setStep('age');
      return;
    }

    if (type === 'condition') {
      pushUser(CONDITION_OPTIONS.find((c) => c.key === value)?.label ?? value);
      setAnswers((a) => {
        const current = a.conditions ?? [];
        return {
          ...a,
          conditions: current.includes(value) ? current.filter((c) => c !== value) : [...current, value],
        };
      });
      return;
    }

    if (type === 'conditions_none') {
      pushUser('None');
      setAnswers((a) => ({ ...a, conditions: [] }));
      askPregnancy();
      return;
    }

    if (type === 'conditions_done') {
      pushUser('Continue');
      askPregnancy();
      return;
    }

    if (type === 'pregnant') {
      pushUser(value === 'yes' ? 'Yes' : 'No');
      setAnswers((a) => ({ ...a, pregnant: value }));
      bot('Have you had surgery or a serious injury recently?', [
        { label: 'Yes', action: 'surgery:yes' },
        { label: 'No', action: 'surgery:no' },
      ]);
      return;
    }

    if (type === 'surgery') {
      pushUser(value === 'yes' ? 'Yes' : 'No');
      setAnswers((a) => ({ ...a, recent_surgery: value }));
      bot('Current medicines? (optional - type "none" to skip)');
      setStep('special');
      return;
    }

    if (type === 'emergency') {
      pushUser(EMERGENCY_OPTIONS.find((o) => o.key === value)?.label ?? value);
      setAnswers((a) => ({ ...a, emergency_flag: value }));
      bot('What is your yoga experience?', ['Beginner', 'Some experience', 'Experienced'].map((o) => ({ label: o, action: `yoga:${o}` })));
      setStep('lifestyle');
      return;
    }

    if (type === 'yoga') {
      pushUser(value);
      setAnswers((a) => ({ ...a, yoga_experience: value }));
      bot('How much time can you give daily?', ['10 minutes', '20 minutes', '30+ minutes'].map((o) => ({ label: o, action: `time:${o}` })));
      return;
    }

    if (type === 'time') {
      pushUser(value);
      setAnswers((a) => ({ ...a, time_available: value }));
      bot('Where will you practice?', ['At home', 'Outdoors', 'A class or studio'].map((o) => ({ label: o, action: `place:${o}` })));
      return;
    }

    if (type === 'place') {
      pushUser(value);
      const final = { ...answers };
      await finish(final);
      return;
    }

    if (type === 'suggest_else') {
      pushUser('Suggest something else');
      bot('Let me find other options for the same problem.');
      const library = await fetchLibrary();
      const conditions = new Set([
        ...(answers.conditions ?? []),
        ...(answers.pregnant === 'yes' ? ['pregnancy'] : []),
        ...(answers.recent_surgery === 'yes' ? ['recent_surgery'] : []),
      ]);
      const used = new Set(shownExercises());
      const safe = library.filter(
        (ex) =>
          ex.approved &&
          ex.suitable_for.includes(answers.main_problem!) &&
          !ex.avoid_conditions.some((c) => c && conditions.has(c)) &&
          !used.has(ex.id)
      );
      if (safe.length === 0) {
        bot('I have no more suggestions for this problem right now. Would you like to talk about something else?', [{ label: 'Start a new problem', action: 'new_problem' }]);
      } else {
        setBubbles((prev) => [...prev, { kind: 'cards', id: nextId(), exercises: safe.slice(0, 5), problemKey: answers.main_problem! }]);
        bot('Stop if you feel pain or dizziness. If it does not improve in 1 to 2 weeks, see a doctor.', followUpButtons(), 900);
      }
      return;
    }

    if (type === 'new_problem') {
      pushUser('Start a new problem');
      setAnswers({ conditions: answers.conditions, isAdult: true, consent: true });
      bot('What problem are you facing?', problemButtons());
      setStep('problem');
      return;
    }

    if (type === 'save_plan') {
      pushUser('Save this plan');
      const { error } = await supabase.from('wellness_assessments').insert({
        answers,
        flags: [],
        outcome: 'routine',
        shared_with_agent: false,
      });
      if (error) {
        bot('I could not save the plan. Tap to retry.', [{ label: 'Retry save', action: 'save_plan' }]);
      } else {
        setSavedPlan(true);
        bot('Your plan is saved. You can view it anytime in this chat.');
        loadAssessments();
      }
      return;
    }

    if (type === 'talk_agent') {
      pushUser('Talk to a verified agent');
      setShowHumanAgent(true);
      bot('Sure - your messages below go to a verified human agent.');
      return;
    }
  };

  const shownExercises = () =>
    bubbles.flatMap((b) => (b.kind === 'cards' ? b.exercises.map((e) => e.id) : []));

  const pushUser = (text: string) => {
    const lid = nextId();
    setBubbles((prev) => [...prev, { kind: 'local', id: lid, from: 'user', text }]);
    sendToDb(text, lid);
  };

  const askPregnancy = () => {
    bot('Are you pregnant?', [
      { label: 'Yes', action: 'pregnant:yes' },
      { label: 'No', action: 'pregnant:no' },
    ]);
    setStep('special');
  };

  const askDuration = (problemKey: string) => {
    bot('How long has it been happening?', DURATIONS.map((d) => ({ label: d, action: `duration:${d}` })));
    setStep('duration');
  };

  const fetchLibrary = async (): Promise<Exercise[]> => {
    const { data } = await supabase.from('exercise_library').select('*').eq('approved', true);
    return ((data as Exercise[]) ?? []);
  };

  const finish = async (final: WellnessAnswers) => {
    const library = await fetchLibrary();
    const evaluation = evaluateWellness(final, library);
    const problemKey = final.main_problem ?? 'other';

    if (evaluation.outcome === 'crisis') {
      bot(evaluation.message + ' I am here to listen, but I cannot help with exercises right now.');
      bot('Please reach out now.', [
        { label: 'Call Tele-MANAS 14416', action: 'call:14416' },
        { label: 'Call 112', action: 'call:112' },
      ], 900);
      setStep('result');
      await supabase.from('wellness_assessments').insert({ answers: final, flags: evaluation.flags, outcome: evaluation.outcome });
      loadAssessments();
      return;
    }

    if (evaluation.outcome === 'emergency') {
      bot(evaluation.message);
      bot('Please get medical help now.', [{ label: 'Call 112', action: 'call:112' }], 800);
      setStep('result');
      await supabase.from('wellness_assessments').insert({ answers: final, flags: evaluation.flags, outcome: evaluation.outcome });
      loadAssessments();
      return;
    }

    if (evaluation.outcome === 'refer_doctor') {
      bot(evaluation.message);
      bot('Would you like to talk to a verified agent?', [
        { label: 'Talk to a verified agent', action: 'talk_agent' },
        { label: 'Start again', action: 'restart' },
      ], 800);
      setShowHumanAgent(true);
      setStep('result');
      await supabase.from('wellness_assessments').insert({ answers: final, flags: evaluation.flags, outcome: evaluation.outcome });
      loadAssessments();
      return;
    }

    const routine = pickRoutine(library, problemKey, new Set([
      ...(final.conditions ?? []),
      ...(final.pregnant === 'yes' ? ['pregnancy'] : []),
      ...(final.recent_surgery === 'yes' ? ['recent_surgery'] : []),
    ]));

    if (routine.length === 0) {
      bot('I do not have a safe routine for this combination right now. A doctor or verified agent should guide you personally.', [
        { label: 'Talk to a verified agent', action: 'talk_agent' },
        { label: 'Start a new problem', action: 'new_problem' },
      ]);
      setStep('result');
      return;
    }

    setBubbles((prev) => [...prev, { kind: 'cards', id: nextId(), exercises: routine, problemKey }]);
    bot('Stop if you feel pain or dizziness. If it does not improve in 1 to 2 weeks, see a doctor.', followUpButtons(), 900);
    setStep('result');
    await supabase.from('wellness_assessments').insert({ answers: final, flags: evaluation.flags, outcome: evaluation.outcome });
    loadAssessments();
  };

  const followUpButtons = () => [
    { label: 'Suggest something else', action: 'suggest_else' },
    { label: 'Start a new problem', action: 'new_problem' },
    { label: 'Save this plan', action: 'save_plan' },
  ];

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !consented) return;
    setDraft('');
    pushUser(text);

    // Free-text paths mirror the tap-button paths.
    if (step === 'problem') {
      setAnswers((a) => ({ ...a, main_problem: 'other', main_problem_other: text }));
      bot('How long has it been happening?', DURATIONS.map((d) => ({ label: d, action: `duration:${d}` })));
      setStep('duration');
      return;
    }

    if (step === 'trigger') {
      setAnswers((a) => ({ ...a, worse_trigger: text }));
      bot('How old are you? Height and weight are optional too (type them together, e.g. "30, 170cm, 70kg" or just "30").');
      setStep('age');
      return;
    }

    if (step === 'age') {
      const age = parseInt(text);
      const heightMatch = text.match(/(\d{3})\s*cm/i);
      const weightMatch = text.match(/(\d{2,3})\s*kg/i);
      setAnswers((a) => ({
        ...a,
        age: Number.isFinite(age) ? age : a.age,
        height_cm: heightMatch ? parseInt(heightMatch[1]) : a.height_cm,
        weight_kg: weightMatch ? parseInt(weightMatch[1]) : a.weight_kg,
      }));
      bot('Any existing conditions? Tap all that apply, then Continue.', [
        ...CONDITION_OPTIONS.map((c) => ({ label: c.label, action: `condition:${c.key}` })),
        { label: 'None', action: 'conditions_none' },
        { label: 'Continue', action: 'conditions_done' },
      ]);
      setStep('conditions');
      return;
    }

    if (step === 'special') {
      if (answers.pregnant && !answers.recent_surgery) {
        setAnswers((a) => ({ ...a, recent_surgery: 'no' }));
        bot('Current medicines? (optional - type "none" to skip)');
        return;
      }
      setAnswers((a) => ({ ...a, medicines: text }));
      bot('Do you have any of these right now?', EMERGENCY_OPTIONS.map((o) => ({ label: o.label, action: `emergency:${o.key}` })));
      return;
    }

    if (step === 'lifestyle') {
      setAnswers((a) => ({ ...a, yoga_experience: text }));
      bot('How much time can you give daily?', ['10 minutes', '20 minutes', '30+ minutes'].map((o) => ({ label: o, action: `time:${o}` })));
      return;
    }
  };

  const deleteMyData = async () => {
    await supabase.from('wellness_assessments').delete().eq('user_id', userId);
    await supabase.from('wellness_consents').delete().eq('user_id', userId);
    setAssessments([]);
    setAnswers({ conditions: [] });
    setConsented(false);
    setBubbles((prev) => prev.filter((b) => b.kind === 'db'));
    bot('Your health data has been deleted. Namaste! I give general wellness suggestions. This is not a diagnosis or treatment and does not replace a doctor.');
    bot('Are you 18 or older?', [
      { label: 'Yes, I am 18+', action: 'adult_yes' },
      { label: 'No', action: 'adult_no' },
    ], 900);
    setStep('consent_adult');
  };

  const toggleShare = async (id: string, current: boolean) => {
    await supabase.from('wellness_assessments').update({ shared_with_agent: !current }).eq('id', id);
    loadAssessments();
  };

  if (!hasAccess) {
    return (
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8 text-center max-w-2xl mx-auto">
        <Lock size={40} className="mx-auto text-amber-400 mb-4" />
        <p className="text-slate-300 mb-1 font-semibold">Chat with Verified Agent is a VIP feature</p>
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

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-6 flex flex-col h-[70vh]">
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
            <MessageCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Wellness Chat</h2>
            <p className="text-slate-400 text-xs">{DISCLAIMER}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
          {dbMessages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender_id === userId ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                  msg.sender_id === userId
                    ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-50'
                    : 'bg-slate-700/50 border border-slate-600 text-slate-200'
                }`}
              >
                {msg.sender_id === userId ? msg.content : `Agent: ${msg.content}`}
              </div>
            </div>
          ))}

          {bubbles.map((bubble) => {
            if (bubble.kind === 'typing') {
              return (
                <div key={bubble.id} className="flex justify-start">
                  <div className="bg-slate-700/50 border border-slate-600 px-4 py-3 rounded-2xl flex gap-1">
                    <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              );
            }

            if (bubble.kind === 'cards') {
              return (
                <div key={bubble.id} className="space-y-3">
                  {bubble.exercises.map((ex) => (
                    <ExerciseChatCard key={ex.id} exercise={ex} problemKey={bubble.problemKey} />
                  ))}
                </div>
              );
            }

            const isUser = bubble.from === 'user';
            return (
              <div key={bubble.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                    isUser
                      ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-50'
                      : 'bg-slate-700/50 border border-slate-600 text-slate-200'
                  }`}
                >
                  <p>{bubble.text}</p>
                  {bubble.buttons && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {bubble.buttons.map((b) => (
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
            );
          })}

          {typing && (
            <div className="flex justify-start">
              <div className="bg-slate-700/50 border border-slate-600 px-4 py-3 rounded-2xl flex gap-1">
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" />
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={consented ? 'Type your answer…' : 'Please agree above to continue…'}
            disabled={!consented || typing}
            className="flex-1 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSend}
            disabled={!consented || typing || !draft.trim()}
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-600 disabled:to-slate-700 disabled:opacity-50 text-white rounded-lg px-4 transition"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      {assessments.length > 0 && (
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
          <button onClick={deleteMyData} className="flex items-center gap-2 text-xs text-red-400 hover:text-red-300 transition">
            <Trash2 size={14} /> Delete my health data
          </button>
        </div>
      )}
    </div>
  );
}

function ExerciseChatCard({ exercise, problemKey }: { exercise: Exercise; problemKey: string }) {
  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] bg-slate-800/80 border border-slate-600 rounded-2xl p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="font-bold text-white text-sm">{exercise.name}</h4>
          <span className="flex-shrink-0 text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
            {exercise.level} • {exercise.duration_minutes} min
          </span>
        </div>
        <p className="text-xs text-slate-400 mb-3">{whyItSuits(exercise, problemKey)}</p>

        {exercise.video_url ? (
          <div className="aspect-video mb-3 rounded-lg overflow-hidden bg-slate-900">
            <iframe
              src={exercise.video_url.replace('watch?v=', 'embed/')}
              title={exercise.name}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="aspect-video mb-3 rounded-lg bg-slate-900/70 flex flex-col items-center justify-center gap-2 border border-slate-700/50">
            <Video size={24} className="text-slate-500" />
            <p className="text-xs text-slate-500">Video coming soon</p>
          </div>
        )}

        <ol className="space-y-1 mb-2">
          {exercise.instructions.map((s, i) => (
            <li key={i} className="text-xs text-slate-300 flex gap-2">
              <span className="text-emerald-400 font-semibold">{i + 1}.</span> {s}
            </li>
          ))}
        </ol>

        {exercise.precautions && (
          <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 mb-2">
            {exercise.precautions}
          </p>
        )}
        <p className="text-xs text-slate-400 flex items-center gap-1">
          <Play size={10} /> Stop if you feel pain or dizziness.
        </p>
      </div>
    </div>
  );
}
