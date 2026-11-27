/**
 * All numeric thresholds and constants for Ice Core (Day 7.5).
 */
export const ICE_CONFIG = {
  /** Number of pre-challenge days used to compute personal baseline. */
  BASELINE_DAYS: 14,
  /** Minimum logged baseline days required before falling back to provisional cohort baseline. */
  BASELINE_MIN_DAYS: 7,
  /** Floor on personal baseline (steps) to prevent sandbagging. */
  BASELINE_CLAMP_MIN: 3_000,
  /** Ceiling on personal baseline (steps) so marathoners stay competitive. */
  BASELINE_CLAMP_MAX: 14_000,
  /** Multiplier applied to cohort median when a participant has fewer than BASELINE_MIN_DAYS. */
  PROVISIONAL_COHORT_FACTOR: 0.8,
  /** Fallback cohort median if no participant has a full baseline yet. */
  DEFAULT_COHORT_MEDIAN: 7_500,

  /** Daily points awarded for hitting exactly 1.0x baseline. */
  POINTS_AT_BASELINE: 10,
  /** Maximum ratio (value / baseline) counted for daily points (cap = 20 pts). */
  MAX_POINTS_RATIO: 2,

  /** Plausibility ceiling: steps per active minute. Above this scores 0 until cleared. */
  MAX_STEPS_PER_ACTIVE_MIN: 200,
  /** Plausibility ceiling: total daily steps. Above this scores 0 until cleared. */
  MAX_DAILY_STEPS: 60_000,

  /** Robust spike detector multiplier: value > median + SPIKE_MAD_MULTIPLIER * MAD. */
  SPIKE_MAD_MULTIPLIER: 5,
  /** Cap applied to unruled spike days (1.5x baseline = 15 pts). */
  SPIKE_CAP_RATIO: 1.5,

  /** Minimum logged challenge days before a team member is flagged as low-activity. */
  MIN_TEAM_MEMBER_LOGS: 3,

  /** New logs may only be submitted for today or yesterday (1 day back). */
  LOG_BACKDATE_DAYS: 1,
  /** Existing logs lock for editing after this many hours past the logged day's start. */
  EDIT_LOCK_HOURS: 48,
} as const;
