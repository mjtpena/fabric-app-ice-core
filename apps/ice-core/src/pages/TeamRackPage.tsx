import { useCallback, useMemo } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import { SimpleBarChart } from '@x10/shared/charts';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { loadIceCoreSnapshot } from '../domain/core';

export function TeamRackPage() {
  const { store } = useApp<Schema>();
  const loader = useCallback(() => loadIceCoreSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;

  const chartData = useMemo(
    () =>
      snapshot?.teams.map((t) => ({
        team: t.team,
        score: t.score,
      })) ?? [],
    [snapshot],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <PageHeader
        title="Team Rack"
        subtitle="Size-independent standings · mean of member daily points (missing days count 0)"
      />

      <DataState state={state}>
        {(snap) => {
          if (!snap) return null;
          return (
            <>
              <StatStrip>
                <Stat
                  label="Leading shelf"
                  value={snap.teams[0]?.team ?? '—'}
                  hint={`${snap.teams[0]?.score.toFixed(2) ?? '0'} pts/day`}
                />
                <Stat
                  label="Team sizes"
                  value={`${Math.min(...snap.teams.map((t) => t.memberCount))}–${Math.max(...snap.teams.map((t) => t.memberCount))}`}
                  hint="Mean scoring neutralises size"
                />
                <Stat
                  label="Cohort median"
                  value={`${snap.cohortMedian.toLocaleString()} steps`}
                  hint="Used for provisional baselines"
                />
                <Stat
                  label="Low-activity flags"
                  value={String(snap.cores.filter((c) => c.lowActivity).length)}
                  hint="< 3 logged challenge days"
                />
              </StatStrip>

              <Section title="Shelf comparison (mean daily points per member)">
                <SimpleBarChart
                  title="Team score (pts / member / day)"
                  summary={`Team standings led by ${snap.teams[0]?.team ?? 'none'} at ${snap.teams[0]?.score.toFixed(2) ?? 0} points per member per day`}
                  height={220}
                  data={chartData}
                  xKey="team"
                  series={[{ key: 'score', label: 'Mean pts/day' }]}
                />
              </Section>

              <div className="space-y-6">
                {snap.teams.map((team) => (
                  <Section
                    key={team.team}
                    title={`#${team.rank} ${team.team} · ${team.score.toFixed(2)} pts/day (${team.memberCount} members)`}
                  >
                    <TableWrap>
                      <Table>
                        <thead>
                          <Tr>
                            <Th>Member</Th>
                            <Th numeric>Baseline</Th>
                            <Th numeric>Logged days</Th>
                            <Th numeric>Total pts</Th>
                            <Th numeric>Pts / day</Th>
                            <Th>Flags</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {team.members.map((m) => (
                            <Tr key={m.participant.id}>
                              <Td className="font-medium text-fg">{m.participant.personName}</Td>
                              <Td numeric>
                                {m.baseline.baseline.toLocaleString()}
                                {m.baseline.provisional && <span className="ml-1 text-[11px] text-muted">(prov)</span>}
                              </Td>
                              <Td numeric>
                                {m.loggedChallengeDays} / {snap.daysElapsed}
                              </Td>
                              <Td numeric className="font-semibold">
                                {m.totalPoints.toFixed(1)}
                              </Td>
                              <Td numeric>{m.dailyAverage.toFixed(1)}</Td>
                              <Td>
                                <div className="flex flex-wrap gap-1.5">
                                  {m.lowActivity && <Badge tone="warn">Low activity (&lt;3d)</Badge>}
                                  {m.pendingFlagCount > 0 && <Badge tone="bad">{m.pendingFlagCount} pending</Badge>}
                                  {m.isMarathoner && <Badge tone="info">Ceiling 14k</Badge>}
                                  {!m.lowActivity && m.pendingFlagCount === 0 && !m.isMarathoner && (
                                    <Badge tone="ok">Clear</Badge>
                                  )}
                                </div>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  </Section>
                ))}
              </div>
            </>
          );
        }}
      </DataState>
    </div>
  );
}
