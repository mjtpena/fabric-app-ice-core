import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { LogSource, Schema } from '../model';
import { loadIceCoreSnapshot, submitDayLog } from '../domain/core';
import {
  addDayKey,
  canEditDayLog,
  computeDailyPoints,
  evaluatePlausibility,
  resolveAwardedPoints,
  toDayKey,
} from '../domain/rules';

export function FieldLogPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadIceCoreSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;
  const todayKey = snapshot ? toDayKey(snapshot.nowIso) : toDayKey(new Date().toISOString());
  const yesterdayKey = addDayKey(todayKey, -1);

  const [dayKey, setDayKey] = useState<string>(todayKey);
  const [stepsText, setStepsText] = useState('9200');
  const [activeMinText, setActiveMinText] = useState('78');
  const [source, setSource] = useState<LogSource>('device');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const myCore = useMemo(
    () => snapshot?.cores.find((c) => c.participant.personSub === me.sub) ?? null,
    [snapshot, me.sub],
  );

  const preview = useMemo(() => {
    if (!myCore) return null;
    const val = Number(stepsText);
    const mins = activeMinText.trim() === '' ? null : Number(activeMinText);
    if (!Number.isFinite(val) || val < 0) return null;
    const history = [
      ...myCore.baselineLogs.map((l) => l.value),
      ...myCore.days.filter((d) => d.log != null).map((d) => d.log!.value),
      val,
    ];
    const plausibility = evaluatePlausibility({ value: val, activeMinutes: mins }, history);
    const raw = computeDailyPoints(val, myCore.baseline.baseline);
    const awarded = resolveAwardedPoints(val, myCore.baseline.baseline, plausibility, null);
    return { plausibility, raw, awarded };
  }, [myCore, stepsText, activeMinText]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!snapshot) return;
    setErr(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const value = Number(stepsText);
      const activeMinutes = activeMinText.trim() === '' ? null : Math.round(Number(activeMinText));
      await submitDayLog(store, me, {
        challengeId: snapshot.challenge.id,
        dayKey,
        value,
        activeMinutes,
        source,
      });
      await state.reload();
      setSavedMsg(`Logged ${Math.round(value).toLocaleString()} steps for ${dayKey}.`);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Unable to save day log.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader
        title="Field Log"
        subtitle={myCore ? `${myCore.participant.personName} · ${myCore.participant.team}` : 'Log yesterday or today'}
      />

      <DataState state={state}>
        {(snap) => {
          if (!snap || !myCore) return null;
          return (
            <>
              <StatStrip>
                <Stat
                  label="Personal baseline"
                  value={`${myCore.baseline.baseline.toLocaleString()} steps`}
                  hint={myCore.baseline.provisional ? 'Provisional 0.8× cohort' : `${myCore.baseline.loggedBaselineDays}-day median`}
                />
                <Stat
                  label="Total points"
                  value={myCore.totalPoints.toFixed(1)}
                  hint={`Day ${snap.daysElapsed} of ${snap.totalDays}`}
                />
                <Stat
                  label="Current streak"
                  value={`${myCore.currentStreak} days`}
                  hint={`Best ${myCore.longestStreak}d`}
                />
                <Stat label="Edit window" value="48 hours" hint="Yesterday or today only" />
              </StatStrip>

              <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr]">
                <Section title="Record a day">
                  <Card>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Day" htmlFor="field-day">
                          <Select id="field-day" value={dayKey} onChange={(e) => setDayKey(e.target.value)}>
                            <option value={todayKey}>Today ({todayKey})</option>
                            <option value={yesterdayKey}>Yesterday ({yesterdayKey})</option>
                          </Select>
                        </Field>
                        <Field label="Source" htmlFor="field-source">
                          <Select id="field-source" value={source} onChange={(e) => setSource(e.target.value as LogSource)}>
                            <option value="device">Wearable / device sync</option>
                            <option value="manual">Manual entry</option>
                          </Select>
                        </Field>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Steps" htmlFor="field-steps">
                          <Input
                            id="field-steps"
                            type="number"
                            min={0}
                            max={150000}
                            step={50}
                            required
                            value={stepsText}
                            onChange={(e) => setStepsText(e.target.value)}
                          />
                        </Field>
                        <Field label="Active minutes" htmlFor="field-active-min">
                          <Input
                            id="field-active-min"
                            type="number"
                            min={0}
                            max={1440}
                            value={activeMinText}
                            onChange={(e) => setActiveMinText(e.target.value)}
                          />
                        </Field>
                      </div>

                      {preview && (
                        <Callout
                          tone={
                            preview.plausibility.flag === 'implausible'
                              ? 'bad'
                              : preview.plausibility.flag === 'spike'
                                ? 'warn'
                                : 'info'
                          }
                          title={
                            preview.plausibility.flag === 'implausible'
                              ? 'Will be flagged as implausible (0 pts until cleared)'
                              : preview.plausibility.flag === 'spike'
                                ? 'Will be flagged as a spike (capped at 15 pts until cleared)'
                                : `Projected score: ${preview.awarded.toFixed(1)} pts`
                          }
                        >
                          {preview.plausibility.reason
                            ? preview.plausibility.reason
                            : `Ratio ${(Number(stepsText) / myCore.baseline.baseline).toFixed(2)}× your ${myCore.baseline.baseline.toLocaleString()}-step baseline (cap 20 pts).`}
                        </Callout>
                      )}

                      {err && <InlineError error={err} />}
                      {savedMsg && (
                        <Callout tone="ok" title="Saved to core">
                          {savedMsg}
                        </Callout>
                      )}

                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" disabled={saving}>
                          {saving ? 'Saving…' : 'Log day'}
                        </Button>
                      </div>
                    </form>
                  </Card>
                </Section>

                <Section title="Recent strata">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Day</Th>
                          <Th numeric>Steps</Th>
                          <Th numeric>Pts</Th>
                          <Th>Lock</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {[...myCore.days].reverse().slice(0, 8).map((d) => {
                          const edit = d.log ? canEditDayLog(d.log.day, snap.nowIso) : null;
                          return (
                            <Tr key={d.dayKey}>
                              <Td className="font-mono text-xs">
                                D{String(d.dayIndex).padStart(2, '0')} · {d.dayKey.slice(5)}
                              </Td>
                              <Td numeric>{d.log ? d.log.value.toLocaleString() : '—'}</Td>
                              <Td numeric className="font-semibold">
                                {d.points.toFixed(1)}
                              </Td>
                              <Td>
                                {!d.log ? (
                                  <Badge tone="neutral">Air gap</Badge>
                                ) : edit?.ok ? (
                                  <Badge tone="ok">{Math.ceil(edit.hoursLeft)}h left</Badge>
                                ) : (
                                  <Badge tone="neutral">Locked</Badge>
                                )}
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            </>
          );
        }}
      </DataState>
    </div>
  );
}
