import { toWireStage, toWireSubject, toWireUnit } from '@/config/rrb-ntpc';
import { keepPreviousData, useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { bothLevelUnitIds, stageUnitId, stageUnitIds, stageUnitWeights } from '@/lib/assessment-pool';
import { api } from '@/lib/api';
import { useWorkspaceContext } from '@/contexts/WorkspaceContext';
import { toast } from 'sonner';
import { describeUnitNotOnServer, groupOfStage } from '@/lib/tnpscAdminApi';
import { syllabusApi } from '@/lib/taxonomyApi';
import type { PoolFilter, PoolMode } from '@/lib/assessment-pool';

export interface EvalAssessmentConfig {
  title: string;
  courseId?: string;
  paperId?: string;
  testType?: string;
  difficulty: string;
  questionIds: string[];
  questionCount: number;
  maxScore: number;
  dueDate?: string;
  mode?: string;
  timeLimitSeconds?: number;
  negativeMarking?: boolean;
  negativeMarkValue?: number;
  negativeMarkMode?: 'per_question' | 'per_group';
  negativeMarkGroupSize?: number;
  /**
   * Per-section deductions, for a paper whose sections are not marked alike
   * (GAT-B: 0.5 in Section A, 1 in Section B). `negativeMarkValue` is still sent
   * alongside — set to the least punitive section — so a backend that does not
   * understand this field scores leniently instead of over-penalising.
   * See GAT_B_BACKEND_CHANGES.md §6.
   */
  negativeMarkSections?: Array<{
    name: string;
    subjectIds?: string[];
    negativeMarkValue: number;
    marksPerQuestion?: number;
    questions: number;
    attempt?: number;
  }>;
  maxAttempts?: number;
  shuffleQuestions?: boolean;
  subjectWeights?: Record<string, number>;
  /**
   * Published syllabus units the questions are drawn from, and their weights (percent,
   * summing to 100). Sent alongside `subjectWeights`, which a server that only knows
   * subjects reads instead — BACKEND_WORK.md item 14.
   */
  unitIds?: string[];
  unitWeights?: Record<string, number>;
  paperIds?: string[];
  paperWeights?: Record<string, number>;
  /**
   * Whether the paper is a fixed set of questions or a pool each attempt is drawn from, and the
   * rule the pool was made by. Sent so the server can draw from the bank as it is when a student
   * starts — see `assessment-pool.ts` and BACKEND_LIVE_POOL.md.
   */
  poolMode?: PoolMode;
  poolFilter?: PoolFilter | null;
  /** The Simple / Medium / Complex mix a whole or mixed paper was made to — BACKEND_BLEND_EDIT.md §3. */
  difficultyBlend?: { easy: number; medium: number; hard: number };
  pricingType?: 'free' | 'paid';
  price?: number;
  promoCode?: string;
  promoDiscountPct?: number;
  /** TNPSC placement — see TNPSC_API_SPEC.md §7.8. */
  tnpscStageId?: string;
  track?: 'mock' | 'practice';
  tnpscLevel?: 'simple' | 'medium' | 'complex';
  tnpscSubjectId?: string;
  tnpscTopicId?: string;
  /** The published syllabus unit a unit-wise practice paper is filed under. */
  tnpscUnitId?: string;
  /** This assessment's own pass mark and aim, in percent — beats its exam's and the default (BACKEND_PASS_MARKS.md). */
  passPercentage?: number;
  targetPercentage?: number;
  /** Whether a practice paper covers one unit or a whole printed section. */
  tnpscScope?: 'unit' | 'section';
  /** The section a section-wise practice paper covers, by its printed name. */
  tnpscSectionName?: string;
  /** Which language paper a full mock is sat in, where the stage offers a choice. */
  tnpscLanguage?: 'tamil' | 'english' | 'hindi';
  /**
   * A promotional test: free, open only between `startsAt` and `endsAt` (ISO), reached by its link and never
   * listed among the exams — BACKEND_PROMOTIONAL.md.
   */
  isPromotional?: boolean;
  startsAt?: string;
  endsAt?: string;
}

export function useEvalAssessments(filters?: { status?: string; search?: string }, options?: { enabled?: boolean }) {
  const { orgId } = useWorkspaceContext();

  // Filters with nothing in them are the same request as no filters, so they share one cache entry.
  const active = Object.fromEntries(Object.entries(filters ?? {}).filter(([, v]) => v != null && v !== ''));

  return useQuery({
    enabled: options?.enabled ?? true,
    queryKey: ['eval-assessments', orgId, active],
    // Same treatment as the collections list (evalPapersQuery): the response is large, and the app default re-downloads
    // it on every visit to the tab and deep-compares it with the cached copy. Keep it for the 5-minute staleTime;
    // everything that changes an assessment invalidates 'eval-assessments'.
    refetchOnMount: true,
    structuralSharing: false,
    // While a new search loads, keep showing the last list instead of falling back to the loading skeleton.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (orgId) params.set('org_id', orgId);
      // The list does not need every question's text; a card that shows its fixed questions reads them from the detail
      // when opened. A server that has not added the flag ignores it and still sends them (BACKEND_ASSESSMENT_LIST_SLIM.md).
      params.set('include_questions', 'false');
      // The bulk of the list is in question_ids (a live paper stores its whole pool); the cards read `stored_question_count`
      // and `pool_size` instead. Opening a paper reads its ids from the detail.
      params.set('include_question_ids', 'false');
      if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
      if (filters?.search) params.set('search', filters.search);
      return api.get<any[]>(`/api/v1/evaluation/assessments?${params}`);
    },
  });
}

export function useEvalAssessmentDetail(assessmentId?: string) {
  return useQuery({
    queryKey: ['eval-assessment-detail', assessmentId],
    queryFn: () => api.get<any>(`/api/v1/evaluation/assessments/${assessmentId}`),
    enabled: !!assessmentId,
  });
}

/**
 * The unit ids the server lists for a stage (`GET /syllabus/{exam}/{stage}`), shared with `useSyllabus`'s cache.
 * Null when there is no stage or the list cannot be read — the ids are then sent as chosen.
 */
async function stageUnitIdsFromServer(qc: QueryClient, stageId: string | undefined): Promise<string[] | null> {
  const groupId = stageId ? groupOfStage(stageId) : null;
  if (!stageId || !groupId) return null;
  try {
    const syllabus = await qc.fetchQuery({
      queryKey: ['syllabus', groupId, stageId],
      queryFn: () => syllabusApi.get(groupId, stageId),
      staleTime: 5 * 60 * 1000,
    });
    const ids = (syllabus?.units ?? []).map(u => u.id).filter(Boolean);
    return ids.length ? ids : null;
  } catch {
    return null;
  }
}

export function useCreateEvalAssessment() {
  const { orgId } = useWorkspaceContext();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (config: EvalAssessmentConfig) => {
      // The stage's own unit ids, from the server — what it checks every unit id against.
      const stageIds = await stageUnitIdsFromServer(qc, config.tnpscStageId);
      const stageCode = config.tnpscStageId ?? '';
      // RRB NTPC's units are coarser on the server than in the portal: ids are converted before being matched.
      const wireUnit = (id: string) => toWireUnit(stageCode, id) ?? id;
      const wireIds = <T extends string[] | null | undefined>(ids: T): T => (ids ? ([...new Set(ids.map(wireUnit))] as T) : ids);
      const wireWeights = <T extends Record<string, number> | undefined>(w: T): T => {
        if (!w) return w;
        const out: Record<string, number> = {};
        for (const [id, n] of Object.entries(w)) out[wireUnit(id)] = (out[wireUnit(id)] ?? 0) + n;
        return out as T;
      };
      const unitId = (id: string | undefined) => (id ? stageUnitId(wireUnit(id), stageIds) : id);
      const payload = {
        title: config.title,
        course_id: config.courseId || null,
        paper_id: config.paperId || null,
        test_type: config.testType,
        difficulty: config.difficulty,
        question_ids: config.questionIds,
        question_count: config.questionCount,
        max_score: config.maxScore,
        due_date: config.dueDate,
        mode: config.mode || 'exam',
        time_limit_seconds: config.timeLimitSeconds,
        negative_marking: config.negativeMarking ?? false,
        pass_percentage: config.passPercentage ?? null,
        target_percentage: config.targetPercentage ?? null,
        negative_mark_value: config.negativeMarkValue,
        negative_mark_mode: config.negativeMarkMode,
        negative_mark_group_size: config.negativeMarkGroupSize,
        negative_mark_sections: config.negativeMarkSections?.map(sec => ({
          name: sec.name,
          subject_ids: sec.subjectIds?.map(id => toWireSubject(id)),
          negative_mark_value: sec.negativeMarkValue,
          marks_per_question: sec.marksPerQuestion,
          questions: sec.questions,
          attempt: sec.attempt,
        })),
        max_attempts: config.maxAttempts || null,
        shuffle_questions: config.shuffleQuestions ?? true,
        subject_weights: config.subjectWeights && Object.fromEntries(Object.entries(config.subjectWeights).map(([id, w]) => [toWireSubject(id), w])),
        unit_ids: stageUnitIds(wireIds(config.unitIds), stageIds),
        unit_weights: stageUnitWeights(wireWeights(config.unitWeights), stageIds),
        paper_ids: config.paperIds,
        paper_weights: config.paperWeights,
        pool_mode: config.poolMode ?? 'fixed',
        pool_filter: config.poolFilter
          // The rule names both levels' spellings of an RRB CBT-1 unit (Under-Graduate and Graduate questions are one pool);
          // the paper's own `unit_ids` above stay the stage's, which the server checks.
          ? { ...config.poolFilter, unit_ids: bothLevelUnitIds(stageUnitIds(wireIds(config.poolFilter.unit_ids), stageIds)), stage_id: config.poolFilter.stage_id ? toWireStage(config.poolFilter.stage_id) : config.poolFilter.stage_id }
          : null,
        difficulty_blend: config.difficultyBlend ?? null,
        pricing_type: config.pricingType,
        price: config.price,
        promo_code: config.promoCode || null,
        promo_discount_pct: config.promoDiscountPct,
        // TNPSC placement
        tnpsc_stage_id: config.tnpscStageId ? toWireStage(config.tnpscStageId) : null,
        track: config.track ?? null,
        tnpsc_level: config.tnpscLevel ?? null,
        tnpsc_subject_id: toWireSubject(config.tnpscSubjectId) ?? null,
        // The backend's topics are its own; one it has not printed is refused.
        tnpsc_topic_id: /^rrb-ntpc-cbt-/.test(stageCode) ? null : config.tnpscTopicId ?? null,
        tnpsc_unit_id: unitId(config.tnpscUnitId) ?? null,
        tnpsc_scope: config.tnpscScope ?? null,
        tnpsc_section_name: config.tnpscSectionName ?? null,
        tnpsc_language: config.tnpscLanguage ?? null,
        // Promotional
        is_promotional: config.isPromotional ?? false,
        starts_at: config.isPromotional ? config.startsAt ?? null : null,
        ends_at: config.isPromotional ? config.endsAt ?? null : null,
      };
      return api.post<any>(`/api/v1/evaluation/assessments?org_id=${orgId}`, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      toast.success('Assessment created!');
    },
    onError: (err: Error) => toast.error(describeUnitNotOnServer(err.message) ?? (err.message || 'Failed to create assessment'), { duration: 12000 }),
  });
}

export function useUpdateEvalAssessmentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/v1/evaluation/assessments/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      toast.success('Status updated');
    },
  });
}

/** Assessment details sent alongside invitations so the backend can render a
 *  rich invite email (title, mode, duration, marks, deadline, etc.). */
export interface AssessmentInviteDetails {
  title?: string | null;
  mode?: string | null;
  difficulty?: string | null;
  subject?: string | null;
  question_count?: number | null;
  max_score?: number | null;
  time_limit_seconds?: number | null;
  due_date?: string | null;
  negative_marking?: boolean | null;
  negative_mark_value?: number | null;
  max_attempts?: number | null;
  course_name?: string | null;
}

export function useSendEvalInvitations() {
  const { orgId } = useWorkspaceContext();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assessmentId, emails, classId, assessmentDetails }: {
      assessmentId: string;
      emails: string[];
      classId?: string;
      assessmentDetails?: AssessmentInviteDetails;
    }) =>
      api.post<{ created: number; skipped: number; total: number }>(
        `/api/v1/evaluation/assessments/${assessmentId}/distribute`,
        {
          emails,
          class_id: classId || null,
          org_id: orgId,
          assessment_details: assessmentDetails ?? null,
        },
      ),
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: ['eval-assessment-detail', vars.assessmentId] });
      qc.invalidateQueries({ queryKey: ['eval-invitation-stats'] });
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      const msg = data.skipped > 0
        ? `${data.created} new invitation${data.created !== 1 ? 's' : ''} sent (${data.skipped} already invited)`
        : `${data.created} invitation${data.created !== 1 ? 's' : ''} sent!`;
      toast.success(msg);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to send invitations'),
  });
}

export function useEvalAssessmentInvitations(assessmentId?: string) {
  return useQuery({
    queryKey: ['eval-invitations', assessmentId],
    queryFn: () =>
      api.get<any[]>(`/api/v1/evaluation/assessments/${assessmentId}/invitations`),
    enabled: !!assessmentId,
  });
}

/** Assessment ids per stats request — short enough to stay well inside any address-length limit. */
const STATS_BATCH = 30;

export function useEvalInvitationStats(assessmentIds: string[]) {
  return useQuery({
    queryKey: ['eval-invitation-stats', assessmentIds],
    // A search changes the ids; keep the last counts on screen instead of flashing every card to 0 meanwhile.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const stats: Record<string, { invited: number; submitted: number; avgScore: number | null }> = {};
      if (assessmentIds.length === 0) return stats;

      // In batches. Every id in one address ran to several kilobytes at a couple of hundred assessments, which the
      // server refuses — and, with the error swallowed below, every assessment then read as 0 invited, 0 submitted.
      const batches: string[][] = [];
      for (let i = 0; i < assessmentIds.length; i += STATS_BATCH) batches.push(assessmentIds.slice(i, i + STATS_BATCH));
      const results = await Promise.all(
        batches.map(async ids => {
          try {
            return await api.get<any[]>(`/api/v1/evaluation/assessments/stats?ids=${ids.join(',')}`);
          } catch {
            // A batch that fails leaves its assessments at zero; the others still count.
            return [] as any[];
          }
        }),
      );
      for (const rows of results) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          stats[row.id] = {
            invited: row.invited ?? 0,
            submitted: row.submitted ?? 0,
            avgScore: row.avg_score ?? null,
          };
        }
      }

      for (const id of assessmentIds) {
        if (!stats[id]) stats[id] = { invited: 0, submitted: 0, avgScore: null };
      }
      return stats;
    },
    enabled: assessmentIds.length > 0,
  });
}

export function useReinviteEvalAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assessmentId, emails }: { assessmentId: string; emails?: string[] }) =>
      api.post<{ created: number; skipped: number; total: number }>(
        `/api/v1/evaluation/assessments/${assessmentId}/reinvite`,
        { emails: emails || null },
      ),
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: ['eval-assessment-detail', vars.assessmentId] });
      qc.invalidateQueries({ queryKey: ['eval-invitations', vars.assessmentId] });
      qc.invalidateQueries({ queryKey: ['eval-invitation-stats'] });
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      toast.success(`Re-invited ${data.created} student${data.created !== 1 ? 's' : ''}.`);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to re-invite'),
  });
}

export function useEvalAttemptDetail(assessmentId?: string, attemptId?: string) {
  return useQuery({
    queryKey: ['eval-attempt-detail', assessmentId, attemptId],
    queryFn: () =>
      api.get<any>(`/api/v1/evaluation/assessments/${assessmentId}/attempts/${attemptId}/detail`),
    enabled: !!assessmentId && !!attemptId,
  });
}

export function useDeleteEvalAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/evaluation/assessments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      toast.success('Assessment deleted');
    },
  });
}

/**
 * Change the difficulty mix of a mock, a full set or a mixed unit / key-topic set.
 *
 * `PATCH /api/v1/evaluation/assessments/{id}/blend` — the server draws the paper's questions again to the new mix
 * from the pool it was made from, and stores the mix (BACKEND_BLEND_EDIT.md). Attempts already taken keep the
 * questions they were sat on. A server without the endpoint answers 404/405, which is said plainly.
 */
export function useUpdateAssessmentBlend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, blend }: { id: string; blend: { easy: number; medium: number; hard: number } }) =>
      api.patch<any>(`/api/v1/evaluation/assessments/${id}/blend`, { difficulty_blend: blend }),
    onSuccess: (res: any, { id }) => {
      qc.invalidateQueries({ queryKey: ['eval-assessments'] });
      qc.invalidateQueries({ queryKey: ['eval-assessment-detail', id] });
      const short = res?.shortfall && Object.values(res.shortfall).some((n: any) => Number(n) > 0);
      if (short) {
        toast.warning(res?.message || 'Mix updated, but the bank is short at some difficulty, so the rest came from the other levels.', {
          duration: 10000,
        });
      } else {
        toast.success('Difficulty mix updated');
      }
    },
    onError: (err: any) => {
      if (err?.status === 404 || err?.status === 405) {
        toast.error('Changing the mix of a saved assessment is not available on the server yet.', { duration: 10000 });
        return;
      }
      toast.error(err?.message || 'Could not update the difficulty mix');
    },
  });
}
