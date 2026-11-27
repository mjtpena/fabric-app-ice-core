import { describe, expect, it } from 'vitest';

import type { Challenge, DayLog, Participant, Ruling } from '../model';
import { ICE_CONFIG } from './config';
import {
  canEditDayLog,
  canLogDay,
  computeDailyPoints,
  computePersonalBaseline,
  computeTeamScore,
  evaluateChallenge,
  evaluatePlausibility,
  resolveAwardedPoints,
} from './rules';

describe('Ice Core domain rules', () => {
  describe('Rule 1 — Baseline median, clamping & provisional fallback', () => {
    it('AC4: baseline is the median, so one extreme outlier baseline day does not move it', () => {
      const normalDays = [7000, 7200, 7400, 7600, 7800, 8000, 8200, 8400, 8600];
      const withOutlier = [...normalDays, 55000];
      const clean = computePersonalBaseline(normalDays, 8000);
      const outlier = computePersonalBaseline(withOutlier, 8000);

      expect(clean.provisional).toBe(false);
      expect(clean.baseline).toBe(7800);
      // Median shifts by at most half a step to 7900, completely unaffected by 55,000 magnitude
      expect(outlier.baseline).toBe(7900);
      expect(outlier.baseline).toBeLessThan(8200);
    });

    it('clamps very low baselines to floor 3000 and marathoner baselines to ceiling 14000', () => {
      const low = computePersonalBaseline([1200, 1400, 1500, 1800, 1900, 2000, 2100], 8000);
      expect(low.baseline).toBe(ICE_CONFIG.BASELINE_CLAMP_MIN);
      expect(low.clamped).toBe('floor');

      const marathoner = computePersonalBaseline(
        [15500, 16200, 16800, 17000, 17400, 18000, 19500],
        8000,
      );
      expect(marathoner.baseline).toBe(ICE_CONFIG.BASELINE_CLAMP_MAX);
      expect(marathoner.clamped).toBe('ceiling');
    });

    it('uses provisional baseline (0.8 × cohort median) when fewer than 7 baseline days exist', () => {
      const returning = computePersonalBaseline([4200, 4600, 5000, 5100], 8500);
      expect(returning.provisional).toBe(true);
      expect(returning.loggedBaselineDays).toBe(4);
      expect(returning.baseline).toBe(6800);
    });
  });

  describe('Rule 2 — Daily points', () => {
    it('AC1: at baseline scores 10 per day; at 3× baseline still scores 20 (cap)', () => {
      expect(computeDailyPoints(8000, 8000)).toBe(10);
      expect(computeDailyPoints(4000, 8000)).toBe(5);
      expect(computeDailyPoints(16000, 8000)).toBe(20);
      expect(computeDailyPoints(24000, 8000)).toBe(20); // 3x baseline
      expect(computeDailyPoints(0, 8000)).toBe(0);
    });
  });

  describe('Rule 3 — Plausibility & robust spike detection', () => {
    it('AC2: implausible day (>60,000 steps or >200 steps/min) scores 0 until cleared, then scores normally', () => {
      const history = [7800, 8000, 8200, 7900, 8100, 8300, 7700, 8000];
      const dryerLog = { value: 71400, activeMinutes: 180 };
      const check = evaluatePlausibility(dryerLog, [...history, dryerLog.value]);

      expect(check.flag).toBe('implausible');
      expect(resolveAwardedPoints(dryerLog.value, 8000, check, null)).toBe(0);
      expect(resolveAwardedPoints(dryerLog.value, 8000, check, { outcome: 'rejected' })).toBe(0);
      expect(resolveAwardedPoints(dryerLog.value, 8000, check, { outcome: 'cleared' })).toBe(20);
    });

    it('flags >200 steps per active minute even when total steps <= 60,000', () => {
      const check = evaluatePlausibility({ value: 12000, activeMinutes: 40 }, [8000, 8100, 7900, 8200, 8000]);
      expect(check.flag).toBe('implausible');
      expect(check.stepsPerMinute).toBe(300);
    });

    it('caps robust spike (value > median + 5×MAD) at 1.5× baseline (15 pts) until cleared', () => {
      const steady = [8000, 8100, 7900, 8200, 7800, 8050, 7950, 8100, 8000, 7900];
      const spikeVal = 15500; // median=8000, MAD=100 -> threshold=8500
      const check = evaluatePlausibility({ value: spikeVal, activeMinutes: 120 }, [...steady, spikeVal]);

      expect(check.flag).toBe('spike');
      // Unruled spike capped at 1.5x baseline -> 15 points instead of 19.38
      expect(resolveAwardedPoints(spikeVal, 8000, check, null)).toBe(15);
      // Cleared spike gets full points
      expect(resolveAwardedPoints(spikeVal, 8000, check, { outcome: 'cleared' })).toBe(19.38);
      // Rejected spike gets 0
      expect(resolveAwardedPoints(spikeVal, 8000, check, { outcome: 'rejected' })).toBe(0);
    });
  });

  describe('Rule 4 — Team score is size-independent', () => {
    it('AC3: two teams of different size with the same per-member effort tie', () => {
      const teamOfThree = computeTeamScore([120, 120, 120], 12);
      const teamOfSix = computeTeamScore([120, 120, 120, 120, 120, 120], 12);
      expect(teamOfThree).toBe(10);
      expect(teamOfSix).toBe(10);
      expect(teamOfThree).toBe(teamOfSix);
    });

    it('flags members with fewer than 3 logged challenge days', () => {
      const challenge: Challenge = {
        id: 'c1',
        name: 'Test',
        kind: 'steps',
        startsOn: '2026-11-15T00:00:00.000Z',
        endsOn: '2026-12-05T00:00:00.000Z',
        baselineDays: 14,
        organiserSub: 'ref',
      };
      const participants: Participant[] = [
        { id: 'p1', challengeId: 'c1', personSub: 'u1', personName: 'Alice', team: 'North' },
      ];
      const logs: DayLog[] = [
        { id: 'l1', challengeId: 'c1', participantSub: 'u1', day: '2026-11-15T12:00:00.000Z', value: 8000, activeMinutes: 60, source: 'device' },
        { id: 'l2', challengeId: 'c1', participantSub: 'u1', day: '2026-11-16T12:00:00.000Z', value: 8000, activeMinutes: 60, source: 'device' },
      ];
      const res = evaluateChallenge(challenge, participants, logs, [], '2026-11-26T12:00:00.000Z');
      expect(res.cores[0].lowActivity).toBe(true);
      expect(res.teams[0].lowActivityCount).toBe(1);
    });
  });

  describe('Rule 5 — Logging window & 48h edit lock', () => {
    const now = '2026-11-26T14:00:00.000Z';

    it('allows logging for today and yesterday only', () => {
      expect(canLogDay('2026-11-26T00:00:00.000Z', now).ok).toBe(true);
      expect(canLogDay('2026-11-25T00:00:00.000Z', now).ok).toBe(true);
      expect(canLogDay('2026-11-24T00:00:00.000Z', now).ok).toBe(false);
      expect(canLogDay('2026-11-27T00:00:00.000Z', now).ok).toBe(false);
    });

    it('locks edits after 48 hours past the end of the logged day', () => {
      // 2026-11-25 ends 2026-11-26T00:00Z -> 14h elapsed -> editable
      expect(canEditDayLog('2026-11-25T12:00:00.000Z', now).ok).toBe(true);
      // 2026-11-24 ends 2026-11-25T00:00Z -> 38h elapsed -> editable
      expect(canEditDayLog('2026-11-24T12:00:00.000Z', now).ok).toBe(true);
      // 2026-11-23 ends 2026-11-24T00:00Z -> 62h elapsed -> locked
      expect(canEditDayLog('2026-11-23T12:00:00.000Z', now).ok).toBe(false);
    });
  });

  describe('End-to-end ruling clearance in evaluateChallenge', () => {
    it('moves a cleared implausible day from 0 points to full points', () => {
      const challenge: Challenge = {
        id: 'c1',
        name: 'Winter Core',
        kind: 'steps',
        startsOn: '2026-11-15T00:00:00.000Z',
        endsOn: '2026-12-05T00:00:00.000Z',
        baselineDays: 14,
        organiserSub: 'ref',
      };
      const participants: Participant[] = [
        { id: 'p1', challengeId: 'c1', personSub: 'u1', personName: 'Samir', team: 'Glacier' },
      ];
      const logs: DayLog[] = [
        ...Array.from({ length: 10 }, (_, i) => ({
          id: `b-${i}`,
          challengeId: 'c1',
          participantSub: 'u1',
          day: `2026-11-${String(2 + i).padStart(2, '0')}T12:00:00.000Z`,
          value: 8000,
          activeMinutes: 65,
          source: 'device' as const,
        })),
        {
          id: 'implausible-1',
          challengeId: 'c1',
          participantSub: 'u1',
          day: '2026-11-20T12:00:00.000Z',
          value: 71400,
          activeMinutes: 180,
          source: 'device',
        },
      ];

      const before = evaluateChallenge(challenge, participants, logs, [], '2026-11-26T12:00:00.000Z');
      expect(before.flaggedQueue).toHaveLength(1);
      expect(before.flaggedQueue[0].currentPoints).toBe(0);
      expect(before.cores[0].totalPoints).toBe(0);

      const clearingRuling: Ruling = {
        id: 'r1',
        dayLogId: 'implausible-1',
        challengeId: 'c1',
        organiserSub: 'ref',
        outcome: 'cleared',
        note: 'Verified ultra-marathon GPX trace',
        at: '2026-11-26T13:00:00.000Z',
      };
      const after = evaluateChallenge(challenge, participants, logs, [clearingRuling], '2026-11-26T12:00:00.000Z');
      expect(after.flaggedQueue[0].currentPoints).toBe(20);
      expect(after.cores[0].totalPoints).toBe(20);
      expect(after.cores[0].pendingFlagCount).toBe(0);
    });
  });
});
