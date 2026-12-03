import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUserPortal } from '@/contexts/UserPortalContext';
import {
  applyAttemptHistory,
  effectivePassPercentage,
  getTnpscCatalog,
  getTnpscMockOverview,
  getTnpscPracticeSubjects,
  normaliseLevelGroups,
  type AttemptSummary,
  type TnpscMockOverview,
  type TnpscPracticeSubject,
} from '@/lib/tnpscApi';
import { isSscChslGroup, ntpcFixedLevel, papersForNtpc, type NtpcPrefs } from '@/lib/ntpc-level';
import { isChslEnglishName } from '@/config/ssc-chsl';
import { TNPSC_GROUPS, type TnpscGroup } from '@/config/tnpsc';
import { levelFromTitle, passMarkFor } from '@/config/pass-marks';
import { usePassMarks } from '@/hooks/use-pass-marks';
import {
  catalogForLanguage,
  examLanguageOf,
  papersFor,
  subjectLanguage,
  type ExamLanguage,
} from '@/lib/exam-language';

const STALE = 5 * 60 * 1000;

/**
 * The TNPSC group → stage catalog (server-driven when available).
 *
 * `forMyLanguage` is for the screens an aspirant browses the exam on: Group 4 then lists only the
 * language paper they sit, General Tamil or General English, and not the other. Anything that reads
 * the catalog to make sense of an attempt that has already happened — a report, the study-plan
 * calendar — leaves it off, because that attempt may be on either.
 */
export function useTnpscCatalog(opts?: { forMyLanguage?: boolean }) {
  const { user } = useUserPortal();
  const query = useQuery<TnpscGroup[]>({
    queryKey: ['tnpsc', 'catalog'],
    queryFn: getTnpscCatalog,
    staleTime: STALE,
    placeholderData: TNPSC_GROUPS,
  });
  const all = query.data ?? TNPSC_GROUPS;
  const language = examLanguageOf(user?.medium);
  const forMyLanguage = !!opts?.forMyLanguage;
  const groups = useMemo(() => (forMyLanguage ? catalogForLanguage(all, language) : all), [all, language, forMyLanguage]);
  return { ...query, groups };
}

/**
 * The NTPC papers a list keeps: the aspirant's language, and their level where the exam is for both (CBT-2). A CBT-1
 * exam is one level already — its stage holds only that level's papers (`rrb-ntpc-cbt-1` / `-grad`) — so it is not
 * filtered by level again; the backend counts a paper by its stage, not its title.
 */
function useNtpcFilter(groupId: string | undefined, ntpc: NtpcPrefs | null | undefined): NtpcPrefs | null {
  const fixed = ntpcFixedLevel(groupId);
  const level = fixed ? null : (ntpc?.level ?? null);
  const language = ntpc?.language ?? null;
  return useMemo(() => (ntpc ? { level, language } : null), [!!ntpc, level, language]);
}

/** Attempt history reduced to what the level gate needs. */
function useAttemptSummaries(): AttemptSummary[] {
  const { history } = useUserPortal();
  return useMemo(
    () => history.map(h => ({ test_id: h.test_id, percentage: h.percentage, status: h.status })),
    [history],
  );
}

/**
 * Mock tests for a stage, grouped into Simple → Medium → Complex.
 *
 * The gate is always recomputed here — from scores, against the pass mark — so a
 * server that flags a failed attempt as "completed" cannot unlock a level it
 * shouldn't. Locally-known attempts are overlaid first, keeping the view correct
 * even before the server has caught up.
 *
 * Pass `ntpc` (RRB NTPC: the aspirant's level and language) to list only the papers for them, and the ones that name none.
 * Pass `language` to list only that language paper's mocks (and the ones that name no language).
 * It is applied before the levels are counted, so "2 of 3 cleared" never counts a paper the
 * aspirant is not shown. Left off, every paper is listed — which is what matching an attempt to
 * its exam needs.
 */
export function useTnpscMockTests(groupId?: string, stageId?: string, language?: ExamLanguage | null, ntpc?: NtpcPrefs | null) {
  const attempts = useAttemptSummaries();
  const ntpcPrefs = useNtpcFilter(groupId, ntpc);
  const passTable = usePassMarks(); // the exam's mock mark, once the server's settings arrive

  const query = useQuery<TnpscMockOverview>({
    queryKey: ['tnpsc', 'mock', groupId, stageId],
    queryFn: () => getTnpscMockOverview(groupId!, stageId!),
    enabled: !!groupId && !!stageId,
    staleTime: STALE,
  });

  const levels = useMemo(() => {
    const data = query.data;
    if (!data) return [];
    const pass = effectivePassPercentage(
      data.pass_percentage ?? data.levels.find(l => l.required_percentage != null)?.required_percentage,
      groupId,
    );
    const withHistory = data.levels.map(l => ({
      ...l,
      tests: applyAttemptHistory(papersForNtpc(ntpcPrefs, papersFor(language ?? null, l.tests ?? [])), attempts, pass),
    }));
    return normaliseLevelGroups(withHistory, pass);
  }, [query.data, attempts, language, ntpcPrefs, groupId, passTable]);

  return { ...query, levels };
}

/**
 * Syllabus-wise practice tests for a stage.
 *
 * `language` is as for the mock tests: the other language paper's subject and papers are left out.
 */
/**
 * An SSC CHSL English Language paper: of the English subject, one of its units (`…english-language-…`) or its section.
 * Its questions are English for every student, so it is one paper for every language — even where the server has
 * stamped it "english" from its questions.
 */
function isChslEnglishPaper(groupId: string | undefined, subject: TnpscPracticeSubject, t: TnpscTest): boolean {
  if (!isSscChslGroup(groupId)) return false;
  return (
    subject.subject_id === 'chsl-english' ||
    isChslEnglishName(subject.subject_name) ||
    /(^|-)english-language(-|$)/.test(t.unit_id ?? '') ||
    isChslEnglishName(t.section_name)
  );
}

/** The papers for the aspirant's level and language; an SSC CHSL English Language paper is kept whatever the language. */
function papersForAspirant(
  groupId: string | undefined,
  prefs: NtpcPrefs | null,
  subject: TnpscPracticeSubject,
  tests: TnpscTest[],
): TnpscTest[] {
  if (!prefs?.language) return papersForNtpc(prefs, tests);
  const anyLanguage = { ...prefs, language: null };
  return tests.filter(t =>
    isChslEnglishPaper(groupId, subject, t) ? papersForNtpc(anyLanguage, [t]).length > 0 : papersForNtpc(prefs, [t]).length > 0,
  );
}

export function useTnpscPracticeTests(groupId?: string, stageId?: string, language?: ExamLanguage | null, ntpc?: NtpcPrefs | null) {
  const attempts = useAttemptSummaries();
  const ntpcPrefs = useNtpcFilter(groupId, ntpc);
  const passTable = usePassMarks(); // a unit, key-topic or section set is cleared at its own mark, set by the admin

  const query = useQuery<TnpscPracticeSubject[]>({
    queryKey: ['tnpsc', 'practice', groupId, stageId],
    queryFn: () => getTnpscPracticeSubjects(groupId!, stageId!),
    enabled: !!groupId && !!stageId,
    staleTime: STALE,
  });

  const subjects = useMemo(() => {
    if (!query.data) return [];
    return query.data
      .filter(s => {
        const own = subjectLanguage(s.subject_id);
        return !language || !own || own === language;
      })
      .map(s => ({
        ...s,
        tests: applyAttemptHistory(papersForAspirant(groupId, ntpcPrefs, s, papersFor(language ?? null, s.tests)), attempts, t =>
          passMarkFor({
            kind: 'practice',
            level: t.level ?? levelFromTitle(t.title),
            title: t.title,
            examKey: groupId ?? null,
            // A paper tagged to a topic is a key-topic set; a section's Full Set names its section; the rest are unit papers.
            scope: t.topic_id ? 'keytopic' : t.section_name ? 'section' : undefined,
            override: { pass: t.pass_percentage, target: t.target_percentage },
          }).pass,
        ),
      }));
  }, [query.data, attempts, language, ntpcPrefs, groupId, passTable]);

  return { ...query, subjects };
}
