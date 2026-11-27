import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { Challenge, DayLog, LogSource, Participant, Ruling, RulingOutcome, Schema } from '../model';
import { limits } from '../model';
import {
  canEditDayLog,
  canLogDay,
  evaluateChallenge,
  toDayKey,
  type FlaggedEntry,
  type ParticipantCore,
  type TeamStanding,
} from './rules';

export interface IceCoreSnapshot {
  challenge: Challenge;
  participants: Participant[];
  dayLogs: DayLog[];
  rulings: Ruling[];
  daysElapsed: number;
  totalDays: number;
  cohortMedian: number;
  cores: ParticipantCore[];
  teams: TeamStanding[];
  flaggedQueue: FlaggedEntry[];
  nowIso: string;
}

export async function loadIceCoreSnapshot(
  store: DataStore<Schema>,
  nowIso: string = new Date().toISOString(),
): Promise<IceCoreSnapshot | null> {
  const [challenges, participants, dayLogs, rulings] = await Promise.all([
    store.repo('Challenge').list(),
    store.repo('Participant').list(),
    store.repo('DayLog').list(),
    store.repo('Ruling').list(),
  ]);

  const challenge = challenges[0];
  if (!challenge) return null;

  const evaluated = evaluateChallenge(challenge, participants, dayLogs, rulings, nowIso);

  return {
    challenge,
    participants,
    dayLogs,
    rulings,
    ...evaluated,
    nowIso,
  };
}

export interface SubmitDayLogInput {
  challengeId: string;
  dayKey: string; // YYYY-MM-DD
  value: number;
  activeMinutes: number | null;
  source: LogSource;
}

/**
 * Create or update a participant's DayLog for yesterday or today (Rule 5).
 * Enforces owner check and 48-hour edit lock.
 */
export async function submitDayLog(
  store: DataStore<Schema>,
  me: Person,
  input: SubmitDayLogInput,
  nowIso: string = new Date().toISOString(),
): Promise<DayLog> {
  if (!Number.isFinite(input.value) || input.value < 0) {
    throw new RuleError('Steps must be a non-negative number.');
  }
  if (input.activeMinutes != null && (!Number.isInteger(input.activeMinutes) || input.activeMinutes < 0 || input.activeMinutes > 1440)) {
    throw new RuleError('Active minutes must be a whole number between 0 and 1440.');
  }

  const dayIso = `${input.dayKey.slice(0, 10)}T12:00:00.000Z`;
  const existingLogs = await store.repo('DayLog').list();
  const existing = existingLogs.find(
    (l) =>
      l.challengeId === input.challengeId &&
      l.participantSub === me.sub &&
      toDayKey(l.day) === toDayKey(dayIso),
  );

  if (existing) {
    const editCheck = canEditDayLog(existing.day, nowIso);
    if (!editCheck.ok) {
      throw new RuleError(editCheck.reason ?? 'This day log is locked for editing.');
    }
    return store.repo('DayLog').update(existing.id, {
      value: Math.round(input.value),
      activeMinutes: input.activeMinutes,
      source: input.source,
    });
  }

  const logCheck = canLogDay(dayIso, nowIso);
  if (!logCheck.ok) {
    throw new RuleError(logCheck.reason ?? 'Days can only be logged for yesterday or today.');
  }

  return store.repo('DayLog').create({
    challengeId: input.challengeId,
    participantSub: me.sub,
    day: dayIso,
    value: Math.round(input.value),
    activeMinutes: input.activeMinutes,
    source: input.source,
  });
}

export interface SubmitRulingInput {
  challengeId: string;
  dayLogId: string;
  outcome: RulingOutcome;
  note: string;
}

/**
 * Record an immutable Referee ruling (cleared or rejected) on a flagged DayLog.
 */
export async function submitRuling(
  store: DataStore<Schema>,
  me: Person,
  input: SubmitRulingInput,
  nowIso: string = new Date().toISOString(),
): Promise<Ruling> {
  if (!me.isAdmin) {
    throw new PermissionError('Only the Referee can issue rulings on flagged days.');
  }
  const trimmedNote = input.note.trim();
  if (trimmedNote.length > limits.rulingNote.max) {
    throw new RuleError(`Ruling note must be at most ${limits.rulingNote.max} characters.`);
  }

  const dayLog = await store.repo('DayLog').get(input.dayLogId);
  if (!dayLog) {
    throw new RuleError('Flagged day log was not found.');
  }

  return store.repo('Ruling').create({
    dayLogId: input.dayLogId,
    challengeId: input.challengeId,
    organiserSub: me.sub,
    outcome: input.outcome,
    note: trimmedNote.length > 0 ? trimmedNote : null,
    at: nowIso,
  });
}
