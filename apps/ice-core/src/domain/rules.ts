import type { Challenge, DayLog, Participant, Ruling } from '../model';
import { ICE_CONFIG } from './config';

export type IceStratumKind = 'air-gap' | 'cloudy' | 'clear' | 'blue-white' | 'dust';
export type FlagKind = 'none' | 'spike' | 'implausible';

export interface BaselineResult {
  baseline: number;
  rawMedian: number | null;
  loggedBaselineDays: number;
  provisional: boolean;
  clamped: 'floor' | 'ceiling' | 'none';
}

export interface PlausibilityResult {
  flag: FlagKind;
  reason: string | null;
  stepsPerMinute: number | null;
  spikeThreshold: number | null;
  personMedian: number | null;
  personMad: number | null;
}

export interface EvaluatedDay {
  dayKey: string;
  dayIndex: number; // 1-based challenge day
  log: DayLog | null;
  ruling: Ruling | null;
  rawPoints: number;
  points: number;
  ratio: number;
  plausibility: PlausibilityResult;
  awaitingRuling: boolean;
  stratum: IceStratumKind;
}

export interface ParticipantCore {
  participant: Participant;
  baseline: BaselineResult;
  baselineLogs: DayLog[];
  days: EvaluatedDay[];
  totalPoints: number;
  dailyAverage: number;
  averageRatio: number;
  loggedChallengeDays: number;
  currentStreak: number;
  longestStreak: number;
  flaggedCount: number;
  pendingFlagCount: number;
  lowActivity: boolean;
  isMarathoner: boolean;
}

export interface TeamStanding {
  team: string;
  memberCount: number;
  score: number; // mean of member daily averages
  totalPoints: number;
  averageRatio: number;
  lowActivityCount: number;
  pendingFlags: number;
  members: ParticipantCore[];
  rank: number;
}

export interface FlaggedEntry {
  participant: Participant;
  log: DayLog;
  dayIndex: number;
  baseline: number;
  plausibility: PlausibilityResult;
  ruling: Ruling | null;
  pointsIfCleared: number;
  currentPoints: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mad(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const med = median(values);
  const deviations = values.map((v) => Math.abs(v - med));
  return median(deviations);
}

/** Extract YYYY-MM-DD in UTC from an ISO timestamp or date string. */
export function toDayKey(iso: string): string {
  return iso.slice(0, 10);
}

/** Parse a YYYY-MM-DD key to UTC midnight epoch ms. */
export function dayKeyToUtcMs(dayKey: string): number {
  return Date.parse(`${dayKey.slice(0, 10)}T00:00:00.000Z`);
}

/** Add `deltaDays` to a YYYY-MM-DD day key and return a YYYY-MM-DD day key. */
export function addDayKey(dayKey: string, deltaDays: number): string {
  const ms = dayKeyToUtcMs(dayKey) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whole UTC calendar days from `fromKey` to `toKey` (can be negative). */
export function diffDayKeys(fromKey: string, toKey: string): number {
  return Math.round((dayKeyToUtcMs(toKey) - dayKeyToUtcMs(fromKey)) / 86_400_000);
}

/**
 * Rule 1: Personal baseline.
 * Median of the participant's logged values in the `baselineDays` before `startsOn`,
 * clamped to [BASELINE_CLAMP_MIN, BASELINE_CLAMP_MAX].
 * With fewer than BASELINE_MIN_DAYS (7) logged days, returns provisional = 0.8 * cohortMedian.
 */
export function computePersonalBaseline(
  baselineValues: readonly number[],
  cohortMedian: number,
  config = ICE_CONFIG,
): BaselineResult {
  if (baselineValues.length < config.BASELINE_MIN_DAYS) {
    const rawProvisional = Math.round(config.PROVISIONAL_COHORT_FACTOR * cohortMedian);
    const clampedVal = clamp(rawProvisional, config.BASELINE_CLAMP_MIN, config.BASELINE_CLAMP_MAX);
    return {
      baseline: clampedVal,
      rawMedian: baselineValues.length > 0 ? Math.round(median(baselineValues)) : null,
      loggedBaselineDays: baselineValues.length,
      provisional: true,
      clamped:
        rawProvisional < config.BASELINE_CLAMP_MIN
          ? 'floor'
          : rawProvisional > config.BASELINE_CLAMP_MAX
            ? 'ceiling'
            : 'none',
    };
  }

  const raw = Math.round(median(baselineValues));
  const clampedVal = clamp(raw, config.BASELINE_CLAMP_MIN, config.BASELINE_CLAMP_MAX);
  return {
    baseline: clampedVal,
    rawMedian: raw,
    loggedBaselineDays: baselineValues.length,
    provisional: false,
    clamped:
      raw < config.BASELINE_CLAMP_MIN
        ? 'floor'
        : raw > config.BASELINE_CLAMP_MAX
          ? 'ceiling'
          : 'none',
  };
}

/**
 * Compute baselines for an entire cohort in two passes:
 * Pass 1 computes medians for participants with >= 7 baseline days to establish the cohort median.
 * Pass 2 computes provisional baselines (0.8 * cohortMedian) for participants with < 7 baseline days.
 */
export function computeCohortBaselines(
  participants: readonly Participant[],
  logsBySub: ReadonlyMap<string, readonly DayLog[]>,
  challenge: Pick<Challenge, 'startsOn' | 'baselineDays'>,
  config = ICE_CONFIG,
): { baselines: Map<string, BaselineResult>; cohortMedian: number } {
  const startKey = toDayKey(challenge.startsOn);
  const windowStartKey = addDayKey(startKey, -challenge.baselineDays);

  const baselineValuesBySub = new Map<string, number[]>();
  const qualifiedMedians: number[] = [];

  for (const p of participants) {
    const logs = logsBySub.get(p.personSub) ?? [];
    const vals = logs
      .filter((l) => {
        const dk = toDayKey(l.day);
        return dk >= windowStartKey && dk < startKey;
      })
      .map((l) => l.value);
    baselineValuesBySub.set(p.personSub, vals);
    if (vals.length >= config.BASELINE_MIN_DAYS) {
      qualifiedMedians.push(clamp(Math.round(median(vals)), config.BASELINE_CLAMP_MIN, config.BASELINE_CLAMP_MAX));
    }
  }

  const cohortMedian =
    qualifiedMedians.length > 0 ? Math.round(median(qualifiedMedians)) : config.DEFAULT_COHORT_MEDIAN;

  const baselines = new Map<string, BaselineResult>();
  for (const p of participants) {
    const vals = baselineValuesBySub.get(p.personSub) ?? [];
    baselines.set(p.personSub, computePersonalBaseline(vals, cohortMedian, config));
  }

  return { baselines, cohortMedian };
}

/**
 * Rule 2: Daily points = 10 * clamp(value / baseline, 0, 2).
 * Doing your normal earns 10; doubling it (or more) earns the cap of 20.
 */
export function computeDailyPoints(value: number, baseline: number, config = ICE_CONFIG): number {
  if (baseline <= 0 || value <= 0) return 0;
  const ratio = clamp(value / baseline, 0, config.MAX_POINTS_RATIO);
  return Math.round(config.POINTS_AT_BASELINE * ratio * 100) / 100;
}

/**
 * Rule 3: Plausibility & robust spike test.
 * - Implausible: > 60,000 steps OR (> 200 steps per active minute when activeMinutes > 0).
 *   Scores 0 until cleared by a referee.
 * - Robust spike: value > median + 5 * MAD of the person's own logged days.
 *   Caps the day at 1.5 * baseline until cleared by a referee.
 */
export function evaluatePlausibility(
  log: Pick<DayLog, 'value' | 'activeMinutes'>,
  personValues: readonly number[],
  config = ICE_CONFIG,
): PlausibilityResult {
  const stepsPerMinute =
    log.activeMinutes != null && log.activeMinutes > 0
      ? Math.round((log.value / log.activeMinutes) * 10) / 10
      : null;

  const personMed = personValues.length > 0 ? Math.round(median(personValues)) : null;
  const personMadVal = personValues.length > 0 ? Math.round(mad(personValues)) : null;
  const spikeThreshold =
    personMed != null && personMadVal != null
      ? Math.round(personMed + config.SPIKE_MAD_MULTIPLIER * personMadVal)
      : null;

  if (log.value > config.MAX_DAILY_STEPS) {
    return {
      flag: 'implausible',
      reason: `${log.value.toLocaleString()} steps exceeds the ${config.MAX_DAILY_STEPS.toLocaleString()}-step daily ceiling`,
      stepsPerMinute,
      spikeThreshold,
      personMedian: personMed,
      personMad: personMadVal,
    };
  }

  if (stepsPerMinute != null && stepsPerMinute > config.MAX_STEPS_PER_ACTIVE_MIN) {
    return {
      flag: 'implausible',
      reason: `${stepsPerMinute.toFixed(0)} steps/min exceeds ${config.MAX_STEPS_PER_ACTIVE_MIN} steps/min (${log.value.toLocaleString()} steps in ${log.activeMinutes} min)`,
      stepsPerMinute,
      spikeThreshold,
      personMedian: personMed,
      personMad: personMadVal,
    };
  }

  // Robust spike test requires enough history (>= 5 logs) so a first day isn't self-flagged.
  if (
    personValues.length >= 5 &&
    personMed != null &&
    personMadVal != null &&
    spikeThreshold != null &&
    ((personMadVal > 0 && log.value > spikeThreshold) || (personMadVal === 0 && log.value > personMed * 1.5))
  ) {
    return {
      flag: 'spike',
      reason: `${log.value.toLocaleString()} steps exceeds personal median + 5×MAD (${spikeThreshold.toLocaleString()})`,
      stepsPerMinute,
      spikeThreshold,
      personMedian: personMed,
      personMad: personMadVal,
    };
  }

  return {
    flag: 'none',
    reason: null,
    stepsPerMinute,
    spikeThreshold,
    personMedian: personMed,
    personMad: personMadVal,
  };
}

/**
 * Resolve final awarded points for a day given plausibility and optional latest ruling.
 */
export function resolveAwardedPoints(
  value: number,
  baseline: number,
  plausibility: PlausibilityResult,
  ruling: Pick<Ruling, 'outcome'> | null,
  config = ICE_CONFIG,
): number {
  const raw = computeDailyPoints(value, baseline, config);
  if (ruling?.outcome === 'rejected') return 0;
  if (ruling?.outcome === 'cleared') return raw;

  if (plausibility.flag === 'implausible') return 0;
  if (plausibility.flag === 'spike') {
    const cappedVal = Math.min(value, config.SPIKE_CAP_RATIO * baseline);
    return computeDailyPoints(cappedVal, baseline, config);
  }
  return raw;
}

/**
 * Map an evaluated day into its physical ice-core stratum material.
 */
export function classifyIceStratum(
  hasLog: boolean,
  ratio: number,
  flag: FlagKind,
  ruling: Pick<Ruling, 'outcome'> | null,
): IceStratumKind {
  if (!hasLog) return 'air-gap';
  if (ruling?.outcome === 'rejected') return 'dust';
  if (flag !== 'none' && ruling?.outcome !== 'cleared') return 'dust';
  if (ratio > 1.08) return 'blue-white';
  if (ratio < 0.88) return 'cloudy';
  return 'clear';
}

/**
 * Rule 4: Team score = mean over members of (their daily points summed / daysElapsed).
 * Missing days count 0; size cannot help or hurt.
 */
export function computeTeamScore(
  memberTotalPoints: readonly number[],
  daysElapsed: number,
): number {
  if (memberTotalPoints.length === 0 || daysElapsed <= 0) return 0;
  const sumRates = memberTotalPoints.reduce((acc, pts) => acc + pts / daysElapsed, 0);
  return Math.round((sumRates / memberTotalPoints.length) * 100) / 100;
}

/**
 * Rule 5a: New day logs are allowed for yesterday or today only.
 */
export function canLogDay(dayIso: string, nowIso: string, config = ICE_CONFIG): { ok: boolean; reason?: string } {
  const dayKey = toDayKey(dayIso);
  const todayKey = toDayKey(nowIso);
  const delta = diffDayKeys(dayKey, todayKey);
  if (delta < 0) {
    return { ok: false, reason: 'Cannot log a future day.' };
  }
  if (delta > config.LOG_BACKDATE_DAYS) {
    return { ok: false, reason: 'Days can only be logged for yesterday or today.' };
  }
  return { ok: true };
}

/**
 * Rule 5b: Edits to an existing day log stay possible for 48 hours, then lock.
 */
export function canEditDayLog(dayIso: string, nowIso: string, config = ICE_CONFIG): { ok: boolean; hoursLeft: number; reason?: string } {
  const dayEndMs = dayKeyToUtcMs(toDayKey(dayIso)) + 86_400_000;
  const nowMs = Date.parse(nowIso);
  const elapsedHours = (nowMs - dayEndMs) / 3_600_000;
  const hoursLeft = Math.max(0, Math.round((config.EDIT_LOCK_HOURS - elapsedHours) * 10) / 10);
  if (elapsedHours > config.EDIT_LOCK_HOURS) {
    return {
      ok: false,
      hoursLeft: 0,
      reason: `Locked after the ${config.EDIT_LOCK_HOURS}-hour edit window.`,
    };
  }
  return { ok: true, hoursLeft };
}

/**
 * Number of elapsed challenge days (1-based inclusive) up to `nowIso`, clamped to [1, totalChallengeDays].
 */
export function computeDaysElapsed(challenge: Pick<Challenge, 'startsOn' | 'endsOn'>, nowIso: string): number {
  const startKey = toDayKey(challenge.startsOn);
  const endKey = toDayKey(challenge.endsOn);
  const todayKey = toDayKey(nowIso);
  const totalDays = Math.max(1, diffDayKeys(startKey, endKey) + 1);
  const elapsed = diffDayKeys(startKey, todayKey) + 1;
  return clamp(elapsed, 1, totalDays);
}

export function computeTotalChallengeDays(challenge: Pick<Challenge, 'startsOn' | 'endsOn'>): number {
  return Math.max(1, diffDayKeys(toDayKey(challenge.startsOn), toDayKey(challenge.endsOn)) + 1);
}

/**
 * Evaluate the complete Ice Core state: baselines, day-by-day ice strata, streaks,
 * flagged queue, and size-independent team standings.
 */
export function evaluateChallenge(
  challenge: Challenge,
  participants: readonly Participant[],
  dayLogs: readonly DayLog[],
  rulings: readonly Ruling[],
  nowIso: string,
  config = ICE_CONFIG,
): {
  daysElapsed: number;
  totalDays: number;
  cohortMedian: number;
  cores: ParticipantCore[];
  teams: TeamStanding[];
  flaggedQueue: FlaggedEntry[];
} {
  const daysElapsed = computeDaysElapsed(challenge, nowIso);
  const totalDays = computeTotalChallengeDays(challenge);
  const startKey = toDayKey(challenge.startsOn);
  const windowStartKey = addDayKey(startKey, -challenge.baselineDays);

  // Latest ruling per dayLogId
  const rulingByLogId = new Map<string, Ruling>();
  for (const r of rulings) {
    const existing = rulingByLogId.get(r.dayLogId);
    if (!existing || r.at >= existing.at) {
      rulingByLogId.set(r.dayLogId, r);
    }
  }

  // Group logs by participantSub
  const logsBySub = new Map<string, DayLog[]>();
  for (const log of dayLogs) {
    const list = logsBySub.get(log.participantSub) ?? [];
    list.push(log);
    logsBySub.set(log.participantSub, list);
  }

  const { baselines, cohortMedian } = computeCohortBaselines(participants, logsBySub, challenge, config);

  const cores: ParticipantCore[] = [];
  const flaggedQueue: FlaggedEntry[] = [];

  for (const participant of participants) {
    const pLogs = logsBySub.get(participant.personSub) ?? [];
    const baseline = baselines.get(participant.personSub)!;

    const baselineLogs = pLogs
      .filter((l) => {
        const dk = toDayKey(l.day);
        return dk >= windowStartKey && dk < startKey;
      })
      .sort((a, b) => a.day.localeCompare(b.day));

    const challengeLogsByKey = new Map<string, DayLog>();
    for (const l of pLogs) {
      const dk = toDayKey(l.day);
      if (dk >= startKey) {
        challengeLogsByKey.set(dk, l);
      }
    }

    const allPersonValues = pLogs.map((l) => l.value);

    const days: EvaluatedDay[] = [];
    let totalPoints = 0;
    let ratioSum = 0;
    let loggedChallengeDays = 0;
    let currentStreak = 0;
    let longestStreak = 0;
    let runningStreak = 0;
    let flaggedCount = 0;
    let pendingFlagCount = 0;

    for (let i = 0; i < daysElapsed; i++) {
      const dayKey = addDayKey(startKey, i);
      const log = challengeLogsByKey.get(dayKey) ?? null;

      if (!log) {
        runningStreak = 0;
        days.push({
          dayKey,
          dayIndex: i + 1,
          log: null,
          ruling: null,
          rawPoints: 0,
          points: 0,
          ratio: 0,
          plausibility: {
            flag: 'none',
            reason: null,
            stepsPerMinute: null,
            spikeThreshold: null,
            personMedian: null,
            personMad: null,
          },
          awaitingRuling: false,
          stratum: 'air-gap',
        });
        continue;
      }

      loggedChallengeDays++;
      runningStreak++;
      if (runningStreak > longestStreak) longestStreak = runningStreak;

      const ruling = rulingByLogId.get(log.id) ?? null;
      const plausibility = evaluatePlausibility(log, allPersonValues, config);
      const rawPoints = computeDailyPoints(log.value, baseline.baseline, config);
      const points = resolveAwardedPoints(log.value, baseline.baseline, plausibility, ruling, config);
      const ratio = baseline.baseline > 0 ? Math.round((log.value / baseline.baseline) * 100) / 100 : 0;
      const awaitingRuling = plausibility.flag !== 'none' && ruling == null;

      if (plausibility.flag !== 'none') {
        flaggedCount++;
        if (awaitingRuling) pendingFlagCount++;
        flaggedQueue.push({
          participant,
          log,
          dayIndex: i + 1,
          baseline: baseline.baseline,
          plausibility,
          ruling,
          pointsIfCleared: rawPoints,
          currentPoints: points,
        });
      }

      totalPoints += points;
      ratioSum += ratio;

      days.push({
        dayKey,
        dayIndex: i + 1,
        log,
        ruling,
        rawPoints,
        points,
        ratio,
        plausibility,
        awaitingRuling,
        stratum: classifyIceStratum(true, ratio, plausibility.flag, ruling),
      });
    }

    // Current streak counts backwards from the latest elapsed day (or yesterday if today not logged yet)
    currentStreak = 0;
    let idx = days.length - 1;
    if (idx >= 0 && !days[idx].log) {
      idx--;
    }
    while (idx >= 0 && days[idx].log) {
      currentStreak++;
      idx--;
    }

    totalPoints = Math.round(totalPoints * 100) / 100;
    const dailyAverage = Math.round((totalPoints / daysElapsed) * 100) / 100;
    const averageRatio =
      loggedChallengeDays > 0 ? Math.round((ratioSum / loggedChallengeDays) * 100) / 100 : 0;

    cores.push({
      participant,
      baseline,
      baselineLogs,
      days,
      totalPoints,
      dailyAverage,
      averageRatio,
      loggedChallengeDays,
      currentStreak,
      longestStreak,
      flaggedCount,
      pendingFlagCount,
      lowActivity: loggedChallengeDays < config.MIN_TEAM_MEMBER_LOGS,
      isMarathoner: baseline.clamped === 'ceiling',
    });
  }

  // Group into teams and compute Rule 4 team score
  const teamMap = new Map<string, ParticipantCore[]>();
  for (const core of cores) {
    const list = teamMap.get(core.participant.team) ?? [];
    list.push(core);
    teamMap.set(core.participant.team, list);
  }

  const teams: TeamStanding[] = [...teamMap.entries()].map(([team, members]) => {
    members.sort((a, b) => b.totalPoints - a.totalPoints || a.participant.personName.localeCompare(b.participant.personName));
    const score = computeTeamScore(
      members.map((m) => m.totalPoints),
      daysElapsed,
    );
    const totalPoints = Math.round(members.reduce((s, m) => s + m.totalPoints, 0) * 100) / 100;
    const averageRatio =
      members.length > 0
        ? Math.round((members.reduce((s, m) => s + m.averageRatio, 0) / members.length) * 100) / 100
        : 0;
    const lowActivityCount = members.filter((m) => m.lowActivity).length;
    const pendingFlags = members.reduce((s, m) => s + m.pendingFlagCount, 0);

    return {
      team,
      memberCount: members.length,
      score,
      totalPoints,
      averageRatio,
      lowActivityCount,
      pendingFlags,
      members,
      rank: 0,
    };
  });

  teams.sort((a, b) => b.score - a.score || a.team.localeCompare(b.team));
  teams.forEach((t, i) => {
    t.rank = i + 1;
  });

  // Sort flaggedQueue: pending implausible first, then pending spikes, then ruled
  flaggedQueue.sort((a, b) => {
    const aPend = a.ruling == null ? 0 : 1;
    const bPend = b.ruling == null ? 0 : 1;
    if (aPend !== bPend) return aPend - bPend;
    const aImp = a.plausibility.flag === 'implausible' ? 0 : 1;
    const bImp = b.plausibility.flag === 'implausible' ? 0 : 1;
    if (aImp !== bImp) return aImp - bImp;
    return b.log.day.localeCompare(a.log.day);
  });

  return {
    daysElapsed,
    totalDays,
    cohortMedian,
    cores,
    teams,
    flaggedQueue,
  };
}
