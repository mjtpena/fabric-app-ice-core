import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { Schema } from './model';
import { addDayKey, toDayKey } from './domain/rules';

/** Simple deterministic Mulberry32 PRNG keyed on an integer seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RosterMember {
  sub: string;
  name: string;
  team: string;
  normalSteps: number;
  baselineDaysLogged: number;
  effortBias: number; // average ratio to baseline during challenge
  missedDays: number[]; // 1-based challenge days with no log
  spikeDay?: { dayIndex: number; steps: number; activeMinutes: number };
  implausibleDay?: { dayIndex: number; steps: number; activeMinutes: number };
  logToday?: boolean;
}

const ROSTER: RosterMember[] = [
  // Shelf A — Borealis Lab (3 members)
  { sub: 'demo-referee', name: 'Dr. Hannah Lindqvist', team: 'Borealis Lab', normalSteps: 8400, baselineDaysLogged: 13, effortBias: 1.14, missedDays: [7], logToday: true },
  { sub: 'u-borealis-2', name: 'Owen Gallagher', team: 'Borealis Lab', normalSteps: 7200, baselineDaysLogged: 12, effortBias: 1.08, missedDays: [], logToday: true },
  { sub: 'u-borealis-3', name: 'Priya Nair', team: 'Borealis Lab', normalSteps: 6400, baselineDaysLogged: 14, effortBias: 1.22, missedDays: [4], logToday: true },

  // Shelf B — Glacier Ridge (4 members)
  { sub: 'demo-participant', name: 'Samir Patel', team: 'Glacier Ridge', normalSteps: 7800, baselineDaysLogged: 12, effortBias: 1.12, missedDays: [6], logToday: false },
  { sub: 'demo-returning', name: 'Maya Chen', team: 'Glacier Ridge', normalSteps: 5400, baselineDaysLogged: 4, effortBias: 1.18, missedDays: [3], logToday: true },
  { sub: 'u-glacier-3', name: 'Tomasz Kowalski', team: 'Glacier Ridge', normalSteps: 9200, baselineDaysLogged: 11, effortBias: 1.05, missedDays: [8], logToday: true },
  { sub: 'u-glacier-4', name: 'Claire Beaumont', team: 'Glacier Ridge', normalSteps: 5800, baselineDaysLogged: 13, effortBias: 1.26, missedDays: [], logToday: true },

  // Shelf C — Drift Station (5 members)
  { sub: 'u-drift-1', name: 'Callum Ross', team: 'Drift Station', normalSteps: 16800, baselineDaysLogged: 14, effortBias: 1.14, missedDays: [], logToday: true }, // Marathoner (clamped to 14,000)
  { sub: 'u-drift-2', name: 'Nadia Okafor', team: 'Drift Station', normalSteps: 8100, baselineDaysLogged: 12, effortBias: 1.04, missedDays: [5], spikeDay: { dayIndex: 9, steps: 21500, activeMinutes: 145 }, logToday: true },
  { sub: 'u-drift-3', name: 'Benji Sato', team: 'Drift Station', normalSteps: 6900, baselineDaysLogged: 11, effortBias: 1.08, missedDays: [2], logToday: true },
  { sub: 'u-drift-4', name: 'Elena Morales', team: 'Drift Station', normalSteps: 9600, baselineDaysLogged: 13, effortBias: 0.96, missedDays: [7, 10], logToday: true },
  { sub: 'u-drift-5', name: 'Darius Mensah', team: 'Drift Station', normalSteps: 7500, baselineDaysLogged: 10, effortBias: 1.12, missedDays: [], logToday: true },

  // Shelf D — Firn Watch (6 members)
  { sub: 'u-firn-1', name: 'Gavin Mercer', team: 'Firn Watch', normalSteps: 7600, baselineDaysLogged: 12, effortBias: 1.02, missedDays: [4], implausibleDay: { dayIndex: 10, steps: 71400, activeMinutes: 180 }, logToday: true }, // Watch in tumble dryer
  { sub: 'u-firn-2', name: 'Freya Holm', team: 'Firn Watch', normalSteps: 8800, baselineDaysLogged: 13, effortBias: 1.05, missedDays: [6], spikeDay: { dayIndex: 8, steps: 23200, activeMinutes: 155 }, logToday: true },
  { sub: 'u-firn-3', name: 'Hector Alvarez', team: 'Firn Watch', normalSteps: 6200, baselineDaysLogged: 11, effortBias: 1.19, missedDays: [], logToday: true },
  { sub: 'u-firn-4', name: 'Sora Takahashi', team: 'Firn Watch', normalSteps: 10400, baselineDaysLogged: 12, effortBias: 1.09, missedDays: [9], logToday: true },
  { sub: 'u-firn-5', name: 'Rachelle Dubois', team: 'Firn Watch', normalSteps: 7100, baselineDaysLogged: 10, effortBias: 0.94, missedDays: [3, 8], logToday: true },
  { sub: 'u-firn-6', name: 'Liam Brooks', team: 'Firn Watch', normalSteps: 6800, baselineDaysLogged: 9, effortBias: 0.92, missedDays: [1, 2, 3, 4, 5, 6, 7, 8, 9, 12], logToday: false }, // Only 2 challenge days logged -> lowActivity flag
];

/**
 * Deterministic seed for Ice Core: Day 12 of 21, 14-day baseline window,
 * 18 participants in 4 teams (sizes 3–6), 1 marathoner, 1 returning-from-injury,
 * 2 spike days, 1 implausible day.
 */
export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rand = mulberry32(20260705);
  const todayKey = toDayKey(ctx.now instanceof Date ? ctx.now.toISOString() : String(ctx.now));
  const startsOnKey = addDayKey(todayKey, -11); // Day 12 of 21
  const endsOnKey = addDayKey(startsOnKey, 20); // 21 days inclusive

  const challenge = await store.repo('Challenge').create({
    name: 'Midwinter Ice Core — 21-Day Step Expedition',
    kind: 'steps',
    startsOn: `${startsOnKey}T00:00:00.000Z`,
    endsOn: `${endsOnKey}T23:59:59.000Z`,
    baselineDays: 14,
    organiserSub: 'demo-referee',
  });

  const participantRepo = store.repo('Participant');
  const dayLogRepo = store.repo('DayLog');

  for (const m of ROSTER) {
    await participantRepo.create({
      challengeId: challenge.id,
      personSub: m.sub,
      personName: m.name,
      team: m.team,
    });

    // 1. Pre-challenge baseline window (14 days before startsOn)
    for (let d = 14; d >= 1; d--) {
      if (14 - d >= m.baselineDaysLogged) continue;
      const dayKey = addDayKey(startsOnKey, -d);
      // Realistic day-to-day variance (±15%) so MAD reflects natural walking spread
      const jitter = 0.85 + rand() * 0.30;
      const value = Math.round((m.normalSteps * jitter) / 50) * 50;
      const activeMinutes = Math.max(20, Math.round(value / (95 + rand() * 25)));
      await dayLogRepo.create({
        challengeId: challenge.id,
        participantSub: m.sub,
        day: `${dayKey}T12:00:00.000Z`,
        value,
        activeMinutes,
        source: rand() > 0.15 ? 'device' : 'manual',
      });
    }

    // 2. Challenge days 1..12
    for (let dayIndex = 1; dayIndex <= 12; dayIndex++) {
      if (dayIndex === 12 && m.logToday === false) continue;
      if (m.missedDays.includes(dayIndex)) continue;

      const dayKey = addDayKey(startsOnKey, dayIndex - 1);

      if (m.implausibleDay && m.implausibleDay.dayIndex === dayIndex) {
        await dayLogRepo.create({
          challengeId: challenge.id,
          participantSub: m.sub,
          day: `${dayKey}T12:00:00.000Z`,
          value: m.implausibleDay.steps,
          activeMinutes: m.implausibleDay.activeMinutes,
          source: 'device',
        });
        continue;
      }

      if (m.spikeDay && m.spikeDay.dayIndex === dayIndex) {
        await dayLogRepo.create({
          challengeId: challenge.id,
          participantSub: m.sub,
          day: `${dayKey}T12:00:00.000Z`,
          value: m.spikeDay.steps,
          activeMinutes: m.spikeDay.activeMinutes,
          source: 'manual',
        });
        continue;
      }

      // Normal challenge day with realistic variation around effortBias (within 5×MAD)
      const wave = Math.sin(dayIndex * 0.8 + m.normalSteps * 0.001) * 0.08;
      const jitter = 0.90 + rand() * 0.20;
      const ratio = Math.max(0.65, Math.min(1.42, m.effortBias * jitter + wave));
      const baseRef = Math.min(14000, Math.max(3000, m.normalSteps));
      const value = Math.round((baseRef * ratio) / 50) * 50;
      const activeMinutes = Math.max(18, Math.round(value / (92 + rand() * 28)));

      await dayLogRepo.create({
        challengeId: challenge.id,
        participantSub: m.sub,
        day: `${dayKey}T12:00:00.000Z`,
        value,
        activeMinutes,
        source: rand() > 0.2 ? 'device' : 'manual',
      });
    }
  }
}
