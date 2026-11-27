import type { TodayItem } from '@x10/shared/ui';

import type { IceCoreSnapshot } from './core';
import { toDayKey } from './rules';

export type CoreLens = 'points' | 'ratio' | 'flags' | 'team' | 'streak';
export type CoreRole = 'participant' | 'referee';

export interface CoreTodayItem extends TodayItem {
  targetLens: CoreLens;
  focusSub: string | null;
}

/**
 * Build 3–5 ranked, actionable Today items for the current viewer role.
 * Clicking any item focuses the relevant ice core and switches to the matching lens.
 */
export function buildTodayItems(
  snapshot: IceCoreSnapshot,
  role: CoreRole,
  viewerSub: string,
): CoreTodayItem[] {
  const items: CoreTodayItem[] = [];
  const todayKey = toDayKey(snapshot.nowIso);

  const myCore =
    snapshot.cores.find((c) => c.participant.personSub === viewerSub) ??
    snapshot.cores[0] ??
    null;

  // 1. Flagged days awaiting a referee ruling
  const pendingFlags = snapshot.flaggedQueue.filter((f) => f.ruling == null);
  const implausiblePending = pendingFlags.find((f) => f.plausibility.flag === 'implausible');
  const spikePending = pendingFlags.find((f) => f.plausibility.flag === 'spike');

  if (implausiblePending) {
    items.push({
      id: `flag-implausible-${implausiblePending.log.id}`,
      title: `${implausiblePending.participant.personName} · Day ${implausiblePending.dayIndex} implausible`,
      meta: `${implausiblePending.log.value.toLocaleString()} steps · scoring 0 until ruled`,
      severity: 'bad',
      value: '0 pts',
      lens: role === 'referee' ? 'Rule now' : 'Flags',
      targetLens: 'flags',
      focusSub: implausiblePending.participant.personSub,
    });
  }

  if (spikePending) {
    items.push({
      id: `flag-spike-${spikePending.log.id}`,
      title: `${spikePending.participant.personName} · Day ${spikePending.dayIndex} spike`,
      meta: `${spikePending.log.value.toLocaleString()} steps · capped at 15 pts`,
      severity: 'warn',
      value: '15 cap',
      lens: 'Flags',
      targetLens: 'flags',
      focusSub: spikePending.participant.personSub,
    });
  }

  // 2. Days not logged today
  if (myCore) {
    const todayEntry = myCore.days.find((d) => d.dayKey === todayKey);
    const missingDays = myCore.days.filter((d) => !d.log).length;
    if (todayEntry && !todayEntry.log) {
      items.push({
        id: `unlogged-${myCore.participant.personSub}`,
        title: `Day ${snapshot.daysElapsed} not logged yet`,
        meta: `${myCore.participant.personName} · ${missingDays} air ${missingDays === 1 ? 'gap' : 'gaps'} in core`,
        severity: 'warn',
        value: 'Air gap',
        lens: 'Streak',
        targetLens: 'streak',
        focusSub: myCore.participant.personSub,
      });
    }

    // 3. Gap to the next person in your team
    const myTeam = snapshot.teams.find((t) => t.team === myCore.participant.team);
    if (myTeam) {
      const idx = myTeam.members.findIndex((m) => m.participant.personSub === myCore.participant.personSub);
      if (idx > 0) {
        const ahead = myTeam.members[idx - 1];
        const gap = Math.round((ahead.totalPoints - myCore.totalPoints) * 10) / 10;
        items.push({
          id: `team-gap-${myCore.participant.personSub}`,
          title: `${gap.toFixed(1)} pts behind ${ahead.participant.personName}`,
          meta: `${myTeam.team} · #${idx + 1} of ${myTeam.memberCount} on shelf`,
          severity: 'info',
          value: `-${gap.toFixed(1)}`,
          lens: 'Team',
          targetLens: 'team',
          focusSub: ahead.participant.personSub,
        });
      } else if (myTeam.members.length > 1) {
        const runnerUp = myTeam.members[1];
        const lead = Math.round((myCore.totalPoints - runnerUp.totalPoints) * 10) / 10;
        items.push({
          id: `team-lead-${myCore.participant.personSub}`,
          title: `Leading ${myTeam.team} by ${lead.toFixed(1)} pts`,
          meta: `${myCore.totalPoints.toFixed(1)} pts · ahead of ${runnerUp.participant.personName}`,
          severity: 'ok',
          value: `+${lead.toFixed(1)}`,
          lens: 'Team',
          targetLens: 'team',
          focusSub: myCore.participant.personSub,
        });
      }
    }

    // 4. The baseline you are measured against
    items.push({
      id: `baseline-${myCore.participant.personSub}`,
      title: `Your normal: ${myCore.baseline.baseline.toLocaleString()} steps`,
      meta: myCore.baseline.provisional
        ? `Provisional (0.8× cohort median ${snapshot.cohortMedian.toLocaleString()})`
        : `${myCore.baseline.loggedBaselineDays}-day median · 10 pts at 1.0×`,
      severity: myCore.baseline.provisional ? 'info' : 'ok',
      value: `${(myCore.baseline.baseline / 1000).toFixed(1)}k`,
      lens: 'Ratio',
      targetLens: 'ratio',
      focusSub: myCore.participant.personSub,
    });
  }

  // 5. Low-activity member alert
  if (items.length < 5) {
    const lowMember = snapshot.cores.find((c) => c.lowActivity);
    if (lowMember) {
      items.push({
        id: `low-activity-${lowMember.participant.personSub}`,
        title: `${lowMember.participant.personName} · ${lowMember.loggedChallengeDays} days logged`,
        meta: `${lowMember.participant.team} · below 3-day participation flag`,
        severity: 'warn',
        value: `${lowMember.loggedChallengeDays}d`,
        lens: 'Points',
        targetLens: 'points',
        focusSub: lowMember.participant.personSub,
      });
    }
  }

  return items.slice(0, 5);
}
