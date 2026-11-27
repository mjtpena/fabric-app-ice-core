/**
 * App data types and runtime entity definitions. Kept in step with rayfin/data/*.ts.
 */
import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type ChallengeKind = 'steps' | 'active-minutes';
export type LogSource = 'device' | 'manual';
export type RulingOutcome = 'cleared' | 'rejected';

export const limits = {
  challengeName: { min: 3, max: 60 },
  personName: { min: 1, max: 100 },
  teamName: { min: 1, max: 40 },
  rulingNote: { max: 200 },
} as const;

export interface Challenge {
  id: string;
  name: string;
  kind: ChallengeKind;
  startsOn: string;
  endsOn: string;
  baselineDays: number;
  organiserSub: string;
}

export interface Participant {
  id: string;
  challengeId: string;
  personSub: string;
  personName: string;
  team: string;
}

export interface DayLog {
  id: string;
  challengeId: string;
  participantSub: string;
  day: string;
  value: number;
  activeMinutes: number | null;
  source: LogSource;
}

export interface Ruling {
  id: string;
  dayLogId: string;
  challengeId: string;
  organiserSub: string;
  outcome: RulingOutcome;
  note: string | null;
  at: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Challenge: Challenge;
  Participant: Participant;
  DayLog: DayLog;
  Ruling: Ruling;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Challenge: {
    name: 'Challenge',
    fields: {
      id: 'uuid',
      name: 'text',
      kind: 'set',
      startsOn: 'date',
      endsOn: 'date',
      baselineDays: 'int',
      organiserSub: 'text',
    },
  },
  Participant: {
    name: 'Participant',
    fields: {
      id: 'uuid',
      challengeId: 'uuid',
      personSub: 'text',
      personName: 'text',
      team: 'text',
    },
  },
  DayLog: {
    name: 'DayLog',
    fields: {
      id: 'uuid',
      challengeId: 'uuid',
      participantSub: 'text',
      day: 'date',
      value: 'decimal',
      activeMinutes: 'int',
      source: 'set',
    },
  },
  Ruling: {
    name: 'Ruling',
    fields: {
      id: 'uuid',
      dayLogId: 'uuid',
      challengeId: 'uuid',
      organiserSub: 'text',
      outcome: 'set',
      note: 'text',
      at: 'date',
    },
  },
};
