import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useHoldUpdates } from '@/lib/app-version';
import { isMobileDevice } from '@/lib/device';
import { bilingual, bilingualTitle, ntpcNodeName, studentTitle } from '@/lib/bilingual';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { originOf } from '@/lib/report-origin';
import { isPromotional } from '@/lib/promotionalApi';
import { promotionalResultPath, promotionalTestPath, type PromotionalLaunchState } from '@/pages/user/PromotionalTestPage';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { buildUrl } from '@/lib/api';
import { attemptsUsed, reportLocked } from '@/lib/plan-notice';
import { canResume } from '@/lib/resume';
import { showPlanNotice } from '@/lib/plan-notice-bus';
import { reportIsLocked } from '@/lib/report-access';
import { planAllowance } from '@/lib/plan-allowance';
import { FlipTimer } from '@/components/user/FlipTimer';
import { difficultyLabel } from '@/lib/eval-difficulty';
import { saveProctoringRecord } from '@/lib/proctoring-record';
import { getCurrentSubscription, usageFor } from '@/lib/subscriptionApi';
import { getTopUpBalance } from '@/lib/topup-api';
import { getPlan } from '@/data/userPortalSampleData';
import { useQuery } from '@tanstack/react-query';
import { matchOptionIndex } from '@/lib/option-match';
import { MathText } from '@/components/ui/MathText';
import { OptionContent } from '@/components/ui/OptionContent';
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Award,
  RotateCcw,
  ChevronLeft,
  Brain,
  ShieldCheck,
  Sparkles,
  FileText,
  Clock,
  AlertTriangle,
  Target,
} from 'lucide-react';
import { UserShell } from '@/components/user/UserShell';
import { useFreshQuestionsNotice } from '@/components/user/FreshQuestionsNotice';
import { instructionCopy, instructionLang } from '@/lib/instructions-copy';
import {
  isBilingualQuestion,
  langModeOptions,
  paperTranslationLang as resolvePaperTranslationLang,
  translationLang,
  translationOf,
  type LangMode,
} from '@/lib/question-language';
import {
  hasPerSectionNegative,
  negativeForSubject,
  orderBySection,
  resolveSubjectId,
  sectionForOrdering,
  stageForSubjects,
  stageForTitle,
  subjectDisplayName,
  type TnpscPatternSection,
} from '@/config/tnpsc';
import { subjectIdForQuestion, unitIdsOf } from '@/lib/unit-pool';
import { findUnit, stageUnits, unitDisplayName } from '@/config/tnpsc';
import { useUserPortal } from '@/contexts/UserPortalContext';
import { useCurrentPlanPurchase } from '@/hooks/use-plan-purchase';
import { usePassMarks } from '@/hooks/use-pass-marks';
import { levelFromTitle, passMarkFor, passMarks } from '@/config/pass-marks';
import {
  getEvalAssessmentDetail,
  startEvalAttempt,
  autosaveEvalAttempt,
  submitEvalAttempt,
  type SubmitReason,
  analyzeEvalAttempt,
  saveEvalAnalysis,
  type AssessmentDetailResponse,
  type EvalAttemptQuestion,
  type SubmitAttemptResponse,
} from '@/lib/userPortalApi';
import { toast } from 'sonner';
import { defaultQuestionLanguage, isLanguageExamTitle, questionsForPaperLanguage } from '@/lib/ntpc-level';
import { normaliseLineBreaks, normaliseOption, parseOptionRepr, stripInlineOptions } from '@/lib/question-text';
import { useT } from '@/content/useText';
import { Strong } from '@/content/strong';

// ─── Option helpers (support text and image options) ────────────────────────────
type DisplayOption = {
  text: string | null;
  image_url: string | null;
  label: string;
  /** Bilingual papers: the same option in the paper's second language. Display only. */
  translated?: string | null;
};
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Normalize options into a uniform {text, image_url, label} list, handling the new
 *  array `[{text, image_url}]` shape, the legacy `{A: "..."}` map, and plain strings. */
function displayOptions(rawOpts: any, translated?: string[] | null): DisplayOption[] {
  const toOpt = (v: any, i: number): DisplayOption => {
    const label = OPTION_LETTERS[i] || String(i + 1);
    // The translation rides alongside — never into `text`, because the stored
    // answer is the option's text and must stay in the paper's primary language
    // for grading to match.
    let tr = translated?.[i] ?? null;
    // Label-style options ("(a)", "B.") translate to themselves — don't print
    // the same thing twice under the option.
    const primary = v && typeof v === 'object' ? (v as any).text : v;
    if (tr != null && primary != null && String(tr).trim() === String(primary).trim()) tr = null;
    if (v && typeof v === 'object') {
      return { text: v.text ?? null, image_url: v.image_url ?? v.imageUrl ?? null, label, translated: tr };
    }
    // Image options can arrive as a Python-stringified dict rather than JSON;
    // normaliseOption recovers the URL so the picture renders instead of the repr.
    const norm = normaliseOption(v);
    return { text: norm.text, image_url: norm.image_url, label, translated: tr };
  };
  if (!rawOpts) return [];
  if (Array.isArray(rawOpts)) return rawOpts.map(toOpt);
  if (typeof rawOpts === 'object') {
    if (Array.isArray(rawOpts.options)) return rawOpts.options.map(toOpt);
    return Object.keys(rawOpts).filter(k => k !== 'pairs').sort().map((k, i) => toOpt(rawOpts[k], i));
  }
  return [];
}

/** TNPSC's fifth option, "Answer not known", in the languages a bank question carries it in. */
const NOT_KNOWN = /^\s*(?:answer not known|விடை தெரியவில்லை|उत्तर ज्ञात नहीं)\s*\.?\s*$/i;

/**
 * SSC CHSL has four options. Its papers borrow TNPSC questions, which carry a fifth, "Answer not known", that SSC does not
 * offer, so it is not shown there. The other options keep their letters: the stored answer is the option's text, so grading
 * is unaffected.
 */
function withoutNotKnown(options: DisplayOption[], paperTitle?: string | null): DisplayOption[] {
  if (!/^\s*SSC CHSL/i.test(paperTitle ?? '') || options.length <= 4) return options;
  const kept = options.filter(o => !NOT_KNOWN.test(o.text ?? ''));
  return kept.length === options.length ? options : kept;
}

/** The value stored as the student's answer for an option: its text, else its letter. */
const optionValue = (o: DisplayOption) => (o.text != null && o.text !== '' ? o.text : o.label);

// ─── Types ────────────────────────────────────────────────────────────────────

type PageState = 'loading' | 'landing' | 'active' | 'submitting' | 'analysing' | 'result';
type Responses = Record<string, any>;
type QStatus = 'not_visited' | 'not_answered' | 'answered' | 'marked_review' | 'answered_marked';

// ─── Timer hook ───────────────────────────────────────────────────────────────

function useCountdown(
  totalSeconds: number | null,
  startTimeIso: string | null,
  onExpire: () => void,
) {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!totalSeconds || !startTimeIso) return;
    const startMs = new Date(startTimeIso).getTime();
    const endMs = startMs + totalSeconds * 1000;

    const tick = () => {
      const remaining = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) onExpireRef.current();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [totalSeconds, startTimeIso]);

  return timeLeft;
}

function formatTime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * A filter row: label hard left, count hard right, so rows line up in a column
 * however long the section names are. Wrapping chips could not do that — a long
 * name pushed its count onto the next line.
 */
function FilterRow({
  label,
  count,
  active,
  onClick,
  title,
}: {
  label: string;
  count: string;
  active: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors ${
        active ? 'bg-brand-600' : 'bg-white hover:bg-gray-50'
      }`}
    >
      <span
        className={`text-[11px] font-semibold truncate ${active ? 'text-white' : 'text-gray-700'}`}
      >
        {label}
      </span>
      <span
        className={`text-[10px] font-bold tabular-nums flex-shrink-0 ${
          active ? 'text-brand-200' : 'text-gray-400'
        }`}
      >
        {count}
      </span>
    </button>
  );
}

/**
 * Where a Previous/Next step lands, or null when there is nowhere to go.
 *
 * With a filter applied, "next" has to mean the next question the reader can
 * actually see — stepping to `currentIdx + 1` lands on one the palette is hiding,
 * which is what made Next jump 27 → 28 instead of 27 → 80.
 *
 * When the current question is not itself in the filtered set (the filter changed
 * while it was open) the step goes to the nearest filtered question in that
 * direction, rather than refusing to move.
 */
export function stepTarget(
  visible: Array<{ idx: number }>,
  currentIdx: number,
  delta: 1 | -1,
  opts: { filtered: boolean; total: number },
): number | null {
  if (!opts.filtered || visible.length === 0) {
    const next = currentIdx + delta;
    return next >= 0 && next < opts.total ? next : null;
  }

  const pos = visible.findIndex(v => v.idx === currentIdx);
  if (pos !== -1) return visible[pos + delta]?.idx ?? null;

  const nearest =
    delta === 1
      ? visible.find(v => v.idx > currentIdx)
      : [...visible].reverse().find(v => v.idx < currentIdx);
  return nearest?.idx ?? null;
}

/** "Section B — Graduate Level" -> "Section B", for chips and toasts. */
function sectionShort(name: string): string {
  return name.split('—')[0].trim() || name;
}

/** A response that counts as answered — shared by the palette, counts and filters. */
function hasAnswer(v: unknown): boolean {
  return v !== undefined && v !== null && v !== '';
}

// ─── Active question card (take mode) ────────────────────────────────────────

function ActiveQuestionCard({
  question,
  index,
  answer,
  onChange,
  negative_marking,
  negative_mark_value,
  langMode = 'both',
  paperTitle,
}: {
  question: EvalAttemptQuestion;
  index: number;
  answer: any;
  onChange: (value: any) => void;
  negative_marking: boolean;
  /** Already resolved for this question's section by the caller. */
  negative_mark_value: number | null;
  langMode?: LangMode;
  paperTitle?: string | null;
}) {
  const t = useT();
  const type = question.type;

  const showPrimary = langMode !== 'translation';
  const showTr = langMode !== 'primary';
  const tr = translationOf(question, showTr);
  const trLang = translationLang(question);
  const chapterShown =
    question.chapter && !showPrimary && (trLang === 'ta' || trLang === 'hi') && isLanguageExamTitle(paperTitle)
      ? ntpcNodeName(question.chapter, null, trLang === 'ta' ? 'tamil' : 'hindi')
      : question.chapter;
  const options = withoutNotKnown(displayOptions(question.options, tr?.options), paperTitle);
  // Defensive: papers saved before the generator fix may still carry the choices
  // inside the stem. Display-only — the stored answer still comes from `options`.
  // Line breaks are part of a passage (a newspaper report is several paragraphs), so they are kept.
  const stemText = normaliseLineBreaks(stripInlineOptions(question.text, question.options));
  const trText = tr?.text ? normaliseLineBreaks(stripInlineOptions(tr.text, tr.options)) : null;
  const hasText = !!(stemText && String(stemText).trim());
  // Same shapes as the options: a plain URL field, or a stringified dict.
  const questionImage =
    (question as any).attachment_url ||
    (question as any).question_image_url ||
    parseOptionRepr(question.text)?.image_url ||
    null;

  // One option, not "any option the answer could mean": see `matchOptionIndex`.
  const selectedIndex = matchOptionIndex(options, answer);
  const optionSelected = (_opt: DisplayOption, i: number) => i === selectedIndex;

  return (
    <div>
      {/* Number badge + question text + tags */}
      <div className="flex items-start gap-4 mb-5">
        <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {index + 1}
        </div>
        <div className="flex-1 min-w-0">
          {/* A translation can carry options but no stem; the question is then shown as written rather than blank. */}
          {(showPrimary || !trText) && hasText && (
            <div className="text-sm sm:text-[15px] font-medium text-gray-900 leading-relaxed whitespace-pre-line">
              <MathText text={stemText} />
            </div>
          )}
          {/*
            * With the primary hidden the translation *is* the question, so it takes
            * the prominent styling; alongside the primary it stays the secondary
            * line under a divider.
            */}
          {trText && (
            <div
              className={
                showPrimary && hasText
                  ? 'text-sm sm:text-[15px] text-gray-600 leading-relaxed whitespace-pre-line mt-1.5 pt-1.5 border-t border-dashed border-gray-200'
                  : 'text-sm sm:text-[15px] font-medium text-gray-900 leading-relaxed whitespace-pre-line'
              }
            >
              <MathText text={trText} />
            </div>
          )}
          {questionImage && (
            <img src={buildUrl(questionImage)} alt={`Question ${index + 1}`} className="max-h-64 rounded-lg border border-gray-200 object-contain mt-2" />
          )}
          {/* Tags */}
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            {negative_marking && negative_mark_value != null && (
              <span className="text-[11px] bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded font-medium">
                {t('assessment.paper.tag.negative', { marks: negative_mark_value })}
              </span>
            )}
            {/* The chapter the question belongs to, e.g. சொல்லிலக்கணம். */}
            {question.chapter && (
              <span className="text-[11px] bg-blue-50 text-blue-600 border border-blue-200 px-2 py-0.5 rounded font-medium">
                {/* Read in the translation, the name is in that language too (RRB NTPC). */}
                {chapterShown}
              </span>
            )}
            {/*
              * The question bank's own difficulty is deliberately NOT shown to the
              * candidate. It is set per question and routinely disagrees with the
              * level the paper was built at — a "Simple" G4 paper showing "Medium"
              * on a question reads as a bug — and the paper's own level is already
              * in the header. It remains on the question bank and assessment
              * screens in the admin hub, where per-question difficulty is the point.
              */}
          </div>
        </div>
      </div>

      {/* MCQ options */}
      {type === 'mcq' && options.length > 0 && (
        <div className="space-y-2.5 pl-[52px]">
          {options.map((opt, i) => {
            const isSelected = optionSelected(opt, i);
            return (
              <button
                key={i}
                onClick={() => onChange(optionValue(opt))}
                className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all duration-150 ${
                  isSelected
                    ? 'border-brand-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <span
                  className={`flex-shrink-0 w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                    isSelected ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {opt.label}
                </span>
                <span className={`text-sm flex-1 ${isSelected ? 'text-blue-900 font-medium' : 'text-gray-700'}`}>
                  {/*
                    * Display only. `optionValue` still returns the primary text, so
                    * the answer stored and graded is unaffected by the language the
                    * candidate happens to be reading in.
                    */}
                  <OptionContent
                    text={showPrimary ? opt.text : opt.translated ?? opt.text}
                    imageUrl={opt.image_url}
                    alt={`Option ${opt.label}`}
                  />
                  {showPrimary && opt.translated && (
                    <span className="block text-[11px] text-gray-500 mt-0.5">{opt.translated}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* True/False */}
      {type === 'true_false' && (
        <div className="flex gap-3 pl-[52px]">
          {['True', 'False'].map(val => {
            const isSelected =
              String(answer ?? '').toLowerCase() === val.toLowerCase();
            return (
              <button
                key={val}
                onClick={() => onChange(val)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                  isSelected
                    ? 'border-brand-500 bg-blue-50 text-blue-800'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700'
                }`}
              >
                {val}
              </button>
            );
          })}
        </div>
      )}

      {/* Fill / Short answer */}
      {(type === 'fill' || type === 'short') && (
        <input
          type="text"
          value={answer ?? ''}
          onChange={e => onChange(e.target.value)}
          placeholder={t('assessment.paper.placeholder.short')}
          className="w-full ml-[52px] px-4 py-3 border-2 border-gray-200 bg-white text-gray-900 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none text-sm"
        />
      )}

      {/* Long answer */}
      {type === 'long' && (
        <textarea
          value={answer ?? ''}
          onChange={e => onChange(e.target.value)}
          rows={5}
          placeholder={t('assessment.paper.placeholder.long')}
          className="w-full ml-[52px] px-4 py-3 border-2 border-gray-200 bg-white text-gray-900 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none resize-y text-sm"
        />
      )}
    </div>
  );
}

// ─── Result question view (with correct/wrong highlighting) ───────────────────

function QuestionView({
  question,
  index,
  answer,
  onChange,
  showResult,
}: {
  question: EvalAttemptQuestion;
  index: number;
  answer: any;
  onChange: (value: any) => void;
  showResult?: boolean;
}) {
  const type = question.type;

  const rawOpts = question.options;
  const tr = translationOf(question, true);
  const options = displayOptions(rawOpts, tr?.options);
  const stemText = stripInlineOptions(question.text, rawOpts);
  const trText = tr?.text ? stripInlineOptions(tr.text, tr.options) : null;
  const hasText = !!(stemText && String(stemText).trim());
  // Same shapes as the options: a plain URL field, or a stringified dict.
  const questionImage =
    (question as any).attachment_url ||
    (question as any).question_image_url ||
    parseOptionRepr(question.text)?.image_url ||
    null;

  const pairs: Array<{ left: string; right: string }> | null =
    question.pairs ?? (rawOpts as any)?.pairs ?? null;

  const correctAnswer = question.correct_answer;
  const isAnswerCorrect =
    showResult && answer !== undefined && answer !== null && answer !== ''
      ? String(answer).trim().toLowerCase() ===
        String(correctAnswer ?? '').trim().toLowerCase()
      : null;

  // The correct option and the chosen one are each resolved to a single option (see `matchOptionIndex`).
  const correctOptionIndex =
    typeof (question as any).correct_index === 'number' ? (question as any).correct_index : matchOptionIndex(options, correctAnswer);
  const optionCorrect = (_opt: DisplayOption, i: number) => showResult && i === correctOptionIndex;

  const selectedIndex = matchOptionIndex(options, answer);
  const optionSelected = (_opt: DisplayOption, i: number) => i === selectedIndex;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <span className="font-bold text-gray-500 shrink-0">Q{index + 1}.</span>
        <div className="flex-1 min-w-0 space-y-2">
          {hasText && (
            <p className="text-sm leading-relaxed text-gray-900 dark:text-gray-100">
              <MathText text={stemText} />
            </p>
          )}
          {trText && (
            <p className="text-sm leading-relaxed text-gray-500 dark:text-gray-400">
              <MathText text={trText} />
            </p>
          )}
          {questionImage && (
            <img src={buildUrl(questionImage)} alt={`Question ${index + 1}`} className="max-h-64 rounded-lg border border-gray-200 dark:border-gray-700 object-contain mt-2" />
          )}
        </div>
      </div>

      {type === 'mcq' && options.length > 0 && (
        <div className="space-y-2 ml-5">
          {options.map((opt, i) => {
            const isCorrect = optionCorrect(opt, i);
            const isSelected = optionSelected(opt, i);
            return (
              <label
                key={i}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-pointer text-sm transition-all',
                  showResult
                    ? isCorrect
                      ? 'border-green-500 bg-green-50 dark:bg-green-950/40 text-green-800 dark:text-green-300'
                      : isSelected
                      ? 'border-red-400 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                      : 'border-gray-200 dark:border-gray-700 text-gray-500'
                    : isSelected
                    ? 'border-brand-500 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-brand-200 ring-1 ring-brand-500/30'
                    : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-brand-700',
                )}
                onClick={() => !showResult && onChange(optionValue(opt))}
              >
                <span
                  className={cn(
                    'w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-bold',
                    isSelected && !showResult
                      ? 'border-brand-500 bg-brand-500 text-white'
                      : 'border-gray-300 dark:border-gray-600',
                  )}
                >
                  {opt.label}
                </span>
                <span className="flex-1">
                  <OptionContent text={opt.text} imageUrl={opt.image_url} alt={`Option ${opt.label}`} />
                  {opt.translated && (
                    <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5">{opt.translated}</span>
                  )}
                </span>
                {showResult && isCorrect && (
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                )}
                {showResult && isSelected && !isCorrect && (
                  <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                )}
              </label>
            );
          })}
        </div>
      )}

      {type === 'true_false' && (
        <div className="flex gap-3 ml-5">
          {['True', 'False'].map(val => {
            const isSelected =
              String(answer ?? '').toLowerCase() === val.toLowerCase();
            const isCorrect =
              showResult &&
              String(correctAnswer ?? '').toLowerCase() === val.toLowerCase();
            return (
              <label
                key={val}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 rounded-lg border cursor-pointer text-sm font-medium transition-all',
                  showResult
                    ? isCorrect
                      ? 'border-green-500 bg-green-50 dark:bg-green-950/40 text-green-700'
                      : isSelected
                      ? 'border-red-400 bg-red-50 dark:bg-red-950/40 text-red-700'
                      : 'border-gray-200 text-gray-400'
                    : isSelected
                    ? 'border-brand-500 bg-blue-50 dark:bg-blue-950/40 text-blue-800 ring-1 ring-brand-500/30'
                    : 'border-gray-200 dark:border-gray-700 hover:border-blue-300',
                )}
                onClick={() => !showResult && onChange(val)}
              >
                {showResult && isCorrect ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : showResult && isSelected ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : null}
                {val}
              </label>
            );
          })}
        </div>
      )}

      {(type === 'fill' || type === 'short') && (
        <div className="ml-5">
          {showResult ? (
            <div
              className={cn(
                'p-3 rounded-lg border text-sm',
                isAnswerCorrect
                  ? 'border-green-400 bg-green-50 dark:bg-green-950/40'
                  : 'border-red-400 bg-red-50 dark:bg-red-950/40',
              )}
            >
              <p className="text-muted-foreground text-xs mb-1">Your answer:</p>
              <p
                className={
                  isAnswerCorrect
                    ? 'text-green-700 dark:text-green-300'
                    : 'text-red-700 dark:text-red-300'
                }
              >
                {answer || '—'}
              </p>
              {!isAnswerCorrect && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Correct:{' '}
                  <span className="text-green-700 dark:text-green-300 font-medium">
                    {String(correctAnswer)}
                  </span>
                </p>
              )}
            </div>
          ) : (
            <input
              type="text"
              value={answer ?? ''}
              onChange={e => onChange(e.target.value)}
              placeholder="Type your answer here…"
              className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          )}
        </div>
      )}

      {type === 'long' && (
        <div className="ml-5">
          {showResult ? (
            <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 text-sm space-y-2">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Your answer:</p>
                <p className="whitespace-pre-wrap">{answer || '—'}</p>
              </div>
              <div className="border-t pt-2">
                <p className="text-xs text-muted-foreground mb-1">Model answer:</p>
                <p className="text-green-700 dark:text-green-300 whitespace-pre-wrap">
                  {String(correctAnswer)}
                </p>
              </div>
            </div>
          ) : (
            <textarea
              value={answer ?? ''}
              onChange={e => onChange(e.target.value)}
              rows={4}
              placeholder="Write your answer here…"
              className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
            />
          )}
        </div>
      )}

      {type === 'match' && pairs && (
        <div className="ml-5 border rounded-lg overflow-hidden text-sm">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left p-2 text-muted-foreground">Column A</th>
                <th className="text-left p-2 text-muted-foreground">Column B</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((p: any, i: number) => (
                <tr key={i} className="border-t">
                  <td className="p-2">
                    <MathText text={p.left} />
                  </td>
                  <td className="p-2 text-green-700 dark:text-green-400">
                    <MathText text={p.right} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showResult && question.explanation && (
        <div className="ml-5 mt-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
          <p className="font-medium text-xs mb-1">Explanation</p>
          <MathText as="div" className="whitespace-pre-line" text={normaliseLineBreaks(question.explanation)} />
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function UserEvalAssessmentPage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const t = useT();
  /**
   * Back goes to the page the paper was opened from. Without one (a link that did not record it), it goes
   * to the stage the paper belongs to, which is where a paper is always reached from.
   */
  const goBack = () => {
    const from = originOf(location.state);
    if (from) return navigate(from);
    const stage = stageForTitle(assessment?.title);
    if (stage) return navigate(`/user/exams/${stage.group_id}/${stage.id}`);
    navigate(-1);
  };
  const { user, history, assessments, refreshHistory } = useUserPortal();
  // When the current plan began — attempts before it were made under another plan and do not count against this one.
  const { data: currentSub } = useQuery({
    queryKey: ['subscription', 'current'],
    queryFn: getCurrentSubscription,
    // The server's count of tests taken changes with every attempt, so it is read fresh each time this opens.
    staleTime: 0,
    refetchOnMount: 'always',
  });
  // The plan purchase in force, with what the server has counted against it — the count that excludes anything
  // taken under an earlier plan, the free one included.
  const planPurchase = useCurrentPlanPurchase();
  usePassMarks(); // draws again once the server's pass marks arrive
  // Top-up tests the person has bought and not yet used. They carry on once the plan's own run out.
  // Keyed under 'topup', so the top-up purchase's invalidation refreshes it straight away.
  const { data: topUp } = useQuery({
    queryKey: ['topup', 'balance'],
    queryFn: getTopUpBalance,
    staleTime: 60 * 1000,
    enabled: !!user,
  });

  const [pageState, setPageState] = useState<PageState>('loading');
  // A paper in progress (or being sent in) is never reloaded for an update.
  useHoldUpdates(pageState === 'active' || pageState === 'submitting' || pageState === 'analysing');
  const [assessment, setAssessment] = useState<AssessmentDetailResponse | null>(null);
  const [rawQuestions, setRawQuestions] = useState<EvalAttemptQuestion[]>([]);
  /** Bilingual papers show both languages by default, as the printed paper does. */
  const [langMode, setLangMode] = useState<LangMode>('both');
  /**
   * Non-null when any question in this paper carries a translation.
   * Declared with the other hooks — this component returns early for the
   * loading/landing states, so a hook below those would run conditionally.
   */
  const paperTranslationLang = useMemo(
    // Raw list: whether the paper carries a translation does not depend on the
    // order its questions are shown in, and `questions` is derived further down.
    // Needs a question with *both* languages — a paper that is only English, or
    // only Tamil, has nothing to switch between and gets no control.
    () => resolvePaperTranslationLang(rawQuestions, q => q.text),
    [rawQuestions],
  );
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [startTimeIso, setStartTimeIso] = useState<string | null>(null);
  const [responses, setResponses] = useState<Responses>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [filterSection, setFilterSection] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [result, setResult] = useState<SubmitAttemptResponse | null>(null);
  const [analysisText, setAnalysisText] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  /** Opened from a promotional test's page: start at once, and end on its leaderboard rather than the report. */
  const launch = (location.state ?? null) as Partial<PromotionalLaunchState> | null;
  const promotional = !!launch?.promotional || isPromotional(assessment);

  // Active-test state
  const [markedForReview, setMarkedForReview] = useState<Set<string>>(new Set());
  const [visitedQuestions, setVisitedQuestions] = useState<Set<string>>(new Set());

  // ── Section / subject filtering of the question palette ──────────────────
  // The paper identifies its own exam from the subjects its questions carry; the
  // assessment payload has no exam type on it.
  // Title first — "GAT-B-Easy" names its exam outright, and is not at the mercy of
  // whatever wording the paper's subjects happen to use. Subjects are the fallback.
  const examStage = useMemo(
    () => stageForTitle(assessment?.title) ?? stageForSubjects(rawQuestions.map(q => q.subject)),
    [assessment?.title, rawQuestions],
  );

  /**
   * Deduction per section, when the paper does not penalise them alike.
   * Empty for a uniform paper, which then keeps the single assessment-level figure.
   */
  const sectionNegatives = useMemo(() => {
    const pattern = examStage?.pattern;
    if (!hasPerSectionNegative(pattern)) return [];
    return (pattern?.sections ?? [])
      .map(sec => ({
        section: sectionShort(sec.name),
        value: sec.negative_mark_value ?? pattern?.negative_mark_value ?? null,
      }))
      .filter((n): n is { section: string; value: number } => n.value != null);
  }, [examStage]);

  // The order the paper is actually sat in — GAT-B's Section A before Section B,
  // Group 4's 100 language questions before its 100 General Studies and Aptitude
  // ones. Everything downstream (numbering, palette, filters, next/previous) reads
  // this list, so they all agree without further work.
  /**
   * The subject a question carries, as the catalog names it.
   *
   * A booklet tags a subject several ways ("General Tamil", "தமிழ்", "கலைச்சொற்கள்") and some
   * put the passage's subject in the Subject column and the unit in the Topic. Read raw,
   * those are separate subjects: each gets its own row in the filter, none counts toward its
   * real subject, and every one with no section sorts to the end of the paper — so Tamil
   * questions turned up after the Aptitude ones. Resolve first, from the Subject and then
   * from the Topic; what neither names keeps its own wording.
   */
  const subjectNameOf = useCallback(
    (q: EvalAttemptQuestion) => {
      const id = subjectIdForQuestion(examStage, q);
      return (id && examStage?.subjects.find(s => s.id === id)?.name) || q.subject || '';
    },
    [examStage],
  );

  const questions = useMemo(
    () => orderBySection(examStage, rawQuestions, subjectNameOf),
    [examStage, rawQuestions, subjectNameOf],
  );

  /** Unit id → the pattern section it is printed under. */
  const unitSection = useMemo(
    () => new Map(stageUnits(examStage).map(({ unit, sectionName }) => [unit.id, sectionName])),
    [examStage],
  );

  const sectionOf = useCallback(
    // The section a question is filtered and counted under. TNPSC papers name their sections only for display
    // (`syllabus_subject_ids`), so the marking map alone left their questions in no section and hid the section
    // filter; this reads both, and never touches marks or deductions, which stay with `sectionForSubject`.
    // The question's unit decides first, as the unit filter counts it: Group 4's Tamil Nadu units cover subjects the
    // section's subject list does not name, so by subject alone their 40 questions sat in no section.
    (q: EvalAttemptQuestion) => {
      const unitId = unitIdsOf(examStage, q)[0];
      const viaUnit = unitId ? unitSection.get(unitId) : undefined;
      return viaUnit ?? sectionForOrdering(examStage, subjectNameOf(q))?.name ?? null;
    },
    [examStage, subjectNameOf, unitSection],
  );

  /** Sections of the exam pattern that this paper actually has questions in. */
  const sectionOptions = useMemo(() => {
    const names = examStage?.pattern?.sections.map(sec => sec.name) ?? [];
    return names
      .map(name => {
        const qs = questions.filter(q => sectionOf(q) === name);
        return {
          name,
          short: sectionShort(name),
          total: qs.length,
          answered: qs.filter(q => hasAnswer(responses[q.question_id])).length,
        };
      })
      .filter(sec => sec.total > 0);
  }, [examStage, questions, sectionOf, responses]);

  /**
   * The subject a question belongs to, as the syllabus identifies it.
   *
   * Grouping on the raw tag listed every subject in whatever language the booklet
   * was printed in, and listed one subject twice where the paper worded it two
   * ways. Resolving first gives one entry per subject, named as the syllabus
   * names it.
   */
  const subjectIdOf = useCallback(
    (q: EvalAttemptQuestion) => resolveSubjectId(examStage, subjectNameOf(q)) ?? (q.subject ?? ''),
    [examStage, subjectNameOf],
  );

  /**
   * The group a question is filtered under: its syllabus unit when the catalog places it in one, otherwise
   * its subject. "General Studies (48)" told a candidate nothing about where to look; the unit does.
   */
  const filterKeyOf = useCallback(
    (q: EvalAttemptQuestion) => {
      const unitId = unitIdsOf(examStage, q)[0];
      return unitId ? `unit:${unitId}` : `subject:${subjectIdOf(q)}`;
    },
    [examStage, subjectIdOf],
  );

  /** Units (or, for a question no unit claims, subjects) available, narrowed to the chosen section. */
  const subjectOptions = useMemo(() => {
    const pool = questions.filter(q => filterSection === 'all' || sectionOf(q) === filterSection);
    const counts = new Map<string, { label: string; count: number; order: number }>();
    const unitOrder = new Map(stageUnits(examStage).map(({ unit }, i) => [unit.id, i]));
    for (const q of pool) {
      if (!q.subject) continue;
      const key = filterKeyOf(q);
      if (!counts.has(key)) {
        if (key.startsWith('unit:')) {
          const id = key.slice(5);
          counts.set(key, { label: unitDisplayName(examStage, findUnit(examStage, id)) || id, count: 0, order: unitOrder.get(id) ?? 999 });
        } else {
          // The backend's own canonical name first — it is the only source that can
          // name a composite unit like "Indian History & Freedom Movement", which
          // the catalog splits into two subjects and so cannot resolve.
          const canonical = (q.subject_name ?? '').trim();
          counts.set(key, { label: canonical || subjectDisplayName(examStage, subjectNameOf(q)), count: 0, order: 1000 });
        }
      }
      counts.get(key)!.count += 1;
    }
    // Units in the order the syllabus prints them; anything no unit claims after them, alphabetically.
    return [...counts.entries()].sort((a, b) => a[1].order - b[1].order || a[1].label.localeCompare(b[1].label));
  }, [questions, filterSection, sectionOf, filterKeyOf, subjectNameOf, examStage]);

  /** Questions passing the filter, carrying their original paper position. */
  const visibleQuestions = useMemo(
    () =>
      questions
        .map((q, idx) => ({ q, idx }))
        .filter(
          ({ q }) =>
            (filterSection === 'all' || sectionOf(q) === filterSection) &&
            (filterSubject === 'all' || filterKeyOf(q) === filterSubject),
        ),
    [questions, filterSection, filterSubject, sectionOf, filterKeyOf],
  );

  const filtersActive = filterSection !== 'all' || filterSubject !== 'all';

  // ── "Answer any N of M" sections ─────────────────────────────────────────
  // GAT-B prints 100 graduate-level questions and asks for any 60, alongside a
  // Section A of 60 that is entirely compulsory. Driven off `section.attempt` in
  // the catalog rather than a GAT-B check, so it stays inert for every paper whose
  // sections are all compulsory — both TNPSC stages included.
  const choiceSection = useMemo(
    () =>
      examStage?.pattern?.sections.find(sec => sec.attempt != null && sec.attempt < sec.questions) ??
      null,
    [examStage],
  );

  /** How many of the choice section the candidate has answered so far. */
  const choiceAnswered = useMemo(() => {
    if (!choiceSection) return 0;
    return questions.filter(
      q => sectionOf(q) === choiceSection.name && hasAnswer(responses[q.question_id]),
    ).length;
  }, [choiceSection, questions, responses, sectionOf]);

  // Fires once on crossing the quota, and re-arms if an answer is cleared back
  // below it — so clearing and re-answering tells them again rather than going
  // silent for the rest of the paper.
  const choiceQuotaNotified = useRef(false);
  useEffect(() => {
    if (!choiceSection || pageState !== 'active') return;
    const quota = choiceSection.attempt!;
    if (choiceAnswered >= quota) {
      if (!choiceQuotaNotified.current) {
        choiceQuotaNotified.current = true;
        setQuotaReached(choiceSection);
      }
    } else {
      choiceQuotaNotified.current = false;
    }
  }, [choiceAnswered, choiceSection, pageState]);

  // A subject chosen under one section rarely exists under the next — drop it
  // rather than showing an empty palette.
  useEffect(() => {
    if (filterSubject !== 'all' && !subjectOptions.some(([key]) => key === filterSubject)) {
      setFilterSubject('all');
    }
  }, [subjectOptions, filterSubject]);

  const [panelOpen, setPanelOpen] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // ── Proctoring (tab-switch / focus-loss detection) ──────────────────────────
  const MAX_TAB_SWITCHES = 3;
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabWarning, setShowTabWarning] = useState(false);
  /** The choice section whose quota has just been met — drives the centre dialog. */
  const [quotaReached, setQuotaReached] = useState<TnpscPatternSection | null>(null);
  const tabSwitchRef = useRef(0);
  /** Seconds spent on the questions: counted while the test is open and the tab is visible. */
  const activeSecondsRef = useRef(0);
  useEffect(() => {
    if (pageState !== 'active') return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') activeSecondsRef.current += 1;
    }, 1000);
    return () => clearInterval(id);
  }, [pageState]);
  const submittedRef = useRef(false);
  // When our own dialogs are open we must not count a violation
  const suppressViolationsRef = useRef(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const responsesRef = useRef<Responses>({});
  responsesRef.current = responses;
  const expiredRef = useRef(false);
  const sseControllerRef = useRef<AbortController | null>(null);
  const analysisTextRef = useRef('');

  useEffect(() => {
    return () => {
      sseControllerRef.current?.abort();
    };
  }, []);

  // ── Load assessment detail ─────────────────────────────────────────────────

  useEffect(() => {
    if (!assessmentId) return;
    getEvalAssessmentDetail(assessmentId)
      .then(data => {
        setAssessment(data);
        setPageState('landing');
      })
      .catch((e: unknown) => {
        console.error('Assessment detail failed', assessmentId, e);
        const why = e instanceof Error && e.message ? ` (${e.message})` : '';
        setError(`Assessment not found or unavailable.${why}`);
        setPageState('landing');
      });
  }, [assessmentId]);

  // ── Autosave ───────────────────────────────────────────────────────────────

  const doAutosave = useCallback(async () => {
    if (!assessmentId || !attemptId) return;
    const flat = Object.entries(responsesRef.current).map(([qid, ans]) => ({
      question_id: qid,
      answer: ans,
    }));
    try {
      await autosaveEvalAttempt(assessmentId, attemptId, flat);
    } catch {
      /* silently ignore */
    }
  }, [assessmentId, attemptId]);

  useEffect(() => {
    if (pageState !== 'active') return;
    autosaveTimerRef.current = setInterval(doAutosave, 30_000);
    return () => {
      if (autosaveTimerRef.current) clearInterval(autosaveTimerRef.current);
    };
  }, [pageState, doAutosave]);

  // ── Submit → SSE analysis ──────────────────────────────────────────────────

  const handleSubmit = useCallback(
    async (reason: SubmitReason = 'manual') => {
      const auto = reason !== 'manual';
      if (!assessmentId || !attemptId) return;
      submittedRef.current = true;
      setPageState('submitting');
      setShowConfirmSubmit(false);
      if (autosaveTimerRef.current) clearInterval(autosaveTimerRef.current);

      const flat = Object.entries(responsesRef.current).map(([qid, ans]) => ({
        question_id: qid,
        answer: ans,
      }));

      // Kept here too, so the report can show it even if the server does not return the count.
      saveProctoringRecord(attemptId, { tab_violations: tabSwitchRef.current, submit_reason: reason });
      try {
        await submitEvalAttempt(assessmentId, attemptId, flat, auto, {
          // Read the ref, not the state: an auto-submit fires from inside the
          // violation handler, before the matching setState has re-rendered.
          tab_violations: tabSwitchRef.current,
          active_seconds: activeSecondsRef.current,
          submit_reason: reason,
        });
        toast.success('Assessment submitted successfully!');

        // Open the report straight away rather than dropping the candidate back on
        // a list. UserReportPage renders from the portal's history and redirects to
        // /user/history when it cannot find the attempt, so the list has to be
        // refreshed first — the attempt was created seconds ago and is not in it yet.
        try {
          await refreshHistory();
        } catch {
          /* Non-fatal: the report falls back to the history list on its own. */
        }
        // A promotional test ends on its leaderboard — where the student sees their rank once the test closes.
        if (promotional) {
          navigate(promotionalResultPath(assessmentId), { replace: true });
        } else if (reportIsLocked(user?.subscription_tier, assessment?.mode)) {
          // A plan that does not include this report gets the plan popup over the history list —
          // where the attempt now is — rather than the report.
          showPlanNotice(reportLocked());
          navigate('/user/history', { replace: true });
        } else {
          // Tells the report it is being opened straight after a submit, so a pass can be celebrated.
          navigate(`/user/report/${attemptId}`, { replace: true, state: { justSubmitted: true } });
        }
      } catch {
        toast.error('Failed to submit. Please try again.');
        submittedRef.current = false;
        setPageState('active');
      }
    },
    [assessmentId, attemptId, assessment, user?.subscription_tier, navigate, refreshHistory, promotional],
  );

  // ── Timer expire ───────────────────────────────────────────────────────────

  const handleTimeExpire = useCallback(() => {
    if (expiredRef.current) return;
    expiredRef.current = true;
    toast.warning('Time is up! Submitting your test…');
    handleSubmit('time_expired');
  }, [handleSubmit]);

  const timeLeft = useCountdown(
    assessment?.time_limit_seconds ?? null,
    startTimeIso,
    handleTimeExpire,
  );

  // ── Proctoring: warn (and eventually auto-submit) on tab switch / focus loss ─
  // Suppress violation counting while any of our own dialogs is open — including
  // the section-quota one, which appears on its own rather than on a click.
  useEffect(() => {
    suppressViolationsRef.current = showConfirmSubmit || showTabWarning || !!quotaReached;
  }, [showConfirmSubmit, showTabWarning, quotaReached]);
  useEffect(() => {
    if (pageState !== 'active') return;
    // No tab-switch limit on phones and tablets — leaving the app there is not a sign of anything.
    if (isMobileDevice()) return;

    // Debounce so a single tab switch (which fires visibilitychange + blur) is
    // counted only once.
    let cooldown = false;

    const recordViolation = () => {
      if (suppressViolationsRef.current || submittedRef.current) return;
      if (cooldown) return;
      cooldown = true;
      setTimeout(() => { cooldown = false; }, 500);

      tabSwitchRef.current += 1;
      const count = tabSwitchRef.current;
      setTabSwitchCount(count);

      if (count >= MAX_TAB_SWITCHES) {
        toast.error('Too many tab switches — auto-submitting your test.');
        handleSubmit('tab_violations');
      } else {
        setShowTabWarning(true);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) setTimeout(recordViolation, 300);
    };
    const handleBlur = () => {
      // Only count an alt-tab/taskbar click here; a real tab switch that hides
      // the document is handled by visibilitychange above.
      setTimeout(() => { if (!document.hidden) recordViolation(); }, 300);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [pageState, handleSubmit]);

  // ── Start / Resume ─────────────────────────────────────────────────────────

  // Spent attempts: say so in the plan popup the moment the landing page shows, once per visit — the page
  // used to say it in a red line and leave a disabled button, which gave no way on.
  // An attempt in progress counts toward the limit, so `can_attempt` is false while one is open — but it can
  // be resumed, and the server lets it. Only a paper with nothing to resume is really out of attempts.
  // `can_resume` (or, from an older server, an open attempt id) means Resume: start is called straight away and the
  // plan count and the attempt cap are not checked — they apply only to a new attempt.
  const resumable = canResume(assessment);
  const attemptsSpent = !!assessment && !assessment.can_attempt && !resumable;
  const attemptsNoticeShown = useRef(false);
  useEffect(() => {
    if (pageState !== 'landing' || !assessment || !attemptsSpent || attemptsNoticeShown.current) return;
    attemptsNoticeShown.current = true;
    // A promotional test taken once is done: its page is the leaderboard, not the plans.
    if (promotional && assessmentId) {
      navigate(promotionalResultPath(assessmentId), { replace: true });
      return;
    }
    showPlanNotice(attemptsUsed(assessment.max_attempts));
  }, [pageState, assessment, attemptsSpent, promotional, assessmentId, navigate]);

  const handleStart = async () => {
    if (!assessmentId) return;
    if (assessment && attemptsSpent && promotional) {
      navigate(promotionalResultPath(assessmentId), { replace: true });
      return;
    }
    if (assessment && attemptsSpent) {
      showPlanNotice(attemptsUsed(assessment.max_attempts));
      return;
    }
    try {
      setPageState('loading');
      expiredRef.current = false;
      const data = await startEvalAttempt(assessmentId);
      if (import.meta.env.DEV) {
        // One line instead of scrolling a 50 KB response: how many questions came, and whether the
        // server says it skipped any whose collection was deleted. `not reported` means the server
        // does not apply that rule yet (BACKEND_LIVE_POOL.md).
        console.info(
          `[start] ${data.questions.length} questions dealt · pool_size = ${data.pool_size ?? '?'} · skipped_deleted = ${data.skipped_deleted ?? 'not reported by this server'}`,
        );
      }
      setRawQuestions(questionsForPaperLanguage(data.questions, assessment?.title, (assessment as any)?.language));
      setLangMode(defaultQuestionLanguage(assessment?.title, (assessment as any)?.language));
      setAttemptId(data.attempt_id);
      setStartTimeIso(data.start_time);
      const restored: Responses = {};
      (data.responses || []).forEach(r => {
        restored[r.question_id] = r.answer;
      });
      setResponses(restored);
      setCurrentIdx(0);
      setMarkedForReview(new Set());
      if (data.questions.length > 0) {
        setVisitedQuestions(new Set([data.questions[0].question_id]));
      }
      setPageState('active');
    } catch (e: any) {
      // The level gate is enforced server-side; a locked level should read as
      // guidance, not as a failure the aspirant can retry.
      if (e?.code === 'LEVEL_LOCKED') {
        toast.error(e.message || 'Clear the previous level first.', { duration: 6000 });
        navigate('/user/exams');
      } else if (e?.code === 'PROMO_NOT_STARTED' || e?.code === 'PROMO_ENDED' || e?.code === 'PROMO_INACTIVE' || e?.code === 'PROMO_ALREADY_TAKEN') {
        // Outside its window, or already taken: its own page shows the countdown, the expiry or the rank.
        navigate(promotionalTestPath(assessmentId), { replace: true });
        return;
      } else if (!e?.handled) {
        // (A plan refusal has already opened the plan popup — no toast on top of it.)
        toast.error(e?.message || 'Failed to start assessment');
      }
      setPageState('landing');
    }
  };

  // A new attempt is a new set of questions, and the note says so first. Resuming one keeps its own questions,
  // and a paper with no attempts left only opens the plans popup — neither needs the note.
  const freshNotice = useFreshQuestionsNotice(handleStart);
  const beginTest = () => {
    if (attemptsSpent || resumable) handleStart();
    else freshNotice.request();
  };

  // A promotional test opened from its page starts as soon as the paper is read — the countdown was the wait.
  const autostarted = useRef(false);
  useEffect(() => {
    if (!launch?.autostart || autostarted.current || pageState !== 'landing' || !assessment) return;
    autostarted.current = true;
    handleStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launch?.autostart, pageState, assessment]);

  const setAnswer = (questionId: string, value: any) => {
    setResponses(prev => ({ ...prev, [questionId]: value }));
  };

  // ── RENDER: Loading ────────────────────────────────────────────────────────

  if (pageState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  // ── RENDER: Error ──────────────────────────────────────────────────────────

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 dark:bg-gray-950">
        <p className="text-gray-600 dark:text-gray-400">{error}</p>
        <Button variant="outline" onClick={goBack}>
          Go Back
        </Button>
      </div>
    );
  }

  // ── RENDER: Landing ────────────────────────────────────────────────────────

  if (pageState === 'landing' && assessment) {
    const isMock = assessment.mode === 'mock';
    // The count is the plan's: how many tests of this kind it still allows. The test's own cap on
    // attempts is enforced all the same (the notice below), it just is not the number on the chip.
    const plan = user ? getPlan(user.subscription_tier) : null;
    const allowance = plan
      ? planAllowance(plan, isMock ? 'mock' : 'practice', history, currentSub?.status === 'active' ? currentSub.start_date : null, assessments, planPurchase)
      : null;
    // What the top-up tests add. Plan tests go first; a top-up is used once they are gone.
    // The server's own count (taken, left, top-up) wins when it sends one; the figures counted here are the fallback.
    const serverUsage = currentSub?.status === 'active' ? usageFor(currentSub, isMock ? 'mock' : 'practice') : null;
    const topUpLeft = serverUsage ? serverUsage.topUpLeft : topUp ? (isMock ? topUp.mock : topUp.practice) : 0;
    const totalLeft = serverUsage ? serverUsage.left : allowance?.left == null ? null : allowance.left + topUpLeft;
    // The paper's own difficulty decides a practice set's pass mark; a mock has one of its own.
    const copy = instructionCopy(instructionLang(assessment.title));
    const passMark = passMarkFor({
      kind: isMock ? 'mock' : 'practice',
      level: levelFromTitle(assessment.title) ?? assessment.difficulty,
      title: assessment.title,
      override: { pass: assessment.pass_percentage, target: assessment.target_percentage },
    });
    const passMarksOut = passMarks(passMark, assessment.max_score);

    return (
      <UserShell>
        <button
          onClick={goBack}
          className="group inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 mb-4 transition-colors animate-fadeIn"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" /> Back
        </button>

        <div className="max-w-3xl mx-auto">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden mb-5 animate-scaleIn">
            {/* Gradient hero band */}
            <div
              className={`relative p-5 sm:p-6 lg:p-8 overflow-hidden ${
                isMock
                  ? 'bg-gradient-to-br from-brand-500 via-brand-400 to-pink-500'
                  : 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500'
              } text-white`}
            >
              <div className="absolute -top-12 -right-12 w-40 h-40 bg-white/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-black/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-[0.25em] bg-white/20 backdrop-blur border border-white/30 text-white px-2.5 py-1 rounded-full whitespace-nowrap">
                      {isMock ? t('assessment.paper.badge.mock') : t('assessment.paper.badge.practice')}
                    </span>
                    {assessment.difficulty && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider opacity-90">
                        {difficultyLabel(assessment.difficulty)}
                      </span>
                    )}
                  </div>
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-bold leading-tight">
                    {studentTitle(assessment.title)}
                  </h1>
                  <p className="text-xs sm:text-sm opacity-90 mt-2 font-serif italic">
                    {isMock
                      ? t('assessment.paper.tagline.mock')
                      : t('assessment.paper.tagline.practice')}
                  </p>
                </div>

                <div className="flex-shrink-0 self-start bg-white/15 backdrop-blur border border-white/25 rounded-xl px-3 py-2 text-right">
                  <p className="text-[9px] uppercase tracking-widest opacity-80">{t('assessment.paper.attempts.label')}</p>
                  {promotional ? (
                    // Free, and outside the plan: it is not one of the plan's tests.
                    <>
                      <p className="text-lg font-bold leading-tight">{t('assessment.paper.attempts.free')}</p>
                      <p className="text-[10px] opacity-80 leading-tight mt-0.5">{t('assessment.paper.attempts.free_note')}</p>
                    </>
                  ) : totalLeft == null || (!serverUsage && allowance?.limit == null) ? (
                    <p className="text-lg font-bold leading-tight">{t('assessment.paper.attempts.unlimited')}</p>
                  ) : (
                    <>
                      {/* Taken of everything they could take: the plan's tests, plus top-up tests used or still saved. */}
                      <p className="text-lg font-bold leading-tight">
                        {serverUsage
                          ? `${serverUsage.used} of ${serverUsage.total}`
                          : `${allowance!.used} of ${allowance!.limit! + topUpLeft + Math.max(0, allowance!.used - allowance!.limit!)}`}
                      </p>
                      <p className="text-[10px] opacity-80 leading-tight mt-0.5">
                        {topUpLeft > 0
                          ? t('assessment.paper.attempts.left_topup', { left: totalLeft, topup: topUpLeft })
                          : plan
                            ? t('assessment.paper.attempts.left_plan', { left: totalLeft, plan: plan.name })
                            : t('assessment.paper.attempts.left', { left: totalLeft })}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 lg:p-8">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <AssessmentInfoTile
                  icon={<FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
                  label={t('assessment.paper.tile.questions')}
                  value={String(assessment.question_count)}
                />
                <AssessmentInfoTile
                  icon={<Clock className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                  label={t('assessment.paper.tile.time')}
                  value={assessment.time_limit_minutes ? t('assessment.paper.tile.minutes', { minutes: assessment.time_limit_minutes }) : t('assessment.paper.tile.untimed')}
                />
                <AssessmentInfoTile
                  icon={<Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                  label={t('assessment.paper.tile.marks')}
                  value={String(assessment.max_score)}
                />
                {/* The MyGovExams benchmark for this kind of paper (config/pass-marks); not an official TNPSC cut-off. */}
                <AssessmentInfoTile
                  icon={<Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                  label={t('assessment.paper.tile.pass')}
                  value={`${passMark.pass}%`}
                  hint={`${passMarksOut ? `${passMarksOut.pass} of ${assessment.max_score} marks · ` : ''}aim ${passMark.target}%`}
                />
                <AssessmentInfoTile
                  icon={<AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />}
                  label={t('assessment.paper.tile.negative')}
                  value={
                    // A paper can penalise its sections differently — GAT-B takes
                    // 0.5 in Section A and 1 in Section B — so quoting the single
                    // assessment-level figure understates half the paper.
                    sectionNegatives.length > 1
                      ? t('assessment.paper.tile.negative_yes', { value: sectionNegatives.map(n => `-${n.value}`).join(' / ') })
                      : assessment.negative_marking && assessment.negative_mark_value != null
                        ? t('assessment.paper.tile.negative_yes', { value: `-${assessment.negative_mark_value}` })
                        : t('assessment.paper.tile.negative_no')
                  }
                />
              </div>

              <div className="mt-6 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" /> {copy.heading}
                </p>
                <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-1.5 list-disc pl-5">
                  <li>{copy.readCarefully}</li>
                  <li>{copy.navigateFreely}</li>
                  {isMock && <li>{copy.timerCannotPause}</li>}
                  <li>{copy.autoSaved}</li>
                  <li>{copy.doNotClose}</li>
                  {sectionNegatives.length > 1 ? (
                    <li className="text-red-700 dark:text-red-300">
                      <strong>{copy.negativeEnabled}</strong>
                      {copy.negativeBySection(sectionNegatives)}
                    </li>
                  ) : (
                    assessment.negative_marking &&
                    assessment.negative_mark_value != null && (
                      <li className="text-red-700 dark:text-red-300">
                        <strong>{copy.negativeEnabled}.</strong> {copy.negativeFlat(assessment.negative_mark_value)}
                      </li>
                    )
                  )}
                </ul>
              </div>

              {attemptsSpent && (
                <button
                  type="button"
                  onClick={() => showPlanNotice(attemptsUsed(assessment.max_attempts))}
                  className="mt-5 w-full text-sm text-red-600 dark:text-red-400 text-center font-medium bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg py-3 hover:bg-red-100 dark:hover:bg-red-950/40 transition-colors"
                >
                  {assessment.max_attempts !== 1
                    ? t('assessment.paper.spent.many', { count: assessment.max_attempts })
                    : t('assessment.paper.spent.one', { count: assessment.max_attempts })}{' '}
                  <span className="underline underline-offset-2">{t('assessment.paper.spent.plans')}</span>
                </button>
              )}

              {/* Agreed to when the attempt began; resuming it does not ask again. */}
              {!attemptsSpent && !resumable && (
                <label className="mt-5 flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={e => setAgreed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-blue-600 focus:ring-brand-500 dark:focus:ring-blue-400"
                  />
                  <span className="text-xs text-gray-700 dark:text-gray-300">
                    {copy.agree}
                  </span>
                </label>
              )}

              <button
                onClick={beginTest}
                disabled={!attemptsSpent && !resumable && !agreed}
                className="group w-full mt-5 bg-gradient-to-r from-brand-600 via-brand-400 to-brand-600 bg-[length:200%_auto] hover:bg-right-bottom text-white py-3.5 rounded-xl font-semibold transition-all duration-500 shadow-lg shadow-blue-200 dark:shadow-blue-900/40 hover:shadow-xl hover:shadow-blue-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                <span className="inline-flex items-center justify-center gap-2">
                  {attemptsSpent
                    ? t('assessment.paper.begin.spent')
                    : resumable
                      ? t('assessment.paper.begin.resume')
                      : t('assessment.paper.begin.start')}
                  {!attemptsSpent && !resumable && (
                    <Sparkles className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
        {freshNotice.dialog}
      </UserShell>
    );
  }

  // ── RENDER: Submitting ─────────────────────────────────────────────────────

  if (pageState === 'submitting') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-gray-50 dark:bg-gray-950">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('assessment.paper.submitting')}</p>
      </div>
    );
  }

  // ── RENDER: Analysing + Result ─────────────────────────────────────────────

  if ((pageState === 'analysing' || pageState === 'result') && result) {
    const pct = result.percentage;
    const passed = pct >= 40;

    return (
      <div className="h-full overflow-y-auto bg-gray-50 dark:bg-gray-950">
        <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
          {pageState === 'analysing' && (
            <div className="flex items-center justify-center gap-2.5 py-2">
              <div className="w-5 h-5 border-2 border-blue-300 border-t-brand-600 rounded-full animate-spin" />
              <span className="text-gray-600 dark:text-gray-400 font-medium text-sm">
                Analysing your performance…
              </span>
            </div>
          )}

          <div
            className={cn(
              'rounded-2xl border p-8 text-center space-y-4',
              passed
                ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800'
                : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800',
            )}
          >
            <div
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold',
                passed
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
              )}
            >
              {passed ? <Award className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {passed ? 'Passed' : 'Needs Improvement'}
            </div>
            <div>
              <p className="text-5xl font-bold text-gray-900 dark:text-white">{result.score}</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
                out of {result.max_score} marks
              </p>
            </div>
            <div className="w-full max-w-xs mx-auto">
              <Progress value={pct} className="h-2" />
              <p className="text-sm font-medium mt-1 text-gray-700 dark:text-gray-300">{pct}%</p>
            </div>
            {result.auto_submitted && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Auto-submitted due to time expiry
              </p>
            )}
          </div>

          {(analysisText || pageState === 'analysing') && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Brain className="h-4 w-4 text-blue-500" />
                <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">
                  AI Performance Analysis
                </h3>
              </div>
              {analysisError ? (
                <p className="text-sm text-red-600 dark:text-red-400">{analysisError}</p>
              ) : (
                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                  {analysisText}
                  {pageState === 'analysing' && (
                    <span className="inline-block w-0.5 h-4 bg-brand-500 ml-0.5 animate-pulse align-middle" />
                  )}
                </p>
              )}
            </div>
          )}

          {pageState === 'result' && (
            <div className="flex gap-3 flex-wrap">
              <Button variant="outline" className="gap-2" onClick={goBack}>
                <ChevronLeft className="h-4 w-4" /> Back to Course
              </Button>
              {result.can_retake && (
                <Button
                  className="gap-2 bg-brand-600 hover:bg-brand-700 text-white"
                  onClick={() => {
                    sseControllerRef.current?.abort();
                    setResult(null);
                    setAnalysisText('');
                    setAnalysisError('');
                    setResponses({});
                    setCurrentIdx(0);
                    setMarkedForReview(new Set());
                    setVisitedQuestions(new Set());
                    setPageState('landing');
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Retake Test
                </Button>
              )}
            </div>
          )}

          {pageState === 'result' && (
            <div className="space-y-4">
              <h2 className="font-bold text-gray-800 dark:text-gray-200 text-lg">Answer Review</h2>
              {result.questions.map((q, i) => {
                const userAns = q.user_answer;
                const hasAnswer =
                  userAns !== undefined && userAns !== null && userAns !== '';
                return (
                  <div
                    key={q.question_id}
                    className={cn(
                      'rounded-xl border p-5 space-y-3',
                      q.is_correct
                        ? 'border-green-200 dark:border-green-800 bg-white dark:bg-gray-900'
                        : hasAnswer
                        ? 'border-red-200 dark:border-red-800 bg-white dark:bg-gray-900'
                        : 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-500">Q{i + 1}</span>
                      {q.is_correct ? (
                        <span className="text-xs text-green-700 dark:text-green-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </span>
                      ) : hasAnswer ? (
                        <span className="text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-1">
                          <XCircle className="h-3.5 w-3.5" /> Wrong
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium">Skipped</span>
                      )}
                    </div>
                    <QuestionView
                      question={q}
                      index={i}
                      answer={userAns}
                      onChange={() => {}}
                      showResult
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── RENDER: Active test ────────────────────────────────────────────────────

  if (pageState !== 'active') return null;

  const currentQ = questions[currentIdx];
  const totalQ = questions.length;

  const getQStatus = (q: EvalAttemptQuestion): QStatus => {
    const isAnswered = hasAnswer(responses[q.question_id]);
    const isMarked = markedForReview.has(q.question_id);
    const isVisited = visitedQuestions.has(q.question_id);
    if (isAnswered && isMarked) return 'answered_marked';
    if (isAnswered) return 'answered';
    if (isMarked) return 'marked_review';
    if (isVisited) return 'not_answered';
    return 'not_visited';
  };

  const answeredCount = questions.filter(q => hasAnswer(responses[q.question_id])).length;
  const remaining = totalQ - answeredCount;
  const reviewCount = markedForReview.size;

  const STATUS_STYLE: Record<QStatus, string> = {
    not_visited: 'bg-white border border-gray-300 text-gray-500',
    not_answered: 'bg-pink-200 border border-pink-300 text-pink-800',
    answered: 'bg-emerald-500 text-white border border-emerald-500',
    marked_review: 'bg-amber-400 text-white border border-amber-400',
    answered_marked: 'bg-blue-500 text-white border border-blue-500',
  };

  const goToQuestion = (idx: number) => {
    if (idx < 0 || idx >= totalQ) return;
    setCurrentIdx(idx);
    setVisitedQuestions(prev => new Set([...prev, questions[idx].question_id]));
    setPanelOpen(false);
  };

  /**
   * Choose a filter and go to the first question it leaves — the candidate picked "this unit" to work on it,
   * so the page shows its first question rather than staying on one that may now be filtered out.
   * A new section clears the unit, since the units on offer change with the section.
   */
  const applyFilter = (section: string, subject: string) => {
    setFilterSection(section);
    setFilterSubject(subject);
    const first = questions.findIndex(
      q => (section === 'all' || sectionOf(q) === section) && (subject === 'all' || filterKeyOf(q) === subject),
    );
    if (first >= 0) goToQuestion(first);
  };

  /** Where the current question sits in the filtered set; -1 when it is filtered out. */
  const filteredPos = visibleQuestions.findIndex(v => v.idx === currentIdx);

  const nextIdx = (delta: 1 | -1) =>
    stepTarget(visibleQuestions, currentIdx, delta, { filtered: filtersActive, total: totalQ });

  const stepQuestion = (delta: 1 | -1) => {
    const target = nextIdx(delta);
    if (target !== null) goToQuestion(target);
  };

  /** Both the click and the disabled state ask the same question, so they cannot disagree. */
  const canStep = (delta: 1 | -1) => nextIdx(delta) !== null;

  /** The last question of the paper, whatever filter is applied — where "Save & Next" turns into Submit. */
  const isLastQuestion = currentIdx === totalQ - 1;

  const handleMarkForReview = () => {
    if (!currentQ) return;
    const qid = currentQ.question_id;
    setMarkedForReview(prev => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      return next;
    });
    stepQuestion(1);
  };

  const hasCurrentAnswer =
    currentQ &&
    responses[currentQ.question_id] !== undefined &&
    responses[currentQ.question_id] !== null &&
    responses[currentQ.question_id] !== '';

  const SidebarContent = () => (
    <>
      {/* User info */}
      {user && (
        <div className="flex items-center gap-2.5 mb-4 p-3 bg-white rounded-xl border border-gray-200">
          <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
            {(user.name?.[0] ?? 'U').toUpperCase()}
          </div>
          <p className="text-xs text-gray-600 truncate">{user.email}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="text-center p-2.5 bg-white rounded-xl border border-gray-200">
          <p className="text-xl font-bold text-emerald-600">{answeredCount}</p>
          <p className="text-[10px] text-emerald-600 font-semibold">{t('assessment.paper.stat.answered')}</p>
        </div>
        <div className="text-center p-2.5 bg-white rounded-xl border border-gray-200">
          <p className="text-xl font-bold text-gray-900">{remaining}</p>
          <p className="text-[10px] text-gray-500 font-semibold">{t('assessment.paper.stat.remaining')}</p>
        </div>
        <div className="text-center p-2.5 bg-white rounded-xl border border-gray-200">
          <p className="text-xl font-bold text-amber-500">{reviewCount}</p>
          <p className="text-[10px] text-amber-500 font-semibold">{t('assessment.paper.stat.review')}</p>
        </div>
      </div>

      {/* Legend */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4 space-y-1.5">
        {[
          { cls: 'bg-white border border-gray-300', label: t('assessment.paper.legend.not_visited') },
          { cls: 'bg-pink-200 border border-pink-300', label: t('assessment.paper.legend.not_answered') },
          { cls: 'bg-emerald-500', label: t('assessment.paper.legend.answered') },
          { cls: 'bg-amber-400', label: t('assessment.paper.legend.marked') },
          { cls: 'bg-blue-500', label: t('assessment.paper.legend.answered_marked') },
        ].map(({ cls, label }) => (
          <div key={label} className="flex items-center gap-2">
            <div className={`w-3.5 h-3.5 rounded flex-shrink-0 ${cls}`} />
            <span className="text-[11px] text-gray-600">{label}</span>
          </div>
        ))}
      </div>

      {/* Filters — only for a paper that actually has sections or several subjects */}
      {(sectionOptions.length > 1 || subjectOptions.length > 1) && (
        <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{t('assessment.paper.filter.heading')}</p>
            {filtersActive && (
              <button
                onClick={() => applyFilter('all', 'all')}
                className="text-[10px] font-semibold text-blue-600 hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          {sectionOptions.length > 1 && (
            <div className="rounded-lg border border-gray-200 overflow-hidden divide-y divide-gray-100">
              <FilterRow
                label={t('assessment.paper.filter.all_sections')}
                count={`${totalQ}`}
                active={filterSection === 'all'}
                onClick={() => applyFilter('all', 'all')}
              />
              {sectionOptions.map(sec => (
                <FilterRow
                  key={sec.name}
                  label={sec.short}
                  title={bilingualTitle(sec.name)}
                  count={`${sec.answered}/${sec.total}`}
                  active={filterSection === sec.name}
                  onClick={() => applyFilter(sec.name, 'all')}
                />
              ))}
            </div>
          )}

          {subjectOptions.length > 1 && (
            <select
              value={filterSubject}
              onChange={e => applyFilter(filterSection, e.target.value)}
              className="w-full text-[11px] rounded-lg border border-gray-200 px-2 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              <option value="all">{t('assessment.paper.filter.all_units')}</option>
              {subjectOptions.map(([key, { label, count }]) => (
                <option key={key} value={key}>
                  {/* An RRB NTPC paper names its units in the one language it is read in — English unless shown in its Tamil or Hindi translation. */}
                  {isLanguageExamTitle(assessment?.title)
                    ? ntpcNodeName(
                        label,
                        null,
                        langMode === 'translation' && paperTranslationLang === 'ta' ? 'tamil' : langMode === 'translation' && paperTranslationLang === 'hi' ? 'hindi' : 'english',
                      )
                    : bilingual(label)}{' '}
                  ({count})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Question grid */}
      <div className="bg-white rounded-xl border border-gray-200 p-3">
        <div className="flex items-center justify-between mb-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
            {t('assessment.paper.grid.heading')}
          </p>
          {filtersActive && (
            <p className="text-[10px] font-semibold text-blue-600">
              {t('assessment.paper.grid.count', { count: visibleQuestions.length, total: totalQ })}
            </p>
          )}
        </div>
        {visibleQuestions.length === 0 ? (
          <p className="text-[11px] text-gray-400 py-3 text-center">
            {t('assessment.paper.grid.empty')}
          </p>
        ) : (
        <div className="grid grid-cols-6 gap-1.5">
          {visibleQuestions.map(({ q, idx }) => {
            const st = getQStatus(q);
            const isCurrent = idx === currentIdx;
            return (
              <button
                key={q.question_id}
                onClick={() => goToQuestion(idx)}
                className={`w-full aspect-square rounded-lg text-[11px] font-bold flex items-center justify-center transition-all ${STATUS_STYLE[st]} ${
                  isCurrent ? 'ring-2 ring-offset-1 ring-brand-500' : 'hover:scale-110'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
        )}
      </div>
    </>
  );

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-100 select-none overflow-hidden">
      {/* Dark header */}
      <header className="flex-shrink-0 bg-slate-900 text-white shadow-lg z-30">
        <div className="max-w-screen-xl mx-auto px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 sm:gap-4">
          <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            {assessment?.difficulty && (
              <p className="text-[10px] font-bold text-blue-400 uppercase tracking-[0.2em] leading-none mb-0.5">
                {difficultyLabel(assessment.difficulty)}
              </p>
            )}
            <p className="text-sm sm:text-[15px] font-bold leading-snug line-clamp-2 break-words sm:line-clamp-none sm:truncate">
              {studentTitle(assessment?.title)}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {t('assessment.paper.header.progress', { current: currentIdx + 1, total: totalQ })}
              {/* Without this, running off the end of a filtered set just looks like
                  a dead Next button. */}
              {filtersActive && filteredPos !== -1 && (
                <span className="text-brand-300">
                  {' · '}
                  {t('assessment.paper.header.filtered', { position: filteredPos + 1, total: visibleQuestions.length })}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
            {timeLeft !== null && (
              <FlipTimer secondsLeft={timeLeft} totalSeconds={assessment?.time_limit_seconds ?? 3600} />
            )}

            {/* Proctoring violation counter */}
            {tabSwitchCount > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-[11px] font-semibold">
                <AlertTriangle className="w-3 h-3" />
                {tabSwitchCount}/{MAX_TAB_SWITCHES}
              </span>
            )}

            <button
              onClick={() => setShowConfirmSubmit(true)}
              className="bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              Submit
            </button>

            {/* Mobile sidebar toggle */}
            <button
              onClick={() => setPanelOpen(p => !p)}
              className="lg:hidden p-2 text-gray-300 hover:text-white"
              aria-label="Toggle question panel"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden max-w-screen-xl mx-auto w-full">
        {/* Question area */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {currentQ && (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
              {/*
                * Named languages rather than "Both" / "Hide தமிழ்", which described
                * the control's two states without saying what either produced.
                * Only rendered for a paper that genuinely carries both languages.
                */}
              {/* An RRB NTPC paper taken in English is read in English alone (it opens so): no other language to offer.
                  One taken in Tamil or Hindi keeps the choice, with English beside it. */}
              {paperTranslationLang && defaultQuestionLanguage(assessment?.title, (assessment as any)?.language) !== 'primary' && (
                <div className="flex justify-end mb-3">
                  <label className="inline-flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-500">{t('assessment.paper.language.label')}</span>
                    <select
                      value={langMode}
                      onChange={e => setLangMode(e.target.value as LangMode)}
                      className="text-xs font-semibold text-gray-700 rounded-lg border border-gray-200 bg-white px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                      {langModeOptions(paperTranslationLang).map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <ActiveQuestionCard
                key={currentQ.question_id}
                question={currentQ}
                index={currentIdx}
                answer={responses[currentQ.question_id]}
                onChange={val => setAnswer(currentQ.question_id, val)}
                negative_marking={assessment?.negative_marking ?? false}
                // A paper whose sections are marked differently (GAT-B: 0.5 in
                // Section A, 1 in Section B) cannot show one figure on every
                // question — the subject decides. Falls back to the paper value.
                negative_mark_value={
                  negativeForSubject(examStage, subjectNameOf(currentQ)) ??
                  assessment?.negative_mark_value ??
                  null
                }
                langMode={langMode}
                paperTitle={assessment?.title}
              />

              {/* Navigation */}
              <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                <button
                  onClick={() => stepQuestion(-1)}
                  disabled={!canStep(-1)}
                  className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                  Previous
                </button>

                {/* On the last question there is no "next", so this becomes the submit button
                    (through the same confirm dialog as the header's Submit). */}
                <button
                  onClick={() => (isLastQuestion ? setShowConfirmSubmit(true) : stepQuestion(1))}
                  disabled={!isLastQuestion && !canStep(1)}
                  className={`flex items-center gap-1.5 text-white text-sm font-semibold px-5 py-2.5 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-colors ${
                    isLastQuestion ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-brand-600 hover:bg-brand-700'
                  }`}
                >
                  {isLastQuestion ? 'Submit' : t('assessment.paper.action.save_next')}
                  {!isLastQuestion && (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                </button>
              </div>

              {/* Action row */}
              {/* One row at every width: on a phone the two buttons share it, with smaller text. */}
              <div className="mt-3 flex items-stretch sm:items-center sm:justify-between gap-2 sm:gap-3">
                <button
                  onClick={handleMarkForReview}
                  className={`flex-1 sm:flex-none border text-xs sm:text-sm font-semibold px-2.5 sm:px-4 py-2 rounded-xl transition-colors ${
                    markedForReview.has(currentQ.question_id)
                      ? 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-amber-400 bg-white text-amber-700 hover:bg-amber-50'
                  }`}
                >
                  {markedForReview.has(currentQ.question_id)
                    ? t('assessment.paper.action.unmark_next')
                    : t('assessment.paper.action.mark_next')}
                </button>
                {hasCurrentAnswer && (
                  <button
                    onClick={() =>
                      setResponses(prev => {
                        const next = { ...prev };
                        delete next[currentQ.question_id];
                        return next;
                      })
                    }
                    className="flex-1 sm:flex-none border border-red-400 bg-white text-red-600 hover:bg-red-50 text-xs sm:text-sm font-semibold px-2.5 sm:px-4 py-2 rounded-xl transition-colors"
                  >
                    {t('assessment.paper.action.clear')}
                  </button>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Desktop sidebar */}
        <aside className="hidden lg:flex flex-col w-72 xl:w-80 flex-shrink-0 overflow-y-auto p-4">
          {SidebarContent()}
        </aside>
      </div>

      {/* Mobile sidebar overlay */}
      {panelOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setPanelOpen(false)}
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-80 bg-slate-100 overflow-y-auto p-4 flex flex-col lg:hidden shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-gray-900">{t('assessment.paper.panel.heading')}</p>
              <button
                onClick={() => setPanelOpen(false)}
                className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-lg"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {SidebarContent()}
          </aside>
        </>
      )}

      {/* Submit confirm modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">{t('assessment.paper.confirm.heading')}</h3>

            {/* Stats table */}
            <div className="border border-gray-200 rounded-xl overflow-hidden mb-4">
              {[
                { label: t('assessment.paper.confirm.total'), value: totalQ, cls: 'text-gray-900' },
                { label: t('assessment.paper.confirm.answered'), value: answeredCount, cls: 'text-emerald-600' },
                { label: t('assessment.paper.confirm.not_answered'), value: totalQ - answeredCount, cls: 'text-red-600' },
                { label: t('assessment.paper.confirm.marked'), value: reviewCount, cls: 'text-amber-600' },
              ].map(({ label, value, cls }, i, arr) => (
                <div
                  key={label}
                  className={`flex items-center justify-between px-4 py-3 ${i < arr.length - 1 ? 'border-b border-gray-100' : ''}`}
                >
                  <span className={`text-sm font-medium ${cls}`}>{label}</span>
                  <span className={`text-sm font-bold ${cls}`}>{value}</span>
                </div>
              ))}
            </div>

            {/* Warning if unanswered */}
            {totalQ - answeredCount > 0 && (
              <div className="flex gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 mb-4">
                <svg className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
                <p className="text-xs text-amber-800 leading-relaxed">
                  <Strong text={t('assessment.paper.confirm.unanswered', { count: totalQ - answeredCount })} />
                </p>
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmSubmit(false)}
                className="flex-1 border border-gray-200 text-gray-700 py-2.5 rounded-xl font-semibold hover:bg-gray-50 transition-colors text-sm"
              >
                Go Back
              </button>
              <button
                onClick={() => handleSubmit('manual')}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-semibold transition-colors text-sm"
              >
                {t('assessment.paper.confirm.submit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab-switch / focus-loss warning modal */}
      {/*
        * Centre-screen rather than a corner toast: hitting the quota is a decision
        * point, not a status update, and the emerald-on-white toast was hard to
        * read against the paper. Dismissed explicitly so it cannot vanish before
        * it has been noticed.
        */}
      {quotaReached && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-blue-50 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-blue-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1.5">
              {t('assessment.paper.quota.heading', { section: sectionShort(quotaReached.name) })}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-2">
              <Strong text={t('assessment.paper.quota.body', { count: quotaReached.attempt })} />
            </p>
            <p className="text-xs text-gray-500 leading-relaxed mb-4">
              {t('assessment.paper.quota.note', { attempt: quotaReached.attempt, total: quotaReached.questions })}
            </p>
            <button
              onClick={() => setQuotaReached(null)}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2.5 rounded-xl font-semibold transition-colors text-sm"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {showTabWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1.5">
              {t('assessment.paper.tabwarn.heading')}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-4">
              <Strong text={t('assessment.paper.tabwarn.body', { count: tabSwitchCount, max: MAX_TAB_SWITCHES })} />
            </p>
            <button
              onClick={() => setShowTabWarning(false)}
              className="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl font-semibold transition-colors text-sm"
            >
              {t('assessment.paper.tabwarn.continue')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Info tile for landing page ───────────────────────────────────────────────

function AssessmentInfoTile({
  icon,
  label,
  value,
  valueClass = '',
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueClass?: string;
  /** A smaller line under the value. */
  hint?: string;
}) {
  return (
    <div className="bg-gradient-to-br from-gray-50 to-gray-100/70 dark:from-gray-800/80 dark:to-gray-800/40 rounded-xl p-3 hover:from-blue-50 hover:to-purple-50 dark:hover:from-blue-950/40 dark:hover:to-purple-950/40 transition-colors duration-300">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
        {icon}
        {label}
      </div>
      <p className={`text-base font-bold text-gray-900 dark:text-gray-100 mt-1 ${valueClass}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] leading-tight text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  );
}
