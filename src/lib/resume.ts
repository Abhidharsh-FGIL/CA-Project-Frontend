/**
 * Whether a test card is an open attempt the person can go back to.
 *
 * The server says so with `can_resume: true`. For such a card the portal shows "Resume" and calls
 * `POST …/start` straight away: start hands back the same attempt with its saved answers, and the plan's
 * test count (`mock_left` / `practice_left`) and the paper's attempt cap are not checked and the limit popup
 * is not shown. The plan limit applies only when `can_resume` is false.
 *
 * A server that does not send `can_resume` yet still marks an open attempt with `in_progress_attempt_id`, which
 * means the same thing.
 */
export function canResume(x: { can_resume?: boolean | null; in_progress_attempt_id?: string | null } | null | undefined): boolean {
  if (!x) return false;
  if (x.can_resume === true) return true;
  if (x.can_resume === false) return false;
  return !!x.in_progress_attempt_id;
}
