// Sample data for the User Portal — replace with real API calls once backend is ready.

export type SubscriptionTier = 'free' | 'essential' | 'standard' | 'ultimate' | 'premium';
export type AssessmentMode = 'practice' | 'mock';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';

// All questions on this platform are MCQ-family — but the question stem/structure varies.
// These subtypes match the patterns used by CBSE/ICSE/State Board school examinations.
export type McqSubtype =
  | 'standard'           // Plain single-correct MCQ
  | 'multi_correct'      // Multiple correct options
  | 'assertion_reasoning'// Assertion (A) + Reason (R) with standard 4-option key
  | 'case_study'         // Reading passage + sub-questions
  | 'hots'               // Higher Order Thinking Skills — analytical / application-based
  | 'matching';          // Match Column-A with Column-B (presented as MCQ option set)

export interface McqSubtypeMix {
  subtype: McqSubtype;
  count: number;
}

export interface SampleCourse {
  course_id: string;
  name: string;
  description: string;
  subject: string;
  total_tests: number;
  thumbnail_color: string;
  enrolled_at: string;
  exam_body?: 'ICAI' | 'ICMAI' | 'ICSI' | 'Other';
}

export interface SampleTest {
  test_id: string;
  course_id: string;
  name: string;
  subject: string;
  mode: AssessmentMode;
  question_count: number;
  time_limit_min: number;
  difficulty: Difficulty;
  negative_marking: boolean;
  negative_marking_fraction?: number;
  required_tier: SubscriptionTier;
  promo_code?: string;
  /** Discount % when promo_code is applied. 100 = free, 50 = half price, etc. Defaults to 100 if omitted. */
  promo_discount_pct?: number;
  /** Test fee in INR (admin-configured at assessment creation). 0 = free. */
  price?: number;
  published_at: string;
  is_new?: boolean;
  // Breakdown of MCQ subtypes within this test. Sum should equal question_count.
  subtype_mix?: McqSubtypeMix[];
  /** Max attempts allowed. Practice defaults to 3, mock to 1 when omitted. */
  max_attempts?: number;
}

/** Default per-mode attempt cap when `max_attempts` is not set on the test. */
export const DEFAULT_MAX_ATTEMPTS: Record<AssessmentMode, number> = {
  practice: 3,
  mock: 1,
};

/** Resolve effective max attempts for a test. */
export function getMaxAttempts(test: SampleTest): number {
  return test.max_attempts ?? DEFAULT_MAX_ATTEMPTS[test.mode];
}

export const SUBTYPE_META: Record<McqSubtype, { label: string; short: string; description: string }> = {
  standard: {
    label: 'Standard MCQ',
    short: 'MCQ',
    description: 'Single-correct multiple choice questions.',
  },
  multi_correct: {
    label: 'Multiple Correct',
    short: 'MC',
    description: 'One or more options may be correct. Partial marking may apply.',
  },
  assertion_reasoning: {
    label: 'Assertion & Reasoning',
    short: 'A&R',
    description:
      'Statement (A) and Reason (R). Standard 4-option key: both true & R explains A; both true but R does not explain A; A true R false; A false R true.',
  },
  case_study: {
    label: 'Case Study',
    short: 'Case',
    description: 'A scenario / case-let followed by 4–6 inter-linked MCQs. Heavily used in CBSE board competency-based papers.',
  },
  hots: {
    label: 'Higher Order Thinking',
    short: 'HOTS',
    description: 'Analytical and application-based MCQs requiring multi-step reasoning.',
  },
  matching: {
    label: 'Matching',
    short: 'Match',
    description: 'Match Column-A items with Column-B items, presented as MCQ option pairs.',
  },
};

export interface SampleNotification {
  notification_id: string;
  user_id: string;
  type: 'new_test' | 'subscription_expiry' | 'report_ready' | 'system';
  message: string;
  test_id?: string;
  course_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface SampleAttempt {
  attempt_id: string;
  test_id: string;
  test_name: string;
  course_id: string;
  course_name: string;
  mode: AssessmentMode;
  score: number;
  total_marks: number;
  percentage: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  time_taken_sec: number;
  date: string;
  passed: boolean;
  percentile?: number;
  malpractice_events?: number;
  auto_submitted?: boolean;
  ai_report?: SampleAIReport;
}

export interface SampleAIReport {
  report_id: string;
  attempt_id: string;
  summary: string;
  strengths: string[];
  weaknesses: { topic: string; accuracy: number; recommendation: string }[];
  time_analysis: { avg_seconds_per_question: number; slow_questions: number };
  question_reviews: {
    q_no: number;
    question: string;
    your_answer: string;
    correct_answer: string;
    is_correct: boolean;
    explanation: string;
    time_spent_sec: number;
  }[];
  recommendations: string[];
  generated_at: string;
}

export interface PlanFeatures {
  practice_tests_per_month: number | 'unlimited';
  mock_tests_per_month: number | 'unlimited' | 'none';
  ai_report_level: 'basic' | 'standard' | 'detailed' | 'full';
  history_retention_days: number | 'unlimited';
  support: string;
  download_pdf: boolean;
}

/**
 * The words on a plan's card for one billing cycle, as the backend writes them. Every figure in them is
 * already filled in by the server.
 */
export interface PlanCard {
  headline: string;
  description: string;
  included: Array<{ title: string; detail: string }>;
  excluded: string[];
  best_for: string;
  /** The button text on the card. */
  cta: string;
  badge: string | null;
}

export interface SubscriptionPlanInfo {
  /**
   * The backend's id for this plan — what an order is created against.
   *
   * Absent on the bundled fallback, which is deliberate: a plan the backend never
   * confirmed cannot be bought, so a failed plans fetch disables purchase rather
   * than letting it proceed against an id nobody checked.
   */
  plan_id?: string;
  tier: SubscriptionTier;
  name: string;
  /** One line on who the plan is for — shown under the name. */
  tagline?: string;
  price_monthly: number;
  price_yearly: number;
  /**
   * The offer's price per cycle, 0 for none: what the user pays while it is below the plan's own price
   * (`getSubscriptionPlanPrice`). It is never sent to the payment API — the server prices the order itself.
   */
  discount_price_monthly?: number;
  discount_price_yearly?: number;
  /** The offer's line for the card; null when there is no valid offer. */
  offer_text?: string | null;
  highlight?: boolean;
  /**
   * No longer sold, but still held by existing subscribers.
   *
   * Kept in the list rather than removed: `getPlan` looks a user's tier up here
   * and a missing entry would crash every screen that reads their plan. The
   * pricing page filters these out, so nobody new can buy one.
   */
  legacy?: boolean;
  features: PlanFeatures;
  /**
   * What the plan includes, as one list. For a plan whose limits differ by billing cycle this is the
   * backend's combined wording ("Monthly ₹499 — 5 mock tests … Yearly ₹1999 — 30 …"), so it is the
   * fallback; show `perksFor(plan, billing)` where a cycle is known.
   */
  perks: string[];
  /** What the plan includes when billed monthly — present when the backend has a list for that cycle. */
  perks_monthly?: string[];
  /** What the plan includes when billed yearly — present when the backend has a list for that cycle. */
  perks_yearly?: string[];
  /** The card's words for each billing cycle. Absent, the card falls back to the bundled wording. */
  cards?: { monthly?: PlanCard; yearly?: PlanCard };
  /** The test allowance when billed monthly / yearly, where the backend gives the two separately (`features.monthly` / `features.yearly`). */
  limits_monthly?: PlanLimits;
  limits_yearly?: PlanLimits;
  /** How long a purchase lasts, in days, per billing cycle. */
  duration_days_monthly?: number;
  duration_days_yearly?: number;
}

/** What a plan lets someone take, for one billing cycle. */
export interface PlanLimits {
  /** Absent when the backend's per-cycle object does not say — the plan's own top-level count stands in. */
  mock?: number | 'unlimited' | 'none';
  practice?: number | 'unlimited';
}

export interface UserUsage {
  practice_tests_attempted_month: number;
  mock_tests_attempted_month: number;
  period_start: string;
}

export interface SampleUser {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  subscription_tier: SubscriptionTier;
  subscription_expiry: string;
  otp_verified: boolean;
  created_at: string;
  usage: UserUsage;
  // Student details (school portal) — optional so existing sample literals stay valid.
  board?: string;
  date_of_birth?: string;
  gender?: string;
  student_class?: string;
  section?: string;
  roll_no?: string;
  school_name?: string;
  medium?: string;
  class_teacher?: string;
  academic_year?: string;
  /** Exam chosen at registration — a TNPSC_GROUPS id. Drives the default filters. */
  preferred_exam?: string;
}

/**
 * The plans as the backend last served them — an **offline fallback**.
 *
 * The portal reads `GET /api/v1/user/subscription/plans` (see `lib/plans.ts`) and
 * only reaches for this list when that has not loaded or has failed. It therefore
 * has one job: to say what the backend says, so a failed fetch cannot put prices
 * or limits on screen that the backend does not hold. It previously said ₹299 and
 * ₹599 while the backend charged ₹199 and ₹499.
 *
 * Do not "improve" the numbers here. Change a plan on the Admin → Plans page and
 * bring this list into line afterwards. What is *recommended* for the plans lives
 * in PLANS.md, not in code.
 *
 * `tagline` is the one field the API has no column for, so it is owned here and
 * merged onto whatever the API returns.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanInfo[] = [
  {
    tier: 'free',
    name: 'Free',
    tagline: 'See how the method works on your own syllabus',
    price_monthly: 0,
    price_yearly: 0,
    features: {
      practice_tests_per_month: 2,
      mock_tests_per_month: 'none',
      ai_report_level: 'basic',
      history_retention_days: 30,
      support: 'email',
      download_pdf: false,
    },
    perks: ['2 practice tests per month', 'Basic AI reports', '30-day history'],
  },
  {
    tier: 'essential',
    name: 'Essential',
    tagline: 'Start small. Practise smart. Improve every day.',
    price_monthly: 149,
    price_yearly: 0,
    duration_days_monthly: 30,
    features: {
      practice_tests_per_month: 15,
      mock_tests_per_month: 1,
      ai_report_level: 'standard',
      history_retention_days: 90,
      support: 'email',
      download_pdf: false,
    },
    perks: ['1 full-length mock test', '15 subject-wise practice tests', 'Detailed performance reports', 'Strength & weakness analysis', 'Top-up anytime'],
  },
  {
    tier: 'standard',
    name: 'Standard',
    tagline: 'For steady, daily preparation',
    price_monthly: 199,
    price_yearly: 1999,
    features: {
      practice_tests_per_month: 'unlimited',
      mock_tests_per_month: 3,
      ai_report_level: 'standard',
      history_retention_days: 90,
      support: 'email',
      download_pdf: false,
    },
    perks: ['Unlimited practice tests', '3 mock tests per month', 'Standard AI reports', '90-day history'],
  },
  {
    tier: 'ultimate',
    name: 'Ultimate',
    tagline: 'For the final stretch before the exam',
    price_monthly: 499,
    price_yearly: 1999,
    highlight: true,
    duration_days_monthly: 30,
    duration_days_yearly: 365,
    // The counts the backend sends for each billing cycle, mirrored here for the offline fallback only.
    limits_monthly: { mock: 5, practice: 25 },
    limits_yearly: { mock: 30, practice: 60 },
    features: {
      practice_tests_per_month: 25,
      mock_tests_per_month: 5,
      ai_report_level: 'detailed',
      history_retention_days: 365,
      support: 'priority email',
      download_pdf: false,
    },
    perks: ['Monthly ₹499 — 5 mock tests, 25 practice tests, valid 1 month', 'Yearly ₹1999 — 30 mock tests, 60 practice tests, valid 12 months', 'Full reports with AI insights'],
    perks_monthly: ['5 mock tests', '25 practice tests', 'Full reports with AI insights', 'Validity: 1 month'],
    perks_yearly: ['30 mock tests', '60 practice tests', 'Full reports with AI insights', 'Validity: 12 months'],
  },
  {
    tier: 'premium',
    name: 'Premium',
    price_monthly: 999,
    price_yearly: 9999,
    features: {
      practice_tests_per_month: 'unlimited',
      mock_tests_per_month: 'unlimited',
      ai_report_level: 'full',
      history_retention_days: 'unlimited',
      support: 'priority',
      download_pdf: true,
    },
    perks: [
      'Unlimited practice & mock tests',
      'Priority mock tests',
      'Full downloadable AI reports',
      'Unlimited history',
    ],
  },
];

/**
 * The plans the backend served, once they have loaded.
 *
 * A module-level slot rather than React state because `getPlan` is called from
 * plain functions all over the portal — limit checks, the profile page, the report
 * — that have no hook to subscribe with. The provider fills it when the fetch
 * resolves, and re-renders every consumer of the context, which is what makes the
 * new values visible.
 */
let livePlans: SubscriptionPlanInfo[] | null = null;

export function setLivePlans(plans: SubscriptionPlanInfo[] | null): void {
  livePlans = plans && plans.length > 0 ? plans : null;
}

/** What AI-written report text a plan includes. */
export function includesAiInsights(plan: SubscriptionPlanInfo): boolean {
  return plan.features.ai_report_level === 'detailed' || plan.features.ai_report_level === 'full';
}

export const TIER_ORDER: SubscriptionTier[] = ['free', 'essential', 'standard', 'ultimate', 'premium'];

export const SAMPLE_USER: SampleUser = {
  user_id: 'usr_001',
  name: 'Abhinav Sharma',
  email: 'abhinav@example.com',
  phone: '9876543210',
  subscription_tier: 'standard',
  subscription_expiry: '2026-08-14T00:00:00Z',
  otp_verified: true,
  created_at: '2026-01-15T10:00:00Z',
  usage: {
    practice_tests_attempted_month: 4,
    mock_tests_attempted_month: 1,
    period_start: '2026-05-01T00:00:00Z',
  },
};

export const SAMPLE_COURSES: SampleCourse[] = [
  {
    course_id: 'crs_ca_foundation',
    name: 'SSC CGL — Quantitative Aptitude',
    description: 'Number System & Simplification, Percentages & Ratio, Averages, Time & Work, Mensuration and Data Interpretation — full SSC CGL Tier-1 Quant syllabus.',
    subject: 'Quantitative Aptitude',
    total_tests: 22,
    thumbnail_color: 'from-blue-700 to-blue-800',
    enrolled_at: '2026-01-20T00:00:00Z',
    exam_body: 'Other',
  },
  {
    course_id: 'crs_ca_inter',
    name: 'SSC — General Science',
    description: 'Physics, Chemistry and Biology fundamentals — Motion & Force, Acids & Bases, Human Physiology, Cell Biology and everyday science for SSC & Railways.',
    subject: 'General Science',
    total_tests: 26,
    thumbnail_color: 'from-brand-700 to-brand-500',
    enrolled_at: '2026-02-25T00:00:00Z',
    exam_body: 'Other',
  },
  {
    course_id: 'crs_ca_final',
    name: 'IBPS Banking — English Language',
    description: 'Reading Comprehension, Error Spotting, Cloze Test, Para Jumbles, Sentence Improvement and Vocabulary for IBPS/SBI PO & Clerk.',
    subject: 'English Language',
    total_tests: 30,
    thumbnail_color: 'from-purple-700 to-fuchsia-800',
    enrolled_at: '2026-03-10T00:00:00Z',
    exam_body: 'Other',
  },
  {
    course_id: 'crs_gst',
    name: 'UPSC — General Studies (Polity & History)',
    description: 'Indian Polity & Constitution, Modern & Ancient History, Geography and Economy — core General Studies for UPSC Prelims.',
    subject: 'General Studies',
    total_tests: 14,
    thumbnail_color: 'from-amber-600 to-orange-700',
    enrolled_at: '2026-04-02T00:00:00Z',
  },
  {
    course_id: 'crs_income_tax',
    name: 'SSC CGL — Advanced Maths',
    description: 'Algebra, Trigonometry, Geometry, Coordinate Geometry and advanced Arithmetic drills for SSC CGL Tier-2.',
    subject: 'Quantitative Aptitude',
    total_tests: 16,
    thumbnail_color: 'from-rose-600 to-red-700',
    enrolled_at: '2026-04-15T00:00:00Z',
  },
  {
    course_id: 'crs_audit',
    name: 'RRB — General Science',
    description: 'Chemical Reactions, Acids Bases & Salts, Human Physiology, Light, Electricity and the Periodic Table for Railways (RRB) exams.',
    subject: 'General Science',
    total_tests: 12,
    thumbnail_color: 'from-emerald-700 to-teal-800',
    enrolled_at: '2026-04-18T00:00:00Z',
  },
  {
    course_id: 'crs_cma_foundation',
    name: 'IBPS — Computer Aptitude',
    description: 'Computer fundamentals for banking exams — Hardware & Software, MS Office, Networking & Internet, Database basics and Computer Abbreviations.',
    subject: 'Computer Aptitude',
    total_tests: 18,
    thumbnail_color: 'from-slate-700 to-gray-900',
    enrolled_at: '2026-04-22T00:00:00Z',
    exam_body: 'Other',
  },
];

export const SAMPLE_TESTS: SampleTest[] = [
  // ─── SSC CGL — Quantitative Aptitude ───
  {
    test_id: 'tst_caf_p1',
    course_id: 'crs_ca_foundation',
    name: 'Quantitative Aptitude — Number System & Simplification',
    subject: 'Quantitative Aptitude',
    mode: 'practice',
    question_count: 30,
    time_limit_min: 45,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-12T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 18 },
      { subtype: 'assertion_reasoning', count: 6 },
      { subtype: 'case_study', count: 6 },
    ],
  },
  {
    test_id: 'tst_caf_p2',
    course_id: 'crs_ca_foundation',
    name: 'Quantitative Aptitude — Percentages & Ratio',
    subject: 'Quantitative Aptitude',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 40,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-08T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 13 },
      { subtype: 'case_study', count: 8 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_caf_p3',
    course_id: 'crs_ca_foundation',
    name: 'Quantitative Aptitude — Averages, Time & Work',
    subject: 'Quantitative Aptitude',
    mode: 'practice',
    question_count: 20,
    time_limit_min: 30,
    difficulty: 'easy',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-25T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 14 },
      { subtype: 'assertion_reasoning', count: 4 },
      { subtype: 'hots', count: 2 },
    ],
  },
  {
    test_id: 'tst_caf_m1',
    course_id: 'crs_ca_foundation',
    name: 'SSC CGL Quant — Full Length Mock',
    subject: 'Quantitative Aptitude',
    mode: 'mock',
    question_count: 100,
    time_limit_min: 180,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-13T00:00:00Z',
    is_new: true,
    promo_code: 'MATHS26',
    promo_discount_pct: 100, // 100% off — completely free
    subtype_mix: [
      { subtype: 'standard', count: 50 },
      { subtype: 'assertion_reasoning', count: 15 },
      { subtype: 'case_study', count: 25 },
      { subtype: 'hots', count: 10 },
    ],
  },

  // ─── SSC — General Science ───
  {
    test_id: 'tst_cai_p1',
    course_id: 'crs_ca_inter',
    name: 'General Science — Human Physiology & Nutrition',
    subject: 'General Science',
    mode: 'practice',
    question_count: 30,
    time_limit_min: 50,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-09T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 16 },
      { subtype: 'case_study', count: 10 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_cai_p2',
    course_id: 'crs_ca_inter',
    name: 'General Science — Heat & Thermodynamics',
    subject: 'General Science',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 40,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-30T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 15 },
      { subtype: 'case_study', count: 6 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_cai_p3',
    course_id: 'crs_ca_inter',
    name: 'General Science — Acids, Bases & Salts',
    subject: 'General Science',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 40,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-11T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 12 },
      { subtype: 'case_study', count: 8 },
      { subtype: 'assertion_reasoning', count: 5 },
    ],
  },
  {
    test_id: 'tst_cai_p4',
    course_id: 'crs_ca_inter',
    name: 'General Science — Motion & Force',
    subject: 'General Science',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 40,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-12T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 13 },
      { subtype: 'case_study', count: 8 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_cai_m1',
    course_id: 'crs_ca_inter',
    name: 'SSC General Science — Part 1 Full Mock',
    subject: 'General Science',
    mode: 'mock',
    question_count: 100,
    time_limit_min: 180,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-13T00:00:00Z',
    is_new: true,
    promo_code: 'SCIENCE26',
    promo_discount_pct: 50, // 50% off
    subtype_mix: [
      { subtype: 'standard', count: 45 },
      { subtype: 'case_study', count: 30 },
      { subtype: 'assertion_reasoning', count: 15 },
      { subtype: 'hots', count: 10 },
    ],
  },
  {
    test_id: 'tst_cai_m2',
    course_id: 'crs_ca_inter',
    name: 'SSC General Science — Part 2 Full Mock',
    subject: 'General Science',
    mode: 'mock',
    question_count: 100,
    time_limit_min: 180,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'ultimate',
    published_at: '2026-05-13T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 50 },
      { subtype: 'case_study', count: 25 },
      { subtype: 'assertion_reasoning', count: 15 },
      { subtype: 'hots', count: 10 },
    ],
  },

  // ─── IBPS Banking — English Language ───
  {
    test_id: 'tst_cafin_p1',
    course_id: 'crs_ca_final',
    name: 'English Language — Reading Comprehension',
    subject: 'English Language',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 45,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-10T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 10 },
      { subtype: 'case_study', count: 10 },
      { subtype: 'hots', count: 5 },
    ],
  },
  {
    test_id: 'tst_cafin_p2',
    course_id: 'crs_ca_final',
    name: 'English Language — Error Spotting & Grammar',
    subject: 'English Language',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 45,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'ultimate',
    published_at: '2026-05-12T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 12 },
      { subtype: 'case_study', count: 8 },
      { subtype: 'hots', count: 5 },
    ],
  },
  {
    test_id: 'tst_cafin_p3',
    course_id: 'crs_ca_final',
    name: 'English Language — Vocabulary & Cloze Test',
    subject: 'English Language',
    mode: 'practice',
    question_count: 20,
    time_limit_min: 35,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-04-28T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 10 },
      { subtype: 'case_study', count: 6 },
      { subtype: 'assertion_reasoning', count: 4 },
    ],
  },
  {
    test_id: 'tst_cafin_p4',
    course_id: 'crs_ca_final',
    name: 'English Language — Para Jumbles & Sentence Improvement',
    subject: 'English Language',
    mode: 'practice',
    question_count: 30,
    time_limit_min: 50,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'ultimate',
    published_at: '2026-05-12T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 12 },
      { subtype: 'case_study', count: 15 },
      { subtype: 'hots', count: 3 },
    ],
  },
  {
    test_id: 'tst_cafin_m1',
    course_id: 'crs_ca_final',
    name: 'IBPS English — Full Length Mock',
    subject: 'English Language',
    mode: 'mock',
    question_count: 100,
    time_limit_min: 180,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'ultimate',
    published_at: '2026-05-13T00:00:00Z',
    is_new: true,
    promo_code: 'ENGLISH26',
    subtype_mix: [
      { subtype: 'standard', count: 35 },
      { subtype: 'case_study', count: 40 },
      { subtype: 'hots', count: 15 },
      { subtype: 'assertion_reasoning', count: 10 },
    ],
  },

  // ─── UPSC — General Studies ───
  {
    test_id: 'tst_gst_p1',
    course_id: 'crs_gst',
    name: 'General Studies — Modern Indian History',
    subject: 'General Studies',
    mode: 'practice',
    question_count: 20,
    time_limit_min: 25,
    difficulty: 'easy',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-20T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 14 },
      { subtype: 'assertion_reasoning', count: 4 },
      { subtype: 'case_study', count: 2 },
    ],
  },
  {
    test_id: 'tst_gst_p2',
    course_id: 'crs_gst',
    name: 'General Studies — Indian Geography & Climate',
    subject: 'General Studies',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 35,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-09T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 13 },
      { subtype: 'case_study', count: 8 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_gst_m1',
    course_id: 'crs_gst',
    name: 'UPSC General Studies — Full Length Mock',
    subject: 'General Studies',
    mode: 'mock',
    question_count: 80,
    time_limit_min: 120,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-12T00:00:00Z',
    is_new: true,
    promo_code: 'UPSC9GS',
    promo_discount_pct: 25, // 25% off
    subtype_mix: [
      { subtype: 'standard', count: 40 },
      { subtype: 'case_study', count: 25 },
      { subtype: 'assertion_reasoning', count: 10 },
      { subtype: 'hots', count: 5 },
    ],
  },

  // ─── SSC CGL — Advanced Maths ───
  {
    test_id: 'tst_it_p1',
    course_id: 'crs_income_tax',
    name: 'Advanced Maths — Number System & HCF/LCM',
    subject: 'Quantitative Aptitude',
    mode: 'practice',
    question_count: 20,
    time_limit_min: 30,
    difficulty: 'easy',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-18T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 14 },
      { subtype: 'case_study', count: 4 },
      { subtype: 'hots', count: 2 },
    ],
  },
  {
    test_id: 'tst_it_p2',
    course_id: 'crs_income_tax',
    name: 'Advanced Maths — Algebra & Equations',
    subject: 'Quantitative Aptitude',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 40,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-08T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 12 },
      { subtype: 'case_study', count: 9 },
      { subtype: 'hots', count: 4 },
    ],
  },
  {
    test_id: 'tst_it_m1',
    course_id: 'crs_income_tax',
    name: 'SSC CGL Advanced Maths — Full Length Mock',
    subject: 'Quantitative Aptitude',
    mode: 'mock',
    question_count: 75,
    time_limit_min: 120,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-13T00:00:00Z',
    is_new: true,
    promo_code: 'SSC10',
    subtype_mix: [
      { subtype: 'standard', count: 35 },
      { subtype: 'case_study', count: 25 },
      { subtype: 'hots', count: 10 },
      { subtype: 'assertion_reasoning', count: 5 },
    ],
  },

  // ─── RRB — General Science ───
  {
    test_id: 'tst_aud_p1',
    course_id: 'crs_audit',
    name: 'General Science — Chemical Reactions & Equations',
    subject: 'General Science',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 35,
    difficulty: 'medium',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-26T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 15 },
      { subtype: 'assertion_reasoning', count: 6 },
      { subtype: 'case_study', count: 4 },
    ],
  },
  {
    test_id: 'tst_aud_p2',
    course_id: 'crs_audit',
    name: 'General Science — Life Processes & Human Body',
    subject: 'General Science',
    mode: 'practice',
    question_count: 20,
    time_limit_min: 30,
    difficulty: 'hard',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-11T00:00:00Z',
    is_new: true,
    subtype_mix: [
      { subtype: 'standard', count: 10 },
      { subtype: 'case_study', count: 7 },
      { subtype: 'hots', count: 3 },
    ],
  },

  // ─── IBPS — Computer Aptitude ───
  {
    test_id: 'tst_cma_p1',
    course_id: 'crs_cma_foundation',
    name: 'Computer Aptitude — Hardware & Software Basics',
    subject: 'Computer Aptitude',
    mode: 'practice',
    question_count: 25,
    time_limit_min: 35,
    difficulty: 'easy',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'free',
    published_at: '2026-04-26T00:00:00Z',
    subtype_mix: [
      { subtype: 'standard', count: 18 },
      { subtype: 'assertion_reasoning', count: 4 },
      { subtype: 'hots', count: 3 },
    ],
  },
  {
    test_id: 'tst_cma_m1',
    course_id: 'crs_cma_foundation',
    name: 'IBPS Computer Aptitude — Full Length Mock',
    subject: 'Computer Aptitude',
    mode: 'mock',
    question_count: 100,
    time_limit_min: 120,
    difficulty: 'mixed',
    negative_marking: true,
    negative_marking_fraction: 0.25,
    required_tier: 'standard',
    published_at: '2026-05-12T00:00:00Z',
    is_new: true,
    promo_code: 'COMPSCI26',
    subtype_mix: [
      { subtype: 'standard', count: 55 },
      { subtype: 'case_study', count: 25 },
      { subtype: 'assertion_reasoning', count: 12 },
      { subtype: 'hots', count: 8 },
    ],
  },
];

export const SAMPLE_NOTIFICATIONS: SampleNotification[] = [
  {
    notification_id: 'ntf_01',
    user_id: 'usr_001',
    type: 'new_test',
    message: 'New mock test available: SSC CGL Quant Full Length Mock',
    test_id: 'tst_caf_m1',
    course_id: 'crs_ca_foundation',
    is_read: false,
    created_at: '2026-05-13T08:30:00Z',
  },
  {
    notification_id: 'ntf_02',
    user_id: 'usr_001',
    type: 'new_test',
    message: 'New practice test: Advanced Maths — Algebra & Equations',
    test_id: 'tst_it_p2',
    course_id: 'crs_income_tax',
    is_read: false,
    created_at: '2026-05-13T09:15:00Z',
  },
  {
    notification_id: 'ntf_03',
    user_id: 'usr_001',
    type: 'report_ready',
    message: 'Your AI report for "Quantitative Aptitude — Number System & Simplification" is ready.',
    test_id: 'tst_caf_p1',
    is_read: true,
    created_at: '2026-05-10T14:20:00Z',
  },
  {
    notification_id: 'ntf_04',
    user_id: 'usr_001',
    type: 'subscription_expiry',
    message: 'Your Standard subscription expires in 92 days. Renew to keep mock test access.',
    is_read: false,
    created_at: '2026-05-13T07:00:00Z',
  },
];

const SAMPLE_AI_REPORT_1: SampleAIReport = {
  report_id: 'rpt_01',
  attempt_id: 'att_01',
  summary:
    'Strong grasp of BODMAS simplification and place-value basics. Accuracy on percentage-to-fraction conversions dipped to 55% — data-interpretation word problems slowed you down. Focus on quick fraction–percentage equivalents and speed techniques before the next mock.',
  strengths: [
    'BODMAS simplification — 95% accuracy',
    'Number system divisibility rules — 92% accuracy',
    'Quick on direct-recall questions (≤45s per Q)',
  ],
  weaknesses: [
    {
      topic: 'Percentage & Fraction Conversions',
      accuracy: 55,
      recommendation:
        'Memorise common fraction–percentage pairs (1/2 = 50%, 1/4 = 25%, 3/4 = 75%). Solve 15 conversion questions this week to build speed.',
    },
    {
      topic: 'Data Interpretation Word Problems',
      accuracy: 62,
      recommendation:
        'Read the problem twice and underline what is asked. Practise finding a percentage of a quantity (e.g. 60% of 90) under a timer.',
    },
  ],
  time_analysis: { avg_seconds_per_question: 72, slow_questions: 4 },
  question_reviews: [
    {
      q_no: 1,
      question:
        'Simplify: 3/4 + 1/4',
      your_answer: '1',
      correct_answer: '1',
      is_correct: true,
      explanation:
        'When fractions have the same denominator, add the numerators: 3/4 + 1/4 = 4/4 = 1.',
      time_spent_sec: 45,
    },
    {
      q_no: 2,
      question:
        'Express 3/5 as a percentage.',
      your_answer: '35%',
      correct_answer: '60%',
      is_correct: false,
      explanation:
        'Multiply the fraction by 100: (3/5) × 100 = 60%. (3/5 is the same as 6/10, which is 60%.)',
      time_spent_sec: 110,
    },
    {
      q_no: 3,
      question:
        'Which value is greater: 0.7 or 0.07?',
      your_answer: '0.7',
      correct_answer: '0.7',
      is_correct: true,
      explanation: '0.7 means 7 tenths while 0.07 means 7 hundredths, so 0.7 is greater.',
      time_spent_sec: 35,
    },
  ],
  recommendations: [
    'Revisit fraction–percentage conversion — practise 45 min/day for 1 week.',
    'Attempt "Quantitative Aptitude — Number System & Simplification" again before the next mock.',
    'Make a quick-reference card of common fraction–percentage pairs and keep it handy while practising.',
  ],
  generated_at: '2026-05-10T14:20:00Z',
};

export const SAMPLE_HISTORY: SampleAttempt[] = [
  {
    attempt_id: 'att_01',
    test_id: 'tst_caf_p1',
    test_name: 'Quantitative Aptitude — Number System & Simplification',
    course_id: 'crs_ca_foundation',
    course_name: 'SSC CGL — Quantitative Aptitude',
    mode: 'practice',
    score: 25,
    total_marks: 30,
    percentage: 83,
    correct: 25,
    incorrect: 4,
    unattempted: 1,
    time_taken_sec: 1980,
    date: '2026-05-10T13:50:00Z',
    passed: true,
    malpractice_events: 0,
    auto_submitted: false,
    ai_report: SAMPLE_AI_REPORT_1,
  },
  {
    attempt_id: 'att_02',
    test_id: 'tst_gst_p1',
    test_name: 'General Studies — Modern Indian History',
    course_id: 'crs_gst',
    course_name: 'UPSC — General Studies (Polity & History)',
    mode: 'practice',
    score: 16,
    total_marks: 20,
    percentage: 80,
    correct: 16,
    incorrect: 3,
    unattempted: 1,
    time_taken_sec: 1320,
    date: '2026-05-08T11:00:00Z',
    passed: true,
    malpractice_events: 1,
    auto_submitted: false,
    ai_report: { ...SAMPLE_AI_REPORT_1, report_id: 'rpt_02', attempt_id: 'att_02' },
  },
  {
    attempt_id: 'att_03',
    test_id: 'tst_cai_p2',
    test_name: 'General Science — Heat & Thermodynamics',
    course_id: 'crs_ca_inter',
    course_name: 'SSC — General Science',
    mode: 'practice',
    score: 18,
    total_marks: 25,
    percentage: 72,
    correct: 18,
    incorrect: 6,
    unattempted: 1,
    time_taken_sec: 2280,
    date: '2026-05-05T15:30:00Z',
    passed: true,
    malpractice_events: 0,
    auto_submitted: false,
    ai_report: { ...SAMPLE_AI_REPORT_1, report_id: 'rpt_03', attempt_id: 'att_03' },
  },
  {
    attempt_id: 'att_04',
    test_id: 'tst_it_p1',
    test_name: 'Advanced Maths — Number System & HCF/LCM',
    course_id: 'crs_income_tax',
    course_name: 'SSC CGL — Advanced Maths',
    mode: 'practice',
    score: 12,
    total_marks: 20,
    percentage: 60,
    correct: 12,
    incorrect: 7,
    unattempted: 1,
    time_taken_sec: 1180,
    date: '2026-04-22T10:15:00Z',
    passed: true,
    percentile: 62,
    malpractice_events: 2,
    auto_submitted: false,
    ai_report: { ...SAMPLE_AI_REPORT_1, report_id: 'rpt_04', attempt_id: 'att_04' },
  },
];

export function isTierSufficient(userTier: SubscriptionTier, requiredTier: SubscriptionTier): boolean {
  return TIER_ORDER.indexOf(userTier) >= TIER_ORDER.indexOf(requiredTier);
}

export function getPlan(tier: SubscriptionTier): SubscriptionPlanInfo {
  // Live first, then the fallback — and always *some* answer, since a missing plan
  // would crash every screen that reads a user's own.
  return (livePlans ?? []).find(p => p.tier === tier) ?? SUBSCRIPTION_PLANS.find(p => p.tier === tier)!;
}

/**
 * Get the base price of a test (in INR).
 * If the test has an explicit `price`, use it; otherwise derive from mode + required_tier.
 * Admin sets price at assessment-creation time; this is the demo default.
 */
export function getTestPrice(test: SampleTest): number {
  if (typeof test.price === 'number') return test.price;
  // Practice tests on Free tier are free; everything else has a fee
  if (test.required_tier === 'free' && test.mode === 'practice') return 0;
  if (test.mode === 'practice') {
    if (test.required_tier === 'essential') return 49;
    if (test.required_tier === 'standard') return 49;
    if (test.required_tier === 'ultimate') return 99;
    if (test.required_tier === 'premium') return 149;
  }
  // Mock tests
  if (test.mode === 'mock') {
    if (test.required_tier === 'free') return 99;
    if (test.required_tier === 'essential') return 199;
    if (test.required_tier === 'standard') return 199;
    if (test.required_tier === 'ultimate') return 299;
    if (test.required_tier === 'premium') return 499;
  }
  return 0;
}

/**
 * Promo discount percentage (0–100). Defaults to 100% (free) when a promo_code exists.
 */
export function getPromoDiscountPct(test: SampleTest): number {
  return typeof test.promo_discount_pct === 'number' ? test.promo_discount_pct : 100;
}

/**
 * Effective price the user pays after applying a promo (if any).
 */
export function getEffectivePrice(test: SampleTest, promoApplied: boolean): number {
  const base = getTestPrice(test);
  if (!promoApplied) return base;
  const discountPct = getPromoDiscountPct(test);
  const final = Math.round(base * (1 - discountPct / 100));
  return Math.max(0, final);
}

/**
 * Subscription-level promo codes. Each code grants a percentage discount on the plan price.
 * `applies_to_tiers` (optional) restricts which tiers the code can be used on.
 * `applies_to_billing` (optional) restricts to monthly / yearly.
 */
export interface SubscriptionPromoCode {
  code: string;
  discount_pct: number;
  label: string;
  applies_to_tiers?: SubscriptionTier[];
  applies_to_billing?: ('monthly' | 'yearly')[];
}

export const SUBSCRIPTION_PROMO_CODES: SubscriptionPromoCode[] = [
  {
    code: 'WELCOME26',
    discount_pct: 50,
    label: 'New learner welcome offer — 50% off your first plan',
  },
  {
    code: 'TERM2026',
    discount_pct: 25,
    label: '25% off any yearly plan',
    applies_to_billing: ['yearly'],
  },
  {
    code: 'PREMIUM50',
    discount_pct: 50,
    label: '50% off Premium',
    applies_to_tiers: ['premium'],
  },
  {
    code: 'STUDENT100',
    discount_pct: 100,
    label: 'Student access — Standard plan free for a cycle',
    applies_to_tiers: ['standard'],
  },
];

export function findSubscriptionPromo(code: string): SubscriptionPromoCode | null {
  const upper = code.trim().toUpperCase();
  return SUBSCRIPTION_PROMO_CODES.find(p => p.code.toUpperCase() === upper) || null;
}

/**
 * Validate a promo code against a tier + billing cycle.
 * Returns the promo (with discount) if valid, or an error.
 */
export function validateSubscriptionPromo(
  code: string,
  tier: SubscriptionTier,
  billing: 'monthly' | 'yearly',
): { ok: true; promo: SubscriptionPromoCode } | { ok: false; error: string } {
  const promo = findSubscriptionPromo(code);
  if (!promo) return { ok: false, error: 'Invalid or expired promo code' };
  if (promo.applies_to_tiers && !promo.applies_to_tiers.includes(tier)) {
    return { ok: false, error: `This code is not valid for the ${tier} plan` };
  }
  if (promo.applies_to_billing && !promo.applies_to_billing.includes(billing)) {
    return {
      ok: false,
      error: `This code only applies to ${promo.applies_to_billing.join(' / ')} billing`,
    };
  }
  return { ok: true, promo };
}

/** The plan's own price for the cycle, before any offer. */
export function getListPlanPrice(plan: SubscriptionPlanInfo, billing: 'monthly' | 'yearly'): number {
  return billing === 'monthly' ? plan.price_monthly : plan.price_yearly;
}

/**
 * What the plan costs for the cycle: the offer's price while it is on (above 0 and below the plan's own price),
 * else the plan's own price. The checkout charges this — the server applies the same offer to the order.
 */
export function getSubscriptionPlanPrice(plan: SubscriptionPlanInfo, billing: 'monthly' | 'yearly'): number {
  const list = getListPlanPrice(plan, billing);
  const offer = billing === 'monthly' ? plan.discount_price_monthly : plan.discount_price_yearly;
  return offer && offer > 0 && offer < list ? offer : list;
}

export function getEffectivePlanPrice(
  plan: SubscriptionPlanInfo,
  billing: 'monthly' | 'yearly',
  promo: SubscriptionPromoCode | null,
): number {
  const base = getSubscriptionPlanPrice(plan, billing);
  if (!promo) return base;
  return Math.max(0, Math.round(base * (1 - promo.discount_pct / 100)));
}

// ─── Payment / Billing transactions ─────────────────────────────────────────

export type TransactionType = 'test' | 'subscription';
export type TransactionStatus = 'success' | 'failed' | 'refunded';

export interface PaymentTransaction {
  txn_id: string;
  type: TransactionType;
  /** test_id when type='test', tier name when type='subscription' */
  item_id: string;
  /** Human-readable item name */
  item_name: string;
  /** Test mode (only set for type='test') */
  mode?: AssessmentMode;
  /** Billing cycle (only set for type='subscription') */
  billing_cycle?: 'monthly' | 'yearly';
  base_amount: number;
  discount_amount: number;
  final_amount: number;
  promo_code?: string;
  status: TransactionStatus;
  /**
   * `online` is a real Razorpay payment: its callback does not say which instrument
   * was used, and recording a guess would be inventing data.
   */
  payment_method: 'card' | 'upi' | 'netbanking' | 'wallet' | 'online';
  invoice_no: string;
  created_at: string;
}

const now = new Date();
const daysAgo = (n: number) =>
  new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

/** Pre-seeded transactions for the demo user. New payments are appended at runtime. */
export const SAMPLE_USER_TRANSACTIONS: PaymentTransaction[] = [
  {
    txn_id: 'txn_u_001',
    type: 'subscription',
    item_id: 'ultimate',
    item_name: 'Ultimate Plan',
    billing_cycle: 'yearly',
    base_amount: 4999,
    discount_amount: 1250,
    final_amount: 3749,
    promo_code: 'TERM2026',
    status: 'success',
    payment_method: 'upi',
    invoice_no: 'INV-2026-00821',
    created_at: daysAgo(45),
  },
  {
    txn_id: 'txn_u_002',
    type: 'test',
    item_id: 'test_inter_mock_1',
    item_name: 'SSC General Science — Part 1 Full Mock',
    mode: 'mock',
    base_amount: 299,
    discount_amount: 0,
    final_amount: 299,
    status: 'success',
    payment_method: 'card',
    invoice_no: 'INV-2026-00892',
    created_at: daysAgo(32),
  },
  {
    txn_id: 'txn_u_003',
    type: 'test',
    item_id: 'test_gst_practice_3',
    item_name: 'General Studies — Indian Geography Drills',
    mode: 'practice',
    base_amount: 49,
    discount_amount: 12,
    final_amount: 37,
    promo_code: 'UPSC9GS',
    status: 'success',
    payment_method: 'upi',
    invoice_no: 'INV-2026-00917',
    created_at: daysAgo(21),
  },
  {
    txn_id: 'txn_u_004',
    type: 'test',
    item_id: 'test_found_mock_2',
    item_name: 'SSC CGL Quant — Practice Mock 2',
    mode: 'mock',
    base_amount: 99,
    discount_amount: 99,
    final_amount: 0,
    promo_code: 'MATHS26',
    status: 'success',
    payment_method: 'wallet',
    invoice_no: 'INV-2026-00951',
    created_at: daysAgo(14),
  },
  {
    txn_id: 'txn_u_005',
    type: 'test',
    item_id: 'test_itax_mock_1',
    item_name: 'SSC CGL Advanced Maths — Trigonometry Mock',
    mode: 'mock',
    base_amount: 199,
    discount_amount: 0,
    final_amount: 199,
    status: 'success',
    payment_method: 'netbanking',
    invoice_no: 'INV-2026-01024',
    created_at: daysAgo(6),
  },
];

const PAYMENT_METHOD_LABEL: Record<PaymentTransaction['payment_method'], string> = {
  card: 'Credit / Debit Card',
  upi: 'UPI',
  netbanking: 'Net Banking',
  wallet: 'Wallet',
  online: 'Online (Razorpay)',
};

export function formatPaymentMethod(m: PaymentTransaction['payment_method']): string {
  return PAYMENT_METHOD_LABEL[m];
}

let invoiceCounter = 1100;
export function nextInvoiceNo(): string {
  invoiceCounter += 1;
  return `INV-2026-${String(invoiceCounter).padStart(5, '0')}`;
}

const PAYMENT_METHODS: PaymentTransaction['payment_method'][] = ['card', 'upi', 'netbanking', 'wallet'];
export function randomPaymentMethod(): PaymentTransaction['payment_method'] {
  return PAYMENT_METHODS[Math.floor(Math.random() * PAYMENT_METHODS.length)];
}
