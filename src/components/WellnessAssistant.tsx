import { useState, useEffect } from 'react';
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
  HeartPulse, ShieldAlert, CheckCircle2, Phone, Video, Lock, Loader2,
  Trash2, ChevronLeft, AlertTriangle, Play,
} from 'lucide-react';

type Step =
  | 'consent' | 'problem' | 'duration' | 'severity' | 'trigger'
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

export function WellnessAssistant({ userId }: { userId: string }) {
  const [step, setStep] = useState<Step>('consent');
  const [answers, setAnswers] = useState<WellnessAnswers>({ conditions: [] });
  const [otherMode, setOtherMode] = useState(false);
  const [result, setResult] = useState<WellnessResult | null>(null);
  const [assessments, setAssessments] = useState<{ id: string; shared_with_agent: boolean }[]>([]);

  const loadAssessments = async () => {
    const { data } = await supabase
      .from('wellness_assessments')
      .select('id, shared_with_agent')
      .order('created_at', { ascending: false })
      .limit(10);
    setAssessments((data as { id: string; shared_with_agent: boolean }[]) ?? []);
  };

  useEffect(() => {
    if (step === 'result') loadAssessments();
  }, [step]);

  const set = (patch: Partial<WellnessAnswers>) =>
    setAnswers((prev) => ({ ...prev, ...patch }));

  const toggleCondition = (key: string) => {
    const current = answers.conditions ?? [];
    set({
      conditions: current.includes(key)
        ? current.filter((c) => c !== key)
        : [...current, key],
    });
  };

  const finish = async (final: WellnessAnswers) => {
    const evaluation = evaluateWellness(final, []);
    setResult(evaluation);
    setStep('result');
    // Persist with full library selection applied server-side via RLS-scoped read.
    const libraryRes = await supabase
      .from('exercise_library')
      .select('*')
      .eq('approved', true);
    const library = (libraryRes.data as Exercise[]) ?? [];
    const full = evaluateWellness(final, library);
    setResult(full);
    await supabase.from('wellness_assessments').insert({
      answers: final,
      flags: full.flags,
      outcome: full.outcome,
    });
  };

  const deleteMyData = async () => {
    await supabase.from('wellness_assessments').delete().eq('user_id', userId);
    setAssessments([]);
    setAnswers({ conditions: [] });
    setResult(null);
    setStep('consent');
  };

  const toggleShare = async (id: string, current: boolean) => {
    await supabase
      .from('wellness_assessments')
      .update({ shared_with_agent: !current })
      .eq('id', id);
    loadAssessments();
  };

  const back = () => {
    const order: Step[] = ['consent', 'problem', 'duration', 'severity', 'trigger', 'age', 'conditions', 'special', 'lifestyle', 'result'];
    const idx = order.indexOf(step);
    if (idx > 0) setStep(order[idx - 1]);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
            <HeartPulse className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Wellness Assistant</h2>
            <p className="text-slate-400 text-xs">A guided wellness check with gentle suggestions</p>
          </div>
        </div>

        {step !== 'consent' && step !== 'result' && (
          <button onClick={back} className="text-slate-400 hover:text-white text-sm flex items-center gap-1 mb-4 transition">
            <ChevronLeft size={16} /> Back
          </button>
        )}

        {step === 'consent' && (
          <ConsentStep
            answers={answers}
            set={set}
            onAgree={() => setStep('problem')}
          />
        )}

        {step === 'problem' && (
          <OptionStep
            question="What is your main problem?"
            options={PROBLEM_OPTIONS.map((p) => ({ key: p.key, label: p.label }))}
            value={answers.main_problem}
            onSelect={(key) => {
              set({ main_problem: key });
              setOtherMode(key === 'other');
              if (key !== 'other') setStep('duration');
            }}
            otherMode={otherMode}
            otherValue={answers.main_problem_other ?? ''}
            onOtherChange={(v) => set({ main_problem_other: v })}
            onOtherSubmit={() => setStep('duration')}
            otherPlaceholder="Describe your problem"
          />
        )}

        {step === 'duration' && (
          <OptionStep
            question="How long have you had this?"
            options={DURATIONS.map((d) => ({ key: d, label: d }))}
            value={answers.duration}
            onSelect={(v) => { set({ duration: v }); setStep('severity'); }}
          />
        )}

        {step === 'severity' && (
          <SeverityStep
            value={answers.severity}
            onSelect={(v) => { set({ severity: v }); setStep('trigger'); }}
          />
        )}

        {step === 'trigger' && (
          <OptionStep
            question="What makes it worse? (optional)"
            options={WORSE_OPTIONS.map((d) => ({ key: d, label: d }))}
            value={answers.worse_trigger}
            onSelect={(v) => { set({ worse_trigger: v }); setStep('age'); }}
            allowSkip
            onSkip={() => setStep('age')}
            otherMode
            otherValue={answers.worse_trigger ?? ''}
            onOtherChange={(v) => set({ worse_trigger: v })}
          />
        )}

        {step === 'age' && (
          <AgeStep
            answers={answers}
            set={set}
            onNext={() => setStep('conditions')}
          />
        )}

        {step === 'conditions' && (
          <div className="space-y-5">
            <h3 className="text-lg font-semibold text-white">Any existing conditions?</h3>
            <div className="grid grid-cols-2 gap-2">
              {CONDITION_OPTIONS.map((c) => (
                <button
                  key={c.key}
                  onClick={() => toggleCondition(c.key)}
                  className={`py-2.5 px-3 rounded-lg text-sm font-medium border transition text-left ${
                    (answers.conditions ?? []).includes(c.key)
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                      : 'border-slate-600 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setStep('special')}
              className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95"
            >
              Continue
            </button>
          </div>
        )}

        {step === 'special' && (
          <SpecialStep answers={answers} set={set} onNext={() => setStep('lifestyle')} />
        )}

        {step === 'lifestyle' && (
          <LifestyleStep answers={answers} set={set} onFinish={finish} />
        )}

        {step === 'result' && result && (
          <ResultStep
            result={result}
            assessments={assessments}
            onToggleShare={toggleShare}
            onDelete={deleteMyData}
            onRestart={() => { setAnswers({ conditions: [] }); setResult(null); setStep('consent'); }}
          />
        )}
      </div>
    </div>
  );
}

function ConsentStep({
  answers, set, onAgree,
}: {
  answers: WellnessAnswers;
  set: (p: Partial<WellnessAnswers>) => void;
  onAgree: () => void;
}) {
  const adult = answers.isAdult ?? false;
  const consent = answers.consent ?? false;

  return (
    <div className="space-y-5">
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex gap-3">
        <AlertTriangle size={20} className="text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-100/90">{DISCLAIMER}</p>
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={adult}
          onChange={(e) => set({ isAdult: e.target.checked })}
          className="mt-1 w-4 h-4 accent-emerald-500"
        />
        <span className="text-sm text-slate-300">I confirm I am 18 years or older</span>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => set({ consent: e.target.checked })}
          className="mt-1 w-4 h-4 accent-emerald-500"
        />
        <span className="text-sm text-slate-300">I understand and agree to continue</span>
      </label>

      <button
        onClick={onAgree}
        disabled={!adult || !consent}
        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 disabled:from-slate-600 disabled:to-slate-700 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2"
      >
        <CheckCircle2 size={18} />
        I Agree
      </button>
    </div>
  );
}

function OptionStep({
  question, options, value, onSelect,
  allowSkip, onSkip,
  otherMode, otherValue, onOtherChange, onOtherSubmit, otherPlaceholder,
}: {
  question: string;
  options: { key: string; label: string }[];
  value?: string;
  onSelect: (key: string) => void;
  allowSkip?: boolean;
  onSkip?: () => void;
  otherMode?: boolean;
  otherValue?: string;
  onOtherChange?: (v: string) => void;
  onOtherSubmit?: () => void;
  otherPlaceholder?: string;
}) {
  const [showOther, setShowOther] = useState(false);

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-white">{question}</h3>
      <div className="space-y-2">
        {options.map((o) => (
          <button
            key={o.key}
            onClick={() => onSelect(o.key)}
            className={`w-full text-left py-3 px-4 rounded-lg text-sm font-medium border transition ${
              value === o.key
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                : 'border-slate-600 text-slate-300 hover:border-slate-500'
            }`}
          >
            {o.label}
          </button>
        ))}
        {otherMode && !showOther && (
          <button
            onClick={() => setShowOther(true)}
            className="w-full text-left py-3 px-4 rounded-lg text-sm font-medium border border-slate-600 text-slate-300 hover:border-slate-500 transition"
          >
            Other
          </button>
        )}
        {otherMode && showOther && (
          <div className="flex gap-2">
            <input
              value={otherValue ?? ''}
              onChange={(e) => onOtherChange?.(e.target.value)}
              placeholder={otherPlaceholder ?? 'Please specify'}
              className="flex-1 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
            />
            <button
              onClick={onOtherSubmit}
              disabled={!otherValue?.trim()}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-semibold px-5 rounded-lg transition text-sm"
            >
              Next
            </button>
          </div>
        )}
      </div>
      {allowSkip && (
        <button onClick={onSkip} className="text-slate-400 hover:text-white text-sm transition">
          Skip
        </button>
      )}
    </div>
  );
}

function SeverityStep({ value, onSelect }: { value?: number; onSelect: (v: number) => void }) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-white">How severe is it? (1-10)</h3>
      <div className="grid grid-cols-10 gap-1.5">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            onClick={() => onSelect(n)}
            className={`py-2.5 rounded-lg text-sm font-bold transition ${
              value === n
                ? 'bg-amber-500 text-white'
                : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-400">1 = very mild, 10 = unbearable</p>
    </div>
  );
}

function AgeStep({
  answers, set, onNext,
}: {
  answers: WellnessAnswers;
  set: (p: Partial<WellnessAnswers>) => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-white">About you</h3>
      <input
        type="number"
        value={answers.age ?? ''}
        onChange={(e) => set({ age: parseInt(e.target.value) })}
        placeholder="Age"
        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
      />
      <select
        value={answers.gender ?? ''}
        onChange={(e) => set({ gender: e.target.value })}
        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white text-sm"
      >
        <option value="">Gender (optional)</option>
        <option value="female">Female</option>
        <option value="male">Male</option>
        <option value="other">Other</option>
        <option value="prefer_not">Prefer not to say</option>
      </select>
      <div className="grid grid-cols-2 gap-3">
        <input
          type="number"
          value={answers.height_cm ?? ''}
          onChange={(e) => set({ height_cm: parseInt(e.target.value) })}
          placeholder="Height (cm, optional)"
          className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
        />
        <input
          type="number"
          value={answers.weight_kg ?? ''}
          onChange={(e) => set({ weight_kg: parseInt(e.target.value) })}
          placeholder="Weight (kg, optional)"
          className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
        />
      </div>
      <button
        onClick={onNext}
        disabled={!answers.age}
        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 disabled:from-slate-600 disabled:to-slate-700 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95 disabled:transform-none"
      >
        Continue
      </button>
    </div>
  );
}

function SpecialStep({
  answers, set, onNext,
}: {
  answers: WellnessAnswers;
  set: (p: Partial<WellnessAnswers>) => void;
  onNext: () => void;
}) {
  const yesNo = (field: 'pregnant' | 'recent_surgery', label: string) => (
    <div>
      <p className="text-sm font-medium text-slate-300 mb-2">{label}</p>
      <div className="flex gap-2">
        {['yes', 'no'].map((v) => (
          <button
            key={v}
            onClick={() => set({ [field]: v })}
            className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition ${
              answers[field] === v
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                : 'border-slate-600 text-slate-300 hover:border-slate-500'
            }`}
          >
            {v === 'yes' ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-semibold text-white">A few safety questions</h3>
      {yesNo('pregnant', 'Are you pregnant?')}
      {yesNo('recent_surgery', 'Have you had surgery or a serious injury recently?')}
      <div>
        <p className="text-sm font-medium text-slate-300 mb-2">Current medicines (optional)</p>
        <input
          value={answers.medicines ?? ''}
          onChange={(e) => set({ medicines: e.target.value })}
          placeholder="List any medicines you take"
          className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
        />
      </div>
      <div>
        <p className="text-sm font-medium text-slate-300 mb-2">Do you have any of these right now?</p>
        <div className="grid grid-cols-2 gap-2">
          {EMERGENCY_OPTIONS.map((o) => (
            <button
              key={o.key}
              onClick={() => set({ emergency_flag: o.key })}
              className={`py-2.5 px-3 rounded-lg text-xs font-medium border transition text-left ${
                answers.emergency_flag === o.key
                  ? 'bg-red-500/20 border-red-500 text-red-200'
                  : 'border-slate-600 text-slate-300 hover:border-slate-500'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={onNext}
        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95"
      >
        Continue
      </button>
    </div>
  );
}

function LifestyleStep({
  answers, set, onFinish,
}: {
  answers: WellnessAnswers;
  set: (p: Partial<WellnessAnswers>) => void;
  onFinish: (final: WellnessAnswers) => void;
}) {
  const yogaLevels = ['Beginner', 'Some experience', 'Experienced'];
  const timeOptions = ['10 minutes', '20 minutes', '30+ minutes'];
  const activityLevels = ['Mostly sitting', 'Lightly active', 'Very active'];

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-semibold text-white">Your routine</h3>
      {[
        { label: 'Yoga experience', options: yogaLevels, field: 'yoga_experience' as const },
        { label: 'Time available daily', options: timeOptions, field: 'time_available' as const },
        { label: 'Activity level', options: activityLevels, field: 'activity_level' as const },
      ].map((group) => (
        <div key={group.field}>
          <p className="text-sm font-medium text-slate-300 mb-2">{group.label}</p>
          <div className="flex flex-wrap gap-2">
            {group.options.map((o) => (
              <button
                key={o}
                onClick={() => set({ [group.field]: o })}
                className={`py-2 px-4 rounded-lg text-sm font-medium border transition ${
                  answers[group.field] === o
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                    : 'border-slate-600 text-slate-300 hover:border-slate-500'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        onClick={() => onFinish(answers)}
        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold py-3 rounded-lg transition transform hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
      >
        <CheckCircle2 size={18} />
        See My Suggestions
      </button>
    </div>
  );
}

function ResultStep({
  result, assessments, onToggleShare, onDelete, onRestart,
}: {
  result: WellnessResult;
  assessments: { id: string; shared_with_agent: boolean }[];
  onToggleShare: (id: string, current: boolean) => void;
  onDelete: () => void;
  onRestart: () => void;
}) {
  return (
    <div className="space-y-5">
      {result.outcome === 'crisis' && (
        <div className="bg-red-500/15 border-2 border-red-500/50 rounded-xl p-5 text-center space-y-3">
          <ShieldAlert size={40} className="mx-auto text-red-400" />
          <p className="text-red-100 text-sm">{result.message}</p>
          <a href="tel:14416" className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-bold py-2.5 px-5 rounded-lg transition">
            <Phone size={16} /> Call Tele-MANAS 14416
          </a>
        </div>
      )}

      {result.outcome === 'emergency' && (
        <div className="bg-red-500/15 border-2 border-red-500/50 rounded-xl p-5 text-center space-y-3">
          <ShieldAlert size={40} className="mx-auto text-red-400" />
          <p className="text-red-100 text-sm">{result.message}</p>
          <a href="tel:112" className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-bold py-2.5 px-5 rounded-lg transition">
            <Phone size={16} /> Call 112
          </a>
        </div>
      )}

      {result.outcome === 'refer_doctor' && (
        <div className="bg-amber-500/15 border-2 border-amber-500/50 rounded-xl p-5 text-center space-y-3">
          <AlertTriangle size={36} className="mx-auto text-amber-400" />
          <p className="text-amber-100 text-sm">{result.message}</p>
        </div>
      )}

      {result.outcome === 'routine' && (
        <>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
            <p className="text-sm text-emerald-100/90">{result.message}</p>
          </div>
          <div className="space-y-4">
            {result.exercises.map((ex) => (
              <ExerciseCard key={ex.id} exercise={ex} />
            ))}
          </div>
        </>
      )}

      {assessments.length > 0 && (
        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50 space-y-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Privacy</p>
          {assessments.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={a.shared_with_agent}
                  onChange={() => onToggleShare(a.id, a.shared_with_agent)}
                  className="w-3.5 h-3.5 accent-emerald-500"
                />
                Share this assessment with my agent
              </label>
            </div>
          ))}
          <button
            onClick={onDelete}
            className="flex items-center gap-2 text-xs text-red-400 hover:text-red-300 transition"
          >
            <Trash2 size={14} /> Delete my health data
          </button>
        </div>
      )}

      <button
        onClick={onRestart}
        className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-lg transition"
      >
        Start Over
      </button>
    </div>
  );
}

function ExerciseCard({ exercise }: { exercise: Exercise }) {
  return (
    <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 overflow-hidden">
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
      <Loader2 size={0} className="hidden" />
    </div>
  );
}
