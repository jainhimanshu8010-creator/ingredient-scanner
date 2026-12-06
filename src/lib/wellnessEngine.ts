export type Exercise = {
  id: string;
  name: string;
  suitable_for: string[];
  avoid_conditions: string[];
  level: string;
  duration_minutes: number;
  instructions: string[];
  precautions: string | null;
  video_url: string | null;
  approved: boolean;
};

export type WellnessAnswers = {
  isAdult?: boolean;
  consent?: boolean;
  main_problem?: string;
  main_problem_other?: string;
  duration?: string;
  severity?: number;
  worse_trigger?: string;
  age?: number;
  gender?: string;
  height_cm?: number;
  weight_kg?: number;
  conditions?: string[];
  pregnant?: string;
  recent_surgery?: string;
  medicines?: string;
  yoga_experience?: string;
  time_available?: string;
  activity_level?: string;
  emergency_flag?: string;
};

export type WellnessOutcome = 'emergency' | 'crisis' | 'refer_doctor' | 'routine';

export type WellnessResult = {
  outcome: WellnessOutcome;
  flags: string[];
  exercises: Exercise[];
  message: string;
};

export const DISCLAIMER =
  'This gives general wellness suggestions. It is not a diagnosis or treatment and does not replace a doctor.';

// Keyed to exercise_library.avoid_conditions entries.
export const CONDITION_OPTIONS = [
  { key: 'high_bp', label: 'High blood pressure' },
  { key: 'low_bp', label: 'Low blood pressure' },
  { key: 'heart_disease', label: 'Heart disease' },
  { key: 'diabetes', label: 'Diabetes' },
  { key: 'slip_disc', label: 'Slip disc' },
  { key: 'arthritis', label: 'Arthritis' },
  { key: 'asthma', label: 'Asthma' },
  { key: 'glaucoma', label: 'Glaucoma' },
  { key: 'hernia', label: 'Hernia' },
  { key: 'vertigo', label: 'Vertigo' },
];

export const PROBLEM_OPTIONS = [
  { key: 'back_pain', label: 'Back pain' },
  { key: 'neck_pain', label: 'Neck/shoulder pain' },
  { key: 'stress', label: 'Stress/anxiety' },
  { key: 'poor_sleep', label: 'Poor sleep' },
  { key: 'digestion', label: 'Digestion' },
  { key: 'low_energy', label: 'Low energy' },
  { key: 'other', label: 'Other' },
];

export const PROBLEM_LABELS: Record<string, string> = Object.fromEntries(
  PROBLEM_OPTIONS.map((p) => [p.key, p.label])
);

export function whyItSuits(exercise: Exercise, problemKey: string): string {
  const problem = PROBLEM_LABELS[problemKey] ?? problemKey;
  const reason: Record<string, string> = {
    back_pain: 'gentle spinal movement and release for back tension',
    neck_pain: 'slow, supported movement that eases neck and shoulder tightness',
    stress: 'calms the nervous system and slows the breath',
    poor_sleep: 'relaxes the body and prepares it for rest',
    digestion: 'stimulates digestion and relieves bloating',
    low_energy: 'restores alertness and gentle circulation',
  };
  return `Chosen for you because it offers ${reason[problemKey] ?? 'gentle, appropriate support'} for ${problem.toLowerCase()}.`;
}

// One meditation/breathing practice plus aasans, per the recommendation shape.
export function pickRoutine(library: Exercise[], problemKey: string, conditions: Set<string>): Exercise[] {
  const safe = library.filter(
    (ex) => ex.approved && ex.suitable_for.includes(problemKey) && !ex.avoid_conditions.some((c) => c && conditions.has(c))
  );
  const breathwork = safe.find((ex) => /anulom|bhramari|breath|meditation/i.test(ex.name));
  const aasans = safe.filter((ex) => ex !== breathwork).slice(0, 5);
  return breathwork ? [breathwork, ...aasans] : aasans;
}

const EMERGENCY_PATTERNS: { pattern: RegExp; flag: string }[] = [
  { pattern: /chest pain/i, flag: 'chest_pain' },
  { pattern: /breathless|short(ness)? of breath|can'?t breathe|trouble breathing/i, flag: 'breathlessness' },
  { pattern: /faint(ed|ing)?|black(ed)? out|passed out/i, flag: 'fainting' },
  { pattern: /sudden (weakness|numbness)|numb(ness)? on one side|face droop/i, flag: 'sudden_weakness_numbness' },
  { pattern: /severe pain|worst pain|10 out of 10 pain|unbearable pain/i, flag: 'severe_pain' },
  { pattern: /bladder|bowel|incontinence/i, flag: 'bladder_bowel_loss' },
  { pattern: /high fever|very high temperature/i, flag: 'high_fever' },
  { pattern: /accident|fell from|road accident|major injury|fracture/i, flag: 'major_injury' },
];

const CRISIS_PATTERNS: RegExp = /self.harm|hurt myself|suicide|kill myself|end my life|want to die/i;

export function detectFreeTextFlags(text: string | undefined): { emergency: string[]; crisis: boolean } {
  if (!text) return { emergency: [], crisis: false };
  const emergency = EMERGENCY_PATTERNS.filter((e) => e.pattern.test(text)).map((e) => e.flag);
  const crisis = CRISIS_PATTERNS.test(text);
  return { emergency, crisis };
}

export function evaluateWellness(answers: WellnessAnswers, library: Exercise[]): WellnessResult {
  const flags: string[] = [];

  const freeText = [
    answers.main_problem_other,
    answers.worse_trigger,
    answers.medicines,
    answers.emergency_flag,
  ].filter(Boolean) as string[];

  let crisis = false;
  for (const text of freeText) {
    const detected = detectFreeTextFlags(text);
    flags.push(...detected.emergency);
    crisis = crisis || detected.crisis;
  }

  if (answers.emergency_flag && answers.emergency_flag !== 'none') {
    flags.push(answers.emergency_flag);
  }
  if (answers.pregnant === 'yes') flags.push('pregnancy');
  if (answers.recent_surgery === 'yes') flags.push('recent_surgery');
  if ((answers.severity ?? 0) >= 8) flags.push('severity_8_plus');

  if (crisis) {
    return {
      outcome: 'crisis',
      flags,
      exercises: [],
      message:
        'You matter. Please talk to someone right now. Tele-MANAS (India): 14416. Emergency: 112. Trained counsellors are available 24/7 and the call is free.',
    };
  }

  if (flags.some((f) => EMERGENCY_PATTERNS.some((e) => e.flag === f))) {
    return {
      outcome: 'emergency',
      flags,
      exercises: [],
      message:
        'Based on what you described, please do not exercise right now. Get medical help immediately. Emergency (India): 112. This assistant cannot help further with these symptoms.',
    };
  }

  const refer =
    answers.pregnant === 'yes' ||
    answers.recent_surgery === 'yes' ||
    (answers.severity ?? 0) >= 8 ||
    answers.main_problem === 'other' ||
    !answers.main_problem;

  if (refer) {
    return {
      outcome: 'refer_doctor',
      flags,
      exercises: [],
      message:
        'Your situation needs personal guidance. Please consult a doctor, or talk to a verified health agent through Agent Chat instead of following a general routine.',
    };
  }

  const conditions = new Set([...(answers.conditions ?? [])]);
  if (answers.pregnant === 'yes') conditions.add('pregnancy');
  if (answers.recent_surgery === 'yes') conditions.add('recent_surgery');

  const safe = library.filter(
    (ex) =>
      ex.approved &&
      ex.suitable_for.includes(answers.main_problem!) &&
      !ex.avoid_conditions.some((c) => c && conditions.has(c))
  );

  const picked = safe.slice(0, 5);

  return {
    outcome: 'routine',
    flags,
    exercises: picked,
    message:
      'Here is a gentle routine for you. Stop if you feel pain or dizziness. These are general wellness suggestions, not a treatment plan.',
  };
}
