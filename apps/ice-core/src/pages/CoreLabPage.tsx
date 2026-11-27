import { useCallback, useMemo, useState } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import { SimpleBarChart } from '@x10/shared/charts';
import {
  Badge,
  DataState,
  FilterSelect,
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

export function CoreLabPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadIceCoreSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;
  const [selectedSub, setSelectedSub] = useState<string>(me.sub);

  const core = useMemo(() => {
    if (!snapshot) return null;
    return (
      snapshot.cores.find((c) => c.participant.personSub === selectedSub) ??
      snapshot.cores.find((c) => c.participant.personSub === me.sub) ??
      snapshot.cores[0] ??
      null
    );
  }, [snapshot, selectedSub, me.sub]);

  const baselineChartData = useMemo(() => {
    if (!core) return [];
    return core.baselineLogs.map((l) => ({
      day: l.day.slice(5, 10),
      steps: l.value,
    }));
  }, [core]);

  const challengeChartData = useMemo(() => {
    if (!core) return [];
    return core.days.map((d) => ({
      day: `D${d.dayIndex}`,
      points: d.points,
    }));
  }, [core]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <PageHeader
        title="Core Lab"
        subtitle={core ? `${core.participant.personName} · ${core.participant.team}` : 'Personal core & baseline analysis'}
        actions={
          snapshot ? (
            <FilterSelect
              label="Inspect core"
              value={core?.participant.personSub ?? ''}
              onChange={setSelectedSub}
              options={snapshot.cores.map((c) => ({
                value: c.participant.personSub,
                label: `${c.participant.personName} (${c.participant.team})`,
              }))}
            />
          ) : undefined
        }
      />

      <DataState state={state}>
        {(snap) => {
          if (!snap || !core) return null;
          return (
            <>
              <StatStrip>
                <Stat
                  label="Locked baseline"
                  value={`${core.baseline.baseline.toLocaleString()} steps`}
                  hint={
                    core.baseline.provisional
                      ? `Provisional (0.8× cohort ${snap.cohortMedian.toLocaleString()})`
                      : core.baseline.clamped === 'ceiling'
                        ? `Clamped from ${core.baseline.rawMedian?.toLocaleString()}`
                        : `${core.baseline.loggedBaselineDays}-day median`
                  }
                />
                <Stat
                  label="Challenge points"
                  value={core.totalPoints.toFixed(1)}
                  hint={`Normal line ${(snap.daysElapsed * 10).toFixed(0)} pts`}
                />
                <Stat
                  label="Average effort"
                  value={`${core.averageRatio.toFixed(2)}×`}
                  hint={`${core.dailyAverage.toFixed(1)} pts/day`}
                />
                <Stat
                  label="Logged days"
                  value={`${core.loggedChallengeDays} / ${snap.daysElapsed}`}
                  hint={`${core.pendingFlagCount} pending flags`}
                />
              </StatStrip>

              <div className="grid gap-6 md:grid-cols-2">
                <Section title="14-day baseline window">
                  <SimpleBarChart
                    title="Pre-challenge steps"
                    summary={`Pre-challenge daily steps for ${core.participant.personName}, baseline ${core.baseline.baseline} steps`}
                    height={220}
                    data={baselineChartData}
                    xKey="day"
                    series={[{ key: 'steps', label: 'Steps' }]}
                  />
                </Section>

                <Section title="Challenge strata (points per day)">
                  <SimpleBarChart
                    title="Daily points (10 = normal, 20 = cap)"
                    summary={`Daily challenge points for ${core.participant.personName}, total ${core.totalPoints.toFixed(1)} points`}
                    height={220}
                    data={challengeChartData}
                    xKey="day"
                    series={[{ key: 'points', label: 'Points' }]}
                  />
                </Section>
              </div>

              <Section title="Day-by-day ice strata">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Day</Th>
                        <Th numeric>Steps</Th>
                        <Th numeric>Active min</Th>
                        <Th numeric>Ratio</Th>
                        <Th numeric>Points</Th>
                        <Th>Ice stratum</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...core.days].reverse().map((d) => (
                        <Tr key={d.dayKey}>
                          <Td className="font-mono text-xs">
                            Day {d.dayIndex} · {d.dayKey}
                          </Td>
                          <Td numeric>{d.log ? d.log.value.toLocaleString() : '—'}</Td>
                          <Td numeric>{d.log?.activeMinutes != null ? d.log.activeMinutes : '—'}</Td>
                          <Td numeric>{d.log ? `${d.ratio.toFixed(2)}×` : '—'}</Td>
                          <Td numeric className="font-semibold">
                            {d.points.toFixed(1)}
                          </Td>
                          <Td>
                            {d.stratum === 'dust' && <Badge tone="bad">Dust band ({d.plausibility.flag})</Badge>}
                            {d.stratum === 'blue-white' && <Badge tone="info">Blue-white (above)</Badge>}
                            {d.stratum === 'clear' && <Badge tone="ok">Clear ice (normal)</Badge>}
                            {d.stratum === 'cloudy' && <Badge tone="neutral">Cloudy (below)</Badge>}
                            {d.stratum === 'air-gap' && <Badge tone="warn">Air gap</Badge>}
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </>
          );
        }}
      </DataState>
    </div>
  );
}
